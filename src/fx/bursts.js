import { TAU, clamp, mulberry32 } from '../core/utils.js';
import { makeGlowSprite, makeStarSprite } from '../core/sprites.js';

const SPARK_COLORS = [
  ['#FFD98E', '#FFE9BE'], // warm gold
  ['#9BE7FA', '#D6F6FF'], // ice cyan
  ['#FFFFFF', '#EAF2FF'], // snow white
  ['#FF8E96', '#FFD0C8'], // ruby
];

/**
 * Pooled celebration sparks for clicks / taps.
 * Every particle is allocated once in the constructor; spawning and updating
 * only writes to existing objects, so the hot loop stays allocation-free.
 */
export class Bursts {
  constructor(capacity = 280, ringCount = 6) {
    this.cap = capacity;
    this.pool = new Array(capacity);
    for (let i = 0; i < capacity; i++) {
      this.pool[i] = {
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        life: 0,
        max: 1,
        size: 8,
        rot: 0,
        vr: 0,
        kind: 0, // 0 = glint spark, 1 = soft mote
        color: 0,
        drag: 2,
        lift: 10,
      };
    }
    this.next = 0;
    this.rings = new Array(ringCount);
    for (let i = 0; i < ringCount; i++) {
      this.rings[i] = { active: false, x: 0, y: 0, t: 0, max: 0.7, r0: 6, r1: 70, color: 0 };
    }
    this.ringNext = 0;
    this.rand = mulberry32(9911);
    this.stars = SPARK_COLORS.map(([a, b]) => makeStarSprite(a, 64));
    this.sparkWarm = makeStarSprite('#FFE9BE', 64);
    this.glows = [
      makeGlowSprite('#FFD27A', 128, 0.08),
      makeGlowSprite('#77DDF5', 128, 0.08),
      makeGlowSprite('#F4F7FF', 128, 0.1),
      makeGlowSprite('#FF7E8A', 128, 0.08),
    ];
    this.accent = 0;
  }

  setAccent(colorIndex) {
    this.accent = colorIndex;
  }

  /** Emit a firework of sparks and a soft expanding ring at (x, y). */
  spawn(x, y, power = 1) {
    const rand = this.rand;
    const accent = this.accent;
    const sparks = Math.round((14 + rand() * 8) * power);
    const motes = Math.round((6 + rand() * 4) * power);

    // ring
    const ring = this.rings[this.ringNext];
    this.ringNext = (this.ringNext + 1) % this.rings.length;
    ring.active = true;
    ring.x = x;
    ring.y = y;
    ring.t = 0;
    ring.max = 0.62 + rand() * 0.3;
    ring.r0 = 8;
    ring.r1 = 58 + rand() * 42 + power * 16;
    ring.color = accent;

    for (let n = 0; n < sparks + motes; n++) {
      const p = this.pool[this.next];
      this.next = (this.next + 1) % this.cap;
      const isMote = n >= sparks;
      const ang = rand() * TAU;
      // slight upward bias so the burst feels lifted
      const dirY = Math.sin(ang) * 0.86 - 0.16;
      if (isMote) {
        const speed = 26 + rand() * 70;
        p.kind = 1;
        p.vx = Math.cos(ang) * speed;
        p.vy = dirY * speed - 18;
        p.max = 0.95 + rand() * 0.85;
        p.size = (14 + rand() * 22) * Math.sqrt(power);
        p.drag = 1.5;
        p.lift = 16;
        p.rot = 0;
        p.vr = 0;
        p.color = n % 3 === 0 ? accent : n % 2 === 0 ? 1 : 0;
      } else {
        const speed = (70 + rand() * 200) * (0.8 + 0.35 * power);
        const hot = rand() > 0.46;
        p.kind = 0;
        p.vx = Math.cos(ang) * speed;
        p.vy = dirY * speed;
        p.max = 0.42 + rand() * 0.58;
        p.size = (7 + rand() * 13) * Math.sqrt(power);
        p.drag = 2.1 + rand() * 0.9;
        p.lift = 42;
        p.rot = rand() * TAU;
        p.vr = (rand() - 0.5) * 7;
        // mostly accent + warm gold, with white highlights
        const pick = rand();
        p.color = pick < 0.44 ? accent : pick < 0.78 ? 0 : pick < 0.92 ? 2 : 1;
        if (hot && p.color === 2) p.color = accent;
      }
      p.active = true;
      p.x = x;
      p.y = y;
      p.life = 0;
    }
  }

  /**
   * Cinematic impact burst: a radial fan of white-gold sparks plus soft
   * glowing motes, reusing the same pooled spark/ring arrays as clicks.
   */
  spawnImpact(x, y, scale = 1, reduced = false, secondary = false) {
    const rand = this.rand;
    const sparks = reduced ? 26 : secondary ? 32 : 86;
    const motes = reduced ? 8 : secondary ? 9 : 26;
    const rot = secondary ? 0.47 : rand() * TAU;

    // small bright ring at the core (the wide shockwaves are drawn by ImpactController)
    if (!reduced && !secondary) {
      const ring = this.rings[this.ringNext];
      this.ringNext = (this.ringNext + 1) % this.rings.length;
      ring.active = true;
      ring.x = x;
      ring.y = y;
      ring.t = 0;
      ring.max = 0.72;
      ring.r0 = 10 * scale;
      ring.r1 = 168 * scale;
      ring.color = 0;
    }

    for (let n = 0; n < sparks + motes; n++) {
      const p = this.pool[this.next];
      this.next = (this.next + 1) % this.cap;
      const isMote = n >= sparks;
      const ang = isMote ? rand() * TAU : rot + (n / sparks) * TAU + (rand() - 0.5) * 0.26;
      const dirY = Math.sin(ang);
      if (isMote) {
        const speed = (36 + rand() * 128) * scale;
        p.kind = 1;
        p.vx = Math.cos(ang) * speed;
        p.vy = dirY * speed - 14;
        p.max = 1.1 + rand() * 1.2;
        p.size = (18 + rand() * 34) * scale;
        p.drag = 1.45;
        p.lift = 10;
        p.rot = 0;
        p.vr = 0;
        p.color = rand() < 0.68 ? 0 : 2;
      } else {
        const ringSpeed = 0.62 + 0.38 * (0.5 + 0.5 * Math.sin(n * 2.399)) * rand();
        const speed = (190 + rand() * 430) * scale * ringSpeed;
        p.kind = 0;
        p.vx = Math.cos(ang) * speed;
        p.vy = dirY * speed - 24;
        p.max = (secondary ? 0.55 : 0.72) + rand() * 0.85;
        p.size = (8 + rand() * 13) * scale * (secondary ? 0.8 : 1);
        p.drag = 1.85 + rand() * 0.95;
        p.lift = 34;
        p.rot = rand() * TAU;
        p.vr = (rand() - 0.5) * 9;
        const pick = rand();
        p.color = pick < 0.5 ? 0 : pick < 0.86 ? 2 : pick < 0.95 ? 1 : 0;
        if (secondary && p.color === 0 && pick > 0.4) p.color = 2;
      }
      p.active = true;
      p.x = x;
      p.y = y;
      p.life = 0;
    }
  }

  /** Deactivate every spark and ring (used when replaying the sequence). */
  clear() {
    for (let i = 0; i < this.pool.length; i++) this.pool[i].active = false;
    for (let i = 0; i < this.rings.length; i++) this.rings[i].active = false;
  }

  update(dt) {
    const pool = this.pool;
    for (let i = 0; i < pool.length; i++) {
      const p = pool[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.max) {
        p.active = false;
        continue;
      }
      const k = Math.exp(-p.drag * dt);
      p.vx *= k;
      p.vy = p.vy * k - p.lift * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.t += dt;
      if (r.t >= r.max) r.active = false;
    }
  }

  render(ctx) {
    let any = false;
    for (let i = 0; i < this.pool.length; i++) {
      if (this.pool[i].active) {
        any = true;
        break;
      }
    }
    if (!any) return;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // rings first
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      const q = r.t / r.max;
      const ease = 1 - Math.pow(1 - q, 3);
      const rad = r.r0 + (r.r1 - r.r0) * ease;
      ctx.globalAlpha = (1 - q) * (1 - q) * 0.55;
      ctx.strokeStyle = SPARK_COLORS[r.color][0];
      ctx.lineWidth = 2.2 * (1 - q) + 0.6;
      ctx.beginPath();
      ctx.arc(r.x, r.y, rad, 0, TAU);
      ctx.stroke();
    }

    for (let i = 0; i < this.pool.length; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      const q = p.life / p.max;
      const fadeIn = clamp(p.life / 0.05, 0, 1);
      const fade = fadeIn * Math.pow(1 - q, 1.6);
      if (p.kind === 0) {
        const s = p.size * (0.55 + 0.65 * (1 - q)) * fadeIn;
        ctx.globalAlpha = clamp(fade * 1.15, 0, 1);
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.drawImage(this.stars[p.color], -s / 2, -s / 2, s, s);
        ctx.restore();
      } else {
        const s = p.size * (0.7 + 0.5 * q);
        ctx.globalAlpha = clamp(fade * 0.5, 0, 1);
        ctx.drawImage(this.glows[p.color], p.x - s / 2, p.y - s / 2, s, s);
      }
    }
    ctx.restore();
  }
}
