// Frame cost and build time of the real game with the real GPU.
//   node art/micro-voxels/perf.mjs [checkpoint...]
// For each view: how long the page took until the game was ready (world building), then the
// average time of game.render() over FRAMES frames at 1920x1080 (GPU finished at the end).
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '../..');
const PORT = 6900 + ([...root].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 90);
const FRAMES = 300;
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
  forest: {
    checkpoint: 'start',
    setup: (game) => {
      game.teleport(60, 40);
      game.test.step(1);
    },
  },
  jungle: { checkpoint: 'jungle', setup: (game) => game.test.step(1) },
  fire: { checkpoint: 'fire-island', setup: (game) => game.test.step(1) },
};
const only = process.argv.slice(2);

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
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  for (const [name, view] of Object.entries(VIEWS)) {
    if (only.length && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
    page.on('pageerror', (e) => console.log('  error:', e.message));
    // warm the dev server's module cache once so build time isn't the bundler
    await page.goto(`http://localhost:${PORT}/?checkpoint=${view.checkpoint}&class=warrior&test`);
    await page.waitForFunction(() => window.game?.test, null, { timeout: 120_000 });
    const t0 = Date.now();
    await page.reload();
    await page.waitForFunction(() => window.game?.test, null, { timeout: 120_000 });
    const load = (Date.now() - t0) / 1000;
    const result = await page.evaluate(
      async ({ setup, FRAMES }) => {
        const game = window.game;
        game.test.step(0.1);
        game.test.closeMenus();
        new Function(`return (${setup})`)()(game);
        const gl = game.renderer.getContext();
        const px = new Uint8Array(4);
        const sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
        for (let i = 0; i < 30; i++) game.test.render?.() ?? game.render(); // warm up (shaders, detail)
        sync();
        await new Promise(requestAnimationFrame);
        const rig = game.cameraRig;
        const measure = () => {
          const t = performance.now();
          for (let i = 0; i < FRAMES; i++) {
            rig.yaw += 0.004; // turn slowly, like a player would
            game.advance(1 / 60);
            game.render();
            if (i % 10 === 9) sync();
          }
          sync();
          return (performance.now() - t) / FRAMES;
        };
        const tAdvance = performance.now();
        for (let i = 0; i < 60; i++) game.advance(1 / 60);
        const advanceMs = (performance.now() - tAdvance) / 60;
        const ms = measure();
        const info = game.renderer.info;
        const out = { ms, advanceMs, calls: info.render.calls, tris: info.render.triangles, heap: performance.memory ? performance.memory.usedJSHeapSize / 1e6 : 0, build: window.__buildMs, detail: game.microDetail?.stats };
        if (game.post) {
          // the same without the post effects, and without the near detail
          game.post.enabled = false;
          out.noPost = measure();
          game.microDetail.enabled = false;
          game.scene.traverse((o) => o.userData.microDetail && (o.visible = false));
          out.noDetail = measure();
        }
        return out;
      },
      { setup: view.setup.toString(), FRAMES },
    );
    const d = result.detail;
    console.log(
      `${name.padEnd(8)} build ${result.build ?? '?'}ms  frame ${result.ms.toFixed(2)}ms (advance ${result.advanceMs.toFixed(2)})  calls ${result.calls}  tris ${(result.tris / 1e6).toFixed(2)}M  heap ${result.heap.toFixed(0)}MB` +
        (d ? `  | detail boxes ${d.boxes} first build ${d.jumpMs?.toFixed(0)}ms | no post ${result.noPost.toFixed(2)}ms, no post+detail ${result.noDetail.toFixed(2)}ms` : ''),
    );
    await page.close();
  }
  await browser.close();
} finally {
  server.kill();
}
