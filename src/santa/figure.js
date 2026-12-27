import { makeCanvas, makeStarSprite } from '../core/sprites.js';
import { clamp, lerp, smoothstep, mulberry32 } from '../core/utils.js';
import { paintBody, paintWaveArm } from './garments.js';
import {
  paintHeadBase,
  paintBeard,
  paintMustache,
  paintNose,
  paintHat,
  drawEyes,
  makeIrisSprite,
} from './face.js';

export const SANTA_W = 1000;
export const SANTA_H = 1160;

// Tiny living glints on metal / fur: [x, y, size, freq, phase, sprite, maxAlpha]
// (sprite 0 = warm star, 1 = ice star). Kept at module scope so drawing Santa
// never allocates per frame.
const GLINTS = [
  [451, 1014, 34, 1.15, 0.2, 0, 0.95],
  [812, 386, 20, 1.6, 1.4, 1, 0.7],
  [564, 150, 15, 0.9, 2.6, 0, 0.58],
  [196, 612, 14, 1.35, 3.9, 1, 0.55],
];

function renderLayer(bounds, paint, res) {
  const [x0, y0, x1, y1] = bounds;
  const canvas = makeCanvas((x1 - x0) * res, (y1 - y0) * res);
  const g = canvas.getContext('2d');
  g.scale(res, res);
  g.translate(-x0, -y0);
  paint(g);
  return { canvas, x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
}

function drawLayer(g, layer) {
  g.drawImage(layer.canvas, layer.x, layer.y, layer.w, layer.h);
}

/**
 * The procedural Santa figure.
 *
 * Every piece of the illustration is painted once into cropped, high-density
 * vector layers using Canvas 2D paths, gradients and Béziers. Animation then
 * composites those layers with tiny pivoted rotations and live blinking eyes.
 */
export class SantaFigure {
  constructor() {
    this.res = 1.6;
    this.iris = makeIrisSprite();
    this.starWarm = makeStarSprite('#FFE4AC', 64);
    this.starIce = makeStarSprite('#E4F8FF', 64);

    this.body = renderLayer([180, 588, 872, 1182], paintBody, this.res);
    this.armWave = renderLayer([72, 476, 418, 852], paintWaveArm, this.res);
    this.head = renderLayer([258, 268, 742, 612], paintHeadBase, this.res);
    this.beard = renderLayer([212, 392, 788, 958], paintBeard, this.res);
    this.mustache = renderLayer([280, 452, 720, 592], paintMustache, this.res);
    this.nose = renderLayer([428, 398, 572, 532], paintNose, this.res);
    this.hat = renderLayer([242, 22, 922, 492], paintHat, this.res);

    this.targets = this._sampleTargets();
    this.silhouette = this._bakeSilhouette('warm');
    // monochrome variants for the sakuga impact cut-outs
    this.silhouetteWhite = this._bakeSilhouette('white');
    this.silhouetteInk = this._bakeSilhouette('ink');

    // Cinematic state (written by the director): 0 = idle, 1 = full arrival wave
    this.waveBoost = 0;

    // blink state
    this.blink = 0;
    this.blinkT = -1;
    this.blinkTimer = 1.6;
    this.blinkDuration = 0.19;
    this.rand = mulberry32(1224);
  }

  /**
   * Cut-out of the whole figure used for the impact silhouette.
   *   'warm'  — white-gold gradient (arrival / reduced-motion glow)
   *   'white' — pure #FFFFFF (sakuga cut-out frames)
   *   'ink'   — near-black paper shadow under the cut-out
   */
  _bakeSilhouette(style = 'warm') {
    const c = makeCanvas(SANTA_W, SANTA_H);
    const g = c.getContext('2d');
    this._paintComposite(g, false);
    g.globalCompositeOperation = 'source-in';
    if (style === 'white') {
      g.fillStyle = '#FFFFFF';
    } else if (style === 'ink') {
      g.fillStyle = '#050507';
    } else {
      const grad = g.createLinearGradient(0, 0, 0, SANTA_H);
      grad.addColorStop(0, '#FFF7E4');
      grad.addColorStop(0.42, '#FFE7B4');
      grad.addColorStop(0.78, '#FFCF86');
      grad.addColorStop(1, '#FFBE6E');
      g.fillStyle = grad;
    }
    g.fillRect(0, 0, SANTA_W, SANTA_H);
    return c;
  }

  _paintComposite(g, withEyes = true) {
    drawLayer(g, this.body);
    drawLayer(g, this.armWave);
    drawLayer(g, this.head);
    if (withEyes) drawEyes(g, 0, 0, 0, this.iris);
    drawLayer(g, this.beard);
    drawLayer(g, this.mustache);
    drawLayer(g, this.nose);
    drawLayer(g, this.hat);
  }

  /**
   * Samples the finished illustration into a few thousand "fragments" that
   * the recovery sequence can fly toward. Coordinates stay in design space.
   */
  _sampleTargets() {
    const w = SANTA_W;
    const h = SANTA_H;
    const c = makeCanvas(w, h);
    const g = c.getContext('2d');
    this._paintComposite(g);
    const data = g.getImageData(0, 0, w, h).data;

    const step = 11;
    const points = [];
    const rand = mulberry32(404404);
    for (let gy = 0; gy < h; gy += step) {
      for (let gx = 0; gx < w; gx += step) {
        const sx = Math.min(w - 1, gx + ((step * 0.5) | 0));
        const sy = Math.min(h - 1, gy + ((step * 0.5) | 0));
        const i = (sy * w + sx) * 4;
        const a = data[i + 3];
        if (a < 150) continue;
        let r = data[i];
        let gr = data[i + 1];
        let b = data[i + 2];
        // lift the colours so dust reads as emitted light rather than paint
        r = Math.min(255, r * 0.8 + 54);
        gr = Math.min(255, gr * 0.8 + 54);
        b = Math.min(255, b * 0.8 + 54);
        points.push({
          x: gx + (rand() * 0.8 + 0.1) * step,
          y: gy + (rand() * 0.8 + 0.1) * step,
          fill: `rgb(${r | 0},${gr | 0},${b | 0})`,
          glow: `rgba(${r | 0},${gr | 0},${b | 0},0.16)`,
        });
      }
    }

    const n = points.length;
    const out = {
      count: n,
      x: new Float32Array(n),
      y: new Float32Array(n),
      r: new Float32Array(n),
      g: new Float32Array(n),
      b: new Float32Array(n),
      fill: new Array(n),
      glow: new Array(n),
    };
    // shuffle so fragments do not arrive in a strict scan-line order
    for (let i = n - 1; i > 0; i--) {
      const j = (rand() * (i + 1)) | 0;
      [points[i], points[j]] = [points[j], points[i]];
    }
    for (let i = 0; i < n; i++) {
      const p = points[i];
      const m = p.fill.match(/\d+/g).map(Number);
      out.x[i] = p.x;
      out.y[i] = p.y;
      out.r[i] = m[0];
      out.g[i] = m[1];
      out.b[i] = m[2];
      out.fill[i] = p.fill;
      out.glow[i] = p.glow;
    }
    return out;
  }

  update(dt) {
    const d = this.blinkDuration;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      if (this.blinkT >= d) {
        this.blinkT = -1;
        this.blink = 0;
        // occasionally follow up with a quick double blink
        this.blinkTimer = this.rand() < 0.2 ? 0.14 + this.rand() * 0.08 : 2.2 + this.rand() * 2.8;
      } else {
        const p = this.blinkT / d;
        this.blink = p < 0.38 ? smoothstep(0, 0.38, p) : 1 - smoothstep(0.38, 1, p);
        this.blink = clamp(this.blink * 1.04, 0, 1);
      }
    } else if (this.blinkTimer > 0) {
      this.blinkTimer -= dt;
      if (this.blinkTimer <= 0) this.blinkT = 0;
    }
  }

  /**
   * Draws the figure into the current (CSS-pixel) canvas space.
   * layout: { ox, oy, s } where ox/oy is the top-left of the 1000×1160
   * design rectangle and s is its CSS-pixel scale.
   */
  draw(ctx, layout, time, alpha = 1) {
    if (alpha <= 0.002) return;
    const { ox, oy, s } = layout;
    const breath = Math.sin(time * 1.25);
    const headDy = -1.7 * breath;
    const headTilt = 0.011 * Math.sin(time * 0.52 + 0.3);
    const wb = this.waveBoost;
    const armAmp = 1 + wb * 1.25;
    const armFreq = 1.72 + wb * 0.85;
    const armAngle =
      (0.034 * Math.sin(time * armFreq + 0.4) + 0.012 * Math.sin(time * (3.9 + wb * 1.3))) * armAmp +
      wb * 0.022 * Math.sin(time * 2.3 + 1.1);
    const hatAngle = 0.022 * Math.sin(time * 1.05 + 0.9) + 0.006 * Math.sin(time * 2.4 + 0.2);
    const beardAngle = 0.006 * Math.sin(time * 1.05 + 1.2) + 0.003 * Math.sin(time * 2.1);
    const stacheAngle = 0.014 * Math.sin(time * 1.22 + 0.7);
    const gazeX = Math.sin(time * 0.31) * 0.9;
    const gazeY = Math.sin(time * 0.43 + 0.8) * 0.5;

    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(ox, oy);
    ctx.scale(s, s);

    // ---- torso + resting arm (breathing) ----
    ctx.save();
    ctx.translate(500, 1160);
    ctx.scale(1 - 0.0022 * breath, 1 + 0.0055 * breath);
    ctx.translate(-500, -1160);
    drawLayer(ctx, this.body);
    ctx.restore();

    // ---- waving arm, pivoting from the shoulder ----
    ctx.save();
    ctx.translate(330, 724);
    ctx.rotate(armAngle);
    ctx.translate(-330, -724);
    drawLayer(ctx, this.armWave);
    ctx.restore();

    // ---- head group ----
    ctx.save();
    ctx.translate(500, 646 + headDy);
    ctx.rotate(headTilt);
    ctx.translate(-500, -646);

    drawLayer(ctx, this.head);
    drawEyes(ctx, this.blink, gazeX, gazeY, this.iris);

    // beard sways a heartbeat behind the moustache
    ctx.save();
    ctx.translate(500, 548);
    ctx.rotate(beardAngle);
    ctx.translate(-500, -548);
    drawLayer(ctx, this.beard);
    ctx.restore();

    // moustache
    ctx.save();
    ctx.translate(500, 500);
    ctx.rotate(stacheAngle);
    ctx.translate(-500, -500);
    drawLayer(ctx, this.mustache);
    ctx.restore();

    // nose
    drawLayer(ctx, this.nose);

    // hat sways from the brim
    ctx.save();
    ctx.translate(500, 296);
    ctx.rotate(hatAngle);
    ctx.translate(-500, -296);
    drawLayer(ctx, this.hat);
    ctx.restore();

    ctx.restore(); // end head group

    // ---- tiny living glints on metal / fur ----
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < GLINTS.length; i++) {
      const g = GLINTS[i];
      const w = Math.sin(time * g[3] + g[4]);
      const pulse = w > 0 ? Math.pow(w, 7) : 0;
      if (pulse < 0.01) continue;
      const sz = g[2] * (0.55 + pulse * 0.65);
      ctx.globalAlpha = alpha * pulse * g[6];
      ctx.drawImage(g[5] === 0 ? this.starWarm : this.starIce, g[0] - sz / 2, g[1] - sz / 2, sz, sz);
    }
    ctx.restore();

    ctx.restore();
  }
}
