import { TAU, clamp, mulberry32 } from '../core/utils.js';

const STAR_COLORS = ['#F4F7FF', '#F4F7FF', '#F4F7FF', '#DCEEFF', '#77DDF5', '#FFE3B0'];

/**
 * Bakes the static night sky: blue-hour gradient, faint galactic washes,
 * a cratered moon and a field of seeded stars.
 */
export function paintSky(g, w, h, layout, compact) {
  const horizon = h * (compact ? 0.6 : 0.645);
  const rand = mulberry32(20261224);
  const areaScale = clamp((w * h) / (1440 * 900), 0.35, 1.6);

  // base gradient
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#030711');
  sky.addColorStop(0.24, '#071124');
  sky.addColorStop(0.46, '#0C1D3A');
  sky.addColorStop(0.62, '#163255');
  sky.addColorStop(0.74, '#27486C');
  sky.addColorStop(1, '#142442');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);

  // faint atmospheric colour washes
  const wash = (cx, cy, r, color) => {
    const rg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
    rg.addColorStop(0, color);
    rg.addColorStop(0.55, color.replace(/[\d.]+\)$/, '0.035)'));
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = rg;
    g.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  wash(w * 0.72, h * 0.3, Math.max(w, h) * 0.5, 'rgba(56,108,170,0.1)');
  wash(w * 0.16, h * 0.42, Math.max(w, h) * 0.42, 'rgba(96,78,158,0.08)');
  wash(w * 0.5, horizon * 0.96, Math.max(w, h) * 0.55, 'rgba(116,170,220,0.1)');

  // ---- moon ----
  const moon = {
    x: w * (compact ? 0.235 : 0.185),
    y: h * (compact ? 0.16 : 0.205),
    r: clamp(Math.min(w, h) * (compact ? 0.072 : 0.058), 22, 58),
  };
  const mr = moon.r;

  // layered halo
  const halo = g.createRadialGradient(moon.x, moon.y, mr * 0.6, moon.x, moon.y, mr * 6.2);
  halo.addColorStop(0, 'rgba(206,232,255,0.24)');
  halo.addColorStop(0.22, 'rgba(150,202,246,0.12)');
  halo.addColorStop(0.55, 'rgba(119,170,235,0.045)');
  halo.addColorStop(1, 'rgba(119,170,235,0)');
  g.fillStyle = halo;
  g.fillRect(moon.x - mr * 6.4, moon.y - mr * 6.4, mr * 12.8, mr * 12.8);

  // thin drifting cloud bars across the halo
  g.save();
  g.globalCompositeOperation = 'screen';
  for (let i = 0; i < 3; i++) {
    const cy = moon.y + mr * (1.2 + i * 0.6);
    const cw = mr * (5.5 - i * 1.1);
    const grd = g.createLinearGradient(moon.x - cw, 0, moon.x + cw * 1.4, 0);
    grd.addColorStop(0, 'rgba(150,190,235,0)');
    grd.addColorStop(0.45, `rgba(170,205,242,${0.1 - i * 0.02})`);
    grd.addColorStop(1, 'rgba(150,190,235,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(moon.x + mr * 0.5, cy, cw, mr * (0.16 + i * 0.03), -0.04, 0, TAU);
    g.fill();
  }
  g.restore();

  // disc
  g.save();
  g.shadowColor = 'rgba(190,224,255,0.55)';
  g.shadowBlur = mr * 0.7;
  const disc = g.createRadialGradient(
    moon.x - mr * 0.34,
    moon.y - mr * 0.36,
    mr * 0.08,
    moon.x,
    moon.y,
    mr * 1.05,
  );
  disc.addColorStop(0, '#FFFDF4');
  disc.addColorStop(0.42, '#F7EEDB');
  disc.addColorStop(0.82, '#E2D4B9');
  disc.addColorStop(1, '#C5B79C');
  g.fillStyle = disc;
  g.beginPath();
  g.arc(moon.x, moon.y, mr, 0, TAU);
  g.fill();
  g.restore();

  g.save();
  g.beginPath();
  g.arc(moon.x, moon.y, mr, 0, TAU);
  g.clip();
  // maria / craters
  const craters = [
    [-0.3, -0.2, 0.24, 0.2, 0.2],
    [0.22, -0.34, 0.15, 0.13, -0.3],
    [0.36, 0.1, 0.2, 0.17, 0.4],
    [-0.12, 0.34, 0.17, 0.13, 0.1],
    [-0.46, 0.22, 0.11, 0.09, 0.5],
    [0.05, -0.04, 0.09, 0.08, 0],
    [0.52, -0.28, 0.07, 0.06, 0],
  ];
  for (const [dx, dy, rx, ry, rot] of craters) {
    g.fillStyle = 'rgba(164,148,124,0.28)';
    g.beginPath();
    g.ellipse(moon.x + dx * mr, moon.y + dy * mr, rx * mr, ry * mr, rot, 0, TAU);
    g.fill();
    g.strokeStyle = 'rgba(255,250,236,0.28)';
    g.lineWidth = 1.2;
    g.beginPath();
    g.ellipse(
      moon.x + dx * mr - 1.2,
      moon.y + dy * mr - 1.2,
      rx * mr,
      ry * mr,
      rot,
      0.3,
      Math.PI * 1.1,
    );
    g.stroke();
  }
  // shadow on the lower-right limb
  const limb = g.createRadialGradient(
    moon.x - mr * 0.28,
    moon.y - mr * 0.3,
    mr * 0.4,
    moon.x,
    moon.y,
    mr * 1.25,
  );
  limb.addColorStop(0, 'rgba(30,44,78,0)');
  limb.addColorStop(0.72, 'rgba(30,44,78,0.08)');
  limb.addColorStop(1, 'rgba(18,30,58,0.52)');
  g.fillStyle = limb;
  g.fillRect(moon.x - mr, moon.y - mr, mr * 2, mr * 2);
  g.restore();

  // ---- stars ----
  const count = Math.round(clamp((w * h) / 6800, 95, 250) * 0.9);
  const avoidR = mr * 2.0;
  for (let i = 0; i < count; i++) {
    const x = rand() * w;
    const y = Math.pow(rand(), 1.45) * horizon * 0.97;
    if (Math.hypot(x - moon.x, y - moon.y) < avoidR) continue;
    const big = rand();
    const r = big > 0.93 ? 1.5 + rand() * 0.7 : 0.45 + rand() * 0.8;
    const a = 0.24 + rand() * 0.6;
    const color = STAR_COLORS[(rand() * STAR_COLORS.length) | 0];
    g.globalAlpha = a;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, TAU);
    g.fill();
    if (big > 0.95) {
      g.globalAlpha = a * 0.55;
      g.fillRect(x - r * 3.2, y - 0.45, r * 6.4, 0.9);
      g.fillRect(x - 0.45, y - r * 3.2, 0.9, r * 6.4);
    }
  }
  g.globalAlpha = 1;

  // cluster of bright, stylised constellation dots near the top right
  g.save();
  g.strokeStyle = 'rgba(160,196,238,0.14)';
  g.lineWidth = 1;
  const constPts = [
    [w * 0.7, h * 0.11],
    [w * 0.745, h * 0.085],
    [w * 0.79, h * 0.105],
    [w * 0.815, h * 0.16],
    [w * 0.775, h * 0.19],
    [w * 0.735, h * 0.155],
  ];
  g.beginPath();
  constPts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  for (const [x, y] of constPts) {
    g.fillStyle = 'rgba(226,240,255,0.8)';
    g.beginPath();
    g.arc(x, y, 1.7, 0, TAU);
    g.fill();
  }
  g.restore();

  // twinkling stars handled live on top of the baked sky
  const twinkleCount = compact ? 11 : 17;
  const twinkles = [];
  for (let i = 0; i < twinkleCount; i++) {
    twinkles.push({
      x: w * (0.04 + rand() * 0.92),
      y: horizon * (0.08 + rand() * 0.72),
      size: 10 + rand() * 16,
      phase: rand() * TAU,
      speed: 0.5 + rand() * 1.3,
      sprite: rand() > 0.28 ? 'ice' : 'warm',
      alpha: 0.55 + rand() * 0.4,
    });
  }

  return { moon, twinkles, horizon, areaScale };
}
