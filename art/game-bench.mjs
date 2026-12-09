// How long game.render() takes with the real graphics card, to compare art directions.
//
//   node art/game-bench.mjs [width] [height] [frames]
//
// Opens the game like art/game-shots.mjs does (its own dev server, ?test so time only moves when
// we step it), then for a few views draws `frames` frames, each one waited on (a 1-pixel
// readPixels makes the browser finish the frame), turning the camera a little every frame.
// Prints the average milliseconds per frame (CPU + GPU) for each view.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const [width = 1920, height = 1080, frames = 300] = process.argv.slice(2).map(Number);
const PORT = 6100 + ([...root].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 11) % 700);

const VIEWS = {
  village: { checkpoint: 'start', pitch: null, distance: null },
  wide: { checkpoint: 'start', pitch: 0.75, distance: 40 },
  jungle: { checkpoint: 'jungle', pitch: 0.42, distance: 16 },
  fire: { checkpoint: 'fire-island', pitch: 0.55, distance: 24 },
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
  const browser = await chromium.launch({
    headless: true,
    channel: 'chromium',
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  for (const [name, view] of Object.entries(VIEWS)) {
    const page = await browser.newPage({ viewport: { width, height } });
    await page.goto(`http://localhost:${PORT}/?checkpoint=${view.checkpoint}&class=warrior&test`);
    await page.waitForFunction(() => window.game?.test, null, { timeout: 90_000 });
    const ms = await page.evaluate(
      async ({ view, frames }) => {
        const game = window.game;
        game.test.step(0.1);
        game.test.closeMenus();
        const rig = game.cameraRig;
        if (view.pitch !== null) rig.pitch = rig.tilt = view.pitch;
        if (view.distance !== null) rig.distance = rig.zoom = view.distance;
        game.test.step(0.5);
        const gl = game.renderer.getContext();
        const px = new Uint8Array(4);
        const frame = () => {
          rig.yaw += 0.002;
          rig.update(0, game);
          game.render();
          gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        };
        for (let i = 0; i < 30; i++) frame(); // warm up (shaders compile)
        const t0 = performance.now();
        for (let i = 0; i < frames; i++) frame();
        return (performance.now() - t0) / frames;
      },
      { view, frames },
    );
    console.log(`${name.padEnd(8)} ${ms.toFixed(2)} ms/frame at ${width}x${height}`);
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
