// Render the actual game at repeatable times, or step across a beach in either direction.
// node scripts/scenery.mjs --places=dawn,dusk,moon --out=/tmp/bobert
// node scripts/scenery.mjs --places=shore --stride=4
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { join, resolve } from 'node:path';
import { shoreReplay } from './shore-replay.mjs';

const { values } = parseArgs({ options: {
  places: { type: 'string', default: 'dawn,noon,dusk,moon,frost' },
  out: { type: 'string', default: 'test-results/scenery' },
  stride: { type: 'string', default: '8' }, software: { type: 'boolean' },
} });
const places = values.places.split(',');
const stride = Number(values.stride);
if (!Number.isInteger(stride) || stride < 1) throw Error('Use a positive frame stride.');
const out = resolve(values.out);
await mkdir(out, { recursive: true });
const server = await createServer({
  configFile: false, logLevel: 'error', server: { host: '127.0.0.1', port: 6260, hmr: false, watch: null },
});
let browser;
try {
  await server.listen();
  const angle = values.software ? 'swiftshader' : process.platform === 'darwin' ? 'metal' : 'default';
  browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=' + angle, '--enable-unsafe-swiftshader'] });
  const page = await browser.newPage({ viewport: { width: 1000, height: 580 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(() => {
    let seed = 767;
    Math.random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  });
  // One load for all outdoor views. Practice setups get their own fresh
  // world so rewards, boat position and quests can't leak into the tour.
  let current;
  for (const place of places) {
    const mode = place === 'sail' ? 'practice=sail' : place === 'garden' ? 'practice=cascade-garden' : 'checkpoint=isle';
    if (mode !== current) {
      await page.goto(server.resolvedUrls.local[0] + '?test&profile&weather=clear&' + mode);
      await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
      await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)) { visibility: hidden !important }' });
      await page.evaluate(async () => {
        game.player.godMode = true;
        game.test.closeMenus();
        await Promise.all([game.reliefReady, game.prepare()]);
      });
      current = mode;
    }
    await page.evaluate(place => {
      const { test: t, dock, cameraRig: rig, dayNight, weather } = game;
      if (place === 'sail') {
        if (!game.player.boat) throw Error('Sail practice did not start aboard');
        t.step(.5);
        t.press('swing');
        t.step(.23);
        if (!game.boat.surf.wave.visible) throw Error('Missing bow wave');
        return;
      }
      if (place === 'garden') {
        const garden = game.cascadeGarden;
        t.step(.3);
        // Finish the practice puzzle through the real Use prompt.
        for (const [i, turns] of game.player.cascadeGarden.turns.entries()) {
          const { x, z } = garden.controls[i].questPosition;
          t.walkTo(x, z, { within: .4, seconds: 3 });
          for (let j = 0; j < turns; j++) { t.press('interact'); t.step(.32); }
        }
        if (!game.player.cascadeGarden.bloomed) throw Error('Garden still dry');
        const fork = garden.controls[0].questPosition;
        t.teleport(fork.x, fork.z + 2, { facing: Math.PI });
        rig.pitch = .29;
        t.step(2);
        return;
      }
      const times = { dawn: .024, noon: .27, dusk: .527, moon: .587, frost: .77, shore: .17, storm: .42, village: .05 };
      if (!Object.hasOwn(times, place)) throw Error('Unknown place. Try sail, garden, ' + Object.keys(times).join(', '));
      t.releaseAll();
      t.closeMenus();
      weather.set(place === 'storm' ? 'lightning' : 'clear');
      dayNight.time = times[place];
      const west = place === 'dusk';
      const z = dock.z + (west ? 47 : 21);
      let edge = game.terrain.radius;
      while (game.isWalkable(west ? -edge : edge, z)) edge++;
      while (!game.isWalkable(west ? -edge : edge, z)) edge--;
      const x = (west ? -1 : 1) * (edge - 3);
      if (place === 'frost') game.frost.travel(game);
      else if (place === 'village') t.teleport(0, 0);
      else t.teleport(x, z, { facing: west ? -Math.PI / 2 : Math.PI / 2 });
      t.closeMenus();
      rig.yaw = place === 'village' ? .9 : west ? Math.PI / 2 : -Math.PI / 2;
      rig.pitch = place === 'shore' || place === 'village' ? .35 : .13;
      rig.recenter = false;
      t.step(1);
      if (place === 'shore') t.hold('forward');
    }, place);
    const log = [], captures = [];
    const frames = place === 'shore' ? 312 : 0;
    let first = 0;
    for (let frame = 0; ; frame = Math.min(frame + stride, frames)) {
      const rows = await page.evaluate(({ frame, first }) => {
        const { test: t, player, camera, water, underwater } = game;
        const rows = [];
        for (let i = first; i <= frame; i++) {
          if (i === 137) {
            t.release('forward');
            t.hold('back');
          }
          if (i) t.frame();
          rows.push({ frame: i, feet: player.object3d.position.toArray(), camera: camera.position.toArray(),
            view: underwater.mode, swimming: player.swimming, fade: water.swimmer.value.z });
        }
        game.render();
        return rows;
      }, { frame, first });
      first = frame + 1;
      captures.push(frame);
      log.push(...rows);
      const path = join(out, place + (frames ? '-' + String(frame).padStart(3, '0') : '') + '.png');
      await page.locator('canvas').first().screenshot({ path });
      if (errors.length) throw Error(errors.join('\n'));
      if (frame === frames) break;
    }
    if (frames) {
      await writeFile(join(out, place + '.json'), JSON.stringify(log, null, 2) + '\n');
      await writeFile(join(out, 'shore.html'), shoreReplay(log, captures));
      if (!log.some(row => row.swimming && row.fade === 1) || log.at(-1).swimming)
        throw Error('The route did not reach deep water and return to land. Check shore.json.');
    }
    console.log(place, out);
  }
} finally {
  await browser?.close();
  await server.close();
}
