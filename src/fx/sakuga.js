import { TAU, clamp, lerp, mulberry32, smoothstep, easeOutCubic } from '../core/utils.js';

/**
 * SakugaFrames — procedural monochrome impact-frame compositor.
 *
 * Every composition is generated from fixed seeds at layout time into Path2D
 * objects (no images, no per-frame allocations) and filled as flat two-tone
 * art: near-black ink on paper white, plus the pure white Santa cut-out.
 *
 *   blackout   — hard cut to black, one sharp white diagonal slash
 *   silhouette — white cut-out Santa on black, ink bloom, converging speed
 *                lines, white diagonal blade and torn negative-space slabs
 *   overpower  — inverted paper-white frame: black negative slabs, dense
 *                speed lines, geometric fractures, ink bloom, expanding white
 *                shockwave and misregistered print bands
 *   restore    — short paper-shard peel over the colour frame
 *   gentle     — reduced-motion veil (soft monochrome fading into colour)
 *
 * Coordinates are CSS pixels in the logical viewport. Camera punch / roll /
 * shake are applied inside each draw call so the compositions feel the
 * impact exactly like the rest of the world.
 */

const INK = '#050507';
const PAPER = '#F5F2EA';
const WHITE = '#FFFFFF';

/* ---------------------------------------------------------------------- */
/*  Build-time geometry helpers (allocations only happen in setLayout)    */
/* ---------------------------------------------------------------------- */

function blob(p, cx, cy, r, rand, lobes = 14, rough = 0.4, rot = 0, sx = 1, sy = 1) {
  const n = lobes;
  const xs = new Array(n);
  const ys = new Array(n);
  for (let i = 0; i < n; i++) {
    const a = rot + (i / n) * TAU;
    const rr = r * (1 - rough * 0.52 + rough * rand());
    xs[i] = cx + Math.cos(a) * rr * sx;
    ys[i] = cy + Math.sin(a) * rr * sy;
  }
  const mx = (xs[n - 1] + xs[0]) / 2;
  const my = (ys[n - 1] + ys[0]) / 2;
  p.moveTo(mx, my);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    p.quadraticCurveTo(xs[i], ys[i], (xs[i] + xs[j]) / 2, (ys[i] + ys[j]) / 2);
  }
  p.closePath();
}

function spike(p, x, y, ang, len, width) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  const nx = -s;
  const ny = c;
  p.moveTo(x - nx * width, y - ny * width);
  p.quadraticCurveTo(
    x + c * len * 0.52 - nx * width * 0.34,
    y + s * len * 0.52 - ny * width * 0.34,
    x + c * len,
    y + s * len,
  );
  p.quadraticCurveTo(
    x + c * len * 0.52 + nx * width * 0.3,
    y + s * len * 0.52 + ny * width * 0.3,
    x + nx * width,
    y + ny * width,
  );
  p.closePath();
}

function drop(p, x, y, r, rand, n = 7, ang = 0) {
  const c = Math.cos(ang);
  const s = Math.sin(ang);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    const rr = r * (0.55 + 0.65 * rand());
    const lx = Math.cos(a) * rr * 1.25;
    const ly = Math.sin(a) * rr * 0.85;
    const px = x + lx * c - ly * s;
    const py = y + lx * s + ly * c;
    if (i === 0) p.moveTo(px, py);
    else p.lineTo(px, py);
  }
  p.closePath();
}

function splat(p, x, y, r, rand, ang = 0) {
  blob(p, x, y, r, rand, 12, 0.48, ang, 1, 0.86);
  const n = 4 + Math.floor(rand() * 4);
  for (let i = 0; i < n; i++) {
    const a = ang + (rand() - 0.5) * 2.2 + (i % 2 ? 0 : Math.PI);
    const d = r * (1.25 + 1.3 * rand());
    drop(p, x + Math.cos(a) * d, y + Math.sin(a) * d * 0.9, Math.max(1, r * (0.09 + 0.16 * rand())), rand, 6, a);
  }
}

/* ---------------------------------------------------------------------- */
/*  SakugaFrames                                                           */
/* ---------------------------------------------------------------------- */

export class SakugaFrames {
  constructor() {
    this.ready = false;
    this.w = 0;
    this.h = 0;
    this.cx = 0;
    this.cy = 0;
    this.santaH = 600;
    this.K = 1; // frame diagonal
    this.U = 1; // frame short side
    this.axis = -0.36; // impact diagonal (lower-left → upper-right)
    this.tx = 1;
    this.ty = 0;
    this.nx = 0;
    this.ny = 1;
    this.coreR = 360;
    this.exX = 0; // speed-line exclusion ellipse (half axes)
    this.exY = 0;
    this.cut = [];
    this.power = [];
    this.peel = [];
  }

  /**
   * (Re)generate every composition for the current viewport and Santa centre.
   * Deterministic: identical inputs always produce identical frames.
   */
  setLayout(w, h, layout) {
    if (!(w > 0 && h > 0) || !layout) return;
    const s = layout.s;
    const cx = layout.ox + 500 * s;
    const cy = layout.oy + 560 * s;
    const santaH = 1160 * s;
    this.w = w;
    this.h = h;
    this.cx = cx;
    this.cy = cy;
    this.santaH = santaH;
    this.layout = layout;
    this.K = Math.hypot(w, h);
    this.U = Math.min(w, h);
    const aspect = w / h;
    this.axis = -(aspect > 1.15 ? 0.36 : aspect > 0.8 ? 0.46 : 0.6);
    const c = Math.cos(this.axis);
    const sn = Math.sin(this.axis);
    this.tx = c;
    this.ty = sn;
    this.nx = -sn;
    this.ny = c;
    this.coreR = santaH * 0.6;
    this.exX = santaH * 0.52;
    this.exY = santaH * 0.47;

    // diagonal coordinates of the frame corners
    const q = (x, y) => (x - cx) * this.nx + (y - cy) * this.ny;
    this.qTL = q(0, 0);
    this.qTR = q(w, 0);
    this.qBL = q(0, h);
    this.qBR = q(w, h);

    // slab thresholds: f = 0 → slab fills the whole edge, f = 1 → empty corner
    this.qA = this.qTR + (this.qTL - this.qTR) * 0.44; // white slab, top-left (C)
    this.qB = this.qBL + (this.qBR - this.qBL) * 0.44; // white slab, bottom-right (C)
    this.qA2 = this.qTR + (this.qTL - this.qTR) * 0.24; // black slab, top-left (D)
    this.qB2 = this.qBL + (this.qBR - this.qBL) * 0.22; // black slab, bottom-right (D)

    this.cut = [this._buildSilhouetteVariant(0x51ca01), this._buildSilhouetteVariant(0x51ca02)];
    this.power = [
      this._buildPowerVariant(0xd00d01, 0),
      this._buildPowerVariant(0xd00d02, 1),
      this._buildPowerVariant(0xd00d03, 2),
    ];
    this.peel = this._buildPeel(0x7ee1);
    this.ready = true;
  }

  /* ---------------------------------------------------------------- */
  /*  Camera helper                                                    */
  /* ---------------------------------------------------------------- */

  _applyCam(ctx, dpr, cam) {
    if (!cam) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return;
    }
    const z = cam.zoom || 1;
    const c = Math.cos(cam.roll || 0);
    const s = Math.sin(cam.roll || 0);
    const cx = this.cx;
    const cy = this.cy;
    const dx = cam.dx || 0;
    const dy = cam.dy || 0;
    ctx.setTransform(
      dpr * z * c,
      dpr * z * s,
      -dpr * z * s,
      dpr * z * c,
      dpr * (cx + dx - z * (c * cx - s * cy)),
      dpr * (cy + dy - z * (s * cx + c * cy)),
    );
  }

  /* ---------------------------------------------------------------- */
  /*  Generators                                                       */
  /* ---------------------------------------------------------------- */

  /** Torn half-plane: jagged edge along the diagonal, solid on one side. */
  _jagHalf(p, side, q0, rand, amp) {
    const { cx, cy, tx, ty, nx, ny, K } = this;
    const N = 42;
    const L = K * 1.15;
    const E = K * 2.4;
    const bx = cx + nx * q0;
    const by = cy + ny * q0;
    const xs = new Array(N + 1);
    const ys = new Array(N + 1);
    for (let i = 0; i <= N; i++) {
      const sn = -L + (2 * L * i) / N;
      let off = (rand() - 0.5) * amp;
      if (i % 3 === 1) off += (rand() < 0.6 ? 1 : -1) * amp * (1.1 + rand() * 1.7);
      if (i % 7 === 4) off -= side * amp * (1.8 + rand() * 1.8);
      xs[i] = bx + tx * sn + nx * off * side;
      ys[i] = by + ty * sn + ny * off * side;
    }
    p.moveTo(xs[0], ys[0]);
    for (let i = 1; i <= N; i++) p.lineTo(xs[i], ys[i]);
    p.lineTo(xs[N] + nx * side * E, ys[N] + ny * side * E);
    p.lineTo(xs[0] + nx * side * E, ys[0] + ny * side * E);
    p.closePath();
  }

  /** Long tapered brush blade along `ang`, centred on (cx + n*off, cy + n*off). */
  _blade(p, offN, length, belly, ang, rand) {
    const { cx, cy, nx, ny } = this;
    const c = Math.cos(ang);
    const s = Math.sin(ang);
    const vx = -s;
    const vy = c;
    const bx = cx + nx * offN;
    const by = cy + ny * offN;
    const N = 18;
    // leading edge
    for (let i = 0; i <= N; i++) {
      const q = -1 + (2 * i) / N;
      const prof = Math.pow(Math.max(0, 1 - q * q), 1.12) * (1 + 0.24 * q);
      const th = belly * prof * 0.6 + (rand() - 0.5) * belly * 0.1 * prof;
      const x = bx + c * q * length * 0.5 + vx * th;
      const y = by + s * q * length * 0.5 + vy * th;
      if (i === 0) p.moveTo(x, y);
      else p.lineTo(x, y);
    }
    // trailing edge (slimmer, with one dry-brush bite)
    const biteAt = Math.round(N * (0.56 + rand() * 0.16));
    for (let i = N; i >= 0; i--) {
      const q = -1 + (2 * i) / N;
      const prof = Math.pow(Math.max(0, 1 - q * q), 1.12) * (1 + 0.24 * q);
      const bite = i === biteAt ? 0.25 : i === biteAt - 1 ? 0.6 : 1;
      const th = belly * prof * 0.4 * bite + (rand() - 0.5) * belly * 0.08 * prof;
      p.lineTo(bx + c * q * length * 0.5 - vx * th, by + s * q * length * 0.5 - vy * th);
    }
    p.closePath();

    // companion hairline slash
    const off2 = belly * 0.92 + 5;
    const L2 = length * 0.6;
    const h2 = belly * 0.085 + 1.4;
    const cx2 = bx + vx * off2;
    const cy2 = by + vy * off2;
    p.moveTo(cx2 - c * L2 * 0.42, cy2 - s * L2 * 0.42);
    p.lineTo(cx2 + c * L2 * 0.1 + vx * h2, cy2 + s * L2 * 0.1 + vy * h2);
    p.lineTo(cx2 + c * L2 * 0.46, cy2 + s * L2 * 0.46);
    p.lineTo(cx2 + c * L2 * 0.06 - vx * h2 * 0.8, cy2 + s * L2 * 0.06 - vy * h2 * 0.8);
    p.closePath();
  }

  /** Radius of the exclusion ellipse around Santa in direction `a`. */
  _exR(a) {
    const c = Math.cos(a) / this.exX;
    const s = Math.sin(a) / this.exY;
    return 1 / Math.sqrt(c * c + s * s);
  }

  /** Converging hand-drawn speed lines (filled tapered wedges + hairlines). */
  _speedLines(p, rand, o) {
    const { cx, cy, K, U, axis } = this;
    const r1 = o.r1;
    const wMul = o.wMul || 1;
    const pad = o.pad || 1.06;
    const n = o.n;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + (rand() - 0.5) * (TAU / n) * 1.05;
      // asymmetric density: heavier along the impact diagonal
      const along = Math.cos(a - axis);
      const dens = 0.34 + 0.42 * Math.abs(along) + 0.2 * Math.cos(2 * (a - axis) + 0.7);
      if (rand() > dens + 0.2) continue;
      const rEx = this._exR(a) * pad;
      const inner = rEx * (1.0 + 0.26 * rand());
      const outer = r1 * (0.88 + 0.26 * rand());
      const fat = rand() < 0.11;
      const halfAng = (fat ? 0.011 + 0.025 * rand() : 0.0011 + 0.004 * rand()) * (0.65 + 0.7 * dens) * wMul;
      const awO = Math.tan(halfAng) * outer;
      const twist = (rand() - 0.5) * 0.055;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = -sa;
      const vy = ca;
      const rMid = inner + (outer - inner) * 0.52;
      const awM = awO * 0.55;
      const latM = twist * rMid;
      // outer-left, outer-right, mid-right, tip, mid-left
      p.moveTo(cx + ca * outer - vx * awO, cy + sa * outer - vy * awO);
      p.lineTo(cx + ca * outer + vx * awO, cy + sa * outer + vy * awO);
      p.lineTo(cx + ca * rMid + vx * (latM + awM), cy + sa * rMid + vy * (latM + awM));
      p.lineTo(cx + ca * inner + vx * (twist * inner), cy + sa * inner + vy * (twist * inner));
      p.lineTo(cx + ca * rMid + vx * (latM - awM), cy + sa * rMid + vy * (latM - awM));
      p.closePath();
    }
    // fine outer hairlines
    const hairs = o.hairs || 0;
    for (let i = 0; i < hairs; i++) {
      const a = rand() * TAU;
      const along = Math.cos(a - axis);
      const dens = 0.32 + 0.45 * Math.abs(along) + 0.2 * Math.cos(2 * (a - axis) + 0.7);
      if (rand() > dens + 0.12) continue;
      const rStart = this._exR(a) * (pad + 0.1 + 0.34 * rand());
      const len = K * (0.04 + 0.2 * rand());
      const hw = Math.max(0.7, (0.001 + 0.0022 * rand()) * U) * wMul;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = -sa;
      const vy = ca;
      p.moveTo(cx + ca * rStart - vx * hw, cy + sa * rStart - vy * hw);
      p.lineTo(cx + ca * (rStart + len) - vx * hw * 1.7, cy + sa * (rStart + len) - vy * hw * 1.7);
      p.lineTo(cx + ca * (rStart + len) + vx * hw * 1.7, cy + sa * (rStart + len) + vy * hw * 1.7);
      p.lineTo(cx + ca * rStart + vx * hw, cy + sa * rStart + vy * hw);
      p.closePath();
    }
  }

  /** Irregular ink bloom with spikes along the impact axis and flung droplets. */
  _inkBloom(p, x, y, rx, ry, rand, o) {
    const { cx, cy, K } = this;
    const ang = this.axis;
    blob(p, x, y, 1, rand, 22, 0.3, ang, rx, ry);
    // secondary lobes
    for (let i = 0; i < 6; i++) {
      const a = ang + (i % 2 ? Math.PI : 0) + (rand() - 0.5) * 2.2;
      const d = 0.5 + 0.4 * rand();
      const bx = x + Math.cos(a) * rx * d * 0.78;
      const by = y + Math.sin(a) * ry * d * 0.78;
      const r = Math.min(rx, ry) * (0.24 + 0.26 * rand());
      blob(p, bx, by, r, rand, 12, 0.44, rand() * TAU);
    }
    const rimX = rx * 0.74;
    const rimY = ry * 0.74;
    // spikes: mostly along the diagonal, a few wild ones
    for (let i = 0; i < o.spikes; i++) {
      const wild = rand() < 0.24;
      const a = wild ? rand() * TAU : ang + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 0.92;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const sx = x + ca * rimX * (0.86 + 0.18 * rand());
      const sy = y + sa * rimY * (0.86 + 0.18 * rand());
      const len = (wild ? Math.min(rx, ry) * (0.28 + 0.4 * rand()) : Math.min(rx, ry) * (o.spikeLen || 0.9) * (0.45 + 0.8 * rand()));
      const width = Math.max(2.4, rx * 0.062) * (0.55 + 0.85 * rand());
      spike(p, sx, sy, a, len, width);
    }
    // flung droplets
    for (let i = 0; i < o.drops; i++) {
      const a = ang + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 1.25;
      const d = Math.min(rx, ry) * (1.18 + 1.35 * rand());
      const px = x + Math.cos(a) * d * 1.12;
      const py = y + Math.sin(a) * d * 0.95;
      if (px < -K * 0.1 || px > this.w + K * 0.1 || py < -K * 0.1 || py > this.h + K * 0.1) continue;
      const rr = Math.max(1.1, Math.min(rx, ry) * (0.012 + 0.028 * rand()));
      drop(p, px, py, rr, rand, 7, a);
    }
  }

  /** Jagged fracture ring + radial cracks with branches. */
  _fracture(bold, thin, rand) {
    const { cx, cy, K, coreR } = this;
    // jagged ring
    const N = 30;
    const rr = coreR * 0.99;
    for (let i = 0; i <= N; i++) {
      const a = (i / N) * TAU;
      const r = rr * (0.93 + 0.11 * rand());
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) bold.moveTo(x, y);
      else bold.lineTo(x, y);
    }
    bold.closePath();
    // radial cracks
    const prim = 13;
    for (let i = 0; i < prim; i++) {
      let a = (i / prim) * TAU + (rand() - 0.5) * 0.32;
      let r = rr * (0.94 + 0.08 * rand());
      let px = cx + Math.cos(a) * r;
      let py = cy + Math.sin(a) * r;
      const segs = 4 + Math.floor(rand() * 3);
      for (let s = 0; s < segs; s++) {
        a += (rand() - 0.5) * 0.26;
        r += K * (0.075 + 0.14 * rand());
        const nx = cx + Math.cos(a) * r;
        const ny = cy + Math.sin(a) * r;
        bold.moveTo(px, py);
        bold.lineTo(nx, ny);
        if (rand() < 0.62 && s < segs - 1) {
          const ba = a + (rand() < 0.5 ? -1 : 1) * (0.36 + 0.42 * rand());
          const bl = K * (0.05 + 0.13 * rand());
          thin.moveTo(nx, ny);
          thin.lineTo(nx + Math.cos(ba) * bl, ny + Math.sin(ba) * bl);
          if (rand() < 0.45) {
            const b2 = ba + (rand() - 0.5) * 0.7;
            const l2 = bl * (0.4 + 0.4 * rand());
            thin.moveTo(nx + Math.cos(ba) * bl, ny + Math.sin(ba) * bl);
            thin.lineTo(nx + Math.cos(ba) * bl + Math.cos(b2) * l2, ny + Math.sin(ba) * bl + Math.sin(b2) * l2);
          }
        }
        px = nx;
        py = ny;
      }
    }
    // concentric zigzag connector (second fracture ring, partial)
    const start = rand() * TAU;
    const span = 2.2 + rand() * 1.6;
    const r2 = coreR * (1.32 + 0.1 * rand());
    const M = 14;
    for (let i = 0; i <= M; i++) {
      const a = start + (i / M) * span;
      const r = r2 * (i % 2 ? 0.93 : 1.07);
      const x = cx + Math.cos(a) * r;
      const y = cy + Math.sin(a) * r;
      if (i === 0) thin.moveTo(x, y);
      else thin.lineTo(x, y);
    }
  }

  /** Sharp geometric shard splinters radiating past the core. */
  _shards(p, rand, count, rBase, lenMin, lenMax, widMul) {
    const { cx, cy, K, U } = this;
    for (let i = 0; i < count; i++) {
      const along = Math.cos((i / count) * TAU - this.axis);
      const a = (i / count) * TAU + (rand() - 0.5) * 0.4;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      const vx = -sa;
      const vy = ca;
      const r0 = rBase * (0.92 + 0.22 * rand());
      const len = K * (lenMin + (lenMax - lenMin) * rand()) * (0.72 + 0.4 * Math.abs(along));
      const hw = Math.max(2.2, U * (0.008 + 0.02 * rand())) * widMul;
      // kite-like splinter: narrow base, belly, needle tip
      p.moveTo(cx + ca * r0 - vx * hw * 0.35, cy + sa * r0 - vy * hw * 0.35);
      p.lineTo(cx + ca * (r0 + len * 0.28) - vx * hw, cy + sa * (r0 + len * 0.28) - vy * hw);
      p.lineTo(cx + ca * (r0 + len), cy + sa * (r0 + len));
      p.lineTo(cx + ca * (r0 + len * 0.24) + vx * hw * 0.7, cy + sa * (r0 + len * 0.24) + vy * hw * 0.7);
      p.closePath();
    }
  }

  /* ---------------------------------------------------------------- */
  /*  Variant builders                                                 */
  /* ---------------------------------------------------------------- */

  /** Beat C — white silhouette on black (two hand-drawn key variants). */
  _buildSilhouetteVariant(seed) {
    const rand = mulberry32(seed);
    const { cx, cy, K, U, santaH } = this;
    const white = new Path2D();
    const ink = new Path2D();
    const spray = new Path2D();
    const coreR = santaH * 0.6;

    // torn paper negative-space slabs (top-left + bottom-right)
    this._jagHalf(white, -1, this.qA, rand, U * 0.05);
    this._jagHalf(white, 1, this.qB, rand, U * 0.055);

    // diagonal blade: the blackout slash, now a wide brush stroke
    this._blade(white, 0, K * 1.12, U * (0.115 + 0.035 * rand()), this.axis, rand);

    // converging speed lines around the core
    this._speedLines(white, rand, { n: 78, hairs: 110, r1: K * 1.02, wMul: 1.05, pad: 1.07 });

    // ink bloom behind Santa (hides the middle of the blade, separates the cut-out)
    this._inkBloom(
      ink,
      cx + (rand() - 0.5) * U * 0.04,
      cy + (rand() - 0.5) * U * 0.04,
      santaH * 0.56,
      santaH * 0.49,
      rand,
      { spikes: 22, drops: 26, spikeLen: 1.05 },
    );

    // ink splats biting into the blade / slabs away from the figure
    const c = Math.cos(this.axis);
    const s = Math.sin(this.axis);
    const vx = -s;
    const vy = c;
    for (let i = 0; i < 5; i++) {
      const side = i % 2 ? 1 : -1;
      const along = side * K * (0.22 + 0.24 * rand());
      const off = side * U * (0.05 + 0.14 * rand());
      const px = cx + c * along + vx * off;
      const py = cy + s * along + vy * off;
      splat(ink, px, py, U * (0.022 + 0.036 * rand()), rand, this.axis + (rand() - 0.5) * 1.2);
    }

    // white spray droplets thrown over the ink (kept clear of the face)
    for (let i = 0; i < 26; i++) {
      const a = this.axis + (rand() < 0.5 ? 0 : Math.PI) + (rand() - 0.5) * 1.5;
      const d = coreR * (1.12 + 1.15 * rand());
      const px = cx + Math.cos(a) * d * 1.05;
      const py = cy + Math.sin(a) * d * 0.9;
      if (px < 4 || px > this.w - 4 || py < 4 || py > this.h - 4) continue;
      drop(spray, px, py, Math.max(1.2, U * (0.003 + 0.008 * rand())), rand, 6, a);
    }

    return {
      white,
      ink,
      spray,
      cfg: { scale: 0.972, dx: -0.004, dy: -0.004, rot: -0.012 },
    };
  }

  /** Beat D — inverted overpower frame (three hand-drawn key variants). */
  _buildPowerVariant(seed, idx) {
    const rand = mulberry32(seed);
    const { cx, cy, K, U, santaH, w, h } = this;
    const black = new Path2D();
    const bold = new Path2D();
    const thin = new Path2D();
    const whiteOver = new Path2D();
    const coreR = santaH * 0.6;

    // huge black negative-space slabs
    this._jagHalf(black, -1, this.qA2, rand, U * 0.065);
    this._jagHalf(black, 1, this.qB2, rand, U * 0.07);

    // dense, heavy black speed lines
    this._speedLines(black, rand, { n: 104, hairs: 120, r1: K * 1.05, wMul: 1.5, pad: 1.06 });

    // geometric fracture + splinters
    this._fracture(bold, thin, rand);
    this._shards(black, rand, 19, coreR * 1.02, 0.14, 0.44, 1.15);

    // ink bloom (wide enough to keep the whole cut-out backed by ink)
    this._inkBloom(
      black,
      cx + (rand() - 0.5) * U * 0.05,
      cy + (rand() - 0.5) * U * 0.05,
      santaH * 0.62,
      santaH * 0.57,
      rand,
      { spikes: 27, drops: 34, spikeLen: 1.15 },
    );

    // ink splats in the white corridor, outside the core
    const c = Math.cos(this.axis);
    const s = Math.sin(this.axis);
    const vx = -s;
    const vy = c;
    for (let i = 0; i < 6; i++) {
      const along = (rand() < 0.5 ? -1 : 1) * K * (0.2 + 0.22 * rand());
      const off = (rand() - 0.5) * U * 0.3;
      splat(black, cx + c * along + vx * off, cy + s * along + vy * off, U * (0.02 + 0.035 * rand()), rand, this.axis + (rand() - 0.5) * 1.4);
    }

    // large white shard-blades slicing across the black slabs (far from centre)
    for (let i = 0; i < 9; i++) {
      const side = i % 2 ? 1 : -1;
      const along = side * K * (0.2 + 0.3 * rand());
      const off = (rand() < 0.5 ? -1 : 1) * U * (0.24 + 0.18 * rand());
      const bx = cx + c * along + vx * off;
      const by = cy + s * along + vy * off;
      const ang = this.axis + (rand() - 0.5) * 0.7;
      const len = K * (0.09 + 0.16 * rand());
      const hw = U * (0.008 + 0.02 * rand());
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      const qx = -sa;
      const qy = ca;
      whiteOver.moveTo(bx - ca * len * 0.5, by - sa * len * 0.5);
      whiteOver.lineTo(bx + qx * hw, by + qy * hw);
      whiteOver.lineTo(bx + ca * len * 0.5, by + sa * len * 0.5);
      whiteOver.lineTo(bx + ca * len * 0.12 - qx * hw * 0.7, by + sa * len * 0.12 - qy * hw * 0.7);
      whiteOver.closePath();
    }

    // misregistered print bands (displacement of the surrounding composition)
    const j0 = (rand() - 0.5) * 0.05;
    const j1 = (rand() - 0.5) * 0.05;
    const y1 = h * (0.33 + j0);
    const y2 = h * (0.66 + j1);
    const dir = idx % 2 === 0 ? 1 : -1;
    const mag = 0.011 + 0.005 * rand();
    const bands = [
      { y0: -h, y1, dx: dir * w * mag * (0.55 + 0.4 * rand()), dy: -dir * h * 0.004 },
      { y0: y1, y1: y2, dx: -dir * w * mag * (0.9 + 0.5 * rand()), dy: dir * h * 0.005 },
      { y0: y2, y1: h * 2, dx: dir * w * mag * (0.4 + 0.5 * rand()), dy: 0 },
    ];

    return {
      black,
      bold,
      thin,
      whiteOver,
      bands,
      wBold: Math.max(2.6, U * 0.0052),
      wThin: Math.max(1.3, U * 0.0024),
      cfg: {
        scale: [0.986, 0.998, 0.992][idx],
        dx: [-0.003, 0.005, -0.002][idx],
        dy: [-0.004, -0.002, -0.003][idx],
        rot: [-0.013, 0.011, -0.006][idx],
      },
    };
  }

  /** Beat E — short paper-shard peel over the returning colour. */
  _buildPeel(seed) {
    const rand = mulberry32(seed);
    const { w, h, U, K, cx, cy, axis } = this;
    const shards = [];
    const corners = [
      [0, 0, -1, -1],
      [w, 0, 1, -1],
      [0, h, -1, 1],
      [w, h, 1, 1],
    ];
    for (let i = 0; i < 4; i++) {
      const [x, y, sx, sy] = corners[i];
      // corner chip (triangle hugging the frame corner, sliding outward)
      const a = U * (0.1 + 0.07 * rand());
      const b = U * (0.07 + 0.06 * rand());
      shards.push({
        x,
        y,
        pts: [0, 0, sx * a, sy * b * 0.25, sx * b * 0.35, sy * a * 0.8],
        dx: sx * U * (0.38 + 0.12 * rand()),
        dy: sy * U * (0.3 + 0.1 * rand()),
        rot: 0,
        spin: sx * sy * 0.5,
        sc: 1,
        c: i % 2,
      });
      // long streak along the diagonal flying out of the corner
      const len = K * (0.1 + 0.08 * rand());
      const hw = U * (0.007 + 0.008 * rand());
      const ang = axis + (i % 2 ? 0.35 : -0.35) * (sx * sy) + (rand() - 0.5) * 0.3;
      const px = sx > 0 ? w - U * 0.06 : U * 0.06;
      const py = sy > 0 ? h - U * 0.06 : U * 0.06;
      const ca = Math.cos(ang);
      const sa = Math.sin(ang);
      shards.push({
        x: px,
        y: py,
        pts: [-ca * len * 0.5, -sa * len * 0.5, -sa * hw, ca * hw, ca * len * 0.5, sa * len * 0.5, sa * hw * 0.6, -ca * hw * 0.6],
        dx: sx * K * 0.22 + ca * K * 0.05,
        dy: sy * K * 0.22 + sa * K * 0.05,
        rot: 0,
        spin: 0,
        sc: 1.15,
        c: 1 - (i % 2),
      });
    }
    // two diagonal slashes tearing out along the impact axis
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1;
      const len = K * 0.34;
      const hw = U * 0.012;
      shards.push({
        x: cx + side * K * 0.22,
        y: cy + side * K * 0.2,
        pts: [-len, 0, -len * 0.25, hw, len * 0.55, 0, -len * 0.2, -hw],
        dx: side * K * 0.26,
        dy: side * K * 0.24,
        rot: axis,
        spin: side * 0.5,
        sc: 1,
        c: i,
      });
    }
    return shards;
  }

  /* ---------------------------------------------------------------- */
  /*  Drawing                                                          */
  /* ---------------------------------------------------------------- */

  _figure(ctx, inkImg, whiteImg, layout, scale, dx, dy, rot) {
    const { ox, oy, s } = layout;
    const sw = 1000 * s;
    const sh = 1160 * s;
    const fx = ox + 500 * s;
    const fy = oy + 560 * s;
    // cut-paper shadow (ink copy, slightly offset along the diagonal)
    ctx.save();
    ctx.translate(fx + dx + this.santaH * 0.018, fy + dy + this.santaH * 0.024);
    ctx.rotate(rot);
    ctx.scale(scale * 1.04, scale * 1.04);
    ctx.translate(-fx, -fy);
    ctx.drawImage(inkImg, ox, oy, sw, sh);
    ctx.restore();
    // pure white cut-out
    ctx.save();
    ctx.translate(fx + dx, fy + dy);
    ctx.rotate(rot);
    ctx.scale(scale, scale);
    ctx.translate(-fx, -fy);
    ctx.drawImage(whiteImg, ox, oy, sw, sh);
    ctx.restore();
  }

  /** Beat A — a single white-hot point breathing in the dark. */
  drawFocus(ctx, cx, cy, santaH, u, glow, star) {
    const grow = smoothstep(0, 1, u);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const gs = santaH * (0.3 - 0.11 * grow);
    ctx.globalAlpha = 0.42 + 0.24 * grow;
    ctx.drawImage(glow, cx - gs / 2, cy - gs / 2, gs, gs);
    const ss = santaH * (0.085 - 0.022 * grow);
    ctx.globalAlpha = 0.95;
    ctx.drawImage(star, cx - ss / 2, cy - ss / 2, ss, ss);
    ctx.restore();

    ctx.save();
    ctx.fillStyle = WHITE;
    const r = Math.max(1.7, santaH * (0.0042 + 0.0032 * grow));
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fill();
    // two hair-thin glints, barely there
    ctx.globalAlpha = 0.8;
    ctx.fillRect(cx - r * 6.5, cy - 0.6, r * 13, 1.2);
    ctx.fillRect(cx - 0.6, cy - r * 7.5, 1.2, r * 15);
    ctx.restore();
  }

  /** Beat B — hard black cut with one sharp white geometric slash. */
  drawBlackout(ctx, dpr, cam, slash) {
    if (!this.ready) return;
    const { w, h, cx, cy, U, K, tx, ty, nx, ny } = this;
    const g = 0.2 + 0.8 * easeOutCubic(clamp(slash, 0, 1));
    const L = K * 0.6;
    const W = U * 0.076 * g;
    const bx = cx + nx * U * 0.015;
    const by = cy + ny * U * 0.015;
    ctx.save();
    this._applyCam(ctx, dpr, cam);
    ctx.fillStyle = INK;
    ctx.fillRect(-w, -h, w * 3, h * 3);

    // main slash: geometric lens with a hard belly and needle tips
    const PS = [-L, 0, -0.42 * L, 0.56 * W, 0.04 * L, W, 0.46 * L, 0.6 * W, 0.98 * L, 0.02 * W, 0.44 * L, -0.52 * W, -0.06 * L, -0.88 * W, -0.5 * L, -0.52 * W];
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    for (let i = 0; i < PS.length; i += 2) {
      const x = bx + tx * PS[i] + nx * PS[i + 1];
      const y = by + ty * PS[i] + ny * PS[i + 1];
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();

    // one razor-thin companion hairline
    const off = W * 1.42 + 3;
    const hl = Math.max(0.9, U * 0.0022);
    const L2 = L * 0.8;
    ctx.beginPath();
    ctx.moveTo(bx - tx * L2 * 0.86 + nx * off, by - ty * L2 * 0.86 + ny * off);
    ctx.lineTo(bx + tx * L2 + nx * (off + hl * 0.5), by + ty * L2 + ny * (off + hl * 0.5));
    ctx.lineTo(bx + tx * L2 + nx * (off + hl * 1.6), by + ty * L2 + ny * (off + hl * 1.6));
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /** Beat C — pure white silhouette against black ink, paper and speed. */
  drawSilhouette(ctx, dpr, cam, u, figure, layout) {
    if (!this.ready) return;
    const { w, h, santaH } = this;
    const idx = u < 0.5 ? 0 : 1;
    const v = this.cut[idx];
    const local = u * 2 - idx;
    const cfg = v.cfg;
    ctx.save();
    this._applyCam(ctx, dpr, cam);
    ctx.fillStyle = INK;
    ctx.fillRect(-w, -h, w * 3, h * 3);
    ctx.fillStyle = PAPER;
    ctx.fill(v.white);
    ctx.fillStyle = INK;
    ctx.fill(v.ink);
    ctx.fillStyle = PAPER;
    ctx.fill(v.spray);
    const sc = cfg.scale + 0.02 * local;
    this._figure(
      ctx,
      figure.silhouetteInk,
      figure.silhouetteWhite,
      layout,
      sc,
      cfg.dx * santaH + (local - 0.5) * santaH * 0.008,
      cfg.dy * santaH,
      cfg.rot,
    );
    ctx.restore();
  }

  /** Beat D — the overpower frame: inverted, fractured, banded, ringed. */
  drawOverpower(ctx, dpr, cam, u, figure, layout) {
    if (!this.ready) return;
    const { w, h, cx, cy, U, K, santaH, coreR } = this;
    const count = this.power.length;
    const idx = Math.min(count - 1, Math.floor(u * count));
    const v = this.power[idx];
    const local = u * count - idx;
    const cfg = v.cfg;
    ctx.save();
    this._applyCam(ctx, dpr, cam);

    // paper white field
    ctx.fillStyle = PAPER;
    ctx.fillRect(-w, -h, w * 3, h * 3);

    // background layers displaced in hard print bands
    const bands = v.bands;
    for (let b = 0; b < bands.length; b++) {
      const band = bands[b];
      ctx.save();
      ctx.beginPath();
      ctx.rect(-w * 2, band.y0, w * 5, band.y1 - band.y0);
      ctx.clip();
      ctx.translate(band.dx, band.dy);
      ctx.fillStyle = INK;
      ctx.fill(v.black);
      ctx.strokeStyle = INK;
      ctx.lineJoin = 'miter';
      ctx.lineCap = 'butt';
      ctx.lineWidth = v.wBold;
      ctx.stroke(v.bold);
      ctx.lineWidth = v.wThin;
      ctx.stroke(v.thin);
      ctx.fillStyle = PAPER;
      ctx.fill(v.whiteOver);
      ctx.restore();
    }

    // expanding white shockwave ring (black keyline so it reads on both tones)
    const q = clamp(u, 0, 1);
    const ease = 1 - (1 - q) * (1 - q);
    const rx = lerp(santaH * 0.52, K * 0.6, ease);
    const ry = rx * 0.9;
    const lw = Math.max(2.5, U * 0.052 * (1 - 0.72 * ease));
    const key = Math.max(1.6, U * 0.007);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, TAU);
    ctx.lineWidth = lw + key * 2;
    ctx.strokeStyle = INK;
    ctx.stroke();
    ctx.lineWidth = lw;
    ctx.strokeStyle = WHITE;
    ctx.stroke();

    // silhouette cut-out
    const sc = cfg.scale + 0.018 * local;
    this._figure(ctx, figure.silhouetteInk, figure.silhouetteWhite, layout, sc, cfg.dx * santaH, cfg.dy * santaH, cfg.rot);
    ctx.restore();
  }

  /** Beat E — hard-edge paper shards leaving as colour returns. */
  drawRestorePeel(ctx, dpr, u) {
    if (!this.ready || u >= 1) return;
    const e = easeOutCubic(clamp(u, 0, 1));
    const shards = this.peel;
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    for (let i = 0; i < shards.length; i++) {
      const s = shards[i];
      ctx.save();
      ctx.translate(s.x + s.dx * e, s.y + s.dy * e);
      ctx.rotate(s.rot + s.spin * e);
      ctx.scale(s.sc * (1 - 0.4 * e), s.sc * (1 - 0.4 * e));
      ctx.fillStyle = s.c === 0 ? PAPER : INK;
      ctx.beginPath();
      const pts = s.pts;
      ctx.moveTo(pts[0], pts[1]);
      for (let k = 2; k < pts.length; k += 2) ctx.lineTo(pts[k], pts[k + 1]);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  /** Reduced motion — soft silver veil dissolving into the colour frame. */
  drawGentleVeil(ctx, dpr, u, figure, layout) {
    const { w, h } = this;
    const k = 1 - smoothstep(0, 0.94, u);
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 0.6 * Math.pow(k, 1.1);
    ctx.fillStyle = '#C9CDD4';
    ctx.fillRect(0, 0, w, h);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.42 * smoothstep(0, 0.08, u) * (1 - smoothstep(0.16, 0.85, u));
    const s = layout.s;
    ctx.drawImage(figure.silhouette, layout.ox, layout.oy, 1000 * s, 1160 * s);
    ctx.restore();
  }
}
