import { Voice, midiToFreq, osc, gain, panner, noiseSource, clamp } from './shared.js';
import { lowpass, highpass, bandpass, peaking } from '../effects/filters.js';

/**
 * Procedural percussion — every sound is built from noise bursts, low-frequency
 * oscillators with pitch envelopes and short transients. No samples.
 */
export class PercussionInstrument {
  constructor(ctx) {
    this.ctx = ctx;
  }

  _shell(ctx, out, pan) {
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    return { vout, nodes: [vout, p], sources: [] };
  }

  /** Tuned timpani hit: pitched low sine with a slight pitch drop + felt mallet. */
  timpani({ out, t, midi = 38, vel = 0.8, pan = 0.12, dur = 1.0 }) {
    const ctx = this.ctx;
    const f = midiToFreq(midi);
    const v = clamp(vel, 0.03, 1.25);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);

    const modes = [
      { r: 1, g: 1, tau: dur / 3.6 },
      { r: 1.5, g: 0.3, tau: dur / 5.5 },
      { r: 1.98, g: 0.14, tau: dur / 7.5 },
    ];
    for (let i = 0; i < modes.length; i++) {
      const m = modes[i];
      const o = osc(ctx, f * m.r * (i === 0 ? 1.07 : 1), 'sine');
      if (i === 0) {
        o.frequency.setValueAtTime(f * 1.07, t);
        o.frequency.exponentialRampToValueAtTime(f, t + 0.06);
      }
      const og = gain(ctx, 0);
      o.connect(og);
      og.connect(vout);
      const pk = m.g * 0.52 * Math.pow(v, 1.22);
      og.gain.setValueAtTime(0, t);
      og.gain.linearRampToValueAtTime(pk, t + 0.004);
      og.gain.setTargetAtTime(0, t + 0.006, m.tau);
      const stopAt = t + dur * 1.1 + 0.3;
      o.start(t);
      o.stop(stopAt);
      nodes.push(o, og);
      sources.push(o);
    }

    // Felt mallet thump.
    const n = noiseSource(ctx, { seconds: 0.4, seed: 401 + (midi % 7) });
    const lp = lowpass(ctx, 850, 0.8);
    const ng = gain(ctx, 0);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.34 * v, t + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.055);
    n.start(t, 0.05);
    n.stop(t + 0.07);
    nodes.push(n, lp, ng);
    sources.push(n);

    const endTime = t + dur * 1.1 + 0.28;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + dur);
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

  /** Low taiko / tom: pitched drum with a quick downward pitch bend. */
  taiko({ out, t, vel = 0.6, pan = 0, pitch = 62, dur = 0.42 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.25);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const o = osc(ctx, pitch * 1.8, 'sine');
    o.frequency.setValueAtTime(pitch * 1.8, t);
    o.frequency.exponentialRampToValueAtTime(pitch, t + 0.045);
    const og = gain(ctx, 0);
    o.connect(og);
    og.connect(vout);
    const pk = 0.5 * Math.pow(v, 1.2);
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(pk, t + 0.004);
    og.gain.setTargetAtTime(0, t + 0.008, dur / 3.4);
    o.start(t);
    o.stop(t + dur + 0.2);
    nodes.push(o, og);
    sources.push(o);

    const o2 = osc(ctx, pitch * 1.5, 'triangle');
    const o2g = gain(ctx, 0);
    o2.connect(o2g);
    o2g.connect(vout);
    o2g.gain.setValueAtTime(0, t);
    o2g.gain.linearRampToValueAtTime(0.12 * v, t + 0.004);
    o2g.gain.setTargetAtTime(0, t + 0.008, 0.045);
    o2.start(t);
    o2.stop(t + dur + 0.2);
    nodes.push(o2, o2g);
    sources.push(o2);

    const n = noiseSource(ctx, { seconds: 0.4, seed: 517 + (Math.round(pitch) % 9) });
    const lp = lowpass(ctx, 700, 0.7);
    const ng = gain(ctx, 0);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.3 * v, t + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.05);
    n.start(t, 0.04);
    n.stop(t + 0.06);
    nodes.push(n, lp, ng);
    sources.push(n);

    const endTime = t + dur + 0.18;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + dur * 0.85);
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

  /** Big orchestral bass drum. */
  bassDrum({ out, t, vel = 0.8, pan = 0, pitch = 46 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.25);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const o = osc(ctx, 132, 'sine');
    o.frequency.setValueAtTime(132, t);
    o.frequency.exponentialRampToValueAtTime(pitch, t + 0.075);
    const og = gain(ctx, 0);
    o.connect(og);
    og.connect(vout);
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(0.62 * Math.pow(v, 1.2), t + 0.004);
    og.gain.setTargetAtTime(0, t + 0.008, 0.115);
    o.start(t);
    o.stop(t + 0.95);
    nodes.push(o, og);
    sources.push(o);

    const n = noiseSource(ctx, { seconds: 0.5, seed: 611 });
    const lp = lowpass(ctx, 240, 0.7);
    const ng = gain(ctx, 0);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.36 * v, t + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0005, t + 0.085);
    n.start(t, 0.05);
    n.stop(t + 0.1);
    nodes.push(n, lp, ng);
    sources.push(n);

    const endTime = t + 0.92;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + 0.6);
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

  /** Short cinematic bass impact: sub drop + low rumble + a little harmonic grit. */
  cinematicBass({ out, t, vel = 0.9, f0 = 62, f1 = 31, dur = 0.6, pan = 0 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.3);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);

    const o = osc(ctx, f0, 'sine');
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.55);
    const og = gain(ctx, 0);
    o.connect(og);
    og.connect(vout);
    const pk = 0.6 * Math.pow(v, 1.2);
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(pk, t + 0.006);
    og.gain.setTargetAtTime(0, t + 0.01, dur / 3.2);
    o.start(t);
    o.stop(t + dur + 0.35);
    nodes.push(o, og);
    sources.push(o);

    const o2 = osc(ctx, f0 * 2, 'triangle');
    o2.frequency.setValueAtTime(f0 * 2, t);
    o2.frequency.exponentialRampToValueAtTime(f1 * 2, t + dur * 0.5);
    const o2g = gain(ctx, 0);
    o2.connect(o2g);
    o2g.connect(vout);
    o2g.gain.setValueAtTime(0, t);
    o2g.gain.linearRampToValueAtTime(0.14 * v, t + 0.006);
    o2g.gain.setTargetAtTime(0, t + 0.01, dur / 5.5);
    o2.start(t);
    o2.stop(t + dur + 0.35);
    nodes.push(o2, o2g);
    sources.push(o2);

    const n = noiseSource(ctx, { seconds: 1.2, seed: 733 });
    const lp = lowpass(ctx, 150, 0.9);
    const ng = gain(ctx, 0);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.3 * v, t + 0.012);
    ng.gain.setTargetAtTime(0, t + 0.02, dur / 4.2);
    n.start(t, 0.1);
    n.stop(t + dur + 0.3);
    nodes.push(n, lp, ng);
    sources.push(n);

    const endTime = t + dur + 0.32;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + dur * 0.8);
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

  /** Compact low-frequency tail used for the cut at blackout. */
  subDrop({ out, t, vel = 0.5, f0 = 88, f1 = 42, dur = 0.26, pan = 0 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.2);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const o = osc(ctx, f0, 'sine');
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.6);
    const og = gain(ctx, 0);
    o.connect(og);
    og.connect(vout);
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(0.42 * Math.pow(v, 1.15), t + 0.005);
    og.gain.setTargetAtTime(0, t + 0.008, dur / 3.8);
    o.start(t);
    o.stop(t + dur + 0.25);
    nodes.push(o, og);
    sources.push(o);

    const n = noiseSource(ctx, { seconds: 0.5, seed: 811 });
    const lp = lowpass(ctx, 190, 0.8);
    const ng = gain(ctx, 0);
    n.connect(lp);
    lp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.16 * v, t + 0.006);
    ng.gain.setTargetAtTime(0, t + 0.01, dur / 5);
    n.start(t, 0.05);
    n.stop(t + dur + 0.2);
    nodes.push(n, lp, ng);
    sources.push(n);

    const endTime = t + dur + 0.22;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + dur * 0.75);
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

  /** Crash cymbal: stereo high-passed noise with a metallic peak. */
  crash({ out, t, vel = 0.6, dur = 1.5, pan = 0, hp = 4200, seed = 1201 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.2);
    const nodes = [];
    const sources = [];
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    nodes.push(vout, p);

    const layers = [
      { pan: -0.45, seed, off: 0.0 },
      { pan: 0.45, seed: seed + 3, off: 0.17 },
    ];
    for (const L of layers) {
      const n = noiseSource(ctx, { seconds: 2, seed: L.seed, channels: 1 });
      const hpf = highpass(ctx, hp, 0.7);
      const pk = peaking(ctx, 6800, 5, 0.9);
      const g = gain(ctx, 0);
      const lp = panner(ctx, L.pan);
      n.connect(hpf);
      hpf.connect(pk);
      pk.connect(g);
      g.connect(lp);
      lp.connect(vout);
      const peak = 0.19 * Math.pow(v, 1.2);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.004);
      g.gain.setTargetAtTime(0, t + 0.006, dur / 4.4);
      n.start(t, L.off);
      n.stop(t + dur + 0.3);
      nodes.push(n, hpf, pk, g, lp);
      sources.push(n);
    }
    // Lower "body" noise for a fuller crash.
    const nb = noiseSource(ctx, { seconds: 1.5, seed: seed + 9 });
    const bp = bandpass(ctx, 1600, 0.6);
    const bg = gain(ctx, 0);
    nb.connect(bp);
    bp.connect(bg);
    bg.connect(vout);
    bg.gain.setValueAtTime(0, t);
    bg.gain.linearRampToValueAtTime(0.12 * v, t + 0.005);
    bg.gain.setTargetAtTime(0, t + 0.01, dur / 7);
    nb.start(t, 0.1);
    nb.stop(t + dur + 0.3);
    nodes.push(nb, bp, bg);
    sources.push(nb);

    const endTime = t + dur + 0.28;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + dur * 0.8);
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

  splash({ out, t, vel = 0.5, pan = 0 }) {
    return this.crash({ out, t, vel, dur: 0.4, pan, hp: 5200, seed: 1409 });
  }

  /**
   * Reverse-cymbal style swell that peaks at t + dur and stops quickly after.
   * Also used as the noise layer of the riser into the impact.
   */
  swell({ out, t, dur = 0.8, vel = 0.5, pan = 0, f0 = 2200, f1 = 7600, seed = 1601, tail = 0.06 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.2);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const n = noiseSource(ctx, { seconds: 2, seed });
    const hp = highpass(ctx, f0, 0.7);
    const pk = peaking(ctx, 6000, 4, 0.9);
    const g = gain(ctx, 0);
    hp.frequency.setValueAtTime(f0, t);
    hp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    n.connect(hp);
    hp.connect(pk);
    pk.connect(g);
    g.connect(vout);
    const peak = 0.24 * Math.pow(v, 1.2);
    g.gain.setValueAtTime(0.0006, t);
    g.gain.exponentialRampToValueAtTime(peak, t + Math.max(0.05, dur));
    g.gain.linearRampToValueAtTime(0, t + dur + tail);
    n.start(t, 0.02);
    n.stop(t + dur + tail + 0.05);
    nodes.push(n, hp, pk, g);
    sources.push(n);
    const endTime = t + dur + tail + 0.04;
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }

  /** Noise + pitch-sweep riser that builds into the impact and cuts hard. */
  riser({ out, t, dur = 1.0, vel = 0.6, pan = 0, f0 = 260, f1 = 5200, seed = 1709 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.2);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const n = noiseSource(ctx, { seconds: 2, seed });
    const bp = bandpass(ctx, f0, 1.5);
    const g = gain(ctx, 0);
    bp.frequency.setValueAtTime(f0, t);
    bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
    n.connect(bp);
    bp.connect(g);
    g.connect(vout);
    const peak = 0.2 * Math.pow(v, 1.2);
    g.gain.setValueAtTime(0.0005, t);
    g.gain.exponentialRampToValueAtTime(peak, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 0.035);
    n.start(t, 0.05);
    n.stop(t + dur + 0.06);
    nodes.push(n, bp, g);
    sources.push(n);

    // Tonal layer: a low saw sweeping upward through a low-pass.
    const o = osc(ctx, 82, 'sawtooth');
    const lp = lowpass(ctx, 600, 1.1);
    const og = gain(ctx, 0);
    o.frequency.setValueAtTime(82, t);
    o.frequency.exponentialRampToValueAtTime(220, t + dur);
    lp.frequency.setValueAtTime(300, t);
    lp.frequency.exponentialRampToValueAtTime(2600, t + dur);
    o.connect(lp);
    lp.connect(og);
    og.connect(vout);
    og.gain.setValueAtTime(0.0005, t);
    og.gain.exponentialRampToValueAtTime(0.11 * v, t + dur);
    og.gain.linearRampToValueAtTime(0, t + dur + 0.03);
    o.start(t);
    o.stop(t + dur + 0.06);
    nodes.push(o, lp, og);
    sources.push(o);

    const endTime = t + dur + 0.05;
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }

  /** Tiny clock / woodblock tick for the opening hush. */
  tick({ out, t, vel = 0.5, pan = 0, pitch = 1850, seed = 1801 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.1);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const o = osc(ctx, pitch, 'sine');
    const og = gain(ctx, 0);
    o.connect(og);
    og.connect(vout);
    og.gain.setValueAtTime(0, t);
    og.gain.linearRampToValueAtTime(0.11 * v, t + 0.0015);
    og.gain.exponentialRampToValueAtTime(0.0004, t + 0.024);
    o.start(t);
    o.stop(t + 0.04);
    nodes.push(o, og);
    sources.push(o);

    const n = noiseSource(ctx, { seconds: 0.3, seed });
    const bp = bandpass(ctx, pitch * 1.4, 3.5);
    const ng = gain(ctx, 0);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.09 * v, t + 0.001);
    ng.gain.exponentialRampToValueAtTime(0.0003, t + 0.014);
    n.start(t, 0.05);
    n.stop(t + 0.03);
    nodes.push(n, bp, ng);
    sources.push(n);

    const endTime = t + 0.06;
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }

  /** Sharp metallic transient: inharmonic partial cluster + bright noise burst. */
  metalHit({ out, t, vel = 0.8, pan = 0.16, bright = 1, dur = 0.22 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.25);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const base = [1830, 2410, 3270, 4130, 5290, 6710, 8050];
    const rand = mulberry(seedFrom(vel, t));
    for (let i = 0; i < base.length; i++) {
      const fk = base[i] * (1 + (rand() - 0.5) * 0.035) * (0.94 + bright * 0.08);
      if (fk > ctx.sampleRate * 0.42) break;
      const o = osc(ctx, fk, i % 2 ? 'sine' : 'square');
      const hp = highpass(ctx, 1200, 0.7);
      const g = gain(ctx, 0);
      o.connect(hp);
      hp.connect(g);
      g.connect(vout);
      const dec = dur * (0.22 + 0.1 * (base.length - i));
      const pk = (0.05 + 0.025 * ((i * 5) % 3)) * v;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(pk, t + 0.0015);
      g.gain.exponentialRampToValueAtTime(0.0003, t + dec);
      o.start(t);
      o.stop(t + dec + 0.03);
      nodes.push(o, hp, g);
      sources.push(o);
    }
    const n = noiseSource(ctx, { seconds: 0.4, seed: 1907 });
    const hp = highpass(ctx, 5200, 0.7);
    const ng = gain(ctx, 0);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.3 * v, t + 0.0015);
    ng.gain.exponentialRampToValueAtTime(0.0004, t + 0.04);
    n.start(t, 0.06);
    n.stop(t + 0.055);
    nodes.push(n, hp, ng);
    sources.push(n);

    const endTime = t + dur + 0.1;
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }

  /** Low tam-tam / gong shimmer for the reveal. */
  gong({ out, t, vel = 0.5, dur = 2.4, pan = 0 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.2);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const partials = [98, 146.8, 196, 261.6, 329.6, 418.5, 523.2, 654, 784, 987, 1318];
    for (let i = 0; i < partials.length; i++) {
      const fk = partials[i] * (1 + ((i * 37) % 11 - 5) * 0.002);
      const o = osc(ctx, fk, 'sine');
      const g = gain(ctx, 0);
      o.connect(g);
      g.connect(vout);
      const pk = (0.2 / (1 + i * 0.35)) * v;
      const tau = dur / (2.6 + i * 0.55);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(pk, t + 0.018 + i * 0.004);
      g.gain.setTargetAtTime(0, t + 0.03, tau);
      o.start(t);
      o.stop(t + dur + 0.3);
      nodes.push(o, g);
      sources.push(o);
    }
    const n = noiseSource(ctx, { seconds: 2, seed: 2011 });
    const hp = highpass(ctx, 2800, 0.6);
    const ng = gain(ctx, 0);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.09 * v, t + 0.05);
    ng.gain.setTargetAtTime(0, t + 0.08, dur / 4.5);
    n.start(t, 0.03);
    n.stop(t + dur + 0.3);
    nodes.push(n, hp, ng);
    sources.push(n);

    const endTime = t + dur + 0.28;
    vout.gain.setValueAtTime(1, t);
    vout.gain.setValueAtTime(1, t + dur * 0.7);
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

  /**
   * Terminal rejection blip: a short bit-crushed two-step descending buzz
   * (root, then a tritone below, each with a power-starved pitch droop), a
   * tiny low thunk and a crackle of static. `variant` 0..2 walks the root down
   * a semitone per failed boot check so the errors audibly sag.
   */
  errorDeny({ out, t, vel = 0.6, pan = 0, variant = 0, seed = 3101 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.2);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const k = ((Math.round(variant) % 3) + 3) % 3;
    const roots = [392.0, 369.99, 349.23]; // G4, F#4, F4
    const lows = [277.18, 261.63, 246.94]; // tritone below each root
    const endTime = t + 0.42;

    // Bit-crushed buzz bus: square + octave-down saw, band-limited so it
    // reads as a small CRT speaker instead of a harsh alarm.
    const bus = gain(ctx, 1);
    const tone = lowpass(ctx, 1750, 1.4);
    bus.connect(tone);
    tone.connect(vout);
    nodes.push(bus, tone);

    const blips = [
      { at: 0, f: roots[k], dur: 0.092, pk: 0.32 },
      { at: 0.108, f: lows[k], dur: 0.175, pk: 0.38 },
    ];
    for (const b of blips) {
      const t0 = t + b.at;
      const g = gain(ctx, 0);
      const o1 = osc(ctx, b.f, 'square');
      const o2 = osc(ctx, b.f * 0.5, 'sawtooth', 7);
      const og1 = gain(ctx, 0.55);
      const og2 = gain(ctx, 0.3);
      o1.frequency.setValueAtTime(b.f, t0);
      o1.frequency.linearRampToValueAtTime(b.f * 0.93, t0 + b.dur);
      o2.frequency.setValueAtTime(b.f * 0.5, t0);
      o2.frequency.linearRampToValueAtTime(b.f * 0.5 * 0.93, t0 + b.dur);
      o1.connect(og1);
      og1.connect(g);
      o2.connect(og2);
      og2.connect(g);
      g.connect(bus);
      g.gain.setValueAtTime(0, t0);
      g.gain.linearRampToValueAtTime(b.pk * v, t0 + 0.004);
      g.gain.setValueAtTime(b.pk * v * 0.86, t0 + b.dur - 0.028);
      g.gain.linearRampToValueAtTime(0, t0 + b.dur);
      g.gain.setValueAtTime(0, t0 + b.dur + 0.004);
      o1.start(t0);
      o2.start(t0);
      nodes.push(g, o1, o2, og1, og2);
      sources.push(o1, o2);
    }

    // Low thunk under the first blip: the terminal's power rail dipping.
    const th = osc(ctx, 128, 'sine');
    const tg = gain(ctx, 0);
    th.frequency.setValueAtTime(128, t);
    th.frequency.exponentialRampToValueAtTime(58, t + 0.16);
    th.connect(tg);
    tg.connect(vout);
    tg.gain.setValueAtTime(0, t);
    tg.gain.linearRampToValueAtTime(0.42 * v, t + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.0008, t + 0.19);
    tg.gain.setValueAtTime(0, t + 0.2);
    th.start(t);
    nodes.push(th, tg);
    sources.push(th);

    // Static crackle on both blip attacks.
    const n = noiseSource(ctx, { seconds: 0.8, seed });
    const hp = highpass(ctx, 2400, 0.8);
    const ng = gain(ctx, 0);
    n.connect(hp);
    hp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    ng.gain.linearRampToValueAtTime(0.16 * v, t + 0.002);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.052);
    ng.gain.setValueAtTime(0, t + 0.06);
    ng.gain.setValueAtTime(0.1 * v, t + 0.1);
    ng.gain.exponentialRampToValueAtTime(0.001, t + 0.185);
    ng.gain.setValueAtTime(0, t + 0.2);
    n.start(t, 0.03);
    nodes.push(n, hp, ng);
    sources.push(n);

    // The Voice leader is sources[0]; stop every source together at the end
    // (the gain envelopes have already reached exact zero before this).
    for (const s of sources) {
      try {
        s.stop(endTime + 0.02);
      } catch {
        /* ignore */
      }
    }
    return new Voice(ctx, { out: vout, nodes, sources, endTime });
  }

  /**
   * Heavier CRT corruption burst for `ERROR 404`: a stuttering detuned
   * saw/square sweep collapsing in pitch, a chopped static burst, a low
   * physical thump and one last sagging square groan to tie back to the
   * rejection blips. Oscillators + shaped noise only.
   */
  error404({ out, t, vel = 0.82, pan = 0, seed = 3404 }) {
    const ctx = this.ctx;
    const v = clamp(vel, 0.03, 1.3);
    const { vout, nodes, sources } = this._shell(ctx, out, pan);
    const endTime = t + 0.78;

    /* 1 — stuttering corrupted sweep: 880 → 96 Hz saw + tilted fifth square */
    const sweepG = gain(ctx, 0);
    const lp = lowpass(ctx, 2400, 3.2);
    lp.frequency.setValueAtTime(2600, t);
    lp.frequency.exponentialRampToValueAtTime(340, t + 0.3);
    sweepG.connect(lp);
    lp.connect(vout);

    const o1 = osc(ctx, 880, 'sawtooth');
    const o2 = osc(ctx, 1320, 'square', 11);
    o1.frequency.setValueAtTime(880, t);
    o1.frequency.exponentialRampToValueAtTime(96, t + 0.3);
    o2.frequency.setValueAtTime(1320, t);
    o2.frequency.exponentialRampToValueAtTime(141, t + 0.3);
    const o1g = gain(ctx, 0.34);
    const o2g = gain(ctx, 0.2);
    o1.connect(o1g);
    o1g.connect(sweepG);
    o2.connect(o2g);
    o2g.connect(sweepG);
    sweepG.gain.setValueAtTime(0, t);
    for (let i = 0; i < 5; i++) {
      const t0 = t + i * 0.055;
      sweepG.gain.setValueAtTime((0.7 - i * 0.085) * v, t0 + 0.001);
      sweepG.gain.setValueAtTime(0, t0 + 0.034);
    }
    sweepG.gain.setValueAtTime(0, t + 0.31);
    nodes.push(sweepG, lp, o1, o2, o1g, o2g);
    sources.push(o1, o2);

    /* 2 — static burst with the same chop rhythm */
    const n = noiseSource(ctx, { seconds: 0.8, seed });
    const bp = bandpass(ctx, 2900, 0.9);
    const ng = gain(ctx, 0);
    n.connect(bp);
    bp.connect(ng);
    ng.connect(vout);
    ng.gain.setValueAtTime(0, t);
    for (let i = 0; i < 5; i++) {
      const t0 = t + i * 0.055;
      ng.gain.setValueAtTime((0.3 - i * 0.04) * v, t0 + 0.001);
      ng.gain.exponentialRampToValueAtTime(0.02 * v, t0 + 0.034);
      ng.gain.setValueAtTime(0, t0 + 0.04);
    }
    ng.gain.setValueAtTime(0, t + 0.31);
    n.start(t, 0.02);
    nodes.push(n, bp, ng);
    sources.push(n);

    /* 3 — low physical thump of the picture tube jolting */
    const sub = osc(ctx, 118, 'sine');
    const sg = gain(ctx, 0);
    sub.frequency.setValueAtTime(118, t);
    sub.frequency.exponentialRampToValueAtTime(42, t + 0.34);
    sub.connect(sg);
    sg.connect(vout);
    sg.gain.setValueAtTime(0, t);
    sg.gain.linearRampToValueAtTime(0.8 * v, t + 0.006);
    sg.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
    sg.gain.setValueAtTime(0, t + 0.48);
    sub.start(t);
    nodes.push(sub, sg);
    sources.push(sub);

    /* 4 — final sagging square groan (same family as the rejection blip) */
    const groan = gain(ctx, 0);
    const groanLp = lowpass(ctx, 1100, 1.6);
    groan.connect(groanLp);
    groanLp.connect(vout);
    const g1 = osc(ctx, 196, 'square');
    const g2 = osc(ctx, 98, 'sawtooth', 9);
    const g1g = gain(ctx, 0.45);
    const g2g = gain(ctx, 0.34);
    g1.frequency.setValueAtTime(196, t + 0.31);
    g1.frequency.linearRampToValueAtTime(142, t + 0.6);
    g2.frequency.setValueAtTime(98, t + 0.31);
    g2.frequency.linearRampToValueAtTime(71, t + 0.6);
    g1.connect(g1g);
    g1g.connect(groan);
    g2.connect(g2g);
    g2g.connect(groan);
    groan.gain.setValueAtTime(0, t + 0.31);
    groan.gain.linearRampToValueAtTime(0.34 * v, t + 0.322);
    groan.gain.setValueAtTime(0.28 * v, t + 0.58);
    groan.gain.linearRampToValueAtTime(0, t + 0.68);
    groan.gain.setValueAtTime(0, t + 0.7);
    g1.start(t + 0.31);
    g2.start(t + 0.31);
    nodes.push(groan, groanLp, g1, g2, g1g, g2g);
    sources.push(g1, g2);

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

/** Small deterministic hash → mulberry32-style generator (local copy, tiny). */
function mulberry(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seedFrom(vel, t) {
  return (Math.round(vel * 1000) * 2654435761 + Math.round(t * 1000) * 40503) >>> 0;
}
