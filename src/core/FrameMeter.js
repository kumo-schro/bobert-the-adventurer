import { readDisplay, saveDisplay } from './displaySettings.js';

const FRAMES = 240;
const MODES = ['Off', 'FPS', 'Details'];

// Keep a short history even with the overlay off, so a player can pause right
// after a hitch. Never sort, resize arrays or update the DOM on the hot path.
export class FrameMeter {
  constructor(renderer) {
    this.renderer = renderer;
    this.el = document.createElement('output');
    this.el.className = 'frame-meter';
    this.el.setAttribute('aria-live', 'off');
    this.intervals = new Float32Array(FRAMES);
    this.lag = new Float32Array(FRAMES);
    this.count = this.next = 0;
    const mode = new URLSearchParams(location.search).has('stats') ? 'Details' : readDisplay('meter', 'Off');
    this.setMode(MODES.includes(mode) ? mode : 'Off');
    const mark = (e) => {
      if (!e.repeat && !this.input) this.input = e.timeStamp;
    };
    for (const event of ['pointerdown', 'keydown', 'wheel']) {
      window.addEventListener(event, mark, { capture: true, passive: true });
    }
  }

  setMode(mode) {
    this.mode = mode;
    this.details = mode === 'Details';
    this.renderer.info.autoReset = !this.details;
    this.el.hidden = mode === 'Off';
    this.el.textContent = this.count ? `${Math.round(this.snapshot().fps)} fps` : 'Measuring…';
    this.idle();
  }

  cycle() {
    this.setMode(MODES[(MODES.indexOf(this.mode) + 1) % MODES.length]);
    saveDisplay('meter', this.mode);
  }

  idle() {
    this.input = this.last = 0;
    this.elapsed = this.update = this.submit = this.n = 0;
  }

  frame(game, start, updated) {
    if (!this.first) {
      this.first = performance.now();
      this.idle();
      return;
    }
    // start - last belongs to the *previous* frame. If Escape opens a
    // menu right after a stall, the stall still belongs in the history.
    if (game.uiWasOpen || document.hidden) return this.idle();

    const ms = start - this.last;
    const input = this.input && !game.isUiOpen() ? this.input : 0;
    this.input = 0;
    const fresh = !this.last;
    this.last = start;
    if (fresh || ms <= 0 || ms > 2000) return;

    const end = input || this.details ? performance.now() : 0;
    this.intervals[this.next] = ms;
    // Earliest input received for this frame through render submission. The
    // actual display and hardware input latencies aren't observable here.
    this.lag[this.next] = input && input < end ? end - input : 0;
    this.next = (this.next + 1) % FRAMES;
    this.count = Math.min(this.count + 1, FRAMES);
    if (this.mode === 'Off') return;

    this.n++;
    this.elapsed += ms;
    if (this.details) {
      this.update += updated - start;
      this.submit += end - updated;
    }
    if (this.elapsed < 1000) return;
    const fps = Math.round(1000 * this.n / this.elapsed);
    this.el.textContent = this.details ? this.describe(fps, game) : `${fps} fps`;
    this.elapsed = this.update = this.submit = this.n = 0;
  }

  snapshot() {
    const { count, next, intervals, lag } = this;
    const times = [];
    let total = 0, hitches = 0, peak = 0;
    for (let i = 0; i < count; i++) {
      const index = (next + FRAMES - count + i) % FRAMES;
      const ms = intervals[index];
      times.push(ms);
      total += ms;
      if (ms > 50) hitches++;
      peak = Math.max(peak, lag[index]);
    }
    const sorted = [...times].sort((a, b) => a - b);
    const p95 = sorted[Math.ceil(count * .95) - 1];
    return { times, hitches, peak, p95, fps: total ? 1000 * count / total : 0 };
  }

  describe(fps, game) {
    const { p95, hitches, peak } = this.snapshot();
    const { domElement, info } = this.renderer;
    const input = peak ? Math.round(peak) + ' ms' : '–';
    if (innerWidth <= 760 || innerHeight <= 520) return `${fps} fps · ${input}`;
    return [
      `${fps} fps · p95 ${p95.toFixed(1)} ms · ${hitches} over 50 ms`,
      `Update ${(this.update / this.n).toFixed(1)} ms · draw ${(this.submit / this.n).toFixed(1)} ms · input ${input}`,
      `${game.graphics.qualityLabel} · ${domElement.width}×${domElement.height} · ${info.render.calls} calls`,
      `First frame ${(this.first / 1000).toFixed(2)} s · ${Math.round(info.render.triangles / 1000)}k triangles`,
    ].join('\n');
  }
}
