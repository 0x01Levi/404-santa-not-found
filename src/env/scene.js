import {
  makeCanvas,
  makeGlowSprite,
  makeBulbSprite,
  makeStarSprite,
  makeAuroraTexture,
  makeLightRaysTexture,
} from '../core/sprites.js';
import { TAU, clamp, lerp, mulberry32, smoothstep } from '../core/utils.js';
import { LIGHT_MODES, allBulbColors } from './palette.js';
import { paintSky } from './skyArt.js';
import { paintTerrain, paintForeground } from './terrainArt.js';

/** The whole winter night: sky, aurora, forest, snow, lights and particles. */
/** Crisp round flakes for the far and mid snowfall layers. */
function drawSnowLayer(ctx, arr, level, alpha = 1) {
  if (alpha <= 0.004) return;
  const active = Math.max(1, Math.ceil(arr.length * (0.3 + 0.7 * level)));
  ctx.globalAlpha = alpha;
  for (let i = 0; i < active; i++) {
    const f = arr[i];
    ctx.fillStyle = f.color;
    ctx.beginPath();
    ctx.arc(f.x, f.y, f.r, 0, TAU);
    ctx.fill();
  }
}

export class WinterScene {
  constructor() {
    this.modeIndex = 0;
    this.mode = LIGHT_MODES[0];
    this.surge = 0;
    this.ambienceLevel = 1;
    this.targetAmbience = 1;
    this.reduceMotion = false;
    /** Shared cinematic state written by the director each frame. */
    this.cine = null;
    this.snowLayers = [];

    this.sprites = {
      glows: {
        gold: makeGlowSprite('#FFB765', 256, 0.06),
        aurora: makeGlowSprite('#5FD9EE', 256, 0.06),
        ruby: makeGlowSprite('#FF7884', 256, 0.06),
      },
      ice: makeGlowSprite('#8FD4F2', 128, 0.08),
      warm: makeGlowSprite('#FFD27A', 128, 0.07),
      bokeh: makeGlowSprite('#E8F3FF', 128, 0.12),
      stars: {
        ice: makeStarSprite('#E1F6FF', 64),
        warm: makeStarSprite('#FFE5B0', 64),
      },
      bulbs: {},
    };
    for (const hex of allBulbColors) this.sprites.bulbs[hex] = makeBulbSprite(hex);
    this.auroraTex = makeAuroraTexture(404);
    this.raysTex = makeLightRaysTexture(1224);
  }

  setLightMode(index) {
    this.modeIndex = ((index % LIGHT_MODES.length) + LIGHT_MODES.length) % LIGHT_MODES.length;
    this.mode = LIGHT_MODES[this.modeIndex];
    this.surge = 1;
  }

  setAmbience(on) {
    this.targetAmbience = on ? 1 : 0;
  }

  _newLayer() {
    const c = makeCanvas(Math.max(1, Math.round(this.w * this.dpr)), Math.max(1, Math.round(this.h * this.dpr)));
    const g = c.getContext('2d');
    g.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    return { c, g };
  }

  resize(w, h, dpr, layout, reduceMotion = false) {
    this.w = w;
    this.h = h;
    this.dpr = dpr;
    this.layout = layout;
    this.compact = w < 760 || h < 560;
    this.reduceMotion = reduceMotion;
    const compact = this.compact;

    // ---- sky ----
    const sky = this._newLayer();
    const skyData = paintSky(sky.g, w, h, layout, compact);
    this.skyCanvas = sky.c;
    this.twinkles = skyData.twinkles;
    this.horizon = skyData.horizon;
    this.moon = skyData.moon;

    // ---- terrain + trees ----
    const terrain = this._newLayer();
    const treeBulbs = [];
    paintTerrain(terrain.g, w, h, layout, compact, treeBulbs);
    this.terrainCanvas = terrain.c;

    // ---- foreground drift + presents ----
    const fg = this._newLayer();
    const fgData = paintForeground(fg.g, w, h, layout, compact);
    this.fgCanvas = fg.c;
    this.driftCrestY = fgData.crestY;
    this.glints = fgData.glints;
    // Only the lower strip of the foreground layer holds presents and drift;
    // remember the crop so each frame can skip blitting the empty upper area.
    const fgTop = clamp(Math.floor(fgData.crestY - 1160 * layout.s * 0.36), 0, h);
    this.fgCrop = { srcY: Math.round(fgTop * dpr), y: fgTop, h: h - fgTop };

    // ---- string of lights overhead ----
    this._buildGarland(treeBulbs, treeBulbs);

    // ---- snow, dust, void backdrop ----
    this._buildSnow(compact);
    this._buildDust();
    this._buildVoid();
  }

  _buildGarland(treeBulbs, allBulbs) {
    const { w, h, compact } = this;
    const edgeY = h * (compact ? 0.14 : 0.105);
    const sag = h * (compact ? 0.066 : 0.09);
    const path = new Path2D();
    const samples = 44;
    for (let i = 0; i <= samples; i++) {
      const t = i / samples;
      const x = -14 + (w + 28) * t;
      const y = edgeY + sag * 4 * t * (1 - t);
      if (i === 0) path.moveTo(x, y);
      else path.lineTo(x, y);
    }
    path.lineTo(w + 14, edgeY);

    const count = clamp(Math.round(w / (compact ? 66 : 54)), compact ? 11 : 16, 30);
    const size = compact ? 4.1 : clamp(h * 0.007, 4.8, 6.8);
    const garland = [];
    for (let i = 0; i < count; i++) {
      const t = (i + 0.55) / (count + 0.1);
      const x = -14 + (w + 28) * t;
      const y = edgeY + sag * 4 * t * (1 - t);
      garland.push({
        x,
        y: y + size * 1.5 + (i % 2 ? 1.4 : 0),
        slot: i % 4,
        size: size * (0.9 + ((i * 7) % 5) * 0.035),
        phase: i * 1.37 + 0.4,
        speed: 0.8 + ((i * 5) % 7) * 0.11,
        tree: false,
      });
    }
    // Deliberate activation order (0..1 along the reveal cascade): tree lights
    // ripple left-to-right first, then the garland chases across the top.
    for (let i = 0; i < treeBulbs.length; i++) {
      const b = treeBulbs[i];
      b.order = 0.03 + 0.38 * clamp(b.x / Math.max(1, w), 0, 1) + 0.025 * (1 - clamp(b.y / Math.max(1, h), 0, 1));
    }
    for (let i = 0; i < garland.length; i++) {
      garland[i].order = 0.45 + 0.5 * (i / Math.max(1, garland.length - 1));
    }
    this.wirePath = path;
    this.garlandBulbs = garland;
    this.bulbs = treeBulbs.concat(garland);
    this.treeBulbCount = treeBulbs.length;
  }

  _buildSnow(compact) {
    const { w, h } = this;
    const area = w * h;
    const rand = mulberry32(90210);
    let farN = clamp(Math.round(area / 7400), 50, 190);
    let midN = clamp(Math.round(area / 14500), 26, 100);
    let nearN = clamp(Math.round(area / 50000), 6, 26);
    if (this.reduceMotion) {
      farN = Math.round(farN * 0.55);
      midN = Math.round(midN * 0.55);
      nearN = Math.round(nearN * 0.4);
    }
    const make = (n, rMin, rMax, sMin, sMax, aMin, aMax) => {
      const arr = [];
      for (let i = 0; i < n; i++) {
        const r = lerp(rMin, rMax, Math.pow(rand(), 1.5));
        const a = aMin + rand() * (aMax - aMin);
        arr.push({
          x: rand() * w,
          y: rand() * h,
          r,
          speed: (sMin + rand() * (sMax - sMin)) * (this.reduceMotion ? 0.72 : 1),
          sway: 6 + rand() * 16,
          freq: 0.5 + rand() * 1.3,
          phase: rand() * TAU,
          color: `rgba(238,246,255,${a.toFixed(3)})`,
          alpha: a,
          kx: 0,
          ky: 0,
        });
      }
      return arr;
    };
    this.snow = {
      far: make(farN, 0.55, 1.35, 11, 21, 0.28, 0.62),
      mid: make(midN, 1.3, 2.7, 25, 44, 0.46, 0.84),
      near: make(nearN, 3.4, 7.6, 46, 80, 0.22, 0.52),
    };
    this.snowLayers = [
      [this.snow.far, 0.55],
      [this.snow.mid, 0.85],
      [this.snow.near, 1.25],
    ];
  }

  _buildDust() {
    const { w, h, horizon } = this;
    const count = clamp(Math.round((w * h) / 46000), 10, 30);
    const rand = mulberry32(5150);
    const top = horizon * 0.78;
    const bottom = h + 24;
    this.dust = [];
    for (let i = 0; i < count; i++) {
      this.dust.push({
        baseX: rand() * w,
        x: 0,
        y: top + rand() * (bottom - top),
        top,
        bottom,
        size: 14 + rand() * 26,
        speed: 4 + rand() * 9,
        sway: 12 + rand() * 28,
        freq: 0.3 + rand() * 0.6,
        phase: rand() * TAU,
        alpha: 0.3 + rand() * 0.42,
        pullR: rand(),
        kickR: 0.35 + rand() * 0.65,
        dx: 0,
        dy: 0,
        vis: 1,
      });
    }
  }

  _buildVoid() {
    const { w, h, layout, compact } = this;
    const { c, g } = this._newLayer();
    const cx = layout.ox + 500 * layout.s;
    const cy = layout.oy + 560 * layout.s;
    const maxR = Math.max(w, h) * 0.82;
    const bg = g.createRadialGradient(cx, cy, 20, cx, cy, maxR);
    bg.addColorStop(0, '#0D1E3B');
    bg.addColorStop(0.34, '#071427');
    bg.addColorStop(0.72, '#030913');
    bg.addColorStop(1, '#010307');
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);

    // sparse digital dust
    const rand = mulberry32(404);
    const n = compact ? 70 : 150;
    for (let i = 0; i < n; i++) {
      const x = rand() * w;
      const y = rand() * h;
      const r = 0.4 + rand() * 1.3;
      g.fillStyle = rand() > 0.7 ? 'rgba(119,221,245,0.22)' : 'rgba(200,224,248,0.16)';
      g.beginPath();
      g.arc(x, y, r, 0, TAU);
      g.fill();
    }
    // faint dotted scan rings baked into the void
    g.save();
    g.strokeStyle = 'rgba(119,221,245,0.07)';
    g.lineWidth = 1;
    g.setLineDash([1, 10]);
    for (const k of [0.56, 0.7, 0.86]) {
      g.beginPath();
      g.arc(cx, cy, 1160 * layout.s * k, 0, TAU);
      g.stroke();
    }
    g.restore();
    this.voidCanvas = c;
  }

  /**
   * Outward radial kick on every snowflake (impact snow displacement).
   * Velocities live on each flake and decay exponentially in update().
   */
  triggerSnowShock(ox, oy, power = 1) {
    if (this.reduceMotion) power *= 0.18;
    if (power <= 0.01) return;
    const h = this.h;
    const reach = Math.max(1, h * 0.62);
    const base = 640 * power * clamp(h / 900, 0.5, 1.6);
    const layers = this.snowLayers;
    for (let li = 0; li < layers.length; li++) {
      const arr = layers[li][0];
      for (let i = 0; i < arr.length; i++) {
        const f = arr[i];
        let dx = f.x - ox;
        let dy = f.y - oy;
        const dist = Math.sqrt(dx * dx + dy * dy) + 1;
        dx /= dist;
        dy /= dist;
        const falloff = 1 / (1 + dist / reach);
        const k = base * falloff * (0.62 + 0.38 * Math.sin(f.phase * 3.7 + i));
        f.kx += dx * k;
        f.ky += dy * k * 0.78 - k * 0.12;
      }
    }
  }

  update(dt, time) {
    this.surge *= Math.exp(-dt * 2.2);
    if (this.surge < 0.0005) this.surge = 0;
    this.ambienceLevel += (this.targetAmbience - this.ambienceLevel) * Math.min(1, dt * 4);
    this.time = time;
    const cs = this.cine;
    const snowSpeed = cs ? cs.snowSpeed : 1;
    const sdt = dt * snowSpeed;

    // snow drift + optional shock kick + wrap (no allocations)
    const wind = 7 + 9 * Math.sin(time * 0.19 + 0.6);
    const kickFade = Math.exp(-dt * 2.7);
    const layers = this.snowLayers;
    for (let li = 0; li < layers.length; li++) {
      const arr = layers[li][0];
      const mult = layers[li][1];
      for (let i = 0; i < arr.length; i++) {
        const f = arr[i];
        f.phase += f.freq * sdt;
        f.y += f.speed * sdt;
        f.x += (wind * mult + Math.cos(f.phase) * f.sway) * sdt;
        if (f.kx !== 0 || f.ky !== 0) {
          f.x += f.kx * dt;
          f.y += f.ky * dt;
          f.kx *= kickFade;
          f.ky *= kickFade;
          if (Math.abs(f.kx) < 0.6) f.kx = 0;
          if (Math.abs(f.ky) < 0.6) f.ky = 0;
        }
        if (f.y > this.h + 14) f.y -= this.h + 30;
        if (f.x > this.w + 20) f.x -= this.w + 40;
        else if (f.x < -20) f.x += this.w + 40;
      }
    }

    // floating golden motes: drift, gather around Santa, scatter on impact
    const pull = cs ? cs.dustPull : 0;
    const kick = cs ? cs.dustKick : 0;
    const cx = cs ? cs.cx : 0;
    const cy = cs ? cs.cy : 0;
    const santaH = cs ? cs.santaH : 600;
    const gatherOn = pull > 0.001;
    const kickOn = kick > 0.001;
    for (let i = 0; i < this.dust.length; i++) {
      const d = this.dust[i];
      d.y -= d.speed * sdt;
      if (d.y < d.top) d.y = d.bottom;
      d.x = d.baseX + Math.sin(time * d.freq + d.phase) * d.sway;
      let px = d.x;
      let py = d.y;
      if (gatherOn) {
        const ang = d.phase + time * (0.22 + d.speed * 0.018);
        const rr = santaH * (0.3 + 0.46 * d.pullR);
        const tx = cx + Math.cos(ang) * rr;
        const ty = cy + Math.sin(ang) * rr * 0.72 + Math.sin(time * d.freq * 2.1 + d.phase) * 10;
        px += (tx - px) * pull;
        py += (ty - py) * pull;
      }
      if (kickOn) {
        const kx = px - cx;
        const ky = py - cy;
        const kl = Math.sqrt(kx * kx + ky * ky) + 1;
        const push = kick * santaH * (0.25 + 0.55 * d.kickR);
        px += (kx / kl) * push;
        py += (ky / kl) * push;
      }
      d.dx = px;
      d.dy = py;
    }
  }

  /* ================================================================ */
  /*  Reconstruction void                                              */
  /* ================================================================ */

  renderVoid(ctx, time, progress, mix = 1) {
    if (mix <= 0.001) return;
    const { w, h, layout } = this;
    const cs = this.cine;
    const boost = cs ? cs.voidGlow : 0;
    ctx.save();
    ctx.globalAlpha = mix;
    ctx.drawImage(this.voidCanvas, 0, 0, w, h);
    ctx.restore();

    const santaH = 1160 * layout.s;
    const cx = layout.ox + 500 * layout.s;
    const cy = layout.oy + 560 * layout.s;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.5 + 0.5 * Math.sin(time * 1.4);
    const haloSize = santaH * (1.75 + progress * 0.3);
    ctx.globalAlpha = mix * clamp(0.09 + progress * 0.15 + boost * 0.16 + pulse * 0.025, 0, 1);
    ctx.drawImage(this.sprites.glows.aurora, cx - haloSize / 2, cy - haloSize / 2, haloSize, haloSize);
    if (progress > 0.015 || boost > 0.01) {
      // warm counterpart that grows as the reconstruction locks in
      const gs = haloSize * (0.84 + progress * 0.34);
      ctx.globalAlpha = mix * clamp(progress * 0.16 + boost * 0.3, 0, 1);
      ctx.drawImage(this.sprites.glows.gold, cx - gs / 2, cy - gs / 2, gs, gs);
    }
    ctx.restore();

    if (progress > 0.02 && progress < 0.97) {
      const a = clamp((0.97 - progress) / 0.14, 0, 1) * clamp(progress / 0.08, 0, 1) * mix;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(cx, cy);
      const R = santaH * 0.49;

      // outer tick crown
      ctx.save();
      ctx.rotate(time * 0.035);
      ctx.strokeStyle = `rgba(119,221,245,${0.1 + a * 0.32})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i < 48; i++) {
        const len = i % 4 === 0 ? 13 : 5;
        const ang = (i / 48) * TAU;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        ctx.moveTo(c * (R + 16), s * (R + 16));
        ctx.lineTo(c * (R + 16 + len), s * (R + 16 + len));
      }
      ctx.stroke();
      ctx.restore();

      // dashed orbit rings
      ctx.save();
      ctx.rotate(time * 0.06 + progress * 0.6);
      ctx.strokeStyle = `rgba(119,221,245,${0.5 * a})`;
      ctx.lineWidth = 1.3;
      ctx.setLineDash([2, 13]);
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, TAU);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.rotate(-time * 0.085 - progress * 1.1);
      ctx.strokeStyle = `rgba(255,210,122,${0.42 * a})`;
      ctx.lineWidth = 1.4;
      ctx.setLineDash([1, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, R - santaH * 0.045, 0, TAU);
      ctx.stroke();
      ctx.restore();

      // progress arc: a wide translucent halo stroke under a crisp core
      // (two plain strokes instead of a per-frame shadowBlur)
      const endAng = -Math.PI / 2 + TAU * clamp(progress, 0.001, 0.999);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, R, -Math.PI / 2, endAng);
      ctx.strokeStyle = `rgba(119,221,245,${0.16 * a})`;
      ctx.lineWidth = 8;
      ctx.stroke();
      ctx.strokeStyle = `rgba(170,238,252,${0.82 * a})`;
      ctx.lineWidth = 2;
      ctx.stroke();
      const ex = Math.cos(endAng) * R - 12;
      const ey = Math.sin(endAng) * R - 12;
      ctx.globalAlpha = 0.9 * a;
      ctx.drawImage(this.sprites.stars.ice, ex, ey, 24, 24);
      ctx.restore();
    }
  }

  /* ================================================================ */
  /*  Finished scene — back half                                       */
  /* ================================================================ */

  renderSky(ctx, time) {
    const { w, h } = this;
    ctx.drawImage(this.skyCanvas, 0, 0, w, h);

    if (this.twinkles.length) {
      const level = 0.45 + 0.55 * this.ambienceLevel;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.twinkles.length; i++) {
        const t = this.twinkles[i];
        const wave = Math.sin(time * t.speed + t.phase);
        const pulse = wave > 0 ? Math.pow(wave, 4) : 0;
        if (pulse < 0.02) continue;
        const size = t.size * (0.45 + pulse * 0.75);
        ctx.globalAlpha = clamp(pulse * t.alpha * level, 0, 1);
        const sprite = t.sprite === 'ice' ? this.sprites.stars.ice : this.sprites.stars.warm;
        ctx.drawImage(sprite, t.x - size / 2, t.y - size / 2, size, size);
      }
      ctx.restore();
    }
  }

  renderAurora(ctx, time) {
    const { w, h, compact } = this;
    const cs = this.cine;
    const level = 0.42 + 0.58 * this.ambienceLevel;
    const boost = cs ? cs.auroraBoost : 0;
    const glow = clamp(this.mode.aurora * level * (0.86 + 0.14 * Math.sin(time * 0.27)) * (1 + boost * 0.85), 0, 1.5);
    if (glow <= 0.01) return;

    const aw = w * (compact ? 1.36 : 1.12);
    const ah = aw * (460 / 960);
    const baseY = h * (compact ? 0.055 : 0.012);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(glow, 0, 1);
    ctx.drawImage(
      this.auroraTex,
      -w * 0.06 + Math.sin(time * 0.045) * w * 0.028,
      baseY + Math.sin(time * 0.07) * h * 0.012,
      aw,
      ah,
    );
    ctx.globalAlpha = clamp(glow * 0.4, 0, 1);
    ctx.drawImage(
      this.auroraTex,
      -w * 0.1 + Math.sin(time * 0.052 + 1.9) * w * 0.04,
      baseY - h * 0.022 + Math.sin(time * 0.082 + 0.7) * h * 0.014,
      aw * 0.94,
      ah * 0.94,
    );
    if (boost > 0.02) {
      // climax flare: a third, slightly offset curtain lifts the sky
      ctx.globalAlpha = clamp(boost * 0.34 * level, 0, 0.55);
      ctx.drawImage(
        this.auroraTex,
        -w * 0.02 + Math.sin(time * 0.06 + 0.7) * w * 0.03,
        baseY + h * 0.018,
        aw * 1.04,
        ah * 1.04,
      );
    }
    ctx.restore();
  }

  renderTerrain(ctx) {
    ctx.drawImage(this.terrainCanvas, 0, 0, this.w, this.h);
  }

  /** Warm pool of light behind and beneath Santa. */
  renderHalo(ctx, time, layout) {
    const santaH = 1160 * layout.s;
    const cx = layout.ox + 500 * layout.s;
    const cy = layout.oy + 610 * layout.s;
    const glow = this.sprites.glows[this.mode.id];
    const level = 0.62 + 0.38 * this.ambienceLevel;
    const alive = 0.92 + 0.08 * Math.sin(time * 0.9);
    const cs = this.cine;
    const aura = cs ? cs.aura : 0;
    const ground = cs ? cs.groundGlow : 0;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraSize = santaH * (1.95 + aura * 0.9);
    ctx.globalAlpha = clamp((this.mode.halo * (1 + aura * 0.5) + this.surge * 0.16 + aura * 0.08) * level * alive, 0, 0.58);
    ctx.drawImage(glow, cx - auraSize / 2, cy - auraSize / 2, auraSize, auraSize);

    // magical aura core: a second, breathing bloom tucked behind the shoulders
    if (aura > 0.01) {
      const coreSize = santaH * (1.18 + 0.12 * Math.sin(time * 1.7));
      ctx.globalAlpha = clamp(aura * 0.24 * level, 0, 0.5);
      ctx.drawImage(
        this.sprites.glows.gold,
        cx - coreSize / 2,
        cy - coreSize * 0.58,
        coreSize,
        coreSize,
      );
    }

    // pool of warm light spilling onto the foreground snow (golden at reveal)
    const poolW = santaH * (2.15 + ground * 0.5);
    const poolH = santaH * (0.6 + ground * 0.08);
    const poolY = layout.oy + santaH * 0.91;
    ctx.globalAlpha = clamp((0.26 * (1 + ground * 0.7) + this.surge * 0.12 + ground * 0.08) * level, 0, 0.56);
    ctx.drawImage(glow, cx - poolW / 2, poolY - poolH / 2, poolW, poolH);

    // cool lunar rim from the left
    const coolSize = santaH * 1.5;
    ctx.globalAlpha = 0.1 * level;
    ctx.drawImage(
      this.sprites.ice,
      cx - coolSize * 0.68,
      cy - coolSize * 0.5,
      coolSize,
      coolSize,
    );
    ctx.restore();
  }

  /**
   * Volumetric-style light rays (baked sprite) rotating slowly behind Santa.
   * `level` is 0..1 from the cinematic director; nothing is drawn when idle.
   */
  renderRays(ctx, time, layout, level) {
    if (!(level > 0.004)) return;
    const cs = this.cine;
    const reduced = cs ? cs.reduceMotion : false;
    const santaH = 1160 * layout.s;
    const cx = layout.ox + 500 * layout.s;
    const cy = layout.oy + 470 * layout.s;
    const size = santaH * 3.05;
    const amb = 0.55 + 0.45 * this.ambienceLevel;
    const rot = reduced ? 0.35 : time * 0.035;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.translate(cx, cy);
    ctx.save();
    ctx.rotate(rot);
    ctx.globalAlpha = clamp(level * 0.56 * amb, 0, 0.8);
    ctx.drawImage(this.raysTex, -size / 2, -size / 2, size, size);
    ctx.restore();
    if (!reduced) {
      ctx.save();
      ctx.rotate(-rot * 0.7 + 0.5);
      ctx.globalAlpha = clamp(level * 0.2 * amb, 0, 0.6);
      const s2 = size * 0.68;
      ctx.drawImage(this.raysTex, -s2 / 2, -s2 / 2, s2, s2);
      ctx.restore();
    }
    ctx.restore();
  }

  /** Wires and glowing bulbs (drawn behind Santa so he is framed by them). */
  renderLights(ctx, time) {
    const { w, h } = this;
    const bulbs = this.bulbs;
    const mode = this.mode;
    const surge = this.surge;
    const cs = this.cine;
    const proc = cs ? cs.lightsProc : 1;
    if (proc <= 0.0005) {
      // all bulbs are still cold: just the cable
      ctx.save();
      ctx.lineCap = 'round';
      ctx.strokeStyle = 'rgba(8,14,28,0.9)';
      ctx.lineWidth = 2.2;
      ctx.stroke(this.wirePath);
      ctx.restore();
      return;
    }

    // the sagging cable overhead
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(8,14,28,0.9)';
    ctx.lineWidth = 2.2;
    ctx.stroke(this.wirePath);
    ctx.strokeStyle = 'rgba(150,190,230,0.22)';
    ctx.lineWidth = 0.8;
    ctx.translate(0, -1);
    ctx.stroke(this.wirePath);
    ctx.restore();

    // sockets for the hanging bulbs (flat fills — no per-frame gradients)
    ctx.save();
    ctx.fillStyle = '#232D40';
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      if (b.tree) continue;
      const sw = b.size * 0.58;
      const sh = b.size * 0.7;
      const sx = b.x - sw / 2;
      const sy = b.y - b.size * 1.52;
      ctx.beginPath();
      ctx.roundRect(sx, sy, sw, sh, 1.5);
      ctx.fill();
      ctx.fillStyle = 'rgba(6,10,18,0.8)';
      ctx.fillRect(sx + sw * 0.34, sy, sw * 0.44, sh);
      ctx.fillStyle = '#232D40';
    }
    ctx.restore();

    // luminous pass
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < bulbs.length; i++) {
      const b = bulbs[i];
      const hex = mode.bulbs[b.slot & 3];
      const sprite = this.sprites.bulbs[hex];
      const wave = Math.sin(time * b.speed + b.phase);
      const bright = 0.74 + 0.26 * wave;
      const flash = surge * (0.55 + 0.45 * Math.sin(time * 9 + b.phase * 2.3));
      // ignition cascade: each bulb pops on at its own point in `proc`
      let lit = 1;
      if (proc < 0.9999) {
        const local = clamp((proc - b.order) / 0.085, 0, 1);
        if (local <= 0.002) continue;
        lit = local * (1 + 0.55 * Math.sin(local * Math.PI));
      }
      const pop = 1 + (lit - 1) * 0.55;
      const glowSize = b.size * (b.tree ? 6.1 : 7.6) * (1 + surge * 0.38 + (bright - 0.74) * 0.22) * pop;
      const aMul = clamp(lit, 0, 1) * (1 + Math.max(0, lit - 1) * 0.4);
      ctx.globalAlpha = clamp(((b.tree ? 0.66 : 0.82) * (0.7 + 0.4 * bright) + flash * 0.45) * (0.72 + 0.28 * this.ambienceLevel) * aMul, 0, 1);
      ctx.drawImage(sprite, b.x - glowSize / 2, b.y - glowSize / 2, glowSize, glowSize);

      // glass bulb body + white-hot filament
      ctx.globalAlpha = clamp((0.9 + flash * 0.1) * aMul, 0, 1);
      ctx.fillStyle = hex;
      ctx.beginPath();
      ctx.ellipse(b.x, b.y - b.size * 0.08, b.size * 0.68, b.size * 0.82, 0, 0, TAU);
      ctx.fill();
      ctx.globalAlpha = clamp((0.85 + flash * 0.15) * aMul, 0, 1);
      ctx.fillStyle = '#FFF9EC';
      ctx.beginPath();
      ctx.arc(b.x - b.size * 0.1, b.y - b.size * 0.24, b.size * 0.32, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  /* ================================================================ */
  /*  Finished scene — foreground                                      */
  /* ================================================================ */

  renderFront(ctx, time) {
    const { w, h } = this;
    const level = this.ambienceLevel;
    const cs = this.cine;
    const frontAlpha = cs ? cs.frontAlpha : 1;
    if (frontAlpha <= 0.002) return;
    const glintBoost = cs ? cs.glintBoost : 0;

    // presents + sculpted snow drift (cropped to the painted strip)
    const crop = this.fgCrop;
    ctx.save();
    ctx.globalAlpha = frontAlpha;
    ctx.drawImage(
      this.fgCanvas,
      0,
      crop.srcY,
      this.fgCanvas.width,
      this.fgCanvas.height - crop.srcY,
      0,
      crop.y,
      w,
      crop.h,
    );
    ctx.restore();

    // glints on the bows — they flare up with the arrival
    if (this.glints.length) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.glints.length; i++) {
        const gl = this.glints[i];
        const wave = Math.sin(time * gl.speed + gl.phase);
        const pulse0 = wave > 0 ? Math.pow(wave, 5) : 0;
        const flare = glintBoost > 0 ? glintBoost * 0.52 * (0.62 + 0.38 * Math.sin(time * 2.6 + i * 1.9)) : 0;
        const pulse = pulse0 > flare ? pulse0 : flare;
        if (pulse < 0.02) continue;
        const size = gl.size * (0.45 + pulse * 0.8 + glintBoost * 0.34);
        ctx.globalAlpha = clamp(pulse * 0.85 * (1 + glintBoost * 0.45) * frontAlpha, 0, 1);
        ctx.drawImage(
          this.sprites.stars.warm,
          gl.x - size / 2,
          gl.y - size / 2 + Math.sin(time * 23 + i) * 0.6,
          size,
          size,
        );
      }
      ctx.restore();
    }

    // ---- three parallax layers of snowfall ----
    ctx.save();
    drawSnowLayer(ctx, this.snow.far, level, frontAlpha);
    drawSnowLayer(ctx, this.snow.mid, level, frontAlpha);

    // large, soft, out-of-focus flakes close to the lens
    const near = this.snow.near;
    const nearActive = Math.max(0, Math.ceil(near.length * level));
    if (nearActive > 0) {
      ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < nearActive; i++) {
        const f = near[i];
        const d = f.r * 3.9;
        ctx.globalAlpha = f.alpha * level * frontAlpha;
        ctx.drawImage(this.sprites.bokeh, f.x - d / 2, f.y - d / 2, d, d);
      }
    }
    ctx.restore();

    // ---- drifting golden motes (gather around Santa, scatter on impact) ----
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const dustSprite = this.sprites.glows[this.mode.id];
    const dustActive = Math.max(1, Math.ceil(this.dust.length * (0.35 + 0.65 * level)));
    for (let i = 0; i < dustActive; i++) {
      const d = this.dust[i];
      const tw = 0.55 + 0.45 * Math.sin(time * 1.5 + d.phase * 2.1);
      const size = d.size * (0.8 + tw * 0.3);
      const a = d.alpha * tw * level * (0.8 + 0.4 * this.dustBoost) * frontAlpha * (1 + glintBoost * 0.35);
      if (a < 0.015) continue;
      // cull off-screen motes
      if (d.dx < -40 || d.dx > w + 40 || d.dy < -40 || d.dy > h + 40) continue;
      ctx.globalAlpha = clamp(a, 0, 1);
      ctx.drawImage(dustSprite, d.dx - size / 2, d.dy - size / 2, size, size);
    }
    ctx.restore();
  }

  get dustBoost() {
    return this.mode.dust * 0.27;
  }
}
