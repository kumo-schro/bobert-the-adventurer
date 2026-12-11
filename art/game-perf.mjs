// How long the real game takes to draw a frame, with the real graphics card, at 1920x1080
// (device pixel ratio 1): for each view, it draws a few hundred frames of game.render() (each
// waits for the GPU to finish) while the wind blows, and prints the average and slowest.
//
//   node art/game-perf.mjs [view...]      (views: village, wide, jungle, fire, night)
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const PORT = 6900 + ([...root].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 90);
const FRAMES = 300;
const VIEWS = {
  village: { checkpoint: 'start', setup: (game) => game.test.step(1) },
  wide: { checkpoint: 'start', setup: (game) => { const r = game.cameraRig; r.pitch = r.tilt = 0.75; r.distance = r.zoom = 45; game.test.step(0.6); } },
  jungle: { checkpoint: 'jungle', setup: (game) => { const r = game.cameraRig; r.pitch = r.tilt = 0.42; r.distance = r.zoom = 16; game.test.step(1); } },
  fire: { checkpoint: 'fire-island', setup: (game) => { const r = game.cameraRig; r.pitch = r.tilt = 0.55; r.distance = r.zoom = 24; game.test.step(1); } },
  night: { checkpoint: 'start', setup: (game) => { game.dayNight.time = 0.72; game.test.step(0.6); } },
};
const only = process.argv.slice(2);
const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
try {
  for (let i = 0; ; i++) {
    try { if ((await fetch(`http://localhost:${PORT}/`)).ok) break; } catch {}
    if (i > 120) throw new Error('the dev server did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
  const browser = await chromium.launch({ headless: true, channel: 'chromium', args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] });
  for (const [name, view] of Object.entries(VIEWS)) {
    if (only.length && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
    await page.goto(`http://localhost:${PORT}/?checkpoint=${view.checkpoint}&class=warrior&test${process.env.PERF_QUERY ?? ''}`);
    await page.waitForFunction(() => window.game?.test, null, { timeout: 90_000 });
    const result = await page.evaluate(async ({ setup, FRAMES, BREAKDOWN }) => {
      const game = window.game;
      game.test.step(0.1);
      game.test.closeMenus();
      new Function(`return (${setup})`)()(game);
      const gl = game.renderer.getContext();
      const px = new Uint8Array(4);
      game.renderer.info.autoReset = false;
      const draw = () => {
        game.renderer.info.reset(); game.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
      for (let i = 0; i < 40; i++) { game.test.step(1 / 60); draw(); }
      const times = [];
      for (let i = 0; i < FRAMES; i++) {
        game.test.step(1 / 60); // (the game's own update isn't timed: only drawing)
        const t0 = performance.now();
        draw();
        times.push(performance.now() - t0);
      }
      times.sort((a, b) => a - b);
      const parts = {};
      if (BREAKDOWN) {
        // Each variant against the full frame, one frame each in turn (so a busy machine slows both alike).
        const time = (label, off, on) => {
          let full = 0, without = 0;
          for (let i = 0; i < 60; i++) {
            game.test.step(1 / 60);
            let t0 = performance.now(); draw(); full += performance.now() - t0;
            off();
            t0 = performance.now(); draw(); without += performance.now() - t0;
            on();
          }
          parts[label] = `-${((full - without) / 60).toFixed(1)}`;
        };
        const fol = game.foliage?.object3d ?? new (game.scene.constructor)();
        time('no foliage', () => (fol.visible = false), () => (fol.visible = true));
        const byMat = new Map();
        fol.traverse((m) => {
          if (!m.isMesh) return;
          const key = m.isInstancedMesh ? `${m.material.customProgramCacheKey()}|${m.geometry.index?.count / 3}` : 'grass';
          if (!byMat.has(key)) byMat.set(key, { meshes: [], n: 0 });
          const e = byMat.get(key);
          e.meshes.push(m);
          e.n += m.isInstancedMesh ? m.count : m.geometry.instanceCount;
        });
        for (const [key, e] of byMat) time(`${key} x${e.n}`, () => e.meshes.forEach((m) => (m.visible = false)), () => e.meshes.forEach((m) => (m.visible = true)));
        const water = game.water.object3d;
        time('no water', () => (water.visible = false), () => (water.visible = true));
        time('no shadows', () => (game.renderer.shadowMap.autoUpdate = false), () => (game.renderer.shadowMap.autoUpdate = true));
        const g = game.graphics;
        if (g?.composer) time('no post', () => (g.skipPost = true), () => (g.skipPost = false));
        if (game.relief) {
          const far = game.relief.uPomFar;
          const keep = far.value;
          time('no parallax', () => (far.value = 0.001), () => (far.value = keep));
        }
        const env = game.scene.environment;
        time('no sky light', () => (game.scene.environment = null), () => (game.scene.environment = env));
      }
      const info = game.renderer.info.render;
      return { avg: times.reduce((a, b) => a + b, 0) / times.length, p50: times[times.length >> 1], p95: times[Math.floor(times.length * 0.95)], calls: info.calls, tris: info.triangles, parts };
    }, { setup: view.setup.toString(), FRAMES, BREAKDOWN: !!process.env.BREAKDOWN });
    console.log(`${name.padEnd(8)} avg ${result.avg.toFixed(2)} ms  p50 ${result.p50.toFixed(2)}  p95 ${result.p95.toFixed(2)}  (${result.calls} draw calls, ${(result.tris / 1e6).toFixed(2)}M triangles) ${JSON.stringify(result.parts)}`);
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
