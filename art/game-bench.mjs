// How long one frame of game.render() takes on the real graphics card, at 1920x1080 (device pixel
// ratio 1), from a few views: node art/game-bench.mjs [frames]
// Times `frames` renders in a row (finishing the GPU work with a 1-pixel read at the end), after a
// warm-up, and prints the average milliseconds per frame.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const frames = Number(process.argv[2] ?? 300);
const PORT = 6100 + ([...root].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 700) + 1;
const VIEWS = {
  village: { checkpoint: 'start', setup: (game) => game.test.step(1) },
  wide: {
    checkpoint: 'start',
    setup: (game) => {
      const rig = game.cameraRig;
      rig.pitch = rig.tilt = 0.75;
      rig.distance = rig.zoom = 45;
      game.test.step(0.6);
    },
  },
  jungle: { checkpoint: 'jungle', setup: (game) => game.test.step(1) },
};
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch {}
    if (i > 120) throw new Error('the dev server did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (const [name, view] of Object.entries(VIEWS)) {
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:${PORT}/?checkpoint=${view.checkpoint}&class=warrior&test`, { timeout: 240_000 });
    await page.waitForFunction(() => window.game?.test, null, { timeout: 240_000 });
    const ms = await page.evaluate(async ([setup, frames]) => {
      const game = window.game;
      game.test.step(0.1);
      game.test.closeMenus();
      new Function(`return (${setup})`)()(game);
      const gl = game.renderer.getContext();
      const px = new Uint8Array(4);
      const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      for (let i = 0; i < 30; i++) game.render();
      sync();
      const t0 = performance.now();
      for (let i = 0; i < frames; i++) game.render();
      sync();
      return (performance.now() - t0) / frames;
    }, [view.setup.toString(), frames]);
    console.log(`${name.padEnd(8)} ${ms.toFixed(2)} ms/frame`);
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
