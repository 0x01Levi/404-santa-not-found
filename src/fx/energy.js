import { TAU, clamp, smoothstep, mulberry32 } from '../core/utils.js';
import { makeGlowSprite } from '../core/sprites.js';

/**
 * EnergyField — pooled cinematic particles that belong to the reconstruction.
 *
 *   streams : golden motes that spiral inward around Santa as energy gathers
 *             (each one draws a short comet trail + glow head)
 *   aura    : soft motes orbiting Santa; they fade in during the silence,
 *             stay through the impact and become the magical aura on arrival
 *
 * All particles live in fixed pools allocated in the constructor. Update only
 * writes numbers back into those objects, so the hot loops stay allocation-free.
 */
export class EnergyField {
  constructor(streamCount = 170, auraCount = 46) {
    this.streams = new Array(streamCount);
    for (let i = 0; i < streamCount; i++) {
      this.streams[i] = {
        active: false,
        a0: 0,
        w: 0,
        r0: 1,
        life: 1,
        age: 0,
        size: 10,
        color: 0,
        trail: false,
        px: 0,
        py: 0,
      };
    }
    this.aura = new Array(auraCount);
    for (let i = 0; i < auraCount; i++) {
      this.aura[i] = {
        a: 0,
        w: 0,
        r: 0.6,
        squash: 0.8,
        bob: 6,
        freq: 0.6,
        phase: 0,
        size: 20,
        alpha: 0.6,
        color: 0,
        layer: 0,
        x: 0,
        y: 0,
      };
    }
    this.sprites = [
      makeGlowSprite('#FFD27A', 96, 0.07),
      makeGlowSprite('#FFEFC9', 96, 0.07),
      makeGlowSprite('#8FD9F2', 96, 0.08),
    ];
    this.rand = mulberry32(9911);
    this.next = 0;
    this.spawnAcc = 0;
    this.kick = 0;
    this.activeStreams = 0;
    this.cx = 0;
    this.cy = 0;
    this.santaH = 600;
    this.t = 0;
    this._initAura(4041000);
  }

  _initAura(seed) {
    const rand = mulberry32(seed);
    const aura = this.aura;
    for (let i = 0; i < aura.length; i++) {
      const m = aura[i];
      m.a = rand() * TAU;
      m.w = (0.13 + rand() * 0.3) * (rand() < 0.22 ? -1 : 1);
      m.r = 0.34 + Math.pow(rand(), 0.8) * 0.58;
      m.squash = 0.74 + rand() * 0.14;
      m.bob = 4 + rand() * 12;
      m.freq = 0.4 + rand() * 0.8;
      m.phase = rand() * TAU;
      m.size = 12 + rand() * 24;
      m.alpha = 0.35 + rand() * 0.5;
      m.color = rand() < 0.72 ? 0 : rand() < 0.6 ? 1 : 2;
      m.layer = rand() < 0.4 ? 1 : 0;
    }
  }

  reset(seed = 1224) {
    const streams = this.streams;
    for (let i = 0; i < streams.length; i++) streams[i].active = false;
    this.next = 0;
    this.spawnAcc = 0;
    this.kick = 0;
    this.activeStreams = 0;
    this.rand = mulberry32(seed);
    this._initAura(seed + 77);
  }

  /** Impact: streams vanish instantly, aura motes get an outward shove. */
  onImpact() {
    const streams = this.streams;
    for (let i = 0; i < streams.length; i++) streams[i].active = false;
    this.activeStreams = 0;
    this.kick = 1;
  }

  _spawnStream(gatheringK) {
    const s = this.streams[this.next];
    this.next = (this.next + 1) % this.streams.length;
    const rand = this.rand;
    s.active = true;
    s.a0 = rand() * TAU;
    s.w = (1.9 + rand() * 3.2) * (rand() < 0.14 ? -0.7 : 1);
    s.r0 = 0.62 + rand() * 0.5;
    s.life = 0.52 + rand() * 0.56;
    s.age = 0;
    s.size = 7 + rand() * 10 + (gatheringK > 0.7 ? 2 : 0);
    s.trail = rand() < 0.82;
    const pick = rand();
    s.color = pick < 0.7 ? 0 : pick < 0.89 ? 1 : 2;
  }

  /**
   * @param {number} dt seconds
   * @param {number} t  visual time (for tiny twinkles)
   * @param {number} cx Santa centre x
   * @param {number} cy Santa centre y
   * @param {number} santaH Santa height in CSS px
   * @param {{gatheringK:number, auraVis:number, rate:number, reduced:boolean}} p
   */
  update(dt, t, cx, cy, santaH, p) {
    this.cx = cx;
    this.cy = cy;
    this.santaH = santaH;
    this.t = t;
    const rate = p.rate;

    // ------------- aura motes (elliptical orbit around Santa) -------------
    this.kick *= Math.exp(-dt * 3.4);
    if (this.kick < 0.001) this.kick = 0;
    const aura = this.aura;
    const auraVis = p.auraVis;
    const scale = clamp(santaH / 820, 0.55, 1.4);
    // fixed tilt so orbits feel three-dimensional
    const ct = 0.956, st = -0.292;
    for (let i = 0; i < aura.length; i++) {
      const m = aura[i];
      m.a += m.w * dt * rate;
      const ex = m.r * (1 + this.kick * 0.42);
      const lx = Math.cos(m.a) * ex;
      const ly = Math.sin(m.a) * ex * m.squash;
      m.x = cx + (lx * ct - ly * st) * santaH;
      m.y = cy + (lx * st + ly * ct) * santaH + Math.sin(t * m.freq + m.phase) * m.bob * scale;
      m.vis = auraVis;
    }

    // ------------- inward spiral streams -------------
    const streams = this.streams;
    let active = 0;
    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      if (!s.active) continue;
      s.age += dt;
      if (s.age >= s.life) {
        s.active = false;
        s.prevX = 0;
        s.prevY = 0;
        continue;
      }
      active++;
    }
    this.activeStreams = active;

    if (p.gatheringK > 0 && p.gatheringK < 0.97) {
      const ratePerSec = (p.reduced ? 22 : 58) * Math.pow(p.gatheringK, 1.2) + (p.reduced ? 4 : 9);
      this.spawnAcc += ratePerSec * dt;
      let guard = 0;
      while (this.spawnAcc >= 1 && guard++ < 8) {
        this.spawnAcc -= 1;
        this._spawnStream(p.gatheringK);
      }
    }

    // positions (also store the previous point for the comet trail)
    for (let i = 0; i < streams.length; i++) {
      const s = streams[i];
      if (!s.active) continue;
      const q = s.age / s.life;
      this._place(s, q, santaH);
      s.x = this._wx;
      s.y = this._wy;
      if (s.trail) {
        this._place(s, Math.max(0, q - 0.055), santaH);
        s.px = this._wx;
        s.py = this._wy;
      }
    }
  }

  /** Compute stream position at progress q into scratch _wx/_wy. */
  _place(s, q, santaH) {
    const rr = s.r0 * Math.pow(1 - q, 1.5) + 0.022;
    const ang = s.a0 + s.w * s.life * (q * (0.55 + 0.45 * q));
    const lx = Math.cos(ang) * rr;
    const ly = Math.sin(ang) * rr * 0.82;
    // tilt ellipse
    const ct = 0.966, st = -0.259;
    this._wx = this.cx + (lx * ct - ly * st) * santaH;
    this._wy = this.cy + (lx * st + ly * ct) * santaH;
  }

  /** Soft orbiting motes behind Santa. */
  drawBack(ctx) {
    const aura = this.aura;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < aura.length; i++) {
      const m = aura[i];
      if (m.layer !== 0 || m.vis <= 0.01) continue;
      const tw = 0.72 + 0.28 * Math.sin(this.t * (0.9 + m.freq) + m.phase * 1.7);
      const size = m.size * (0.85 + 0.25 * tw) * clamp(this.santaH / 820, 0.6, 1.35);
      ctx.globalAlpha = clamp(m.alpha * m.vis * tw, 0, 1);
      ctx.drawImage(this.sprites[m.color], m.x - size / 2, m.y - size / 2, size, size);
    }
    ctx.restore();
  }

  /** Spiral streams (drawn in front of the fragments / figure) + near aura. */
  drawFront(ctx) {
    const streams = this.streams;
    const sc = clamp(this.santaH / 820, 0.6, 1.35);
    ctx.save();
    ctx.lineCap = 'round';

    if (this.activeStreams > 0) {
      ctx.globalCompositeOperation = 'lighter';
      // comet trails
      ctx.lineCap = 'round';
      for (let i = 0; i < streams.length; i++) {
        const s = streams[i];
        if (!s.active || !s.trail) continue;
        const q = s.age / s.life;
        const fade = smoothstep(0, 0.14, q) * (1 - smoothstep(0.84, 1, q));
        if (fade <= 0.01) continue;
        ctx.strokeStyle = s.color === 2 ? '#9FE4F7' : s.color === 1 ? '#FFF0CE' : '#FFD27A';
        ctx.globalAlpha = fade * 0.3;
        ctx.lineWidth = Math.max(0.8, (1.2 + s.size * 0.1) * sc);
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
      }
      // glow heads
      for (let i = 0; i < streams.length; i++) {
        const s = streams[i];
        if (!s.active) continue;
        const q = s.age / s.life;
        const fade = smoothstep(0, 0.14, q) * (1 - smoothstep(0.84, 1, q));
        if (fade <= 0.01) continue;
        const size = s.size * sc * (1.15 - 0.55 * q);
        ctx.globalAlpha = clamp(fade * 0.95, 0, 1);
        ctx.drawImage(this.sprites[s.color], s.x - size / 2, s.y - size / 2, size, size);
      }
    }

    // near aura motes
    const aura = this.aura;
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < aura.length; i++) {
      const m = aura[i];
      if (m.layer !== 1 || m.vis <= 0.01) continue;
      const tw = 0.72 + 0.28 * Math.sin(this.t * (0.9 + m.freq) + m.phase * 1.7);
      const size = m.size * 0.8 * (0.85 + 0.25 * tw) * sc;
      ctx.globalAlpha = clamp(m.alpha * m.vis * tw * 0.8, 0, 1);
      ctx.drawImage(this.sprites[m.color], m.x - size / 2, m.y - size / 2, size, size);
    }
    ctx.restore();
  }
}
