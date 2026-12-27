import { Voice, midiToFreq, osc, gain, panner, adsrEnv, pluckEnv, clamp } from './shared.js';
import { lowpass } from '../effects/filters.js';

/**
 * Brass — sawtooth stacks through a resonant low-pass whose cutoff opens with
 * the attack (the classic "brass" filter swell), with gradual amplitude
 * attacks and a touch of delayed vibrato on long notes.
 *
 *   horn     mellow, slow attack (pads / swells)
 *   trumpet  brighter, faster attack (fanfares, melody doubling)
 *   low      trombone / tuba weight for roots
 *   stab     very short accented burst for the impact hits
 */
const BRASS_TYPES = {
  horn: { cut: 1450, a: 0.09, d: 0.22, s: 0.86, r: 0.28, q: 0.85, peak: 0.25 },
  trumpet: { cut: 3100, a: 0.045, d: 0.18, s: 0.84, r: 0.2, q: 1.1, peak: 0.22 },
  low: { cut: 1050, a: 0.07, d: 0.24, s: 0.88, r: 0.3, q: 0.9, peak: 0.27 },
  stab: { cut: 2600, a: 0.01, d: 0.16, s: 0.2, r: 0.14, q: 1.2, peak: 0.26 },
};

export class BrassInstrument {
  constructor(ctx) {
    this.ctx = ctx;
  }

  play({ out, midi, t, dur = 1, vel = 0.6, type = 'horn', pan = 0, cutoff, vibrato = 0.8 }) {
    const ctx = this.ctx;
    const cfg = BRASS_TYPES[type] || BRASS_TYPES.horn;
    const f = midiToFreq(midi);
    const v = clamp(vel, 0.03, 1.2);
    const nodes = [];
    const sources = [];
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    nodes.push(vout, p);

    const target = Math.min(8200, (cutoff ?? cfg.cut) * (0.62 + 0.5 * v));
    const lp = lowpass(ctx, Math.max(160, target * 0.32), cfg.q);
    lp.connect(vout);
    nodes.push(lp);
    const openT = type === 'stab' ? 0.014 : Math.max(0.03, cfg.a * 0.9 + 0.03);
    lp.frequency.setValueAtTime(Math.max(160, target * 0.3), t);
    lp.frequency.linearRampToValueAtTime(target, t + openT);
    lp.frequency.setTargetAtTime(target * 0.7, t + openT + 0.02, 0.32);

    const isStab = type === 'stab';
    const o1 = osc(ctx, f, 'sawtooth', -5);
    const o2 = osc(ctx, f, 'sawtooth', 6);
    const g1 = gain(ctx, 0.46);
    const g2 = gain(ctx, 0.4);
    o1.connect(g1);
    o2.connect(g2);
    g1.connect(lp);
    g2.connect(lp);
    nodes.push(o1, o2, g1, g2);
    sources.push(o1, o2);

    // Low brass gets a sine sub-octave for weight.
    if (type === 'low' || midi < 55) {
      const sub = osc(ctx, f * 0.5, 'sine');
      const sg = gain(ctx, 0.26);
      sub.connect(sg);
      sg.connect(vout);
      nodes.push(sub, sg);
      sources.push(sub);
    }

    if (!isStab && vibrato > 0 && dur > 0.45) {
      const lfo = osc(ctx, 4.7 + (midi % 4) * 0.15, 'sine');
      const depth = gain(ctx, 0);
      lfo.connect(depth);
      depth.connect(o1.detune);
      depth.connect(o2.detune);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(4.5 * vibrato, t + Math.min(0.6, dur * 0.7));
      nodes.push(lfo, depth);
      sources.push(lfo);
    }

    const peak = cfg.peak * Math.pow(v, 1.18);
    let endTime;
    if (isStab) {
      endTime = pluckEnv(vout.gain, t, { a: 0.01, d: 0.2, s: 0.18, peak, dur: Math.max(0.14, dur), r: 0.14 });
    } else {
      endTime = adsrEnv(vout.gain, t, { a: cfg.a, d: cfg.d, s: cfg.s, r: cfg.r, peak, dur });
    }
    for (const o of sources) {
      o.start(t);
      o.stop(endTime + 0.03);
    }
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }
}
