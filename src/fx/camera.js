/**
 * Lightweight 2D camera: push-in zoom around Santa plus a very short,
 * controlled impact punch: a fast extra zoom, a small roll along the impact
 * diagonal and a sharp decaying shake. Everything is applied with a single
 * canvas transform so every world layer (void, fragments, Santa, rays, front
 * snow) stays perfectly registered.
 *
 * The camera never exposes an edge: `safeRoll()` and `shakeLimit()` solve for
 * the largest rotation / shake that keeps every viewport corner covered by
 * the zoomed world rectangle, so the transforms are free to be driven by
 * envelopes without per-case tuning.
 */
export class Camera {
  constructor() {
    this.zoom = 1;
    this.fx = 0;
    this.fy = 0;
    this.sx = 0;
    this.sy = 0;
    this.roll = 0;
    this.active = false;
  }

  setFocus(x, y) {
    this.fx = x;
    this.fy = y;
  }

  /** Set the resolved view for this frame (world units = CSS pixels). */
  set(zoom, shakeX, shakeY, roll = 0) {
    if (!(zoom > 0)) zoom = 1;
    if (!Number.isFinite(shakeX)) shakeX = 0;
    if (!Number.isFinite(shakeY)) shakeY = 0;
    if (!Number.isFinite(roll)) roll = 0;
    this.zoom = zoom;
    this.sx = shakeX;
    this.sy = shakeY;
    this.roll = roll;
    this.active =
      Math.abs(zoom - 1) > 1e-5 ||
      Math.abs(shakeX) > 0.01 ||
      Math.abs(shakeY) > 0.01 ||
      Math.abs(roll) > 1e-5;
  }

  /** Apply the camera in CSS-pixel world space on top of the DPR scale. */
  apply(ctx, dpr) {
    if (!this.active) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }
    const z = this.zoom;
    const c = Math.cos(this.roll);
    const s = Math.sin(this.roll);
    // screen = focus + shake + z * R(roll) * (p - focus)
    const a = dpr * z * c;
    const b = dpr * z * s;
    const cc = -dpr * z * s;
    const d = dpr * z * c;
    const e = dpr * (this.fx + this.sx - z * (c * this.fx - s * this.fy));
    const f = dpr * (this.fy + this.sy - z * (s * this.fx + c * this.fy));
    ctx.setTransform(a, b, cc, d, e, f);
  }

  /**
   * True when every viewport corner maps back inside the world rectangle for
   * the given shake/roll and all four sign combinations of (|sx|, |sy|) <= s.
   */
  _clear(w, h, s, roll) {
    const z = this.zoom;
    if (!(z > 1.0001)) return false;
    const c = Math.cos(roll);
    const sn = Math.sin(roll);
    const fx = this.fx;
    const fy = this.fy;
    for (let ci = 0; ci < 4; ci++) {
      const px = ci === 0 || ci === 2 ? 0 : w;
      const py = ci < 2 ? 0 : h;
      for (let si = 0; si < 4; si++) {
        const sx = si === 0 || si === 2 ? -s : s;
        const sy = si < 2 ? -s : s;
        const dx = px - fx - sx;
        const dy = py - fy - sy;
        // inverse: p = focus + R(-roll) * (corner - focus - shake) / z
        const wx = fx + (dx * c + dy * sn) / z;
        const wy = fy + (-dx * sn + dy * c) / z;
        if (wx < 0.5 || wx > w - 0.5 || wy < 0.5 || wy > h - 0.5) return false;
      }
    }
    return true;
  }

  /** Largest roll (radians, unsigned) that keeps the frame edge-free. */
  safeRoll(w, h) {
    if (!(this.zoom > 1.0001)) return 0;
    let r = 0.06;
    for (let i = 0; i < 8; i++) {
      if (this._clear(w, h, 0, r)) return r;
      r *= 0.5;
    }
    return 0;
  }

  /** Largest shake offset (CSS px) that keeps the frame edge-free. */
  shakeLimit(w, h) {
    if (!(this.zoom > 1.0001)) return 0;
    const marginX = Math.min(this.fx, w - this.fx) * (this.zoom - 1);
    const marginY = Math.min(this.fy, h - this.fy) * (this.zoom - 1);
    let s = Math.max(0, Math.min(marginX, marginY) * 0.82);
    if (this.roll === 0) return s;
    while (s > 0.25 && !this._clear(w, h, s, this.roll)) s *= 0.72;
    return s > 0.25 ? s : 0;
  }
}
