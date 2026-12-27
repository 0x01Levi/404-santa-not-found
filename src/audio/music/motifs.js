/**
 * "The Christmas Recovery" — original thematic material.
 *
 * The whole score grows from one eight-note motif (scale degrees 5–1–2–3–2–1–6–5
 * in D). It is heard first as a distant bell pair, then in D minor during the
 * gathering, transformed to D major at the moment Santa is found, resolved
 * softly by the piano, and finally unfolded across the ten-bar coda and the
 * idle loop. Everything here is original and written for this piece.
 */

/** A4 D5 E5 F5 E5 D5 Bb4 A4 — the gathering (minor) form of the motif. */
export const MOTIF_MINOR = [69, 74, 76, 77, 76, 74, 70, 69];

/** A4 D5 E5 F#5 E5 D5 B4 A4 — the "Santa found" (major) form. */
export const MOTIF_MAJOR = [69, 74, 76, 78, 76, 74, 71, 69];

/** Opening bell call: the first two notes of the motif (A → D). */
export const BELL_CALL = [69, 74];

/**
 * "Santa found" melody as [beat, midi, durationBeats] over the four-beat
 * arrival bar (I – vi – IV – V in D major). The first note (A4) is sounded by
 * the reveal chord at `santa_revealed`; the scheduler plays the rest.
 */
export const REVEAL_MELODY = [
  [0.0, 69, 0.33],
  [0.33, 74, 0.33],
  [0.66, 78, 0.34],
  [1.0, 81, 0.5],
  [1.5, 78, 0.5],
  [2.0, 83, 0.5],
  [2.5, 81, 0.5],
  [3.0, 79, 0.5],
  [3.5, 76, 0.5],
];

/** Resolution phrase in E as [u (0..1 of the resolution), midi, durationU]. */
export const RESOLVE_MELODY = [
  [0.0, 74, 0.18],
  [0.18, 71, 0.16],
  [0.34, 69, 0.22],
  [0.56, 71, 0.14],
  [0.7, 74, 0.14],
  [0.84, 76, 0.16],
];

export const RESOLVE_MELODY_REDUCED = [
  [0.0, 74, 0.22],
  [0.22, 71, 0.18],
  [0.4, 69, 0.24],
  [0.64, 74, 0.16],
  [0.8, 76, 0.2],
];

/**
 * Ten-bar coda melody (80 BPM, 4 beats per bar) as [beat, midi, durationBeats].
 * Bars 1–4: piano; bars 5–8: strings with celesta; bars 9–10: tutti resolve.
 */
export const CODA_MELODY = [
  // bar 1 — D
  [0, 69, 0.5],
  [0.5, 74, 0.5],
  [1, 76, 1],
  [2, 78, 1],
  [3, 76, 0.5],
  [3.5, 74, 0.5],
  // bar 2 — Bm7
  [4, 71, 1],
  [5, 69, 1],
  [6, 74, 1.5],
  [7.5, 76, 0.5],
  // bar 3 — G
  [8, 78, 1],
  [9, 79, 1],
  [10, 78, 0.5],
  [10.5, 76, 0.5],
  [11, 74, 1],
  // bar 4 — Asus4 → A
  [12, 76, 1],
  [13, 74, 1],
  [14, 73, 1],
  [15, 69, 1],
  // bar 5 — D/F#
  [16, 74, 1],
  [17, 78, 1],
  [18, 81, 1],
  [19, 78, 1],
  // bar 6 — G
  [20, 79, 1],
  [21, 78, 1],
  [22, 76, 1],
  [23, 74, 1],
  // bar 7 — Em7
  [24, 76, 1],
  [25, 79, 1],
  [26, 78, 1],
  [27, 76, 1],
  // bar 8 — A7sus4 → A
  [28, 74, 1.5],
  [29.5, 76, 0.5],
  [30, 73, 1],
  [31, 76, 1],
  // bar 9 — Bm7 → G
  [32, 74, 1],
  [33, 78, 1],
  [34, 79, 1],
  [35, 76, 1],
  // bar 10 — D
  [36, 78, 1.5],
  [37.5, 76, 0.5],
  [38, 74, 2],
];

/** Idle-loop celesta fragments: [loopBeat, midi, velocity, pan]. */
export const LOOP_CELESTA = [
  [0, 81, 0.24, -0.3],
  [1.5, 81, 0.22, -0.35],
  [1.875, 86, 0.24, -0.1],
  [2.25, 88, 0.24, 0.15],
  [3.4, 90, 0.2, 0.3],
  [5.0, 90, 0.22, 0.35],
  [5.5, 88, 0.22, 0.15],
  [6.0, 86, 0.22, -0.05],
  [8.5, 83, 0.22, -0.25],
  [9.0, 86, 0.22, -0.05],
  [9.5, 90, 0.22, 0.2],
  [12.5, 88, 0.2, 0.3],
  [13.0, 86, 0.2, 0.1],
  [13.5, 85, 0.2, -0.15],
];

/** Idle-loop piano arpeggio cells (MIDI notes per chord, 8th notes at 0.8 s). */
export const LOOP_ARPEGGIOS = [
  [62, 69, 66, 69, 76, 69, 66, 69], // Dadd9
  [62, 71, 67, 71, 74, 71, 67, 71], // G/D
  [59, 66, 62, 66, 69, 66, 62, 66], // Bm7
  [57, 64, 62, 64, 69, 64, 62, 64], // Asus4
  [57, 64, 61, 64, 69, 64, 61, 64], // A
];

/** Coda chord chart: [startBeat, lengthBeats, bassMidi, chordTones[]]. */
export const CODA_CHORDS = [
  [0, 4, 38, [50, 57, 62, 66]],
  [4, 4, 35, [47, 54, 57, 62]],
  [8, 4, 43, [43, 50, 55, 59, 62]],
  [12, 2, 33, [45, 52, 57, 62]],
  [14, 2, 33, [45, 52, 57, 61, 64]],
  [16, 4, 42, [42, 50, 57, 62, 66]],
  [20, 4, 43, [43, 50, 55, 59, 62]],
  [24, 4, 40, [40, 47, 50, 55, 59]],
  [28, 2, 33, [45, 52, 55, 62]],
  [30, 2, 33, [45, 52, 57, 61, 64]],
  [32, 2, 35, [47, 54, 57, 62]],
  [34, 2, 43, [43, 50, 55, 59, 62]],
  [36, 4, 38, [38, 50, 57, 62, 66, 69]],
];

/** Idle-loop chord chart: [startBeat (0.8 s), lengthBeats, bassMidi, tones[]]. */
export const LOOP_CHORDS = [
  [0, 4, 38, [38, 45, 50, 57, 64, 66]],
  [4, 4, 38, [38, 43, 50, 55, 59, 62]],
  [8, 4, 35, [35, 42, 47, 50, 57, 62]],
  [12, 2, 33, [33, 40, 45, 52, 62, 64]],
  [14, 2, 33, [33, 40, 45, 52, 61, 64]],
];
