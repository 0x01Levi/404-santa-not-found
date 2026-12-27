import { TAU, cubicAt, cubicTangent, mulberry32 } from '../core/utils.js';

export function lg(g, x0, y0, x1, y1, stops) {
  const grad = g.createLinearGradient(x0, y0, x1, y1);
  for (const [p, c] of stops) grad.addColorStop(p, c);
  return grad;
}

export function rg(g, cx, cy, r0, r1, stops) {
  const grad = g.createRadialGradient(cx, cy, r0, cx, cy, r1);
  for (const [p, c] of stops) grad.addColorStop(p, c);
  return grad;
}

export function roundedRectPath(g, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.lineTo(x + w - rr, y);
  g.quadraticCurveTo(x + w, y, x + w, y + rr);
  g.lineTo(x + w, y + h - rr);
  g.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  g.lineTo(x + rr, y + h);
  g.quadraticCurveTo(x, y + h, x, y + h - rr);
  g.lineTo(x, y + rr);
  g.quadraticCurveTo(x, y, x + rr, y);
  g.closePath();
}

export function traceCubicSegments(g, segs) {
  g.beginPath();
  g.moveTo(segs[0][0][0], segs[0][0][1]);
  for (const s of segs) g.bezierCurveTo(s[1][0], s[1][1], s[2][0], s[2][1], s[3][0], s[3][1]);
}

export function softStroke(g, segs, color, width, blur = 0, cap = 'round') {
  g.save();
  g.lineCap = cap;
  g.lineJoin = 'round';
  if (blur > 0) {
    g.shadowColor = color;
    g.shadowBlur = blur;
  }
  g.strokeStyle = color;
  g.lineWidth = width;
  traceCubicSegments(g, segs);
  g.stroke();
  g.restore();
}

/** Thick rounded tube with soft drop shadow — used for red coat sleeves. */
export function strokeTube(g, segs, width, strokeStyle, opts = {}) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  if (opts.shadow !== false) {
    g.shadowColor = opts.shadowColor || 'rgba(4,8,22,0.5)';
    g.shadowBlur = opts.shadowBlur ?? 22;
    g.shadowOffsetY = opts.shadowY ?? 10;
  }
  g.strokeStyle = strokeStyle;
  g.lineWidth = width;
  traceCubicSegments(g, segs);
  g.stroke();
  g.restore();
}

/**
 * Builds a cloud-like band along cubic segments: a rounded core with
 * alternating puffs on both edges. The fill gradient is shared so the union
 * reads as a single soft, hand-inked shape.
 */
export function drawFluffyStroke(g, segs, width, bumpR, samples, fill, opts = {}) {
  g.save();
  g.lineCap = 'round';
  g.lineJoin = 'round';
  const shadow = opts.shadow ?? 'rgba(8,14,34,0.35)';
  const shadowBlur = opts.shadowBlur ?? 16;
  g.shadowColor = shadow;
  g.shadowBlur = shadowBlur;
  g.shadowOffsetY = opts.shadowY ?? 7;

  g.strokeStyle = fill;
  g.lineWidth = width - bumpR * 0.9;
  traceCubicSegments(g, segs);
  g.stroke();
  g.shadowColor = 'transparent';

  g.fillStyle = fill;
  g.beginPath();
  let idx = 0;
  for (let si = 0; si < segs.length; si++) {
    const s = segs[si];
    for (let i = si === 0 ? 0 : 1; i <= samples; i++) {
      const t = i / samples;
      const p = cubicAt(s[0], s[1], s[2], s[3], t);
      const tan = cubicTangent(s[0], s[1], s[2], s[3], t);
      const len = Math.hypot(tan[0], tan[1]) || 1;
      const nx = -tan[1] / len;
      const ny = tan[0] / len;
      for (const side of [-1, 1]) {
        const off = width / 2 - bumpR * 0.74;
        const cx = p[0] + nx * off * side;
        const cy = p[1] + ny * off * side;
        const wob = 0.72 + 0.23 * Math.abs(Math.sin(idx * 1.93 + side * 0.8 + si));
        const r = bumpR * wob;
        g.moveTo(cx + r, cy);
        g.arc(cx, cy, r, 0, TAU);
      }
      idx++;
    }
  }
  // rounded caps
  for (const end of [segs[0][0], segs[segs.length - 1][3]]) {
    g.moveTo(end[0] + bumpR, end[1]);
    g.arc(end[0], end[1], bumpR, 0, TAU);
  }
  g.fill();
  g.restore();
}

/** Horizontal fluffy bar in local coordinates (used for fur cuffs). */
export function drawFluffyBar(g, cx, cy, halfLen, thickness, bumpR, fill, opts = {}) {
  g.save();
  g.translate(cx, cy);
  if (opts.rotate) g.rotate(opts.rotate);
  g.shadowColor = opts.shadow ?? 'rgba(8,14,34,0.38)';
  g.shadowBlur = opts.shadowBlur ?? 14;
  g.shadowOffsetY = 6;
  g.fillStyle = fill;
  g.beginPath();
  const coreH = Math.max(8, thickness - bumpR * 1.5);
  roundedRectPath(g, -halfLen + bumpR, -coreH / 2, halfLen * 2 - bumpR * 2, coreH, coreH / 2);
  g.fill();
  g.shadowColor = 'transparent';
  g.beginPath();
  const n = Math.max(3, Math.round((halfLen * 2 - bumpR * 1.2) / (bumpR * 1.25)));
  for (const side of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const x = -halfLen + bumpR + t * (halfLen * 2 - bumpR * 2);
      const r = bumpR * (0.86 + 0.24 * Math.abs(Math.sin(i * 2.17 + side)));
      const y = side * (thickness / 2 - bumpR * 0.94);
      g.moveTo(x + r, y);
      g.arc(x, y, r, 0, TAU);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * (halfLen - bumpR * 0.55);
    g.moveTo(x + bumpR * 1.05, 0);
    g.arc(x, 0, bumpR * 1.05, 0, TAU);
  }
  g.fill();
  g.restore();
}

/** Bumpy cloud (pom-pom, hair tufts, fur collar mass). */
export function drawCloud(g, cx, cy, rx, ry, count, seed, fill, opts = {}) {
  const rand = mulberry32(seed);
  g.save();
  if (opts.shadow !== false) {
    g.shadowColor = opts.shadowColor || 'rgba(6,12,30,0.38)';
    g.shadowBlur = opts.shadowBlur ?? 16;
    g.shadowOffsetY = opts.shadowY ?? 7;
  }
  g.fillStyle = fill;
  g.beginPath();
  g.ellipse(cx, cy, rx * 0.76, ry * 0.76, 0, 0, TAU);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * TAU + (rand() - 0.5) * 0.28;
    const rr = 0.76 + rand() * 0.12;
    const px = cx + Math.cos(a) * rx * rr;
    const py = cy + Math.sin(a) * ry * rr;
    const base = Math.min(rx, ry);
    const r = base * (0.22 + rand() * 0.17) * (opts.bump ?? 1);
    g.moveTo(px + r, py);
    g.arc(px, py, r, 0, TAU);
  }
  g.fill();
  g.restore();
}

/** Stylised embroidered six-point snowflake / star. */
export function drawGoldSnowflake(g, cx, cy, r, color, lw = 2, rotation = 0) {
  g.save();
  g.translate(cx, cy);
  g.rotate(rotation);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = lw;
  g.lineCap = 'round';
  for (let i = 0; i < 6; i++) {
    g.save();
    g.rotate((i * Math.PI) / 3);
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(0, -r);
    g.moveTo(0, -r * 0.58);
    g.lineTo(-r * 0.22, -r * 0.8);
    g.moveTo(0, -r * 0.58);
    g.lineTo(r * 0.22, -r * 0.8);
    g.stroke();
    g.restore();
  }
  g.beginPath();
  g.arc(0, 0, r * 0.14, 0, TAU);
  g.fill();
  g.restore();
}

/**
 * Red knitted mitten, pointing "up" in local space. The cuff is added
 * separately so it can cover the wrist seam.
 */
export function drawMitten(g, cx, cy, rotation, scale, seed = 3) {
  g.save();
  g.translate(cx, cy);
  g.rotate(rotation);
  g.scale(scale, scale);

  const grad = lg(g, -38, -64, 34, 54, [
    [0, '#EE4B58'],
    [0.3, '#D22D3F'],
    [0.62, '#BA2033'],
    [0.86, '#931627'],
    [1, '#700F1E'],
  ]);

  g.save();
  g.shadowColor = 'rgba(4,8,22,0.5)';
  g.shadowBlur = 20;
  g.shadowOffsetY = 12;
  g.fillStyle = grad;

  // main mitten
  g.beginPath();
  g.moveTo(-30, 46);
  g.bezierCurveTo(-43, 22, -45, -8, -38, -32);
  g.bezierCurveTo(-32, -53, -14, -67, 4, -65);
  g.bezierCurveTo(27, -63, 39, -44, 39, -20);
  g.bezierCurveTo(39, 0, 35, 20, 29, 48);
  g.bezierCurveTo(10, 55, -14, 55, -30, 46);
  g.closePath();
  g.fill();

  // thumb lobe
  g.beginPath();
  g.ellipse(35, -4, 17, 28, 0.42, 0, TAU);
  g.fill();
  g.restore();

  // soft shadow between thumb and palm
  g.save();
  g.strokeStyle = 'rgba(70,8,20,0.35)';
  g.lineWidth = 5;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(27, -29);
  g.quadraticCurveTo(19, -8, 24, 15);
  g.stroke();
  g.restore();

  // highlights and knit shaping
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(255,176,168,0.48)';
  g.lineWidth = 7;
  g.beginPath();
  g.moveTo(-27, -28);
  g.bezierCurveTo(-24, -48, -8, -60, 8, -58);
  g.stroke();
  g.strokeStyle = 'rgba(255,150,150,0.22)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-8, 10);
  g.bezierCurveTo(-4, -12, 6, -30, 20, -38);
  g.stroke();
  g.beginPath();
  g.moveTo(37, -20);
  g.quadraticCurveTo(47, -6, 39, 12);
  g.stroke();
  g.restore();

  // ribbed shadow near the wrist + knitted seam
  const wrist = lg(g, 0, 28, 0, 54, [
    [0, 'rgba(60,6,18,0)'],
    [1, 'rgba(50,4,16,0.5)'],
  ]);
  g.fillStyle = wrist;
  g.beginPath();
  g.moveTo(-34, 28);
  g.quadraticCurveTo(0, 40, 34, 28);
  g.lineTo(30, 52);
  g.quadraticCurveTo(0, 58, -30, 48);
  g.closePath();
  g.fill();

  g.save();
  g.strokeStyle = 'rgba(255,210,122,0.36)';
  g.lineWidth = 1.6;
  g.setLineDash([4, 5]);
  g.beginPath();
  g.moveTo(-29, 30);
  g.quadraticCurveTo(0, 41, 29, 30);
  g.stroke();
  g.restore();

  drawGoldSnowflake(g, -11 + (seed % 3), -6 - (seed % 2) * 3, 11, 'rgba(255,216,146,0.42)', 1.8, 0.25);
  g.restore();
}
