import { clamp, smoothstep, easeOutCubic } from '../core/utils.js';

/**
 * ImpactController — timing and envelopes for the monochrome impact cut.
 *
 * One coordinated event driven by the time elapsed since the impact beat.
 * The window is split into five deliberate stages (see schedule.js):
 *
 *   silence    — the world freezes and darkens around a single bright point
 *   blackout   — hard cut to black with one white diagonal slash
 *   silhouette — pure white Santa cut-out, ink, speed lines, diagonal slash
 *   overpower  — inverted black-on-white frame, fractures, shockwave
 *   restore    — hard cut back to colour; warm light, snow released
 *
 * The controller owns no drawing code: the compositions live in
 * `src/fx/sakuga.js`, the camera reads the `punch` / `roll` / `shake`
 * envelopes here, and `main.js` reads the rest.  Everything is deterministic
 * and allocation-free inside the per-frame getters.
 */

export const STAGE = {
  BEFORE: 0,
  SILENCE: 1,
  BLACKOUT: 2,
  SILHOUETTE: 3,
  OVERPOWER: 4,
  RESTORE: 5,
  AFTER: 6,
};

const STAGE_NAMES = ['before', 'silence', 'blackout', 'silhouette', 'overpower', 'restore', 'after'];

/** Extra zoom (on top of the push-in) at the peak of the impact punch. */
export const PUNCH_ZOOM = 0.02;

export class ImpactController {
  constructor() {
    this.age = -100; // seconds since impact (negative before)
    this.peak = 1;
    this.reduceMotion = false;
    this.stage = STAGE.BEFORE;
    this.stageName = 'before';
    this.u = 0; // 0..1 progress within the current stage
    this.wu = 0; // 0..1 progress across the whole impact window
    this.t = -100;
    this.tImpact = 5.0;
    this.tReveal = 5.72;
    this.tSilhouette = 5.19;
    this.shakeDur = 0.2;
    this.glitchDur = 0.2;
    this.ox = 0;
    this.oy = 0;
    this.santaH = 0;
  }

  /** Re-arm for a new performance. */
  configure(sched) {
    const B = sched.beat;
    this.reduceMotion = !!B.reduceMotion;
    this.peak = B.flashPeak;
    this.tImpact = B.tImpact;
    this.tBlackout = B.tBlackout;
    this.tSilhouette = B.tSilhouette;
    this.tOverpower = B.tOverpower;
    this.tRestore = B.tRestore;
    this.tRestoreEnd = B.tRestoreEnd;
    this.tReveal = B.tReveal;
    this.shakeDur = B.shakeDur;
    this.glitchDur = B.glitchDur;
    this.reset();
  }

  reset() {
    this.age = -100;
    this.t = -100;
    this.stage = STAGE.BEFORE;
    this.stageName = 'before';
    this.u = 0;
    this.wu = 0;
  }

  /** Called on the `impact` beat. */
  fire(cx, cy, santaH) {
    this.ox = cx;
    this.oy = cy;
    this.santaH = santaH;
    this.age = 0;
  }

  /**
   * Advance the stage machine. `beat` is the schedule's beat table.
   * Called before the director reads any envelope so every effect in a frame
   * sees the same stage.
   */
  update(t, beat, cx, cy, santaH) {
    const ti = beat && beat.tImpact;
    this.t = t;
    this.age = Number.isFinite(ti) ? t - ti : -100;
    if (cx !== undefined) {
      this.ox = cx;
      this.oy = cy;
      this.santaH = santaH;
    }
    if (!beat || !Number.isFinite(ti)) {
      this.stage = STAGE.BEFORE;
      this.stageName = 'before';
      this.u = 0;
      this.wu = 0;
      return;
    }

    const total = Math.max(0.001, beat.tReveal - beat.tImpact);
    this.wu = clamp((t - ti) / total, 0, 1);

    let stage = STAGE.BEFORE;
    let start = ti;
    let end = ti;
    if (t >= beat.tImpact - 1e-6) {
      if (t < beat.tBlackout - 1e-6) {
        stage = STAGE.SILENCE;
        start = beat.tImpact;
        end = beat.tBlackout;
      } else if (t < beat.tSilhouette - 1e-6) {
        stage = STAGE.BLACKOUT;
        start = beat.tBlackout;
        end = beat.tSilhouette;
      } else if (t < beat.tOverpower - 1e-6) {
        stage = STAGE.SILHOUETTE;
        start = beat.tSilhouette;
        end = beat.tOverpower;
      } else if (t < beat.tRestore - 1e-6) {
        stage = STAGE.OVERPOWER;
        start = beat.tOverpower;
        end = beat.tRestore;
      } else if (t < beat.tRestoreEnd - 1e-6) {
        stage = STAGE.RESTORE;
        start = beat.tRestore;
        end = beat.tRestoreEnd;
      } else {
        stage = STAGE.AFTER;
        start = beat.tRestoreEnd;
        end = beat.tReveal;
      }
    }
    this.stage = stage;
    this.stageName = STAGE_NAMES[stage];
    const span = end - start;
    this.u = span > 1e-6 ? clamp((t - start) / span, 0, 1) : stage === STAGE.AFTER ? 1 : 0;
  }

  /* ---------------------------------------------------------------- */
  /*  Envelopes (all deterministic functions of stage + u)             */
  /* ---------------------------------------------------------------- */

  /**
   * White exposure of the frame (0..1). There is no soft flash: it steps
   * hard from black to the white cut frames and drops away at colour restore.
   */
  get flash() {
    if (this.reduceMotion) {
      const wu = this.wu;
      return this.peak * smoothstep(0, 0.22, wu) * (1 - smoothstep(0.42, 1, wu));
    }
    switch (this.stage) {
      case STAGE.SILHOUETTE:
        return 0.88;
      case STAGE.OVERPOWER:
        return 1;
      case STAGE.RESTORE:
        return 0.55 * (1 - smoothstep(0, 0.5, this.u));
      default:
        return 0;
    }
  }

  /** Visibility of the white cut-out silhouette. */
  get silhouette() {
    if (this.reduceMotion) {
      return 0.5 * smoothstep(0.04, 0.32, this.wu) * (1 - smoothstep(0.58, 1, this.wu));
    }
    switch (this.stage) {
      case STAGE.SILHOUETTE:
      case STAGE.OVERPOWER:
        return 1;
      case STAGE.RESTORE:
        return 1 - smoothstep(0, 0.6, this.u);
      default:
        return 0;
    }
  }

  /** Print misregistration / fracture jitter strength (0..1). */
  get glitch() {
    if (this.reduceMotion) return 0;
    switch (this.stage) {
      case STAGE.SILHOUETTE:
        return 0.35;
      case STAGE.OVERPOWER:
        return 1 - 0.25 * this.u;
      case STAGE.RESTORE:
        return 0.4 * (1 - smoothstep(0, 0.3, this.u));
      default:
        return 0;
    }
  }

  /** Fraction of the frame occupied by a monochrome composition (0..1). */
  get mono() {
    if (this.reduceMotion) return 0;
    switch (this.stage) {
      case STAGE.SILENCE:
      case STAGE.BLACKOUT:
      case STAGE.SILHOUETTE:
      case STAGE.OVERPOWER:
        return 1;
      case STAGE.RESTORE:
        return 1 - smoothstep(0, 0.6, this.u);
      default:
        return 0;
    }
  }

  /** Beat A darkness hold (fades in over the first frames of the silence). */
  get hold() {
    if (this.stage !== STAGE.SILENCE) return 0;
    return clamp(this.age / 0.03, 0, 1);
  }

  /** Diagonal slash sweep progress for the blackout cut (0..1). */
  get slash() {
    if (this.reduceMotion) return 0;
    if (this.stage === STAGE.BLACKOUT) return smoothstep(0, 0.4, this.u);
    if (this.stage === STAGE.SILHOUETTE) return 1;
    return 0;
  }

  /** Camera impact punch, 0..1 (multiplied by PUNCH_ZOOM in main.js). */
  get punch() {
    if (this.reduceMotion) return 0;
    switch (this.stage) {
      case STAGE.SILHOUETTE:
        return easeOutCubic(this.u);
      case STAGE.OVERPOWER:
        return 1;
      case STAGE.RESTORE:
        return 1 - smoothstep(0, 0.65, this.u);
      default:
        return 0;
    }
  }

  /** Camera roll, -1..1 (multiplied by the safe roll limit in main.js). */
  get roll() {
    if (this.reduceMotion) return 0;
    switch (this.stage) {
      case STAGE.SILHOUETTE:
        return easeOutCubic(this.u);
      case STAGE.OVERPOWER:
        return 1;
      case STAGE.RESTORE:
        return 1 - smoothstep(0, 0.7, this.u);
      default:
        return 0;
    }
  }

  /**
   * Camera shake offset (normalized -1..1). One sharp jolt on the silhouette
   * impact with a short rebound; the whole shake lasts `shakeDur` (0.2 s).
   */
  shakeX() {
    if (this.reduceMotion) return 0;
    const q = (this.t - this.tSilhouette) / this.shakeDur;
    if (q < 0 || q >= 1) return 0;
    const env = Math.pow(1 - q, 1.7) * (q < 0.06 ? q / 0.06 : 1);
    return env * (Math.sin(q * 21.0 + 0.35) * 0.82 + Math.sin(q * 47.0 + 1.1) * 0.18);
  }

  shakeY() {
    if (this.reduceMotion) return 0;
    const q = (this.t - this.tSilhouette) / this.shakeDur;
    if (q < 0 || q >= 1) return 0;
    const env = Math.pow(1 - q, 1.7) * (q < 0.06 ? q / 0.06 : 1);
    return env * (-Math.cos(q * 18.5 + 0.35) * 0.78 + Math.sin(q * 41.0 + 0.5) * 0.16);
  }
}
