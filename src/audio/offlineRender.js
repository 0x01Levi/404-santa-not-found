import { AudioEngine } from './AudioEngine.js';
import { buildSchedule } from '../sequence/schedule.js';
import {
  buildArrangement,
  scheduleImpactSequence,
  scheduleLights,
  scheduleRevealShimmer,
  IMPACT_LEAD,
  LIGHTS_LEAD,
} from './music/arrangement.js';

/**
 * Offline rendering utility (development / QA only).
 *
 * Uses OfflineAudioContext with the exact same graph, instruments, cue lists
 * and event-anchored impact sequence as the live engine, then encodes the
 * result as 16-bit stereo PCM WAV. Nothing here is imported by the app bundle.
 */

/* ====================================================================== */
/*  Instrument etudes — short test pieces, one per instrument family       */
/* ====================================================================== */

export const ETUDE_LEN = 9.6;

export const ETUDES = {
  strings: [
    { t: 0.0, inst: 'strings', midi: 57, dur: 1.4, vel: 0.7, type: 'legato', cutoff: 2400, pan: -0.2 },
    { t: 1.5, inst: 'strings', midis: [62, 69, 74], dur: 1.5, vel: 0.68, type: 'legato', cutoff: 2500, spread: 0.2 },
    { t: 3.1, inst: 'strings', midi: 62, dur: 1.6, vel: 0.7, type: 'swell', cutoff: 2800, pan: 0.15 },
    { t: 4.8, inst: 'strings', midis: [57, 64, 69], dur: 1.1, vel: 0.72, type: 'tremolo', cutoff: 3000, spread: 0.18 },
    { t: 6.0, inst: 'strings', midis: [45, 57, 64, 69], dur: 0.16, vel: 0.9, type: 'marcato', cutoff: 3800, spread: 0.16 },
    { t: 6.45, inst: 'strings', midi: 62, dur: 0.09, vel: 0.7, type: 'spicc', cutoff: 2800, pan: -0.15 },
    { t: 6.7, inst: 'strings', midi: 65, dur: 0.09, vel: 0.7, type: 'spicc', cutoff: 2800, pan: 0.0 },
    { t: 6.95, inst: 'strings', midi: 69, dur: 0.09, vel: 0.72, type: 'spicc', cutoff: 2800, pan: 0.12 },
    { t: 7.2, inst: 'strings', midi: 74, dur: 0.09, vel: 0.75, type: 'spicc', cutoff: 3000, pan: 0.2 },
    { t: 7.7, inst: 'strings', midi: 50, dur: 0.3, vel: 0.7, type: 'pizz', pan: -0.2 },
    { t: 8.0, inst: 'strings', midi: 57, dur: 0.3, vel: 0.65, type: 'pizz', pan: 0.1 },
    { t: 8.3, inst: 'strings', midi: 62, dur: 0.3, vel: 0.7, type: 'pizz', pan: 0.2 },
    { t: 8.6, inst: 'strings', midi: 65, dur: 0.3, vel: 0.68, type: 'pizz', pan: 0.0 },
  ],
  piano: [
    ...[50, 57, 62, 66, 69, 74, 78, 81].map((midi, i) => ({
      t: 0.0 + i * 0.18,
      inst: 'piano',
      midi,
      dur: 0.9,
      vel: 0.4 + i * 0.045,
      pan: -0.25 + i * 0.07,
    })),
    { t: 2.3, inst: 'piano', midis: [50, 57, 62, 66, 69], dur: 2.2, vel: 0.68, spread: 0.24 },
    { t: 5.0, inst: 'piano', midi: 38, dur: 1.4, vel: 0.78, pan: -0.1 },
    { t: 5.6, inst: 'piano', midi: 62, dur: 1.2, vel: 0.62, pan: 0.05 },
    { t: 6.2, inst: 'piano', midi: 74, dur: 1.2, vel: 0.7, pan: 0.12 },
    { t: 6.8, inst: 'piano', midi: 86, dur: 1.0, vel: 0.75, pan: 0.2 },
  ],
  bells: [
    { t: 0.0, inst: 'bells', type: 'celesta', midi: 74, vel: 0.55, pan: -0.2 },
    { t: 0.5, inst: 'bells', type: 'celesta', midi: 78, vel: 0.5, pan: 0.0 },
    { t: 1.0, inst: 'bells', type: 'celesta', midi: 81, vel: 0.55, pan: 0.2 },
    { t: 1.9, inst: 'bells', type: 'glock', midi: 86, vel: 0.5, pan: -0.25 },
    { t: 2.3, inst: 'bells', type: 'glock', midi: 90, vel: 0.5, pan: 0.05 },
    { t: 2.7, inst: 'bells', type: 'glock', midi: 93, vel: 0.5, pan: 0.25 },
    { t: 3.5, inst: 'bells', type: 'chime', midi: 74, vel: 0.5, pan: -0.15 },
    { t: 3.9, inst: 'bells', type: 'chime', midi: 78, vel: 0.5, pan: 0.15 },
    { t: 4.7, inst: 'bells', type: 'tubular', midi: 57, vel: 0.55, pan: -0.3 },
    { t: 5.5, inst: 'bells', type: 'tubular', midi: 62, vel: 0.55, pan: 0.3 },
    { t: 6.5, inst: 'bells', type: 'musicbox', midi: 86, vel: 0.55, pan: -0.2 },
    { t: 6.8, inst: 'bells', type: 'musicbox', midi: 90, vel: 0.55, pan: 0.0 },
    { t: 7.1, inst: 'bells', type: 'musicbox', midi: 93, vel: 0.55, pan: 0.2 },
    { t: 7.8, inst: 'sleigh', vel: 0.55, pan: -0.2, dur: 0.24, seed: 5 },
    { t: 8.2, inst: 'sleigh', vel: 0.5, pan: 0.2, dur: 0.24, seed: 6 },
    { t: 8.6, inst: 'sleigh', vel: 0.55, pan: 0.0, dur: 0.24, seed: 7 },
  ],
  brass: [
    { t: 0.0, inst: 'brass', type: 'horn', midi: 50, dur: 1.5, vel: 0.62, pan: -0.15 },
    { t: 0.0, inst: 'brass', type: 'horn', midi: 57, dur: 1.5, vel: 0.58, pan: 0.15 },
    { t: 1.7, inst: 'brass', type: 'trumpet', midi: 62, dur: 0.42, vel: 0.7, pan: 0.1 },
    { t: 2.2, inst: 'brass', type: 'trumpet', midi: 66, dur: 0.42, vel: 0.72, pan: 0.1 },
    { t: 2.7, inst: 'brass', type: 'trumpet', midi: 69, dur: 0.42, vel: 0.74, pan: 0.1 },
    { t: 3.2, inst: 'brass', type: 'trumpet', midi: 74, dur: 1.0, vel: 0.78, pan: 0.1 },
    { t: 4.5, inst: 'brass', type: 'low', midi: 38, dur: 1.5, vel: 0.7, pan: -0.1 },
    { t: 4.5, inst: 'brass', type: 'low', midi: 45, dur: 1.5, vel: 0.62, pan: 0.1 },
    { t: 6.2, inst: 'brass', type: 'stab', midis: [45, 52, 57, 64], dur: 0.24, vel: 0.85, spread: 0.18 },
    { t: 6.6, inst: 'brass', type: 'stab', midis: [45, 52, 57, 64], dur: 0.24, vel: 0.8, spread: 0.18 },
    { t: 7.0, inst: 'brass', type: 'stab', midis: [45, 52, 57, 64], dur: 0.24, vel: 0.85, spread: 0.18 },
    { t: 7.4, inst: 'brass', type: 'stab', midis: [50, 57, 62, 66], dur: 0.5, vel: 0.9, spread: 0.18 },
  ],
  choir: [
    { t: 0.0, inst: 'choir', midis: [50, 57, 62], dur: 1.4, vel: 0.6, vowel: 'a', attack: 0.2, release: 0.4, spread: 0.24 },
    { t: 1.7, inst: 'choir', midis: [52, 59, 64], dur: 1.3, vel: 0.6, vowel: 'o', attack: 0.2, release: 0.4, spread: 0.24 },
    { t: 3.2, inst: 'choir', midis: [45, 52, 57], dur: 1.4, vel: 0.62, vowel: 'u', attack: 0.2, release: 0.4, spread: 0.24 },
    { t: 4.8, inst: 'choir', midis: [55, 59, 64], dur: 1.4, vel: 0.62, vowel: 'e', attack: 0.2, release: 0.4, spread: 0.24 },
    { t: 6.4, inst: 'choir', midis: [50, 57, 62], dur: 1.6, vel: 0.58, vowel: 'm', attack: 0.25, release: 0.5, spread: 0.24 },
  ],
  perc: [
    { t: 0.0, inst: 'perc', type: 'timpani', midi: 38, vel: 0.85, dur: 0.9 },
    { t: 0.9, inst: 'perc', type: 'taiko', vel: 0.8, pitch: 64, dur: 0.36, pan: -0.1 },
    { t: 1.5, inst: 'perc', type: 'bassDrum', vel: 0.85 },
    { t: 2.2, inst: 'perc', type: 'cinematicBass', vel: 0.9, f0: 66, f1: 30, dur: 0.62 },
    { t: 3.2, inst: 'perc', type: 'subDrop', vel: 0.7, f0: 88, f1: 42, dur: 0.26 },
    { t: 3.7, inst: 'perc', type: 'tick', vel: 0.7, pan: -0.2, pitch: 1800, seed: 1 },
    { t: 3.9, inst: 'perc', type: 'tick', vel: 0.7, pan: 0.2, pitch: 1900, seed: 2 },
    { t: 4.2, inst: 'perc', type: 'metalHit', vel: 0.8, bright: 1, dur: 0.24 },
    { t: 4.8, inst: 'perc', type: 'crash', vel: 0.65, dur: 1.5, hp: 4200, seed: 1201 },
    { t: 6.0, inst: 'perc', type: 'swell', dur: 1.0, vel: 0.55, f0: 1800, f1: 7600, tail: 0.06 },
    { t: 7.0, inst: 'perc', type: 'riser', dur: 1.0, vel: 0.55, f0: 260, f1: 5200 },
    { t: 8.1, inst: 'perc', type: 'gong', vel: 0.55, dur: 2.0 },
  ],
};

/* ====================================================================== */
/*  Offline render                                                         */
/* ====================================================================== */

/**
 * @param {object} o
 * @param {'full'|'loop'|'impact'|'etude'} [o.mode]
 * @param {boolean} [o.reduceMotion]
 * @param {number} [o.sampleRate]
 * @param {number} [o.tail] seconds of ring-out after the last scheduled sound
 * @param {number} [o.loops] idle-loop iterations included in `full` / `loop`
 * @param {number} [o.volume] master volume written to the export
 * @param {string|null} [o.solo] mute every instrument except this family
 * @param {string} [o.instrument] etude instrument (mode = 'etude')
 */
export async function renderOffline({
  mode = 'full',
  reduceMotion = false,
  sampleRate = 44100,
  tail = 4.5,
  loops = 2,
  volume = 1.0,
  solo = null,
  instrument = 'strings',
  bypassDynamics = false,
} = {}) {
  if (typeof OfflineAudioContext === 'undefined') throw new Error('OfflineAudioContext is not available');
  const beat = buildSchedule(reduceMotion).beat;
  const arr = buildArrangement(beat, { reduceMotion });
  const start = 0.1;
  let duration;
  if (mode === 'full') duration = start + arr.loop.start + loops * arr.loop.length + tail;
  else if (mode === 'loop') duration = start + loops * arr.loop.length + tail;
  else if (mode === 'impact') duration = start + beat.tResolve + 1.6 + tail * 0.5;
  else if (mode === 'etude') duration = start + ETUDE_LEN + Math.min(tail, 3.0);
  else throw new Error(`unknown render mode: ${mode}`);

  const frames = Math.ceil(duration * sampleRate);
  const ctx = new OfflineAudioContext(2, frames, sampleRate);
  const engine = new AudioEngine({ volume });
  engine.attachOffline(ctx, { volume, destination: ctx.destination });
  engine.noVoiceCap = true;

  if (bypassDynamics) {
    // Diagnostic path: tap the mix bus directly, before compressor/limiter.
    engine.master.master.disconnect();
    engine.master.input.connect(ctx.destination);
  }

  if (solo) {
    for (const name of Object.keys(engine.musicIn)) {
      const keep = name === solo;
      engine.musicIn[name].gain.value = keep ? engine.musicIn[name].gain.value : 0;
      engine.fxIn[name].gain.value = keep ? engine.fxIn[name].gain.value : 0;
    }
  }

  if (mode === 'full' || mode === 'impact') {
    for (const c of arr.cues) {
      if (mode === 'impact' && (c.t < beat.tGather || c.t >= beat.tSettled)) continue;
      engine.trigger(c, start + c.t);
    }
    const impactData = {
      silenceAt: beat.tImpact,
      blackoutAt: beat.tBlackout,
      silhouetteAt: beat.tSilhouette,
      overpowerAt: beat.tOverpower,
      restoreAt: beat.tRestore,
      revealAt: beat.tReveal,
    };
    scheduleImpactSequence(
      engine,
      impactData,
      start + beat.tImpact + IMPACT_LEAD,
      reduceMotion,
      beat.tResolve - beat.tReveal,
      1,
    );
    scheduleRevealShimmer(engine, start + beat.tReveal + 0.012, reduceMotion);
    scheduleLights(engine, start + beat.tLights + LIGHTS_LEAD, beat.lightsDur, reduceMotion);
  }

  if (mode === 'full' || mode === 'loop') {
    const loopBase = mode === 'full' ? start + arr.loop.start : start;
    for (let k = 0; k < loops; k++) {
      for (const c of arr.loop.cues) engine.trigger(c, loopBase + k * arr.loop.length + c.t);
    }
  }

  if (mode === 'etude') {
    const cues = ETUDES[instrument];
    if (!cues) throw new Error(`unknown etude instrument: ${instrument}`);
    for (const c of cues) engine.trigger({ bus: 'music', ...c }, start + c.t);
  }

  const buffer = await ctx.startRendering();
  const wav = encodeWav16(buffer);
  const stats = measure(buffer);
  return {
    wav,
    mode,
    reduceMotion,
    instrument: mode === 'etude' ? instrument : null,
    solo,
    sampleRate,
    duration,
    frames,
    loops,
    start,
    sections: {
      tGather: start + beat.tGather,
      tImpact: start + beat.tImpact,
      tReveal: start + beat.tReveal,
      tLights: start + beat.tLights,
      tResolve: start + beat.tResolve,
      tSettled: start + beat.tSettled,
      codaEnd: start + arr.codaEnd,
      loopStart: start + arr.loop.start,
      loopLen: arr.loop.length,
    },
    ...stats,
  };
}

/* ====================================================================== */
/*  WAV encoding (16-bit PCM, stereo, TPDF dither)                         */
/* ====================================================================== */

export function encodeWav16(buffer) {
  const channels = buffer.numberOfChannels;
  const frames = buffer.length;
  const sr = buffer.sampleRate;
  const bytesPerSample = 2;
  const blockAlign = channels * bytesPerSample;
  const dataSize = frames * blockAlign;
  const out = new ArrayBuffer(44 + dataSize);
  const view = new DataView(out);
  const writeStr = (off, s) => {
    for (let i = 0; i < s.length; i++) view.setUint8(off + i, s.charCodeAt(i));
  };
  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, channels, true);
  view.setUint32(24, sr, true);
  view.setUint32(28, sr * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  const chans = [];
  for (let c = 0; c < channels; c++) chans.push(buffer.getChannelData(c));
  let seed = 0x9e3779b9;
  const rnd = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  let off = 44;
  for (let i = 0; i < frames; i++) {
    for (let c = 0; c < channels; c++) {
      const x = chans[c][i];
      // TPDF dither (±0.5 LSB triangular) for a cleaner quiet tail.
      const d = (rnd() - rnd()) / 65536;
      let s = Math.round((x + d) * 32767);
      if (s > 32767) s = 32767;
      else if (s < -32768) s = -32768;
      view.setInt16(off, s, true);
      off += 2;
    }
  }
  return out;
}

export function measure(buffer) {
  let peak = 0;
  let sum = 0;
  let n = 0;
  for (let c = 0; c < buffer.numberOfChannels; c++) {
    const d = buffer.getChannelData(c);
    for (let i = 0; i < d.length; i++) {
      const v = d[i];
      const a = v < 0 ? -v : v;
      if (a > peak) peak = a;
      sum += v * v;
      n++;
    }
  }
  return {
    peak: +peak.toFixed(4),
    peakDb: +(20 * Math.log10(Math.max(1e-6, peak))).toFixed(2),
    rms: +Math.sqrt(sum / Math.max(1, n)).toFixed(4),
  };
}
