import { mulberry32 } from '../core/utils.js';
import {
  lg,
  rg,
  roundedRectPath,
  strokeTube,
  softStroke,
  drawFluffyStroke,
  drawFluffyBar,
  drawMitten,
} from './paintKit.js';

/* ------------------------------------------------------------------ */
/*  Coat, fur trims, belt & resting arm                                */
/* ------------------------------------------------------------------ */

export function paintBody(g) {
  /* ---- red coat torso ---- */
  const torso = new Path2D(
    'M 356 634 C 322 644 296 682 276 736 C 248 810 232 888 236 978 ' +
      'C 239 1050 254 1110 267 1170 L 733 1170 C 746 1110 761 1050 764 978 ' +
      'C 768 888 752 810 724 736 C 704 682 678 644 644 634 Z',
  );

  g.save();
  g.shadowColor = 'rgba(3,7,20,0.55)';
  g.shadowBlur = 34;
  g.shadowOffsetY = 16;
  g.fillStyle = lg(g, 236, 0, 766, 0, [
    [0, '#65101E'],
    [0.14, '#9A182A'],
    [0.36, '#C42638'],
    [0.55, '#D53245'],
    [0.72, '#BD2235'],
    [0.88, '#8D1425'],
    [1, '#5C0D1A'],
  ]);
  g.fill(torso);
  g.restore();

  g.save();
  g.clip(torso);

  // vertical light fall-off
  g.fillStyle = lg(g, 0, 640, 0, 1170, [
    [0, 'rgba(255,120,100,0.16)'],
    [0.35, 'rgba(255,100,90,0.02)'],
    [0.68, 'rgba(36,8,26,0.12)'],
    [1, 'rgba(16,4,20,0.62)'],
  ]);
  g.fillRect(220, 620, 560, 560);

  // warm belly highlight
  g.fillStyle = rg(g, 458, 878, 8, 250, [
    [0, 'rgba(255,150,126,0.34)'],
    [0.45, 'rgba(255,120,108,0.13)'],
    [1, 'rgba(255,110,100,0)'],
  ]);
  g.fillRect(220, 650, 560, 520);

  // soft folds in the wool
  softStroke(
    g,
    [[[700, 758], [742, 824], [754, 902], [752, 982]]],
    'rgba(54,7,22,0.34)',
    18,
    14,
  );
  softStroke(
    g,
    [[[292, 842], [324, 870], [340, 912], [342, 954]]],
    'rgba(54,7,22,0.22)',
    13,
    10,
  );
  softStroke(
    g,
    [[[452, 770], [410, 826], [392, 900], [402, 966]]],
    'rgba(255,186,166,0.15)',
    34,
    22,
  );
  softStroke(
    g,
    [[[560, 780], [598, 834], [608, 900], [596, 950]]],
    'rgba(255,170,150,0.1)',
    26,
    18,
  );

  // cool reflected rim on the left edge
  softStroke(
    g,
    [[[280, 734], [254, 802], [240, 882], [240, 968]]],
    'rgba(255,162,148,0.26)',
    7,
    4,
  );
  g.restore();

  /* ---- fluffy fur collar ---- */
  const collarFill = lg(g, 0, 604, 0, 736, [
    [0, '#FFFFFF'],
    [0.3, '#F8FBFF'],
    [0.62, '#E2EBF8'],
    [0.86, '#C9D8EC'],
    [1, '#AFC2DD'],
  ]);
  drawFluffyStroke(
    g,
    [[[314, 690], [378, 634], [622, 634], [686, 690]]],
    82,
    22,
    12,
    collarFill,
    { shadow: 'rgba(10,8,28,0.42)', shadowBlur: 22, shadowY: 10 },
  );
  softStroke(
    g,
    [[[338, 676], [398, 642], [470, 634], [520, 634]]],
    'rgba(255,255,255,0.62)',
    12,
    5,
  );
  softStroke(
    g,
    [[[512, 646], [586, 638], [640, 654], [668, 676]]],
    'rgba(154,178,212,0.42)',
    8,
    4,
  );

  /* ---- front fur strips ---- */
  const stripFill = lg(g, 0, 636, 0, 1170, [
    [0, '#FFFFFF'],
    [0.22, '#F7FAFF'],
    [0.55, '#E4EDFA'],
    [0.82, '#CBDAEE'],
    [1, '#B0C4E0'],
  ]);
  const leftStrip = [
    [[394, 660], [412, 730], [438, 812], [438, 904]],
    [[438, 904], [438, 978], [420, 1056], [425, 1170]],
  ];
  const rightStrip = [
    [[606, 660], [588, 730], [562, 812], [562, 904]],
    [[562, 904], [562, 978], [580, 1056], [575, 1170]],
  ];
  drawFluffyStroke(g, leftStrip, 58, 14, 11, stripFill, { shadowBlur: 18, shadowY: 8 });
  drawFluffyStroke(g, rightStrip, 58, 14, 11, stripFill, { shadowBlur: 18, shadowY: 8 });

  // fur grooves / highlights along both strips
  softStroke(g, [[[374, 690], [392, 762], [418, 838], [416, 914]]], 'rgba(148,172,208,0.42)', 5, 3);
  softStroke(g, [[[396, 678], [412, 748], [434, 824], [436, 904]]], 'rgba(255,255,255,0.8)', 7, 3);
  softStroke(g, [[[414, 998], [400, 1046], [399, 1094], [401, 1146]]], 'rgba(160,182,214,0.4)', 4, 2);
  softStroke(g, [[[460, 704], [478, 772], [456, 842], [456, 914]]], 'rgba(148,172,208,0.34)', 5, 3);
  softStroke(g, [[[588, 674], [572, 744], [552, 820], [550, 904]]], 'rgba(255,255,255,0.72)', 7, 3);
  softStroke(g, [[[606, 686], [588, 758], [566, 830], [562, 904]]], 'rgba(152,176,210,0.36)', 4, 2);

  /* ---- leather belt ---- */
  const belt = new Path2D(
    'M 232 956 C 326 998 418 1018 500 1018 C 582 1018 674 998 768 956 ' +
      'L 762 1020 C 668 1066 580 1088 500 1088 C 420 1088 332 1066 238 1020 Z',
  );
  g.save();
  g.shadowColor = 'rgba(8,3,16,0.62)';
  g.shadowBlur = 22;
  g.shadowOffsetY = 10;
  g.fillStyle = lg(g, 0, 956, 0, 1090, [
    [0, '#3C2229'],
    [0.3, '#1F131A'],
    [0.62, '#100C12'],
    [1, '#08070C'],
  ]);
  g.fill(belt);
  g.restore();

  g.save();
  g.clip(belt);
  // warm sheen across the leather
  g.fillStyle = lg(g, 240, 0, 760, 0, [
    [0, 'rgba(255,180,140,0.18)'],
    [0.22, 'rgba(255,160,130,0.03)'],
    [0.5, 'rgba(255,140,120,0.1)'],
    [0.78, 'rgba(255,160,130,0.02)'],
    [1, 'rgba(255,170,140,0.14)'],
  ]);
  g.fillRect(220, 940, 560, 170);

  // stitched seams following the belly curve
  g.lineCap = 'round';
  g.setLineDash([4, 8]);
  g.strokeStyle = 'rgba(222,178,142,0.3)';
  g.lineWidth = 2;
  g.beginPath();
  g.moveTo(246, 978);
  g.bezierCurveTo(332, 1017, 420, 1036, 500, 1036);
  g.bezierCurveTo(580, 1036, 668, 1017, 754, 978);
  g.stroke();
  g.beginPath();
  g.moveTo(253, 1038);
  g.bezierCurveTo(338, 1082, 420, 1104, 500, 1104);
  g.bezierCurveTo(580, 1104, 662, 1082, 747, 1038);
  g.stroke();
  g.restore();

  // top edge light
  softStroke(
    g,
    [[[246, 974], [334, 1011], [420, 1030], [500, 1030]]],
    'rgba(206,162,144,0.32)',
    4,
    3,
  );
  softStroke(
    g,
    [[[500, 1030], [580, 1030], [666, 1011], [754, 974]]],
    'rgba(206,162,144,0.26)',
    4,
    3,
  );

  /* ---- golden buckle ---- */
  paintBuckle(g, 500, 1052);

  /* ---- resting arm (viewer's right) ---- */
  paintRestArm(g);

  // tiny dusting of snow on the shoulder
  g.save();
  g.fillStyle = 'rgba(226,240,252,0.55)';
  const snow = mulberry32(88);
  for (let i = 0; i < 14; i++) {
    const sx = 650 + snow() * 50;
    const sy = 652 + snow() * 34;
    g.beginPath();
    g.ellipse(sx, sy, 1.2 + snow() * 2.6, 0.8 + snow() * 1.4, snow() * 2, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

function paintBuckle(g, cx, cy) {
  const w = 126;
  const h = 98;
  const x = cx - w / 2;
  const y = cy - h / 2;

  // soft cast shadow on the belt
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.65)';
  g.shadowBlur = 16;
  g.shadowOffsetY = 7;
  g.shadowOffsetX = 2;

  const outer = new Path2D();
  outer.moveTo(x + 20, y);
  outer.lineTo(x + w - 20, y);
  outer.quadraticCurveTo(x + w, y, x + w, y + 20);
  outer.lineTo(x + w, y + h - 20);
  outer.quadraticCurveTo(x + w, y + h, x + w - 20, y + h);
  outer.lineTo(x + 20, y + h);
  outer.quadraticCurveTo(x, y + h, x, y + h - 20);
  outer.lineTo(x, y + 20);
  outer.quadraticCurveTo(x, y, x + 20, y);
  outer.closePath();

  const ix = x + 22;
  const iy = y + 22;
  const iw = w - 44;
  const ih = h - 44;
  outer.moveTo(ix + 12, iy);
  outer.lineTo(ix + iw - 12, iy);
  outer.quadraticCurveTo(ix + iw, iy, ix + iw, iy + 12);
  outer.lineTo(ix + iw, iy + ih - 12);
  outer.quadraticCurveTo(ix + iw, iy + ih, ix + iw - 12, iy + ih);
  outer.lineTo(ix + 12, iy + ih);
  outer.quadraticCurveTo(ix, iy + ih, ix, iy + ih - 12);
  outer.lineTo(ix, iy + 12);
  outer.quadraticCurveTo(ix, iy, ix + 12, iy);
  outer.closePath();

  g.fillStyle = lg(g, x, y, x + w * 0.7, y + h, [
    [0, '#8B5A20'],
    [0.16, '#C8933C'],
    [0.34, '#FFE7A6'],
    [0.5, '#F3C869'],
    [0.68, '#C68F3A'],
    [0.86, '#93601F'],
    [1, '#5F3A10'],
  ]);
  g.fill(outer, 'evenodd');
  g.restore();

  // dark inner bevel + bright outer bevel
  g.save();
  roundedRectPath(g, x + 4.5, y + 4.5, w - 9, h - 9, 17);
  g.strokeStyle = 'rgba(255,244,202,0.5)';
  g.lineWidth = 2.4;
  g.stroke();
  roundedRectPath(g, ix, iy, iw, ih, 12);
  g.strokeStyle = 'rgba(78,42,10,0.62)';
  g.lineWidth = 3;
  g.stroke();
  g.strokeStyle = 'rgba(255,228,164,0.4)';
  g.lineWidth = 1.4;
  g.beginPath();
  g.moveTo(ix + 13, iy + ih - 1.5);
  g.lineTo(ix + iw - 13, iy + ih - 1.5);
  g.stroke();
  g.restore();

  // leather tongue entering from the left
  g.save();
  g.shadowColor = 'rgba(0,0,0,0.42)';
  g.shadowBlur = 6;
  g.shadowOffsetY = 3;
  roundedRectPath(g, x - 18, cy - 12, 68, 24, 7);
  g.fillStyle = lg(g, 0, cy - 12, 0, cy + 12, [
    [0, '#43272E'],
    [1, '#130D14'],
  ]);
  g.fill();
  g.restore();

  // central bar and prong
  g.save();
  g.fillStyle = lg(g, 0, y + 14, 0, y + h - 14, [
    [0, '#FFE19A'],
    [0.5, '#D7A148'],
    [1, '#8B5A20'],
  ]);
  roundedRectPath(g, cx - 7, iy - 4, 14, ih + 8, 5);
  g.fill();

  g.shadowColor = 'rgba(0,0,0,0.3)';
  g.shadowBlur = 5;
  g.shadowOffsetY = 2;
  const prong = new Path2D(
    `M ${cx + 1} ${cy - 6} L ${cx + 37} ${cy - 5} C ${cx + 44} ${cy - 5} ${cx + 44} ${cy + 5} ${cx + 37} ${cy + 5} L ${cx + 1} ${cy + 6} Z`,
  );
  g.fillStyle = lg(g, cx, cy - 6, cx, cy + 6, [
    [0, '#FFF0C0'],
    [0.5, '#F2C462'],
    [1, '#A66F27'],
  ]);
  g.fill(prong);
  g.restore();

  // inner cut-out edge highlight and tiny rivets
  g.save();
  g.strokeStyle = 'rgba(255,239,186,0.62)';
  g.lineWidth = 2;
  g.lineCap = 'round';
  g.beginPath();
  g.moveTo(x + 12, y + 3.5);
  g.lineTo(x + w - 30, y + 3.5);
  g.stroke();
  g.beginPath();
  g.moveTo(x + 3.5, y + 14);
  g.lineTo(x + 3.5, y + 26);
  g.stroke();

  for (const [rx, ry] of [
    [x + 12, y + 12],
    [x + w - 12, y + 12],
    [x + 12, y + h - 12],
    [x + w - 12, y + h - 12],
  ]) {
    g.fillStyle = 'rgba(86,48,12,0.55)';
    g.beginPath();
    g.arc(rx, ry + 1.2, 3.3, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(255,232,170,0.85)';
    g.beginPath();
    g.arc(rx, ry, 2.5, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();

  // hot glint on the upper-left shoulder of the frame
  g.save();
  g.translate(x + 16, y + 19);
  g.rotate(-0.6);
  g.fillStyle = 'rgba(255,255,236,0.75)';
  g.beginPath();
  g.ellipse(0, 0, 11, 3, 0, 0, Math.PI * 2);
  g.fill();
  g.restore();
}

function paintRestArm(g) {
  const sleeveSegs = [
    [[670, 716], [738, 742], [782, 804], [766, 860]],
    [[766, 860], [757, 894], [738, 918], [712, 936]],
  ];
  const sleeveGrad = lg(g, 676, 712, 748, 956, [
    [0, '#D83446'],
    [0.32, '#C5283A'],
    [0.62, '#A81B2E'],
    [0.86, '#891425'],
    [1, '#68101E'],
  ]);
  strokeTube(g, sleeveSegs, 96, sleeveGrad, { shadowBlur: 24, shadowY: 12 });

  // highlights and folds
  softStroke(
    g,
    [[[696, 728], [742, 754], [770, 800], [768, 842]]],
    'rgba(255,146,134,0.3)',
    28,
    15,
  );
  softStroke(
    g,
    [[[724, 856], [742, 862], [762, 852], [778, 834]]],
    'rgba(68,8,22,0.36)',
    11,
    7,
  );
  softStroke(
    g,
    [[[706, 874], [728, 886], [752, 880], [764, 866]]],
    'rgba(255,130,122,0.16)',
    8,
    6,
  );
  softStroke(
    g,
    [[[774, 778], [784, 818], [774, 858], [752, 894]]],
    'rgba(255,120,114,0.14)',
    8,
    6,
  );

  // mitten resting on the belt, then the fluffy cuff on top
  drawMitten(g, 682, 987, -2.2, 0.93, 5);

  const cuffRot = 0.625;
  const cuffGrad = lg(g, 0, -25, 0, 25, [
    [0, '#FFFFFF'],
    [0.35, '#F5F9FF'],
    [0.68, '#DCE8F6'],
    [0.9, '#C2D3EA'],
    [1, '#A8BEDA'],
  ]);
  drawFluffyBar(g, 714, 946, 61, 44, 15.5, cuffGrad, {
    rotate: cuffRot,
    shadowBlur: 18,
    shadowY: 8,
  });
  g.save();
  g.translate(714, 946);
  g.rotate(cuffRot);
  softStroke(
    g,
    [[[-42, -10], [-14, -15], [16, -13], [42, -9]]],
    'rgba(255,255,255,0.75)',
    7,
    4,
  );
  softStroke(
    g,
    [[[-38, 8], [-6, 13], [26, 11], [44, 6]]],
    'rgba(146,172,208,0.45)',
    5,
    3,
  );
  // little snowflakes caught in the cuff
  g.fillStyle = 'rgba(119,221,245,0.55)';
  for (const [sx, sy, r] of [
    [-22, -4, 2],
    [8, 4, 1.6],
    [28, -3, 2.2],
  ]) {
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Waving arm (separate layer, rotates from the shoulder)             */
/* ------------------------------------------------------------------ */

export function paintWaveArm(g) {
  const sleeveSegs = [
    [[344, 722], [300, 756], [244, 786], [212, 764]],
    [[212, 764], [186, 746], [178, 710], [168, 668]],
  ];
  const sleeveGrad = lg(g, 350, 706, 160, 664, [
    [0, '#D63345'],
    [0.3, '#C4283A'],
    [0.58, '#AC1C2F'],
    [0.82, '#8C1526'],
    [1, '#6B101E'],
  ]);
  strokeTube(g, sleeveSegs, 94, sleeveGrad, { shadowBlur: 26, shadowY: 14 });

  softStroke(
    g,
    [[[322, 700], [280, 724], [236, 738], [214, 726]]],
    'rgba(255,148,136,0.32)',
    28,
    16,
  );
  softStroke(
    g,
    [[[220, 798], [242, 794], [262, 780], [276, 760]]],
    'rgba(66,8,22,0.36)',
    11,
    7,
  );
  softStroke(
    g,
    [[[202, 782], [228, 798], [258, 790], [282, 768]]],
    'rgba(255,130,122,0.17)',
    9,
    7,
  );
  softStroke(
    g,
    [[[190, 700], [190, 724], [196, 744], [208, 760]]],
    'rgba(74,8,22,0.3)',
    10,
    6,
  );
  softStroke(
    g,
    [[[160, 676], [166, 696], [178, 716], [190, 730]]],
    'rgba(255,150,138,0.26)',
    10,
    7,
  );

  // mitten (pointing up and slightly outward)
  drawMitten(g, 146, 584, -0.36, 1.0, 1);

  // fluffy cuff wrapped around the wrist
  const cuffRot = -0.43;
  const cuffGrad = lg(g, 0, -27, 0, 27, [
    [0, '#FFFFFF'],
    [0.35, '#F6FAFF'],
    [0.68, '#DDE9F7'],
    [0.9, '#C2D4EB'],
    [1, '#A7BDD9'],
  ]);
  drawFluffyBar(g, 169, 653, 62, 46, 16, cuffGrad, {
    rotate: cuffRot,
    shadowBlur: 20,
    shadowY: 9,
  });
  g.save();
  g.translate(169, 653);
  g.rotate(cuffRot);
  softStroke(
    g,
    [[[-44, -12], [-16, -17], [16, -15], [44, -10]]],
    'rgba(255,255,255,0.78)',
    7,
    4,
  );
  softStroke(
    g,
    [[[-40, 9], [-5, 15], [25, 13], [45, 7]]],
    'rgba(146,172,208,0.45)',
    5,
    3,
  );
  // tiny snow sparkles
  g.fillStyle = 'rgba(255,255,255,0.7)';
  for (const [sx, sy, r] of [
    [-28, -2, 2],
    [-2, 6, 1.5],
    [24, -5, 2.1],
  ]) {
    g.beginPath();
    g.arc(sx, sy, r, 0, Math.PI * 2);
    g.fill();
  }
  g.restore();
}
