import './fonts.css';
import './style.css';

import { BootTerminal } from './sequence/boot.js';
import { RecoverySystem } from './sequence/recovery.js';
import { SantaFigure } from './santa/figure.js';
import { WinterScene } from './env/scene.js';
import { Bursts } from './fx/bursts.js';
import { EnergyField } from './fx/energy.js';
import { Camera } from './fx/camera.js';
import { ImpactController, PUNCH_ZOOM } from './fx/impact.js';
import { SakugaFrames } from './fx/sakuga.js';
import { EventBus, Timeline } from './sequence/timeline.js';
import { buildSchedule } from './sequence/schedule.js';
import { LIGHT_MODES } from './env/palette.js';
import { makeNoiseDataURL } from './core/sprites.js';
import { clamp, lerp, smoothstep, easeInOutCubic, easeOutCubic, formatInt } from './core/utils.js';
import { AudioEngine } from './audio/AudioEngine.js';

/* ====================================================================== */
/*  DOM handles                                                           */
/* ====================================================================== */

const $ = (id) => document.getElementById(id);
const canvas = $('stage');
const ctx = canvas.getContext('2d', { alpha: false });
const terminalRoot = $('terminal');
const hudRoot = $('recovery-hud');
const uiRoot = $('ui');

const rhCount = $('rh-count');
const rhFrags = $('rh-frags');
const rhStatus = $('rh-status');
const rhPhase = $('rh-phase');
const rhBarFill = $('rh-bar-fill');

const btnReplay = $('btn-replay');
const btnLights = $('btn-lights');
const btnAmbience = $('btn-ambience');
const lightsLabel = $('lights-label');
const ambienceLabel = $('ambience-label');
const ledeCount = $('lede-count');
const tmFragments = $('tm-fragments');

// Soundtrack UI (the boot-terminal button is mounted by BootTerminal below).
const audioDock = $('audio-dock');
const btnAudioEnable = $('btn-audio-enable');
const btnAudioMute = $('btn-audio-mute');
const audioMix = $('audio-mix');
const audioVolume = $('audio-volume');
const audioVolOut = $('audio-vol-out');

/* ====================================================================== */
/*  Core objects                                                          */
/* ====================================================================== */

document.documentElement.style.setProperty('--grain', `url("${makeNoiseDataURL(96)}")`);

const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
let reduceMotion = motionQuery.matches;

const figure = new SantaFigure();
const scene = new WinterScene();
const boot = new BootTerminal(terminalRoot);
const recovery = new RecoverySystem();
const bursts = new Bursts(340, 6);
const energy = new EnergyField();
const camera = new Camera();
const impact = new ImpactController();
const sakuga = new SakugaFrames();
const bus = new EventBus();

/* ====================================================================== */
/*  Procedural soundtrack (Web Audio, no external audio assets)           */
/* ====================================================================== */

const AUDIO_STORE_KEY = 'santa.audio.v1';

function loadAudioPrefs() {
  try {
    const raw = sessionStorage.getItem(AUDIO_STORE_KEY);
    if (!raw) return null;
    const o = JSON.parse(raw);
    if (!o || typeof o !== 'object') return null;
    const v = Number(o.volume);
    // Only the volume is remembered across reloads; every new visit starts
    // unmuted so an explicit "Enable sound" is never silent.
    return { volume: Number.isFinite(v) ? clamp(v, 0, 1) : 0.8 };
  } catch {
    return null;
  }
}

function saveAudioPrefs() {
  try {
    sessionStorage.setItem(AUDIO_STORE_KEY, JSON.stringify({ volume: audio.volume }));
  } catch {
    /* storage may be unavailable (private mode / sandbox) */
  }
}

const audioPrefs = loadAudioPrefs();
const audio = new AudioEngine({
  volume: audioPrefs ? audioPrefs.volume : 0.8,
  muted: false,
});
// Sound is on by default. `soundtrackStarted` guards against starting the
// same moment twice (direct activation + the context's statechange event).
let soundtrackStarted = false;

function audioRunning() {
  return !!audio.ctx && audio.ctx.state === 'running';
}

const btnBootSound = $('btn-boot-sound');
const bootSoundLabel = btnBootSound ? btnBootSound.querySelector('.term-sound-label') : null;

ledeCount.textContent = formatInt(figure.targets.count);
tmFragments.textContent = formatInt(figure.targets.count);

/* ====================================================================== */
/*  Cinematic schedule, timeline and shared visual state                  */
/* ====================================================================== */

let schedule = buildSchedule(reduceMotion);
let timeline = new Timeline(bus, schedule);
impact.configure(schedule);

/**
 * Single mutable state object read by the scene, energy field and renderers.
 * Rewritten every frame by updateCinematic() — no per-frame allocation.
 */
const cin = {
  t: 0,
  phase: 'silence',
  reduceMotion,
  cx: 0,
  cy: 0,
  santaH: 600,
  w: 0,
  h: 0,
  envRate: 1,
  // silence -> void
  voidMix: 0,
  silenceDim: 0.55,
  // gathering
  gatherK: 0,
  energy: 0,
  voidGlow: 0,
  coreK: 0,
  coreSize: 0.2,
  // impact / pause
  impactAge: -100,
  pauseK: 0,
  // arrival / resolution
  envBloom: 0,
  veil: 0,
  rays: 0,
  aura: 0,
  groundGlow: 0,
  auroraBoost: 0,
  glintBoost: 0,
  wave: 0,
  revealBloom: 0,
  frontAlpha: 1,
  // barriers / ambience
  lightsProc: 0,
  snowSpeed: 1,
  dustPull: 0,
  dustKick: 0,
  auraVis: 0,
};
scene.cine = cin;

/** Reused argument object for EnergyField.update (allocation-free). */
const energyParams = { gatheringK: 0, auraVis: 0, rate: 1, reduced: false };
/** Reused camera snapshot handed to the sakuga frame compositor. */
const impactCam = { dx: 0, dy: 0, zoom: 1, roll: 0 };

/* ====================================================================== */
/*  App state                                                             */
/* ====================================================================== */

let state = 'boot'; // 'boot' | 'recovery' | 'scene'
let sceneTime = 0; // seconds since Santa's reveal
let time = 0; // global animation clock (figure, fragments, impacts)
let envTime = 0; // environment clock (slowed while the valley holds its breath)
let last = 0;
let rafId = 0;
let running = false;
let resizeQueued = false;

let w = 0;
let h = 0;
let dpr = 1;
let layout = { ox: 0, oy: 0, s: 0.5, portrait: false };

let modeIndex = 0;
let ambienceOn = true;
let settled = false; // scene_settled reached
let uiRevealed = false;
let lastPhase = '';
let restoreFired = false; // colour restoration beat (snow released, sparks, gold)

// QA deep-link helper: ?freeze=<timeline seconds> holds the sequence at a
// frame-accurate moment for visual inspection.
const query = new URLSearchParams(window.location.search);
const freezeRaw = parseFloat(query.get('freeze'));
const freezeAt = Number.isFinite(freezeRaw) && freezeRaw >= 0 ? freezeRaw : null;
let frozen = false;

// Adaptive render resolution: if sustained frame rate dips below ~30 fps we
// step the canvas backing store down (cheap, one-time rebake) so the motion
// stays fluid on large high-DPI screens or software-rendered browsers.
const QUALITY_STEPS = [1, 0.82, 0.67, 0.55];
// QA helper: ?q=1 locks the full-resolution step (disables the adaptive governor)
const lockQuality = query.get('q') === '1';
let qualityIdx = 0;
let perfTime = 0;
let perfFrames = 0;
let perfHold = 0;

const hudCache = { pct: -1, frags: -1, status: '', phase: '' };

/* ====================================================================== */
/*  Layout — shared between the scene painter, Santa and the recovery    */
/* ====================================================================== */

function computeLayout(width, height) {
  // A short landscape phone (e.g. 844×390) keeps the desktop-style side
  // column; everything narrower uses the stacked portrait composition.
  const portrait = width < 880 && !(width >= 640 && height < 560);
  let s, ox, oy;

  if (!portrait) {
    const santaH = Math.min(height * 0.915, width * 0.62);
    s = santaH / 1160;
    ox = width * 0.5 - 500 * s;
    oy = (height - santaH) * 0.42;
  } else {
    const narrow = width < 520;
    const maxW = narrow ? width : Math.min(width * 0.72, 640);
    // The visible artwork spans roughly x ∈ [85, 935] in design space.
    const sByW = (maxW - (narrow ? 8 : 0)) / 880;
    const sByH = (height - 220) / 1160;
    s = Math.max(0.16, Math.min(sByW, sByH));

    // Keep Santa between the title block and the bottom control bar.
    const titleBottom = Math.max(54, Math.min(92, height * 0.095)) + 66;
    const controlsTop = height - 56;
    const santaH = 1160 * s;
    const lo = titleBottom + 10;
    const hi = Math.max(lo, controlsTop - 10 - santaH);
    const top = lo + (hi - lo) * 0.36;
    ox = width * 0.5 - 500 * s;
    oy = top - 22 * s;
  }
  return { ox, oy, s, portrait };
}

/* ====================================================================== */
/*  Lighting themes & ambience                                            */
/* ====================================================================== */

function applyMode(index) {
  modeIndex = ((index % LIGHT_MODES.length) + LIGHT_MODES.length) % LIGHT_MODES.length;
  const mode = LIGHT_MODES[modeIndex];
  scene.setLightMode(modeIndex);

  const root = document.documentElement.style;
  root.setProperty('--accent', mode.accent);
  root.setProperty('--accent-2', mode.secondary);
  root.setProperty('--accent-rgb', mode.accentRgb.join(' '));

  lightsLabel.textContent = mode.name;
  btnLights.setAttribute('aria-label', `Light theme: ${mode.name}. Activate to cycle.`);
  bursts.setAccent(modeIndex === 1 ? 1 : modeIndex === 2 ? 3 : 0);
}

function setAmbience(on) {
  ambienceOn = on;
  scene.setAmbience(on);
  ambienceLabel.textContent = on ? 'On' : 'Off';
  btnAmbience.setAttribute('aria-pressed', String(on));
  btnAmbience.setAttribute('aria-label', `Ambience: ${on ? 'On' : 'Off'}. Activate to toggle.`);
  btnAmbience.classList.toggle('is-off', !on);
}

/* ====================================================================== */
/*  Soundtrack UI & activation                                            */
/* ====================================================================== */

function updateAudioUi() {
  const on = !!audio.ctx;
  const running = audioRunning();
  // The context exists but the browser has not let it play yet (autoplay
  // policy). The opening waits in standby until the first gesture.
  const standby = on && !running;
  const muted = audio.muted;
  const pct = Math.round(audio.volume * 100);

  if (btnBootSound) {
    btnBootSound.dataset.state = !on ? 'off' : standby ? 'standby' : muted ? 'muted' : 'on';
    btnBootSound.setAttribute('aria-pressed', String(on && running && !muted));
    btnBootSound.setAttribute(
      'aria-label',
      !on
        ? 'Enable soundtrack'
        : standby
          ? 'Soundtrack on standby. Activate to start.'
          : muted
            ? 'Soundtrack muted. Activate to unmute.'
            : 'Soundtrack on. Activate to mute.',
    );
    if (bootSoundLabel) {
      bootSoundLabel.textContent = !on ? 'Enable sound' : standby ? 'Start sound' : muted ? 'Sound off' : 'Sound on';
    }
  }

  if (audioDock) {
    audioDock.dataset.activated = String(on);
    audioDock.dataset.muted = String(muted);
  }
  if (btnAudioEnable) btnAudioEnable.hidden = on;
  if (audioMix) audioMix.hidden = !on;
  if (btnAudioMute) {
    btnAudioMute.setAttribute('aria-pressed', String(muted));
    btnAudioMute.setAttribute('aria-label', muted ? 'Unmute soundtrack (S)' : 'Mute soundtrack (S)');
    btnAudioMute.classList.toggle('is-muted', muted);
    const label = btnAudioMute.querySelector('.audio-mute-label');
    if (label) label.textContent = muted ? 'Muted' : 'Sound on';
  }
  if (audioVolume) {
    audioVolume.value = String(pct);
    audioVolume.style.setProperty('--fill', `${pct}%`);
    audioVolume.setAttribute('aria-valuetext', `${pct} percent`);
  }
  if (audioVolOut) audioVolOut.textContent = muted ? 'Muted' : `${pct}%`;
}

function toggleAudioMute() {
  // If the browser is still holding the context suspended (autoplay policy),
  // the first press is a request to start sound, not to mute it.
  if (!audioRunning() && !audio.muted) {
    enableAudio();
    return audio.muted;
  }
  audio.toggleMute();
  if (!audio.muted && !audioRunning()) enableAudio();
  saveAudioPrefs();
  updateAudioUi();
  return audio.muted;
}

/**
 * Start whichever soundtrack mode matches the current moment:
 *   boot     → start the opening (if it was waiting in standby) + ambience
 *   recovery → restart the sequence from the top so the score plays in sync
 *   scene    → seamless idle loop (only when no score is already playing)
 * Does nothing while the AudioContext is not running (waiting for a gesture).
 */
function startSoundtrackForState() {
  if (!audioRunning()) return;
  if (state === 'boot') {
    // The opening waits on standby until audio can really play, so the boot
    // ambience is never silently consumed; start the terminal and its bed
    // together.
    if (!boot.started) boot.start();
    if (audio.scheduler.mode !== 'boot') audio.startBootBed();
  } else if (state === 'scene') {
    // A returning tab during the reveal/coda keeps its score: only an idle
    // scene with no soundtrack starts the closing loop.
    if (audio.scheduler.mode === 'idle') audio.startLoop(schedule.beat, reduceMotion);
  } else if (state === 'recovery') {
    if (audio.scheduler.mode !== 'score') replay();
  }
}

/**
 * Sound is enabled by default: called once on load, and again from any user
 * gesture when the browser's autoplay policy blocked the first attempt. The
 * engine creates the AudioContext and asks it to run without blocking; as
 * soon as the context reaches 'running', `onStateChange` starts the matching
 * soundtrack. If there is no Web Audio at all, the opening still runs.
 */
function enableAudio() {
  const running = audio.activate();
  if (running && !soundtrackStarted) {
    soundtrackStarted = true;
    startSoundtrackForState();
  } else if (!audio.ctx && state === 'boot' && !boot.started) {
    boot.start();
  }
  updateAudioUi();
  return running;
}

audio.onStateChange = (ctxState) => {
  if (ctxState === 'running') {
    if (!soundtrackStarted) {
      soundtrackStarted = true;
      startSoundtrackForState();
    }
  } else {
    soundtrackStarted = false;
  }
  updateAudioUi();
};

/* ====================================================================== */
/*  Cinematic event wiring — visuals and soundtrack share these events      */
/* ====================================================================== */

function santaMetrics() {
  const santaH = 1160 * layout.s;
  return {
    santaH,
    cx: layout.ox + 500 * layout.s,
    cy: layout.oy + 560 * layout.s,
  };
}

bus.on('recovery_started', () => {
  if (audioRunning()) audio.onRecoveryStarted(schedule.beat, reduceMotion);
  updateAudioUi();
});

bus.on('impact', (ev) => {
  // The monochrome cut begins: arm the frame controller and stop the gather
  // streams. Snow, sparks and warm gold are released later, at colour restore.
  const m = santaMetrics();
  impact.fire(m.cx, m.cy, m.santaH);
  energy.onImpact();
  if (audioRunning()) audio.onImpact(ev.data, schedule.beat, reduceMotion);
});

bus.on('santa_revealed', (ev) => {
  if (audioRunning()) audio.onRevealed(ev, schedule.beat, reduceMotion);
  enterScene();
});

bus.on('lights_activated', (ev) => {
  // The visual cascade is driven by timeline time in scene.renderLights().
  // Audio enters on the same cue with a celesta + sleigh cascade.
  if (audioRunning()) audio.onLights(ev, reduceMotion);
});

bus.on('ui_reveal', () => {
  uiRevealed = true;
  uiRoot.classList.add('is-live');
  uiRoot.setAttribute('aria-hidden', 'false');
});

bus.on('scene_settled', (ev) => {
  settled = true;
  document.body.classList.add('is-settled');
  if (audioRunning()) audio.onSettled(ev, schedule.beat);
});

/* ====================================================================== */
/*  State machine                                                         */
/* ====================================================================== */

function emitTerminalComplete(skipped) {
  bus.emit('terminal_complete', {
    t: 0,
    wall: 0,
    phase: 'boot',
    data: { skipped, bootDuration: +boot.duration.toFixed(3) },
  });
}

function enterRecovery() {
  state = 'recovery';
  sceneTime = 0;
  settled = false;
  uiRevealed = false;
  frozen = false;
  restoreFired = false;
  lastPhase = '';
  boot.hide();
  hudRoot.classList.remove('is-cut');
  uiRoot.classList.remove('is-live');
  uiRoot.setAttribute('aria-hidden', 'true');
  hudRoot.classList.add('is-live');
  hudRoot.setAttribute('aria-hidden', 'false');
  document.body.classList.remove('is-booting', 'is-settled');
  document.body.classList.add('in-recovery');
  document.body.dataset.state = 'recovery';
  document.title = 'Recovering Santa… · 404: SANTA NOT FOUND';
  updateAudioUi();

  if (schedule.beat.reduceMotion !== reduceMotion) rebuildSchedule();
  const B = schedule.beat;
  timeline.reset(performance.now());
  impact.configure(schedule);
  recovery.reset(figure.targets, layout, layout.portrait || w < 760, reduceMotion, {
    delay: B.tGather,
    duration: B.tImpact - B.tGather,
  });
  energy.reset(1224);
  bursts.clear();
  camera.set(1, 0, 0, 0);
  figure.waveBoost = 0;
  scene.surge = 0;

  hudCache.pct = -1;
  hudCache.frags = -1;
  hudCache.status = '';
  hudCache.phase = '';
  updateCinematic(0);
  document.body.dataset.phase = 'silence';
  lastPhase = 'silence';
  updateHud();
  timeline.update(0, performance.now());
}

function enterScene() {
  state = 'scene';
  sceneTime = 0;
  recovery.active = false;
  boot.hide();
  hudRoot.classList.remove('is-live');
  hudRoot.setAttribute('aria-hidden', 'true');
  document.body.classList.remove('in-recovery', 'is-cut');
  document.body.dataset.state = 'scene';
  document.title = 'Santa, found. · 404: SANTA NOT FOUND';
  updateAudioUi();
  // re-applying the current theme gives the bulbs a soft surge on arrival
  setAmbience(ambienceOn);
  applyMode(modeIndex);
}

function updateHud() {
  const p = recovery.progress;
  const pct = Math.floor(p * 1000) / 10; // 0..100 in 0.1 steps
  if (pct !== hudCache.pct) {
    hudCache.pct = pct;
    rhCount.textContent = `${pct.toFixed(1).padStart(5, '0')}%`;
    rhBarFill.style.width = `${(p * 100).toFixed(2)}%`;
  }
  const arrived = recovery.arrived;
  if (arrived !== hudCache.frags) {
    hudCache.frags = arrived;
    rhFrags.textContent = `${formatInt(arrived)} / ${formatInt(recovery.total)} FRAGMENTS`;
  }
  const ph = timeline.phaseId;
  let status;
  let phase;
  if (ph === 'silence') {
    status = 'LISTENING FOR BELIEF';
    phase = 'PHASE 01 / 05';
  } else if (ph === 'gathering') {
    status =
      p < 0.28
        ? 'ACQUIRING SIGNAL'
        : p < 0.6
          ? 'TRACING SILHOUETTE'
          : p < 0.86
            ? 'ASSEMBLING SUBJECT'
            : 'LOCKING BELIEF';
    phase = 'PHASE 02 / 05';
  } else {
    status = 'MATTER RESTORED';
    phase = 'PHASE 03 / 05';
  }
  if (status !== hudCache.status) {
    hudCache.status = status;
    rhStatus.textContent = status;
  }
  if (phase !== hudCache.phase) {
    hudCache.phase = phase;
    rhPhase.textContent = phase;
  }
}

/* ====================================================================== */
/*  Cinematic director — derives every envelope from timeline time        */
/* ====================================================================== */

function rebuildSchedule() {
  schedule = buildSchedule(reduceMotion);
  timeline = new Timeline(bus, schedule);
  impact.configure(schedule);
}

function updateCinematic(dt) {
  const B = schedule.beat;
  const T = timeline.t;
  const r = reduceMotion;
  const santaH = 1160 * layout.s;
  const cx = layout.ox + 500 * layout.s;
  const cy = layout.oy + 560 * layout.s;

  cin.t = T;
  cin.phase = timeline.phaseId;
  cin.reduceMotion = r;
  cin.cx = cx;
  cin.cy = cy;
  cin.santaH = santaH;
  cin.w = w;
  cin.h = h;

  // ---- environment clock: slows for the silence/build, freezes for the cut ----
  let envRate = 1;
  if (T < B.tGather) envRate = r ? 0.55 : 0.24;
  else if (T < B.tImpact) envRate = r ? 0.7 : 0.35;
  else if (T < B.tBlackout) envRate = r ? 0.2 : 0.015; // Beat A: almost frozen
  else if (T < B.tRestore) envRate = r ? 0.25 : 0; // Beats B-D: frozen
  else if (T < B.tResolve) envRate = lerp(r ? 0.55 : 0.5, 1, smoothstep(B.tRestore + (r ? 0.1 : 0.25), B.tResolve, T));
  else envRate = 1;
  cin.envRate = envRate;
  envTime += dt * envRate;

  // ---- energy gathering ----
  const gk = clamp((T - B.tGather) / Math.max(0.001, B.tImpact - B.tGather), 0, 1);
  cin.gatherK = T >= B.tGather && T < B.tImpact ? gk : 0;
  cin.energy = T < B.tGather ? 0 : T < B.tImpact ? smoothstep(0, 0.95, gk) * (0.72 + 0.28 * gk) : 0;
  cin.voidGlow = T < B.tImpact ? Math.pow(cin.energy, 1.45) : 0;

  // ---- the quiet valley melts into the digital void; gone by the impact ----
  cin.voidMix = T >= B.tImpact ? 0 : smoothstep(B.tGather - (r ? 0.3 : 0.55), B.tGather + 0.12, T);

  // ---- valley darkness (silence, then Beat A's near-black hush) ----
  let dim = 0.55 + 0.31 * smoothstep(0, r ? 0.25 : 0.45, T);
  if (T >= B.tImpact && T < B.tBlackout) {
    dim = r ? 0.82 : lerp(0.86, 0.955, smoothstep(0, 0.07, T - B.tImpact));
  }
  cin.silenceDim = dim;

  // ---- arrival envelopes: colour snaps back at Beat E (or at impact when reduced) ----
  const arrAge = T - (r ? B.tImpact : B.tRestore);
  const AD = Math.max(0.001, B.arrivalDur);
  let envBloom = 0;
  let veil = 0;
  let rays = 0;
  let aura = 0;
  let groundGlow = 0;
  let auroraBoost = 0;
  let glintBoost = 0;
  let wave = 0;
  let revealBloom = 0;
  if (arrAge >= 0) {
    envBloom = 1; // hard cut back to the full colour palette
    veil = (r ? 0.12 : 0.2) * (1 - smoothstep(0, r ? 0.22 : 0.1, arrAge));
    const rayIn = smoothstep(0, r ? 0.45 : 0.62, arrAge);
    const rayOut = 1 - smoothstep(B.tResolve + 0.02, B.tResolve + (r ? 0.45 : 1.0), T);
    rays = rayIn * rayOut * (r ? 0.5 : 1);
    const auraIn = smoothstep(0, r ? 0.45 : 0.5, arrAge);
    const auraOut = 1 - smoothstep(B.tResolve, B.tResolve + (r ? 0.45 : 0.95), T);
    aura = auraIn * auraOut;
    groundGlow = smoothstep(0, 0.4, arrAge) * (1 - smoothstep(B.tResolve, B.tResolve + (r ? 0.4 : 0.75), T));
    auroraBoost =
      (r ? 0.35 : 1) *
      smoothstep(0, 0.3, arrAge) *
      Math.exp(-Math.max(0, arrAge - 0.3) * 1.3) *
      (1 - smoothstep(B.tResolve + 0.15, B.tSettled, T));
    glintBoost = (r ? 0.4 : 1) * smoothstep(0, 0.12, arrAge) * Math.exp(-arrAge * 2.3);
    wave = smoothstep(0, 0.35, arrAge) * (1 - smoothstep(B.tResolve - 0.3, B.tSettled, T)) * (r ? 0.35 : 1);
    revealBloom = (r ? 0.55 : 1.05) * smoothstep(0, 0.05, arrAge) * Math.exp(-arrAge * 2.9);
  }
  cin.envBloom = envBloom;
  cin.veil = veil;
  cin.rays = rays;
  cin.aura = aura;
  cin.groundGlow = groundGlow;
  cin.auroraBoost = auroraBoost;
  cin.glintBoost = glintBoost;
  cin.wave = wave;
  cin.revealBloom = revealBloom;
  // front layer (snow, foreground, motes) is suppressed during the cut
  cin.frontAlpha = !r && T >= B.tImpact && T < B.tRestore ? 0 : 1;
  figure.waveBoost = wave;

  // ---- deliberate bulb cascade ----
  if (T < B.tLights) cin.lightsProc = 0;
  else if (T >= B.tLights + B.lightsDur) cin.lightsProc = 1;
  else cin.lightsProc = (T - B.tLights) / B.lightsDur;

  // ---- snow: frozen through the cut, released hard on colour restore ----
  if (T < B.tGather) cin.snowSpeed = r ? 0.55 : 0.25;
  else if (T < B.tImpact) cin.snowSpeed = 0.2;
  else if (T < B.tRestore) cin.snowSpeed = 0;
  else cin.snowSpeed = lerp(0.92, 1, smoothstep(0, 0.5, T - B.tRestore));

  // ---- golden dust: gathered during the build, scattered on restore ----
  let pull;
  if (T < B.tGather) pull = 0.12 * smoothstep(0.2, B.tGather, T);
  else if (T < B.tImpact) pull = 0.12 + 0.82 * smoothstep(B.tGather, B.tImpact - 0.05, T);
  else pull = 0.94 * (1 - smoothstep(B.tRestore, B.tRestore + (r ? 0.3 : 0.5), T));
  cin.dustPull = r ? pull * 0.55 : pull;
  const rAge = T - B.tRestore;
  const kick = rAge >= 0 && rAge < 1.6 ? Math.exp(-rAge * 2.6) : 0;
  cin.dustKick = r ? kick * 0.18 : kick;

  // ---- aura motes: gather in the silence, gone during the cut, aura on arrival ----
  if (T < B.tGather) cin.auraVis = 0.5 * smoothstep(0.18, B.tGather + 0.2, T);
  else if (T < B.tImpact) cin.auraVis = 0.55 + 0.35 * smoothstep(B.tGather, B.tImpact, T);
  else if (T < B.tRestore) cin.auraVis = r ? 0.3 : 0;
  else if (T < B.tSettled)
    cin.auraVis = (r ? 0.7 : 0.95) * smoothstep(0, r ? 0.35 : 0.4, T - B.tRestore) * (1 - smoothstep(B.tResolve, B.tSettled, T));
  else cin.auraVis = 0;

  // ---- central golden beacon (silence + gathering only) ----
  let coreK = 0;
  let coreSize = 0.2;
  if (T < B.tGather) {
    const k = smoothstep(r ? 0.08 : 0.22, B.tGather, T);
    coreK = 0.56 * k * k * (0.86 + 0.14 * Math.sin(time * 2.6));
    coreSize = 0.1 + 0.14 * k;
  } else if (T < B.tImpact) {
    const e = cin.energy;
    coreK = 0.5 + 0.5 * e;
    coreSize = 0.24 + 0.55 * e * e;
    // the beacon tightens just before the cut
    coreSize *= 1 - 0.35 * smoothstep(B.tImpact - 0.2, B.tImpact, T);
  }
  cin.coreK = clamp(coreK, 0, 1.3);
  cin.coreSize = coreSize;

  // ---- camera: slow push-in, short controlled impact punch + roll + shake, settle ----
  let zoom = 1;
  let shx = 0;
  let shy = 0;
  let roll = 0;
  if (!r) {
    const zMax = 0.055;
    if (T < B.tReveal) {
      zoom = 1 + zMax * easeInOutCubic(clamp(T / Math.max(0.001, B.tImpact - 0.15), 0, 1));
    } else if (T < B.tSettled) {
      const q = clamp((T - B.tReveal) / Math.max(0.001, B.cameraSettleDur), 0, 1);
      zoom = 1 + zMax * (1 - easeInOutCubic(q));
    }
    zoom += impact.punch * PUNCH_ZOOM; // zero outside the impact window
    const fx = cx;
    const fy = layout.oy + 545 * layout.s;
    camera.setFocus(fx, fy);
    camera.set(zoom, 0, 0);
    const rollMax = camera.safeRoll(w, h);
    roll = -impact.roll * rollMax;
    camera.set(zoom, 0, 0, roll);
    const limit = camera.shakeLimit(w, h);
    const amp = Math.min(clamp(santaH * 0.02, 6, 15), limit);
    shx = impact.shakeX() * amp;
    shy = impact.shakeY() * amp;
  }
  camera.set(zoom, shx, shy, roll);

  impactCam.dx = camera.sx;
  impactCam.dy = camera.sy;
  impactCam.zoom = camera.zoom;
  impactCam.roll = camera.roll;

  // ---- phase bookkeeping (CSS hooks + HUD fade for the cut) ----
  if (cin.phase !== lastPhase) {
    lastPhase = cin.phase;
    document.body.dataset.phase = cin.phase;
    const cut = cin.phase === 'impact' && !r;
    document.body.classList.toggle('is-cut', cut);
    if (cut) hudRoot.classList.add('is-cut');
    else hudRoot.classList.remove('is-cut');
  }
}

/* ====================================================================== */
/*  Per-frame update                                                      */
/* ====================================================================== */

function update(dt, now) {
  bursts.update(dt);

  if (state === 'boot') {
    envTime += dt * 0.4;
    if (boot.update(dt)) {
      bus.resetLog();
      emitTerminalComplete(false);
      enterRecovery();
    }
    return;
  }

  timeline.update(timeline.t + dt, now);
  // Advance the impact envelopes before the camera reads shake offsets so the
  // shake starts on the exact impact frame (no one-frame lag).
  {
    const santaH = 1160 * layout.s;
    impact.update(timeline.t, schedule.beat, layout.ox + 500 * layout.s, layout.oy + 560 * layout.s, santaH);
  }
  updateCinematic(dt);
  // Beat E — colour restoration: release the frozen snow, warm sparks and dust
  if (state === 'recovery' && !restoreFired && timeline.t >= schedule.beat.tRestore - 1e-6) {
    restoreFired = true;
    const m = santaMetrics();
    scene.triggerSnowShock(m.cx, m.cy, 1);
    bursts.spawnImpact(m.cx, m.cy, clamp(m.santaH / 820, 0.55, 1.4), reduceMotion, true);
  }
  scene.update(dt, envTime);

  energyParams.gatheringK = cin.gatherK;
  energyParams.auraVis = cin.auraVis;
  energyParams.rate = cin.envRate;
  energyParams.reduced = reduceMotion;
  energy.update(dt, time, cin.cx, cin.cy, cin.santaH, energyParams);

  if (state === 'scene') {
    sceneTime += dt;
    figure.update(dt);
  } else {
    recovery.update(dt);
    updateHud();
    figure.update(dt * 0.6);
  }
}

/* ====================================================================== */
/*  Rendering                                                             */
/* ====================================================================== */

/** Tiny golden beacon that appears in the silence and swells while Santa assembles. */
function drawCore() {
  const k = cin.coreK;
  if (k <= 0.004) return;
  const { cx, cy, santaH } = cin;
  const s = santaH * cin.coreSize;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp(k, 0, 1);
  ctx.drawImage(scene.sprites.glows.gold, cx - s / 2, cy - s / 2, s, s);
  const ss = s * 0.34 * (0.88 + 0.12 * Math.sin(time * 5.1));
  ctx.globalAlpha = clamp(k * 1.05, 0, 1);
  ctx.drawImage(figure.starWarm, cx - ss / 2, cy - ss / 2, ss, ss);
  ctx.restore();
}

/** The dimmed, hushed winter valley seen during the silence. */
function drawSilentScene() {
  scene.renderSky(ctx, envTime);
  scene.renderAurora(ctx, envTime);
  scene.renderTerrain(ctx);
  scene.renderLights(ctx, envTime); // lightsProc = 0 → cable only
  scene.renderHalo(ctx, envTime, layout);
  scene.renderFront(ctx, envTime);
  ctx.save();
  ctx.fillStyle = '#030711';
  ctx.globalAlpha = clamp(cin.silenceDim, 0, 0.96);
  ctx.fillRect(-24, -24, w + 48, h + 48);
  ctx.restore();
}

function renderBoot() {
  ctx.fillStyle = '#03060d';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.globalAlpha = 0.55;
  ctx.drawImage(scene.voidCanvas, 0, 0, w, h);
  ctx.restore();
}

/** Beat A — absolute silence: the valley is nearly swallowed by dark, one white-hot point remains. */
function renderBeatA() {
  drawSilentScene();
  sakuga.drawFocus(ctx, cin.cx, cin.cy, cin.santaH, impact.u, scene.sprites.glows.gold, figure.starWarm);
}

/** Beats B–D — the monochrome sakuga cut, drawn in screen space with its own camera. */
function renderSakuga() {
  const B = schedule.beat;
  const T = timeline.t;
  if (T < B.tSilhouette) {
    const span = Math.max(1e-4, B.tSilhouette - B.tBlackout);
    sakuga.drawBlackout(ctx, dpr, impactCam, (T - B.tBlackout) / span);
  } else if (T < B.tOverpower) {
    const span = Math.max(1e-4, B.tOverpower - B.tSilhouette);
    sakuga.drawSilhouette(ctx, dpr, impactCam, (T - B.tSilhouette) / span, figure, layout);
  } else {
    const span = Math.max(1e-4, B.tRestore - B.tOverpower);
    sakuga.drawOverpower(ctx, dpr, impactCam, (T - B.tOverpower) / span, figure, layout);
  }
}

/** Silence → gathering: void, fragments, golden beacon and energy streams. */
function renderRecovery() {
  const p = recovery.progress;

  // ---- backdrop: the valley melts into the digital void ----
  if (cin.voidMix < 0.999) drawSilentScene();
  if (cin.voidMix > 0.001) scene.renderVoid(ctx, envTime, p, cin.voidMix);

  // ---- behind Santa: orbiting aura motes and the golden beacon ----
  energy.drawBack(ctx);
  drawCore();

  // ---- the existing reconstruction: fragments lock into the figure ----
  if (p > 0) recovery.draw(ctx, time);
  const a = recovery.figureAlpha;
  if (a > 0.003) figure.draw(ctx, layout, time, a);

  // ---- spiral streams + near aura in front ----
  energy.drawFront(ctx);
}

function renderScene() {
  // ---- winter valley, halo, rays (camera space) ----
  scene.renderSky(ctx, envTime);
  scene.renderAurora(ctx, envTime);
  // rays sit in the sky dome, behind the ridgeline, so they never wash out the snow
  scene.renderRays(ctx, envTime, layout, cin.rays * 1.25);
  scene.renderTerrain(ctx);
  scene.renderLights(ctx, envTime);
  scene.renderHalo(ctx, envTime, layout);

  // ---- crossfade the void away as the world blooms in ----
  if (cin.envBloom < 0.999) {
    ctx.save();
    ctx.globalAlpha = 1 - cin.envBloom;
    ctx.drawImage(scene.voidCanvas, 0, 0, w, h);
    ctx.restore();
  }

  // ---- brief shadow lifting off the valley as the gold light takes over ----
  if (cin.veil > 0.004) {
    ctx.save();
    ctx.fillStyle = '#030710';
    ctx.globalAlpha = clamp(cin.veil, 0, 0.8);
    ctx.fillRect(-24, -24, w + 48, h + 48);
    ctx.restore();
  }

  // ---- warm gold light pooling out from behind Santa at the moment of restore ----
  if (cin.revealBloom > 0.004) {
    const s = cin.santaH * (1.8 + 0.45 * cin.revealBloom);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = clamp(cin.revealBloom * 0.5, 0, 1);
    ctx.drawImage(scene.sprites.glows.gold, cin.cx - s / 2, cin.cy - s / 2, s, s);
    // tight warm core right behind his shoulders
    const s2 = cin.santaH * (0.9 + 0.2 * cin.revealBloom);
    ctx.globalAlpha = clamp(cin.revealBloom * 0.32, 0, 1);
    ctx.drawImage(scene.sprites.glows.gold, cin.cx - s2 / 2, cin.cy - s2 * 0.56, s2, s2);
    ctx.restore();
  }

  // ---- orbiting aura motes (behind), then Santa, then the near motes + front ----
  energy.drawBack(ctx);
  figure.draw(ctx, layout, time, 1);
  energy.drawFront(ctx);
  scene.renderFront(ctx, envTime);
}

function render() {
  const B = schedule.beat;
  const T = timeline.t;
  if (state === 'boot') {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderBoot();
  } else if (state === 'recovery' && !reduceMotion && T >= B.tBlackout && T < B.tRestore) {
    // Beats B–D: full-screen monochrome impact frames (own camera transform)
    renderSakuga();
  } else {
    camera.apply(ctx, dpr);
    if (state === 'recovery') {
      if (reduceMotion && T >= B.tImpact) {
        // reduced motion: colour stays, a soft monochrome veil dissolves away
        renderScene();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        sakuga.drawGentleVeil(
          ctx,
          dpr,
          clamp((T - B.tImpact) / Math.max(1e-4, B.tReveal - B.tImpact), 0, 1),
          figure,
          layout,
        );
      } else if (T >= B.tRestore) {
        // Beat E: colour restoration (hard cut back to the full scene + gold light)
        renderScene();
      } else if (T >= B.tImpact) {
        renderBeatA();
      } else {
        renderRecovery();
      }
    } else {
      renderScene();
    }
  }

  // Beat E — paper shards leaving over the returning colour frame
  if (state === 'recovery' && !reduceMotion && T >= B.tRestore && T < B.tRestoreEnd) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sakuga.drawRestorePeel(ctx, dpr, (T - B.tRestore) / Math.max(1e-4, B.tRestoreEnd - B.tRestore));
  }

  // pooled click / release sparks sit on top in screen space
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  bursts.render(ctx);
}

/* ====================================================================== */
/*  Main loop, resize & visibility                                        */
/* ====================================================================== */

function samplePerformance(rawDt) {
  if (lockQuality || reduceMotion || state === 'boot' || frozen || qualityIdx >= QUALITY_STEPS.length - 1) return;
  if (perfHold > 0) {
    perfHold -= rawDt;
    return;
  }
  if (!(rawDt > 0) || rawDt > 0.4) return;
  perfTime += rawDt;
  perfFrames++;
  if (perfTime < 1.1) return;

  const avg = perfTime / perfFrames;
  perfTime = 0;
  perfFrames = 0;
  if (avg > 0.032) {
    qualityIdx++;
    perfHold = 1.5;
    perfTime = 0;
    perfFrames = 0;
    queueResize();
  }
}

function frame(now) {
  if (!running) return;
  rafId = requestAnimationFrame(frame);

  const rawDt = (now - last) / 1000;
  if (resizeQueued) {
    resizeQueued = false;
    applyResize();
  }

  last = now;
  let dt = rawDt;
  if (!(dt > 0)) dt = 1 / 60;
  if (dt > 0.05) dt = 0.05;
  if (freezeAt !== null && state !== 'boot') {
    if (timeline.t >= freezeAt - 1e-6) {
      frozen = true;
      dt = 0;
    } else if (timeline.t + dt >= freezeAt - 1e-6) {
      // land exactly on the requested timeline second (frame-accurate QA freezes)
      dt = Math.max(0, freezeAt - timeline.t);
    }
  }
  if (!frozen) samplePerformance(rawDt);
  time += dt;

  update(dt, now);
  // Look-ahead audio scheduling runs off the AudioContext clock, driven here
  // once per animation frame (never from setTimeout).
  audio.sync(state === 'boot' ? boot.t : timeline.t, now);
  render();
}

function startLoop() {
  if (running) return;
  running = true;
  last = performance.now();
  rafId = requestAnimationFrame(frame);
}

function stopLoop() {
  running = false;
  cancelAnimationFrame(rafId);
}

function applyResize() {
  w = Math.max(280, window.innerWidth);
  h = Math.max(320, window.innerHeight);
  dpr = Math.min(window.devicePixelRatio || 1, 2) * QUALITY_STEPS[qualityIdx];
  canvas.width = Math.max(1, Math.round(w * dpr));
  canvas.height = Math.max(1, Math.round(h * dpr));

  layout = computeLayout(w, h);
  document.body.classList.toggle('layout-portrait', layout.portrait);
  document.body.classList.toggle('layout-wide', !layout.portrait);

  scene.resize(w, h, dpr, layout, reduceMotion);
  sakuga.setLayout(w, h, layout);
  if (state === 'recovery') recovery.setLayout(layout);
}

function queueResize() {
  if (resizeQueued) return;
  resizeQueued = true;
  // If the loop is paused (hidden tab), make sure the resize still lands.
  if (!running)
    requestAnimationFrame(() => {
      resizeQueued = false;
      applyResize();
    });
}

/* ====================================================================== */
/*  Interaction                                                           */
/* ====================================================================== */

function burstAt(x, y, power = 1) {
  bursts.spawn(x, y, power);
}

function skipBoot() {
  if (state !== 'boot' || !boot.canSkip) return false;
  bus.resetLog();
  emitTerminalComplete(true);
  enterRecovery();
  return true;
}

function replay() {
  bus.resetLog();
  enterRecovery();
}

canvas.addEventListener('pointerdown', (e) => {
  if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;
  if (state === 'boot') return;
  burstAt(e.clientX, e.clientY, e.pointerType === 'mouse' ? 1 : 0.92);
});

terminalRoot.addEventListener('pointerdown', () => {
  skipBoot();
});

if (btnBootSound) {
  btnBootSound.addEventListener('pointerdown', (e) => e.stopPropagation());
  btnBootSound.addEventListener('click', (e) => {
    e.stopPropagation();
    if (!audioRunning()) enableAudio();
    else toggleAudioMute();
  });
}

if (btnAudioEnable) btnAudioEnable.addEventListener('click', () => enableAudio());
if (btnAudioMute) btnAudioMute.addEventListener('click', () => toggleAudioMute());
if (audioVolume) {
  audioVolume.addEventListener('input', () => {
    audio.setVolume(Number(audioVolume.value) / 100);
    saveAudioPrefs();
    updateAudioUi();
  });
}

// If the browser blocked autoplay on load, the very first interaction
// anywhere on the page resumes the context (and starts the soundtrack).
// Sound buttons are skipped here so their own click handlers can decide
// between "start sound" and "toggle mute".
function resumeAudioOnGesture(e) {
  if (audioRunning() || !audio.ctx) return;
  const t = e.target;
  if (t instanceof Element && t.closest('#btn-boot-sound, #btn-audio-enable, #btn-audio-mute')) return;
  enableAudio();
}
window.addEventListener('pointerdown', resumeAudioOnGesture, true);
window.addEventListener('keydown', resumeAudioOnGesture, true);
window.addEventListener('touchstart', resumeAudioOnGesture, { capture: true, passive: true });

btnReplay.addEventListener('click', replay);

btnLights.addEventListener('click', () => applyMode(modeIndex + 1));

btnAmbience.addEventListener('click', () => setAmbience(!ambienceOn));

window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  // Auto-repeat from a key held across the opening must not skip the boot or
  // fire extra bursts once the first press has started the soundtrack.
  if (e.repeat) return;

  const target = e.target;

  if (state === 'boot') {
    if (target === btnBootSound && (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar')) return;
    if (['Tab', 'Shift', 'Control', 'Alt', 'Meta', 'Escape', 'CapsLock'].includes(e.key)) return;
    if (skipBoot()) e.preventDefault();
    return;
  }

  const onButton = target instanceof HTMLElement && (target.tagName === 'BUTTON' || target.tagName === 'A');

  if (e.key === ' ' || e.key === 'Enter') {
    if (onButton) return;
    if (state === 'scene' || state === 'recovery') {
      e.preventDefault();
      const cx = layout.ox + 500 * layout.s;
      const cy = layout.oy + 600 * layout.s;
      burstAt(cx, cy, 1.15);
    }
    return;
  }

  const k = e.key.toLowerCase();
  if (k === 'r') {
    e.preventDefault();
    replay();
  } else if (k === 'l') {
    e.preventDefault();
    applyMode(modeIndex + 1);
  } else if (k === 's') {
    e.preventDefault();
    if (!audioRunning()) enableAudio();
    else toggleAudioMute();
  } else if (k === 'a' || k === 'm') {
    e.preventDefault();
    setAmbience(!ambienceOn);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stopLoop();
    // Freeze the AudioContext too so the score never runs on without its picture.
    if (audio.ctx) audio.suspend();
  } else {
    if (audio.ctx) audio.resume();
    startLoop();
  }
});

window.addEventListener('resize', queueResize);
window.addEventListener('orientationchange', queueResize);

if (typeof motionQuery.addEventListener === 'function') {
  motionQuery.addEventListener('change', (e) => {
    reduceMotion = e.matches;
    document.body.classList.toggle('reduced-motion', reduceMotion);
    rebuildSchedule();
    if (state === 'boot' || (state === 'scene' && settled)) {
      applyResize();
    } else {
      bus.resetLog();
      enterRecovery();
    }
  });
}

/* ====================================================================== */
/*  Boot                                                                  */
/* ====================================================================== */

document.body.classList.toggle('reduced-motion', reduceMotion);
document.body.dataset.state = 'boot';
applyResize();
applyMode(0);
setAmbience(true);
updateAudioUi();

/** Jump straight to the settled, interactive scene (deep link ?start=scene). */
function jumpToIdle() {
  schedule = buildSchedule(reduceMotion);
  timeline = new Timeline(bus, schedule);
  impact.configure(schedule);
  const B = schedule.beat;
  timeline.reset(performance.now());
  timeline.cursor = timeline.events.length;
  timeline.phaseIndex = timeline.phases.length - 1;
  timeline.setTime(B.tSettled + 0.5, performance.now());
  recovery.reset(figure.targets, layout, layout.portrait || w < 760, reduceMotion, {
    delay: B.tGather,
    duration: B.tImpact - B.tGather,
  });
  recovery.active = false;
  recovery.raw = B.tImpact + 1;
  recovery.time = recovery.duration;
  recovery.progress = 1;
  recovery.arrived = recovery.total;
  energy.reset(1224);
  impact.reset();
  camera.set(1, 0, 0, 0);
  restoreFired = true;
  enterScene();
  hudRoot.classList.remove('is-cut');
  document.body.classList.remove('is-cut');
  uiRevealed = true;
  settled = true;
  uiRoot.classList.add('is-live');
  uiRoot.setAttribute('aria-hidden', 'false');
  document.body.classList.add('is-settled');
  document.body.dataset.phase = 'idle';
  lastPhase = 'idle';
  sceneTime = 8;
  updateCinematic(0);
  scene.surge = 0;
  updateHud();
}

// Optional deep links for visual checks: ?start=scene | ?start=recovery
// (add &freeze=<seconds> to hold the cinematic timeline on an exact frame)
const startParam = query.get('start');
if (startParam === 'scene') {
  boot.hide();
  jumpToIdle();
} else if (startParam === 'recovery') {
  boot.hide();
  bus.resetLog();
  enterRecovery();
} else {
  // Hold the opening on a standby prompt instead of letting it run silently:
  // if audio can play right now, enableAudio() below starts it at once; if the
  // browser blocks autoplay, the first click / tap / key resumes audio and
  // starts the terminal from the top, so the boot ambience and the full score
  // (including the impact) are never lost.
  boot.waitForAudio();
}
// Soundtrack on by default: create the AudioContext and request playback
// immediately. Where the browser's autoplay policy holds it suspended, the
// first gesture anywhere resumes it (see resumeAudioOnGesture).
enableAudio();
startLoop();

// Small read-only introspection + a tiny named-event API for automation and
// the soundtrack.
window.__santa = {
  snapshot() {
    const lastEv = bus.log.length ? bus.log[bus.log.length - 1] : null;
    return {
      state,
      running,
      phase: timeline.phaseId,
      timelineT: +timeline.t.toFixed(3),
      settled,
      uiLive: uiRevealed,
      sceneTime: +sceneTime.toFixed(2),
      bootT: +boot.t.toFixed(2),
      bootDuration: +boot.duration.toFixed(2),
      recovery: +recovery.progress.toFixed(3),
      fragments: figure.targets.count,
      arrived: recovery.arrived,
      mode: LIGHT_MODES[modeIndex].name,
      ambience: ambienceOn,
      reduced: reduceMotion,
      quality: QUALITY_STEPS[qualityIdx],
      camera: {
        zoom: +camera.zoom.toFixed(4),
        shakeX: +camera.sx.toFixed(2),
        shakeY: +camera.sy.toFixed(2),
        roll: +camera.roll.toFixed(4),
      },
      fx: {
        flash: +impact.flash.toFixed(3),
        silhouette: +impact.silhouette.toFixed(3),
        glitch: +impact.glitch.toFixed(3),
        mono: +impact.mono.toFixed(3),
        slash: +impact.slash.toFixed(3),
        punch: +impact.punch.toFixed(3),
        stage: impact.stageName,
        beatU: +impact.u.toFixed(3),
        rays: +cin.rays.toFixed(3),
        lights: +cin.lightsProc.toFixed(3),
        aura: +cin.aura.toFixed(3),
        wave: +cin.wave.toFixed(3),
        streams: energy.activeStreams,
      },
      frozen,
      eventCount: bus.total,
      lastEvent: lastEv ? lastEv.name : null,
      layout,
      viewport: { w, h, dpr },
      audio: (() => {
        const a = audio.snapshot();
        return {
          activated: a.activated,
          ctxState: a.ctxState,
          paused: a.paused,
          muted: a.muted,
          volume: a.volume,
          effectiveGain: a.effectiveGain,
          mode: a.mode,
          section: a.section,
          timelineT: a.timelineT,
          activeVoices: a.activeVoices,
          musicGain: a.musicGain,
          fxGain: a.fxGain,
          rate: a.rate,
          codaEnd: a.codaEnd,
          loopLen: a.loopLen,
        };
      })(),
    };
  },
  /** Procedural soundtrack: activation, mix controls and QA snapshots. */
  audio: {
    activate: () => enableAudio(),
    snapshot: () => audio.snapshot(),
    get muted() {
      return audio.muted;
    },
    set muted(v) {
      audio.setMuted(v);
      saveAudioPrefs();
      updateAudioUi();
    },
    setVolume(v) {
      const out = audio.setVolume(v);
      saveAudioPrefs();
      updateAudioUi();
      return out;
    },
    toggleMute: () => toggleAudioMute(),
    dispose: () => audio.dispose(),
  },
  /** Subscribe to timeline events: terminal_complete, recovery_started, energy_gathering, impact, santa_revealed, lights_activated, ui_reveal, scene_settled. */
  on(name, handler) {
    return bus.on(name, handler);
  },
  off(name, handler) {
    bus.off(name, handler);
  },
  /** Scheduled animation-time (seconds from recovery start) of a timeline event. */
  timeTo(name) {
    return timeline.timeOf(name);
  },
  /** Copy of the events fired during the current run, with timing payloads. */
  history() {
    return bus.log.map((e) => ({ ...e }));
  },
  /** Phase list for the active schedule. */
  phases() {
    return schedule.phases.map((p) => ({ ...p }));
  },
};
