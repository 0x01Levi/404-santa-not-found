# 404: SANTA NOT FOUND — The Christmas Recovery Protocol

**Every visual in this work is generated programmatically through Canvas 2D and CSS, and every sound is generated programmatically through the Web Audio API. The project contains no pre-existing images, illustrations, photographs, sprites, textures, video, audio recordings, prerecorded music, samples, or music/streaming services; the only third-party components are bundled open-source fonts and the Vite build tool. This statement is made on the basis of the source, asset and build inspection documented in [ORIGINALITY-AND-COMPLIANCE.md](ORIGINALITY-AND-COMPLIANCE.md).**

An interactive procedural Christmas artwork for the browser. A CRT terminal boots Sleigh-OS, fails to find Santa, and launches a recovery protocol. Roughly four and a half thousand glowing fragments spiral out of a digital void and lock into a hand-built Santa Claus; a five-beat black-and-white impact cut follows, then colour, music and light return as Santa waves in a moonlit pine valley. The whole experience runs live from code, with an original orchestral score — *"The Christmas Recovery"* — synthesised in the browser in sync with the picture.

This folder is the competition submission package. It contains the complete source code, the production build in `dist/`, the optional development-only audio lab, and four public documents describing the work.

---

## Quick start

Requirements: Node.js `^20.19.0` or `>=22.12.0` (the range required by Vite 8) and npm. Verified with Node v22.22.2 and npm 10.9.7.

```bash
npm ci            # clean install from package-lock.json
npm run build     # production build → dist/
npm run preview   # serve the production build (default http://localhost:4173)
```

For development with hot reload:

```bash
npm run dev       # http://localhost:5173
```

The production build is already included in `dist/`, so the artwork can also be served from any static file server by publishing the contents of `dist/` (all asset URLs are relative; no server-side code is required). The page needs JavaScript and works best with sound enabled.

> The `dev` and `preview` scripts pass `--host 0.0.0.0`, so they are reachable from other machines on your network. That is intended for local development only; to keep the server local, call the Vite CLI directly with `npx vite preview --host 127.0.0.1` (or `npx vite --host 127.0.0.1`).

**Sound and autoplay.** Sound is enabled by default. On load the page creates the AudioContext and asks it to run; where the browser's autoplay policy blocks it, the opening terminal waits on an **AUDIO STANDBY — click or press any key to start with sound** screen instead of running silently. The first click, tap or key press then resumes audio and starts the terminal from its first line, so the boot sounds and the full score are heard from the beginning. Sound controls are always available in the docking strip at the top right of the finished scene.

---

## Controls

| Input | Action |
| --- | --- |
| Click / tap / any key during the terminal (except `Tab`, `Escape`, modifier keys, `Caps Lock` and the sound button's own `Enter`/`Space`) | Skip the opening terminal |
| First click, tap or key press while on **AUDIO STANDBY** | Start sound and the terminal |
| **Sound on / Enable sound / Start sound** button (top right, and in the terminal bar) | Activate audio or mute/unmute |
| Volume slider (`#audio-volume`) | Set soundtrack volume (0–100 %); the volume is remembered for the browser session |
| `S` | Start audio if needed, otherwise mute/unmute |
| `L` or **Lights** button | Cycle the lighting theme: **Gold → Aurora → Ruby → Gold** |
| `A` (or `M`) or **Ambience** button | Toggle the ambient effect level (aurora, halo, rays, bulb glow, foreground snow) |
| `R` or **Replay recovery** button | Replay the full recovery sequence and score from the start |
| Click / tap the scene after the terminal, or `Space`/`Enter` when focus is not on a button | Emit a burst of sparks at the pointer (or at Santa for the keyboard) |

During the opening terminal, `Tab`, `Escape`, modifier keys and `Caps Lock` are left alone, as is `Enter`/`Space` on the focused sound button, so keyboard users can reach and operate the sound control; any other key skips the terminal.

**Read-only QA deep links** (optional, for inspecting exact frames): `?start=scene` jumps straight to the settled interactive scene; `?start=recovery` starts at the recovery sequence; `&freeze=<seconds>` holds the recovery timeline on a frame-accurate moment; `&q=1` locks full render resolution and disables the adaptive resolution governor. Sections of the timeline are listed below so `<seconds>` values can be chosen precisely.

---

## What the piece does

1. **Boot terminal (~5.09 s, skippable).** A CRT "North Pole Central" terminal types nine diagnostic lines character by character on a deterministic, seeded schedule. Three checks fail with `ERROR` / `FAILED` badges and each is answered by its own descending rejection blip; the `ERROR 404: SANTA NOT FOUND` line lands with a heavier CRT corruption burst. A quiet drone, distant bells and clock ticks sit under the typing.
2. **The Silence (0 – 1.05 s).** The valley dims and slows. A small golden point wakes at the centre of the scene while a faint aura begins to orbit.
3. **The Gathering (1.05 – 5.00 s).** **4,549** colour fragments, sampled from the painted Santa, fly in on spiral and comet paths out of a digital void; golden streams coil around a swelling beacon, the camera eases into a slow push-in, and the recovery HUD counts the fragments home.
4. **The Impact — a monochrome cut (5.00 – 5.72 s).** On the frame the last fragment locks, the colour world is cut away for a five-beat, hand-drawn-feeling black-and-white sequence, generated as seeded vector `Path2D` compositions:

   | Beat | Normal timing | Reduced-motion timing | On screen |
   | --- | --- | --- | --- |
   | **A · Silence** | 5.00 – 5.14 s | 2.85 – 2.91 s | the world freezes and darkens to a single white-hot point |
   | **B · Blackout** | 5.14 – 5.19 s | *(no cut)* | hard cut to black with one sharp diagonal white slash |
   | **C · Silhouette** | 5.19 – 5.28 s | 2.91 – 2.98 s *(veil only)* | pure-white Santa cut-out on ink, torn paper slabs, converging speed lines, splatter; camera punch, slight roll and a short shake begin |
   | **D · Overpower** | 5.28 – 5.39 s | 2.98 – 3.05 s *(veil only)* | inverted paper-white frame, ink slabs and ink bloom, dense speed lines, fracture ring and shards, expanding shockwave, banded print misregistration |
   | **E · Colour restoration** | 5.39 – 5.56 s | 3.05 – 3.15 s *(veil clearing)* | hard cut back to full colour, warm gold bloom, snow and dust released, paper shards peeling away; camera relaxes |

   Under `prefers-reduced-motion: reduce` there is no blackout, no white silhouette frame and no shake, roll or zoom: colour stays on screen, a soft monochrome veil and a warm silhouette ghost dissolve into the arrival, and the impact is shorter and quieter.
5. **The Arrival (5.72 – 7.95 s).** Colour carries into the arrival: volumetric-style light rays turn behind the mountains, the aurora lifts, the aurora/bulb lights pop on in a deliberate left-to-right cascade across the trees and then along the garland, presents glint, warm light pools on the snow, and Santa's wave gets a playful boost. The soundtrack lands a D-major orchestral downbeat at 5.72 s and follows the bulbs with a celesta and sleigh-bell cascade.
6. **The Resolution (7.95 – 9.70 s) and Idle.** The camera settles, rays and aura fade, the title card and controls fade in, the HUD leaves, and the scene becomes a living illustration: Santa breathes, sways his hat and beard, waves, glances around and blinks; snow falls; the aurora drifts; glints travel over fur and metal. The score continues into a ten-bar coda (30 s from the settle) and then a seamless 12.8 s idle loop. Replay or change lights and ambience at any time.

The full normal timeline is **9.70 s** from the end of the terminal to the settled scene; the reduced-motion timeline is **5.15 s**. Add ~5.09 s for the terminal if it is not skipped. The audio score starts at the same `recovery_started` event and runs to a coda end of 39.70 s (normal) / 35.15 s (reduced) before entering the idle loop.

---

## Original procedural soundtrack

*"The Christmas Recovery"* is composed in code and synthesised live with the Web Audio API. Nothing is played from an audio file and no music service is contacted.

- **One motif, two modes.** An eight-note motif (scale degrees 5–1–2–3–2–1–6–5 in D) is heard first as distant bells, then in D minor during the gathering, answered in D major when Santa is found, resolved softly by the piano, and unfolded across the ten-bar coda and the idle loop.
- **Six instrument families, all synthetic:** Strings (detuned saw/triangle voices through a low-pass, ADSR; `legato`, `swell`, `marcato`, `spicc`, `tremolo`, `pizz`), Piano (additive inharmonic partials with per-partial decay and hammer noise), Bells (inharmonic partial stacks for `tubular`, `celesta`, `glock`, `chime`, `musicbox`, plus a synthesised `sleigh`), Brass (filter-opening `horn`, `trumpet`, `low`, `stab`), Choir (vowel formant banks), and Percussion (timpani, taiko, bass drum, cinematic bass, sub drop, crash, splash, swell, riser, tick, metal hit, gong — and the two original terminal error voices `errorDeny` and `error404`).
- **Procedural hall.** A stereo impulse response is generated from seeded noise (early reflections plus a damped decaying tail) for a convolution reverb; the music and impact paths have separate gain stages and reverbs so the music can be hard-cut at blackout without touching the impact tail. A master compressor and limiter feed the volume control.
- **Timeline-locked.** The score is built as a cue list anchored to the same timeline beats as the picture (`energy_gathering`, `impact` beats, `santa_revealed`, `lights_activated`). A look-ahead scheduler places cues on the AudioContext clock and continuously maps animation time to audio time, so the score stays aligned even when frames are slow. Critical beats — the impact sequence, the reveal downbeat, the lights cascade — are additionally anchored inside their event handlers.
- **Terminal error cues.** The three `ERROR` / `FAILED` badges and the `ERROR 404` line in `src/sequence/bootScript.js` are shared with the scheduler. In the verified production build the three `errorDeny` cues sit at terminal clocks 2.6269 s, 3.0538 s and 3.4616 s, and the `error404` burst at 4.0764 s (boot duration 5.087 s).
- **Structure:** A *System Failure* → B *The Gathering* → C *Anime Impact* → D *Santa Found* → E *Christmas Restored* → F *Coda* (80 BPM, ten 4/4 bars, 30 s) → G *Idle Loop* (75 BPM, 16 beats at 0.8 s = 12.8 s).
- **Offline export (optional, development only).** `tools/audio-lab.html` uses the same graph and cue lists through an `OfflineAudioContext` to render 16-bit stereo 44.1 kHz WAV files (instrument etudes, impact window, loop, full score) for inspection. It is not part of the production bundle and no WAV files are shipped.

Full detail: [TECHNICAL-ARCHITECTURE.md](TECHNICAL-ARCHITECTURE.md).

---

## Submission contents

```
SANTA-SUBMISSION/
├── README.md                     ← this file
├── PROJECT-OVERVIEW.txt          plain-text overview
├── TECHNICAL-ARCHITECTURE.md     implementation and design reference
├── ORIGINALITY-AND-COMPLIANCE.md asset provenance and 11-rule checklist
├── package.json, package-lock.json, vite.config.js, index.html
├── .gitignore                    Git ignore rules (dependencies, env files, logs, OS files; dist/ is not ignored)
├── src/                          complete application source (38 ES modules, CSS)
│   ├── main.js                   orchestration, state machine, UI, audio wiring
│   ├── audio/                    engine, scheduler, instruments, effects, music, offline renderer
│   ├── santa/                    procedural Santa figure, face, garments, paint kit
│   ├── env/                      sky, terrain, pines, palette, scene compositor
│   ├── fx/                       sakuga impact frames, impact controller, energy, bursts, camera
│   ├── sequence/                 boot terminal + script, recovery, schedule, timeline
│   └── core/                     seeded RNG/utilities, procedural sprites and textures
├── dist/                         production build (index.html, one JS, one CSS, five WOFF2 fonts)
└── tools/audio-lab.html          development-only offline audio renderer / WAV export
```

Not included: `node_modules/`, logs, browser profiles and temporary artifacts. Git is initialized in this folder but has no commits yet; there is no CI configuration and no `.env` file. No original-project files were modified to create this package — every application source file, build configuration and build asset here is a byte-for-byte copy of the original project, and the fresh build reproduced the same bundle filenames and contents.

---

## Documentation map

| Document | Read it for |
| --- | --- |
| [PROJECT-OVERVIEW.txt](PROJECT-OVERVIEW.txt) | a one-file plain-text summary of the work, controls, contents and status |
| [TECHNICAL-ARCHITECTURE.md](TECHNICAL-ARCHITECTURE.md) | how the visuals, audio, timeline, accessibility and performance work, with file and symbol references |
| [ORIGINALITY-AND-COMPLIANCE.md](ORIGINALITY-AND-COMPLIANCE.md) | asset inventory, third-party disclosure, the 11 competition rules, and what the participant must confirm |

---

## Accessibility and reduced motion

- The Canvas stage carries `role="img"` and a descriptive `aria-label`; decorative overlays are `aria-hidden`.
- Buttons are real `<button>` elements with visible labels, `aria-label` / `aria-pressed` updates and `:focus-visible` outlines. The volume slider is a labelled range input with a value readout.
- Terminal lines and HUD use live regions (`aria-live="polite"` / `role="status"`) while active; the terminal and HUD are exposed to assistive technology only during their active phases and hidden afterwards.
- The full experience is keyboard operable: skip/start the terminal, mute/unmute, change lighting, toggle ambience, replay, and emit sparks.
- `prefers-reduced-motion` is honoured twice: a CSS media query removes looping overlay animations, and `src/main.js` switches to a shorter, calmer schedule — no blackout, silhouette or overpower frames, no camera shake/roll/punch, a dimmer flash (0.3 instead of 1.0), fewer/slower particles, and a softer reverb-heavy arrangement. It also reacts if the preference changes at runtime.
- A `<noscript>` block explains that JavaScript and Canvas 2D are required.

Limitations: the artwork itself is a bitmap canvas and cannot be navigated object-by-object by a screen reader; there is no pause control; audio is a single stereo mix with one volume control; the opening terminal auto-advances on a timer (it can be skipped, or started from standby).

---

## Verified in this packaging pass

**Final publication review:** 2026-12-27. The checks in this table are the 2026-12-25 packaging record; the 2026-12-27 review re-verified the existing `dist/` in headless Chrome and corrected documentation metadata, without changing application source, assets or build output.

All checks below were run on **this submission folder** on 2026-12-25, Linux, Node v22.22.2, npm 10.9.7, Google Chrome 159 headless (via the DevTools protocol) against the preview server serving the fresh `dist/` build:

| Check | Result |
| --- | --- |
| `npm ci` (clean install from lockfile) | succeeded; 19 packages installed for this platform; 0 vulnerabilities reported by npm |
| `npm run build` | succeeded in ~0.66 s; output `dist/index.html` (8.61 kB), `index-D6WnJF38.css` (29.50 kB), `index-cXSeDBGK.js` (194.33 kB), five WOFF2 fonts; identical filenames and bytes to the original project's build |
| `npm audit` | 0 vulnerabilities reported by npm at the time of the check (2026-12-25); results are a point-in-time snapshot and should be re-run before later deployment |
| Runtime fragment count | **4,549** sampled targets; HUD reached `4,549 / 4,549` and the lede/telemetry show `4,549` |
| Full boot → recovery → settled run | completed with no console errors or exceptions; event history: `terminal_complete@0, recovery_started@0, energy_gathering@1.05, impact@5, santa_revealed@5.72, lights_activated@5.94, ui_reveal@7.83, scene_settled@9.7`; soundtrack section moved from boot to score and reached the coda (`F:coda`) |
| Autoplay-blocked boot | held on the standby prompt with the terminal untouched and the context suspended; the first click resumed audio and started the terminal (`Start sound` → typing begins) |
| Impact frames via `?start=recovery&freeze=` | at 5.20 s stage `silhouette`, silhouette 1, mono 1, music bus cut to 0; at 5.33 s stage `overpower`, punch 1 — as designed |
| Reduced-motion deep link (`?freeze=2.97`, emulated `prefers-reduced-motion: reduce`) | reduced schedule active (impact at 2.85 s, coda end 35.15 s), camera zoom 1 / no shake or roll, music bus not cut, soft veil rendered |
| Interactive scene (`?start=scene`) | settled scene, idle loop playing (`G:idle_loop`), lights (`L` → Aurora), ambience (`A` → Off) and mute (`S` → muted, gain 0) worked; replay (`R`) restarted the full recovery with score and reached the coda |
| Portrait layout (390×844) | portrait composition selected, no horizontal overflow, scene fully settled |
| Network | only the document, the bundle JS/CSS, the five bundled font files and a generated `data:` grain image were requested; no external hosts |
| Console | no errors or exceptions in any scenario |

Not re-verified in this pass: Firefox and Safari were not exercised for this packaging; the optional Audio Lab page was not run; real mobile GPUs, audio hardware and loudspeaker mixes were not auditioned here. No frame-rate figures are claimed as guarantees anywhere in these documents — quoted timings are timeline seconds, and the adaptive systems handle slower devices. See [TECHNICAL-ARCHITECTURE.md](TECHNICAL-ARCHITECTURE.md#13-verification-limitations-and-untested-areas).

---

## Originality and disclosure (summary)

- **Visuals:** procedural Canvas 2D drawing plus CSS. The ~4,549 "fragments" are colour samples of a vector Santa painted at start-up by code; there are no image or texture files in the project. The grain overlay is a noise PNG generated at runtime into a `data:` URL.
- **Audio:** every instrument, effect, impulse response and note is synthesised by project code with Web Audio API nodes; no recordings, samples, soundfonts or audio files are loaded or shipped.
- **Third-party material:** two open-source font packages (`@fontsource-variable/fraunces` 5.3.2, `@fontsource/ibm-plex-mono` 5.3.2; font files under SIL OFL 1.1) provide the five WOFF2 files. Vite 8.4.4 (MIT) is a build-time development dependency. No runtime libraries, no CDN, no analytics.
- **AI assistance:** the concept, creative direction and overall vision originated with the participant. AI tools assisted with implementation and development, including coding and documentation. The participant directed development, made creative decisions, reviewed the implementation and tested the resulting experience. The participant should make any disclosure the event requires.
- **Event-time creation:** the folder has no commits or trusted timestamp that could prove when the work was created; this is for the participant to confirm under the competition's rule.
- **Plagiarism:** the concept, drawing code, compositions, sound design and this documentation were created for this project under the participant's direction, with AI tools assisting implementation, development and documentation. Automated scans and code review support that statement but cannot conclusively prove absence of similarity to every existing work; that is the participant's responsibility to confirm.

The full rule-by-rule table, including what only the participant can confirm, is in [ORIGINALITY-AND-COMPLIANCE.md](ORIGINALITY-AND-COMPLIANCE.md).

---

## Browser support

Built with Vite targeting `es2020`; requires a modern browser with Canvas 2D, ES modules and Web Audio API (current Chrome/Edge, Firefox, Safari). Final QC used headless Google Chrome 159. The layout has separate desktop and portrait compositions (switch at below 880 px CSS width). Safari/iOS and Firefox were not re-run during this packaging pass; see the limitations section of the architecture document.

## Credits and licenses

- Concept, creative direction and overall vision: originated with the participant. Artwork code, score, sound design, text and documentation: developed for this project under the participant's direction, with AI tools assisting implementation and development (see the compliance document).
- Fraunces (The Fraunces Project Authors / Undercase Type) and IBM Plex Mono (IBM Corp.) fonts, as packaged by Fontsource; the font files are licensed under the SIL Open Font License 1.1, and both Fontsource packages also declare `OFL-1.1` as their package license.
- Built with Vite 8.4.4 (MIT), which installs its own build-time dependencies (including Rolldown, Lightning CSS, PostCSS, Picomatch and Tinyglobby) from the lockfile. They are used only for building and are not part of the artwork's runtime logic.
- No other third-party code or assets are included.
