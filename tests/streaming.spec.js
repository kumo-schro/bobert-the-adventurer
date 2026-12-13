import { test, expect, openGame } from './helpers.js';

test('island landings show detailed ground immediately and release it between trips', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle' });
  const result = await page.evaluate(async () => {
    await game.prepare();
    const t = game.test;
    t.closeMenus();
    t.teleport(0, 0);
    t.frame();
    t.render();
    const regions = game.terrainStream.regions;
    const empty = r => !r.loaded.size && !r.tiles.some(tile => tile.horizon || tile.group);
    const cold = regions.every(empty);
    const visit = island => {
      island.travel(game);
      t.frame();
      t.render();
      const r = regions.find(r => r.island === island);
      const { x, z } = game.player.object3d.position;
      const tile = [...r.loaded].find(tile => x >= tile.x && x < tile.x + tile.size &&
        z >= tile.z && z < tile.z + tile.size);
      if (!tile) throw Error('No detailed terrain on arrival');
      // Find a real upward-facing surface under the player's feet.
      const at = game.heightAt(x, z);
      let hit;
      tile.group.traverse(o => {
        if (!o.geometry) return;
        const { position, normal } = o.geometry.attributes;
        for (let i = 0; i < position.count; i += 4) {
          if (normal.getY(i) < 1 || position.getY(i) !== at) continue;
          if (Math.floor(x) === position.getX(i) && Math.floor(z) === position.getZ(i)) hit = o;
        }
      });
      if (!hit) throw Error('No visible surface at the collision height');
      const detail = hit.geometry.attributes.aRelief;
      const color = hit.geometry.attributes.color.array;
      const signature = color.reduce((n, v) => (Math.imul(n, 31) + v) | 0, 0);
      return { r, hit, signature, compact: detail.array.BYTES_PER_ELEMENT === 2,
        partial: r.loaded.size < r.tiles.length && r.tiles.some(t => t.horizon?.visible) };
    };
    const first = visit(game.pathIsle);
    let disposed = false;
    first.hit.geometry.addEventListener('dispose', () => disposed = true);
    const amount = first.r.loaded.size;
    for (let i = 0; i < 4; i++) game.terrainStream.prepare(game);
    const growing = first.r.loaded.size > amount;
    const frost = visit(game.frost);
    const released = disposed && empty(first.r);
    const tulane = visit(game.tulane);
    const back = visit(game.pathIsle);
    return { cold, growing, released, same: first.signature === back.signature,
      landings: [first, frost, tulane, back].every(v => v.compact && v.partial) };
  });
  expect(result).toEqual({ cold: true, growing: true, released: true, same: true, landings: true });
});

test('music drops obsolete downloads and frees decoded tracks when switched off', async ({ page }) => {
  await openGame(page);
  await page.route('**/music/*.m4a', route => route.fulfill({ body: 'sample' }));
  const result = await page.evaluate(async () => {
    // Use a tiny decoder stand-in so this also runs in Chromium without AAC.
    const { music } = game;
    let decodes = 0;
    const ctx = { state: 'running', decodeAudioData: () => ({ id: ++decodes, length: 16, numberOfChannels: 2 }) };
    music.track = 'village_day';
    const previous = music.load(music.track, ctx);
    music.track = 'amberfall';
    await previous;
    const obsolete = decodes;
    const buffer = await music.load(music.track, ctx);
    const cached = music.buffers.has(music.track) && !!buffer;
    music.bus = { gain: { setTargetAtTime() {} } };
    music.toggle();
    music.update(.1, { sound: { ctx } });
    return { obsolete, cached, released: !music.buffers.size };
  });
  expect(result).toEqual({ obsolete: 0, cached: true, released: true });
});

test('waking releases the dream screen and the portal still works a second time', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle' });
  const result = await page.evaluate(() => {
    const t = game.test;
    const travel = fn => {
      t.closeMenus();
      game.dreamPortal[fn](game);
      t.frame();
      t.render();
    };
    travel('enter');
    const ink = game.graphics.dreamInk;
    const original = ink.target;
    let disposed = false;
    original.addEventListener('dispose', () => disposed = true);
    const hidden = !game.underwater.object3d.visible;
    travel('goBack');
    const awake = disposed && !ink.target && !ink.material.uniforms.tColor.value &&
      !ink.material.uniforms.tDepth.value && game.underwater.object3d.visible;
    travel('enter');
    return { hidden, awake, newScreen: !!ink.target && ink.target !== original };
  });
  expect(result).toEqual({ hidden: true, awake: true, newScreen: true });
});

test('a tile uses its neighbours for edge shading without drawing their ground', async () => {
  const { VoxelBuilder } = await import('../src/core/VoxelBuilder.js');
  const builder = new VoxelBuilder();
  for (let x = -1; x <= 1; x++) for (let z = -1; z <= 1; z++) {
    builder.add(x + .5, -.5, z + .5, '#ddbb88');
  }
  const tile = { x: 0, z: 0, size: 1 };
  const ground = builder.build({ merge: true, tile, chunk: tile.size, cullBottom: true, register: false });
  let tops = 0, walls = 0;
  ground.traverse(o => {
    if (!o.geometry) return;
    const { normal, aRelief } = o.geometry.attributes;
    for (let i = 0; i < normal.count; i += 4) {
      if (normal.getY(i) === 1) {
        tops++;
        expect(aRelief.getW(i) & 15, 'no bevel along a continuous road').toBe(0);
      } else walls++;
    }
  });
  expect(tops).toBe(1);
  expect(walls, 'keep the sides covered until adjacent detailed tiles load').toBe(4);
});
