// This game against another copy of it (e.g. a checkout of main), drawing the same view on the
// same graphics card, in turns (20 frames each, back and forth), so a busy machine slows both
// alike. At 1920x1080, device pixel ratio 1; only drawing is timed (game.render(), waiting for
// the GPU to finish each frame).
//
//   node art/game-perf-ab.mjs <other checkout> [view...]   (views: village, wide, jungle, fire, night)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';

const here = path.resolve(import.meta.dirname, '..');
const [other, ...only] = process.argv.slice(2);
if (!other) throw new Error('usage: node art/game-perf-ab.mjs <other checkout> [view...]');
const VIEWS = {
  village: { checkpoint: 'start', setup: (game) => game.test.step(1) },
  wide: { checkpoint: 'start', setup: (game) => { const r = game.cameraRig; r.pitch = r.tilt = 0.75; r.distance = r.zoom = 45; game.test.step(0.6); } },
  jungle: { checkpoint: 'jungle', setup: (game) => { const r = game.cameraRig; r.pitch = r.tilt = 0.42; r.distance = r.zoom = 16; game.test.step(1); } },
  fire: { checkpoint: 'fire-island', setup: (game) => { const r = game.cameraRig; r.pitch = r.tilt = 0.55; r.distance = r.zoom = 24; game.test.step(1); } },
  night: { checkpoint: 'start', setup: (game) => { game.dayNight.time = 0.72; game.test.step(0.6); } },
};
const servers = [];
const serve = async (root, port) => {
  servers.push(spawn('npx', ['vite', '--port', String(port), '--strictPort'], { cwd: root, stdio: 'pipe' }));
  for (let i = 0; ; i++) {
    try { if ((await fetch(`http://localhost:${port}/`)).ok) return `http://localhost:${port}`; } catch {}
    if (i > 160) throw new Error(`the dev server for ${root} did not start`);
    await new Promise((r) => setTimeout(r, 250));
  }
};
try {
  const urls = { this: await serve(here, 6991), other: await serve(path.resolve(other), 6992) };
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (const [name, view] of Object.entries(VIEWS)) {
    if (only.length && !only.includes(name)) continue;
    const pages = {};
    for (const [which, url] of Object.entries(urls)) {
      const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
      await page.goto(`${url}/?checkpoint=${view.checkpoint}&class=warrior&test`);
      await page.waitForFunction(() => window.game?.test, null, { timeout: 120_000 });
      await page.evaluate((setup) => {
        const game = window.game;
        game.test.step(0.1);
        game.test.closeMenus();
        new Function(`return (${setup})`)()(game);
        const gl = game.renderer.getContext();
        const px = new Uint8Array(4);
        window.__frames = (n) => {
          const t = [];
          for (let i = 0; i < n; i++) {
            game.test.step(1 / 60);
            const t0 = performance.now();
            game.render();
            gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            t.push(performance.now() - t0);
          }
          return t;
        };
        window.__frames(30);
      }, view.setup.toString());
      pages[which] = page;
    }
    const times = { this: [], other: [] };
    for (let round = 0; round < 12; round++) {
      for (const which of round % 2 ? ['other', 'this'] : ['this', 'other']) {
        await pages[which].bringToFront();
        times[which].push(...(await pages[which].evaluate(() => window.__frames(20))));
      }
    }
    const stat = (t) => {
      t.sort((a, b) => a - b);
      return `median ${t[t.length >> 1].toFixed(1)} ms, p90 ${t[Math.floor(t.length * 0.9)].toFixed(1)}`;
    };
    console.log(`${name.padEnd(8)} this: ${stat(times.this)}   other: ${stat(times.other)}`);
    for (const p of Object.values(pages)) await p.close();
  }
  await browser.close();
} finally {
  for (const s of servers) s.kill();
}
