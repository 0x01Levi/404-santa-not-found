/**
 * Filter helpers shared by the instruments: plain biquads and a parallel
 * vowel-formant bank used by the choir.
 */

export function lowpass(ctx, freq = 2000, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

export function highpass(ctx, freq = 200, q = 0.7) {
  const f = ctx.createBiquadFilter();
  f.type = 'highpass';
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

export function bandpass(ctx, freq = 1000, q = 1) {
  const f = ctx.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  return f;
}

export function peaking(ctx, freq = 1000, gainDb = 0, q = 1) {
  const f = ctx.createBiquadFilter();
  f.type = 'peaking';
  f.frequency.value = freq;
  f.gain.value = gainDb;
  f.Q.value = q;
  return f;
}

/**
 * Vowel formant tables: [frequency Hz, relative gain, Q].
 * Approximate sung-vowel resonances — enough to give the choir a vocal colour
 * without any samples.
 */
export const VOWELS = {
  a: [
    [800, 1.0, 6],
    [1150, 0.55, 8],
    [2900, 0.24, 11],
  ],
  o: [
    [460, 1.0, 6],
    [820, 0.45, 8],
    [2830, 0.14, 11],
  ],
  u: [
    [330, 1.0, 6],
    [720, 0.36, 8],
    [2500, 0.1, 11],
  ],
  e: [
    [420, 1.0, 6],
    [1700, 0.5, 9],
    [2600, 0.22, 11],
  ],
  m: [
    [260, 1.0, 5],
    [600, 0.22, 7],
    [1900, 0.05, 9],
  ],
};

/**
 * Build a parallel formant bank. The returned object exposes `input` (connect
 * oscillator mix here) and `nodes` (every created node, for voice cleanup).
 *
 * @param {BaseAudioContext} ctx
 * @param {string} vowel key of VOWELS
 * @param {AudioNode} out destination
 * @param {number} wet overall formant level
 */
export function formantBank(ctx, vowel, out, wet = 1) {
  const table = VOWELS[vowel] || VOWELS.a;
  const input = ctx.createGain();
  input.gain.value = 1;
  const nodes = [input];
  for (let i = 0; i < table.length; i++) {
    const [freq, g, q] = table[i];
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const vg = ctx.createGain();
    vg.gain.value = g * wet;
    input.connect(bp);
    bp.connect(vg);
    vg.connect(out);
    nodes.push(bp, vg);
  }
  return { input, nodes };
}
