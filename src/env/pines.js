import { TAU, clamp, mulberry32 } from '../core/utils.js';

export const PINE_PALETTES = {
  far: {
    trunk: '#0B1D2D',
    back: ['#0C2236', '#0F283D', '#112C42'],
    front: ['#143349', '#183C53', '#1C455C'],
    light: ['#224E66', '#1A4159'],
    snow: [186, 214, 244],
    snowA: 0.26,
  },
  mid: {
    trunk: '#071720',
    back: ['#081F2B', '#0B2732', '#0D2C37'],
    front: ['#10353F', '#144049', '#184A52'],
    light: ['#1F555C', '#1B4C55'],
    snow: [198, 223, 249],
    snowA: 0.42,
  },
  hero: {
    trunk: '#06131C',
    back: ['#061A25', '#08212C', '#0B2833'],
    front: ['#0D323C', '#103C45', '#15464D', '#195158'],
    light: ['#236468', '#2A7072', '#1D585F'],
    snow: [214, 233, 252],
    snowA: 0.6,
  },
};

function paletteColor(pal, key, i) {
  const arr = pal[key];
  return arr[i % arr.length];
}

function rgba(c, a) {
  return `rgba(${c[0]},${c[1]},${c[2]},${a})`;
}

/** One drooping pine bough. */
function drawFrond(g, x0, y0, dir, len, drop, width, fill) {
  const tipX = x0 + dir * len;
  const tipY = y0 + drop;
  g.beginPath();
  g.moveTo(x0, y0 - width * 0.16);
  g.bezierCurveTo(
    x0 + dir * len * 0.28,
    y0 - width * 0.56,
    x0 + dir * len * 0.7,
    y0 + drop * 0.14,
    tipX,
    tipY,
  );
  g.bezierCurveTo(
    x0 + dir * len * 0.74,
    y0 + drop * 0.58 + width * 0.26,
    x0 + dir * len * 0.34,
    y0 + width * 0.74 + drop * 0.26,
    x0,
    y0 + width * 0.56,
  );
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

/**
 * Procedurally paints a snow-dusted evergreen with stacked tiers of curved
 * boughs. Also records warm fairy-light anchor points.
 */
export function drawPine(g, spec, bulbsOut) {
  const rand = mulberry32(spec.seed);
  const pal = PINE_PALETTES[spec.palette];
  const { x, baseY, height } = spec;
  const topY = baseY - height;
  const halfW = height * (spec.spread ?? 0.235);
  const tiers = spec.tiers ?? (spec.palette === 'far' ? 5 : 7);
  const snowMult = spec.palette === 'far' ? 0.7 : spec.palette === 'mid' ? 0.95 : 1.1;

  // soft shadow where the tree meets the snow
  g.save();
  g.fillStyle = 'rgba(5,12,28,0.42)';
  g.beginPath();
  g.ellipse(x, baseY + height * 0.015, halfW * 0.98, height * 0.035, 0, 0, TAU);
  g.fill();
  g.restore();

  // trunk
  g.save();
  const trunkW = Math.max(2, height * 0.034);
  g.fillStyle = pal.trunk;
  g.beginPath();
  g.moveTo(x - trunkW * 0.62, baseY);
  g.lineTo(x - trunkW * 0.32, topY + height * 0.12);
  g.lineTo(x + trunkW * 0.32, topY + height * 0.12);
  g.lineTo(x + trunkW * 0.62, baseY);
  g.closePath();
  g.fill();
  // a sliver of moonlit bark
  g.strokeStyle = 'rgba(150,190,226,0.14)';
  g.lineWidth = Math.max(1, height * 0.005);
  g.beginPath();
  g.moveTo(x - trunkW * 0.36, baseY - height * 0.02);
  g.lineTo(x - trunkW * 0.22, topY + height * 0.16);
  g.stroke();
  g.restore();

  // tiers from the skirt up to the crown
  for (let k = 0; k < tiers; k++) {
    const f = tiers === 1 ? 0 : k / (tiers - 1); // 0 bottom, 1 top
    const yStart = topY + height * (0.075 + (1 - f) * 0.77);
    const span = halfW * (0.13 + 0.87 * Math.pow(1 - f, 0.86));
    const drop = span * 0.37 + height * 0.032;
    const width = height * (0.03 + 0.032 * (1 - f));
    const trunkSide = height * 0.008;

    // back layer — darker, longer, sets the silhouette
    for (const dir of [-1, 1]) {
      for (const frac of [1.0, 0.78, 0.56]) {
        const len = span * frac * (0.92 + rand() * 0.12);
        const dr = drop * (0.7 + 0.32 * frac) * (0.92 + rand() * 0.14);
        const y0 = yStart + (1 - frac) * span * 0.04;
        drawFrond(
          g,
          x + dir * trunkSide,
          y0,
          dir,
          len,
          dr,
          width * (0.88 + rand() * 0.12),
          paletteColor(pal, 'back', k + (frac > 0.9 ? 1 : 0)),
        );
      }
    }

    // front layer — moonlit upper surfaces
    for (const dir of [-1, 1]) {
      for (const frac of [0.96, 0.8, 0.6, 0.38]) {
        const len = span * frac * (0.95 + rand() * 0.1);
        const dr = drop * (0.75 + 0.28 * frac) * (0.94 + rand() * 0.1);
        const y0 = yStart + (1 - frac) * span * 0.035 + width * 0.05;
        drawFrond(
          g,
          x + dir * trunkSide * 0.7,
          y0,
          dir,
          len,
          dr,
          width * (0.85 + rand() * 0.15),
          paletteColor(pal, 'front', k + (frac > 0.9 ? 1 : 0) + (dir > 0 ? 1 : 0)),
        );
      }
    }

    // highlight bough and snow load on the outer branches
    for (const dir of [-1, 1]) {
      const len = span * 0.9;
      const dr = drop * 0.98;
      const y0 = yStart + width * 0.02;
      // lighter inner highlight leaf
      drawFrond(
        g,
        x + dir * trunkSide * 0.5,
        y0 - width * 0.04,
        dir,
        len * 0.9,
        dr * 0.93,
        width * 0.52,
        paletteColor(pal, 'light', k + (dir > 0 ? 1 : 0)),
      );
      // accumulated snow along the top edge
      if (spec.palette !== 'far' || k % 2 === 0) {
        const snow = pal.snow;
        const sa = clamp(pal.snowA * snowMult * (0.78 + rand() * 0.34), 0, 0.88);
        g.save();
        g.strokeStyle = rgba(snow, sa);
        g.lineWidth = Math.max(1.1, width * 0.2);
        g.lineCap = 'round';
        g.beginPath();
        g.moveTo(x + dir * trunkSide + dir * len * 0.2, y0 - width * 0.3);
        g.bezierCurveTo(
          x + dir * len * 0.42,
          y0 - width * 0.55,
          x + dir * len * 0.64,
          y0 + dr * 0.06,
          x + dir * len * 0.82,
          y0 + dr * 0.44,
        );
        g.stroke();
        g.restore();
      }
    }
  }

  // crown tip
  g.save();
  g.fillStyle = paletteColor(pal, 'front', 1);
  g.beginPath();
  g.moveTo(x, topY - height * 0.012);
  g.bezierCurveTo(
    x + halfW * 0.08,
    topY + height * 0.05,
    x + halfW * 0.12,
    topY + height * 0.1,
    x,
    topY + height * 0.13,
  );
  g.bezierCurveTo(
    x - halfW * 0.13,
    topY + height * 0.1,
    x - halfW * 0.08,
    topY + height * 0.05,
    x,
    topY - height * 0.012,
  );
  g.closePath();
  g.fill();
  // snow on the crown
  g.strokeStyle = rgba(pal.snow, clamp(pal.snowA * snowMult * 1.05, 0, 0.9));
  g.lineWidth = Math.max(1, height * 0.008);
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x - halfW * 0.035, topY + height * 0.008);
  g.quadraticCurveTo(x - halfW * 0.005, topY + height * 0.035, x, topY + height * 0.075);
  g.stroke();
  g.restore();

  // snow mound hiding the foot of the trunk
  g.save();
  g.fillStyle = 'rgba(206,227,248,0.7)';
  g.beginPath();
  g.ellipse(
    x - trunkW * 0.2,
    baseY + height * 0.005,
    trunkW * 1.7,
    height * 0.016,
    0,
    0,
    TAU,
  );
  g.fill();
  g.restore();

  // fairy lights spiral down the tree
  if (bulbsOut && spec.bulbs) {
    const size = clamp(height * 0.0084, 2.1, 4.4);
    for (let i = 0; i < spec.bulbs; i++) {
      const t = (i + 0.5) / spec.bulbs;
      const yFrac = 0.13 + t * 0.64;
      const y = topY + yFrac * height;
      const wFrac = clamp((yFrac - 0.07) / 0.77, 0, 1);
      const spanAt = halfW * (0.15 + 0.85 * Math.pow(wFrac, 0.86));
      const dir = i % 2 === 0 ? -1 : 1;
      const rad = spanAt * (0.34 + rand() * 0.36);
      bulbsOut.push({
        x: x + dir * rad + (rand() - 0.5) * 4,
        y: y + (rand() - 0.5) * height * 0.028,
        slot: (i + spec.seed) % 4,
        size,
        phase: rand() * TAU,
        speed: 0.7 + rand() * 1.1,
        tree: true,
      });
    }
  }
}
