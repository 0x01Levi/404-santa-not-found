import {
  CODA_CHORDS,
  CODA_MELODY,
  LOOP_ARPEGGIOS,
  LOOP_CELESTA,
  LOOP_CHORDS,
  RESOLVE_MELODY,
  RESOLVE_MELODY_REDUCED,
  REVEAL_MELODY,
} from './motifs.js';

/**
 * "THE CHRISTMAS RECOVERY" — original procedural score.
 *
 * buildArrangement(beat, { reduceMotion }) turns the animation schedule into a
 * flat, time-sorted list of instrument cues. Every section is anchored to the
 * timeline beats (so normal and reduced-motion runs stay in sync with the
 * picture) and the piece continues past `scene_settled` into a ten-bar coda
 * and a seamless idle loop.
 *
 *   A  SYSTEM FAILURE      0 → tGather          drone, distant bells, ticks
 *   B  THE GATHERING       tGather → tImpact     minor motif, pizzicato, build
 *   C  ANIME IMPACT        tImpact → tReveal     handled by the impact sequence
 *   D  SANTA FOUND         tReveal → tResolve    major motif, brass, bells
 *   E  CHRISTMAS RESTORED  tResolve → tSettled   soft piano, resolution
 *   F  CODA (idle theme)   tSettled → +30 s      ten-bar gentle statement
 *   G  IDLE LOOP           +30 s → …             12.8 s seamless loop
 */

export const CODA_BPM = 80;
export const CODA_BEAT = 60 / CODA_BPM; // 0.75 s
export const CODA_BEATS = 40; // ten 4/4 bars
export const CODA_LEN = CODA_BEAT * CODA_BEATS; // 30 s

export const LOOP_BEAT = 0.8; // 75 BPM
export const LOOP_BEATS = 16;
export const LOOP_LEN = LOOP_BEAT * LOOP_BEATS; // 12.8 s

export function buildArrangement(beat, { reduceMotion = false } = {}) {
  const cues = [];
  const add = (t, inst, params = {}, bus = 'music') => {
    cues.push({ t, inst, bus, ...params });
  };

  const tG = beat.tGather;
  const tI = beat.tImpact;
  const tR = beat.tReveal;
  const tRes = beat.tResolve;
  const tS = beat.tSettled;
  const gatherDur = tI - tG;
  const arrivalDur = tRes - tR;
  const resolveDur = tS - tRes;
  // The gathering rings a little into the "silence" beat and is cut at blackout.
  const cutLead = Math.max(0.025, (beat.tBlackout - beat.tImpact) * 0.9);

  /* ==================================================================== */
  /*  A — SYSTEM FAILURE (0 → tGather)                                     */
  /* ==================================================================== */

  // Deep drone: D1 + D2 stack, open fifth, soft hum.
  add(0.0, 'strings', {
    midis: [26, 38],
    dur: tG + 0.12,
    vel: 0.42,
    type: 'legato',
    cutoff: 280,
    attack: 0.22,
    release: 0.45,
    vibrato: 0.3,
    spread: 0.1,
    pan: 0.08,
  });
  add(0.04, 'strings', {
    midi: 45,
    dur: tG,
    vel: 0.42,
    type: 'legato',
    cutoff: 640,
    attack: 0.3,
    release: 0.45,
    vibrato: 0.4,
    pan: -0.16,
  });
  // High violins swell in like a cold breath (A4 + E5 = Dm(add9) haze).
  add(0.16, 'strings', {
    midis: [69, 76],
    dur: tG - 0.12,
    vel: 0.26,
    type: 'swell',
    cutoff: 1500,
    attack: 0.32,
    release: 0.38,
    vibrato: 0.6,
    spread: 0.3,
  });
  add(0.0, 'brass', { midi: 26, dur: tG + 0.05, vel: 0.26, type: 'low', cutoff: 420, pan: 0.04, vibrato: 0 });
  add(0.12, 'choir', {
    midis: [50, 57, 65],
    dur: tG - 0.04,
    vel: 0.4,
    vowel: 'o',
    attack: 0.3,
    release: 0.45,
    spread: 0.28,
  });

  // Sparse distant bells (the motif's first two notes, A → D).
  add(0.06, 'bells', { type: 'tubular', midi: 69, vel: 0.42, pan: -0.42, ring: 3.2, brightness: 0.85 });
  add(tG * 0.56, 'bells', { type: 'tubular', midi: 74, vel: 0.4, pan: 0.36, ring: 3.0, brightness: 0.85 });
  add(tG * 0.86, 'bells', { type: 'celesta', midi: 76, vel: 0.3, pan: 0.1, ring: 2.2, brightness: 0.8 });

  // Subtle clock ticks.
  [0.18, 0.52, 0.82].forEach((u, i) => {
    add(tG * u, 'perc', { type: 'tick', vel: 0.3 + i * 0.05, pan: i % 2 ? 0.22 : -0.22, pitch: 1800 + i * 90, seed: 1801 + i });
  });

  // Faint reverse swell bridging into the gathering.
  const swDur = Math.min(0.4, tG * 0.62);
  add(tG - swDur, 'perc', { type: 'swell', dur: swDur, vel: 0.2, f0: 1700, f1: 5200, tail: 0.03 });

  /* ==================================================================== */
  /*  B — THE GATHERING (tGather → tImpact)                                */
  /* ==================================================================== */

  const N = reduceMotion ? 4 : 7; // gathering beats
  const qG = gatherDur / N;
  // Harmonic progression in D minor climbing to the dominant A major.
  // root = low strings, pizz = cello pizzicato register, pad = viola/cello chord.
  const prog = reduceMotion
    ? [
        { root: 38, pizz: 50, pad: [50, 57, 65] }, // Dm
        { root: 34, pizz: 46, pad: [46, 53, 62, 65] }, // Bb
        { root: 36, pizz: 48, pad: [48, 55, 60, 64] }, // C
        { root: 33, pizz: 45, pad: [45, 52, 57, 61, 64] }, // A
      ]
    : [
        { root: 38, pizz: 50, pad: [50, 57, 65] }, // Dm
        { root: 38, pizz: 50, pad: [50, 57, 64, 65] }, // Dm(add9)
        { root: 34, pizz: 46, pad: [46, 53, 62, 65] }, // Bb(addF)
        { root: 34, pizz: 46, pad: [46, 55, 62, 65] }, // Gm7/Bb
        { root: 43, pizz: 43, pad: [43, 50, 55, 58] }, // Gm
        { root: 36, pizz: 48, pad: [48, 55, 60, 64] }, // C
        { root: 33, pizz: 45, pad: [45, 52, 57, 61, 64] }, // A
      ];

  // Violin I motif (minor form: A D E F | E D Bb | C → E tremolo).
  const mel = reduceMotion
    ? [
        [0, 69, 0.5, 0.5],
        [0.5, 74, 0.25, 0.52],
        [0.75, 76, 0.3, 0.54],
        [1.0, 77, 0.68, 0.58],
        [1.7, 76, 0.28, 0.56],
        [2.0, 74, 0.3, 0.58],
        [2.3, 70, 0.58, 0.6],
        [2.9, 72, 0.34, 0.64],
      ]
    : [
        [0, 69, 0.95, 0.5],
        [1.0, 74, 0.45, 0.52],
        [1.5, 76, 0.5, 0.54],
        [2.0, 77, 1.4, 0.58],
        [3.5, 76, 0.45, 0.56],
        [4.0, 74, 0.5, 0.58],
        [4.5, 70, 0.9, 0.6],
        [5.5, 72, 0.45, 0.64],
      ];

  for (const [b, midi, db, vel] of mel) {
    add(tG + b * qG, 'strings', {
      midi,
      dur: db * qG * 0.96,
      vel,
      type: 'legato',
      cutoff: 2050 + (b / N) * 1250,
      attack: 0.06,
      release: 0.13,
      pan: -0.3,
      vibrato: 1,
    });
  }

  // Viola/cello doubling from the middle of the build.
  const dblStart = reduceMotion ? 1.0 : 2.0;
  for (const [b, midi, db, vel] of mel) {
    if (b < dblStart - 1e-6) continue;
    add(tG + b * qG, 'strings', {
      midi: midi - 12,
      dur: db * qG * 0.95,
      vel: vel * 0.74,
      type: 'legato',
      cutoff: 1500,
      attack: 0.07,
      release: 0.12,
      pan: 0.06,
      vibrato: 0.8,
    });
  }

  for (let i = 0; i < N; i++) {
    const bt = tG + i * qG;
    const ch = prog[i];
    const last = i === N - 1;
    const padDur = last ? qG + cutLead : qG * 1.02;

    // viola/cello pad, turning into tremolo on the dominant
    add(bt, 'strings', {
      midis: ch.pad,
      dur: padDur,
      vel: 0.3 + 0.04 * i,
      type: last ? 'tremolo' : 'legato',
      cutoff: 1000 + 190 * i,
      attack: last ? 0.05 : 0.1,
      release: last ? 0.04 : 0.14,
      vibrato: 0.8,
      spread: 0.14,
    });
    // low string root
    add(bt, 'strings', {
      midi: ch.root,
      dur: padDur,
      vel: 0.4 + 0.035 * i,
      type: 'legato',
      cutoff: 560 + 70 * i,
      attack: 0.08,
      release: last ? 0.05 : 0.12,
      vibrato: 0.4,
      pan: 0.16,
    });

    // pizzicato pulse: root · fifth · (octave)
    add(bt, 'strings', { midi: ch.pizz, dur: 0.3, vel: 0.4 + 0.045 * i, type: 'pizz', pan: 0.26 });
    add(bt + qG * 0.5, 'strings', { midi: ch.pizz + 7, dur: 0.24, vel: 0.3 + 0.04 * i, type: 'pizz', pan: 0.08 });
    if (i >= (reduceMotion ? 1 : 2)) {
      add(bt + qG * 0.75, 'strings', { midi: ch.pizz + 12, dur: 0.2, vel: 0.26 + 0.045 * i, type: 'pizz', pan: 0.18 });
    }

    // layered violins: sustained fifth pedal above the pad
    if (i >= (reduceMotion ? 1 : 2)) {
      add(bt, 'strings', {
        midi: last ? 76 : 69,
        dur: last ? qG + cutLead : qG,
        vel: 0.26 + 0.03 * i,
        type: last ? 'tremolo' : 'legato',
        cutoff: 1550,
        attack: 0.16,
        release: last ? 0.04 : 0.12,
        pan: -0.14,
        vibrato: 0.7,
      });
    }
  }

  // The final dominant tremolo (E5 / E4 / A2) rings into the cut.
  add(tG + (N - 1) * qG, 'strings', {
    midi: 76,
    dur: qG + cutLead,
    vel: reduceMotion ? 0.72 : 0.78,
    type: 'tremolo',
    cutoff: 3300,
    attack: 0.04,
    release: 0.04,
    pan: -0.28,
  });
  add(tG + (N - 1) * qG, 'strings', {
    midi: 64,
    dur: qG + cutLead,
    vel: reduceMotion ? 0.58 : 0.62,
    type: 'tremolo',
    cutoff: 2100,
    attack: 0.04,
    release: 0.04,
    pan: 0.05,
  });
  add(tG + (N - 1) * qG, 'strings', {
    midi: 45,
    dur: qG + cutLead,
    vel: 0.6,
    type: 'tremolo',
    cutoff: 900,
    attack: 0.04,
    release: 0.04,
    pan: 0.2,
  });

  // Subtle ticks carry the pulse through the first beats.
  const tickBeats = reduceMotion ? [0, 0.5, 1.0] : [0, 0.5, 1.0, 1.5];
  tickBeats.forEach((b, k) => {
    add(tG + b * qG, 'perc', { type: 'tick', vel: 0.3 + k * 0.02, pan: k % 2 ? 0.22 : -0.22, pitch: 1900 + k * 70, seed: 1820 + k });
  });

  // Soft low drums + offbeat sleigh shimmer.
  for (let i = 1; i < N - 1; i++) {
    add(tG + i * qG, 'perc', { type: 'taiko', vel: 0.28 + 0.055 * i, pitch: 60, dur: 0.34, pan: -0.12 });
  }
  for (let i = 1; i < N; i++) {
    add(tG + (i + 0.5) * qG, 'sleigh', { vel: 0.16 + 0.018 * i, pan: -0.18, dur: 0.16, seed: 3 + i });
  }

  // Timpani roll on the dominant, crescendo into the impact.
  add(tG + (N - 1) * qG, 'perc', { type: 'bassDrum', vel: 0.55, pan: 0 });
  const rollN = reduceMotion ? 4 : 6;
  for (let k = 0; k < rollN; k++) {
    const u = k / (rollN - 1);
    add(tG + ((N - 1) + u * 0.94) * qG, 'perc', { type: 'timpani', midi: 45, vel: 0.42 + 0.4 * u, dur: 0.32, pan: 0.12 });
  }

  // Low brass from the middle of the gathering.
  const brassStart = reduceMotion ? 2 : 4;
  for (let i = brassStart; i < N; i++) {
    const ch = prog[i];
    const last = i === N - 1;
    const dur = last ? qG + cutLead : qG * 1.03;
    add(tG + i * qG, 'brass', {
      midi: ch.root,
      dur,
      vel: last ? 0.66 : 0.36 + 0.04 * (i - brassStart),
      type: 'low',
      cutoff: last ? 1400 : 800,
      pan: 0.24,
      vibrato: 0.4,
    });
    add(tG + i * qG, 'brass', {
      midi: ch.root + 12,
      dur,
      vel: last ? 0.56 : 0.3 + 0.03 * (i - brassStart),
      type: 'horn',
      cutoff: last ? 1500 : 950,
      pan: -0.2,
      vibrato: 0.5,
    });
  }

  // Choir enters at the end of the build ("oo" → "ah").
  add(tG + (N - 2) * qG, 'choir', { midis: [60, 67], dur: qG * 1.0, vel: 0.32, vowel: 'oo', attack: 0.18, release: 0.2, spread: 0.24 });
  add(tG + (N - 1) * qG, 'choir', { midis: [57, 64, 73], dur: qG + cutLead, vel: 0.5, vowel: 'a', attack: 0.2, release: 0.08, spread: 0.24 });

  // Riser + cymbal swell, also cut at blackout.
  add(tG + (N - 1.7) * qG, 'perc', { type: 'riser', dur: 1.7 * qG + cutLead, vel: 0.42, f0: 240, f1: 5200, pan: 0 });
  add(tG + (N - 1.55) * qG, 'perc', { type: 'swell', dur: 1.55 * qG + cutLead, vel: 0.42, f0: 1800, f1: 7800, tail: 0.02, pan: 0 });

  /* ==================================================================== */
  /*  C — ANIME IMPACT (tImpact → tReveal)                                 */
  /*  Nothing is scheduled here by the arrangement: the impact window is    */
  /*  owned by scheduleImpactSequence(), anchored on the `impact` event.    */
  /* ==================================================================== */

  /* ==================================================================== */
  /*  D — SANTA FOUND (tReveal → tResolve)                                 */
  /* ==================================================================== */

  const qD = arrivalDur / 4;
  const dChords = [
    null, // beat 0 (D major downbeat) is sounded by the reveal chord
    { bass: 35, tones: [47, 54, 57, 62], horn: [47, 54, 62], choir: [54, 59, 66], arp: [59, 66, 71, 74] }, // Bm7
    { bass: 31, tones: [43, 50, 55, 59, 62], horn: [43, 50, 59], choir: [55, 59, 67], arp: [55, 62, 67, 71] }, // G
    { bass: 33, tones: [45, 52, 57, 61, 64], horn: [45, 52, 61], choir: [57, 61, 64], arp: [57, 64, 69, 73] }, // A
  ];

  for (let b = 1; b <= 3; b++) {
    const ch = dChords[b];
    const bt = tR + b * qD;

    // full string pad
    add(bt, 'strings', {
      midis: ch.tones,
      dur: qD * 1.02,
      vel: 0.68,
      type: 'legato',
      cutoff: 2350,
      attack: 0.035,
      release: 0.14,
      spread: 0.16,
      vibrato: 1,
    });
    // bass line
    add(bt, 'strings', { midi: ch.bass, dur: qD, vel: 0.74, type: 'legato', cutoff: 720, attack: 0.03, release: 0.1, pan: 0.16, vibrato: 0.4 });
    // warm brass chords
    add(bt, 'brass', { midis: ch.horn, dur: qD * 0.97, vel: 0.56, type: 'horn', cutoff: 1550, attack: 0.05, release: 0.16, spread: 0.2 });
    // choir
    add(bt, 'choir', { midis: ch.choir, dur: qD * 0.95, vel: 0.54, vowel: 'a', attack: 0.04, release: 0.16, spread: 0.24 });
    // piano arpeggio
    const steps = reduceMotion ? 2 : 4;
    for (let k = 0; k < steps; k++) {
      const midi = ch.arp[Math.min(ch.arp.length - 1, Math.round((k * ch.arp.length) / steps))];
      add(bt + (k / steps) * qD, 'piano', { midi, dur: qD * 0.4, vel: 0.42 + (k === 0 ? 0.06 : 0), pan: -0.14 + k * 0.08 });
    }
    // percussion: timpani + taiko + bass drum + soft crash
    add(bt, 'perc', { type: 'timpani', midi: b === 1 ? 47 : b === 2 ? 43 : 45, vel: 0.58 + 0.04 * b, dur: 0.5, pan: 0.12 });
    add(bt + qD * 0.5, 'perc', { type: 'taiko', vel: 0.44, pitch: 64, dur: 0.26, pan: -0.12 });
    add(bt, 'perc', { type: 'bassDrum', vel: b === 3 ? 0.5 : 0.38, pan: 0 });
    add(bt + qD * 0.5, 'sleigh', { vel: 0.18, pan: 0.2, dur: 0.16, seed: 40 + b });
  }
  add(tR + 2 * qD, 'perc', { type: 'crash', vel: 0.32, dur: 1.1, pan: 0.1, hp: 4600, seed: 1211 });

  // The major-form motif: melody, octave doubling, celesta sparkle, horn.
  const revVel = reduceMotion ? 0.78 : 0.88;
  let mi = 0;
  for (const [b, midi, db] of REVEAL_MELODY) {
    if (b < 0.3) continue; // the first note is in the reveal chord
    const tt = tR + b * qD;
    const dur = db * qD * 0.94;
    const accent = mi === 2 || mi === 4 ? 0.05 : 0;
    add(tt, 'strings', { midi, dur, vel: revVel + accent, type: 'legato', cutoff: 3050, attack: 0.03, release: 0.1, pan: -0.3, vibrato: 1 });
    add(tt, 'strings', { midi: midi - 12, dur: dur * 0.96, vel: 0.62 + accent, type: 'legato', cutoff: 2100, attack: 0.035, release: 0.1, pan: -0.04, vibrato: 0.8 });
    add(tt, 'brass', { midi: midi - 12, dur: dur * 0.9, vel: 0.54 + accent, type: 'horn', cutoff: 1850, pan: 0.22, vibrato: 0.6 });
    add(tt, 'bells', { type: 'celesta', midi: midi + 12, vel: 0.32, pan: mi % 2 ? 0.26 : -0.12, ring: 1.1, brightness: 0.95 });
    mi++;
  }

  /* ==================================================================== */
  /*  E — CHRISTMAS RESTORED (tResolve → tSettled)                         */
  /* ==================================================================== */

  const eChords = [
    { u: 0, len: 0.36, bass: 38, tones: [50, 57, 62, 66, 64] }, // Dadd9
    { u: 0.34, len: 0.35, bass: 35, tones: [47, 55, 62, 67] }, // G/B
    { u: 0.67, len: 0.36, bass: 33, tones: [45, 52, 55, 62, 64] }, // A7sus4
  ];
  for (const ch of eChords) {
    const tt = tRes + ch.u * resolveDur;
    const dur = ch.len * resolveDur;
    add(tt, 'strings', { midis: ch.tones, dur, vel: 0.52, type: 'legato', cutoff: 1900, attack: 0.16, release: 0.32, spread: 0.16, vibrato: 0.9 });
    add(tt, 'strings', { midi: ch.bass, dur, vel: 0.5, type: 'legato', cutoff: 640, attack: 0.14, release: 0.3, pan: 0.16, vibrato: 0.4 });
    add(tt, 'brass', { midi: ch.bass + 12, dur, vel: 0.36, type: 'horn', cutoff: 1100, pan: -0.2, vibrato: 0.6 });
  }
  add(tRes, 'choir', { midis: [50, 57, 62], dur: resolveDur * 0.4, vel: 0.38, vowel: 'oo', attack: 0.2, release: 0.35, spread: 0.26 });
  add(tRes + 0.34 * resolveDur, 'choir', { midis: [55, 62, 67], dur: resolveDur * 0.33, vel: 0.32, vowel: 'oo', attack: 0.18, release: 0.3, spread: 0.26 });
  add(tRes + 0.67 * resolveDur, 'choir', { midis: [57, 64, 69], dur: resolveDur * 0.34, vel: 0.3, vowel: 'a', attack: 0.16, release: 0.36, spread: 0.26 });

  // Soft piano + solo violin resolve the motif.
  const resMel = reduceMotion ? RESOLVE_MELODY_REDUCED : RESOLVE_MELODY;
  for (const [u, midi, du] of resMel) {
    const tt = tRes + u * resolveDur;
    const dur = du * resolveDur;
    add(tt, 'piano', { midi, dur, vel: 0.52, pan: 0.05 });
    add(tt, 'strings', { midi, dur: dur * 1.05, vel: 0.36, type: 'legato', cutoff: 1700, attack: 0.08, release: 0.22, pan: -0.3, vibrato: 0.7 });
  }

  // Gentle bells, sleigh shimmer, soft timpani, no drum kit.
  for (const [u, midi, pan] of [
    [0.08, 81, -0.32],
    [0.4, 86, 0.28],
    [0.68, 90, -0.18],
    [0.86, 86, 0.3],
  ]) {
    add(tRes + u * resolveDur, 'bells', { type: 'celesta', midi, vel: 0.22, pan, ring: 2.0, brightness: 0.85 });
  }
  add(tRes + 0.5 * resolveDur, 'sleigh', { vel: 0.14, pan: 0.15, dur: 0.2, seed: 21 });
  add(tRes, 'perc', { type: 'timpani', midi: 38, vel: 0.36, dur: 0.85, pan: 0.12 });
  add(tRes + 0.42 * resolveDur, 'perc', { type: 'swell', dur: resolveDur * 0.5, vel: 0.16, f0: 2200, f1: 6500, tail: 0.04, pan: 0 });
  for (const [u, midi] of [
    [0.34, 55],
    [0.5, 62],
    [0.67, 59],
    [0.84, 64],
  ]) {
    add(tRes + u * resolveDur, 'piano', { midi, dur: resolveDur * 0.25, vel: 0.3, pan: -0.12 });
  }

  /* ==================================================================== */
  /*  F — CODA / IDLE THEME (tSettled → tSettled + 30 s, 80 BPM)           */
  /* ==================================================================== */

  const tC = tS;
  const cb = (b) => tC + b * CODA_BEAT;
  const codaEnd = tC + CODA_LEN;

  // String pads + bass per chord.
  for (const [b0, len, bass, tones] of CODA_CHORDS) {
    const tt = cb(b0);
    const dur = len * CODA_BEAT;
    const final = b0 === 36;
    add(tt, 'strings', {
      midis: tones,
      dur: dur - 0.08,
      vel: final ? 0.58 : 0.46,
      type: 'legato',
      cutoff: 1750,
      attack: final ? 0.25 : 0.32,
      release: final ? 1.5 : 0.6,
      spread: 0.16,
      vibrato: 0.9,
    });
    add(tt, 'strings', {
      midi: bass,
      dur: dur - 0.06,
      vel: 0.5,
      type: 'legato',
      cutoff: 650,
      attack: 0.25,
      release: final ? 1.4 : 0.55,
      pan: 0.16,
      vibrato: 0.4,
    });
  }

  // Choir: D/A pedal hum (bars 1–4), chord-following "ah" (bars 5–8), D major close.
  add(cb(0), 'choir', { midis: [50, 57, 62], dur: 12 * CODA_BEAT - 0.2, vel: 0.32, vowel: 'oo', attack: 0.5, release: 0.7, spread: 0.26 });
  const choirBars = [
    [16, 4, [54, 57, 62]],
    [20, 4, [55, 59, 62]],
    [24, 4, [52, 55, 59]],
    [28, 4, [52, 57, 64]],
    [32, 2, [47, 54, 59]],
    [34, 2, [50, 55, 59]],
  ];
  for (const [b0, len, midis] of choirBars) {
    add(cb(b0), 'choir', { midis, dur: len * CODA_BEAT - 0.15, vel: 0.42, vowel: 'a', attack: 0.45, release: 0.6, spread: 0.26 });
  }
  add(cb(36), 'choir', { midis: [50, 57, 62, 66], dur: 4 * CODA_BEAT + 0.2, vel: 0.44, vowel: 'oo', attack: 0.4, release: 1.6, spread: 0.26 });

  // Horn pad for the second phrase (bars 5–8).
  const hornBars = [
    [16, [50, 57]],
    [20, [55, 62]],
    [24, [52, 59]],
    [28, [45, 52]],
  ];
  for (const [b0, midis] of hornBars) {
    add(cb(b0), 'brass', { midis, dur: 4 * CODA_BEAT - 0.15, vel: 0.44, type: 'horn', cutoff: 1350, attack: 0.22, release: 0.4, spread: 0.2, vibrato: 0.7 });
  }

  // Coda melody.
  const codaPianoVel = (b) => (b % 4 === 0 ? 0.56 : b % 1 === 0 ? 0.5 : 0.46);
  for (const [b, midi, db] of CODA_MELODY) {
    const tt = cb(b);
    const dur = db * CODA_BEAT;
    if (b < 16) {
      // bars 1–4: solo piano statement
      add(tt, 'piano', { midi, dur, vel: codaPianoVel(b), pan: clampPan((midi - 66) / 30) });
    } else {
      // bars 5–10: strings take the melody
      const last = b >= 36;
      add(tt, 'strings', {
        midi,
        dur: dur * 0.96,
        vel: last ? 0.68 : 0.64,
        type: 'legato',
        cutoff: last ? 2700 : 2500,
        attack: 0.085,
        release: last ? 0.5 : 0.2,
        pan: -0.28,
        vibrato: 1,
      });
      if (b >= 32) {
        // bars 9–10: piano joins in octaves
        add(tt, 'piano', { midi, dur, vel: last ? 0.54 : 0.5, pan: 0.04 });
      }
    }
  }

  // Piano left hand (bars 1–4) and broken chords (bars 5–8).
  for (const [b, midi] of [
    [0, 50],
    [2, 57],
    [4, 47],
    [6, 54],
    [8, 43],
    [10, 50],
    [12, 45],
    [14, 52],
  ]) {
    add(cb(b), 'piano', { midi, dur: 2.2 * CODA_BEAT, vel: 0.3, pan: -0.14 });
  }
  const codaArps = [
    [16, [50, 57, 62, 66]],
    [20, [50, 55, 59, 62]],
    [24, [52, 55, 59, 62]],
  ];
  for (const [b0, notes] of codaArps) {
    notes.forEach((midi, k) => add(cb(b0 + k), 'piano', { midi, dur: 0.9 * CODA_BEAT, vel: 0.37, pan: -0.16 + k * 0.08 }));
  }
  for (let k = 0; k < 8; k++) {
    const midi = k < 4 ? [45, 52, 55, 62][k] : [45, 52, 57, 61][k - 4];
    add(cb(28 + k * 0.5), 'piano', { midi, dur: 0.8 * CODA_BEAT, vel: 0.31, pan: -0.12 + (k % 4) * 0.06 });
  }

  // Celesta echoes and final flourish.
  for (const [b, midi, pan] of [
    [2.0, 90, 0.28],
    [6.0, 86, -0.2],
    [10.0, 91, 0.24],
    [14.0, 85, -0.26],
    [16.0, 90, 0.26],
    [18.0, 93, -0.2],
    [20.0, 91, 0.22],
    [24.0, 95, -0.24],
    [28.0, 93, 0.22],
    [30.0, 88, -0.2],
    [32.0, 90, 0.26],
    [33.0, 93, -0.22],
    [34.0, 91, 0.24],
    [35.0, 88, -0.2],
    [36.0, 90, 0.22],
  ]) {
    add(cb(b), 'bells', { type: 'celesta', midi, vel: 0.26, pan, ring: 2.4, brightness: 0.85 });
  }
  [86, 90, 93, 98].forEach((midi, k) => {
    add(cb(38 + k * 0.25), 'bells', { type: 'celesta', midi, vel: 0.32, pan: -0.3 + k * 0.2, ring: 2.8, brightness: 0.9 });
  });
  // Final piano roll + soft timpani / swell / sleigh.
  [38, 45, 50, 54, 57, 62, 66, 69, 74].forEach((midi, k) => {
    add(cb(38 + k * 0.125), 'piano', { midi, dur: 1.2, vel: 0.34 + (k === 0 ? 0.06 : 0), pan: -0.2 + k * 0.05 });
  });
  for (const [b, midi, vel] of [
    [16, 38, 0.38],
    [20, 43, 0.36],
    [24, 40, 0.36],
    [28, 45, 0.38],
    [36, 38, 0.52],
  ]) {
    add(cb(b), 'perc', { type: 'timpani', midi, vel, dur: 0.75, pan: 0.12 });
  }
  add(cb(36), 'perc', { type: 'swell', dur: 1.5, vel: 0.22, f0: 2000, f1: 6500, tail: 0.06, pan: 0 });
  for (const [b, pan, vel, seed] of [
    [4, -0.25, 0.13, 31],
    [12, 0.25, 0.13, 32],
    [20, -0.2, 0.14, 33],
    [28, 0.22, 0.14, 34],
    [36, -0.15, 0.2, 35],
    [38, 0.18, 0.26, 36],
  ]) {
    add(cb(b), 'sleigh', { vel, pan, dur: 0.22, seed });
  }

  /* ==================================================================== */
  /*  G — SEAMLESS IDLE LOOP (12.8 s = 16 beats at 0.8 s)                  */
  /* ==================================================================== */

  const loopCues = [];
  const ladd = (t, inst, params = {}) => loopCues.push({ t, inst, bus: 'music', ...params });
  const lb = (b) => b * LOOP_BEAT;

  for (const [b0, len, bass, tones] of LOOP_CHORDS) {
    const tt = lb(b0);
    const dur = len * LOOP_BEAT;
    const padTones = tones.filter((m) => m >= 45);
    ladd(tt, 'strings', {
      midis: padTones,
      dur: dur - 0.25,
      vel: 0.32,
      type: 'legato',
      cutoff: 1300,
      attack: 0.75,
      release: 0.85,
      spread: 0.18,
      vibrato: 0.7,
    });
    ladd(tt, 'strings', {
      midi: bass <= 35 ? bass + 12 : bass,
      dur: dur - 0.2,
      vel: 0.3,
      type: 'legato',
      cutoff: 480,
      attack: 0.7,
      release: 0.8,
      pan: 0.12,
      vibrato: 0.3,
    });
    ladd(tt, 'choir', {
      midis: [tones[2], tones[3]],
      dur: dur - 0.3,
      vel: 0.26,
      vowel: 'oo',
      attack: 0.8,
      release: 0.85,
      spread: 0.26,
    });
  }

  const loopChordStarts = [0, 4, 8, 12, 14];
  const loopChordLens = [4, 4, 4, 2, 2];
  LOOP_ARPEGGIOS.forEach((cell, ci) => {
    const step = loopChordLens[ci] / cell.length;
    cell.forEach((midi, k) => {
      ladd(lb(loopChordStarts[ci] + k * step), 'piano', {
        midi,
        dur: 0.75,
        vel: 0.3 + (k === 0 ? 0.06 : 0) + (k % 2 ? 0 : 0.03),
        pan: ((k % 4) - 1.5) * 0.12,
      });
    });
  });

  for (const [b, midi, vel, pan] of LOOP_CELESTA) {
    ladd(lb(b), 'bells', { type: 'celesta', midi, vel, pan, ring: 2.6, brightness: 0.82 });
  }
  ladd(lb(4), 'sleigh', { vel: 0.13, pan: -0.2, dur: 0.22, seed: 41 });
  ladd(lb(12), 'sleigh', { vel: 0.13, pan: 0.22, dur: 0.22, seed: 42 });

  loopCues.sort((a, b) => a.t - b.t);

  cues.sort((a, b) => a.t - b.t);

  const bpmGather = 60 / qG;
  const bpmArrival = 60 / qD;

  return {
    cues,
    loop: { start: codaEnd, length: LOOP_LEN, cues: loopCues },
    beat,
    reduceMotion: !!reduceMotion,
    codaEnd,
    loopLen: LOOP_LEN,
    meta: {
      bpmGather: +bpmGather.toFixed(1),
      bpmArrival: +bpmArrival.toFixed(1),
      bpmCoda: CODA_BPM,
      bpmLoop: 60 / LOOP_BEAT,
      totalDuration: codaEnd,
      gatherBeats: N,
      codaBeats: CODA_BEATS,
      loopBeats: LOOP_BEATS,
      cueCount: cues.length,
      loopCueCount: loopCues.length,
    },
  };
}

function clampPan(v) {
  return Math.max(-0.35, Math.min(0.35, v));
}
