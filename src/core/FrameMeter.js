// Optional live diagnostics (?stats). Timings are in real time, even in a slow-motion dodge.
// Input lag is the time from the browser event to submitting its frame, excluding display scanout.
export class FrameMeter {
  constructor() {
    this.el = document.createElement('output');
    this.el.setAttribute('aria-live', 'off');
    this.el.style.cssText = 'position:fixed;bottom:8px;left:8px;pointer-events:none;z-index:99;padding:6px 10px;border-radius:8px;background:#111c2ee8;color:#e2f9fc;font:12px/1.5 monospace;white-space:pre-wrap;';
    document.body.append(this.el);
    this.interval = [];
    this.lag = [];
    this.elapsed = this.update = this.submit = 0;
    this.hitches = 0;
    const mark = (e) => {
      if (!e.repeat && !this.input) this.input = e.timeStamp;
    };
    for (const name of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(name, mark, { capture: true, passive: true });
  }

  idle() {
    this.input = 0;
    this.last = undefined;
  }

  frame(game, start, updated) {
    const end = performance.now();
    const { renderer, graphics } = game;
    // The first render is part of the loading screen. Its time is reported
    // separately, and a stationary pause menu has no animation to measure.
    if (!this.first) {
      this.first = end;
      this.idle();
      return;
    }
    if (this.input && this.input < end) this.lag.push(end - this.input);
    this.input = 0;
    const ms = this.last === undefined ? 0 : start - this.last;
    this.last = start;
    if (!ms || ms > 2000) return;
    this.interval.push(ms);
    if (ms > 50) this.hitches++;
    this.elapsed += ms;
    this.update += updated - start;
    this.submit += end - updated;
    if (this.elapsed < 1000) return;

    const n = this.interval.length;
    const p95 = this.interval.sort((a, b) => a - b)[Math.ceil(n * 0.95) - 1];
    if (this.lag.length) this.lastInput = Math.round(Math.max(...this.lag));
    this.el.textContent = [
      `${Math.round(1000 * n / this.elapsed)} fps · p95 ${p95.toFixed(1)} ms · ${this.hitches} over 50 ms`,
      `Update ${(this.update / n).toFixed(1)} ms · draw ${(this.submit / n).toFixed(1)} ms · input ${this.lastInput ?? '–'} ms`,
      `${graphics.qualityLabel} · ${renderer.domElement.width}×${renderer.domElement.height} · ${renderer.info.render.calls} calls`,
      `First frame ${(this.first / 1000).toFixed(2)} s · ${Math.round(renderer.info.render.triangles / 1000)}k triangles`,
    ].join('\n');
    this.interval.length = this.lag.length = 0;
    this.elapsed = this.update = this.submit = 0;
  }
}
