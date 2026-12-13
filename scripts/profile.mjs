// A reproducible, local tour of the real WebGL game. No changes to the player's saves.
// npm run profile -- --frames=180 --places=village,jungle,amberfall --out=/tmp/game.json
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';

const { values: options } = parseArgs({ options: {
  places: { type: 'string', default: 'village,jungle,amberfall,dream' },
  frames: { type: 'string', default: '120' },
  out: { type: 'string' }, root: { type: 'string', default: process.cwd() },
  software: { type: 'boolean' }, details: { type: 'boolean' }, cpu: { type: 'boolean' }, shots: { type: 'string' },
  throttle: { type: 'string', default: '1' }, memory: { type: 'boolean' },
  scale: { type: 'string', default: '1.5' }, query: { type: 'string', default: '' },
} });
const throttle = Number(options.throttle);
if (!Number.isFinite(throttle) || throttle < 1) throw new Error('--throttle must be >= 1');
const frames = Number(options.frames);
if (!Number.isInteger(frames) || frames < 2) throw new Error('--frames must be an integer >= 2');
const server = await createServer({
  root: options.root, configFile: false, logLevel: 'error',
  server: { host: '127.0.0.1', port: 5179, hmr: false, watch: null },
});
let browser;
try {
  if (options.shots) await mkdir(options.shots, { recursive: true });
  await server.listen();
  const angle = options.software ? 'swiftshader' : process.platform === 'darwin' ? 'metal' : 'default';
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=' + angle, '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: +options.scale });
  const errors = [];
  page.on('pageerror', e => { console.error(e); errors.push(e.message); });
  page.on('console', m => { if (m.type() === 'error') { console.error(m.text()); errors.push(m.text()); } });
  const session = await page.context().newCDPSession(page);
  if (throttle > 1) await session.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  // Collect outside the timed samples. Backing storage includes typed arrays,
  // not all browser or GPU memory.
  async function memory() {
    await session.send('HeapProfiler.collectGarbage');
    const { usedSize, backingStorageSize } = await session.send('Runtime.getHeapUsage');
    return { heapMB: Math.round(usedSize / 1e6), backingMB: Math.round(backingStorageSize / 1e6) };
  }
  if (options.cpu) {
    await session.send('Profiler.enable');
    await session.send('Profiler.start');
  }
  await page.addInitScript(() => {
    let s = 767;
    Math.random = () => ((s = Math.imul(1664525, s) + 1013904223 >>> 0) / 4294967296);
  });
  // Drive the simulation by a fixed amount per frame, with a real requestAnimationFrame
  // per draw. This keeps the route identical even on a struggling machine.
  await page.goto(server.resolvedUrls.local[0] + '?test&profile&checkpoint=isle&' + options.query, { timeout: 120000 });
  await page.waitForFunction(() => window.game?.test, null, { timeout: 90000 });
  const system = await page.evaluate(async () => {
    const readyMs = Math.round(performance.now());
    const { renderer, player, test } = game;
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    player.godMode = true;
    test.closeMenus();
    test.teleport(0, 0);
    await Promise.all([game.reliefReady, game.prepare?.()]);
    game.advance(1 / 60);
    renderer.info.autoReset = false; // include shadows and every post-processing pass
    game.render();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    return {
      renderer: dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown',
      resolution: [gl.drawingBufferWidth, gl.drawingBufferHeight],
      foliage: !!game.foliage, readyMs, firstDrawMs: Math.round(performance.now()),
      entities: game.entities.length, colliders: game.colliders.length,
    };
  });
  system.throttle = throttle;
  if (!options.software && !system.foliage) console.warn('Foliage inactive. Verify the renderer above before comparing runs.');
  if (options.cpu) {
    const { profile } = await session.send('Profiler.stop');
    await writeFile((options.out ?? 'load') + '.cpuprofile', JSON.stringify(profile));
  }
  if (options.memory) Object.assign(system, await memory());
  console.log(system);
  const scenes = [];
  for (const place of options.places.split(',')) {
    if (options.cpu) await session.send('Profiler.start');
    const stats = await page.evaluate(async ({ place, frames, details }) => {
      const { test, renderer, cameraRig } = game;
      // Rebuild a guardian in its real clearing even though the checkpoint is
      // beyond the quest. The same battle can be profiled on older builds too.
      const Guardian = place === 'fight' ? (await import('/src/entities/JungleMonsters.js')).Vine
        : place === 'roost' ? (await import('/src/entities/FrostMonsters.js')).TheHush : null;
      let boss;
      const battle = ({ x, z }) => {
        test.teleport(x, z - 7);
        boss = test.spawn(Guardian, { at: { x, z } });
        test.face(x, z);
      };
      const route = {
        fight: () => battle(game.jungle.vineSpot),
        roost: () => battle(game.frost.roost),
        village: () => test.teleport(0, 0),
        jungle: () => game.jungle.travel(game),
        frost: () => game.frost.travel(game),
        spring: () => game.spring.travel(game),
        summer: () => game.summer.travel(game),
        amberfall: () => test.teleport(game.pathIsle.hall.x, game.pathIsle.hall.z - 6),
        road: () => game.pathIsle.travel(game),
        dream: () => game.dreamPortal.enter(game),
        tulane: () => game.tulane.travel(game),
        fire: () => game.fireIsland.travel(game),
        deep: () => game.deep.travel(game),
        mine: () => game.dungeons[0].enter(game),
      };
      if (!Object.hasOwn(route, place)) throw new Error('Unknown place ' + place);
      const start = performance.now();
      route[place]();
      test.closeMenus();
      cameraRig.yaw = place === 'road' || boss ? Math.PI : 0.9;
      game.advance(1 / 60);
      game.render();
      const gl = renderer.getContext();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      const arrivalMs = Math.round(performance.now() - start);
      const raf = () => new Promise(resolve => requestAnimationFrame(() => resolve(performance.now())));
      // Give near geometry time to stream before measuring the orbit. Separate arrival cost above.
      let last = performance.now();
      let settleWorstMs = 0;
      for (let i = 0; i < 24; i++) {
        const now = await raf();
        settleWorstMs = Math.max(settleWorstMs, now - last);
        last = now;
        game.advance(1 / 60);
        game.render();
      }
      const intervals = [], simulation = [], submission = [], calls = [], triangles = [], hitches = [];
      const programs = renderer.info.programs;
      let lastShaders = programs.length;
      if (place === 'road') {
        test.hold('forward');
        test.hold('dodge');
      }
      let previous = await raf();
      for (let i = 0; i < frames; i++) {
        if (boss) {
          if (i % 48 === 0) test.hold('bow');
          if (i % 48 === 2) test.release('bow');
        } else if (place !== 'road') cameraRig.yaw += Math.PI * 2 / frames;
        renderer.info.reset();
        game.advance(1 / 60);
        const update = performance.now();
        game.render();
        const draw = performance.now();
        simulation.push(update - previous);
        submission.push(draw - update);
        calls.push(renderer.info.render.calls);
        triangles.push(renderer.info.render.triangles);
        const next = await raf();
        if (next - previous > 50) hitches.push({
          frame: i + 1, ms: +(next - previous).toFixed(1),
          update: +(update - previous).toFixed(1), submit: +(draw - update).toFixed(1),
          newPrograms: programs.length - lastShaders,
        });
        lastShaders = programs.length;
        intervals.push(next - previous);
        previous = next;
      }
      if (place === 'road') {
        test.release('forward');
        test.release('dodge');
      }
      if (boss) test.release('bow');
      if (gl.isContextLost()) throw new Error('Lost WebGL context during ' + place);
      const mean = a => a.reduce((sum, v) => sum + v, 0) / a.length;
      const p95 = a => +a.sort((a, b) => a - b)[Math.ceil(a.length * 0.95) - 1].toFixed(2);
      // Count the actual geometry submitted by each entity, including shadow passes.
      // Instrument a separate frame so the bookkeeping never enters the timing samples.
      const draws = {};
      if (details) {
        const names = new Map(game.entities.map(e => [e.object3d, e.constructor.name]));
        const original = renderer.renderBufferDirect;
        renderer.renderBufferDirect = function (...args) {
          const [camera, , geo, , object, group] = args;
          let root = object;
          while (root.parent && root.parent !== game.scene) root = root.parent;
          const name = names.get(root) ?? root.name ?? 'other';
          const row = draws[name] ??= { draws: 0, shadows: 0, triangles: 0 };
          const count = group?.count ?? geo.index?.count ?? geo.attributes.position?.count ?? 0;
          const instances = object.isInstancedMesh ? object.count : geo.isInstancedBufferGeometry ? geo.instanceCount : 1;
          row.draws++;
          if (camera.isOrthographicCamera) row.shadows++;
          row.triangles += Math.round(count / 3 * instances);
          return original.apply(this, args);
        };
        try { game.render(); } finally { renderer.renderBufferDirect = original; }
      }
      const healthLost = boss && boss.maxHealth - boss.health;
      if (boss?.health > 0) game.remove(boss);
      return {
        ...(boss && { healthLost }),
        place, arrivalMs, settleWorstMs: Math.round(settleWorstMs), fps: +(1000 / mean(intervals)).toFixed(1),
        frameP95Ms: p95(intervals), worstMs: +Math.max(...intervals).toFixed(1),
        over50ms: hitches.length, ...(hitches.length && { hitches }), updateP95Ms: p95(simulation),
        submitP95Ms: p95(submission), calls: Math.round(mean(calls)),
        triangles: Math.round(mean(triangles)), geometries: renderer.info.memory.geometries,
        ...(details && { draws, textures: renderer.info.memory.textures, shaders: renderer.info.programs.length }),
      };
    }, { place, frames, details: options.details });
    if (options.cpu) {
      const { profile } = await session.send('Profiler.stop');
      await writeFile((options.out ?? 'tour') + '.' + place + '.cpuprofile', JSON.stringify(profile));
    }
    if (options.memory) Object.assign(stats, await memory());
    scenes.push(stats);
    console.log(stats);
    if (options.shots) await page.screenshot({ path: options.shots + '/' + place + '.png', scale: 'css' });
  }
  if (errors.length) throw new Error(errors.join('\n'));
  if (options.out) await writeFile(options.out, JSON.stringify({ system, frames, scenes }, null, 2) + '\n');
} finally {
  await browser?.close();
  await server.close();
}
