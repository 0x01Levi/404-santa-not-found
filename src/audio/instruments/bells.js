import { Voice, midiToFreq, osc, gain, panner, noiseSource, clamp } from './shared.js';
import { bandpass, highpass, peaking } from '../effects/filters.js';

/**
 * Bells, celesta and sleigh bells — inharmonic partial stacks with a bright
 * attack transient, independent partial decay times and long tails. Sleigh
 * bells are clusters of band-passed noise bursts.
 */
const BELL_TYPES = {
  celesta: { ratios: [1, 2.76, 5.4, 8.93], amps: [1, 0.3, 0.13, 0.055], t60: 1.75, atk: 0.003 },
  glock: { ratios: [1, 2.76, 5.4, 8.93], amps: [1, 0.42, 0.2, 0.09], t60: 2.4, atk: 0.002 },
  chime: { ratios: [1, 2.0, 3.01, 4.2, 5.43], amps: [1, 0.34, 0.2, 0.1, 0.05], t60: 2.7, atk: 0.004 },
  tubular: {
    ratios: [0.5, 1, 1.183, 1.506, 2.0, 2.514, 2.662, 3.011],
    amps: [0.32, 1, 0.55, 0.34, 0.28, 0.18, 0.13, 0.09],
    t60: 3.6,
    atk: 0.006,
  },
  musicbox: { ratios: [1, 3.0, 6.2], amps: [1, 0.2, 0.07], t60: 1.25, atk: 0.002 },
};

export class BellsInstrument {
  constructor(ctx) {
    this.ctx = ctx;
  }

  /** Pitched bell / celesta note. */
  play({ out, midi, t, vel = 0.5, pan = 0, type = 'celesta', ring, brightness = 1 }) {
    const ctx = this.ctx;
    const cfg = BELL_TYPES[type] || BELL_TYPES.celesta;
    const f = midiToFreq(midi);
    const v = clamp(vel, 0.02, 1.1);
    const r = ring ?? cfg.t60;
    const nodes = [];
    const sources = [];
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    nodes.push(vout, p);

    const limit = ctx.sampleRate * 0.42;
    for (let i = 0; i < cfg.ratios.length; i++) {
      const fk = f * cfg.ratios[i];
      if (fk > limit) break;
      const amp = cfg.amps[i] * (i === 0 ? 1 : brightness);
      const tau = r / (2.7 + i * 1.5);
      const o = osc(ctx, fk, 'sine');
      const og = gain(ctx, 0);
      o.connect(og);
      og.connect(vout);
      o.start(t);
      const pk = amp * 0.34 * Math.pow(v, 1.2);
      og.gain.setValueAtTime(0, t);
      og.gain.linearRampToValueAtTime(Math.max(0.0002, pk), t + cfg.atk + i * 0.0006);
      og.gain.setTargetAtTime(0, t + cfg.atk + i * 0.0006, tau);
      nodes.push(o, og);
      sources.push(o);
    }

    // Bright strike transient: a very short high-passed noise ping.
    const n = noiseSource(ctx, { seconds: 0.2, seed: 911 + (midi % 13) });
    const hp = highpass(ctx, clamp(f * 4, 2500, 7500), 0.7);
    const ng = gain(ctx, 0);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.045 * v, t + 0.0015);
    ng.gain.exponentialRampToValueAtTime(0.0003, t + 0.022);
    n.start(t, 0.03);
    n.stop(t + 0.035);
    nodes.push(n, hp, ng);
    sources.push(n);

    const endTime = t + r * 1.12 + 0.3;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + r * 0.95);
    vout.gain.linearRampToValueAtTime(0, endTime);
    for (const o of sources) {
      try {
        o.stop(endTime + 0.02);
      } catch {
        /* already scheduled */
      }
    }
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }

  /** Sleigh-bell jingle: several tiny band-passed noise bursts. */
  sleigh({ out, t, vel = 0.4, pan = 0, dur = 0.24, seed = 5 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.02, 1.1);
    const nodes = [];
    const sources = [];
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    nodes.push(vout, p);

    const bursts = 5;
    const span = Math.min(dur, 0.26);
    for (let k = 0; k < bursts; k++) {
      const bt = t + (k / bursts) * span + (k % 2) * 0.008;
      const n = noiseSource(ctx, { seconds: 0.4, seed: seed * 37 + k * 11 });
      const bp = bandpass(ctx, 4200 + ((k * 7 + seed * 3) % 5) * 520, 2.2);
      const hp = highpass(ctx, 3000, 0.7);
      const g = gain(ctx, 0);
      n.connect(bp);
      bp.connect(hp);
      hp.connect(g);
      g.connect(vout);
      const pk = (0.16 + 0.05 * ((k * 3 + seed) % 4) / 3) * v;
      const dec = 0.035 + 0.012 * (k % 3);
      g.gain.setValueAtTime(0, bt);
      g.gain.linearRampToValueAtTime(pk, bt + 0.0025);
      g.gain.exponentialRampToValueAtTime(0.0004, bt + dec);
      n.start(bt, (k * 0.07 + 0.02) % 0.3);
      n.stop(bt + dec + 0.02);
      nodes.push(n, bp, hp, g);
      sources.push(n);
    }
    // A faint bright sparkle layer over the jingle.
    const hi = osc(ctx, 5600 + (seed % 3) * 420, 'sine');
    const hg = gain(ctx, 0);
    hi.connect(hg);
    hg.connect(vout);
    hg.gain.setValueAtTime(0, t);
    hg.gain.linearRampToValueAtTime(0.025 * v, t + 0.004);
    hg.gain.setTargetAtTime(0, t + 0.006, 0.06);
    hi.start(t);
    hi.stop(t + span + 0.35);
    nodes.push(hi, hg);
    sources.push(hi);

    const endTime = t + span + 0.36;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, endTime - 0.2);
    vout.gain.linearRampToValueAtTime(0, endTime);
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }
}

// Re-export for engines that only need the peaking filter for sparkle shaping.
export { peaking };
