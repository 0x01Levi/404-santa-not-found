import { TAU, mulberry32 } from '../core/utils.js';
import { makeCanvas } from '../core/sprites.js';
import {
  lg,
  rg,
  softStroke,
  drawCloud,
  drawFluffyStroke,
  drawGoldSnowflake,
} from './paintKit.js';

/* ------------------------------------------------------------------ */
/*  Face base: hair, skin, blush, brows, sideburn curls                */
/* ------------------------------------------------------------------ */

export function paintHeadBase(g) {
  // Hair mass behind the face
  const hairFill = lg(g, 0, 300, 0, 520, [
    [0, '#FFFFFF'],
    [0.4, '#F6F9FF'],
    [0.72, '#DCE7F6'],
    [1, '#B7C9E3'],
  ]);
  drawCloud(g, 318, 404, 44, 92, 12, 311, hairFill, { shadowBlur: 18, shadowY: 8 });
  drawCloud(g, 682, 404, 44, 92, 12, 312, hairFill, { shadowBlur: 18, shadowY: 8 });

  // Face
  const face = new Path2D(
    'M 350 298 C 338 356 330 410 340 462 C 350 510 386 552 432 574 ' +
      'C 466 590 534 590 568 574 C 614 552 650 510 660 462 ' +
      'C 670 410 662 356 650 298 Z',
  );
  g.save();
  g.shadowColor = 'rgba(8,12,30,0.32)';
  g.shadowBlur = 18;
  g.shadowOffsetY = 6;
  g.fillStyle = rg(g, 430, 410, 22, 250, [
    [0, '#FBD3B7'],
    [0.42, '#F2BB99'],
    [0.76, '#DE9C7C'],
    [1, '#C47F69'],
  ]);
  g.fill(face);
  g.restore();

  g.save();
  g.clip(face);

  // shadow cast by the hat brim
  g.fillStyle = lg(g, 0, 282, 0, 374, [
    [0, 'rgba(84,42,48,0.42)'],
    [0.55, 'rgba(104,54,52,0.18)'],
    [1, 'rgba(104,54,52,0)'],
  ]);
  g.fillRect(320, 280, 360, 100);

  // rosy cheeks (the right one a touch stronger)
  g.fillStyle = rg(g, 388, 486, 2, 60, [
    [0, 'rgba(224,84,84,0.46)'],
    [0.55, 'rgba(224,84,84,0.2)'],
    [1, 'rgba(224,84,84,0)'],
  ]);
  g.fillRect(320, 420, 140, 140);
  g.fillStyle = rg(g, 613, 486, 2, 62, [
    [0, 'rgba(226,86,84,0.5)'],
    [0.55, 'rgba(226,86,84,0.22)'],
    [1, 'rgba(226,86,84,0)'],
  ]);
  g.fillRect(544, 418, 140, 144);

  // warm highlight on the left cheek / brow bone
  g.fillStyle = rg(g, 428, 438, 4, 86, [
    [0, 'rgba(255,226,200,0.36)'],
    [1, 'rgba(255,226,200,0)'],
  ]);
  g.fillRect(330, 350, 200, 190);

  // soft jaw contour
  softStroke(
    g,
    [[[350, 490], [382, 542], [438, 576], [500, 582]]],
    'rgba(150,80,66,0.24)',
    22,
    14,
  );
  softStroke(
    g,
    [[[650, 490], [618, 542], [562, 576], [500, 582]]],
    'rgba(150,80,66,0.2)',
    22,
    14,
  );

  // gentle eye-socket shading
  g.fillStyle = rg(g, 430, 384, 2, 48, [
    [0, 'rgba(130,70,62,0.24)'],
    [1, 'rgba(130,70,62,0)'],
  ]);
  g.fillRect(386, 358, 90, 62);
  g.fillStyle = rg(g, 570, 384, 2, 48, [
    [0, 'rgba(130,70,62,0.24)'],
    [1, 'rgba(130,70,62,0)'],
  ]);
  g.fillRect(524, 358, 90, 62);

  // smile lines
  softStroke(
    g,
    [[[454, 490], [442, 500], [438, 518], [444, 536]]],
    'rgba(158,84,68,0.42)',
    5,
    4,
  );
  softStroke(
    g,
    [[[546, 490], [558, 500], [562, 518], [556, 536]]],
    'rgba(158,84,68,0.38)',
    5,
    4,
  );

  // crow's feet
  const crow = 'rgba(152,86,70,0.34)';
  softStroke(g, [[[392, 388], [386, 385], [380, 383], [375, 382]]], crow, 2.4, 1);
  softStroke(g, [[[392, 397], [386, 397], [379, 398], [372, 400]]], crow, 2.4, 1);
  softStroke(g, [[[608, 388], [614, 385], [620, 383], [625, 382]]], crow, 2.4, 1);
  softStroke(g, [[[608, 397], [614, 397], [621, 398], [628, 400]]], crow, 2.4, 1);
  g.restore();

  // Bushy white eyebrows
  const browFill = lg(g, 0, 326, 0, 376, [
    [0, '#FFFFFF'],
    [0.5, '#F2F7FE'],
    [1, '#C4D4EA'],
  ]);
  g.save();
  g.shadowColor = 'rgba(8,12,28,0.28)';
  g.shadowBlur = 9;
  g.shadowOffsetY = 4;

  // left brow
  g.fillStyle = browFill;
  g.strokeStyle = browFill;
  g.lineCap = 'round';
  g.lineWidth = 22;
  g.beginPath();
  g.moveTo(390, 362);
  g.quadraticCurveTo(420, 335, 472, 351);
  g.stroke();
  for (const [cx, cy, r] of [
    [388, 362, 11],
    [401, 352, 13],
    [418, 343, 14],
    [437, 340, 14],
    [455, 343, 13],
    [469, 350, 11],
    [477, 356, 8],
  ]) {
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
  }

  // right brow – raised a touch for a friendly expression
  g.strokeStyle = browFill;
  g.beginPath();
  g.moveTo(610, 360);
  g.quadraticCurveTo(580, 332, 528, 349);
  g.stroke();
  for (const [cx, cy, r] of [
    [612, 360, 11],
    [599, 350, 13],
    [582, 341, 14],
    [563, 338, 14],
    [545, 341, 13],
    [531, 348, 11],
    [523, 354, 8],
  ]) {
    g.beginPath();
    g.arc(cx, cy, r, 0, TAU);
    g.fill();
  }
  g.restore();

  // fine brow hairs
  g.save();
  g.lineCap = 'round';
  g.strokeStyle = 'rgba(146,170,208,0.42)';
  g.lineWidth = 2.6;
  for (const d of [
    'M 400 356 Q 420 342 440 344',
    'M 418 352 Q 438 346 456 352',
    'M 438 350 Q 454 348 466 355',
    'M 600 354 Q 580 340 560 342',
    'M 582 350 Q 562 344 544 350',
    'M 562 348 Q 546 346 534 353',
  ]) {
    g.stroke(new Path2D(d));
  }
  g.restore();

  // Sideburn curls framing the cheeks
  const curlFill = lg(g, 0, 424, 0, 548, [
    [0, '#FFFFFF'],
    [0.38, '#F4F8FF'],
    [0.72, '#DAE6F5'],
    [1, '#B6C9E3'],
  ]);
  drawCloud(g, 326, 484, 28, 56, 10, 141, curlFill, { shadowBlur: 14, shadowY: 6 });
  drawCloud(g, 674, 483, 28, 56, 10, 142, curlFill, { shadowBlur: 14, shadowY: 6 });

  // curl accents
  softStroke(g, [[[300, 452], [286, 466], [288, 488], [304, 496]]], 'rgba(255,255,255,0.75)', 9, 3);
  softStroke(g, [[[304, 472], [294, 486], [298, 504], [312, 508]]], 'rgba(140,166,206,0.42)', 4, 2);
  softStroke(g, [[[700, 450], [714, 464], [712, 486], [696, 494]]], 'rgba(255,255,255,0.7)', 9, 3);
  softStroke(g, [[[696, 470], [706, 484], [702, 502], [688, 506]]], 'rgba(140,166,206,0.42)', 4, 2);

  // tiny warm ear hint peeking under the sideburn
  g.save();
  g.fillStyle = 'rgba(224,146,118,0.65)';
  g.beginPath();
  g.ellipse(342, 442, 11, 19, 0.2, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(658, 442, 11, 19, -0.2, 0, TAU);
  g.fill();
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Eyes                                                               */
/* ------------------------------------------------------------------ */

export function makeIrisSprite() {
  const size = 64;
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');
  const rand = mulberry32(4041);
  g.translate(size / 2, size / 2);

  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 29);
  grad.addColorStop(0, '#0D0706');
  grad.addColorStop(0.32, '#150C09');
  grad.addColorStop(0.38, '#4A2B19');
  grad.addColorStop(0.58, '#875631');
  grad.addColorStop(0.78, '#5C3A22');
  grad.addColorStop(0.92, '#2A1810');
  grad.addColorStop(1, '#150C09');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(0, 0, 29, 0, TAU);
  g.fill();

  // iris fibres
  g.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU + rand() * 0.12;
    const r0 = 11 + rand() * 2;
    const r1 = 19 + rand() * 7;
    g.strokeStyle = i % 2 ? 'rgba(210,158,96,0.3)' : 'rgba(46,26,16,0.32)';
    g.lineWidth = 0.9 + rand() * 0.8;
    g.beginPath();
    g.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    g.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    g.stroke();
  }

  // lower amber crescent
  g.strokeStyle = 'rgba(224,166,100,0.36)';
  g.lineWidth = 2.4;
  g.beginPath();
  g.arc(0, 0, 20, 0.25, Math.PI - 0.25);
  g.stroke();

  // pupil
  g.fillStyle = '#090505';
  g.beginPath();
  g.arc(0, 0, 9.5, 0, TAU);
  g.fill();

  return c;
}

const EYE_LEFT = new Path2D('M 451 401 C 438 383 416 380 403 395 C 412 412 436 415 451 401 Z');
const EYE_RIGHT = new Path2D('M 549 401 C 562 383 584 380 597 395 C 588 412 564 415 549 401 Z');

export function drawEyes(g, blink, gazeX, gazeY, iris) {
  if (blink > 0.72) {
    g.save();
    g.lineCap = 'round';
    g.lineJoin = 'round';
    // closed, smiling eyelids
    for (const dir of [1, -1]) {
      const cx = 500 + dir * 72;
      g.strokeStyle = '#35201C';
      g.lineWidth = 4.6;
      g.beginPath();
      g.moveTo(cx - dir * 25, 397);
      g.bezierCurveTo(cx - dir * 14, 409, cx + dir * 10, 410, cx + dir * 24, 397);
      g.stroke();
      g.strokeStyle = 'rgba(146,82,66,0.42)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(cx - dir * 16, 411);
      g.quadraticCurveTo(cx, 417, cx + dir * 15, 409);
      g.stroke();
      // lashes at the outer corner
      g.strokeStyle = '#35201C';
      g.lineWidth = 2.8;
      g.beginPath();
      g.moveTo(cx - dir * 24, 398);
      g.lineTo(cx - dir * 31, 393);
      g.moveTo(cx - dir * 20, 403);
      g.lineTo(cx - dir * 28, 402);
      g.stroke();
    }
    g.restore();
    return;
  }

  const sy = Math.max(0.06, 1 - blink * 0.96);
  const eyes = [
    { path: EYE_LEFT, cx: 428, ox: 430, upper: 'M 451 401 C 438 383 416 380 403 395', lower: 'M 403 395 C 412 412 436 415 451 401', flickX: -1 },
    { path: EYE_RIGHT, cx: 572, ox: 570, upper: 'M 549 401 C 562 383 584 380 597 395', lower: 'M 597 395 C 588 412 564 415 549 401', flickX: 1 },
  ];

  for (const e of eyes) {
    g.save();
    g.translate(e.cx, 398);
    g.scale(1, sy);
    g.translate(-e.cx, -398);

    g.save();
    g.clip(e.path);
    g.fillStyle = '#FFFDFB';
    g.fillRect(392, 374, 216, 48);
    // lid shadow at the top of the sclera
    g.fillStyle = 'rgba(108,72,72,0.2)';
    g.fillRect(392, 378, 216, 9);
    // warm tone at the corners
    g.fillStyle = 'rgba(214,150,134,0.22)';
    g.fillRect(392, 404, 216, 12);

    const ix = e.ox + gazeX;
    const iy = 397 + gazeY;
    g.drawImage(iris, ix - 17, iy - 17, 34, 34);
    // catchlights
    g.fillStyle = 'rgba(255,255,255,0.96)';
    g.beginPath();
    g.arc(ix - 5.5, iy - 6, 4.2, 0, TAU);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.6)';
    g.beginPath();
    g.arc(ix + 5, iy + 5.5, 1.9, 0, TAU);
    g.fill();
    g.restore();

    // upper lash line
    g.lineCap = 'round';
    g.lineJoin = 'round';
    g.strokeStyle = '#35201C';
    g.lineWidth = 4.6;
    g.stroke(new Path2D(e.upper));
    // little outer wing
    g.beginPath();
    g.moveTo(e.flickX < 0 ? 405 : 595, 395);
    g.lineTo(e.flickX < 0 ? 398 : 602, 391);
    g.stroke();
    // lower lid
    g.strokeStyle = 'rgba(112,64,52,0.55)';
    g.lineWidth = 2.2;
    g.stroke(new Path2D(e.lower));
    // eyelid crease
    g.strokeStyle = 'rgba(158,92,74,0.34)';
    g.lineWidth = 2.4;
    g.beginPath();
    if (e.flickX < 0) {
      g.moveTo(408, 382);
      g.quadraticCurveTo(430, 368, 456, 389);
    } else {
      g.moveTo(592, 382);
      g.quadraticCurveTo(570, 368, 544, 389);
    }
    g.stroke();
    g.restore();
  }
}

/* ------------------------------------------------------------------ */
/*  Beard (includes the smiling mouth, drawn above the beard)          */
/* ------------------------------------------------------------------ */

export function paintBeard(g) {
  const base = new Path2D(
    'M 348 414 C 318 460 294 512 280 570 C 250 632 240 700 276 756 ' +
      'C 268 808 306 856 358 860 C 386 900 444 928 500 912 ' +
      'C 558 928 616 902 642 862 C 694 858 732 812 724 758 ' +
      'C 758 710 754 636 722 576 C 706 510 680 452 652 414 ' +
      'C 640 454 628 484 600 506 C 570 528 540 546 500 562 ' +
      'C 464 548 430 530 400 508 C 370 486 356 454 348 414 Z',
  );

  g.save();
  g.shadowColor = 'rgba(4,9,24,0.5)';
  g.shadowBlur = 28;
  g.shadowOffsetY = 12;
  g.fillStyle = lg(g, 300, 440, 680, 920, [
    [0, '#FFFFFF'],
    [0.24, '#F8FAFF'],
    [0.5, '#EBF2FB'],
    [0.74, '#D5E1F3'],
    [1, '#B2C6E2'],
  ]);
  g.fill(base);
  g.restore();

  // broad inner shading so the mass has volume
  g.save();
  g.clip(base);
  g.fillStyle = rg(g, 420, 560, 20, 250, [
    [0, 'rgba(255,255,255,0.5)'],
    [0.45, 'rgba(255,255,255,0.08)'],
    [1, 'rgba(120,150,195,0.16)'],
  ]);
  g.fillRect(240, 420, 520, 520);
  g.fillStyle = lg(g, 0, 720, 0, 920, [
    [0, 'rgba(128,154,196,0)'],
    [1, 'rgba(104,132,180,0.28)'],
  ]);
  g.fillRect(240, 420, 520, 520);
  g.restore();

  // Large overlapping locks of beard hair
  const locks = [
    {
      d: 'M 350 430 C 288 500 254 612 282 716 C 294 762 318 808 344 842 C 334 790 346 720 364 650 C 384 572 378 492 368 446 Z',
      stops: [
        [0, '#FFFFFF'],
        [0.42, '#F3F8FE'],
        [0.75, '#D9E5F5'],
        [1, '#B9CCE6'],
      ],
    },
    {
      d: 'M 386 496 C 340 580 322 692 348 788 C 360 834 386 872 410 890 C 392 832 392 758 410 682 C 424 624 428 564 420 512 Z',
      stops: [
        [0, '#FFFFFF'],
        [0.46, '#F6FAFF'],
        [0.8, '#DFE9F7'],
        [1, '#BFD1E8'],
      ],
    },
    {
      d: 'M 442 520 C 414 612 406 724 430 816 C 442 862 462 899 484 914 C 474 864 466 794 478 714 C 486 654 490 590 486 532 Z',
      stops: [
        [0, '#FFFFFF'],
        [0.45, '#F8FBFF'],
        [0.78, '#E4EDF9'],
        [1, '#C5D6EB'],
      ],
    },
  ];

  for (const lock of locks) {
    const path = new Path2D(lock.d);
    const grad = lg(g, 320, 440, 470, 910, lock.stops);

    // left lock
    paintLock(g, path, grad, 'rgba(126,152,194,0.26)');
    // mirrored right lock, a shade cooler
    g.save();
    g.translate(1000, 0);
    g.scale(-1, 1);
    const gradR = lg(g, 320, 440, 470, 910, [
      [0, '#FCFDFF'],
      [0.3, '#EDF3FC'],
      [0.64, '#D3E0F2'],
      [0.86, '#BED0E8'],
      [1, '#A7BEDA'],
    ]);
    paintLock(g, path, gradR, 'rgba(114,140,184,0.3)');
    g.restore();
  }

  // central lock
  g.save();
  const center = new Path2D(
    'M 486 552 C 466 650 472 794 500 926 C 536 790 536 648 518 552 Z',
  );
  paintLock(
    g,
    center,
    lg(g, 470, 560, 530, 920, [
      [0, '#FFFFFF'],
      [0.5, '#F7FAFF'],
      [0.82, '#E1EBF8'],
      [1, '#C3D5EC'],
    ]),
    'rgba(122,148,190,0.26)',
  );
  g.restore();

  // flowing hair grooves (left side, then mirrored)
  const grooves = [
    [[[340, 470], [316, 530], [304, 606], [312, 690]], 'rgba(134,160,202,0.36)', 4, 2],
    [[[358, 466], [342, 540], [332, 612], [336, 676]], 'rgba(255,255,255,0.72)', 5, 3],
    [[[398, 520], [370, 600], [358, 690], [372, 766]], 'rgba(134,160,202,0.38)', 4, 2],
    [[[414, 526], [394, 596], [386, 672], [394, 736]], 'rgba(255,255,255,0.6)', 4, 2],
    [[[452, 560], [432, 640], [430, 724], [448, 806]], 'rgba(134,160,202,0.36)', 3.6, 2],
    [[[470, 566], [456, 638], [454, 710], [466, 776]], 'rgba(255,255,255,0.58)', 4, 2],
    [[[328, 790], [310, 782], [300, 766], [298, 746]], 'rgba(255,255,255,0.66)', 5, 2],
    [[[386, 856], [362, 850], [344, 830], [338, 808]], 'rgba(134,160,202,0.4)', 4, 2],
    [[[452, 886], [434, 880], [418, 864], [410, 846]], 'rgba(134,160,202,0.36)', 3.6, 2],
  ];
  for (const [seg, color, w, blur] of grooves) {
    softStroke(g, [seg], color, w, blur);
    g.save();
    g.translate(1000, 0);
    g.scale(-1, 1);
    softStroke(g, [seg], color, w, blur);
    g.restore();
  }

  // centre grooves
  softStroke(g, [[[500, 596], [490, 684], [490, 790], [500, 884]]], 'rgba(134,160,202,0.28)', 4.5, 2);
  softStroke(g, [[[511, 600], [522, 690], [520, 786], [507, 874]]], 'rgba(255,255,255,0.65)', 4.5, 2);

  // shadow tucked beneath the moustache
  g.save();
  g.shadowColor = 'rgba(66,96,140,0.4)';
  g.shadowBlur = 26;
  g.fillStyle = 'rgba(104,132,176,0.26)';
  g.beginPath();
  g.ellipse(500, 550, 154, 46, 0, 0, TAU);
  g.fill();
  g.restore();

  // ---- smiling mouth ----
  const mouth = new Path2D(
    'M 450 533 C 474 548 526 548 550 533 C 546 560 528 577 500 580 C 472 577 454 560 450 533 Z',
  );
  g.save();
  g.shadowColor = 'rgba(20,20,45,0.3)';
  g.shadowBlur = 8;
  g.shadowOffsetY = 3;
  g.fillStyle = lg(g, 0, 534, 0, 582, [
    [0, '#2C0A13'],
    [0.55, '#561221'],
    [1, '#741D2B'],
  ]);
  g.fill(mouth);
  g.restore();

  g.save();
  g.clip(mouth);
  // tongue
  g.fillStyle = lg(g, 0, 560, 0, 584, [
    [0, '#B64253'],
    [0.65, '#D4606D'],
    [1, '#E17A82'],
  ]);
  g.beginPath();
  g.ellipse(500, 575, 27, 12.5, 0, 0, TAU);
  g.fill();
  // tongue highlight
  g.fillStyle = 'rgba(255,180,176,0.35)';
  g.beginPath();
  g.ellipse(494, 571, 12, 3.4, -0.1, 0, TAU);
  g.fill();
  // shadow below upper lip
  g.fillStyle = 'rgba(30,4,12,0.4)';
  g.fillRect(440, 532, 120, 9);
  g.restore();

  g.save();
  g.strokeStyle = 'rgba(84,20,30,0.5)';
  g.lineWidth = 2.4;
  g.stroke(mouth);
  // lower lip catchlight
  softStroke(
    g,
    [[[478, 581], [494, 586], [512, 584], [524, 579]]],
    'rgba(255,176,152,0.42)',
    4.5,
    2,
  );
  g.restore();
}

function paintLock(g, path, grad, stroke) {
  g.save();
  g.shadowColor = 'rgba(68,98,144,0.3)';
  g.shadowBlur = 16;
  g.shadowOffsetY = 6;
  g.fillStyle = grad;
  g.fill(path);
  g.restore();
  g.save();
  g.strokeStyle = stroke;
  g.lineWidth = 2.6;
  g.lineJoin = 'round';
  g.stroke(path);
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Moustache                                                          */
/* ------------------------------------------------------------------ */

export function paintMustache(g) {
  const lobe = new Path2D(
    'M 504 486 C 474 478 444 484 414 496 C 384 508 356 524 326 512 ' +
      'C 316 506 308 494 306 482 C 314 510 338 534 372 546 ' +
      'C 404 558 446 552 480 530 C 498 518 506 500 504 486 Z',
  );

  for (const mirrored of [false, true]) {
    g.save();
    if (mirrored) {
      g.translate(1000, 0);
      g.scale(-1, 1);
    }
    g.save();
    g.shadowColor = 'rgba(54,82,128,0.42)';
    g.shadowBlur = 16;
    g.shadowOffsetY = 7;
    g.fillStyle = lg(g, 320, 474, 440, 562, [
      [0, '#FFFFFF'],
      [0.3, '#FAFCFF'],
      [0.58, '#E7EFFA'],
      [0.82, '#CFDDF1'],
      [1, '#B4C8E3'],
    ]);
    g.fill(lobe);
    g.restore();

    // inner shading
    g.save();
    g.clip(lobe);
    g.fillStyle = lg(g, 0, 528, 0, 562, [
      [0, 'rgba(124,150,194,0)'],
      [1, 'rgba(108,136,182,0.34)'],
    ]);
    g.fillRect(300, 500, 220, 70);
    g.restore();

    // flow lines
    softStroke(g, [[[476, 506], [444, 512], [408, 524], [376, 536]]], 'rgba(130,156,198,0.38)', 4, 2);
    softStroke(g, [[[478, 522], [448, 538], [414, 548], [380, 550]]], 'rgba(255,255,255,0.72)', 4.6, 2);
    softStroke(g, [[[460, 496], [426, 498], [394, 510], [358, 520]]], 'rgba(255,255,255,0.82)', 5, 2);
    softStroke(g, [[[340, 528], [322, 522], [308, 508], [306, 490]]], 'rgba(130,156,198,0.4)', 4, 2);
    softStroke(g, [[[342, 522], [326, 516], [314, 504], [310, 490]]], 'rgba(255,255,255,0.78)', 4, 2);
    softStroke(g, [[[438, 536], [408, 542], [382, 542], [360, 534]]], 'rgba(130,156,198,0.3)', 3, 1.5);
    g.restore();
  }

  // shadow of the nose falling onto the moustache
  g.save();
  g.fillStyle = rg(g, 500, 486, 6, 76, [
    [0, 'rgba(106,132,178,0.5)'],
    [0.5, 'rgba(106,132,178,0.22)'],
    [1, 'rgba(106,132,178,0)'],
  ]);
  g.beginPath();
  g.ellipse(500, 494, 64, 36, 0, 0, TAU);
  g.fill();
  g.restore();

  // little highlight along the centre parting
  softStroke(g, [[[500, 486], [502, 496], [504, 506], [502, 516]]], 'rgba(255,255,255,0.72)', 5, 3);
}

/* ------------------------------------------------------------------ */
/*  Nose                                                               */
/* ------------------------------------------------------------------ */

export function paintNose(g) {
  const nose = new Path2D(
    'M 500 418 C 540 416 560 442 552 474 C 544 504 518 518 496 516 ' +
      'C 468 514 446 494 444 464 C 442 436 464 420 496 418 Z',
  );
  g.save();
  g.shadowColor = 'rgba(66,84,126,0.4)';
  g.shadowBlur = 16;
  g.shadowOffsetY = 7;
  g.fillStyle = rg(g, 480, 450, 8, 74, [
    [0, '#FFE2CB'],
    [0.34, '#F9BA9D'],
    [0.66, '#ED987F'],
    [0.88, '#D87B69'],
    [1, '#BF645B'],
  ]);
  g.fill(nose);
  g.restore();

  g.save();
  g.clip(nose);
  // rosy cool-weather flush on the tip
  g.fillStyle = rg(g, 512, 480, 2, 56, [
    [0, 'rgba(224,88,88,0.36)'],
    [0.6, 'rgba(224,88,88,0.16)'],
    [1, 'rgba(224,88,88,0)'],
  ]);
  g.fillRect(440, 420, 130, 110);
  // shade on the right flank
  g.fillStyle = lg(g, 500, 440, 556, 500, [
    [0, 'rgba(128,54,54,0)'],
    [1, 'rgba(128,54,54,0.26)'],
  ]);
  g.fillRect(440, 410, 130, 120);
  g.restore();

  // main soft highlight
  g.save();
  g.fillStyle = rg(g, 483, 446, 0, 22, [
    [0, 'rgba(255,255,248,0.68)'],
    [0.5, 'rgba(255,255,248,0.22)'],
    [1, 'rgba(255,255,248,0)'],
  ]);
  g.beginPath();
  g.ellipse(483, 446, 18, 12, -0.45, 0, TAU);
  g.fill();
  g.fillStyle = 'rgba(255,255,248,0.35)';
  g.beginPath();
  g.ellipse(517, 466, 4.4, 2.4, 0.35, 0, TAU);
  g.fill();
  g.restore();

  // tiny nostril shadows, mostly tucked behind the moustache
  g.save();
  g.fillStyle = 'rgba(122,48,48,0.38)';
  g.beginPath();
  g.ellipse(472, 503, 9, 4.2, 0.25, 0, TAU);
  g.fill();
  g.beginPath();
  g.ellipse(528, 503, 9, 4.2, -0.25, 0, TAU);
  g.fill();
  g.restore();
}

/* ------------------------------------------------------------------ */
/*  Hat: floppy crown, embroidered star, fluffy brim and pom-pom       */
/* ------------------------------------------------------------------ */

export function paintHat(g) {
  const crown = new Path2D(
    'M 334 304 C 342 226 384 148 456 104 C 518 66 592 56 656 86 ' +
      'C 726 118 766 194 802 272 C 822 316 838 358 820 394 ' +
      'C 796 412 748 388 730 348 C 704 300 678 282 642 288 ' +
      'C 608 294 574 302 524 302 L 396 314 Z',
  );

  // crown
  g.save();
  g.shadowColor = 'rgba(4,8,24,0.5)';
  g.shadowBlur = 26;
  g.shadowOffsetY = 10;
  g.fillStyle = lg(g, 392, 110, 760, 380, [
    [0, '#F04C5A'],
    [0.2, '#DB3546'],
    [0.44, '#C62838'],
    [0.68, '#AA1A2D'],
    [0.88, '#841224'],
    [1, '#690D1D'],
  ]);
  g.fill(crown);
  g.restore();

  g.save();
  g.clip(crown);

  // deep shade under the bend of the tail
  g.fillStyle = rg(g, 640, 300, 30, 240, [
    [0, 'rgba(56,6,20,0.46)'],
    [0.55, 'rgba(70,8,24,0.2)'],
    [1, 'rgba(70,8,24,0)'],
  ]);
  g.fillRect(480, 60, 420, 380);

  // broad highlight on the crown
  softStroke(
    g,
    [[[372, 268], [392, 194], [438, 138], [502, 104]]],
    'rgba(255,170,156,0.4)',
    36,
    18,
  );
  softStroke(
    g,
    [[[618, 96], [704, 132], [762, 222], [796, 298]]],
    'rgba(255,138,130,0.34)',
    18,
    11,
  );

  // folds running down the tail
  softStroke(
    g,
    [[[606, 100], [668, 138], [714, 208], [744, 292]]],
    'rgba(82,10,28,0.4)',
    18,
    12,
  );
  softStroke(
    g,
    [[[602, 110], [656, 148], [698, 212], [724, 288]]],
    'rgba(255,140,132,0.24)',
    8,
    6,
  );
  softStroke(
    g,
    [[[704, 170], [750, 222], [792, 294], [814, 356]]],
    'rgba(255,124,120,0.26)',
    11,
    8,
  );
  softStroke(
    g,
    [[[646, 288], [682, 286], [708, 312], [726, 344]]],
    'rgba(62,6,22,0.4)',
    22,
    14,
  );
  softStroke(
    g,
    [[[760, 306], [786, 334], [802, 364], [808, 386]]],
    'rgba(80,10,28,0.34)',
    18,
    12,
  );

  // shadow at the base (brim adds its own shadow on top)
  g.fillStyle = lg(g, 0, 250, 0, 330, [
    [0, 'rgba(50,6,20,0)'],
    [1, 'rgba(50,6,20,0.42)'],
  ]);
  g.fillRect(300, 240, 460, 100);

  // embroidered gold snowflake and tiny stitches
  drawGoldSnowflake(g, 552, 168, 24, 'rgba(255,214,140,0.78)', 2.4, 0.26);
  drawGoldSnowflake(g, 478, 206, 9, 'rgba(255,214,140,0.52)', 1.6, 0.1);
  drawGoldSnowflake(g, 594, 122, 7, 'rgba(255,214,140,0.48)', 1.4, 0.8);

  // rim light along the upper-left edge
  softStroke(
    g,
    [[[346, 276], [356, 212], [394, 148], [456, 110]]],
    'rgba(255,196,176,0.4)',
    5,
    3,
  );
  g.restore();

  // ---- fluffy white brim ----
  const brim = [
    [[318, 328], [378, 286], [438, 270], [500, 268]],
    [[500, 268], [562, 266], [630, 280], [690, 330]],
  ];
  const brimFill = lg(g, 0, 224, 0, 372, [
    [0, '#FFFFFF'],
    [0.26, '#F9FBFF'],
    [0.55, '#E8F0FA'],
    [0.8, '#CEDCEE'],
    [1, '#B0C4DF'],
  ]);
  drawFluffyStroke(g, brim, 68, 19, 13, brimFill, {
    shadow: 'rgba(10,8,30,0.5)',
    shadowBlur: 22,
    shadowY: 11,
  });

  // brim highlights & cool grooves
  softStroke(
    g,
    [[[352, 304], [398, 276], [450, 262], [504, 258]]],
    'rgba(255,255,255,0.82)',
    12,
    5,
  );
  softStroke(
    g,
    [[[510, 260], [558, 258], [606, 270], [650, 296]]],
    'rgba(255,255,255,0.55)',
    9,
    4,
  );
  softStroke(
    g,
    [[[360, 332], [410, 302], [460, 288], [510, 286]]],
    'rgba(142,168,206,0.42)',
    6,
    4,
  );
  softStroke(
    g,
    [[[520, 288], [570, 288], [620, 302], [660, 328]]],
    'rgba(142,168,206,0.38)',
    5,
    3,
  );
  softStroke(
    g,
    [[[338, 350], [372, 330], [402, 316], [428, 310]]],
    'rgba(150,174,210,0.34)',
    5,
    3,
  );
  softStroke(
    g,
    [[[616, 342], [638, 350], [662, 356], [682, 354]]],
    'rgba(150,174,210,0.3)',
    5,
    3,
  );

  // a few snow crystals caught in the fur
  const rand = mulberry32(909);
  g.save();
  for (let i = 0; i < 16; i++) {
    const x = 320 + rand() * 390;
    const t = (x - 320) / 390;
    const y = 252 + Math.abs(t - 0.48) * 130 + rand() * 46;
    g.fillStyle = `rgba(255,255,255,${0.35 + rand() * 0.45})`;
    g.beginPath();
    g.arc(x, y, 1 + rand() * 2.1, 0, TAU);
    g.fill();
  }
  g.restore();

  // ---- pom-pom at the tip of the tail ----
  const pomFill = rg(g, 812, 392, 6, 72, [
    [0, '#FFFFFF'],
    [0.36, '#F8FAFF'],
    [0.68, '#DDE8F6'],
    [0.9, '#BFD0E8'],
    [1, '#A3BBD9'],
  ]);
  drawCloud(g, 832, 414, 42, 42, 14, 77, pomFill, {
    bump: 1.18,
    shadowColor: 'rgba(4,6,22,0.5)',
    shadowBlur: 20,
    shadowY: 10,
  });
  // pom-pom fluff details
  softStroke(g, [[[808, 396], [818, 384], [834, 383], [846, 392]]], 'rgba(255,255,255,0.85)', 7, 4);
  softStroke(g, [[[804, 430], [812, 444], [828, 450], [842, 444]]], 'rgba(140,166,204,0.42)', 5, 3);
  softStroke(g, [[[836, 428], [848, 424], [856, 414], [858, 402]]], 'rgba(140,166,204,0.36)', 4, 2);
}
