import { StringsInstrument } from './instruments/strings.js';
import { PianoInstrument } from './instruments/piano.js';
import { BellsInstrument } from './instruments/bells.js';
import { BrassInstrument } from './instruments/brass.js';
import { ChoirInstrument } from './instruments/choir.js';
import { PercussionInstrument } from './instruments/percussion.js';
import { createReverb } from './effects/reverb.js';
import { buildMasterChain } from './effects/dynamics.js';
import {
  buildArrangement,
  bootDroneCues,
  scheduleImpactSequence,
  scheduleRevealDownbeat,
  scheduleLights,
  scheduleRevealShimmer,
  IMPACT_LEAD,
  LIGHTS_LEAD,
} from './music/arrangement.js';
import { AudioScheduler, LOOKAHEAD } from './AudioScheduler.js';
import { clamp } from '../core/utils.js';

/**
 * AudioEngine — owns the Web Audio lifecycle, the mixer graph and the
 * instrument instances, and translates timeline events into sound.
 *
 * Signal flow (all synthesized, no samples):
 *
 *   music instruments → musicIn[inst] ─┬→ musicGain ─────────────────┐
 *                                      └→ musicReverb send → convolver ─┼→ ret ┐
 *   impact/fx instruments → fxIn[inst] ─┬→ fxGain ──────────────────────┼──────┤
 *                                      └→ fxReverb send → convolver ────┼→ ret ┤
 *                                                                      ▼      ▼
 *                                                   mix → compressor → limiter → master(volume/mute) → destination
 *
 * The music and fx paths have separate gain stages and separate reverbs so
 * the hard cut at the blackout silences the gathering together with its hall
 * tail without touching the impact tail.
 */

// Bus trims (linear). The instruments are written at natural orchestral
// balance; these keep the summed mix around -20 dBFS RMS with ~12 dB of
// headroom for the impact hits before the master compressor / limiter.
export const BUS_LEVELS = {
  strings: 0.52,
  brass: 0.5,
  piano: 0.5,
  bells: 0.5,
  choir: 0.52,
  perc: 0.46,
};

/** Chords are widened by this factor around their cue pan for a fuller stage. */
export const SPREAD_WIDTH = 1.5;

export const MAX_VOICES = 220;

/** Build the mixer graph on any BaseAudioContext (live or offline). */
export function buildGraph(ctx, destination, { volume = 0.8, muted = false } = {}) {
  const master = buildMasterChain(ctx, destination, { volume: muted ? 0 : volume });

  const musicGain = ctx.createGain();
  musicGain.gain.value = 1;
  const fxGain = ctx.createGain();
  fxGain.gain.value = 1;

  const musicRev = createReverb(ctx, { seconds: 3.6, t60: 3.0, preDelay: 0.028, damp: 0.62, seed: 404 });
  musicRev.send.gain.value = 0.36;
  musicRev.ret.gain.value = 0.9;
  const fxRev = createReverb(ctx, { seconds: 3.0, t60: 2.4, preDelay: 0.016, damp: 0.5, seed: 919 });
  fxRev.send.gain.value = 0.3;
  fxRev.ret.gain.value = 0.85;

  musicGain.connect(master.input);
  musicGain.connect(musicRev.send);
  musicRev.ret.connect(master.input);
  fxGain.connect(master.input);
  fxGain.connect(fxRev.send);
  fxRev.ret.connect(master.input);

  const musicIn = {};
  const fxIn = {};
  for (const name of Object.keys(BUS_LEVELS)) {
    const m = ctx.createGain();
    m.gain.value = BUS_LEVELS[name];
    m.connect(musicGain);
    musicIn[name] = m;
    const f = ctx.createGain();
    f.gain.value = BUS_LEVELS[name];
    f.connect(fxGain);
    fxIn[name] = f;
  }

  return { master, musicGain, fxGain, musicRev, fxRev, musicIn, fxIn };
}

export function createInstruments(ctx) {
  return {
    strings: new StringsInstrument(ctx),
    piano: new PianoInstrument(ctx),
    bells: new BellsInstrument(ctx),
    brass: new BrassInstrument(ctx),
    choir: new ChoirInstrument(ctx),
    perc: new PercussionInstrument(ctx),
  };
}

export class AudioEngine {
  constructor({ volume = 0.8, muted = false, lookahead = LOOKAHEAD } = {}) {
    this.volume = clamp(volume, 0, 1);
    this.muted = !!muted;
    this.ctx = null;
    this.offline = false;
    this.voices = new Set();
    this.trace = [];
    this.traceMax = 96;
    this.timelineT = 0;
    this.beat = null;
    this.reduceMotion = false;
    this.arrangement = null;
    this.impactInfo = null;
    this.musicCut = null;
    this.paused = false;
    this.noVoiceCap = false;
    /** Optional callback fired with the context state ('running', 'suspended', …). */
    this.onStateChange = null;
    this._onCtxState = () => {
      if (this.ctx && !this.offline) this.onStateChange?.(this.ctx.state);
    };
    this.scheduler = new AudioScheduler({
      lookahead,
      onTrigger: (cue, when) => this.trigger(cue, when),
    });
  }

  /* ==================================================================== */
  /*  Lifecycle                                                           */
  /* ==================================================================== */

  /**
   * Create the AudioContext if needed and ask it to run. Safe to call on
   * load and from any user gesture: when the browser's autoplay policy holds
   * the context suspended, the returned value is false and the context starts
   * by itself as soon as a gesture lets `resume()` complete. Never blocks, so
   * a pending `resume()` cannot stall the caller.
   */
  activate() {
    if (!this.ctx) {
      const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
      if (!AC) return false;
      this.ctx = new AC({ latencyHint: 'interactive' });
      this.offline = false;
      this._attach(this.ctx, this.ctx.destination);
      this._applyGain(true);
    }
    if (this.ctx.state !== 'running' && !this.paused) {
      try {
        const p = this.ctx.resume();
        if (p && typeof p.then === 'function') {
          p.then(
            () => {
              this.scheduler.notifyResumed();
              this._onCtxState();
            },
            () => {},
          );
        }
      } catch {
        /* ignore */
      }
    }
    return this.ctx.state === 'running';
  }

  /** Attach the engine to an existing context (OfflineAudioContext in exports). */
  attachOffline(ctx, { volume = 0.9, muted = false, destination } = {}) {
    this.ctx = ctx;
    this.offline = true;
    this.volume = volume;
    this.muted = muted;
    this._attach(ctx, destination || ctx.destination);
    this._applyGain(true);
    return this;
  }

  _attach(ctx, destination) {
    const g = buildGraph(ctx, destination, { volume: this.volume, muted: this.muted });
    this.graph = g;
    this.master = g.master;
    this.musicGain = g.musicGain;
    this.fxGain = g.fxGain;
    this.musicIn = g.musicIn;
    this.fxIn = g.fxIn;
    this.instruments = createInstruments(ctx);
    this.voices = new Set();
    if (!this.offline) {
      try {
        ctx.addEventListener('statechange', this._onCtxState);
      } catch {
        /* ignore */
      }
    }
  }

  async suspend() {
    if (!this.ctx || this.offline || this.ctx.state !== 'running') return;
    this.paused = true;
    try {
      await this.ctx.suspend();
    } catch {
      /* ignore */
    }
    this._onCtxState();
  }

  async resume() {
    if (!this.ctx || this.offline) return;
    this.paused = false;
    if (this.ctx.state === 'suspended') {
      try {
        await this.ctx.resume();
      } catch {
        /* ignore */
      }
    }
    this.scheduler.notifyResumed();
    this._onCtxState();
  }

  /** Stop every sounding voice at `when` (default: immediately) with a fade. */
  stopAll(when, fade = 0.02) {
    if (!this.ctx) return;
    const t = when ?? this.ctx.currentTime;
    for (const v of Array.from(this.voices)) v.stop(t, fade);
  }

  async dispose() {
    if (!this.ctx) return;
    const ctx = this.ctx;
    try {
      this.stopAll(ctx.currentTime, 0.01);
    } catch {
      /* ignore */
    }
    this.scheduler.reset();
    this.voices.clear();
    const g = this.graph;
    if (g) {
      const nodes = [
        g.musicGain, g.fxGain, g.musicRev.send, g.musicRev.convolver, g.musicRev.ret,
        g.fxRev.send, g.fxRev.convolver, g.fxRev.ret, g.master.input, g.master.comp,
        g.master.limiter, g.master.master,
        ...Object.values(g.musicIn), ...Object.values(g.fxIn),
      ];
      for (const n of nodes) {
        try {
          n.disconnect();
        } catch {
          /* ignore */
        }
      }
    }
    this.ctx = null;
    this.graph = null;
    this.instruments = null;
    if (!this.offline) {
      try {
        ctx.removeEventListener('statechange', this._onCtxState);
      } catch {
        /* ignore */
      }
    }
    if (!this.offline && ctx.state !== 'closed') {
      try {
        await ctx.close();
      } catch {
        /* ignore */
      }
    }
  }

  /* ==================================================================== */
  /*  Volume / mute                                                       */
  /* ==================================================================== */

  _applyGain(immediate = false) {
    if (!this.ctx || !this.master) return;
    const target = this.muted ? 0 : this.volume;
    const p = this.master.master.gain;
    const now = this.ctx.currentTime;
    try {
      p.cancelScheduledValues(now);
      if (immediate) p.setValueAtTime(target, now);
      else {
        p.setValueAtTime(p.value, now);
        p.setTargetAtTime(target, now, 0.025);
      }
    } catch {
      p.value = target;
    }
  }

  setVolume(v) {
    this.volume = clamp(Number(v) || 0, 0, 1);
    this._applyGain();
    return this.volume;
  }

  setMuted(m) {
    this.muted = !!m;
    this._applyGain();
    return this.muted;
  }

  toggleMute() {
    return this.setMuted(!this.muted);
  }

  /* ==================================================================== */
  /*  Cue trigger                                                         */
  /* ==================================================================== */

  /**
   * Trigger a single cue at AudioContext time `when`.
   * Cues with `bus: 'fx'` (or `isFx`) are routed through the fx path that is
   * not silenced by the arrangement cut; everything else goes to the music bus.
   */
  trigger(cue, when, isFx = false) {
    const ctx = this.ctx;
    if (!ctx || !this.instruments) return null;
    if (!this.noVoiceCap && this.voices.size >= MAX_VOICES) return null;

    const fxBus = isFx || cue.bus === 'fx';
    const instName = cue.inst === 'sleigh' ? 'bells' : cue.inst === 'perc' ? 'perc' : cue.inst;
    const out = fxBus ? this.fxIn[instName] : this.musicIn[instName];
    if (!out) return null;
    const busName = fxBus ? 'fx' : 'music';
    const t = Math.max(when, ctx.currentTime);
    if (cue.errorKind) this.traceEvent('boot_error', cue.t, t);
    const spawned = [];

    const spawn = (midi, pan, tOff) => {
      if (!this.noVoiceCap && this.voices.size >= MAX_VOICES) return;
      const params = { ...cue, midi, out, t: t + tOff };
      delete params.midis;
      delete params.spread;
      delete params.bus;
      delete params.inst;
      delete params.dt;
      if (pan !== undefined) params.pan = pan;
      let v = null;
      if (cue.inst === 'perc') {
        const fn = this.instruments.perc[cue.type];
        if (typeof fn !== 'function') return;
        v = fn.call(this.instruments.perc, params);
      } else if (cue.inst === 'sleigh') {
        v = this.instruments.bells.sleigh(params);
      } else if (this.instruments[cue.inst]) {
        v = this.instruments[cue.inst].play(params);
      }
      if (v) {
        v.bus = busName;
        v.startTime = t + tOff;
        v.onEnd = (vv) => {
          this.voices.delete(vv);
        };
        this.voices.add(v);
        spawned.push(v);
      }
    };

    if (cue.inst === 'perc' || cue.inst === 'sleigh') {
      spawn(cue.midi, undefined, 0);
    } else if (Array.isArray(cue.midis) && cue.midis.length) {
      const n = cue.midis.length;
      const spread = (cue.spread ?? 0) * SPREAD_WIDTH;
      const base = cue.pan ?? 0;
      for (let i = 0; i < n; i++) {
        const u = n === 1 ? 0 : (i / (n - 1)) * 2 - 1;
        spawn(cue.midis[i], clamp(base + spread * u, -0.85, 0.85), i * 0.004);
      }
    } else if (cue.midi !== undefined) {
      spawn(cue.midi, undefined, 0);
    }
    return spawned.length ? spawned[0] : null;
  }

  /* ==================================================================== */
  /*  Arrangement control                                                 */
  /* ==================================================================== */

  _resetGains(now) {
    if (!this.musicGain) return;
    for (const [node, val] of [
      [this.musicGain, 1],
      [this.fxGain, 1],
    ]) {
      try {
        node.gain.cancelScheduledValues(now);
        node.gain.setValueAtTime(val, now);
      } catch {
        /* ignore */
      }
    }
  }

  _fadeOutAll(when, fade = 0.03) {
    for (const v of Array.from(this.voices)) {
      if (!v.stopped) v.stop(when, fade);
    }
  }

  /** Boot ambience: drone + ticking + distant bells while the terminal types. */
  startBootBed() {
    if (!this.ctx || this.offline) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this._fadeOutAll(now + 0.005, 0.02);
    this._resetGains(now + 0.002);
    this.beat = null;
    this.arrangement = null;
    this.impactInfo = null;
    const base = now + 0.05;
    for (const c of bootDroneCues()) {
      const v = this.trigger(c, base + c.t);
      if (v) v.boot = true;
    }
    this.scheduler.startBoot(base);
    this.traceEvent('boot', 0, base);
  }

  /** Called from the `recovery_started` event. Starts the score from t = 0. */
  onRecoveryStarted(beat, reduceMotion) {
    if (!this.ctx || this.offline) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.beat = beat;
    this.reduceMotion = !!reduceMotion;
    this._fadeOutAll(now + 0.008, 0.03);
    this._resetGains(now + 0.002);
    const arr = buildArrangement(beat, { reduceMotion: this.reduceMotion });
    this.arrangement = arr;
    this.impactInfo = null;
    this.musicCut = null;
    this.scheduler.startScore({ cues: arr.cues, loop: arr.loop, tl: 0, ctxTime: now, lead: 0.035 });
    this.traceEvent('recovery', 0, now + 0.035);
  }

  /** Idle-only start (sound enabled while the scene is already settled). */
  startLoop(beat, reduceMotion) {
    if (!this.ctx || this.offline) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    this.beat = beat;
    this.reduceMotion = !!reduceMotion;
    this._fadeOutAll(now + 0.008, 0.03);
    this._resetGains(now + 0.002);
    const arr = buildArrangement(beat, { reduceMotion: this.reduceMotion });
    this.arrangement = arr;
    this.impactInfo = null;
    this.scheduler.startLoop(arr.loop, now + 0.03);
    this.traceEvent('loop_start', beat.tSettled, now + 0.09);
  }

  /**
   * Hard-cut the music bus at `cutAt` (blackout) and bring it back at
   * `revealAt` (colour restore / reveal downbeat). Every music-bus voice is
   * stopped at the cut so the arrangement is truly gone, not just quiet.
   */
  cutMusic(cutAt, revealAt) {
    if (!this.ctx || !this.musicGain) return;
    const ctx = this.ctx;
    const g = this.musicGain.gain;
    const now = ctx.currentTime;
    const t = Math.max(cutAt, now + 0.002);
    try {
      g.cancelScheduledValues(now);
      g.setValueAtTime(1, now);
      if (t > now + 0.004) {
        g.setValueAtTime(1, t - 0.002);
        g.linearRampToValueAtTime(0, t + 0.012);
      } else {
        g.linearRampToValueAtTime(0, now + 0.012);
      }
      const rev = Math.max(revealAt, t + 0.04);
      g.setValueAtTime(0, Math.max(now, rev - 0.035));
      g.linearRampToValueAtTime(1, rev - 0.003);
      g.setValueAtTime(1, rev + 0.002);
    } catch {
      /* ignore */
    }
    for (const v of Array.from(this.voices)) {
      // Only voices that have already begun (or begin right at the cut) are
      // silenced. Voices scheduled for later — the reveal chord and the
      // restored music — must survive. (In offline rendering every cue is
      // scheduled up front, so this distinction matters.)
      if (v.bus === 'music' && v.startTime !== undefined && v.startTime <= t + 0.02) v.stop(t, 0.008);
    }
    this.musicCut = { cutAt: t, revealAt: Math.max(revealAt, t + 0.04) };
    this.traceEvent('cut', null, t);
  }

  /**
   * Re-open the music bus immediately at the real reveal moment. The impact
   * sequence armed the cut with a predicted reveal time; if the animation
   * clock sped up or slowed down since, the actual `santa_revealed` event is
   * authoritative.
   */
  restoreMusic(when) {
    if (!this.ctx || !this.musicGain) return;
    const g = this.musicGain.gain;
    const now = this.ctx.currentTime;
    try {
      const cur = g.value;
      g.cancelScheduledValues(now);
      if (cur < 0.5) {
        g.setValueAtTime(cur, now);
        g.linearRampToValueAtTime(1, Math.max(now + 0.004, when));
        g.setValueAtTime(1, Math.max(now + 0.006, when) + 0.002);
      } else {
        g.setValueAtTime(1, now);
      }
    } catch {
      /* ignore */
    }
  }

  /** `impact` event handler: owns the whole monochrome cut window (section C). */
  onImpact(data, beat, reduceMotion) {
    if (!this.ctx || this.offline) return;
    if (this.scheduler.mode !== 'score') return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const timeScale = clamp(1 / this.scheduler.rate, 0.5, 5);
    const t0 = now + IMPACT_LEAD;
    // includeReveal = false: the D-major downbeat is triggered from the
    // `santa_revealed` handler so it is sample-accurate to the picture frame.
    const info = scheduleImpactSequence(this, data, t0, reduceMotion, beat.tResolve - beat.tReveal, timeScale, false);
    this.impactInfo = { ...info, timeScale };
    this.traceEvent('impact', data.silenceAt, t0);
    this.traceEvent('blackout', data.blackoutAt, info.cutAt);
    this.traceEvent('silhouette', data.silhouetteAt, info.silhouetteAt);
    this.traceEvent('overpower', data.overpowerAt, info.overpowerAt);
    this.traceEvent('restore', data.restoreAt, info.restoreAt);
    this.traceEvent('reveal', data.revealAt, info.revealAt);
  }

  /** `santa_revealed` event handler: anchors the D-major downbeat + shimmer. */
  onRevealed(ev, beat, reduceMotion) {
    if (!this.ctx || this.offline) return;
    if (this.scheduler.mode !== 'score') return;
    const when = this.ctx.currentTime + 0.012;
    this.restoreMusic(when);
    const n = scheduleRevealDownbeat(this, when, reduceMotion, beat.tResolve - beat.tReveal);
    scheduleRevealShimmer(this, when, reduceMotion);
    this.traceEvent('revealed', beat.tReveal, when);
    return n;
  }

  /** `lights_activated` event handler: celesta + sleigh cascade with the bulbs. */
  onLights(ev, reduceMotion) {
    if (!this.ctx || this.offline) return;
    if (this.scheduler.mode !== 'score') return;
    const when = this.ctx.currentTime + LIGHTS_LEAD;
    scheduleLights(this, when, ev?.data?.duration ?? 0.95, reduceMotion);
    this.traceEvent('lights', this.beat ? this.beat.tLights : 0, when);
  }

  onSettled(ev, beat) {
    if (!this.ctx || this.offline) return;
    if (this.scheduler.mode !== 'score') return;
    this.traceEvent('settled', beat.tSettled, this.ctx.currentTime);
  }

  /* ==================================================================== */
  /*  Frame sync                                                          */
  /* ==================================================================== */

  /**
   * Called every animation frame. `timelineT` is the animation clock (seconds
   * since recovery start) and `nowMs` the frame timestamp (informational).
   */
  sync(timelineT, nowMs) {
    if (!this.ctx || this.offline) return;
    if (this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.timelineT = timelineT;
    this.scheduler.sync(timelineT, now);
  }

  /* ==================================================================== */
  /*  Introspection                                                       */
  /* ==================================================================== */

  traceEvent(kind, tl, ctxT) {
    this.trace.push({
      kind,
      tl: tl === null || tl === undefined ? null : +tl.toFixed(4),
      ctx: +ctxT.toFixed(4),
      wall: typeof performance !== 'undefined' ? +performance.now().toFixed(1) : 0,
    });
    if (this.trace.length > this.traceMax) this.trace.shift();
  }

  sectionAt(tl) {
    const beat = this.beat;
    if (!beat) return 'idle';
    if (tl < beat.tGather) return 'A:system_failure';
    if (tl < beat.tImpact) return 'B:gathering';
    if (tl < beat.tReveal) return 'C:impact';
    if (tl < beat.tResolve) return 'D:santa_found';
    if (tl < beat.tSettled) return 'E:restored';
    const codaEnd = this.arrangement ? this.arrangement.codaEnd : beat.tSettled + 30;
    if (tl < codaEnd) return 'F:coda';
    return 'G:idle_loop';
  }

  snapshot() {
    const ctx = this.ctx;
    const sched = this.scheduler.snapshot();
    let section = 'off';
    if (ctx) {
      if (sched.mode === 'boot') section = 'boot';
      else if (sched.mode === 'loop') section = 'G:idle_loop';
      else if (sched.mode === 'score') section = this.sectionAt(this.timelineT);
      else section = 'idle';
    }
    return {
      activated: !!ctx,
      ctxState: ctx ? ctx.state : 'none',
      offline: this.offline,
      paused: this.paused,
      muted: this.muted,
      volume: +this.volume.toFixed(3),
      effectiveGain: +(this.muted ? 0 : this.volume).toFixed(3),
      mode: sched.mode,
      section,
      timelineT: +this.timelineT.toFixed(3),
      activeVoices: this.voices.size,
      musicGain: this.musicGain ? +this.musicGain.gain.value.toFixed(3) : 0,
      fxGain: this.fxGain ? +this.fxGain.gain.value.toFixed(3) : 0,
      rate: sched.rate,
      scheduler: sched,
      impact: this.impactInfo
        ? {
            t0: +this.impactInfo.t0.toFixed(4),
            cutAt: +this.impactInfo.cutAt.toFixed(4),
            silhouetteAt: +this.impactInfo.silhouetteAt.toFixed(4),
            overpowerAt: +this.impactInfo.overpowerAt.toFixed(4),
            restoreAt: +this.impactInfo.restoreAt.toFixed(4),
            revealAt: +this.impactInfo.revealAt.toFixed(4),
            timeScale: +this.impactInfo.timeScale.toFixed(3),
            cues: this.impactInfo.cues,
          }
        : null,
      trace: this.trace.map((e) => ({ ...e })),
      codaEnd: this.arrangement ? +this.arrangement.codaEnd.toFixed(3) : null,
      loopLen: this.arrangement ? this.arrangement.loop.length : null,
    };
  }
}
