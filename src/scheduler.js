'use strict';

// Pure round-robin timer. No Electron, no I/O: clock and side effects are injected.
class Scheduler {
  constructor({ getCount, onFire, now = Date.now, intervalSec = 180, delaySec = 0 }) {
    this.getCount = getCount;
    this.onFire = onFire;
    this.now = now;
    this.intervalSec = intervalSec;
    this.delaySec = delaySec;
    this.inDelay = false; // waiting between end of a round and start of the next
    this.status = 'stopped'; // stopped | running | paused
    this.activeIndex = -1;
    this.endAt = 0;
    this.remainingMs = intervalSec * 1000;
  }

  setInterval(sec) {
    this.intervalSec = sec;
    if (this.inDelay) return;
    this.remainingMs = sec * 1000;
    if (this.status === 'running') this.endAt = this.now() + this.remainingMs;
  }

  setDelay(sec) {
    this.delaySec = sec;
  }

  start() {
    if (this.status === 'running') return;
    if (this.status === 'stopped') this.remainingMs = this.intervalSec * 1000;
    this.endAt = this.now() + this.remainingMs;
    this.status = 'running';
  }

  pause() {
    if (this.status !== 'running') return;
    this.remainingMs = Math.max(0, this.endAt - this.now());
    this.status = 'paused';
  }

  stop() {
    this.status = 'stopped';
    this.inDelay = false;
    this.activeIndex = -1;
    this.remainingMs = this.intervalSec * 1000;
  }

  skip() {
    if (this.status === 'stopped') return;
    this.inDelay = false;
    this._fire();
  }

  tick() {
    if (this.status === 'running' && this.now() >= this.endAt) this._fire();
  }

  // keep activeIndex valid when a target is removed
  targetRemoved(index) {
    if (index <= this.activeIndex) this.activeIndex = Math.max(-1, this.activeIndex - 1);
  }

  _fire() {
    const n = this.getCount();
    if (this.inDelay) { // delay over: start next interval, no fire
      this.inDelay = false;
      this.endAt = this.now() + this.intervalSec * 1000;
      this.remainingMs = this.intervalSec * 1000;
      return;
    }
    if (n > 0) {
      this.activeIndex = (this.activeIndex + 1) % n;
      this.onFire(this.activeIndex);
    }
    // every interval end is a round: pause for delaySec before the next interval
    const ms = (n > 0 && this.delaySec > 0 ? this.delaySec : this.intervalSec) * 1000;
    this.inDelay = n > 0 && this.delaySec > 0;
    this.endAt = this.now() + ms;
    this.remainingMs = ms;
  }

  snapshot() {
    const remainingMs = this.status === 'running' ? Math.max(0, this.endAt - this.now()) : this.remainingMs;
    return {
      status: this.status, intervalSec: this.intervalSec, delaySec: this.delaySec, inDelay: this.inDelay, remainingMs,
      endAt: this.status === 'running' ? this.endAt : 0,
      activeIndex: this.activeIndex,
    };
  }
}

module.exports = { Scheduler };
