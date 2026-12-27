import { mulberry32 } from '../core/utils.js';

/**
 * Boot terminal script and timing — pure data, no DOM.
 *
 * Shared by the visual terminal (`boot.js`) and the boot sound cues
 * (`AudioScheduler` / `arrangement.js`) so the ERROR / FAILED badge sounds and
 * the 404 glitch burst are welded to the exact moments the terminal shows
 * them, even on slow frame clocks.
 */

export const BOOT_LINES = [
  {
    tokens: [{ text: 'NORTH POLE CENTRAL SYSTEM', cls: 't-white' }],
    charDelay: 26,
    hold: 0.09,
  },
  {
    tokens: [
      { text: 'BUILD 2026.12.24', cls: 't-dim' },
      { text: '   //   TERMINAL 0', cls: 't-faint' },
    ],
    charDelay: 14,
    hold: 0.17,
  },
  {
    tokens: [
      { text: '> ', cls: 't-faint' },
      { text: 'BOOTING SLEIGH-OS ', cls: 't-ice' },
      { text: '..............', cls: 't-dots' },
    ],
    badge: { text: 'OK', cls: 't-ok' },
    charDelay: 6.5,
    badgeDelay: 0.08,
    hold: 0.06,
  },
  {
    tokens: [
      { text: '> ', cls: 't-faint' },
      { text: 'CONNECTING TO NORTH POLE ', cls: 't-ice' },
      { text: '......', cls: 't-dots' },
    ],
    badge: { text: 'OK', cls: 't-ok' },
    charDelay: 6.5,
    badgeDelay: 0.08,
    hold: 0.06,
  },
  {
    tokens: [
      { text: '> ', cls: 't-faint' },
      { text: 'LOCATING SANTA CLAUS ', cls: 't-ice' },
      { text: '..........', cls: 't-dots' },
    ],
    badge: { text: 'ERROR', cls: 't-err' },
    charDelay: 6.5,
    badgeDelay: 0.11,
    hold: 0.06,
    glitch: true,
  },
  {
    tokens: [
      { text: '> ', cls: 't-faint' },
      { text: 'SEARCHING ALL 8 TIME ZONES ', cls: 't-ice' },
      { text: '....', cls: 't-dots' },
    ],
    badge: { text: 'FAILED', cls: 't-err' },
    charDelay: 6.5,
    badgeDelay: 0.1,
    hold: 0.06,
    glitch: true,
  },
  {
    tokens: [
      { text: '> ', cls: 't-faint' },
      { text: 'QUERYING WORKSHOP DATABASE ', cls: 't-ice' },
      { text: '...', cls: 't-dots' },
    ],
    badge: { text: 'FAILED', cls: 't-err' },
    charDelay: 6.5,
    badgeDelay: 0.1,
    hold: 0.07,
    glitch: true,
  },
  {
    tokens: [
      { text: '> ', cls: 't-faint' },
      { text: 'ERROR 404', cls: 't-404' },
      { text: ': SANTA NOT FOUND', cls: 't-404b' },
    ],
    charDelay: 21,
    hold: 0.3,
    majorGlitch: true,
    jitter: true,
  },
  {
    tokens: [
      { text: '> ', cls: 't-faint' },
      { text: 'INITIATING CHRISTMAS RECOVERY PROTOCOL ', cls: 't-gold' },
      { text: '...', cls: 't-dots' },
    ],
    badge: { text: 'READY', cls: 't-ready' },
    charDelay: 8.5,
    badgeDelay: 0.08,
    hold: 0.19,
  },
];

/**
 * Compute the deterministic typing schedule for every line.
 * Returns `{ steps, glitchWindows, duration }`, where each step is
 * `{ line, index, chars, times, start, typedEnd, badgeAt, badgeOn, next }`.
 */
export function buildBootScript() {
  const rand = mulberry32(1224);
  let t = 0.22;
  const steps = [];
  const glitchWindows = [];

  for (let li = 0; li < BOOT_LINES.length; li++) {
    const line = BOOT_LINES[li];
    const chars = [];
    for (const tok of line.tokens) {
      for (const ch of tok.text) chars.push({ ch, cls: tok.cls });
    }
    const times = [];
    let ct = t;
    for (let i = 0; i < chars.length; i++) {
      times.push(ct);
      const ch = chars[i].ch;
      let d = line.charDelay / 1000; // ms → seconds
      if (ch === ' ') d *= 0.6;
      else if (ch === '.' || ch === ':') d *= 0.75;
      d *= 0.7 + rand() * 0.6;
      if (line.jitter && rand() < 0.09) d *= 2.2;
      ct += d;
    }
    const typedEnd = ct;
    const badgeAt = line.badge ? typedEnd + (line.badgeDelay ?? 0.1) : Infinity;
    const badgeOn = line.badge ? badgeAt + 0.06 : Infinity;
    const next = (line.badge ? badgeOn : typedEnd) + line.hold;

    steps.push({
      line,
      index: li,
      chars,
      times,
      start: t,
      typedEnd,
      badgeAt,
      badgeOn,
      next,
    });

    if (line.glitch || line.majorGlitch) {
      glitchWindows.push({ t: typedEnd - 0.04, dur: line.majorGlitch ? 0.4 : 0.14 });
    }
    t = next;
  }

  // a few small ambient CRT tears
  for (let k = 0; k < 5; k++) {
    glitchWindows.push({ t: 0.45 + rand() * Math.max(0.2, t - 0.9), dur: 0.05 + rand() * 0.05 });
  }
  glitchWindows.sort((a, b) => a.t - b.t);

  return { steps, glitchWindows, duration: t };
}

/**
 * Original procedural error cues for the boot terminal, relative to the start
 * of the terminal clock (`t` in animation seconds):
 *
 *   - one descending "denial" blip for each ERROR / FAILED badge (the motif
 *     sags by a step with every failed check), fired as the badge appears;
 *   - one heavier CRT corruption burst for `ERROR 404: SANTA NOT FOUND`,
 *     fired as the line lands and the major glitch window opens.
 */
export function bootErrorCues() {
  const script = buildBootScript();
  const cues = [];
  const pans = [-0.14, 0.12, -0.06];
  let denyIdx = 0;
  for (const s of script.steps) {
    const line = s.line;
    if (line.badge && line.badge.cls === 't-err') {
      const k = denyIdx++;
      cues.push({
        t: +(s.badgeOn - 0.008).toFixed(4),
        inst: 'perc',
        bus: 'fx',
        type: 'errorDeny',
        variant: k % 3,
        vel: 0.72 + k * 0.05,
        pan: pans[k % pans.length],
        seed: 3101 + k * 23,
        errorKind: 'deny',
      });
    } else if (line.majorGlitch) {
      cues.push({
        t: +(s.typedEnd - 0.03).toFixed(4),
        inst: 'perc',
        bus: 'fx',
        type: 'error404',
        vel: 0.82,
        pan: 0,
        seed: 3404,
        errorKind: '404',
      });
    }
  }
  cues.sort((a, b) => a.t - b.t);
  return cues;
}
