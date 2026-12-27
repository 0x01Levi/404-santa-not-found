# Technical Architecture

**404: SANTA NOT FOUND — The Christmas Recovery Protocol**
Submission source: `SANTA-SUBMISSION/` · Corresponding to package `santa-404-recovery-protocol@1.0.0`

This document describes how the finished piece is built, as verified by reading the source and exercising the production build. File and symbol names refer to this submission. Numbers are taken from code or from the QC runs recorded at the end of this document.

---

## 1. At a glance

| | |
| --- | --- |
| Kind | Single-page, client-side interactive procedural artwork |
| Language | Modern JavaScript (ES modules), CSS, HTML — no TypeScript, no frameworks |
| Rendering | Canvas 2D (one full-viewport canvas plus offscreen-baked layers), CSS overlays and UI |
| Sound | Web Audio API only — oscillators, noise buffers, filters, convolution with a generated impulse response, dynamics |
| Build | Vite 8.4.4, `base: './'`, build target `es2020` |
| Runtime dependencies | Two font packages only (`@fontsource-variable/fraunces`, `@fontsource/ibm-plex-mono`, both 5.3.2, font files OFL-1.1) |
| Code size | 38 JS modules (13,399 lines) + 2,100 CSS lines under `src/`; `index.html` 172 lines; dev-only Audio Lab 214 lines |
| Production output | `dist/index.html` 8.61 kB · `index-D6WnJF38.css` 29.50 kB (gzip 7.49 kB) · `index-cXSeDBGK.js` 194.33 kB (gzip 66.38 kB) · 5 WOFF2 font files (14.6–45.6 kB each) |
| Entry point | `index.html` → `<script type="module" src="/src/main.js">` → Vite bundles to `dist/assets/index-*.js` |
| Storage | `sessionStorage["santa.audio.v1"] = {"volume": 0–1}` only |
| External requests | None at runtime. Application source uses no fetch/XHR/WebSocket/EventSource/beacons and references no CDN, analytics or remote assets. The Vite bundle contains Vite's standard modulepreload polyfill (a `fetch()` helper for `link[rel=modulepreload]` elements); `dist/index.html` has no such links and no code adds any, so it is inert |
| Runtime intro/QA API | `window.__santa` (read-only snapshot, event subscription, audio controls) |

There are no worker threads, no service worker, no WebGL/WebGPU, no WebAssembly, no audio files, no image files and no runtime libraries. The only third-party files that reach the browser are the five bundled WOFF2 fonts.

---

## 2. Source map

```
src/
├── main.js                 1,423  Orchestration: DOM handles, objects, schedule, state machine, HUD,
│                                  cinematic director, render dispatch, loop, input, URL params, window.__santa
├── fonts.css                  48  Local @font-face declarations pointing at the font packages
├── style.css               2,052  Layout, CRT terminal, HUD, audio dock, title/telemetry/controls, overlays,
│                                  portrait/wide layouts, focus styles, reduced-motion CSS
├── core/
│   ├── utils.js              115  TAU, clamp/lerp/smoothstep/easing, mulberry32 seeded PRNG, colour helpers,
│   │                              cubic Bézier helpers, smoothPolygon, formatInt
│   └── sprites.js            314  Canvas factory, procedural glow / bulb / star sprites, seeded aurora and
│                                  light-ray textures (Canvas gradient + blur), noise data-URL grain, sparkle
├── sequence/
│   ├── bootScript.js         213  BOOT_LINES data, deterministic buildBootScript(), bootErrorCues()
│   ├── boot.js               251  BootTerminal: CRT DOM construction, typing, badges, glitches, standalone
│   ├── schedule.js           157  buildSchedule(reduceMotion): beat tables, phases, timeline events
│   ├── timeline.js           157  EventBus (safe emit, bounded log) and Timeline (event firing, phases)
│   ├── recovery.js           192  RecoverySystem: fragments (per-fragment launch/travel/spin), draw, progress
│   └── schedule consumers     —  (used by main.js, audio engine)
├── santa/
│   ├── figure.js             304  SantaFigure: layer baking, 4,549-target sampling, silhouettes, idle rig
│   ├── face.js               949  paintHeadBase/paintBeard/paintMustache/paintNose/paintHat, drawEyes, iris sprite
│   ├── garments.js           583  paintBody/paintWaveArm (coat, fur, belt, buckle, mittens, sleeves)
│   └── paintKit.js           310  Shared painter helpers: Béziers, fluffy edges, clouds, snowflakes, shading
├── env/
│   ├── scene.js              819  WinterScene: baked sky/terrain/foreground/void, garland & bulbs, snow, dust,
│   │                              halo, rays, aurora, lights cascade, snow shock, ambience
│   ├── skyArt.js             206  paintSky: procedural night sky, moon, cloud bank, star field (returns twinkles)
│   ├── terrainArt.js         783  paintTerrain (mountain ranges, pines, bulbs) and paintForeground (drift,
│   │                              presents, bows, small foreground pines, glints)
│   ├── pines.js              265  PINE_PALETTES and seeded pine tree drawing (fronds, snow, bulbs list)
│   └── palette.js             41  LIGHT_MODES (Gold, Aurora, Ruby) and derived bulb colour list
├── fx/
│   ├── sakuga.js             919  SakugaFrames: seeded Path2D impact compositions and monochrome draw methods
│   ├── impact.js             286  ImpactController: five-beat stage machine and deterministic envelopes
│   ├── energy.js             278  EnergyField: 170 gathering streams + 46 aura motes (pooled)
│   ├── bursts.js             268  Bursts: pooled click/tap sparks (340 particles, 6 rings)
│   └── camera.js             114  Camera: 2D zoom/punch/shake/roll transform with safe-area limits
└── audio/
    ├── AudioEngine.js        660  Lifecycle, graph, instrument instances, buses, cut/restore, cue trigger,
    │                              event handlers, trace, snapshot
    ├── AudioScheduler.js     277  Look-ahead cue scheduling on the AudioContext clock; boot/score/loop sync
    ├── offlineRender.js      308  Development-only OfflineAudioContext renderer, etudes, WAV encoder, loudness
    ├── instruments/          —    shared.js (Voice, oscillators, noise, envelopes, panners), strings.js,
    │                              piano.js, bells.js, brass.js, choir.js, percussion.js
    ├── effects/              —    filters.js (biquads, vowel formant bank), reverb.js (generated IR),
    │                              dynamics.js (compressor + limiter + master gain)
    └── music/                —    motifs.js (thematic material), composition.js (buildArrangement),
                                   arrangement.js (impact/reveal/lights cue builders, boot bed)
```

Root files: `index.html`, `package.json`, `package-lock.json`, `vite.config.js`. Development-only page: `tools/audio-lab.html`.

---

## 3. Runtime architecture and data flow

`src/main.js` is the only module with side effects at import time. It:

1. imports CSS, creates all subsystem objects (`SantaFigure`, `WinterScene`, `BootTerminal`, `RecoverySystem`, `Bursts`, `EnergyField`, `Camera`, `ImpactController`, `SakugaFrames`, `EventBus`, `AudioEngine`, `Timeline`);
2. sets the CSS `--grain` variable to a generated noise data URL (`makeNoiseDataURL(96)`);
3. wires inputs, UI, visibility handling and the audio callbacks;
4. starts a single `requestAnimationFrame` loop (`frame()` → `update(dt, now)` → `render()`), clamped to `dt ≤ 0.05 s`.

```
                    ┌────────────────────────────────────────────────┐
                    │                 main.js frame()                │
                    │  update(dt) ─► timeline.update ─► EventBus      │
                    └───────┬───────────────┬───────────────┬────────┘
                            │               │               │
             timeline events│               │state + cin    │state + viewport
                            ▼               ▼               ▼
   boot ──► recovery ──► scene      Timeline/Phases   SantaFigure  WinterScene  RecoverySystem
   (BootTerminal) (RecoverySystem)  (schedule.js)     EnergyField  Bursts       Camera
                            │               │               │
                            │ event handlers│ cues          │ draws
                            ▼               ▼               ▼
                    AudioEngine handlers  AudioScheduler  Canvas 2D (stage) + CSS overlays/DOM
                    (boot bed, score,     (look-ahead on AudioContext clock)
                     impact, reveal,             │
                     lights, loop)               ▼
                                         instruments → buses → reverb → comp/limiter → destination
```

Key seams:

- **One source of truth for timing.** `src/sequence/schedule.js` produces the beat table, phase list and named timeline events for normal or reduced motion. Visuals derive every envelope from timeline time in `updateCinematic()`; the soundtrack builds its cue lists from the same beat table and the same event payloads. `src/sequence/bootScript.js` similarly produces both the typed terminal steps and the terminal error cues.
- **Events, not ad-hoc calls.** `Timeline.update()` fires events on `EventBus`; `main.js` and `AudioEngine` (through handlers installed in `main.js`) react. This is also what makes replay and mid-run preference changes clean: rebuild schedule → new `Timeline` → reset systems.
- **Render dispatch by state and beat.** `render()` picks: boot → `renderBoot()`; recovery before impact → `renderRecovery()`; Beat A → `renderBeatA()`; Beats B–D (normal motion) → `renderSakuga()` (full-screen monochrome compositor with its own camera transform); Beat E onward → `renderScene()`; reduced motion after impact → `renderScene()` + `sakuga.drawGentleVeil()`; then `drawRestorePeel()` during Beat E (normal motion) and pooled spark bursts on top in screen space.

### Module dependency directions

- `core/*` depends on nothing project-internal (utilities, sprites).
- `santa/*` depends on `core/*` (figure also composes face/garments painters).
- `env/*` depends on `core/*`.
- `fx/*` depends on `core/*` and `sequence/schedule` types only passively (`ImpactController.update` receives the beat object from `main.js`; `SakugaFrames.drawSilhouette`/`drawOverpower` receive the `SantaFigure` for its baked silhouette canvases).
- `sequence/*` is independent of rendering and audio, except `bootScript.js` → used by both `boot.js` and `audio/music/arrangement.js`.
- `audio/*` depends on `core/utils.js` and `sequence/schedule`/`sequence/bootScript` data only; `offlineRender.js` additionally depends on `AudioEngine`, `schedule`, `arrangement` and is never imported by the application.

This keeps the audio engine usable from an `OfflineAudioContext` and keeps the timeline testable without a DOM.

---

## 4. Timeline, state machine and boot sequence

### 4.1 App states

`state` in `main.js` is one of `'boot'`, `'recovery'`, `'scene'`.

| Transition | Trigger | What happens |
| --- | --- | --- |
| `boot → recovery` | `BootTerminal.update()` reports completion, or the user skips after `canSkip` (started, `t > 0.12`, not done) | event log reset; `terminal_complete` emitted; `enterRecovery()` hides the terminal, shows the HUD, resets `RecoverySystem`, energy, camera, impact and wave state, sets title to “Recovering Santa…”, runs the schedule from t = 0 and emits `recovery_started` |
| `recovery → scene` | `santa_revealed` timeline event | `enterScene()` switches to scene mode, hides the HUD, exposes `#ui` via `ui_reveal`, sets title to “Santa, found.” |
| `scene → recovery` | Replay (`R` / button), lights/ambience changes do not leave the scene, reduced-motion change in the settled scene, or audio becoming available mid-scene | `enterRecovery()` / `replay()`; the score restarts from bar one (`onRecoveryStarted`) |
| any → `scene` (direct) | `?start=scene` | `jumpToIdle()`: timeline is positioned at `tSettled + 0.5`, recovery marked complete at 4,549 / 4,549, `enterScene()` called, idle loop starts when audio is available |
| `?start=recovery` | deep link | terminal hidden, `enterRecovery()` |

`canSkip` deliberately ignores the first 0.12 s so an accidental click at load, or a click that was meant only to start audio, cannot swallow the intro.

### 4.2 Schedules (`src/sequence/schedule.js`)

| Beat | Normal | Reduced motion |
| --- | --- | --- |
| `tGather` | 1.05 s | 0.50 s |
| `tImpact` | 5.00 s | 2.85 s |
| `tReveal` | 5.72 s | 3.15 s |
| `tLights` | 5.94 s | 3.30 s |
| `tResolve` | 7.95 s | 4.35 s |
| `tSettled` | 9.70 s | 5.15 s |
| `lightsDur` | 0.95 s | 0.70 s |
| `cameraSettleDur` | 2.70 s | 0 s |
| `flashPeak` | 1.0 | 0.3 |
| `shakeAmp` | 1 | 0 |
| `uiReveal` | 7.83 s | 4.31 s (tResolve − 0.04) |
| Impact beats — silence / blackout / silhouette / overpower / restore | 0.14 / 0.05 / 0.09 / 0.11 / 0.17 s | 0.06 / 0 / 0.07 / 0.07 / 0.10 s |
| Derived absolute cut points | blackout 5.14, silhouette 5.19, overpower 5.28, restore 5.39, restore end 5.56, lead 0.16 s | blackout = silhouette 2.91, overpower 2.98, restore 3.05, restore end 3.15, lead 0 |

Phases: `silence` [0, tGather), `gathering`, `impact` [tImpact, tReveal), `arrival` [tReveal, tResolve), `resolution` [tResolve, tSettled), `idle` [tSettled, ∞).

Timeline events (name → time, data):

- `recovery_started` @ 0
- `energy_gathering` @ tGather
- `impact` @ tImpact — data carries `reduceMotion`, the five beat times (`silenceAt`, `blackoutAt`, `silhouetteAt`, `overpowerAt`, `restoreAt`, `restoreEndAt`), `revealAt`, `beats`, `shakeDur`, `glitchDur`
- `santa_revealed` @ tReveal — data `{ lightsAt }`
- `lights_activated` @ tLights — data `{ duration }`
- `ui_reveal` @ uiReveal
- `scene_settled` @ tSettled

The verified normal-motion history after a full run was exactly:
`terminal_complete@0, recovery_started@0, energy_gathering@1.05, impact@5, santa_revealed@5.72, lights_activated@5.94, ui_reveal@7.83, scene_settled@9.7` (with `terminal_complete` carrying `{ skipped, bootDuration }`).

`main.js` drives title, HUD visibility, body classes (`is-booting`, `in-recovery`, `is-settled`, `is-cut`, `layout-wide` / `layout-portrait`, `reduced-motion`), and the `data-state` / `data-phase` attributes from these events.

### 4.3 Director (`updateCinematic`) and derived envelopes

Every frame of recovery, `updateCinematic(dt)` derives pure functions of timeline time and writes the shared `cin` object read by the scene, energy and renderers. Examples (normal motion):

- **Environment clock rate:** 0.24 before gathering, 0.35 during gathering, ~0.015 in Beat A, exactly 0 during Beats B–D, ramping back to 1 after restore.
- **Void mix:** the valley dissolves into the digital reconstruction void between ~0.5 s before gathering and gathering + 0.12 s; the void is gone by impact.
- **Darkness (`silenceDim`):** 0.55 → 0.86 at start, 0.86 → 0.955 in Beat A.
- **Arrival envelopes** begin at Beat E restore (normal) or at impact (reduced motion): `envBloom` snaps to 1, `veil`, `rays` (in over 0–0.62 s, out across resolution), `aura`, `groundGlow`, `auroraBoost`, `glintBoost`, `wave` (0–0.35 s rise, held through arrival, released near settle; 35 % amplitude under reduced motion), `revealBloom`.
- **Front layer (`frontAlpha`)** — snow, foreground glints and motes are hidden during Beats B–D (normal motion only).
- **Bulb cascade (`lightsProc`):** 0 until `tLights`, then 0 → 1 over `lightsDur`, then 1. `WinterScene.renderLights` turns each bulb on when `proc` passes its `order`; tree bulbs are ordered by horizontal position and height (left-to-right ripple), garland bulbs after them.
- **Snow speed:** 0.25 (0.55 reduced) → 0.2 during gathering → 0 during Beats B–D → released to 0.92→1 over 0.5 s after restore. Beat E additionally calls `scene.triggerSnowShock(cx, cy, 1)`, an outward radial velocity kick whose decay is handled per flake.
- **Golden dust pull/kick:** dust is gently pulled toward Santa during the build, scattered hard at restore (`dustKick`), and reduced to 55 % / 18 % under reduced motion.
- **Aura visibility:** rises through silence/gathering, hidden or dimmed during the cut, then present as Santa's aura in the settled scene.

### 4.4 Boot terminal (`bootScript.js`, `boot.js`)

`BOOT_LINES` holds nine lines as tokens `{ text, cls }` with optional `badge { text, cls }`, typing speeds `charDelay` (ms), `badgeDelay`, `hold`, and flags `glitch`, `majorGlitch`, `jitter`. `buildBootScript()` uses `mulberry32(1224)` to expand each line into per-character times (spaces ×0.6, dots/colons ×0.75, each char multiplied by 0.7–1.3, rare 2.2× jitter on the 404 line), badge timing and a sorted list of five extra minor CRT tear windows. It returns `{ steps, glitchWindows, duration }`. Duration is **5.087 s** in both the original and submission builds (visible as `boot.duration` = 5.09 in snapshots).

The lines are:

1. `NORTH POLE CENTRAL SYSTEM`
2. `BUILD 2026.12.24 // TERMINAL 0`
3. `> BOOTING SLEIGH-OS ..............` + badge **OK**
4. `> CONNECTING TO NORTH POLE ......` + badge **OK**
5. `> LOCATING SANTA CLAUS ..........` + badge **ERROR** (glitch)
6. `> SEARCHING ALL 8 TIME ZONES ....` + badge **FAILED** (glitch)
7. `> QUERYING WORKSHOP DATABASE ...` + badge **FAILED** (glitch)
8. `> ERROR 404: SANTA NOT FOUND` (major glitch + jitter)
9. `> INITIATING CHRISTMAS RECOVERY PROTOCOL ...` + badge **READY**; its completion ends the boot

`BootTerminal` mounts a static CRT chrome template (title bar, screen, standby block, four corner marks, sweep) via one `innerHTML` assignment of a constant string, then creates each line as an empty `<div>`. Each frame it advances only the active line's cursor; when a line's visible character count, badge visibility or caret visibility changes, it rebuilds that line's inner HTML from builder output (`_htmlFor`) with text escaped for `&`, `<`, `>` and class names taken from static data. The data source is static, and no user- or network-controlled string reaches this builder.

`boot.waitForAudio()` is called if the AudioContext is not yet running after the initial `enableAudio()` attempt: it clears all lines, enters a standby state (CSS shows `AUDIO STANDBY` and “click or press any key to start with sound”), and leaves `boot.started = false`. When audio becomes running, `startSoundtrackForState()` starts the terminal and boot bed together. `boot.hide()` sets `aria-hidden="true"`, clears classes.

### 4.5 Frame loop, visibility, resize

- `frame(now)` computes `rawDt`, clamps `dt` to ≤ 0.05 s (so very slow frames slow the animation rather than skipping beats), optionally enforces `?freeze=` by landing exactly on the requested timeline second and holding (`frozen = true`, `dt = 0`), samples performance for the adaptive quality governor, advances clocks, calls `update()`, `audio.sync(timelineT, now)`, and `render()`.
- A `visibilitychange` listener stops the rAF loop and suspends the AudioContext when the tab is hidden, and resumes both when visible again. While the tab is hidden, the score does not run on without the picture.
- Resize/orientation changes are coalesced with `requestAnimationFrame`; `applyResize()` recomputes the CSS viewport (minimum 280×320), DPR (capped at 2, multiplied by the current quality step), layout, and re-bakes the scene layers and sakuga compositions.
- `layout` is either the wide composition (Santa centered slightly left, title on the left, telemetry at right) or the portrait composition (`width < 880` and not a short landscape; e.g. phones), with special compact handling below 520 px. `computeLayout()` returns `{ ox, oy, s, portrait }`; all procedural drawing is authored in a 1000 × 1160 design rectangle and mapped through `(ox, oy, s)`.

---

## 5. Procedural visual system

### 5.1 Santa Claus (`src/santa/`)

**Design and baking.** Santa is drawn in a 1000 × 1160 design space as seven layers, each painted once into an offscreen canvas at `res = 1.6` device pixels per design unit and cropped to its bounding box:

| Layer | Bounding box | Painter | Contents |
| --- | --- | --- | --- |
| body | (180, 588)–(872, 1182) | `paintBody` (garments.js) | coat, fur trim, belt with buckle, resting arm, mitten |
| waving arm | (72, 476)–(418, 852) | `paintWaveArm` (garments.js) | sleeve, fur cuff, raised mitten |
| head | (258, 268)–(742, 612) | `paintHeadBase` (face.js) | face, cheeks, eyebrows, ear/skin shading |
| beard | (212, 392)–(788, 958) | `paintBeard` (face.js) | layered beard with fluffy edges and strands |
| moustache | (280, 452)–(720, 592) | `paintMustache` (face.js) | curled moustache |
| nose | (428, 398)–(572, 532) | `paintNose` (face.js) | nose with highlight |
| hat | (242, 22)–(922, 492) | `paintHat` (face.js) | hat body, fur band, pom-pom, embroidered snowflake |

The painters use Canvas 2D paths, Béziers, gradients, clipped shading and helper generators in `paintKit.js` (fluffy/fur edges, strand curves, snowflake and cloud shapes, highlight strokes). Nothing is loaded from an image. A full-resolution composite is also painted with eyes into a temporary 1000 × 1160 canvas and sampled.

**The 4,549 fragments.** `_sampleTargets()` reads the composite's pixel data and scans a grid with `step = 11` design units. A cell contributes a point when the sampled alpha (taken at the cell centre) is ≥ 150. Each accepted point gets:

- free position `gx + (rand()*0.8 + 0.1) * 11`, `gy + (rand()*0.8 + 0.1) * 11` (so points sit near their cell but jittered, seeded `mulberry32(404404)`);
- an emitted-light colour: each channel lifted as `min(255, c*0.8 + 54)`, stored as `fill` (`rgb`) and `glow` (`rgba(...,0.16)`);
- points are Fisher–Yates shuffled, then expanded into typed arrays (`x, y, r, g, b` as `Float32Array`) plus string arrays for draw styles.

The resulting count is **4,549**, verified at runtime in the production build (`window.__santa.snapshot().fragments === 4549`; HUD shows `4,549 / 4,549 FRAGMENTS`; `index.html` static defaults are overwritten at startup from `figure.targets.count`). The sampling grid is deterministic; the count follows from the artwork and would only change if the painting code or threshold changed.

**Baked silhouettes.** `_bakeSilhouette(style)` paints the composite without live eyes into a full 1000 × 1160 offscreen canvas, then applies `source-in` fill: `'warm'` (vertical cream → gold gradient, used for the arrival glow / reduced-motion ghost), `'white'` (pure white, used by sakuga cut-out frames) and `'ink'` (near-black `#050507`, used as the cut-out's offset shadow).

**Idle rig (`SantaFigure.draw`).** The figure is animated through transforms on its baked layers, not repainted:

- `breath = sin(time * 1.25)` scales the torso (1 ± 0.55 % vertical, 0.22 % horizontal);
- the waving arm pivots at the shoulder `(330, 724)` with a two-frequency sine swing; `waveBoost` (set from `cin.wave`, up to 1 during arrival) increases amplitude ×(1 + 1.25·wb) and frequency (1.72 + 0.85·wb);
- the head group pivots at `(500, 646)` with a slow tilt and ±1.7 px breathing lift;
- beard, moustache and hat rotate from their own pivots by small independent sines;
- live eyes are drawn each frame by `drawEyes(g, blink, gazeX, gazeY, irisSprite)` using the baked procedural iris sprite and a gaze drift; blinking is driven by `update(dt)` with a seeded random interval (2.2–5.0 s, with a 20 % chance of a quick double blink) and a 0.19 s closed–open envelope;
- four additive glints (`GLINTS`, warm/ice star sprites) pulse on metal/fur at fixed positions, size, frequency, phase and max alpha;
- the figure alpha is externally controlled (`alpha` argument) so the recovery sequence can fade the solid figure in as fragments settle.

### 5.2 Winter environment (`src/env/`)

`WinterScene` bakes the static/expensive layers at resize and composites them per frame:

- **Sky (`paintSky`, skyArt.js)** — night gradient, procedural moon with glow, cloud bank, seeded star field; returns `twinkles` (per-star phase/speed/size), `horizon`, and `moon` position for live twinkle, halo and moon-glow passes.
- **Terrain (`paintTerrain`, terrainArt.js)** — sculpted mountain ranges with ridgelines/snow caps, valley snowfield, mid-ground/background pine clusters drawn by `drawPine()` (pines.js: seeded triangular frond stacks with snow caps and per-tree palettes), foreground tree line, and the tree-bulb positions passed back to the scene. It draws into the same 1000 × 1160-mapped layout so trees and mountains track Santa's composition.
- **Foreground (`paintForeground`, terrainArt.js)** — near snow drift crest, sliced gift boxes with bows and ribbons in several patterns, small foreground pines, twinkling glint positions. Only the strip below `fgCrop.y` is blitted when its upper area is known to be empty.
- **Void (`_buildVoid`)** — the reconstruction space: a radial deep-blue/black gradient, sparse digital dust dots, three dotted scan rings; rendered with a glow and mix controlled by `cin.voidMix` and `cin.voidGlow`.
- **String lights (`_buildGarland`)** — a sagging overhead cable `Path2D` (44 samples) with 11–30 sockets depending on width; the tree bulbs from terrain plus garland bulbs form `this.bulbs`, each with position, slot (0–3), size, phase, speed, glow order and `tree` flag. `renderLights` draws the cable, sockets, then in a `lighter` pass draws glow sprites, bulbs and white-hot filaments for each lit bulb; `surge` (from theme changes / arrival) adds a brief brightness pulse. Bulb colours are chosen by `LIGHT_MODES[modeIndex].bulbs[slot & 3]`, with bulb sprites pre-baked per colour from `allBulbColors`.
- **Aurora and light rays** — baked textures `makeAuroraTexture(404)` and `makeLightRaysTexture(1224)` in `sprites.js` are generated from seeded gradients and canvas blur (`g.filter = 'blur(...)'` where supported), then animated/masked per frame (aurora drift, ray rotation and reveal envelopes).
- **Snow** — three parallax layers of flakes (`far`, `mid`, `near`) with counts scaled by viewport area and compactness: `clamp(round(area / 7400), 50, 190)`, `clamp(round(area / 14500), 26, 100)`, `clamp(round(area / 50000), 6, 26)`; reduced motion multiplies them by 0.55 / 0.55 / 0.4. Flakes have radius, speed, sway, frequency, phase, alpha; update integrates wind, drift, per-flake shock velocities and wrap-around using seeded `mulberry32(90210)`.
- **Golden dust motes** — 10–30 large soft bokeh motes (`clamp(round(area / 46000), 10, 30)`, seed 5150) that drift and gather around Santa according to `cin.dustPull` / `cin.dustKick` (scaled down under reduced motion).
- **Halo, rays, glow** — `renderHalo`, `renderRays`, aurora, ground-glow and moon glow respond to arrival envelopes and to the active theme (`aurora`, `halo`, `dust` levels in `LIGHT_MODES`).
- **Lighting themes** (`palette.js`): **Gold** (default: warm `#FFD27A` accent, bulbs gold/amber/coral), **Aurora** (cyan/green/violet accent, cool bulbs), **Ruby** (rose accent, red/gold bulbs). Switching theme calls `scene.setLightMode(index)` (sets `surge = 1`) and updates CSS custom properties `--accent`, `--accent-2`, `--accent-rgb` on `:root`, the lights button label/aria-label, and the spark palette (`bursts.setAccent`).
- **Ambience toggle** — `scene.setAmbience(on)` sets a target level that eases at `dt*4`; the level scales aurora, halo, rays, sky glow, bulb glow and foreground snow/glint opacity by roughly 0.45–1.0× in the render methods. It never stops the animation loop or rendering.

### 5.3 Reconstruction and particles (`src/sequence/recovery.js`, `src/fx/energy.js`, `src/fx/bursts.js`)

**RecoverySystem.** On `enterRecovery()` it is reset with the fragment targets, layout, compact flag, reduced-motion flag and `{ delay: tGather, duration: tImpact − tGather }`. For each of the 4,549 targets it generates (seeded `mulberry32(4041224)`):

- launch delay: `pow(rand, 1.2) * D * 0.34` (or `rand * D * 0.26` when reduced) — launches spread over the first third of the gathering phase;
- travel time: `D * 0.44 + rand * D * 0.20` (reduced: `D * 0.56 + rand * D * 0.16`) so launch + travel never exceeds D — every fragment arrives exactly at the impact beat;
- spin (direction and speed), radial start distance, `bow`, phase, size (compact-scaled and DPR-independent draw size clamped 1.1–4.8 px), `trailOn` for every second fragment (off under reduced motion), `spark` for every fifth.

`update` counts arrived fragments analytically from elapsed time; `progress = clamp(time / duration, 0, 1)` (HUD displays `progress` as percent and arrived count as `arrived / total`). `draw(ctx, time)` renders fragments with additive blending along curved spiral/comet paths and fades the fragment layer out as progress approaches 1; `figureAlpha = smoothstep(0.69, 0.972, progress)` fades in the baked solid figure. Because launch/travel are time-based, the count is exact and deterministic for a given viewport/schedule.

**EnergyField.** Pooled particles: 170 gathering streams and 46 aura motes. Streams spawn during gathering, coil inward around the beacon with comet trails (`drawBack`), and stop at impact (`onImpact()`). Aura motes orbit Santa, fade in during silence, stay through the impact, and become Santa's magical aura in the scene. All particle state lives in objects allocated in the constructor; `update` writes fields only.

**Bursts.** A pool of 340 particles and 6 ring slots for click/tap sparks and release sparks: `spawn(x, y, power)` (pointer or keyboard Space/Enter) and `spawnImpact(x, y, scale, reduced, secondary)` (at arrival and restore). `setAccent(0|1|3)` maps the current theme's spark palette. `render(ctx)` draws in screen space on top of the scene. Update/spawn reuse objects without per-click allocation.

### 5.4 Impact sequence (`src/fx/impact.js`, `src/fx/sakuga.js`)

**ImpactController** is a stage machine configured from the schedule beat table. Stages: `before`, `silence`, `blackout`, `silhouette`, `overpower`, `restore`, `after`. `update(t, beat, cx, cy, santaH)` computes `age`, `wu` (0–1 across the impact window), the current stage and `u` (0–1 within the stage), then exposes deterministic getters used by the director and renderer:

- `mono` — how monochrome the frame is (0 in colour, 1 in cut frames; ramps in Beat A and is 1 across B–D);
- `silhouette` — white cut-out visibility;
- `flash` — white flash envelope (peak 1, or 0.3 reduced);
- `glitch` — displacement/glitch amount (0 when reduced);
- `slash` — diagonal slash sweep progress for blackout (`smoothstep(0, 0.4, u)`), 1 during silhouette, 0 later;
- `punch` — camera punch envelope multiplied by `PUNCH_ZOOM = 0.02` in `main.js`;
- `shake`, `roll` — short decaying shake and small roll along the impact diagonal (both zero under reduced motion).

`fire(cx, cy, santaH)` is called on the `impact` event; `configure(schedule)` re-arms timings on replay or schedule rebuild.

**SakugaFrames** pre-bakes its compositions at layout time as seeded monochrome `Path2D` sets and uses the baked white/ink Santa canvases as cut-outs. Constants: ink `#050507`, paper `#F5F2EA`, white `#FFFFFF`. Builders include `_jagHalf` (torn paper half-planes), `_blade` (long tapered brush stroke along the impact diagonal), `_speedLines` (converging tapered wedges plus hairlines, denser along the impact axis and masked around Santa by `_exR`), `_inkBloom` (irregular bloom with spikes and droplets), `_fracture` (jagged fracture ring + branched radial cracks), `_shards`, and helpers `blob`, `spike`, `drop`.

Compositions built in `setLayout(w, h, layout)` (seeded with fixed constants, regenerated only on resize):

- **Blackout** — drawn analytically: black frame plus a sharp white geometric slash and one hairline (sweep from `slash`).
- **Silhouette** — two seeded variants (`_buildSilhouetteVariant`): white cut-out Santa from `silhouetteWhite`, torn white slabs top-left/bottom-right, white speed lines around the cut-out, ink bloom behind and ink splats biting into the blade, a wide diagonal blade and counter-slabs. Animated by alternating between the two hand-drawn key variants over `u`.
- **Overpower** — three seeded variants (`_buildPowerVariant`): paper-white frame, black negative-space slabs, dense speed lines, ink bloom, fracture ring, shard splinters, ink splats, an expanding white shockwave ring with black keyline, and misregistered print bands (translated copies) driven by `u`/`glitch`. Frames alternate by key during the beat.
- **Restore peel** — `_buildPeel(seed)`: paper-shard polygons sliding off as colour returns (drawn over the colour scene during Beat E).
- **Gentle veil** — reduced-motion path: a soft silver monochrome veil and warm silhouette ghost composited over the colour scene that dissolve as `u` goes 0→1 over the impact→reveal window.

Each draw method applies its own camera transform (`_applyCam`) so the impact frames feel the punch/roll/shake exactly like the main world. Reduced motion never enters the cut: `render()` calls `sakuga.drawGentleVeil()` after impact instead.

**Camera** (`fx/camera.js`) applies a single canvas transform `(dpr-scaled)` to world rendering: push-in zoom around Santa during build/arrival, plus brief punch, roll and decaying shake on impact. `safeRoll()` and `shakeLimit()` compute the largest rotation/shake that still keeps all viewport corners covered by the zoomed world, so no edge is exposed. In the reduced-motion verified snapshot, camera zoom was 1 and shake/roll were 0.

### 5.5 Rendering pipeline notes

- One visible canvas: `#stage`, created with `getContext('2d', { alpha: false })`; its backing store is `viewport × dpr × quality`.
- CSS overlays: `.fx-vignette`, `.fx-scanlines`, `.fx-grain` (background `--grain` generated noise) and UI/DOM layers. During the monochrome cut, a body class drops the grain/scanline/vignette overlays (`is-cut` state in CSS and HUD via `is-cut`).
- Static layers (sky, terrain, foreground, void, baked Santa layers, sakuga paths) are created once per layout/DPR quality; per-frame work is compositing, moving transforms, particles and the active scene passes (twinkle, aurora, halo, rays, lights, snow, foreground, Santa, bursts, and during recovery the void/fragments/energy/beacon).
- `?q=1` locks the quality index at full resolution; `?freeze=` holds the timeline; `prefers-reduced-motion` selects the reduced schedule and render paths at startup and when it changes (`matchMedia` change listener rebuilds the schedule; in recovery the sequence restarts; in the settled scene it resizes).

---

## 6. Procedural audio system

All sound is produced by `src/audio/**` using Web Audio API nodes. There are no audio files in the repository or build. No code path constructs an `<audio>` element in the application (only the dev-only Audio Lab page has an `<audio controls>` element for local preview of its generated WAVs).

### 6.1 Engine and graph

`AudioEngine` (`AudioEngine.js`) owns the context, graph, instruments, voices, scheduler and trace.

```
music instruments → musicIn[inst] ─┬→ musicGain ───────────────────────────┐
                                   └→ musicReverb.send → convolver → ret ──┤
fx/impact instruments → fxIn[inst] ─┬→ fxGain ────────────────────────────┤
                                    └→ fxReverb.send → convolver → ret ───┤
                                                                          ▼
                                         mix → compressor → limiter → master gain → destination
```

`buildGraph(ctx, destination, { volume, muted })` builds:

- per-family bus trims (`BUS_LEVELS`): strings 0.52, brass 0.5, piano 0.5, bells 0.5, choir 0.52, perc 0.46, each feeding `musicIn[inst]` and `fxIn[inst]`;
- separate reverbs: **music** IR 3.6 s / t60 3.0 s / pre-delay 28 ms / damp 0.62 / seed 404, send 0.36, return 0.9; **fx** IR 3.0 s / t60 2.4 s / pre-delay 16 ms / damp 0.5 / seed 919, send 0.30, return 0.85;
- master chain (`dynamics.js`): compressor (threshold −17 dB, knee 16, ratio 3, attack 12 ms, release 280 ms) → limiter (threshold −3.2 dB, knee 0, ratio 20, attack 2 ms, release 110 ms) → master gain (volume, muted → 0) → destination.

**Reverb** (`reverb.js`): `makeImpulseResponse(ctx, opts)` creates a stereo `AudioBuffer` of seeded random noise: 8 sparse early reflections in the first tens of milliseconds, then a two-stage low-passed noise tail with exponential decay to −60 dB at t60 and a 14 ms onset, normalised to unit energy per channel so the convolver (`normalize = false`) keeps a calibrated level. It is generated into an `AudioBuffer` at runtime, not fetched.

**Filters** (`filters.js`): plain biquad helpers and `formantBank(ctx, vowel, out, wet)` — parallel band-pass filters for vowels `a, o, u, e, m` with tables of `[frequency, gain, Q]`.

`cutMusic(cutAt, revealAt)` ramps `musicGain` to 0 at blackout and back to 1 at reveal, and stops already-started music-bus voices at the cut (voices scheduled later, such as the reveal chord, survive). `restoreMusic(when)` re-opens the bus at the actual `santa_revealed` moment if it differs from the prediction. The fx bus is never cut, so the impact hits keep their tails.

Voice limits: `MAX_VOICES = 220` (checked before spawning; `noVoiceCap` exists for offline rendering). `trigger(cue, when, isFx)` sanitises parameters, routes by bus, calls the instrument method by name, sets `onEnd` for voice cleanup, and records `traceEvent` entries for the boot errors and key timeline anchors. `Voice` (`instruments/shared.js`) wraps output gain, panner and all nodes/sources created by an instrument; `stop(when, fade)` fades its output and stops sources at a deterministic time, then fires `onEnd` once.

### 6.2 Instruments (`src/audio/instruments/`)

| Family | File | Synthesis approach and variants |
| --- | --- | --- |
| **Strings** | `strings.js` | Layered detuned sawtooth/triangle oscillators through low-pass filter, optional delayed vibrato, ADSR. Types: `legato` (sustained), `swell` (filter + amplitude open over the note), `marcato` (accented bow stroke), `spicc` (short bowed stroke), `tremolo` (amplitude LFO), `pizz` (plucked triangle/saw with short envelope and body click). Voice-count multiples use `midis` spread across pan. |
| **Piano** | `piano.js` | Additive synthesis: 4–6 slightly inharmonic sine partials per note (fundamental ratio with register-dependent inharmonicity, inverse-power amplitudes, upper partials decaying faster), a high-passed hammer-noise transient, register-dependent brightness and t60 (3.6 s bass → 0.95 s treble), velocity-dependent brightness. |
| **Bells** | `bells.js` | Inharmonic partial stacks with independent partial decay and attack transient: `tubular`, `celesta`, `glock`, `chime`, `musicbox` (types in `BELL_TYPES`), plus `sleigh()` — jingling sleigh-bell clusters made from short bell partials and filtered noise bursts. |
| **Brass** | `brass.js` | Detuned saw/triangle source through a resonant low-pass with a filter envelope (`horn`, `trumpet`, `low`, `stab`), envelope configs per type, low-register reinforcement, optional vibrato. |
| **Choir** | `choir.js` | Sine + triangle + softly detuned saw voices, breath-noise layer, through the parallel vowel formant bank (`a, o, u, e, m`), with slow attack/release. |
| **Percussion** | `percussion.js` | Every hit built from oscillators with pitch envelopes, filtered noise bursts and transients: `timpani` (pitched modes + felt mallet noise), `taiko`, `bassDrum`, `cinematicBass`, `subDrop`, `crash`, `splash`, `swell`, `riser`, `tick`, `metalHit`, `gong`, and the two original terminal error voices `errorDeny` (descending denial blip, three variants) and `error404` (heavier CRT corruption burst). |

All instruments are stateless apart from the context and return `Voice` handles; they can run on an `AudioContext` or an `OfflineAudioContext`; `shared.js` states this explicitly.

### 6.3 Composition, motifs and arrangement (`src/audio/music/`)

**Motifs (`motifs.js`):**

- `MOTIF_MINOR = [69, 74, 76, 77, 76, 74, 70, 69]` (A4 D5 E5 F5 E5 D5 B♭4 A4)
- `MOTIF_MAJOR = [69, 74, 76, 78, 76, 74, 71, 69]` (A4 D5 E5 F♯5 E5 D5 B4 A4)
- `BELL_CALL = [69, 74]`; `REVEAL_MELODY` (10 notes over the arrival bar, beats 0–4); `RESOLVE_MELODY` / `RESOLVE_MELODY_REDUCED`; `CODA_MELODY` (ten bars at 80 BPM, 40 beats), `LOOP_CELESTA` (14 events), `LOOP_ARPEGGIOS` (five 8-note cells), `CODA_CHORDS` and `LOOP_CHORDS` (bass + chord tones per bar).

**Composition (`composition.js`):** `buildArrangement(beat, { reduceMotion })` returns a time-sorted cue list (`{ t, inst, bus, ...params }`), an idle-loop cue set, `codaEnd`, and metadata. Constants: `CODA_BPM = 80`, `CODA_BEAT = 0.75 s`, `CODA_BEATS = 40`, `CODA_LEN = 30 s`; `LOOP_BEAT = 0.8 s`, `LOOP_BEATS = 16`, `LOOP_LEN = 12.8 s`.

Sections (timeline times):

| Section | Window | Content |
| --- | --- | --- |
| **A — System Failure** | 0 → tGather | low string drone D1/D2 + fifth, high violins swell, low brass, choir “o” haze, distant tubular bells (A → D from the motif), clock ticks, a faint reverse swell into the gathering |
| **B — The Gathering** | tGather → tImpact | D-minor progression (7 beats normal, 4 reduced) climbing to the dominant A; low strings, cello pizzicato, viola/cello pad, minor motif statement, brass and percussion build; a final dominant tremolo rings into the cut |
| **C — Anime Impact** | tImpact → tReveal | owned by `buildImpactCues` / `scheduleImpactSequence` (see below), not by the generic arrangement |
| **D — Santa Found** | tReveal → tResolve | D-major downbeat (full orchestra, choir, bells, timpani, bass drum, crash, sleigh), then the major melody over the arrival bar (I–vi–IV–V) |
| **E — Christmas Restored** | tResolve → tSettled | soft piano resolution (phrases from `RESOLVE_MELODY` or the reduced variant), with light strings/brass/bells support |
| **F — Coda** | tSettled → +30 s | ten-bar gentle statement at 80 BPM: bars 1–4 solo piano melody + left hand; bars 5–8 strings take the melody with celesta, piano broken chords; bars 9–10 tutti resolve with piano octaves; horn pads |
| **G — Idle Loop** | after coda | seamless 12.8 s loop: strings pad, piano arpeggio cells (`LOOP_ARPEGGIOS`), celesta fragments (`LOOP_CELESTA`), bass/horn/pad support, light percussion/shimmer |

`buildArrangement` returns `codaEnd = tSettled + 30` (39.7 s normal, 35.15 s reduced), matching snapshots.

**Impact cue builder (`arrangement.js`):** `buildImpactCues(data, reduceMotion, arrivalDur, timeScale = 1, includeReveal = true)` reads the impact event's absolute beat times and builds fx-bus and music-bus cues relative to the anchor:

- **Beat A (dt 0)** — on the music bus (so it is cut at blackout): sub drop, riser-like swell up to blackout, high string tremolo, choir; at blackout only a short low sub/taiko tail on the fx bus remains.
- **Silhouette** — marcato string stab, brass stab, bass drum, taiko (and splash when not reduced).
- **Overpower** — deep timpani pair, cinematic bass, metallic hit (softened under reduced motion), marcato strings, low brass stab, rising fx swell.
- **Restore** — gong, crash, a nine-note celesta + piano + spiccato string run climbing E–A–D–F♯–A–C♯–E–G–A, string tremolo/choir/horn rise, taiko roll, riser.
- **Reveal** — `revealDownbeatCues` at the reveal time: full strings chord + marcato, horn/trumpet/low brass, choir, two timpani, bass drum, crash, sleigh, celesta sparkles, and the first major-motif note (A4) with octave doublings. For live playback the reveal downbeat is triggered separately from the `santa_revealed` handler (`includeReveal = false`) so it lands on the exact picture frame; the offline renderer can pre-schedule it.

`timeScale` converts timeline seconds to AudioContext seconds when the scheduler's clock rate is not 1, so the beats still hit the right frames on slow devices.

`scheduleRevealShimmer` adds a short celesta/glock flourish + noise shimmer anchored at reveal. `scheduleLights` emits a 16-note (10 reduced) celesta cascade spread over 82 % of `lightsDur` plus three sleigh-bell accents, panning left → right in step with the bulb cascade.

**Boot bed:** `bootDroneCues()` — a long low string drone D1/D2 and fifth, quiet high strings, horn, choir, distant tubular bells and three clock ticks; `bootTickCue(index)` (every 0.62 s), `bootBellCue(index)` (every 2.6 s) are driven from the scheduler's boot sync.

**Terminal error cues (`bootScript.js` → `bootErrorCues()`, exported through `arrangement.js`):** for each of the three `ERROR` / `FAILED` badges a `perc/errorDeny` cue (variants cycling 0–2, velocity 0.72/0.77/0.82, pans −0.14/0.12/−0.06, seeds 3101/3124/3147) is placed 8 ms before the badge appears; for the 404 line an `error404` cue (velocity 0.82, seed 3404, pan 0) is placed 30 ms before the line finishes and the major glitch window opens. Cues are scheduled on the fx bus, so they survive the music cut later.

### 6.4 Scheduling and synchronisation (`AudioScheduler.js`)

- **Look-ahead.** `LOOKAHEAD = 0.28 s`. `sync(tlNow, ctxNow)` is called once per animation frame from `main.js` with the animation clock and `ctx.currentTime`. Cues are emitted to `onTrigger(cue, when)` (→ `engine.trigger`) whenever their mapped AudioContext time falls inside the look-ahead window. No `setTimeout`/`setInterval` is used for musical timing.
- **Clock mapping and rate.** The scheduler maintains an exponential moving average (`rate`) of d(timeline)/d(AudioContext). A cue at timeline time `t` is placed at `ctxNow + (t − tlNow)/rate` (per `AudioScheduler.js` header). On a normal 60 fps device rate ≈ 1; if frames are slow (dt clamped at 0.05 s) the animation runs slower than real time and `rate < 1`, so cue times stretch to stay with the picture. Impact cues and the beat times inside them are scaled by `timeScale = clamp(1/rate, 0.5, 5)` when scheduled.
- **Modes:** `idle`, `boot`, `score`, `loop`.
  - `startBoot(ctxTime)` → boot mode; the scheduler places the boot bed cues and continuously schedules tick/bell cues against the AudioContext clock with look-ahead. The three `errorDeny` and one `error404` cues from `bootErrorCues()` are treated as picture-locked transients: they are fired on the very animation frame the terminal clock reaches them, at `ctx.currentTime + BOOT_ERROR_LEAD` (0.012 s), rather than predicted from the clock-rate estimate, so on a slow or bursty frame clock they stay on their badges.
  - `startScore({ cues, loop, tl, ctxTime, lead })` → score mode; sorts the arrangement cues and schedules them by mapped time. The idle loop (`loop.start = codaEnd`, length 12.8 s) is appended lazily one iteration at a time by `_syncScore` as the timeline horizon reaches each loop cue, so the coda flows into the loop without a gap.
  - `startLoop(loop, ctxTime)` → loop-only mode (used when sound is enabled after the scene has already settled); schedules repeating loop cues per iteration against the AudioContext clock.
  - `reset()` clears mode/cursors/queues; `notifyResumed()` re-anchors when the context resumes after suspension so stale times are not fired in a burst.
- **Anchoring at event handlers.** The impact window (`onImpact`) is scheduled directly in the `impact` handler; the reveal downbeat and shimmer (`onRevealed`) directly in `santa_revealed`; the lights cascade (`onLights`) directly in `lights_activated`. These anchors do not rely on the rate estimate.
- **Trace and snapshot.** `AudioEngine.trace` keeps the last 96 events (`kind`, timeline `tl`, AudioContext `ctx`, wall ms). Verified terminal `boot_error` trace in the submission build: `tl 2.6269 → ctx 3.0733`, `tl 3.0538 → ctx 3.5107`, `tl 3.4616 → ctx 3.9053`, `tl 4.0764 → ctx 4.5240` — i.e., exactly the errorDeny ×3 + error404 cues with the boot bed start (ctx 0.146) and recovery start (ctx 5.571) around them. `snapshot()` exposes activation, context state, mute/volume, mode, section (A–G), active voices, gains, rate, coda end, loop length and trace.

### 6.5 Lifecycle and user controls (`AudioEngine`, `main.js`)

- **Activation.** `main.js` calls `enableAudio()` at startup. `AudioEngine.activate()` lazily constructs `new AudioContext({ latencyHint: 'interactive' })`, attaches the graph, applies gain and calls `resume()` without blocking. `audio.onStateChange` is invoked on the context's `statechange` and on resume; when the state first becomes `running`, `startSoundtrackForState()` begins the mode matching the current app state (boot bed and terminal start; replay of score from the top; idle loop only when no score is playing).
- **Autoplay handling.** If `activate()` returns false (context not running), the app stays in standby for the opening. `resumeAudioOnGesture` on window `pointerdown` (capture), `keydown` (capture) and `touchstart` (capture, passive) resumes audio on the first gesture anywhere except the sound buttons (which handle it themselves). If the scene is already settled when audio becomes available, the idle loop starts; if recovery is in progress without a score, the sequence restarts so the score is heard from the top.
- **Mute / volume.** `setMuted`, `setVolume` (clamped 0–1) ramp `master.gain` with `setTargetAtTime` (25 ms) or set immediately at activation. Default volume 0.8. Toggle logic: pressing mute while the context is not yet running starts audio instead of muting (so the first press is never silent). The boot bar sound button and the dock enable/mute button share the same state.
- **Preferences.** `sessionStorage["santa.audio.v1"]` stores `{ volume }` only; load is wrapped in `try/catch`, requires a finite number and clamps to 0–1; mute is intentionally not persisted. A new session starts unmuted.
- **Visibility.** When the tab is hidden the context is suspended and the animation loop stops; on return both resume (`audio.resume()` is also what re-arms the scheduler). User `dispose()` is exposed only through the QA API.
- **Cleanup.** Voices remove themselves from `engine.voices` via `onEnd`; `dispose()` stops voices, disconnects graph nodes, removes the state listener and closes the context. `cutMusic` stops only music-bus voices that have started by the cut time.

### 6.6 Offline renderer and Audio Lab (development only)

`src/audio/offlineRender.js` reuses `AudioEngine.attachOffline(new OfflineAudioContext(2, frames, sampleRate), …)`, the graph and the same cue builders to render:

- `mode: 'full'` — boot-less full score from the recovery start through coda and optional loops, with `reduceMotion` option;
- `mode: 'impact'` — the impact window + arrival;
- `mode: 'loop'` — the idle loop for N iterations;
- `mode: 'etude'` — one of five/six instrument etudes (`strings`, `piano`, `bells`, `brass`, `choir`, `perc`; `ETUDE_LEN = 9.6 s`);
- options include `sampleRate` (default 44,100), `loops`, `tail` seconds, `solo` instrument and `start`; returns `{ wav, duration, peak, peakDb, rms, … }`. `encodeWav16()` writes 16-bit two-channel PCM with TPDF dither; `measure()` computes peak/RMS.

`tools/audio-lab.html` is a standalone dark page importing `/src/audio/offlineRender.js` (an absolute source URL that only resolves under the Vite dev server). It offers buttons for full score / reduced / impact / loop and per-instrument etudes, solo and loop/tail controls, renders on click (a user gesture), shows metadata and plays the generated WAV via a `Blob` object URL in an `<audio controls>` element; `window.__audioLab` exposes the render function. No `.wav` file is stored or shipped. The production bundle is verified to contain **zero** references to `offlineRender`/`OfflineAudioContext`/`__audioLab`/`audio-lab`; `offlineRender.js` is not imported by `main.js` or any module reachable from it (confirmed by grep and by the build output).

---

## 7. Controls, URL parameters and QA API

### 7.1 Input summary

- **Pointer:** `pointerdown` on the terminal root calls `skipBoot()` (only when `state === 'boot'` and `canSkip`); `pointerdown` on the canvas (after boot) spawns a spark burst at the client position (mouse power 1, other pointers 0.92); button clicks are handled per element.
- **Keyboard (window `keydown`):** ignores modifier combinations and auto-repeat.
  - In `boot`: `Tab`, `Shift`, `Control`, `Alt`, `Meta`, `Escape`, `CapsLock` are ignored; `Enter`/`Space` on the focused sound button are left to the button; any other key calls `skipBoot()` and prevents default.
  - Otherwise: `Space`/`Enter` when focus is not on a button/link spawns a burst at Santa's chest (`(ox+500s, oy+600s)`, power 1.15) and prevents page scroll; `R` replay; `L` next theme; `S` enable audio or toggle mute; `A` or `M` ambience; all prevent default.
- **Buttons:** `btn-boot-sound` (in the terminal bar, re-created with the chrome), `btn-audio-enable`, `btn-audio-mute`, `audio-volume` range, `btn-replay`, `btn-lights`, `btn-ambience`. Disabled/hidden states: the enable button is hidden once audio is activated and the mix controls are shown (`hidden` attributes), managed by `updateAudioUi()` along with labels and `aria-pressed` / `aria-label` values.
- **Window events:** `resize`, `orientationchange`, `visibilitychange`, and `matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', …)` when supported.

### 7.2 URL parameters (`new URLSearchParams(location.search)`)

| Parameter | Accepted | Effect |
| --- | --- | --- |
| `start` | `scene` or `recovery` | `scene`: skip everything and jump to the settled interactive scene (`jumpToIdle`); `recovery`: skip the terminal and start the recovery timeline from t = 0. Anything else: normal boot. |
| `freeze` | finite number ≥ 0 | During recovery/scene, stop advancing the timeline when it reaches this many seconds (clamped landing, then `dt = 0`); exposes `frozen` in the snapshot. Used for frame-accurate inspection (e.g. `?start=recovery&freeze=5.2`). |
| `q` | `1` | Locks the full-resolution quality step and disables the adaptive quality governor. |

Parameters are parsed once at startup, are not reflected into the DOM, and invalid values fall back to defaults. Unknown parameters are ignored. (These are optional, low-impact QA/deep-link helpers.)

### 7.3 `window.__santa` (production bundle)

Defined at the end of `main.js`:

- `snapshot()` — returns state (`state`, `running`, `phase`, `timelineT`, `settled`, `uiLive`, `sceneTime`, `bootT`, `bootDuration`, `recovery`, `fragments`, `arrived`, `mode`, `ambience`, `reduced`, `quality`, `camera {zoom, shakeX, shakeY, roll}`, `fx {flash, silhouette, glitch, mono, slash, punch, stage, beatU, rays, lights, aura, wave, streams}`, `frozen`, `eventCount`, `lastEvent`, `layout`, `viewport {w, h, dpr}`, `audio {activated, ctxState, paused, muted, volume, effectiveGain, mode, section, timelineT, activeVoices, musicGain, fxGain, rate, codaEnd, loopLen}`);
- `audio`: `activate()`, `snapshot()` (the full `AudioEngine.snapshot()`, including `trace`), `muted` getter/setter (setter calls `setMuted` + saves prefs + updates UI), `setVolume(v)` (returns clamped value, saves prefs), `toggleMute()`, `dispose()`;
- `on(name, handler)` / `off(name, handler)` — subscribe to timeline events via `EventBus` (returns unsubscribe; handler exceptions are logged and isolated);
- `timeTo(name)`, `history()` (copy of the event log with payloads), `phases()` (phase table copy).

It is read-only with respect to visuals except through the audio controls; it is documented as an introspection/automation and soundtrack QA API. It contains no secrets, no data collection and no network capability.

---

## 8. Accessibility and reduced motion

**Document structure (`index.html`).**

- `<html lang="en">`, viewport meta with `viewport-fit=cover`, `theme-color`, description, title.
- The canvas has `role="img"` and a full sentence `aria-label`; there is a `<noscript>` message.
- The decorative overlays (`.fx-vignette`, `.fx-scanlines`, `.fx-grain`), terminal corner marks, terminal dots and decorative SVGs are `aria-hidden="true"`.
- `#terminal` is a labelled `<section>` with `aria-hidden="true"` in the static HTML; `boot.start()` sets it to `"false"`, `boot.hide()` sets it back to `"true"`. Its line container has `role="log" aria-live="polite"`; the standby block is `role="status" aria-live="polite"`.
- `#recovery-hud` is `aria-hidden="true"` in static HTML, enabled during recovery, disabled when entering the scene. It contains phase text, percentage, progress bar element, fragment count and status, updated only when changed (`hudCache`).
- `#ui` (title/hint/telemetry/controls) is `aria-hidden="true"` until `ui_reveal`, then `aria-hidden="false"` and `.is-live`.
- Real `<button type="button">` elements for every action; icon-only content is excluded with `aria-hidden`; stateful buttons use `aria-pressed`; text labels (`Sound on`/`Muted`, `Lights` + current theme, `Ambience` + On/Off) update in step with `aria-label`s.
- The volume control is `<input type="range" min="0" max="100" step="1">` with an `aria-label`, a visually hidden text label, an associated `<output>` and an `aria-valuetext` percentage.
- Focus visibility: `.term-sound:focus-visible`, `.btn:focus-visible`, `.audio-enable:focus-visible`, `.audio-mute:focus-visible`, `#audio-volume:focus-visible` get 2 px accent outlines with 3 px offset.

**Keyboard.** Every pointer action has a keyboard path: skipping/starting the terminal (any key not reserved for navigation or the sound button, or the sound button itself via Tab + Enter/Space), bursts (Space/Enter when not on a button), sound (`S` or Tab to the buttons), volume (Tab to the slider and arrow keys), lights (`L`), ambience (`A`/`M`), replay (`R`). The shortcut list is shown in the scene hint.

**Reduced motion — two layers.**

1. CSS `@media (prefers-reduced-motion: reduce)` disables looping/ambient CSS animations: `.fx-grain`, `.term-sweep`, `.term-skip`, `.term-start`, `.rh-dot`, the caret blink (caret stays visible), terminal chrome entry animation and the audio button pulse animations. `body.reduced-motion` applies the same for the runtime class. The caret remains statically visible so the terminal is still readable.
2. JavaScript `matchMedia('(prefers-reduced-motion: reduce)')` selects `buildSchedule(true)` and sets `body.reduced-motion`. Effects (all verified in code and partly in runtime snapshots):

| Aspect | Normal | Reduced motion |
| --- | --- | --- |
| Timeline | 9.70 s (tImpact 5.00, tGather 1.05) | 5.15 s (tImpact 2.85, tGather 0.50) |
| Impact cut | blackout, silhouette, overpower, restore frames | no cut; colour stays, soft silver veil + warm silhouette ghost dissolves; flash 0.3 |
| Camera | push-in, punch (+2 % zoom), roll, decaying shake | zoom 1, no punch/roll/shake (`shakeAmp = 0`, `shakeDur = 0`, `glitchDur = 0`) |
| Particles | full counts, trails on | snow counts ×0.55/×0.55/×0.4; fragment launch/travel rebalanced, no trails, slower spin, smaller radial/ bow; dust pull ×0.55, kick ×0.18; energy and bursts reduced in draw/scale; snow shock ×0.18 |
| Audio | full impact sequence, brass/metal hits at full strength, 2.23 s arrival bar | softer impact layer (`soft = 0.62`), shortened melody/material (`RESOLVE_MELODY_REDUCED`, 4-beat gathering, 3 taikos), coda ends 30 s after the earlier settle (35.15 s), celesta/lights sequences shortened, reverb-heavy/quieter |
| Schedule change at runtime | — | `motionQuery` change listener rebuilds the schedule; in the boot or settled scene it re-applies resize/layout; during recovery it restarts the recovery sequence so the score and picture stay aligned |

**Limitations.** Canvas artwork is not semantically navigable (single `role="img"`); the HUD/terminal are plain live regions rather than rich widgets; there is no user pause/freeze control (only `?freeze=` for QA); audio output is one stereo mix with one volume control and no user balance control or speech; no haptics; colour contrast was designed by eye and has not been formally audited against WCAG. Keyboard focus order follows the DOM; the boot skip on arbitrary keys is intentionally broad, so a screen-reader user exploring the terminal with letter keys may skip it (Tab/Escape are excluded). These are candid limits, not blockers for the artwork.

---

## 9. Performance design and observed behaviour

- **Bake once, composite many times.** Santa layers, silhouettes, sky/terrain/foreground/void layers, bulb/glow/star sprites, aurora/light-ray textures, type grain and sakuga `Path2D` compositions are created at startup or on resize/layout changes, not per frame. Runtime Santa animation uses transforms and `drawImage` of those layers.
- **Typed arrays and pools.** Fragment targets are `Float32Array`s plus string style arrays; recovery fragment descriptors, snow, dust, energy streams/aura, spark particles, ring slots and HUD caches are allocated up front; hot loops write fields (e.g. `EnergyField`, `Bursts`, `WinterScene.update`, `updateCinematic`) rather than creating objects per frame. Per-frame colour strings for snow are created once at resize. The code comments explicitly call out allocation-free hot loops.
- **Canvas.** Single canvas with `alpha: false`; offscreen layer canvases; DPR capped at 2; compact mode for small viewports (reduced layer detail, fewer bulbs, fewer void dots, smaller snow counts, fewer sakuga construction details, denser fade thresholds).
- **Adaptive resolution (`QUALITY_STEPS = [1, 0.82, 0.67, 0.55]`).** Each frame (except during boot, when frozen, when reduced motion is active, when `?q=1`, or when already at step 0.55) accumulates real frame time. After 1.1 s of frames, if the average frame interval exceeds 32 ms (~< 31 fps), `qualityIdx` steps down, holds for 1.5 s, and resizes (re-baking layers at the lower DPR multiplier). It never steps back up automatically. In the headless Chrome QC runs (software rendering, 1100×720–1280×800), the governor stepped to 0.55 in both the full run and the replay run, and the timeline/audio continued to align with no errors.
- **Audio scheduling.** Fixed look-ahead of 0.28 s; cue lists are sorted and cursors advance monotonically; note voices self-clean via `onEnd`; hard voice cap of 220 rejects new notes when saturated; the boot bed uses a small number of long voices plus scheduled short cues. In the QC snapshot the settled coda had ~152 active voices (mostly long release/reverb tails and the orchestration) and the idle loop settled at ~8 voices; the impact cut held ~68–76 during its densest layer. `AudioContext` is created with `latencyHint: 'interactive'`; the engine never blocks the frame loop on `resume()`.
- **Page visibility.** Hidden tab → rAF stops and audio suspends; visible tab → resume. This avoids background CPU and audio drift.
- **Known heavy moments.** First load (painting all Santa layers, sampling 4,549 points, building env layers and sakuga compositions), the impact window (full-screen sakuga compositing and dense audio cues), and resize (full re-bake) are the most expensive steps by design. In the headless software-rendered Chrome runs the adaptive governor stepped down to 0.55 and the complete boot → settle run finished in 17.8 s wall-clock at 1100×720; those figures belong to that environment. No frame-rate or speed guarantee is claimed for any other machine, and GPU-accelerated desktop performance was not measured in this pass.
- **No external waits.** Fonts load locally with `font-display: swap`; no network requests gate rendering or audio. Web fonts are only needed for UI text; the core experience works even if a font fails to load (system fallbacks are in the font stacks).

---

## 10. Installation, build and hosting

```
Node.js ^20.19.0 || >=22.12.0 (Vite 8 engines); npm 10.x verified
npm ci          # exact, integrity-checked install from package-lock.json
npm run build   # vite build → dist/
npm run preview # serves dist/ via Vite preview (default port 4173; --host 0.0.0.0 in script)
npm run dev     # Vite dev server with HMR (port 5173; --host 0.0.0.0 in script)
```

- `vite.config.js`: `base: './'` (relative asset URLs so `dist/` works from any sub-path/static host), `server: { host: '0.0.0.0', port: 5173 }`, `build: { target: 'es2020' }`.
- `package.json` scripts: `dev`, `build`, `preview`; dependencies: `@fontsource-variable/fraunces ^5.3.2`, `@fontsource/ibm-plex-mono ^5.3.2`; devDependencies: `vite ^8.4.4`. `private: true`, `type: module`.
- `src/fonts.css` references the five WOFF2 files inside the font packages using relative `../node_modules/...` URLs; Vite processes them and emits hashed font files into `dist/assets/`.
- Deployment: copy `dist/` to any static host or serve with `python3 -m http.server` / `npx serve`. No rewriting rules or special headers are required (history API is not used; all state is in-page). A single-page MIME setup for `.js`, `.css`, `.woff2` is all that is needed.
- The Audio Lab is served only by the dev server at `/tools/audio-lab.html`. It is not part of the build and is not needed to run or judge the artwork.

### Browser requirements

- ES modules, Canvas 2D, Web Audio API (`AudioContext`, `OfflineAudioContext` only for the dev lab), `class` fields/syntax compiled to `es2020`, CSS custom properties, `clamp()`/`min()`/`max()` in CSS, `aspect-ratio`-free layout. Modern evergreen browsers satisfy these.
- Verified in this packaging pass: Google Chrome 159 (headless) on Linux. Not exercised in this pass: Firefox, Safari, mobile browsers on real devices. The code uses widely supported APIs (`ctx.roundRect` — available in current Chrome/Firefox/Safari 16+; `Path2D`, `structuredClone` is not used; `Array.prototype.at` is not used; optional chaining/nullish coalescing compile fine under es2020). Older browsers that lack `ctx.roundRect` or ES modules will not run the piece.
- Audio requires a user gesture on browsers that block autoplay; the standby screen implements that flow.

---

## 11. Controls and status quick reference

| Item | Where |
| --- | --- |
| Entry HTML | `index.html` (canvas, overlays, terminal root, HUD, audio dock, finished-scene UI, noscript, module script) |
| Main controller | `src/main.js` |
| Timeline data | `src/sequence/schedule.js` |
| Terminal data & sounds | `src/sequence/bootScript.js` |
| Score/themes | `src/audio/music/motifs.js`, `composition.js`, `arrangement.js` |
| QA hooks | `window.__santa`; URL `start`, `freeze`, `q` |
| Dev-only tooling | `tools/audio-lab.html` + `src/audio/offlineRender.js` |

---

## 12. Verification performed for this submission

**Final publication review:** 2026-12-27. A read-only review re-checked the existing production build in headless Chrome 159, confirmed the source and `dist/` trees were unchanged, and corrected documentation metadata. The checks below are the 2026-12-25 packaging record; the 2026-12-27 review did not reinstall dependencies or rebuild the project.

Environment: Linux, Node v22.22.2, npm 10.9.7, Vite 8.4.4, Google Chrome 159.0.8154.58 (headless, DevTools protocol, `--autoplay-policy=no-user-gesture-required` unless stated), serving the fresh production build from `vite preview` at `http://127.0.0.1:4174/`.

1. **Clean install and build.**
   - `npm ci`: “added 19 packages, and audited 20 packages … found 0 vulnerabilities”.
   - `npm run build`: 660 ms; outputs listed in the README table; bundle filenames `index-cXSeDBGK.js` and `index-D6WnJF38.css` and the HTML and font files are byte-identical to the build already present in the original project (`diff -rq` of `dist/` is empty; SHA-256 hashes compared).
   - `npm audit --json`: 0 vulnerabilities of any severity on the lockfile at the time of the run.
2. **Full run, autoplay allowed (1100×720).** Boot began in boot audio mode; the sequence reached `state: 'scene', phase: 'idle', settled: true, uiLive: true` after 17.8 s of wall time in headless software rendering, with history `terminal_complete@0, recovery_started@0, energy_gathering@1.05, impact@5, santa_revealed@5.72, lights_activated@5.94, ui_reveal@7.83, scene_settled@9.7`, `fragments: 4549`, `arrived: 4549`, HUD `4,549 / 4,549 FRAGMENTS`, `lede: 4,549`, title `Santa, found. · 404: SANTA NOT FOUND`, audio `mode: 'score', section: 'F:coda', codaEnd: 39.7, loopLen: 12.8, musicGain: 1`; zero exceptions; only local requests (HTML, JS, CSS, 5 WOFF2, generated data: grain PNG).
3. **Boot audio trace.** After boot, `window.__santa.audio.snapshot().trace` contained `boot@tl=0`, `boot_error@tl=2.6269, 3.0538, 3.4616, 4.0764` (AudioContext times 3.0733, 3.5107, 3.9053, 4.5240), then `recovery@tl=0 ctx=5.571`.
4. **Autoplay blocked.** With `--autoplay-policy=document-user-activation-required` at 1100×720: after 2.6 s the app remained `state: 'boot', bootT: 0`, terminal in `is-standby` with the standby block displayed (`display: flex`), zero lines typed, audio `ctxState: 'suspended', mode: 'idle'`, boot sound button label `Start sound`, `aria-pressed: false`. A synthetic click at the centre resumed the context: 2.5 s later `bootT: 2.48`, five lines visible/typed, audio `ctxState: 'running', mode: 'boot', activeVoices: 7`, label `Sound on`.
5. **Frozen impact frames** (`?start=recovery&freeze=`):
   - at 5.20 s: `phase: 'impact', frozen: true, arrived: 4549, fx.stage: 'silhouette', fx.silhouette: 1, fx.mono: 1, fx.slash: 1, fx.glitch: 0.35, history ['recovery_started@0','energy_gathering@1.05','impact@5']`, audio `mode: 'score', section: 'C:impact', musicGain: 0`, HUD cut; screenshot showed the white Santa cut-out with speed lines on black.
   - at 5.33 s: `fx.stage: 'overpower', fx.flash: 1, fx.punch: 1, fx.glitch: 0.886, fx.silhouette: 1`, `musicGain: 0`; screenshot showed the inverted paper/ink composition.
6. **Reduced motion** (CDP `Emulation.setEmulatedMedia` feature `prefers-reduced-motion: reduce`, `?start=recovery&freeze=2.97`, 1280×800): frozen at 2.97 s with `reduced: true`, body class `reduced-motion layout-wide in-recovery`, history `recovery_started@0, energy_gathering@0.5, impact@2.85`, `fx.flash: 0.3, fx.glitch: 0, fx.mono: 0, fx.slash: 0, fx.punch: 0`, camera `{zoom: 1, shakeX: 0, shakeY: 0, roll: 0}`, audio `section: 'C:impact', musicGain: 1, codaEnd: 35.15`; screenshot showed the colour scene with a soft silver veil.
7. **Settled-scene interactions** (`?start=scene`, 1280×800): snapshot gave `state: 'scene', phase: 'idle', timelineT: 11.733, fragments: 4549, arrived: 4549, audio mode 'loop', section 'G:idle_loop', activeVoices: 8, rate: 1`, title `Santa, found.`; `L` changed mode to `AURORA`; `A` set ambience false (label `Off`, `aria-pressed="false"`); `S` muted (effective gain 0, readout `Muted`) and a second `S` unmuted (gain 0.8); `R` restarted recovery, the snapshot 1.8 s later showed `state: 'recovery', phase: 'gathering', audio mode 'score', section 'B:gathering'` and 8.2 s later (headless slow) `phase: 'resolution', timelineT: 8.199, arrived: 4549, history [... impact@5, santa_revealed@5.72, lights_activated@5.94, ui_reveal@7.83], audio section 'E:restored'`; quality stepped to 0.55 under software rendering.
8. **Portrait viewport** (`?start=scene`, 390×844): `layout.portrait: true`, no horizontal overflow (`scrollWidth <= innerWidth`), state scene, settled, arrived 4549, idle loop; screenshot showed the stacked mobile composition.
9. **Static checks.** Secret/keyword grep, network-API grep, dynamic-execution grep, external-URL grep, file-type inventory and bundle checks were run for the package and re-checked in the 2026-12-27 final publication review; the compliance summary is in [ORIGINALITY-AND-COMPLIANCE.md](ORIGINALITY-AND-COMPLIANCE.md).

---

## 13. Verification limitations and untested areas

- **Headless software rendering.** All runtime checks used headless Chrome with software rendering, so timings observed (e.g. the governor stepping to 0.55, the 17.8 s full run, rate values of 0.34–0.42 in frozen deep links) reflect that environment and are not representative of desktop GPU performance or of real audio output. Audio was verified through snapshot state, voice counts, trace timing and bus values; it was **not** listened to in this environment.
- **Firefox, Safari, mobile.** Not run during this packaging pass. No cross-browser verification is claimed for this submission. The code relies on `ctx.roundRect`, `Path2D`, Web Audio, `matchMedia` change listeners and CSS `clamp()`; current browsers support these, but no guarantee is made for older versions.
- **Audio Lab and offline renderer.** Not executed in this pass; the statements about it come from reading its source and confirming it is absent from the production bundle. Its `/src/...` import requires the Vite dev server.
- **Loudness / clipping.** The master chain and input levels are designed for headroom, and the offline renderer has `measure()` for peak/RMS, but no calibrated listening or loudness measurement was done for this packaging.
- **Automated accessibility tools.** No axe/Lighthouse/WAVE run was performed; the accessibility section describes implemented features and their limits, not a WCAG conformance claim.
- **Visual QA coverage.** Screenshots were captured for the settled desktop scene, two impact frames, the reduced-motion veil frame and the portrait scene. Other moments (boot typing, every sakuga variant, every lighting theme, every breakpoint between 280 px and 4K) were not individually screenshot-reviewed.
- **Timing claims.** All timeline numbers are deterministic schedule values in timeline seconds. Wall-clock durations depend on the renderer because animation advances on frame deltas clamped at 0.05 s. No frame-rate or load-time guarantee is made for other machines.
- **Fragment count 4,549** is deterministic for this painting code and sampling grid (verified runtime and by construction); it is not a magic constant hardcoded in the JavaScript — `index.html` contains 4,549 as static text, and `main.js` overwrites it at startup with `figure.targets.count`.

---

## 14. Design notes and constraints

- **No external assets by construction.** The build contains no asset pipeline for images or audio: only JS, CSS, HTML and the font files emitted by Vite from the font packages. Adding an artwork or audio file would require a new file and code to load it; neither exists in this submission.
- **Determinism where it matters.** Seeded PRNGs (`mulberry32`) are used for Santa sampling, fragment trajectories, sky stars, pines, snow, dust, sakuga paths and textures, so the same viewport and schedule reproduce the same composition. Randomness that differs between runs is limited to random blink intervals after each blink (seeded stream), audio noise (synthesised each time) and pointer interaction.
- **One timeline for picture and score.** Both the visual envelopes and the musical sections are derived from the same `beat` object and event payloads. This is why the score can adapt to slow frame rates (time scaling and rate mapping) and restart cleanly on replay, reduced-motion change, or audio becoming available late.
- **Graceful degradation.** Without Web Audio, the visuals still run and the UI simply hides audio controls (code checks for the constructor and for a running context). Without reduced-motion media query support, the normal schedule is used. Without `matchMedia.addEventListener`, the change listener is skipped. Without sessionStorage, preferences fall back to defaults.
- **Kept simple.** No framework, router, state library, CSS preprocessor or test framework is shipped. The only build step is Vite's bundling/minification and CSS/font processing.
