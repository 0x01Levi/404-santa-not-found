import { Voice, midiToFreq, osc, gain, panner, noiseSource, clamp, lerp } from './shared.js';
import { highpass } from '../effects/filters.js';

/**
 * Piano — additive synthesis. Each note is a stack of slightly inharmonic
 * sine partials with a fast attack, per-partial exponential decay (upper
 * partials die sooner, like real strings), a short hammer-noise transient and
 * velocity-dependent brightness. Higher registers decay faster.
 */
export class PianoInstrument {
  constructor(ctx) {
    this.ctx = ctx;
  }

  play({ out, midi, t, dur = 1, vel = 0.6, pan = 0 }) {
    const ctx = this.ctx;
    const f = midiToFreq(midi);
    const v = clamp(vel, 0.03, 1.15);
    const nodes = [];
    const sources = [];
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    nodes.push(vout, p);

    // Register: 0 = deep bass, 1 = high treble.
    const reg = clamp((midi - 36) / 60, 0, 1);
    const t60 = lerp(3.6, 0.95, reg);
    // A note rings for at least a little while after its nominal duration.
    const ring = clamp(Math.max(dur * 1.7, 0.5), 0.5, t60);
    const bright = lerp(0.3, 0.85, v);
    const nPartials = reg > 0.62 ? 4 : reg > 0.3 ? 5 : 6;
    const B = 0.00022 * Math.pow(2, (midi - 48) / 16); // inharmonicity

    for (let k = 1; k <= nPartials; k++) {
      const ratio = k * Math.sqrt(1 + B * k * k);
      const fk = f * ratio;
      if (fk > ctx.sampleRate * 0.42) break;
      const amp = Math.pow(k, -lerp(1.8, 1.15, bright)) * (k === 1 ? 1 : lerp(0.3, 1, bright));
      const tau = ring / (k === 1 ? 3.1 : 2.1 + k * 0.85);
      const o = osc(ctx, fk, 'sine');
      const og = gain(ctx, 0);
      o.connect(og);
      og.connect(vout);
      const pk = amp * (k === 1 ? 0.6 : 0.34) * Math.pow(v, 1.25);
      const atk = 0.0035 + 0.0012 * k;
      og.gain.setValueAtTime(0, t);
      og.gain.linearRampToValueAtTime(Math.max(0.0002, pk), t + atk);
      og.gain.setTargetAtTime(0, t + atk, tau);
      o.start(t);
      o.stop(t + ring + 0.42);
      nodes.push(o, og);
      sources.push(o);
    }

    // Hammer / felt noise transient.
    const n = noiseSource(ctx, { seconds: 0.25, seed: 700 + (midi % 17) });
    const hp = highpass(ctx, clamp(f * 2.2, 1100, 5200), 0.8);
    const ng = gain(ctx, 0);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.05 * v, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.0004, t + 0.032);
    n.start(t, 0.04);
    n.stop(t + 0.05);
    nodes.push(n, hp, ng);
    sources.push(n);

    // Voice-level tail fade (keeps the release clean and click-free).
    const endTime = t + ring + 0.38;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + ring);
    vout.gain.linearRampToValueAtTime(0, endTime);
    for (const s of sources) {
      try {
        s.stop(endTime + 0.02);
      } catch {
        /* ignore */
      }
    }
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }
}
