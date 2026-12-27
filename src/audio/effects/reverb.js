import { mulberry32 } from '../../core/utils.js';

/**
 * Procedural hall reverb: a stereo impulse response generated from seeded
 * noise (sparse early reflections + a damped, exponentially decaying diffuse
 * tail). No external impulse-response files are used.
 */
export function makeImpulseResponse(
  ctx,
  { seconds = 3.4, t60 = 2.7, preDelay = 0.022, damp = 0.6, seed = 404, early = 8 } = {},
) {
  const sr = ctx.sampleRate;
  const len = Math.max(1, Math.floor(sr * seconds));
  const buf = ctx.createBuffer(2, len, sr);
  const pre = Math.min(len - 1, Math.floor(preDelay * sr));

  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    const rand = mulberry32(seed + ch * 977);

    // Sparse early reflections in the first ~90 ms (hall walls).
    for (let k = 0; k < early; k++) {
      const dt = 0.012 + rand() * 0.05 + k * 0.0065;
      const idx = Math.min(len - 1, pre + Math.floor(dt * sr));
      const sign = k % 2 ? -1 : 1;
      d[idx] += sign * Math.pow(0.6, k) * (0.42 + rand() * 0.3);
    }

    // Diffuse tail: low-passed noise with a time-varying cutoff (warm hall)
    // and a -60 dB envelope at t60.
    let lp = 0;
    let lp2 = 0;
    const tail = len - pre;
    const inv = 1 / sr;
    for (let i = 0; i < tail; i++) {
      const tt = i * inv;
      const env = Math.exp((-6.9078 * tt) / t60) * Math.min(1, tt / 0.014);
      const n = rand() * 2 - 1;
      const coef = damp * Math.exp(-tt * 0.85) + 0.055;
      lp += (n - lp) * coef;
      lp2 += (lp - lp2) * coef;
      d[pre + i] += lp2 * env * 1.5;
    }
  }

  // Normalise the impulse response to unit energy per channel so a send gain
  // of 1 produces a wet signal roughly as loud as the dry signal. The
  // convolver is created with `normalize = false`, so the IR itself must carry
  // the right scale (a raw noise tail would otherwise add ~35 dB of gain).
  let energy = 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) energy += d[i] * d[i];
  }
  const scale = 0.9 / Math.sqrt(Math.max(1e-12, energy / 2));
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] *= scale;
  }
  return buf;
}

/**
 * Create a convolver + its input send and return gain.
 * The caller decides where the return goes (music bus vs. fx bus).
 */
export function createReverb(ctx, options = {}) {
  const convolver = ctx.createConvolver();
  convolver.normalize = false;
  convolver.buffer = makeImpulseResponse(ctx, options);
  const send = ctx.createGain();
  send.gain.value = 1;
  const ret = ctx.createGain();
  ret.gain.value = 1;
  send.connect(convolver);
  convolver.connect(ret);
  return { send, convolver, ret };
}
