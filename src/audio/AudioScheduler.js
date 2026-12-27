import { clamp } from '../core/utils.js';
import { bootTickCue, bootBellCue, bootErrorCues, BOOT_TICK_EVERY, BOOT_BELL_EVERY } from './music/arrangement.js';

/**
 * Look-ahead score scheduler.
 *
 * Nothing here uses setTimeout or requestAnimationFrame for timing: the engine
 * calls `sync*()` from the animation frame (or any other clock) and every cue
 * is placed on the AudioContext sample clock ahead of time. The scheduler is
 * deliberately independent from the Web Audio graph so the same cue lists can
 * be inspected in tests.
 *
 * Timeline → AudioContext mapping
 * ------------------------------
 * `rate` is an exponential moving average of d(timeline)/d(AudioContext). On a
 * normal 60 fps device the animation advances by the real frame delta, so
 * rate ≈ 1. On a very slow device the director clamps dt to 0.05 s, so the
 * animation runs slower than real time (rate < 1). A cue at timeline second
 * `t` is then placed at `ctxNow + (t - tlNow) / rate`, which is exactly when
 * the picture will reach it. Critical story beats (the impact cut, the
 * reveal, the lights cascade) are additionally anchored directly inside their
 * event handlers, so they never depend on the estimate.
 */

export const LOOKAHEAD = 0.28;
export const BOOT_ERROR_LEAD = 0.012;
export const MIN_RATE = 0.2;
export const MAX_RATE = 1.5;

export class AudioScheduler {
  constructor({ lookahead = LOOKAHEAD, onTrigger } = {}) {
    this.lookahead = lookahead;
    this.onTrigger = onTrigger;
    this.reset();
  }

  reset() {
    this.mode = 'idle'; // 'idle' | 'boot' | 'score' | 'loop'
    this.cues = [];
    this.nextIdx = 0;
    this.loop = null;
    this.loopIter = 0;
    this.loopIdx = 0;
    this.tlNow = 0;
    this.ctxNow = 0;
    this.rate = 1;
    this.lastTl = null;
    this.lastCtx = null;
    this.obs = 0;
    this.boot = { tickAt: 0, bellAt: 0, idx: 0, bellIdx: 0, errors: [], errorIdx: 0 };
    this.loopAnchorCtx = 0;
    this.skipped = 0;
    this.fired = 0;
    this.loopIters = 0;
  }

  /** Forget the previous observation (after suspend/resume or a seek). */
  notifyResumed() {
    this.lastTl = null;
    this.lastCtx = null;
  }

  /* ----------------------------- modes -------------------------------- */

  /** Start the boot ambience and arm the terminal's error cues. */
  startBoot(ctxTime) {
    this.reset();
    this.mode = 'boot';
    this.boot = {
      tickAt: ctxTime + 0.34,
      bellAt: ctxTime + 1.15,
      idx: 0,
      bellIdx: 0,
      errors: bootErrorCues(),
      errorIdx: 0,
    };
  }

  /**
   * Begin the main score. `tl` is the timeline second that corresponds to the
   * present moment; cues before it are skipped.
   */
  startScore({ cues, loop, tl = 0, ctxTime, lead = 0.035 }) {
    this.reset();
    this.mode = 'score';
    this.cues = cues || [];
    this.loop = loop || null;
    this.tlNow = tl;
    this.ctxNow = ctxTime + lead;
    this.nextIdx = 0;
    while (this.nextIdx < this.cues.length && this.cues[this.nextIdx].t < tl - 1e-4) this.nextIdx++;
    this.loopIter = 0;
    this.loopIdx = 0;
  }

  /** Idle-only mode (used when sound is switched on while the scene is idle). */
  startLoop(loop, ctxTime) {
    this.reset();
    this.mode = 'loop';
    this.loop = loop;
    this.loopAnchorCtx = ctxTime + 0.06;
    this.loopIter = 0;
    this.loopIdx = 0;
  }

  /** Preview / QA: pretend the last observation was `rate`. */
  setRate(rate) {
    this.rate = clamp(rate, MIN_RATE, MAX_RATE);
    this.lastTl = null;
    this.lastCtx = null;
  }

  /* ------------------------------ sync -------------------------------- */

  /** Advance the scheduler from an animation frame. `ctxNow` = ctx.currentTime. */
  sync(tlNow, ctxNow) {
    if (this.mode === 'score') this._syncScore(tlNow, ctxNow);
    else if (this.mode === 'boot') this._syncBoot(tlNow, ctxNow);
    else if (this.mode === 'loop') this._syncLoop(ctxNow);
  }

  /** Track an EMA of d(timeline)/d(AudioContext) from frame observations. */
  _observeClock(tlNow, ctxNow) {
    if (this.lastCtx !== null) {
      const dCtx = ctxNow - this.lastCtx;
      const dTl = tlNow - this.lastTl;
      if (dCtx > 0.002 && dCtx < 0.6 && dTl >= 0 && dTl < 0.45) {
        const inst = clamp(dTl / dCtx, MIN_RATE, MAX_RATE);
        if (this.obs === 0) {
          // First measurement after a start: adopt the real clock ratio at
          // once instead of easing from the 1:1 assumption.
          this.rate = inst;
        } else {
          // React quickly when the frame rate regime changes, smooth otherwise.
          const alpha = Math.abs(inst - this.rate) > 0.22 ? 0.35 : 0.1;
          this.rate += (inst - this.rate) * alpha;
        }
        this.obs++;
      }
    }
    this.lastTl = tlNow;
    this.lastCtx = ctxNow;
  }

  _syncScore(tlNow, ctxNow) {
    this._observeClock(tlNow, ctxNow);
    this.tlNow = tlNow;
    this.ctxNow = ctxNow;

    const rate = this.rate;
    // Until the first clock observation, only commit a tiny slice of the
    // lookahead so a slow device cannot receive early cues before `rate` is known.
    const horizon = tlNow + (this.obs > 0 ? rate * this.lookahead : Math.min(rate * this.lookahead, 0.05));
    const ctxFor = (t) => ctxNow + (t - tlNow) / rate;

    // Main score cues (A, B, D, E, coda).
    const cues = this.cues;
    while (this.nextIdx < cues.length && cues[this.nextIdx].t <= horizon) {
      const c = cues[this.nextIdx++];
      this._fire(c, ctxFor(c.t), ctxNow);
    }

    // Seamless idle loop, appended lazily one iteration at a time.
    const loop = this.loop;
    if (loop && loop.cues.length) {
      const len = loop.length;
      const lc = loop.cues;
      const n = lc.length;
      // If the timeline jumped far ahead, skip whole iterations instead of
      // walking through every skipped cue.
      let guard = 0;
      while (loop.start + (this.loopIter + 1) * len <= tlNow - 0.05 && guard++ < 4096) {
        this.loopIter++;
        this.loopIdx = 0;
      }
      guard = 0;
      while (guard++ < 4096) {
        const t = loop.start + this.loopIter * len + lc[this.loopIdx].t;
        if (t > horizon) break;
        this._fire(lc[this.loopIdx], ctxFor(t), ctxNow);
        this.loopIdx++;
        if (this.loopIdx >= n) {
          this.loopIdx = 0;
          this.loopIter++;
          this.loopIters++;
        }
      }
    }
  }

  _syncBoot(tlNow, ctxNow) {
    // The ambience ticks follow the AudioContext clock. The ERROR / FAILED
    // badge blips and the 404 glitch burst are short transients welded to the
    // picture, so they are fired on the very frame the terminal clock reaches
    // them (like the reveal downbeat) rather than predicted from a frame-rate
    // estimate: on slow or bursty frame clocks a prediction would drift off
    // the badge. A tiny lead lets the audio thread schedule the attack cleanly.
    this.tlNow = tlNow;
    this.ctxNow = ctxNow;

    const horizon = ctxNow + this.lookahead;
    const b = this.boot;
    let guard = 0;
    while (b.tickAt <= horizon && guard++ < 64) {
      this._fire(bootTickCue(b.idx), b.tickAt, ctxNow);
      b.tickAt += BOOT_TICK_EVERY;
      b.idx++;
    }
    guard = 0;
    while (b.bellAt <= horizon && guard++ < 16) {
      this._fire(bootBellCue(b.bellIdx), b.bellAt, ctxNow);
      b.bellAt += BOOT_BELL_EVERY;
      b.bellIdx++;
    }
    guard = 0;
    while (b.errorIdx < b.errors.length && b.errors[b.errorIdx].t <= tlNow && guard++ < 16) {
      const c = b.errors[b.errorIdx++];
      this._fire(c, ctxNow + BOOT_ERROR_LEAD, ctxNow);
    }
  }

  _syncLoop(ctxNow) {
    const loop = this.loop;
    if (!loop || !loop.cues.length) return;
    const len = loop.length;
    const lc = loop.cues;
    const n = lc.length;
    const horizon = ctxNow + this.lookahead;
    let guard = 0;
    while (guard++ < 4096) {
      const t = this.loopAnchorCtx + this.loopIter * len + lc[this.loopIdx].t;
      if (t > horizon) break;
      this._fire(lc[this.loopIdx], t, ctxNow);
      this.loopIdx++;
      if (this.loopIdx >= n) {
        this.loopIdx = 0;
        this.loopIter++;
        this.loopIters++;
      }
    }
  }

  _fire(cue, when, ctxNow) {
    // Drop cues that are already well in the past (long stall) instead of
    // bunching them up at the current time; small lateness is clamped.
    if (when < ctxNow - 0.07) {
      this.skipped++;
      return;
    }
    if (when < ctxNow + 0.002) when = ctxNow + 0.002;
    this.fired++;
    if (this.onTrigger) this.onTrigger(cue, when);
  }

  /** Timeline second of the next unscheduled main cue (or null). */
  nextCueTime() {
    if (this.mode === 'score' && this.nextIdx < this.cues.length) return this.cues[this.nextIdx].t;
    return null;
  }

  snapshot() {
    return {
      mode: this.mode,
      rate: +this.rate.toFixed(3),
      tlNow: +this.tlNow.toFixed(3),
      fired: this.fired,
      skipped: this.skipped,
      nextCueTl: this.nextCueTime(),
      pendingMain: this.mode === 'score' ? this.cues.length - this.nextIdx : 0,
      loopIter: this.loopIter,
      loopIdx: this.loopIdx,
      bootErrorsFired: this.mode === 'boot' ? this.boot.errorIdx : 0,
      bootErrorsTotal: this.mode === 'boot' ? this.boot.errors.length : 0,
      lookahead: this.lookahead,
    };
  }
}
