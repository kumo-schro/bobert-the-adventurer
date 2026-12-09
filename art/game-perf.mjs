// How long the real game takes to draw a frame, with the real graphics card, at 1920x1080:
//
//   node art/game-perf.mjs [frames]          (default 300 frames per view)
//   ROOT=/other/checkout node art/game-perf.mjs   (measure another copy of the game)
//
// For each view (home by day and night, the fire island, the jungle at night) it times
// game.render() alone, and game.advance() + game.render() (a whole frame), waiting for the
// graphics card to finish every 10 frames. Headless Chromium has some overhead of its own, so
// compare numbers from the same machine and run, not against 16.7 ms.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = process.env.ROOT ?? path.resolve(import.meta.dirname, '..');
const FRAMES = +(process.argv[2] ?? 300);
const PORT = 6900 + ([...root].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 90);
const VIEWS = {
  'home day': ['start', 0.1],
  'home sunset': ['start', 0.54],
  'home night': ['start', 0.72],
  'fire day': ['fire-island', 0.1],
  'jungle night': ['jungle', 0.72],
};

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
try {
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(`http://localhost:${PORT}/`)).ok) break;
    } catch {}
    if (i > 120) throw new Error('the dev server did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (const [name, [checkpoint, time]] of Object.entries(VIEWS)) {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    page.on('pageerror', (e) => console.log('  error:', e.message));
    await page.goto(`http://localhost:${PORT}/?checkpoint=${checkpoint}&class=warrior&test`, { timeout: 180_000 });
    await page.waitForFunction(() => window.game?.test, null, { timeout: 180_000 });
    const r = await page.evaluate(
      async ({ time, FRAMES }) => {
        const game = window.game;
        game.test.step(0.1);
        game.test.closeMenus();
        game.dayNight.time = time;
        game.test.step(0.5);
        const gl = game.renderer.getContext();
        const px = new Uint8Array(4);
        const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let i = 0; i < 30; i++) {
          game.advance(1 / 60);
          game.render();
        }
        sync();
        const timeIt = (frame) => {
          const t0 = performance.now();
          for (let i = 0; i < FRAMES; i++) {
            frame();
            if (i % 10 === 9) sync();
          }
          sync();
          return (performance.now() - t0) / FRAMES;
        };
        const whole = timeIt(() => {
          game.advance(1 / 60);
          game.render();
        });
        const render = timeIt(() => game.render());
        const info = game.renderer.info;
        info.autoReset = false;
        info.reset();
        game.render();
        info.autoReset = true;
        return { whole, render, calls: info.render.calls };
      },
      { time, FRAMES },
    );
    console.log(`${name.padEnd(13)} render ${r.render.toFixed(2)} ms   whole frame ${r.whole.toFixed(2)} ms   (${r.calls} draw calls)`);
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
