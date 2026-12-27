/**
 * Timeline-driven choreography primitives.
 *
 * A `Timeline` fires named events at deterministic animation-time offsets and
 * tracks the current phase. Every payload carries both the animation time `t`
 * (seconds since recovery began, the clock the visuals follow) and `wall`
 * (real seconds elapsed since the timeline was reset). Future audio can
 * subscribe through `EventBus.on(name, handler)` and schedule against `wall`,
 * so it stays in sync even when rendering dips below real time.
 */

export class EventBus {
  constructor() {
    this.listeners = new Map();
    this.log = [];
    this.maxLog = 48;
    this.total = 0;
  }

  /** Subscribe to a named event. Returns an unsubscribe function. */
  on(name, handler) {
    let list = this.listeners.get(name);
    if (!list) {
      list = [];
      this.listeners.set(name, list);
    }
    list.push(handler);
    return () => this.off(name, handler);
  }

  off(name, handler) {
    const list = this.listeners.get(name);
    if (!list) return;
    const i = list.indexOf(handler);
    if (i >= 0) list.splice(i, 1);
  }

  /**
   * Emit an event now. `payload` is shared (read-only) with every listener.
   * Exceptions in one listener never stop the animation or other listeners.
   */
  emit(name, payload) {
    const entry = { name, ...payload };
    this.log.push(entry);
    if (this.log.length > this.maxLog) this.log.shift();
    this.total++;
    const list = this.listeners.get(name);
    if (!list || !list.length) return entry;
    for (let i = 0; i < list.length; i++) {
      try {
        list[i](entry);
      } catch (err) {
        // A misbehaving subscriber (e.g. a future audio engine) must not be
        // able to break the frame loop.
        if (typeof console !== 'undefined') console.error('[timeline listener]', name, err);
      }
    }
    return entry;
  }

  resetLog() {
    this.log.length = 0;
  }
}

export class Timeline {
  /**
   * @param {EventBus} bus
   * @param {{ phases: Array<{id:string,start:number,end:number}>, events: Array<{name:string,t:number,data?:object}> }} schedule
   */
  constructor(bus, schedule) {
    this.bus = bus;
    this.phases = schedule.phases;
    this.events = schedule.events; // sorted by t
    this.duration = schedule.events.length ? schedule.events[schedule.events.length - 1].t : 0;
    this.t = 0;
    this.prevT = 0;
    this.cursor = 0;
    this.phaseIndex = -1;
    this.wall0 = 0;
    this.now = 0;
    this.timeMap = new Map();
    for (const ev of this.events) this.timeMap.set(ev.name, ev.t);
  }

  /** Restart at t = 0, anchored to the supplied wall clock (ms). */
  reset(nowMs = typeof performance !== 'undefined' ? performance.now() : 0) {
    this.t = 0;
    this.prevT = 0;
    this.cursor = 0;
    this.phaseIndex = -1;
    this.wall0 = nowMs;
    this.now = nowMs;
    // NOTE: the event log is owned by the caller (main.js clears it before a
    // new run starts, so `terminal_complete` stays visible in the history).
  }

  /** Scheduled animation-time of an event, or -1 if it has none. */
  timeOf(name) {
    const t = this.timeMap.get(name);
    return t === undefined ? -1 : t;
  }

  /** Set the clock directly (used by seek/freeze QA helpers). */
  setTime(t, nowMs) {
    this.prevT = this.t;
    this.t = t;
    if (nowMs !== undefined) {
      this.now = nowMs;
      // Keep wall aligned so payloads remain meaningful after a seek.
      this.wall0 = nowMs - t * 1000;
    }
  }

  /** Current phase object (clamped to the last phase after the end). */
  get phase() {
    const i = this.phaseIndex < 0 ? 0 : this.phaseIndex;
    return this.phases[i];
  }

  get phaseId() {
    return this.phase.id;
  }

  /**
   * Advance the cursor to `t` and fire every scheduled event with time <= t
   * that has not fired yet. Listeners may query `timeline.phaseId`.
   */
  update(t, nowMs) {
    this.prevT = this.t;
    this.t = t;
    this.now = nowMs;
    const events = this.events;
    while (this.cursor < events.length && events[this.cursor].t <= t + 1e-6) {
      const ev = events[this.cursor++];
      this.phaseIndex = this._phaseAt(ev.t);
      const payload = {
        name: ev.name,
        t: ev.t,
        wall: Math.max(0, (nowMs - this.wall0) / 1000),
        phase: this.phaseId,
        data: ev.data || null,
      };
      this.bus.emit(ev.name, payload);
    }
    this.phaseIndex = this._phaseAt(t);
    return this.phaseId;
  }

  _phaseAt(t) {
    const phases = this.phases;
    for (let i = phases.length - 1; i >= 0; i--) {
      if (t >= phases[i].start) return i < phases.length ? i : phases.length - 1;
    }
    return 0;
  }
}
