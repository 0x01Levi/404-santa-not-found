import { Voice, midiToFreq, osc, gain, panner, adsrEnv, noiseSource, clamp } from './shared.js';
import { formantBank, highpass } from '../effects/filters.js';

/**
 * Choir — sine + triangle + softly detuned sawtooth voices pushed through a
 * parallel vowel-formant bank, with a breath-noise layer, slow attack/release
 * and a gentle delayed vibrato. Vowels: a, o, u, e, m (hum).
 */
export class ChoirInstrument {
  constructor(ctx) {
    this.ctx = ctx;
  }

  play({
    out,
    midi,
    t,
    dur = 1,
    vel = 0.5,
    vowel = 'a',
    pan = 0,
    attack = 0.28,
    release = 0.42,
    brightness = 1,
    vibrato = 1,
  }) {
    const ctx = this.ctx;
    const f = midiToFreq(midi);
    const v = clamp(vel, 0.03, 1.1);
    const nodes = [];
    const sources = [];
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    nodes.push(vout, p);

    const bank = formantBank(ctx, vowel, vout, 1.35 * brightness);
    nodes.push(...bank.nodes);

    // Fundamental body (sine) straight to the voice output.
    const body = osc(ctx, f, 'sine');
    const bodyG = gain(ctx, 0.2);
    body.connect(bodyG);
    bodyG.connect(vout);
    nodes.push(body, bodyG);
    sources.push(body);

    // Vocal-source oscillators into the formant bank.
    const oA = osc(ctx, f, 'sawtooth', -7);
    const oB = osc(ctx, f, 'sawtooth', 8);
    const oT = osc(ctx, f, 'triangle');
    const gA = gain(ctx, 0.2);
    const gB = gain(ctx, 0.2);
    const gT = gain(ctx, 0.36);
    oA.connect(gA);
    oB.connect(gB);
    oT.connect(gT);
    gA.connect(bank.input);
    gB.connect(bank.input);
    gT.connect(bank.input);
    nodes.push(oA, oB, oT, gA, gB, gT);
    sources.push(oA, oB, oT);

    // Sub-octave triangle for lower voices.
    if (midi < 58) {
      const sub = osc(ctx, f * 0.5, 'triangle');
      const sg = gain(ctx, 0.16);
      sub.connect(sg);
      sg.connect(bank.input);
      nodes.push(sub, sg);
      sources.push(sub);
    }

    // Breath noise: high-passed, low level.
    const breath = noiseSource(ctx, { seconds: 2, seed: 55 + (midi % 7) });
    breath.loop = true;
    const hp = highpass(ctx, 1400, 0.6);
    const bg = gain(ctx, 0.05 * (0.6 + 0.6 * v));
    breath.connect(hp);
    hp.connect(bg);
    bg.connect(bank.input);
    nodes.push(breath, hp, bg);
    sources.push(breath);

    // Delayed vibrato shared by the three pitched sources.
    if (vibrato > 0 && dur > 0.4) {
      const lfo = osc(ctx, 4.6 + (midi % 4) * 0.16, 'sine');
      const depth = gain(ctx, 0);
      lfo.connect(depth);
      depth.connect(oA.detune);
      depth.connect(oB.detune);
      depth.connect(oT.detune);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(7.5 * vibrato, t + Math.min(0.8, Math.max(0.25, dur * 0.7)));
      nodes.push(lfo, depth);
      sources.push(lfo);
    }

    const peak = 0.34 * Math.pow(v, 1.15);
    const endTime = adsrEnv(vout.gain, t, { a: attack, d: 0.35, s: 0.86, r: release, peak, dur });
    for (const o of sources) {
      o.start(t);
      o.stop(endTime + 0.03);
    }
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }
}
