import { Voice, midiToFreq, osc, gain, panner, adsrEnv, pluckEnv, noiseSource, clamp } from './shared.js';
import { lowpass, bandpass } from '../effects/filters.js';

/**
 * Strings section — layered detuned sawtooth/triangle oscillators through a
 * low-pass filter with a gentle envelope, optional delayed vibrato and an
 * ADSR amplifier. Variants share the same skeleton:
 *
 *   legato  — sustained section voice (pads, melody)
 *   swell   — sustained voice whose filter and amplitude open over the note
 *   marcato — accented short bow stroke
 *   spicc   — very short bowed stroke
 *   tremolo — bowed tremolo (amplitude LFO) for tension
 *   pizz    — plucked string: short triangle/saw pluck with body click
 */
export class StringsInstrument {
  constructor(ctx) {
    this.ctx = ctx;
  }

  play({
    out,
    midi,
    t,
    dur = 1,
    vel = 0.6,
    type = 'legato',
    pan = 0,
    cutoff = 2500,
    q = 0.7,
    attack,
    release,
    detune = 7,
    vibrato = 1,
  }) {
    const ctx = this.ctx;
    const f = midiToFreq(midi);
    const v = clamp(vel, 0.03, 1.2);
    const nodes = [];
    const sources = [];
    const vout = gain(ctx, 1);
    const p = panner(ctx, pan);
    vout.connect(p);
    p.connect(out);
    nodes.push(vout, p);

    /* ---------------- pizzicato ---------------- */
    if (type === 'pizz') {
      const lp = lowpass(ctx, Math.min(5200, f * 6.5), 0.9);
      lp.connect(vout);
      nodes.push(lp);
      const decay = clamp(0.34 - Math.log2(Math.max(1, f / 220)) * 0.035, 0.16, 0.42);
      const o1 = osc(ctx, f, 'triangle');
      const o2 = osc(ctx, f * 1.004, 'sawtooth', 6);
      const g1 = gain(ctx, 0.78);
      const g2 = gain(ctx, 0.22);
      o1.connect(g1);
      o2.connect(g2);
      g1.connect(lp);
      g2.connect(lp);
      lp.frequency.setValueAtTime(Math.min(5600, f * 7), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(240, f * 1.5), t + decay * 0.65);
      o2.detune.setValueAtTime(10, t);
      o2.detune.linearRampToValueAtTime(0, t + 0.07);
      nodes.push(o1, o2, g1, g2);
      sources.push(o1, o2);

      // short finger/bow noise click
      const click = noiseSource(ctx, { seconds: 0.5, seed: 31 + (midi % 12) });
      const cb = bandpass(ctx, clamp(f * 4.5, 700, 4200), 1.1);
      const cg = gain(ctx, 0);
      click.connect(cb);
      cb.connect(cg);
      cg.connect(vout);
      cg.gain.setValueAtTime(0, t);
      cg.gain.linearRampToValueAtTime(0.16 * v, t + 0.003);
      cg.gain.exponentialRampToValueAtTime(0.0005, t + 0.04);
      click.start(t, 0.08);
      click.stop(t + 0.055);
      nodes.push(click, cb, cg);
      sources.push(click);

      const peak = 0.36 * Math.pow(v, 1.2);
      const endTime = pluckEnv(vout.gain, t, { a: 0.004, d: decay, s: 0, peak, dur: decay, r: 0.07 });
      for (const o of [o1, o2]) {
        o.start(t);
        o.stop(endTime + 0.02);
      }
      return new Voice(ctx, { out: vout, nodes, sources, endTime });
    }

    /* ---------------- bowed variants ---------------- */
    const isShort = type === 'spicc' || type === 'marcato';
    const isTrem = type === 'tremolo';
    const nOsc = isShort ? 2 : 3;
    const lp = lowpass(ctx, cutoff, q);
    lp.connect(vout);
    nodes.push(lp);

    const baseCut = Math.max(350, cutoff);
    if (isShort) {
      lp.frequency.setValueAtTime(Math.min(9000, baseCut * 1.8), t);
      lp.frequency.exponentialRampToValueAtTime(Math.max(280, baseCut * 0.55), t + (type === 'marcato' ? 0.15 : 0.08));
    } else if (type === 'swell') {
      lp.frequency.setValueAtTime(Math.max(260, baseCut * 0.4), t);
      lp.frequency.linearRampToValueAtTime(baseCut, t + Math.max(0.1, dur * 0.9));
    } else {
      lp.frequency.setValueAtTime(Math.max(280, baseCut * 0.72), t);
      lp.frequency.linearRampToValueAtTime(baseCut, t + Math.min(0.45, Math.max(0.08, dur * 0.5)));
    }

    const dets = nOsc === 3 ? [-detune, 0, detune] : [-detune * 0.8, detune * 0.8];
    const types = nOsc === 3 ? ['sawtooth', 'sawtooth', 'triangle'] : ['sawtooth', 'sawtooth'];
    const oGains = nOsc === 3 ? [0.42, 0.42, 0.36] : [0.5, 0.5];
    const oscs = [];
    for (let i = 0; i < nOsc; i++) {
      const o = osc(ctx, f, types[i], dets[i]);
      const og = gain(ctx, oGains[i]);
      o.connect(og);
      og.connect(lp);
      nodes.push(o, og);
      oscs.push(o);
    }
    // sub-octave sine body for sustained notes
    if (!isShort) {
      const sub = osc(ctx, f * 0.5, 'sine');
      const sg = gain(ctx, 0.16);
      sub.connect(sg);
      sg.connect(vout);
      nodes.push(sub, sg);
      oscs.push(sub);
    }

    // delayed vibrato
    if (vibrato > 0 && !isShort) {
      const lfo = osc(ctx, 5.0 + (midi % 5) * 0.13, 'sine');
      const depth = gain(ctx, 0);
      lfo.connect(depth);
      for (let i = 0; i < nOsc; i++) depth.connect(oscs[i].detune);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(9 * vibrato, t + Math.min(0.55, Math.max(0.16, dur * 0.6)));
      nodes.push(lfo, depth);
      oscs.push(lfo);
    }

    let endTime = 0;
    if (isShort) {
      const dec = type === 'marcato' ? 0.26 : 0.14;
      const peak = 0.3 * Math.pow(v, 1.2);
      endTime = pluckEnv(vout.gain, t, {
        a: type === 'marcato' ? 0.012 : 0.006,
        d: dec,
        s: 0.12,
        peak,
        dur: dec * 1.15,
        r: 0.09,
      });
    } else if (isTrem) {
      // Tremolo: amplitude LFO on an inner gain stage so the outer stop-gain
      // stays clean for Voice.stop().
      const peak = 0.27 * Math.pow(v, 1.2);
      const a = attack ?? Math.min(0.32, dur * 0.4);
      const r = release ?? 0.14;
      const trem = gain(ctx, 0.68);
      const lfo = osc(ctx, 12.6, 'sine');
      const depth = gain(ctx, 0);
      lfo.connect(depth);
      depth.connect(trem.gain);
      depth.gain.setValueAtTime(0, t);
      depth.gain.linearRampToValueAtTime(0.3, t + Math.min(dur * 0.75, 0.55));
      nodes.push(trem, lfo, depth);
      oscs.push(lfo);
      lp.disconnect();
      lp.connect(trem);
      trem.connect(vout);
      endTime = adsrEnv(vout.gain, t, { a, d: 0.2, s: 0.86, r, peak, dur });
    } else {
      const a = attack ?? (type === 'swell' ? Math.max(0.12, dur * 0.62) : 0.085);
      const r = release ?? 0.28;
      const peak = 0.25 * Math.pow(v, 1.15);
      endTime = adsrEnv(vout.gain, t, { a, d: 0.25, s: 0.84, r, peak, dur });
    }

    for (const o of oscs) {
      o.start(t);
      o.stop(endTime + 0.03);
    }
    return new Voice(ctx, { out: vout, nodes, sources: oscs, endTime });
  }
}
