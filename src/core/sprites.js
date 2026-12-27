import { TAU, hexToRgb, mulberry32, rgba, mixRgb } from './utils.js';

export function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

/** Soft, tintable radial glow sprite. Drawn with additive blending. */
export function makeGlowSprite(hex, size = 128, core = 0.08) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const rgb = Array.isArray(hex) ? hex : hexToRgb(hex);
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  const hot = mixRgb(rgb, [255, 255, 255], 0.72);
  grad.addColorStop(0, rgba(hot, 0.95));
  grad.addColorStop(Math.max(0.02, core), rgba(rgb, 0.72));
  grad.addColorStop(0.28, rgba(rgb, 0.3));
  grad.addColorStop(0.58, rgba(rgb, 0.1));
  grad.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** A glowing glass bulb: white-hot centre, saturated halo. */
export function makeBulbSprite(hex) {
  const size = 96;
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const rgb = hexToRgb(hex);
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  const hot = mixRgb(rgb, [255, 255, 255], 0.82);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.07, rgba(hot, 1));
  grad.addColorStop(0.16, rgba(rgb, 0.92));
  grad.addColorStop(0.32, rgba(rgb, 0.42));
  grad.addColorStop(0.58, rgba(rgb, 0.13));
  grad.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

/** Four-point glint for stars, snow and metallic highlights. */
export function makeStarSprite(hex = '#F4F7FF', size = 64) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const rgb = hexToRgb(hex);
  const h = size / 2;
  const halo = g.createRadialGradient(h, h, 0, h, h, h);
  halo.addColorStop(0, rgba(mixRgb(rgb, [255, 255, 255], 0.8), 0.8));
  halo.addColorStop(0.22, rgba(rgb, 0.35));
  halo.addColorStop(0.6, rgba(rgb, 0.07));
  halo.addColorStop(1, rgba(rgb, 0));
  g.fillStyle = halo;
  g.fillRect(0, 0, size, size);

  g.translate(h, h);
  g.fillStyle = rgba(mixRgb(rgb, [255, 255, 255], 0.75), 0.95);
  // long vertical and horizontal points
  for (let i = 0; i < 2; i++) {
    g.save();
    g.rotate((i * Math.PI) / 2);
    g.beginPath();
    g.moveTo(0, -h * 0.94);
    g.quadraticCurveTo(h * 0.07, -h * 0.08, h * 0.1, 0);
    g.quadraticCurveTo(h * 0.07, h * 0.08, 0, h * 0.94);
    g.quadraticCurveTo(-h * 0.07, h * 0.08, -h * 0.1, 0);
    g.quadraticCurveTo(-h * 0.07, -h * 0.08, 0, -h * 0.94);
    g.fill();
    g.restore();
  }
  // short diagonal points
  g.globalAlpha = 0.55;
  g.rotate(Math.PI / 4);
  for (let i = 0; i < 2; i++) {
    g.save();
    g.rotate((i * Math.PI) / 2);
    g.beginPath();
    g.moveTo(0, -h * 0.42);
    g.quadraticCurveTo(h * 0.06, -h * 0.05, h * 0.08, 0);
    g.quadraticCurveTo(h * 0.06, h * 0.05, 0, h * 0.42);
    g.quadraticCurveTo(-h * 0.06, h * 0.05, -h * 0.08, 0);
    g.quadraticCurveTo(-h * 0.06, -h * 0.05, 0, -h * 0.42);
    g.fill();
    g.restore();
  }
  return c;
}

/**
 * Bakes a soft aurora curtain texture. The costly blur happens once; each
 * frame simply draws this texture twice with additive blending and drift.
 */
export function makeAuroraTexture(seed = 404) {
  const W = 960;
  const H = 460;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rand = mulberry32(seed);

  const ribbonPath = (offsetY, amp, phase) => {
    g.beginPath();
    for (let i = 0; i <= 32; i++) {
      const x = -40 + ((W + 80) * i) / 32;
      const t = i / 32;
      const y =
        offsetY +
        Math.sin(t * 5.1 + phase) * amp +
        Math.sin(t * 11.3 - phase * 1.7) * amp * 0.34;
      if (i === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
  };

  g.save();
  if ('filter' in g) g.filter = 'blur(26px)';
  const ribbons = [
    { y: 170, amp: 54, w: 105, c1: 'rgba(119,221,245,0.0)', c2: 'rgba(119,221,245,0.55)', c3: 'rgba(124,242,195,0.42)' },
    { y: 125, amp: 42, w: 74, c1: 'rgba(124,242,195,0.0)', c2: 'rgba(124,242,195,0.45)', c3: 'rgba(181,156,255,0.34)' },
    { y: 225, amp: 62, w: 88, c1: 'rgba(93,160,255,0.0)', c2: 'rgba(93,160,255,0.36)', c3: 'rgba(119,221,245,0.34)' },
  ];
  for (let r = 0; r < ribbons.length; r++) {
    const rb = ribbons[r];
    const grad = g.createLinearGradient(0, 0, W, 0);
    grad.addColorStop(0, rb.c1);
    grad.addColorStop(0.22 + r * 0.05, rb.c2);
    grad.addColorStop(0.55, rb.c3);
    grad.addColorStop(0.82, rb.c2);
    grad.addColorStop(1, rb.c1);
    g.strokeStyle = grad;
    g.lineCap = 'round';
    for (let pass = 0; pass < 3; pass++) {
      g.globalAlpha = [0.36, 0.32, 0.25][pass];
      g.lineWidth = rb.w * [1, 0.55, 0.24][pass];
      ribbonPath(rb.y + pass * 9 - 8, rb.amp, r * 1.9);
      g.stroke();
    }
  }
  g.globalAlpha = 1;

  // Vertical curtain rays along the main ribbons
  if ('filter' in g) g.filter = 'blur(9px)';
  for (let i = 0; i < 42; i++) {
    const x = 50 + rand() * (W - 100);
    const t = x / W;
    const baseY =
      160 + Math.sin(t * 5.1 + 0.2) * 50 + Math.sin(t * 11.3 - 0.5) * 18;
    const len = 80 + rand() * 150;
    const grad = g.createLinearGradient(0, baseY - len, 0, baseY + 26);
    const cyan = rand() > 0.45;
    grad.addColorStop(0, 'rgba(119,221,245,0)');
    grad.addColorStop(0.55, cyan ? 'rgba(119,221,245,0.22)' : 'rgba(124,242,195,0.2)');
    grad.addColorStop(1, 'rgba(124,242,195,0)');
    g.strokeStyle = grad;
    g.lineWidth = 6 + rand() * 16;
    g.beginPath();
    g.moveTo(x, baseY - len);
    g.quadraticCurveTo(x + 14 * Math.sin(t * 6), baseY - len * 0.4, x + 8, baseY + 26);
    g.stroke();
  }
  g.restore();

  // Fade the left and right edges so the texture can be tiled wider seamlessly.
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createLinearGradient(0, 0, W, 0);
  fade.addColorStop(0, 'rgba(0,0,0,0)');
  fade.addColorStop(0.14, 'rgba(0,0,0,1)');
  fade.addColorStop(0.86, 'rgba(0,0,0,1)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, W, H);
  g.restore();

  return c;
}

/**
 * Bakes a soft volumetric-style god-ray burst: tapered light wedges radiating
 * from the centre plus a warm core. Drawn additively and slowly rotated behind
 * Santa during the arrival. The costly blending happens once, at build time.
 */
export function makeLightRaysTexture(seed = 1224) {
  const S = 512;
  const c = makeCanvas(S, S);
  const g = c.getContext('2d');
  const rand = mulberry32(seed);
  const h = S / 2;

  g.save();
  g.globalCompositeOperation = 'lighter';
  const rays = 27;
  for (let i = 0; i < rays; i++) {
    const ang = (i / rays) * TAU + (rand() - 0.5) * 0.16;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const long = rand() < 0.3;
    const len = long ? 222 + rand() * 26 : 118 + rand() * 88;
    const r0 = 10 + rand() * 8;
    const ax = h + ca * r0;
    const ay = h + sa * r0;
    const tx = h + ca * len;
    const ty = h + sa * len;
    const nx = -sa;
    const ny = ca;
    const w0 = 1.2 + rand() * 2.2;
    const w1 = (long ? 8 : 12) + rand() * 17;
    const bright = long ? 0.64 + rand() * 0.2 : 0.34 + rand() * 0.3;
    const cool = rand() < 0.2;

    const grad = g.createLinearGradient(ax, ay, tx, ty);
    if (cool) {
      grad.addColorStop(0, `rgba(255,246,224,${bright})`);
      grad.addColorStop(0.35, `rgba(214,242,255,${bright * 0.55})`);
      grad.addColorStop(1, 'rgba(190,235,255,0)');
    } else {
      grad.addColorStop(0, `rgba(255,244,214,${bright})`);
      grad.addColorStop(0.4, `rgba(255,218,150,${bright * 0.62})`);
      grad.addColorStop(1, 'rgba(255,200,110,0)');
    }
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(ax + nx * w0, ay + ny * w0);
    g.lineTo(tx + nx * w1, ty + ny * w1);
    g.lineTo(tx - nx * w1, ty - ny * w1);
    g.lineTo(ax - nx * w0, ay - ny * w0);
    g.closePath();
    g.fill();
  }

  // a second layer of thin, brighter shafts for definition
  for (let i = 0; i < 13; i++) {
    const ang = (i / 13) * TAU + 0.21 + (rand() - 0.5) * 0.2;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    const len = 150 + rand() * 90;
    const r0 = 16;
    const w1 = 2.5 + rand() * 4;
    const grad = g.createLinearGradient(h + ca * r0, h + sa * r0, h + ca * len, h + sa * len);
    grad.addColorStop(0, 'rgba(255,248,230,0.5)');
    grad.addColorStop(0.5, 'rgba(255,228,175,0.2)');
    grad.addColorStop(1, 'rgba(255,220,160,0)');
    g.fillStyle = grad;
    g.beginPath();
    g.moveTo(h + ca * r0 - sa * 0.8, h + sa * r0 + ca * 0.8);
    g.lineTo(h + ca * len - sa * w1, h + sa * len + ca * w1);
    g.lineTo(h + ca * len + sa * w1, h + sa * len - ca * w1);
    g.lineTo(h + ca * r0 + sa * 0.8, h + sa * r0 - ca * 0.8);
    g.closePath();
    g.fill();
  }
  g.restore();

  // circular vignette so no ray ends on a hard edge
  g.save();
  g.globalCompositeOperation = 'destination-in';
  const fade = g.createRadialGradient(h, h, 0, h, h, h);
  fade.addColorStop(0, 'rgba(0,0,0,1)');
  fade.addColorStop(0.62, 'rgba(0,0,0,0.92)');
  fade.addColorStop(0.9, 'rgba(0,0,0,0.28)');
  fade.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = fade;
  g.fillRect(0, 0, S, S);
  g.restore();

  // warm core bloom
  g.save();
  g.globalCompositeOperation = 'lighter';
  const core = g.createRadialGradient(h, h, 0, h, h, h * 0.46);
  core.addColorStop(0, 'rgba(255,244,214,0.72)');
  core.addColorStop(0.28, 'rgba(255,220,152,0.3)');
  core.addColorStop(0.65, 'rgba(255,200,120,0.07)');
  core.addColorStop(1, 'rgba(255,190,100,0)');
  g.fillStyle = core;
  g.fillRect(0, 0, S, S);
  g.restore();

  return c;
}

/** Monochrome film grain tile, returned as a data URL for a CSS overlay. */
export function makeNoiseDataURL(size = 96, seed = 1224) {
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const img = g.createImageData(size, size);
  const rand = mulberry32(seed);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = rand() > 0.5 ? 255 : 0;
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
    img.data[i + 3] = Math.floor(rand() * 30);
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/png');
}

/** Draw a tiny 4-point sparkle path (solid fill) at x,y. */
export function drawSparkle(ctx, x, y, r, inner = 0.2) {
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * inner, y - r * inner, x + r, y);
  ctx.quadraticCurveTo(x + r * inner, y + r * inner, x, y + r);
  ctx.quadraticCurveTo(x - r * inner, y + r * inner, x - r, y);
  ctx.quadraticCurveTo(x - r * inner, y - r * inner, x, y - r);
  ctx.closePath();
}

export { TAU };
