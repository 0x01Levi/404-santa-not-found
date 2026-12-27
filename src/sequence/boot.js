import { buildBootScript } from './bootScript.js';

/**
 * The opening CRT terminal.
 *
 * Lines are typed character by character on a deterministic schedule so the
 * whole sequence can be driven from the main animation loop (and skipped at
 * any moment). Only the line currently changing is touched in the DOM.
 */

const htmlEscape = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export class BootTerminal {
  constructor(root) {
    this.root = root;
    this.el = null;
    this.steps = [];
    this.t = 0;
    this.duration = 0;
    this.done = false;
    this.started = false;
    this.standby = false;
    this.glitchWindows = [];
    this.glitchOn = false;
    this.lines = [];
    this._mount();
    this._build();
  }

  _mount() {
    const chrome = document.createElement('div');
    chrome.className = 'term-chrome';
    chrome.innerHTML = `
      <div class="term-bar">
        <span class="term-lights" aria-hidden="true"><i></i><i></i><i></i></span>
        <span class="term-bar-title">NORTH POLE CENTRAL <b>//</b> SECURE TTY</span>
        <span class="term-clock">DEC 24 <b>·</b> 23:59</span>
      </div>
      <div class="term-screen">
        <div class="term-lines" role="log" aria-live="polite"></div>
        <div class="term-standby" role="status" aria-live="polite">
          <p class="term-standby-line"><span class="t-faint">&gt; </span><span class="t-ice">AUDIO STANDBY</span><i class="term-caret" aria-hidden="true"></i></p>
          <p class="term-standby-hint">Click or press any key to start with sound</p>
        </div>
        <div class="term-corner tl" aria-hidden="true"></div>
        <div class="term-corner tr" aria-hidden="true"></div>
        <div class="term-corner bl" aria-hidden="true"></div>
        <div class="term-corner br" aria-hidden="true"></div>
        <div class="term-sweep" aria-hidden="true"></div>
      </div>
      <div class="term-foot">
        <span>ENCRYPTED UPLINK <b>·</b> CHANNEL 24</span>
        <button id="btn-boot-sound" class="term-sound" type="button" data-state="on" aria-pressed="true" aria-label="Soundtrack on. Activate to mute.">
          <i class="term-sound-dot" aria-hidden="true"></i>
          <span class="term-sound-label">Sound on</span>
        </button>
        <span class="term-skip"><kbd>CLICK</kbd> OR <kbd>ANY KEY</kbd> TO SKIP</span>
        <span class="term-start"><kbd>CLICK</kbd> OR <kbd>ANY KEY</kbd> TO START</span>
      </div>
    `;
    this.root.replaceChildren(chrome);
    this.el = chrome;
    this.linesEl = chrome.querySelector('.term-lines');
    this.screenEl = chrome.querySelector('.term-screen');
    this.linesEl.replaceChildren();
  }

  _build() {
    const script = buildBootScript();
    const frag = document.createDocumentFragment();
    const steps = [];

    for (const src of script.steps) {
      const line = src.line;
      const el = document.createElement('div');
      el.className = 'tline' + (line.majorGlitch ? ' tline-404' : '');
      el.style.setProperty('--line-delay', `${src.start.toFixed(3)}s`);
      frag.appendChild(el);

      steps.push({
        ...src,
        el,
        count: 0,
        countSet: -1,
        badgeShown: false,
        caretShown: false,
        clsKey: '',
      });
    }

    this.glitchWindows = script.glitchWindows;
    this.linesEl.appendChild(frag);
    this.steps = steps;
    this.lines = steps.map((s) => s.el);
    this.duration = script.duration;
  }

  /**
   * Show the terminal waiting for audio: used when the browser's autoplay
   * policy holds the AudioContext suspended. Nothing types yet, so the boot
   * ambience and the opening are never consumed silently; `start()` runs once
   * the first gesture lets the context play.
   */
  waitForAudio() {
    this.t = 0;
    this.done = false;
    this.started = false;
    this.standby = true;
    this.el.classList.add('is-standby');
    for (const s of this.steps) {
      s.el.innerHTML = '';
      s.el.classList.remove('is-typed', 'has-badge', 'is-visible');
      s.count = 0;
      s.countSet = -1;
      s.badgeShown = false;
      s.caretShown = false;
      s.clsKey = '';
    }
    this.root.classList.add('is-active');
    this.root.setAttribute('aria-hidden', 'false');
  }

  /** Begin the boot sequence from the top. */
  start() {
    this.t = 0;
    this.done = false;
    this.started = true;
    this.standby = false;
    this.el.classList.remove('is-standby');
    this._lastActive = -1;
    for (const s of this.steps) {
      s.el.innerHTML = '';
      s.el.classList.remove('is-typed', 'has-badge', 'is-visible');
      s.countSet = -1;
      s.badgeShown = false;
      s.caretShown = false;
      s.clsKey = '';
      s.count = 0;
    }
    this.root.classList.add('is-active');
    this.root.setAttribute('aria-hidden', 'false');
  }

  /** Hide the terminal completely. */
  hide() {
    this.started = false;
    this.standby = false;
    this.el.classList.remove('is-standby');
    this.root.classList.remove('is-active');
    this.root.setAttribute('aria-hidden', 'true');
    this._setGlitch(false);
  }

  /** True once the user may skip without instantly swallowing an accidental tap. */
  get canSkip() {
    return this.started && this.t > 0.12 && !this.done;
  }

  _setGlitch(on) {
    if (on === this.glitchOn) return;
    this.glitchOn = on;
    this.root.classList.toggle('is-glitching', on);
  }

  _htmlFor(s, count) {
    let html = '';
    let curCls = null;
    let buf = '';
    for (let i = 0; i < count; i++) {
      const c = s.chars[i];
      if (c.cls !== curCls) {
        if (buf) html += `<span class="${curCls}">${htmlEscape(buf)}</span>`;
        curCls = c.cls;
        buf = c.ch;
      } else {
        buf += c.ch;
      }
    }
    if (buf) html += `<span class="${curCls}">${htmlEscape(buf)}</span>`;
    return html;
  }

  /**
   * Advance by dt. Returns true on the frame the boot completes.
   */
  update(dt) {
    if (!this.started || this.done) return false;
    this.t += dt;
    const t = this.t;

    // which line currently owns the cursor?
    let activeIndex = -1;
    for (let i = 0; i < this.steps.length; i++) {
      if (t >= this.steps[i].start) activeIndex = i;
      else break;
    }

    for (let i = 0; i <= activeIndex; i++) {
      const s = this.steps[i];
      let count = 0;
      if (t >= s.typedEnd) count = s.chars.length;
      else {
        // times are increasing; walk from current count for efficiency
        count = s.count;
        while (count < s.chars.length && s.times[count] <= t) count++;
      }
      s.count = count;

      const isActive = i === activeIndex;
      const badgeShown = t >= s.badgeOn;
      const caretShown = isActive && !(this.done);
      const key = `${count}|${badgeShown ? 1 : 0}|${caretShown ? 1 : 0}`;
      if (key !== s.clsKey) {
        s.clsKey = key;
        let html = this._htmlFor(s, count);
        if (badgeShown && s.line.badge) {
          html += `<span class="t-badge ${s.line.badge.cls}">${s.line.badge.text}</span>`;
          s.el.classList.add('has-badge');
        }
        if (caretShown && (isActive || count > 0)) {
          html += '<i class="term-caret" aria-hidden="true"></i>';
        }
        s.el.innerHTML = html;
        s.el.classList.toggle('is-visible', count > 0 || t >= s.start);
        if (count >= s.chars.length) s.el.classList.add('is-typed');
      }
    }

    // glitch windows
    let glitching = false;
    for (let i = 0; i < this.glitchWindows.length; i++) {
      const w = this.glitchWindows[i];
      if (t >= w.t && t <= w.t + w.dur) {
        glitching = true;
        break;
      }
    }
    this._setGlitch(glitching);

    if (t >= this.duration) {
      this.done = true;
      this._setGlitch(false);
      return true;
    }
    return false;
  }

  get progress() {
    return this.duration > 0 ? Math.min(1, this.t / this.duration) : 1;
  }
}
