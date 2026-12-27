import { TAU, clamp, mulberry32, smoothstep } from '../core/utils.js';
import { lg, roundedRectPath, softStroke } from '../santa/paintKit.js';
import { drawPine } from './pines.js';

/* ------------------------------------------------------------------ */
/*  Distant mountains                                                  */
/* ------------------------------------------------------------------ */

function paintMountainRange(g, w, h, baseY, peaks, opts) {
  const path = new Path2D();
  path.moveTo(-40, baseY);
  let cursorX = -40;
  for (const p of peaks) {
    const x = p.x * w;
    const hh = p.h * h;
    const hw = p.hw * w;
    const left = Math.max(cursorX, x - hw);
    const lf = clamp((x - hw - left) / hw, 0, 0.2);
    // If the range has a gap, descend back to the base first
    if (x - hw > cursorX + 4) path.lineTo(x - hw, baseY);
    else path.lineTo(x - hw, baseY - hh * (0.1 + lf));
    path.lineTo(x - hw * 0.56, baseY - hh * 0.46);
    path.lineTo(x - hw * 0.26, baseY - hh * 0.78);
    path.lineTo(x - hw * 0.05, baseY - hh * 0.97);
    path.lineTo(x + hw * 0.06, baseY - hh);
    path.lineTo(x + hw * 0.22, baseY - hh * 0.76);
    path.lineTo(x + hw * 0.48, baseY - hh * 0.48);
    path.lineTo(x + hw * 0.78, baseY - hh * 0.19);
    path.lineTo(x + hw, baseY - hh * 0.06);
    cursorX = x + hw;
  }
  path.lineTo(w + 40, baseY);
  path.lineTo(w + 40, baseY + h);
  path.lineTo(-40, baseY + h);
  path.closePath();

  g.save();
  g.fillStyle = lg(g, 0, baseY - h * 0.36, 0, baseY + h * 0.05, [
    [0, opts.top],
    [0.55, opts.mid],
    [1, opts.bottom],
  ]);
  g.fill(path);

  // moonlit left faces / shadowed right flanks
  g.clip(path);
  for (const p of peaks) {
    const x = p.x * w;
    const hh = p.h * h;
    const hw = p.hw * w;
    g.fillStyle = 'rgba(6,16,40,0.22)';
    g.beginPath();
    g.moveTo(x + hw * 0.06, baseY - hh);
    g.lineTo(x + hw * 0.22, baseY - hh * 0.76);
    g.lineTo(x + hw * 0.48, baseY - hh * 0.48);
    g.lineTo(x + hw, baseY - hh * 0.06);
    g.lineTo(x + hw, baseY + h * 0.05);
    g.lineTo(x + hw * 0.05, baseY + h * 0.05);
    g.lineTo(x + hw * 0.16, baseY - hh * 0.5);
    g.closePath();
    g.fill();
    g.fillStyle = 'rgba(150,196,240,0.07)';
    g.beginPath();
    g.moveTo(x + hw * 0.06, baseY - hh);
    g.lineTo(x - hw * 0.26, baseY - hh * 0.78);
    g.lineTo(x - hw * 0.56, baseY - hh * 0.46);
    g.lineTo(x - hw, baseY - hh * 0.1);
    g.lineTo(x - hw * 0.2, baseY - hh * 0.1);
    g.closePath();
    g.fill();
  }
  g.restore();

  // snow caps
  for (const p of peaks) {
    if ((p.snow ?? 1) <= 0) continue;
    const x = p.x * w;
    const hh = p.h * h;
    const hw = p.hw * w;
    const sa = (opts.snowA ?? 0.7) * (p.snow ?? 1);
    const cap = new Path2D();
    cap.moveTo(x + hw * 0.06, baseY - hh);
    cap.lineTo(x + hw * 0.22, baseY - hh * 0.76);
    cap.lineTo(x + hw * 0.31, baseY - hh * 0.66);
    cap.lineTo(x + hw * 0.16, baseY - hh * 0.62);
    cap.lineTo(x + hw * 0.08, baseY - hh * 0.52);
    cap.lineTo(x - hw * 0.01, baseY - hh * 0.6);
    cap.lineTo(x - hw * 0.1, baseY - hh * 0.5);
    cap.lineTo(x - hw * 0.17, baseY - hh * 0.66);
    cap.lineTo(x - hw * 0.26, baseY - hh * 0.78);
    cap.lineTo(x - hw * 0.05, baseY - hh * 0.97);
    cap.closePath();
    g.save();
    g.fillStyle = lg(g, 0, baseY - hh, 0, baseY - hh * 0.48, [
      [0, `rgba(238,247,255,${clamp(sa + 0.1, 0, 0.95)})`],
      [0.55, `rgba(196,220,247,${sa * 0.72})`],
      [1, `rgba(130,166,214,${sa * 0.28})`],
    ]);
    g.fill(cap);
    // bright rim at the very peak
    g.strokeStyle = `rgba(255,252,244,${clamp(sa * 0.7, 0, 0.7)})`;
    g.lineWidth = 1.6;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x - hw * 0.26, baseY - hh * 0.78);
    g.lineTo(x - hw * 0.05, baseY - hh * 0.97);
    g.lineTo(x + hw * 0.06, baseY - hh);
    g.lineTo(x + hw * 0.22, baseY - hh * 0.76);
    g.stroke();
    g.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  Presents                                                           */
/* ------------------------------------------------------------------ */

const PRESENTS = {
  ruby: {
    top: '#DA3748',
    mid: '#BA2033',
    bottom: '#771122',
    lid: '#E64A58',
    lidDark: '#A51A2C',
    rLight: '#FFF0C4',
    rMid: '#F1C56B',
    rDark: '#9C6C25',
  },
  teal: {
    top: '#246878',
    mid: '#164B5B',
    bottom: '#0A2A39',
    lid: '#327C88',
    lidDark: '#154755',
    rLight: '#F8FCFF',
    rMid: '#C3DCEE',
    rDark: '#7695B4',
  },
  navy: {
    top: '#2C4B82',
    mid: '#1B3563',
    bottom: '#0C1C3D',
    lid: '#395E9A',
    lidDark: '#1A335F',
    rLight: '#FFE6AE',
    rMid: '#F0C36A',
    rDark: '#9A6B25',
  },
  ivory: {
    top: '#F0F6FD',
    mid: '#D6E3F4',
    bottom: '#9AB2D1',
    lid: '#FAFCFF',
    lidDark: '#B9CCE3',
    rLight: '#FF7E86',
    rMid: '#DA3B4C',
    rDark: '#861727',
  },
};

function drawBow(g, cx, topY, s, theme) {
  const grad = lg(g, 0, topY - s * 1.1, 0, topY + s, [
    [0, theme.rLight],
    [0.42, theme.rMid],
    [1, theme.rDark],
  ]);
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.4)';
  g.shadowBlur = s * 0.45;
  g.shadowOffsetY = s * 0.22;
  g.fillStyle = grad;
  // left loop
  g.beginPath();
  g.moveTo(cx, topY);
  g.bezierCurveTo(cx - s * 1.1, topY - s * 1.25, cx - s * 2.15, topY - s * 0.72, cx - s * 1.75, topY - s * 0.12);
  g.bezierCurveTo(cx - s * 1.45, topY + s * 0.32, cx - s * 0.5, topY + s * 0.3, cx, topY + s * 0.1);
  g.closePath();
  g.fill();
  // right loop
  g.beginPath();
  g.moveTo(cx, topY);
  g.bezierCurveTo(cx + s * 1.1, topY - s * 1.25, cx + s * 2.15, topY - s * 0.72, cx + s * 1.75, topY - s * 0.12);
  g.bezierCurveTo(cx + s * 1.45, topY + s * 0.32, cx + s * 0.5, topY + s * 0.3, cx, topY + s * 0.1);
  g.closePath();
  g.fill();
  // tails
  g.beginPath();
  g.moveTo(cx - s * 0.05, topY + s * 0.1);
  g.lineTo(cx - s * 0.78, topY + s * 0.92);
  g.lineTo(cx - s * 0.34, topY + s * 0.82);
  g.lineTo(cx - s * 0.04, topY + s * 0.3);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(cx + s * 0.05, topY + s * 0.1);
  g.lineTo(cx + s * 0.74, topY + s * 0.94);
  g.lineTo(cx + s * 0.31, topY + s * 0.83);
  g.lineTo(cx + s * 0.04, topY + s * 0.3);
  g.closePath();
  g.fill();
  g.restore();

  // loop hollows
  g.save();
  g.strokeStyle = 'rgba(70,30,10,0.34)';
  g.lineWidth = Math.max(1.2, s * 0.17);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(cx - s * 1.45, topY - s * 0.45);
  g.quadraticCurveTo(cx - s * 0.95, topY - s * 0.55, cx - s * 0.45, topY - s * 0.1);
  g.moveTo(cx + s * 1.45, topY - s * 0.45);
  g.quadraticCurveTo(cx + s * 0.95, topY - s * 0.55, cx + s * 0.45, topY - s * 0.1);
  g.stroke();
  g.restore();

  // knot
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.35)';
  g.shadowBlur = s * 0.3;
  g.shadowOffsetY = s * 0.12;
  g.fillStyle = lg(g, 0, topY - s * 0.36, 0, topY + s * 0.4, [
    [0, theme.rLight],
    [0.55, theme.rMid],
    [1, theme.rDark],
  ]);
  g.beginPath();
  g.ellipse(cx, topY + s * 0.04, s * 0.38, s * 0.42, 0, 0, TAU);
  g.fill();
  g.restore();
  g.fillStyle = 'rgba(255,255,255,0.38)';
  g.beginPath();
  g.ellipse(cx - s * 0.1, topY - s * 0.1, s * 0.12, s * 0.2, -0.4, 0, TAU);
  g.fill();
}

function drawPresent(g, cx, baseY, w, h, theme, pattern, seed) {
  const rand = mulberry32(seed);
  const x = cx - w / 2;
  const y = baseY - h;
  const lidH = Math.max(7, h * 0.19);
  const ly = y - lidH * 0.38;
  const lx = x - w * 0.05;
  const lw = w * 1.1;
  const rw = w * 0.175;

  // grounded, soft contact shadow
  g.save();
  g.fillStyle = 'rgba(4,10,24,0.5)';
  g.beginPath();
  g.ellipse(cx, baseY + 2, w * 0.62, h * 0.1, 0, 0, TAU);
  g.fill();
  g.restore();

  // box body
  const boxPath = new Path2D();
  boxPath.moveTo(x + 4, y);
  boxPath.lineTo(x + w - 4, y);
  boxPath.quadraticCurveTo(x + w, y, x + w, y + 4);
  boxPath.lineTo(x + w, baseY - 4);
  boxPath.quadraticCurveTo(x + w, baseY, x + w - 4, baseY);
  boxPath.lineTo(x + 4, baseY);
  boxPath.quadraticCurveTo(x, baseY, x, baseY - 4);
  boxPath.lineTo(x, y + 4);
  boxPath.quadraticCurveTo(x, y, x + 4, y);
  boxPath.closePath();
  g.fillStyle = lg(g, x, y, x + w, baseY, [
    [0, theme.top],
    [0.48, theme.mid],
    [1, theme.bottom],
  ]);
  g.fill(boxPath);

  // pattern + side shading, clipped to the box
  g.save();
  g.clip(boxPath);
  if (pattern === 'dots') {
    const r = w * 0.028;
    g.fillStyle = 'rgba(255,255,255,0.2)';
    for (let py = y + h * 0.2; py < baseY - r; py += h * 0.24) {
      for (let px = x + w * 0.12; px < x + w - r; px += w * 0.2) {
        g.beginPath();
        g.arc(px, py, r, 0, TAU);
        g.fill();
      }
    }
  } else if (pattern === 'stripes') {
    g.strokeStyle = 'rgba(255,255,255,0.09)';
    g.lineWidth = w * 0.07;
    for (let px = x - h; px < x + w + h; px += w * 0.24) {
      g.beginPath();
      g.moveTo(px, baseY);
      g.lineTo(px + h, y);
      g.stroke();
    }
  } else if (pattern === 'stars') {
    g.fillStyle = 'rgba(255,224,152,0.34)';
    for (let i = 0; i < 12; i++) {
      const px = x + w * (0.08 + rand() * 0.84);
      const py = y + h * (0.18 + rand() * 0.7);
      const r = w * (0.03 + rand() * 0.035);
      g.beginPath();
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * TAU;
        const rr = k % 2 === 0 ? r : r * 0.36;
        if (k === 0) g.moveTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr);
        else g.lineTo(px + Math.cos(a) * rr, py + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
    }
  } else if (pattern === 'snow') {
    g.fillStyle = 'rgba(255,255,255,0.28)';
    for (let i = 0; i < 18; i++) {
      const px = x + w * rand();
      const py = y + h * rand();
      const r = w * (0.012 + rand() * 0.02);
      g.beginPath();
      g.arc(px, py, r, 0, TAU);
      g.fill();
    }
  }
  // side shading
  g.fillStyle = lg(g, x, 0, x + w, 0, [
    [0, 'rgba(255,255,255,0.13)'],
    [0.16, 'rgba(255,255,255,0)'],
    [0.62, 'rgba(0,0,0,0)'],
    [1, 'rgba(2,6,18,0.4)'],
  ]);
  g.fillRect(x, y, w, h);
  // top rim light
  g.fillStyle = 'rgba(255,255,255,0.16)';
  g.fillRect(x, y, w, h * 0.035);
  g.restore();

  // vertical ribbon on the box
  const vRib = lg(g, cx - rw / 2, 0, cx + rw / 2, 0, [
    [0, theme.rLight],
    [0.28, theme.rMid],
    [0.7, theme.rMid],
    [1, theme.rDark],
  ]);
  const hRib = lg(g, 0, y + h * 0.52, 0, y + h * 0.68, [
    [0, theme.rMid],
    [0.45, theme.rLight],
    [1, theme.rDark],
  ]);
  g.save();
  g.clip(boxPath);
  g.fillStyle = vRib;
  g.fillRect(cx - rw / 2, y, rw, h);
  g.fillStyle = 'rgba(70,35,8,0.22)';
  g.fillRect(cx + rw * 0.26, y, rw * 0.12, h);
  g.fillStyle = hRib;
  g.fillRect(x, y + h * 0.53, w, h * 0.145);
  g.fillStyle = 'rgba(60,30,10,0.2)';
  g.fillRect(x, y + h * 0.645, w, h * 0.035);
  g.restore();

  // lid
  const lidPath = new Path2D();
  lidPath.moveTo(lx + 4, ly);
  lidPath.lineTo(lx + lw - 4, ly);
  lidPath.quadraticCurveTo(lx + lw, ly, lx + lw, ly + 4);
  lidPath.lineTo(lx + lw, ly + lidH - 4);
  lidPath.quadraticCurveTo(lx + lw, ly + lidH, lx + lw - 4, ly + lidH);
  lidPath.lineTo(lx + 4, ly + lidH);
  lidPath.quadraticCurveTo(lx, ly + lidH, lx, ly + lidH - 4);
  lidPath.lineTo(lx, ly + 4);
  lidPath.quadraticCurveTo(lx, ly, lx + 4, ly);
  lidPath.closePath();
  g.save();
  g.shadowColor = 'rgba(2,6,18,0.5)';
  g.shadowBlur = h * 0.1;
  g.shadowOffsetY = h * 0.05;
  g.fillStyle = lg(g, lx, ly, lx + lw, ly + lidH, [
    [0, theme.lid],
    [0.55, theme.top],
    [1, theme.lidDark],
  ]);
  g.fill(lidPath);
  g.restore();
  g.save();
  g.clip(lidPath);
  g.fillStyle = 'rgba(255,255,255,0.2)';
  g.fillRect(lx, ly, lw, Math.max(1.5, lidH * 0.13));
  g.fillStyle = 'rgba(2,6,18,0.28)';
  g.fillRect(lx, ly + lidH - Math.max(1.5, lidH * 0.16), lw, lidH);
  g.fillStyle = vRib;
  g.fillRect(cx - rw * 0.53, ly, rw * 1.06, lidH);
  g.fillStyle = 'rgba(70,35,8,0.22)';
  g.fillRect(cx + rw * 0.26, ly, rw * 0.14, lidH);
  g.restore();

  // bow
  drawBow(g, cx, ly - lidH * 0.06, w * 0.2, theme);
}

export function paintForeground(g, w, h, layout, compact) {
  const santaH = 1160 * layout.s;
  const sx = layout.ox + 500 * layout.s;
  const crestY = layout.oy + santaH * 0.965;
  const sideY = crestY + santaH * 0.072;
  const pk = compact ? clamp(santaH / 640, 0.7, 0.95) : clamp(santaH / 720, 0.82, 1.14);
  const baseY = crestY + santaH * (compact ? 0.042 : 0.05);
  const glints = [];

  // ---- presents, tucked behind the drift ----
  let specs;
  if (compact) {
    specs = [
      { cx: w * 0.088, dx: 0, dy: 9, w: 42, h: 35, theme: 'teal', pattern: 'stripes', seed: 16 },
      { cx: w * 0.262, dx: 0, dy: 11, w: 36, h: 29, theme: 'ivory', pattern: 'dots', seed: 17 },
      { cx: w * 0.172, dx: 0, dy: 0, w: 60, h: 49, theme: 'ruby', pattern: 'dots', seed: 11 },
      { cx: w * 0.734, dx: 0, dy: 12, w: 34, h: 29, theme: 'teal', pattern: 'dots', seed: 21 },
      { cx: w * 0.936, dx: 0, dy: 10, w: 46, h: 35, theme: 'ruby', pattern: 'stripes', seed: 22 },
      { cx: w * 0.832, dx: 0, dy: 0, w: 55, h: 56, theme: 'navy', pattern: 'stars', seed: 23 },
    ];
  } else {
    specs = [
      { cx: sx - santaH * 0.43, dx: -52, dy: 9, w: 53, h: 45, theme: 'teal', pattern: 'stripes', seed: 16 },
      { cx: sx - santaH * 0.398, dx: 54, dy: 12, w: 43, h: 35, theme: 'ivory', pattern: 'dots', seed: 17 },
      { cx: sx - santaH * 0.398, dx: 0, dy: 0, w: 82, h: 66, theme: 'ruby', pattern: 'dots', seed: 11 },
      { cx: sx + santaH * 0.407, dx: -48, dy: 12, w: 43, h: 36, theme: 'teal', pattern: 'dots', seed: 21 },
      { cx: sx + santaH * 0.407, dx: 52, dy: 10, w: 74, h: 49, theme: 'ruby', pattern: 'stripes', seed: 22 },
      { cx: sx + santaH * 0.402, dx: 0, dy: -2, w: 68, h: 78, theme: 'navy', pattern: 'stars', seed: 23 },
    ];
  }
  for (const p of specs) {
    const pw = p.w * pk;
    const ph = p.h * pk;
    const px = compact ? p.cx : p.cx + p.dx * pk;
    const py = baseY + p.dy * pk;
    drawPresent(g, px, py, pw, ph, PRESENTS[p.theme], p.pattern, p.seed);
    glints.push({
      x: px,
      y: py - ph - 10 * pk,
      size: 13 + pk * 10,
      phase: p.seed * 0.83,
      speed: 0.7 + (p.seed % 3) * 0.23,
    });
  }

  // ---- drifting foreground snow bank ----
  const drift = new Path2D();
  drift.moveTo(-40, sideY + 8);
  drift.bezierCurveTo(w * 0.1, sideY + santaH * 0.002, w * 0.24, crestY + santaH * 0.014, w * 0.5, crestY);
  drift.bezierCurveTo(w * 0.76, crestY + santaH * 0.014, w * 0.9, sideY + santaH * 0.002, w + 40, sideY + 8);
  drift.lineTo(w + 40, h + 40);
  drift.lineTo(-40, h + 40);
  drift.closePath();

  g.save();
  g.fillStyle = lg(g, 0, crestY - 8, 0, h + 10, [
    [0, '#EEF5FF'],
    [0.09, '#DCE9F9'],
    [0.26, '#B4CCE7'],
    [0.5, '#7F9EC5'],
    [0.76, '#4A6792'],
    [1, '#22375A'],
  ]);
  g.fill(drift);
  g.restore();

  // shading and texture inside the drift
  g.save();
  g.clip(drift);

  // shadow pooled beneath Santa
  g.save();
  g.translate(sx, crestY + santaH * 0.02);
  g.scale(1, 0.2);
  const shade = g.createRadialGradient(0, 0, 10, 0, 0, santaH * 0.5);
  shade.addColorStop(0, 'rgba(22,40,74,0.46)');
  shade.addColorStop(0.5, 'rgba(26,46,82,0.24)');
  shade.addColorStop(1, 'rgba(26,46,82,0)');
  g.fillStyle = shade;
  g.beginPath();
  g.arc(0, 0, santaH * 0.5, 0, TAU);
  g.fill();
  g.restore();

  // broad sculpted waves
  softStroke(
    g,
    [[[-40, sideY + santaH * 0.06], [w * 0.22, sideY - santaH * 0.005], [w * 0.38, crestY + santaH * 0.07], [w * 0.54, sideY + santaH * 0.07]]],
    'rgba(32,58,98,0.2)',
    26,
    24,
  );
  softStroke(
    g,
    [[[w * 0.46, sideY + santaH * 0.11], [w * 0.64, crestY + santaH * 0.11], [w * 0.82, sideY + santaH * 0.04], [w + 40, sideY + santaH * 0.1]]],
    'rgba(225,240,255,0.16)',
    22,
    20,
  );
  softStroke(
    g,
    [[[w * 0.02, sideY + santaH * 0.17], [w * 0.28, sideY + santaH * 0.12], [w * 0.5, sideY + santaH * 0.2], [w * 0.72, sideY + santaH * 0.13]]],
    'rgba(22,42,78,0.22)',
    34,
    30,
  );

  // fine snow sparkle
  const rand = mulberry32(4404);
  const n = compact ? 46 : 90;
  for (let i = 0; i < n; i++) {
    const px = rand() * w;
    const py = crestY + rand() * (h - crestY + 20);
    const a = 0.14 + rand() * 0.38;
    g.fillStyle = `rgba(235,247,255,${a})`;
    g.beginPath();
    g.arc(px, py, 0.6 + rand() * 1.4, 0, TAU);
    g.fill();
  }
  g.restore();

  // crisp moonlit rim along the crest
  g.save();
  g.strokeStyle = 'rgba(245,251,255,0.78)';
  g.lineWidth = compact ? 2.4 : 3;
  g.lineCap = 'round';
  g.shadowColor = 'rgba(190,224,255,0.5)';
  g.shadowBlur = 10;
  g.beginPath();
  g.moveTo(-20, sideY + 8);
  g.bezierCurveTo(w * 0.1, sideY + santaH * 0.002, w * 0.24, crestY + santaH * 0.014, w * 0.5, crestY);
  g.bezierCurveTo(w * 0.76, crestY + santaH * 0.014, w * 0.9, sideY + santaH * 0.002, w + 20, sideY + 8);
  g.stroke();
  g.restore();

  return { glints, crestY, sideY, sx };
}

/* ------------------------------------------------------------------ */
/*  Full static terrain: mountains, snow field, pines                  */
/* ------------------------------------------------------------------ */

export function paintTerrain(g, w, h, layout, compact, treeBulbs) {
  const horizon = h * (compact ? 0.6 : 0.645);
  const moonX = w * (compact ? 0.235 : 0.185);

  /* ---- far mountain range ---- */
  const farPeaks = compact
    ? [
        { x: 0.02, h: 0.17, hw: 0.24 },
        { x: 0.2, h: 0.23, hw: 0.24 },
        { x: 0.42, h: 0.17, hw: 0.22, snow: 0.75 },
        { x: 0.65, h: 0.25, hw: 0.26 },
        { x: 0.86, h: 0.21, hw: 0.26 },
        { x: 1.03, h: 0.16, hw: 0.22 },
      ]
    : [
        { x: 0.02, h: 0.21, hw: 0.15 },
        { x: 0.1, h: 0.3, hw: 0.15 },
        { x: 0.19, h: 0.2, hw: 0.14, snow: 0.7 },
        { x: 0.275, h: 0.35, hw: 0.165 },
        { x: 0.375, h: 0.24, hw: 0.14 },
        { x: 0.48, h: 0.31, hw: 0.16 },
        { x: 0.58, h: 0.22, hw: 0.13, snow: 0.75 },
        { x: 0.67, h: 0.36, hw: 0.175 },
        { x: 0.775, h: 0.25, hw: 0.15 },
        { x: 0.87, h: 0.32, hw: 0.16 },
        { x: 0.97, h: 0.21, hw: 0.15 },
      ];
  paintMountainRange(g, w, h, horizon + h * 0.058, farPeaks, {
    top: '#3A5A83',
    mid: '#274468',
    bottom: '#1A3254',
    snowA: 0.58,
  });

  /* ---- nearer, darker mountains ---- */
  const nearPeaks = compact
    ? [
        { x: 0.03, h: 0.16, hw: 0.25 },
        { x: 0.26, h: 0.2, hw: 0.26, snow: 0.7 },
        { x: 0.76, h: 0.21, hw: 0.28 },
        { x: 0.98, h: 0.17, hw: 0.24 },
      ]
    : [
        { x: 0.03, h: 0.2, hw: 0.17 },
        { x: 0.175, h: 0.275, hw: 0.19 },
        { x: 0.32, h: 0.19, hw: 0.17, snow: 0.6 },
        { x: 0.49, h: 0.14, hw: 0.22, snow: 0 },
        { x: 0.65, h: 0.24, hw: 0.18 },
        { x: 0.81, h: 0.29, hw: 0.2 },
        { x: 0.955, h: 0.2, hw: 0.17 },
      ];
  paintMountainRange(g, w, h, horizon + h * 0.072, nearPeaks, {
    top: '#1D3A5D',
    mid: '#152D4D',
    bottom: '#0F2140',
    snowA: 0.74,
  });

  /* ---- rolling snow field ---- */
  const ground = new Path2D();
  ground.moveTo(-30, horizon + h * 0.047);
  ground.bezierCurveTo(w * 0.12, horizon + h * 0.014, w * 0.25, horizon + h * 0.012, w * 0.37, horizon + h * 0.034);
  ground.bezierCurveTo(w * 0.47, horizon + h * 0.05, w * 0.54, horizon + h * 0.052, w * 0.64, horizon + h * 0.033);
  ground.bezierCurveTo(w * 0.77, horizon + h * 0.008, w * 0.89, horizon + h * 0.016, w + 30, horizon + h * 0.045);
  ground.lineTo(w + 30, h + 30);
  ground.lineTo(-30, h + 30);
  ground.closePath();

  g.save();
  g.fillStyle = lg(g, 0, horizon, 0, h, [
    [0, '#C6DCF3'],
    [0.1, '#ACC6E4'],
    [0.26, '#81A0C6'],
    [0.48, '#53749E'],
    [0.72, '#314F79'],
    [1, '#192C4D'],
  ]);
  g.fill(ground);
  g.restore();

  g.save();
  g.clip(ground);
  // cool moonlit wash on the left side
  g.fillStyle = lg(g, moonX - w * 0.2, 0, moonX + w * 0.55, 0, [
    [0, 'rgba(208,232,255,0.3)'],
    [0.5, 'rgba(190,220,250,0.06)'],
    [1, 'rgba(190,220,250,0)'],
  ]);
  g.fillRect(0, horizon - 20, w, h * 0.3);
  // horizon mist
  g.fillStyle = lg(g, 0, horizon - h * 0.03, 0, horizon + h * 0.1, [
    [0, 'rgba(186,216,246,0)'],
    [0.45, 'rgba(186,216,246,0.22)'],
    [1, 'rgba(186,216,246,0)'],
  ]);
  g.fillRect(0, horizon - h * 0.04, w, h * 0.16);

  // broad snow swells
  softStroke(
    g,
    [[[-30, horizon + h * 0.1], [w * 0.2, horizon + h * 0.075], [w * 0.36, horizon + h * 0.11], [w * 0.52, horizon + h * 0.12]]],
    'rgba(30,58,98,0.26)',
    34,
    28,
  );
  softStroke(
    g,
    [[[w * 0.45, horizon + h * 0.16], [w * 0.62, horizon + h * 0.12], [w * 0.8, horizon + h * 0.085], [w + 30, horizon + h * 0.13]]],
    'rgba(226,241,255,0.19)',
    30,
    28,
  );
  softStroke(
    g,
    [[[w * 0.1, horizon + h * 0.2], [w * 0.32, horizon + h * 0.17], [w * 0.55, horizon + h * 0.22], [w * 0.8, horizon + h * 0.17]]],
    'rgba(24,46,84,0.26)',
    46,
    38,
  );
  const snowRand = mulberry32(808);
  const speckCount = compact ? 70 : 150;
  for (let i = 0; i < speckCount; i++) {
    const px = snowRand() * w;
    const py = horizon + snowRand() * (h - horizon);
    const depth = clamp((py - horizon) / (h - horizon));
    g.fillStyle = `rgba(234,246,255,${0.12 + snowRand() * 0.34 * (1 - depth * 0.5)})`;
    g.beginPath();
    g.arc(px, py, 0.5 + snowRand() * (1.5 - depth * 0.5), 0, TAU);
    g.fill();
  }
  g.restore();

  /* ---- distant pines ---- */
  const farRand = mulberry32(771);
  const farCount = compact ? 7 : 13;
  for (let i = 0; i < farCount; i++) {
    const x = (0.03 + farRand() * 0.94) * w;
    const baseY = horizon + (0.042 + farRand() * 0.065) * h;
    const height = h * (0.055 + farRand() * 0.045);
    drawPine(
      g,
      {
        x,
        baseY,
        height,
        palette: 'far',
        seed: 100 + i,
        tiers: 5,
        spread: 0.23,
      },
      null,
    );
  }

  /* ---- mid-ground pines ---- */
  const midSpecs = compact
    ? [
        { x: w * 0.12, baseY: horizon + h * 0.082, height: h * 0.105, palette: 'mid', seed: 311 },
        { x: w * 0.885, baseY: horizon + h * 0.088, height: h * 0.118, palette: 'mid', seed: 312 },
        { x: w * 0.225, baseY: horizon + h * 0.06, height: h * 0.07, palette: 'far', seed: 313 },
        { x: w * 0.77, baseY: horizon + h * 0.064, height: h * 0.075, palette: 'far', seed: 314 },
      ]
    : [
        { x: w * 0.155, baseY: horizon + h * 0.096, height: h * 0.235, palette: 'mid', seed: 311, bulbs: 0 },
        { x: w * 0.212, baseY: horizon + h * 0.072, height: h * 0.165, palette: 'mid', seed: 314 },
        { x: w * 0.843, baseY: horizon + h * 0.1, height: h * 0.245, palette: 'mid', seed: 312, bulbs: 0 },
        { x: w * 0.788, baseY: horizon + h * 0.075, height: h * 0.17, palette: 'mid', seed: 315 },
        { x: w * 0.295, baseY: horizon + h * 0.058, height: h * 0.1, palette: 'far', seed: 313 },
        { x: w * 0.705, baseY: horizon + h * 0.06, height: h * 0.11, palette: 'far', seed: 316 },
        { x: w * 0.108, baseY: horizon + h * 0.122, height: h * 0.24, palette: 'mid', seed: 501, bulbs: 7 },
        { x: w * 0.892, baseY: horizon + h * 0.126, height: h * 0.26, palette: 'mid', seed: 502, bulbs: 8 },
      ];
  for (const s of midSpecs) drawPine(g, s, treeBulbs);

  /* ---- hero pines framing the composition ---- */
  const heroSpecs = compact
    ? [
        {
          x: w * 0.02,
          baseY: horizon + h * 0.132,
          height: h * 0.3,
          palette: 'hero',
          seed: 611,
          bulbs: 12,
          spread: 0.235,
        },
        {
          x: w * 0.985,
          baseY: horizon + h * 0.137,
          height: h * 0.33,
          palette: 'hero',
          seed: 612,
          bulbs: 14,
          spread: 0.235,
        },
      ]
    : [
        {
          x: w * 0.078,
          baseY: horizon + h * 0.17,
          height: h * 0.45,
          palette: 'hero',
          seed: 601,
          bulbs: 18,
          spread: 0.242,
        },
        {
          x: w * 0.922,
          baseY: horizon + h * 0.18,
          height: h * 0.48,
          palette: 'hero',
          seed: 602,
          bulbs: 20,
          spread: 0.238,
        },
        {
          x: w * 0.188,
          baseY: horizon + h * 0.146,
          height: h * 0.265,
          palette: 'mid',
          seed: 603,
          bulbs: 10,
        },
        {
          x: w * 0.814,
          baseY: horizon + h * 0.152,
          height: h * 0.285,
          palette: 'mid',
          seed: 604,
          bulbs: 10,
        },
      ];
  for (const s of heroSpecs) drawPine(g, s, treeBulbs);

  // low drifting mist to seat the trees into the landscape
  g.save();
  g.fillStyle = lg(g, 0, horizon - h * 0.01, 0, horizon + h * 0.11, [
    [0, 'rgba(160,198,236,0)'],
    [0.38, 'rgba(160,198,236,0.13)'],
    [1, 'rgba(160,198,236,0)'],
  ]);
  g.fillRect(0, horizon - h * 0.02, w, h * 0.14);
  g.restore();
}
