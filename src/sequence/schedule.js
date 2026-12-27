/**
 * Cinematic schedule for the recovery sequence.
 *
 * All beat times are in seconds from the moment the terminal finishes (or is
 * skipped). Two variants exist: the full choreography and a calmer, shorter
 * variant for `prefers-reduced-motion`.
 *
 *   silence    — the valley holds its breath, a golden light gathers
 *   gathering  — fragments, energy streams and a slow push-in build
 *   impact     — a five-beat monochrome cut (see `impactBeats` below)
 *   arrival    — Santa and the world return: rays, bulbs, aurora, wave
 *   resolution — camera settles, overlays fade, title and controls return
 *   idle       — the original interactive scene
 *
 * The impact window is divided into five short beats, in seconds after the
 * `impact` event:
 *
 *   A  silence    — the world freezes and darkens; a single bright point
 *   B  blackout   — hard cut to black, one white diagonal slash
 *   C  silhouette — white cut-out Santa, speed lines, ink, diagonal slash
 *   D  overpower — inverted black-on-white frame, fractures, shockwave
 *   E  restore    — hard cut back to colour, warm gold light, snow released
 *
 * In the reduced-motion variant the cut beats collapse: there is no blackout
 * or silhouette frame, only a short soft hold and a gentle monochrome veil
 * that dissolves into colour.
 */

const NORMAL = {
  tGather: 1.05,
  tImpact: 5.0,
  tReveal: 5.72,
  tLights: 5.94,
  tResolve: 7.95,
  tSettled: 9.7,
  lightsDur: 0.95,
  cameraSettleDur: 2.7,
  flashPeak: 1.0,
  shakeAmp: 1,
  impactBeats: { silence: 0.14, blackout: 0.05, silhouette: 0.09, overpower: 0.11, restore: 0.17 },
};

const REDUCED = {
  tGather: 0.5,
  tImpact: 2.85,
  tReveal: 3.15,
  tLights: 3.3,
  tResolve: 4.35,
  tSettled: 5.15,
  lightsDur: 0.7,
  cameraSettleDur: 0,
  flashPeak: 0.3,
  shakeAmp: 0,
  impactBeats: { silence: 0.06, blackout: 0, silhouette: 0.07, overpower: 0.07, restore: 0.1 },
};

/** Build the schedule consumed by the Timeline. */
export function buildSchedule(reduceMotion = false) {
  const B = reduceMotion ? REDUCED : NORMAL;
  const uiReveal = B.tResolve - (reduceMotion ? 0.04 : 0.12);
  const ib = B.impactBeats;
  const ibTotal = ib.silence + ib.blackout + ib.silhouette + ib.overpower + ib.restore;
  const lead = Math.max(0, B.tReveal - B.tImpact - ibTotal);

  // absolute timeline times of the impact beats
  const tBlackout = B.tImpact + ib.silence;
  const tSilhouette = tBlackout + ib.blackout;
  const tOverpower = tSilhouette + ib.silhouette;
  const tRestore = tOverpower + ib.overpower;
  const tRestoreEnd = tRestore + ib.restore;
  const shakeDur = reduceMotion ? 0 : 0.2;
  const glitchDur = reduceMotion ? 0 : 0.2;

  const beat = {
    reduceMotion,
    ...B,
    uiReveal,
    gatherDur: B.tImpact - B.tGather,
    impactDur: B.tReveal - B.tImpact,
    arrivalDur: B.tResolve - B.tReveal,
    resolveDur: B.tSettled - B.tResolve,
    // impact choreography (absolute seconds)
    tBlackout,
    tSilhouette,
    tOverpower,
    tRestore,
    tRestoreEnd,
    // kept for backwards compatibility: the monochrome hold ends at restore
    tPause: tRestore,
    impact: { ...ib, lead, total: ibTotal + lead },
    shakeDur,
    glitchDur,
  };

  const phases = [
    { id: 'silence', start: 0, end: B.tGather },
    { id: 'gathering', start: B.tGather, end: B.tImpact },
    { id: 'impact', start: B.tImpact, end: B.tReveal },
    { id: 'arrival', start: B.tReveal, end: B.tResolve },
    { id: 'resolution', start: B.tResolve, end: B.tSettled },
    { id: 'idle', start: B.tSettled, end: Infinity },
  ];

  const events = [
    { name: 'recovery_started', t: 0, data: { phase: 'silence' } },
    { name: 'energy_gathering', t: B.tGather, data: { until: B.tImpact } },
    {
      name: 'impact',
      t: B.tImpact,
      data: {
        reduceMotion,
        // audio cue points within the impact window (absolute timeline seconds)
        silenceAt: B.tImpact,
        blackoutAt: tBlackout,
        silhouetteAt: tSilhouette,
        overpowerAt: tOverpower,
        restoreAt: tRestore,
        restoreEndAt: tRestoreEnd,
        revealAt: B.tReveal,
        beats: { ...ib, lead },
        shakeDur,
        glitchDur,
      },
    },
    { name: 'santa_revealed', t: B.tReveal, data: { lightsAt: B.tLights } },
    { name: 'lights_activated', t: B.tLights, data: { duration: B.lightsDur } },
    { name: 'ui_reveal', t: uiReveal, data: null },
    { name: 'scene_settled', t: B.tSettled, data: { phase: 'idle' } },
  ].sort((a, b) => a.t - b.t);

  return {
    beat,
    phases,
    events,
    /** Names exposed for QA and future audio consumers. */
    names: events.map((e) => e.name),
  };
}
