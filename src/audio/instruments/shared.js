import { mulberry32 } from '../../core/utils.js';

/**
 * Shared primitives for the procedural instruments.
 *
 * Everything here works on both a real AudioContext and an OfflineAudioContext,
 * creates only standard Web Audio nodes and never relies on wall-clock timers.
 */

export const A4_HZ = 440;

/** MIDI note number → frequency in Hz. */
export function midiToFreq(midi) {
  return A4_HZ * Math.pow(2, (midi - 69) / 12);
}

const SEMITONE = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };

/** Parse scientific pitch notation ('C#4', 'Bb2') into a MIDI note number. */
export function noteToMidi(name) {
  if (typeof name === 'number') return name;
  const m = /^([a-gA-G])([#b]?)(-?\d)$/.exec(String(name).trim());
  if (!m) return 60;
  let n = SEMITONE[m[1].toLowerCase()] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0);
  n += (parseInt(m[3], 10) + 1) * 12;
  return n;
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/* ---------------------------------------------------------------------- */
/*  Voice handles — deterministic lifetime, stop-anywhere, full cleanup    */
/* ---------------------------------------------------------------------- */

/**
 * A Voice wraps every node created for one note / hit. The first scheduled
 * source is the lifetime leader: when it ends, every node is disconnected so
 * finished notes leave nothing behind. `stop(when)` fades the voice's output
 * gain and pulls every source's stop time forward (used on replay and for the
 * hard arrangement cut at the impact blackout).
 */
export class Voice {
  constructor(ctx, { out, nodes, sources, endTime }) {
    this.ctx = ctx;
    this.out = out;
    this.nodes = nodes;
    this.sources = sources;
    this.endTime = endTime;
    this.done = false;
    this.stopped = false;
    this.onEnd = null;
    const leader = sources && sources[0];
    if (leader) {
      leader.addEventListener('ended', () => this._finish(), { once: true });
    }
  }

  _finish() {
    if (this.done) return;
    this.done = true;
    for (let i = 0; i < this.nodes.length; i++) {
      try {
        this.nodes[i].disconnect();
      } catch {
        /* already disconnected */
      }
    }
    if (this.out) {
      try {
        this.out.disconnect();
      } catch {
        /* already disconnected */
      }
    }
    if (this.onEnd) this.onEnd(this);
  }

  /**
   * Fast, click-free stop at AudioContext time `when`. `fade` is the time
   * constant of the output fade; sources are stopped once the fade has
   * effectively reached zero (≈7 time constants).
   */
  stop(when, fade = 0.012) {
    if (this.done || this.stopped) return;
    this.stopped = true;
    const t = Math.max(when, this.ctx.currentTime);
    const tau = Math.max(0.004, fade);
    if (this.out && this.out.gain) {
      try {
        this.out.gain.cancelScheduledValues(t);
        this.out.gain.setTargetAtTime(0, t, tau);
      } catch {
        /* ignore */
      }
    }
    const end = t + Math.max(0.05, tau * 7);
    for (let i = 0; i < this.sources.length; i++) {
      try {
        this.sources[i].stop(end);
      } catch {
        /* not started or already stopped */
      }
    }
    this.endTime = Math.min(this.endTime, end);
  }
}

/** Connect a chain of nodes left → right. Returns the last node. */
export function chain(...nodes) {
  for (let i = 0; i < nodes.length - 1; i++) nodes[i].connect(nodes[i + 1]);
  return nodes[nodes.length - 1];
}

/** Stereo panner with a safe fallback for engines without StereoPannerNode. */
export function panner(ctx, pan = 0) {
  if (typeof ctx.createStereoPanner === 'function') {
    const p = ctx.createStereoPanner();
    p.pan.value = clamp(pan, -1, 1);
    return p;
  }
  const g = ctx.createGain();
  g.gain.value = 1;
  return g;
}

/** Gain node with a preset value. */
export function gain(ctx, value = 1) {
  const g = ctx.createGain();
  g.gain.value = value;
  return g;
}

/** Oscillator helper. `type` may be a standard type or a PeriodicWave. */
export function osc(ctx, freq, type = 'sine', detune = 0) {
  const o = ctx.createOscillator();
  if (typeof type === 'string') o.type = type;
  else o.setPeriodicWave(type);
  o.frequency.value = freq;
  if (detune) o.detune.value = detune;
  return o;
}

/** Constant source helper (for modulating AudioParams with an offset). */
export function constant(ctx, value = 0) {
  const c = ctx.createConstantSource();
  c.offset.value = value;
  return c;
}

/* ---------------------------------------------------------------------- */
/*  Envelopes                                                              */
/* ---------------------------------------------------------------------- */

/**
 * Percussive / plucked envelope: quick attack, exponential decay toward a
 * sustain floor, then release. Returns the time at which the gain reaches
 * exact zero (schedule source.stop() there).
 *
 * @param {AudioParam} param
 * @param {number} t0 note-on time (AudioContext seconds)
 * @param {object} o
 */
export function pluckEnv(param, t0, { a = 0.004, d = 0.3, s = 0.0, peak = 1, dur = 0.5, r = 0.12 } = {}) {
  const atk = Math.max(0.0015, a);
  const tA = t0 + atk;
  const tR = Math.max(tA + 0.01, t0 + dur);
  param.cancelScheduledValues(t0);
  param.setValueAtTime(0, t0);
  param.linearRampToValueAtTime(Math.max(0.0001, peak), tA);
  // exponential approach to the sustain level
  if (s > 0.0001) {
    const tau = Math.max(0.012, d / 3.2);
    param.setTargetAtTime(peak * s, tA, tau);
    const tRel = Math.max(tR, tA + d * 0.15);
    param.setTargetAtTime(0, tRel, Math.max(0.008, r / 4));
    const tEnd = tRel + Math.max(0.04, r * 1.7);
    param.setValueAtTime(0, tEnd);
    return tEnd;
  }
  // no sustain: one continuous exponential decay; tR is when the source is
  // stopped, so the tail is pulled down further just before it and pinned to
  // exact zero at tEnd (no click when the nodes disconnect).
  const tau = Math.max(0.008, d / 4.2);
  param.setTargetAtTime(0, tA, tau);
  const tEnd = Math.max(tA + 0.03, tR) + Math.max(0.03, r * 1.5);
  param.setTargetAtTime(0, Math.max(tA + 0.02, tR - 0.015), Math.max(0.006, r / 5));
  param.setValueAtTime(0, tEnd);
  return tEnd;
}

/**
 * Sustained ADSR envelope. `dur` is the note-on duration (time until release
 * begins). Returns the time at which the gain reaches exact zero.
 */
export function adsrEnv(param, t0, { a = 0.05, d = 0.2, s = 0.75, r = 0.3, peak = 1, dur = 1 } = {}) {
  const atk = Math.max(0.002, a);
  const tA = t0 + atk;
  const tR = Math.max(tA + 0.02, t0 + dur);
  param.cancelScheduledValues(t0);
  param.setValueAtTime(0, t0);
  param.linearRampToValueAtTime(Math.max(0.0001, peak), tA);
  // decay toward sustain
  const tauD = Math.max(0.02, d / 3);
  param.setTargetAtTime(peak * s, tA, tauD);
  // hold sustain, then release from whatever the current value is
  const tauR = Math.max(0.012, r / 4);
  param.setTargetAtTime(0, tR, tauR);
  const tEnd = tR + Math.max(0.05, r * 1.75);
  param.setValueAtTime(0, tEnd);
  return tEnd;
}

/* ---------------------------------------------------------------------- */
/*  Noise buffers (cached per context)                                     */
/* ---------------------------------------------------------------------- */

const noiseCache = new WeakMap();

/**
 * Deterministic white noise buffer. Cached per context / duration / seed so
 * repeated percussion hits reuse memory instead of allocating new buffers.
 */
export function noiseBuffer(ctx, seconds = 2, seed = 1224, channels = 1) {
  let byCtx = noiseCache.get(ctx);
  if (!byCtx) {
    byCtx = new Map();
    noiseCache.set(ctx, byCtx);
  }
  const key = `${seconds.toFixed(2)}|${seed}|${channels}`;
  let buf = byCtx.get(key);
  if (buf) return buf;
  const sr = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sr * seconds));
  buf = ctx.createBuffer(channels, len, sr);
  for (let ch = 0; ch < channels; ch++) {
    const data = buf.getChannelData(ch);
    const rand = mulberry32(seed + ch * 7919);
    for (let i = 0; i < len; i++) data[i] = rand() * 2 - 1;
  }
  byCtx.set(key, buf);
  return buf;
}

/** Buffer source playing a slice of a noise buffer with random-free offset. */
export function noiseSource(ctx, { seconds = 2, seed = 1224, channels = 1, rate = 1, loop = false } = {}) {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx, seconds, seed, channels);
  src.playbackRate.value = rate;
  src.loop = loop;
  return src;
}

/** Normalise a velocity 0..1 through a gentle power curve. */
export function velGain(vel, curve = 1.5) {
  const v = clamp(vel, 0, 1.5);
  return Math.pow(v, curve);
}

/** Musical pan helper: spreads an instrument section by pitch register. */
export function panByRegister(midi, spread = 0.3, center = 0) {
  // ~3 octaves around C4 (60) → -spread..+spread
  const u = clamp((midi - 60) / 36, -1, 1);
  return clamp(center + u * spread, -1, 1);
}
