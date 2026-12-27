import { TAU, clamp, easeInOutCubic, smoothstep, mulberry32 } from '../core/utils.js';

/**
 * Fragments of light spiral out of the dark and settle, pixel by pixel,
 * into the sampled silhouette of Santa.
 */
export class RecoverySystem {
  constructor() {
    this.duration = 4.9;
    this.delay = 0;
    this.raw = 0;
    this.frags = [];
    this.time = 0;
    this.progress = 0;
    this.arrived = 0;
    this.total = 0;
    this.active = false;
    this.targets = null;
    this.layout = null;
  }

  /**
   * @param {object} timing optional { delay, duration } from the cinematic
   *   schedule: the fragments only start moving after `delay` (the silence)
   *   and every last one locks into place when `duration` elapses (the impact).
   */
  reset(targets, layout, compact = false, reduceMotion = false, timing = null) {
    this.targets = targets;
    this.layout = layout;
    this.time = 0;
    this.raw = 0;
    this.progress = 0;
    this.arrived = 0;
    this.total = targets.count;
    this.active = true;
    this.delay = timing ? timing.delay : 0;
    this.duration = timing ? timing.duration : reduceMotion ? 3.6 : 4.9;
    const D = this.duration;
    const rand = mulberry32(4041224);
    const frags = [];
    const n = targets.count;
    for (let i = 0; i < n; i++) {
      // launches are spread across the first third of the gathering phase
      const delay = Math.pow(rand(), reduceMotion ? 1.0 : 1.2) * D * (reduceMotion ? 0.26 : 0.34);
      // travel + delay never exceeds D, so every fragment arrives by impact
      const travel = D * (reduceMotion ? 0.56 : 0.44) + rand() * D * (reduceMotion ? 0.16 : 0.2);
      const reverse = rand() < 0.09;
      frags.push({
        delay,
        travel,
        spin: (reverse ? -1 : 1) * (0.9 + rand() * 2.6) * (reduceMotion ? 0.5 : 1),
        radial: (120 + rand() * 560) * (reduceMotion ? 0.7 : 1),
        bow: (rand() - 0.5) * 70 * (reduceMotion ? 0.5 : 1),
        size: (1.25 + rand() * 2.1 + (rand() > 0.94 ? 1.2 : 0)) * (compact ? 1.06 : 1),
        phase: rand() * TAU,
        trailOn: !reduceMotion && i % 2 === 0,
        spark: i % 5 === 0,
      });
    }
    this.frags = frags;
    this._fitSizes(compact);
  }

  _fitSizes(compact) {
    const s = this.layout?.s ?? 0.6;
    const scale = clamp(s / 0.6, 0.82, 1.25);
    const cssScale = Math.min(scale, 1.15) * (compact ? 1.02 : 1);
    for (const f of this.frags) {
      f.drawSize = clamp(f.size * cssScale, 1.1, 4.8);
    }
  }

  setLayout(layout) {
    this.layout = layout;
  }

  update(dt) {
    if (!this.active) return;
    this.raw += dt;
    if (this.raw <= this.delay) {
      this.arrived = 0;
      return;
    }
    this.time = clamp(this.raw - this.delay, 0, this.duration);
    this.progress = clamp(this.time / this.duration, 0, 1);
    let arrived = 0;
    const t = this.time;
    const frags = this.frags;
    for (let i = 0; i < frags.length; i++) {
      if (t - frags[i].delay >= frags[i].travel) arrived++;
    }
    this.arrived = arrived;
  }

  /** How visible the solid Santa figure should be beneath the dust. */
  get figureAlpha() {
    return smoothstep(0.69, 0.972, this.progress);
  }

  draw(ctx, time) {
    if (!this.targets || !this.layout) return;
    const fade = 1 - smoothstep(0.905, 0.999, this.progress);
    if (fade <= 0.001) return;

    const tg = this.targets;
    const { ox, oy, s } = this.layout;
    const cx = ox + 500 * s;
    const cy = oy + 560 * s;
    const t = this.time;
    const frags = this.frags;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';

    for (let i = 0; i < frags.length; i++) {
      const f = frags[i];
      const local = t - f.delay;
      if (local <= 0) continue;

      const tx = ox + tg.x[i] * s;
      const ty = oy + tg.y[i] * s;
      const dx = tx - cx;
      const dy = ty - cy;
      const rt = Math.sqrt(dx * dx + dy * dy);
      const at = Math.atan2(dy, dx);
      const q = local / f.travel;

      let x = tx;
      let y = ty;
      const qc = q < 1 ? q : 1;
      const e = q < 1 ? easeInOutCubic(qc) : 1;
      const swirl = 1 - e;

      if (q < 1) {
        const ang = at + f.spin * swirl;
        const rad = rt + f.radial * s * swirl + Math.sin(qc * Math.PI) * f.bow * s;
        x = cx + Math.cos(ang) * rad;
        y = cy + Math.sin(ang) * rad;

        // comet-like trail for a subset of airborne fragments
        if (f.trailOn && q > 0.03 && q < 0.95) {
          ctx.strokeStyle = tg.fill[i];
          // two nested arcs give each fragment a tapered comet tail
          for (let pass = 0; pass < 2; pass++) {
            const qp = q - (pass === 0 ? 0.062 : 0.03);
            if (qp <= 0) continue;
            const ep = easeInOutCubic(qp);
            const angP = at + f.spin * (1 - ep);
            const radP = rt + f.radial * s * (1 - ep) + Math.sin(qp * Math.PI) * f.bow * s;
            const px = cx + Math.cos(angP) * radP;
            const py = cy + Math.sin(angP) * radP;
            ctx.globalAlpha = fade * (pass === 0 ? 0.12 : 0.26) * Math.sin(qc * Math.PI);
            ctx.lineWidth = f.drawSize * (pass === 0 ? 0.85 : 0.5);
            ctx.beginPath();
            ctx.moveTo(px, py);
            ctx.lineTo(x, y);
            ctx.stroke();
          }
        }
      }

      const birth = smoothstep(0, 0.12, qc);
      const shimmer = 0.8 + 0.2 * Math.sin(t * 3.4 + f.phase);
      const alpha = fade * birth * shimmer * (q < 1 ? 0.92 : 0.82);
      if (alpha < 0.01) continue;

      const size = f.drawSize * (q < 1 ? 1.2 - 0.2 * e : 1);
      const hs = size * 0.5;
      const gs = size * 3.1;

      // soft square halo
      ctx.globalAlpha = alpha * 0.15;
      ctx.fillStyle = tg.fill[i];
      ctx.fillRect(x - gs * 0.5, y - gs * 0.5, gs, gs);

      // bright fragment core
      ctx.globalAlpha = alpha;
      ctx.fillStyle = tg.fill[i];
      ctx.fillRect(x - hs, y - hs, size, size);

      // cross-shaped sparkles on some fragments
      if (f.spark) {
        ctx.globalAlpha = alpha * 0.75;
        ctx.fillRect(x - hs * 0.42, y - size * 1.1, hs * 0.84, size * 2.2);
        ctx.fillRect(x - size * 1.1, y - hs * 0.42, size * 2.2, hs * 0.84);
      }
    }

    ctx.restore();
  }
}
