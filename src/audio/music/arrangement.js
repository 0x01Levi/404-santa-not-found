import { buildArrangement, LOOP_LEN } from './composition.js';
import { REVEAL_MELODY } from './motifs.js';
import { bootErrorCues } from '../../sequence/bootScript.js';

export { buildArrangement, LOOP_LEN, bootErrorCues };
export const IMPACT_LEAD = 0.012;
export const LIGHTS_LEAD = 0.014;

/* ====================================================================== */
/*  Boot bed — quiet ambience while the CRT terminal is typing            */
/* ====================================================================== */

export const BOOT_TICK_EVERY = 0.62;
export const BOOT_BELL_EVERY = 2.6;

/** Long sustained layer for the boot terminal (relative to boot audio start). */
export function bootDroneCues() {
  return [
    {
      t: 0,
      inst: 'strings',
      bus: 'music',
      midis: [26, 38],
      dur: 600,
      vel: 0.4,
      type: 'legato',
      cutoff: 230,
      attack: 0.9,
      release: 1.6,
      vibrato: 0.3,
      spread: 0.08,
      pan: 0.08,
    },
    {
      t: 0.1,
      inst: 'strings',
      bus: 'music',
      midi: 45,
      dur: 600,
      vel: 0.24,
      type: 'legato',
      cutoff: 480,
      attack: 1.3,
      release: 1.6,
      vibrato: 0.4,
      pan: -0.16,
    },
    {
      t: 0.2,
      inst: 'choir',
      bus: 'music',
      midis: [50, 57],
      dur: 600,
      vel: 0.24,
      vowel: 'm',
      attack: 1.2,
      release: 1.6,
      spread: 0.3,
    },
    {
      t: 0,
      inst: 'brass',
      bus: 'music',
      midi: 26,
      dur: 600,
      vel: 0.2,
      type: 'low',
      cutoff: 380,
      pan: 0.04,
      vibrato: 0,
    },
  ];
}

/** One tick of the boot ambience: a soft tick, or a distant bell on bell ticks. */
export function bootTickCue(index) {
  return {
    t: 0,
    inst: 'perc',
    bus: 'music',
    type: 'tick',
    vel: index % 4 === 0 ? 0.34 : 0.24,
    pan: index % 2 ? 0.24 : -0.24,
    pitch: index % 4 === 0 ? 1500 : 1820,
    seed: 1850 + (index % 5),
  };
}

export function bootBellCue(index) {
  const notes = [69, 74, 76, 69, 71, 74];
  const midi = notes[index % notes.length];
  return {
    t: 0,
    inst: 'bells',
    bus: 'music',
    type: index % 3 === 2 ? 'celesta' : 'tubular',
    midi,
    vel: index % 3 === 2 ? 0.16 : 0.24,
    pan: index % 2 ? 0.38 : -0.4,
    ring: 3.0,
    brightness: 0.75,
  };
}

/* ====================================================================== */
/*  D-major reveal downbeat — full orchestra, choir, bells                 */
/* ====================================================================== */

/**
 * Cues for the "Santa found" downbeat, relative to the reveal moment (dt 0).
 * Shared by the offline renderer (pre-scheduled at the predicted reveal) and
 * the live engine (anchored directly inside the `santa_revealed` handler so
 * frame-rate jitter can never drift the climax off the picture).
 */
function revealDownbeatCues(reduceMotion, arrivalDur, qD) {
  const cues = [];
  const add = (inst, params = {}) => cues.push({ dt: 0, inst, bus: 'fx', ...params });
  const revVel = reduceMotion ? 0.78 : 0.9;

  add('strings', {
    midis: [38, 45, 50, 57, 62, 66],
    dur: qD * 1.02,
    vel: 0.96,
    type: 'legato',
    cutoff: 3100,
    attack: 0.02,
    release: 0.14,
    spread: 0.16,
    vibrato: 1,
  });
  add('strings', { midis: [62, 69, 74], dur: 0.22, vel: 1.0, type: 'marcato', cutoff: 3600, spread: 0.14 });
  add('brass', { midis: [50, 57, 62, 66], dur: qD * 1.9, vel: 0.8, type: 'horn', cutoff: 1750, spread: 0.2 });
  add('brass', { midis: [62, 66, 69, 74], dur: qD * 1.15, vel: 0.86, type: 'trumpet', cutoff: 3400, spread: 0.18 });
  add('brass', { midis: [38, 45], dur: qD * 1.6, vel: 0.9, type: 'low', cutoff: 1300, spread: 0.12 });
  add('choir', {
    midis: [50, 57, 62, 66, 69],
    dur: arrivalDur * 0.55,
    vel: 0.72,
    vowel: 'a',
    attack: 0.05,
    release: 0.25,
    spread: 0.26,
  });
  add('perc', { type: 'timpani', midi: 38, vel: 1.05, dur: 0.9, pan: 0.12 });
  add('perc', { type: 'timpani', midi: 45, vel: 0.8, dur: 0.65, pan: 0.1 });
  add('perc', { type: 'bassDrum', vel: 0.82, pan: 0 });
  add('perc', { type: 'crash', vel: 0.74, dur: 1.8, pan: 0, hp: 4000, seed: 1321 });
  add('sleigh', { vel: 0.45, pan: 0.1, dur: 0.3, seed: 9 });
  for (const [midi, pan] of [
    [86, -0.3],
    [90, 0.1],
    [93, 0.34],
  ]) {
    add('bells', { type: 'celesta', midi, vel: 0.4, pan, ring: 2.2, brightness: 0.95 });
  }
  // First note of the "Santa found" melody (A4) + its doublings.
  const [, firstMidi, firstDur] = REVEAL_MELODY[0];
  add('strings', {
    midi: firstMidi,
    dur: firstDur * qD * 0.94,
    vel: revVel,
    type: 'legato',
    cutoff: 3050,
    attack: 0.025,
    release: 0.1,
    pan: -0.3,
    vibrato: 1,
  });
  add('strings', {
    midi: firstMidi - 12,
    dur: firstDur * qD * 0.9,
    vel: 0.62,
    type: 'legato',
    cutoff: 2100,
    attack: 0.03,
    release: 0.1,
    pan: -0.04,
    vibrato: 0.8,
  });
  add('brass', { midi: firstMidi - 12, dur: firstDur * qD * 0.9, vel: 0.54, type: 'horn', cutoff: 1850, pan: 0.22, vibrato: 0.6 });
  add('bells', { type: 'celesta', midi: firstMidi + 12, vel: 0.28, pan: -0.12, ring: 1.1, brightness: 0.95 });

  return cues;
}

/* ====================================================================== */
/*  C — ANIME IMPACT sequence                                              */
/* ====================================================================== */

/**
 * Build the cue list for the impact window, relative to the audio anchor at
 * the `impact` event (dt = 0). The timeline cue points are taken straight from
 * the `impact` event payload so the sound follows the picture exactly.
 *
 *   dt 0          silence beat: held breath on the music bus, cut at blackout
 *   blackout      short controlled low-frequency tail
 *   silhouette    short powerful orchestral impact (strings + brass + drums)
 *   overpower     deep timpani + sharp metallic transient + cinematic bass
 *   restore       rising harmonic transition (arpeggio run, tremolo, choir, roll)
 *   reveal        D major downbeat: full orchestra, choir, bells, first motif note
 */
export function buildImpactCues(data, reduceMotion = false, arrivalDur = 2.23, timeScale = 1, includeReveal = true) {
  const cues = [];
  const fx = (dt, inst, params = {}) => cues.push({ dt: Math.max(0, dt), inst, bus: 'fx', ...params });
  const mus = (dt, inst, params = {}) => cues.push({ dt: Math.max(0, dt), inst, bus: 'music', ...params });

  // `timeScale` converts timeline seconds into AudioContext seconds when the
  // animation clock is running slower than real time (very low frame rates),
  // so every beat still lands on its picture frame.
  const ts = clampNum(timeScale, 0.4, 6);
  const rel = (t) => Math.max(0, t - data.silenceAt) * ts;
  const oBlk = rel(data.blackoutAt);
  const oSilh = Math.max(oBlk, rel(data.silhouetteAt));
  const oOver = Math.max(oSilh, rel(data.overpowerAt));
  const oRes = Math.max(oOver, rel(data.restoreAt));
  const oRev = Math.max(oRes, rel(data.revealAt));
  const soft = reduceMotion ? 0.62 : 1;
  const qD = arrivalDur / 4;

  /* ---- Beat A: the world holds its breath (music bus → cut at blackout) ---- */
  mus(0, 'perc', { type: 'subDrop', vel: 0.68 * soft, f0: 92, f1: 44, dur: 0.3, pan: 0 });
  mus(0, 'perc', { type: 'swell', dur: Math.max(0.03, oBlk), vel: 0.42 * soft, f0: 650, f1: 6200, tail: 0.008, pan: 0 });
  mus(0, 'strings', {
    midis: [69, 76],
    dur: Math.max(0.05, oBlk),
    vel: 0.42,
    type: 'tremolo',
    cutoff: 3200,
    attack: 0.02,
    release: 0.02,
    spread: 0.2,
  });
  mus(0, 'choir', { midis: [57, 64], dur: Math.max(0.05, oBlk), vel: 0.34, vowel: 'a', attack: 0.03, release: 0.03, spread: 0.2 });

  /* ---- Blackout: the arrangement is gone; only a short low tail remains ---- */
  fx(oBlk, 'perc', { type: 'subDrop', vel: 0.3 * soft, f0: 70, f1: 38, dur: 0.18, pan: 0.04 });
  fx(oBlk, 'perc', { type: 'taiko', vel: 0.2 * soft, pitch: 46, dur: 0.14, pan: 0.02 });

  /* ---- Silhouette: short powerful orchestral impact ---- */
  fx(oSilh, 'strings', { midis: [45, 57, 64, 69, 73], dur: 0.16, vel: 0.92 * soft, type: 'marcato', cutoff: 3800, spread: 0.16 });
  fx(oSilh, 'brass', { midis: [45, 52, 57, 64], dur: 0.24, vel: 0.82 * soft, type: 'stab', cutoff: 3000, spread: 0.18 });
  fx(oSilh, 'perc', { type: 'bassDrum', vel: 0.82 * soft, pan: 0 });
  fx(oSilh, 'perc', { type: 'taiko', vel: 0.72 * soft, pitch: 72, dur: 0.3, pan: 0.14 });
  if (!reduceMotion) fx(oSilh, 'perc', { type: 'splash', vel: 0.55, pan: -0.12 });

  /* ---- Overpower: deep timpani + sharp metallic transient + bass impact ---- */
  fx(oOver, 'perc', { type: 'timpani', midi: 33, vel: 0.95 * soft + 0.05, dur: 0.95, pan: 0.12 });
  fx(oOver, 'perc', { type: 'timpani', midi: 45, vel: 0.72 * soft, dur: 0.6, pan: 0.1 });
  fx(oOver, 'perc', { type: 'cinematicBass', vel: 0.95 * soft, f0: 66, f1: 30, dur: 0.62, pan: 0 });
  fx(oOver, 'perc', {
    type: 'metalHit',
    vel: (reduceMotion ? 0.3 : 0.85) * 1,
    bright: reduceMotion ? 0.5 : 1,
    dur: reduceMotion ? 0.14 : 0.24,
    pan: reduceMotion ? 0.1 : 0.2,
  });
  fx(oOver, 'strings', { midis: [45, 57, 64, 69, 73], dur: 0.16, vel: 0.88 * soft, type: 'marcato', cutoff: 4000, spread: 0.16 });
  fx(oOver, 'brass', { midis: [33, 45, 52], dur: 0.24, vel: 0.8 * soft, type: 'stab', cutoff: 1500, spread: 0.14 });
  fx(oOver, 'perc', { type: 'swell', dur: Math.max(0.04, oRes - oOver), vel: 0.5 * soft, f0: 1800, f1: 7800, tail: 0.012, pan: 0 });

  /* ---- Restore: rising harmonic transition preparing the full melody ---- */
  fx(oRes, 'perc', { type: 'crash', vel: 0.42 * soft, dur: 1.5, pan: 0, hp: 3600, seed: 1301 });
  fx(oRes, 'perc', { type: 'gong', vel: 0.28 * soft, dur: 2.4, pan: 0.05 });

  const run = [57, 61, 64, 69, 73, 76, 81, 85, 88];
  const runSpan = Math.max(0.05, (oRev - oRes) * 0.72);
  run.forEach((midi, i) => {
    const u = i / (run.length - 1);
    const dt = oRes + u * runSpan;
    fx(dt, 'bells', { type: 'celesta', midi: midi + 12, vel: 0.28 + 0.03 * i, pan: -0.55 + 1.1 * u, ring: 1.5, brightness: 0.95 });
    if (i < 6) fx(dt, 'piano', { midi, vel: 0.32 + 0.02 * i, pan: -0.4 + 0.9 * u });
    if (i >= 3) fx(dt, 'strings', { midi: midi - 12, dur: 0.09, vel: 0.44, type: 'spicc', cutoff: 2800, pan: -0.2 + 0.4 * u });
  });

  const riseDur = Math.max(0.05, oRev - oRes);
  fx(oRes, 'strings', {
    midis: [57, 64, 69, 73],
    dur: riseDur * 0.96,
    vel: 0.58 * soft,
    type: 'tremolo',
    cutoff: 2800,
    attack: riseDur * 0.5,
    release: 0.05,
    spread: 0.18,
  });
  fx(oRes, 'choir', {
    midis: [57, 64, 73],
    dur: riseDur * 0.9,
    vel: 0.4 * soft,
    vowel: 'a',
    attack: riseDur * 0.55,
    release: 0.08,
    spread: 0.24,
  });
  fx(oRes, 'brass', { midis: [45, 52, 57], dur: riseDur * 0.95, vel: 0.4 * soft, type: 'horn', cutoff: 1500, spread: 0.2 });

  const rollN = reduceMotion ? 3 : 7;
  for (let i = 0; i < rollN; i++) {
    const u = i / Math.max(1, rollN - 1);
    fx(oRes + u * riseDur * 0.96, 'perc', {
      type: 'taiko',
      vel: (0.26 + 0.34 * u) * soft,
      pitch: 64,
      dur: 0.22,
      pan: i % 2 ? 0.12 : -0.12,
    });
  }
  fx(oRes, 'perc', { type: 'riser', dur: riseDur * 0.95, vel: 0.26 * soft, f0: 420, f1: 6000, pan: 0 });

  /* ---- Reveal: D major downbeat (optionally pre-scheduled for offline) ---- */
  if (includeReveal) {
    for (const c of revealDownbeatCues(reduceMotion, arrivalDur, qD)) cues.push({ ...c, dt: oRev });
  }

  cues.sort((a, b) => a.dt - b.dt);
  return cues;
}

/**
 * Schedule the whole impact window against `t0` (AudioContext seconds at the
 * `impact` cue) and arm the arrangement cut at blackout + restore at reveal.
 * Shared by the live engine and the offline renderer.
 */
export function scheduleImpactSequence(engine, data, t0, reduceMotion, arrivalDur, timeScale = 1, includeReveal = true) {
  const cues = buildImpactCues(data, reduceMotion, arrivalDur, timeScale, includeReveal);
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    engine.trigger(c, t0 + c.dt, true);
  }
  const ts = clampNum(timeScale, 0.4, 6);
  const rel = (t) => Math.max(0, t - data.silenceAt) * ts;
  const cutAt = t0 + rel(data.blackoutAt);
  const revealAt = t0 + rel(data.revealAt);
  engine.cutMusic(cutAt, revealAt);
  return {
    t0,
    cutAt,
    silhouetteAt: t0 + rel(data.silhouetteAt),
    overpowerAt: t0 + rel(data.overpowerAt),
    restoreAt: t0 + rel(data.restoreAt),
    revealAt,
    cues: cues.length,
  };
}

/**
 * Trigger the D-major reveal downbeat at an exact AudioContext time.
 * Called from the live `santa_revealed` handler (and by nothing else when
 * the impact sequence was scheduled with includeReveal = false).
 */
export function scheduleRevealDownbeat(engine, when, reduceMotion = false, arrivalDur = 2.23) {
  const cues = revealDownbeatCues(reduceMotion, arrivalDur, arrivalDur / 4);
  for (let i = 0; i < cues.length; i++) engine.trigger(cues[i], when + cues[i].dt);
  return cues.length;
}

/* ====================================================================== */
/*  Reveal shimmer — tiny extra sparkle anchored on `santa_revealed`       */
/* ====================================================================== */

export function scheduleRevealShimmer(engine, when, reduceMotion = false) {
  const notes = reduceMotion ? [86, 90, 93, 98] : [86, 90, 93, 98, 102];
  for (let i = 0; i < notes.length; i++) {
    const u = i / Math.max(1, notes.length - 1);
    engine.trigger(
      { inst: 'bells', bus: 'fx', type: 'glock', midi: notes[i], vel: 0.24 - 0.02 * i, pan: -0.35 + 0.7 * u, ring: 2.0, brightness: 0.9 },
      when + 0.02 + u * 0.26,
    );
  }
  engine.trigger(
    { inst: 'perc', bus: 'fx', type: 'swell', dur: reduceMotion ? 0.35 : 0.55, vel: reduceMotion ? 0.14 : 0.2, f0: 2400, f1: 7600, tail: 0.12, pan: 0 },
    when,
  );
  return notes.length + 1;
}

function clampNum(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/* ====================================================================== */
/*  Lights cascade — celesta + sleigh shimmer following the bulbs         */
/* ====================================================================== */

const LIGHTS_SEQ = [86, 90, 93, 88, 91, 95, 90, 93, 98, 95, 100, 98, 93, 100, 98, 102];
const LIGHTS_SEQ_REDUCED = [86, 90, 93, 88, 91, 95, 90, 93, 98, 95, 100];

export function scheduleLights(engine, when, duration = 0.9, reduceMotion = false) {
  const seq = reduceMotion ? LIGHTS_SEQ_REDUCED : LIGHTS_SEQ;
  const n = seq.length;
  const span = Math.max(0.2, duration * 0.82);
  for (let i = 0; i < n; i++) {
    const u = i / (n - 1);
    const vel = 0.2 + 0.11 * Math.sin(Math.PI * u);
    engine.trigger(
      { inst: 'bells', bus: 'music', type: 'celesta', midi: seq[i], vel, pan: -0.6 + 1.2 * u, ring: 1.7, brightness: 1 },
      when + 0.015 + u * span,
    );
  }
  const jingles = [
    [0.04, -0.32, 0.17, 51],
    [0.42, 0.08, 0.15, 52],
    [0.78, 0.36, 0.14, 53],
  ];
  for (const [u, pan, vel, seed] of jingles) {
    engine.trigger({ inst: 'sleigh', bus: 'music', vel, pan, dur: 0.2, seed }, when + 0.015 + u * span);
  }
  return n + jingles.length;
}

/** Convenience for QA / docs: the cue list of the whole score for a beat. */
export function describeArrangement(beat, options) {
  const arr = buildArrangement(beat, options);
  return {
    meta: arr.meta,
    codaEnd: arr.codaEnd,
    loopStart: arr.loop.start,
    loopLength: arr.loop.length,
    impactCueCount: buildImpactCues(
      {
        silenceAt: beat.tImpact,
        blackoutAt: beat.tBlackout,
        silhouetteAt: beat.tSilhouette,
        overpowerAt: beat.tOverpower,
        restoreAt: beat.tRestore,
        revealAt: beat.tReveal,
      },
      !!options?.reduceMotion,
      beat.tResolve - beat.tReveal,
    ).length,
  };
}
