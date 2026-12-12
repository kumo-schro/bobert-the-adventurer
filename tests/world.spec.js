// The world holds together: on every island, everything stands on the ground (not sunk into a
// hill or floating over one), nothing flies off to nowhere, and you can walk off from where you
// arrive. (Home, at the start of a new adventure: start.spec.js.)
import { test, expect, openGame } from './helpers.js';

test('a snake faces its prey and flyers clear hills and the tower stairs', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { NightBat } = await import('/src/entities/NightBat.js');
    const { Snake } = await import('/src/entities/JungleMonsters.js');
    const t = game.test;
    game.player.godMode = true;
    // A side-on chase across flat ground. The face should lead the tail
    // even on a frame when the snake has both started and finished on land.
    t.teleport(-20, 30);
    const snake = t.spawn(Snake, { at: { x: -14, z: 30 } });
    const start = snake.object3d.position.x;
    t.step(.4);
    const slithered = snake.object3d.position.x < start && Math.sin(snake.body.rotation.y) < -.5;
    game.remove(snake);
    // The highest hill near the village, and low ground on its far side.
    let hill = null;
    for (let x = -60; x <= 60; x += 4) {
      for (let z = -60; z <= 60; z += 4) {
        if (game.isWalkable(x, z, 3) && !game.isReserved(x, z) && (!hill || game.heightAt(x, z) > hill.y)) hill = { x, z, y: game.heightAt(x, z) };
      }
    }
    let low = null;
    for (let a = 0; a < 64; a++) {
      const x = hill.x + Math.sin((a / 64) * Math.PI * 2) * 16;
      const z = hill.z + Math.cos((a / 64) * Math.PI * 2) * 16;
      if (game.isWalkable(x, z, 3) && (!low || game.heightAt(x, z) < low.y)) low = { x, z, y: game.heightAt(x, z) };
    }
    // Stand on the far side of the hill from a bat skimming the low ground, that's seen you.
    const away = { x: hill.x + (hill.x - low.x) * 0.4, z: hill.z + (hill.z - low.z) * 0.4 };
    t.teleport(away.x, away.z);
    const g = game.add(new NightBat({ x: low.x, y: low.y + 1, z: low.z }));
    g.aggro = true;
    let deepest = Infinity;
    let nearestTop = Infinity; // (how close it came to the top of the hill: it has to go over it)
    t.watchers.add(() => {
      const p = g.object3d.position;
      if (game.isWalkable(p.x, p.z)) deepest = Math.min(deepest, p.y - game.heightAt(p.x, p.z));
      nearestTop = Math.min(nearestTop, Math.hypot(p.x - hill.x, p.z - hill.z));
    });
    t.step(10);
    return { slithered, climb: hill.y - low.y, deepest, nearestTop };
  });
  expect(r.slithered, 'the snake turned toward Bobert as it approached').toBe(true);
  expect(r.climb).toBeGreaterThan(1.5);
  expect(r.nearestTop, `the bat came over the hill: ${JSON.stringify(r)}`).toBeLessThan(4);
  expect(r.deepest, JSON.stringify(r)).toBeGreaterThan(-0.05);

  const flight = await page.evaluate(() => {
    // Lure the lower statues up the spiral. A single frame mustn't carry
    // a gargoyle through the wall to the roof, or leave it under a stair.
    const t = game.test, tower = game.towerIsland, c = tower.center;
    const birds = game.monsters.filter(m => m.avoid === tower);
    const last = birds.map(m => m.object3d.position.clone());
    let jump = 0, buried = false, pursued = false;
    const follow = () => birds.forEach((m, i) => {
      const v = m.object3d.position;
      jump = Math.max(jump, v.y - last[i].y);
      buried ||= v.y < game.heightAt(v.x, v.z) - .05;
      pursued ||= m.awake && m.home.distanceTo(v) > 1;
      last[i].copy(v);
    });
    t.watchers.add(follow);
    // On the beach beside the first ledge, the lowest statue has to go
    // around the outside of the stair to reach Bobert.
    t.teleport(c.x + .72, c.z - 7.97);
    const lowest = birds.reduce((a, b) => a.home.y < b.home.y ? a : b);
    const descended = t.step(8, () => lowest.object3d.position.y < game.player.object3d.position.y + 3);
    for (const spot of tower.gargoyleSpots.filter(s => s.y < tower.crystalSpot.y)) {
      const angle = Math.atan2(spot.z - c.z, spot.x - c.x) + 1.34;
      const radius = Math.hypot(spot.x - c.x, spot.z - c.z) + .65;
      t.teleport(c.x + radius * Math.cos(angle), c.z + radius * Math.sin(angle));
      t.step(6);
    }
    t.watchers.delete(follow);
    return { jump, buried, pursued, descended };
  });
  expect(flight.pursued).toBe(true);
  expect(flight.descended, 'a stair corner should not pin the gargoyle').toBe(true);
  expect(flight.buried).toBe(false);
  expect(flight.jump, 'the flight should be continuous').toBeLessThan(1.1);
});

// Each place: how to get there (run in the page), how far to walk off from where you arrive, and
// its name in the game (when that isn't the same).
const PLACES = {
  'the village': { go: () => game.test.teleport(0, 4) },
  'the tower top': {
    go: () => {
      const s = game.quests.crystal.island.crystalSpot;
      game.test.teleport(s.x + 2.5, s.z, { y: s.y - 0.5 });
    },
    walk: 2.5, // (it's a small roof)
    area: 'the tower island',
  },
  'the jungle': { go: () => game.jungle.travel(game), area: 'the jungle island' },
  'the fire island': { go: () => game.fireIsland.travel(game) },
  'Tulane Kingdom': { go: () => game.tulane.travel(game) },
  Frostreach: { go: () => game.frost.travel(game) },
  Amberfall: { go: () => game.pathIsle.travel(game) },
  'the Deep': { go: () => game.deep.travel(game) },
  'the dream': { go: () => game.dreamPortal.enter(game), area: 'the dream dimension' },
  'the Old Amber Mine': { go: () => game.dungeons[0].enter(game), walk: 6, area: 'the Old Amber Mine' },
  'the Echo Caves': { go: () => game.dungeons[1].enter(game), walk: 6, area: 'the Echo Caves' },
  'the Sunstone Vault': { go: () => game.dungeons[2].enter(game), walk: 6, area: 'the Sunstone Vault' },
};

// Visited in groups (one game each), to keep the tests quick.
const TOURS = {
  'home: the village and the tower top': ['the village', 'the tower top'],
  'across the sea: the jungle, the fire island and Tulane': ['the jungle', 'the fire island', 'Tulane Kingdom'],
  'far away: Amberfall, Frostreach, the Deep and the dream': ['Amberfall', 'Frostreach', 'the Deep', 'the dream'],
  "down in Amberfall's dungeons": ['the Old Amber Mine', 'the Echo Caves', 'the Sunstone Vault'],
};

for (const [tour, places] of Object.entries(TOURS)) {
  test(`${tour}: everything on the ground, and you can walk off from where you arrive`, async ({ page }) => {
    await openGame(page, { checkpoint: 'isle' }); // (late in the story, so every place is open)
    for (const name of places) {
      const { go, walk = 10, area = name } = PLACES[name];
      const r = await page.evaluate(([go, walk]) => {
        const t = game.test;
        game.player.godMode = true;
        new Function(`return (${go})`)()();
        t.step(0.5);
        t.closeMenus(); // (someone may come over to say hello, or a save crystal asks for a name)
        const p = game.player.object3d.position;
        const arrived = { x: p.x, z: p.z };
        const area = game.suggestions.areaName(p.x, p.y, p.z);
        const feet = t.watchGround();
        // A snapshot at the very end can miss a walker floating between two steps.
        const snakes = game.monsters.filter(m => m.species === 'snake');
        let loose = 0;
        const watch = () => {
          for (const m of snakes) {
            const { x, y, z } = m.object3d.position;
            if (m.onGround) loose = Math.max(loose, Math.abs(y - game.heightAt(x, z)));
          }
        };
        if (game.jungle.isInside(p.x, p.z)) t.watchers.add(watch);
        t.step(8); // monsters nearby wake up and move about
        t.closeMenus();
        // Walk ahead, then back.
        const f = game.player.model.root.rotation.y;
        const ahead = t.walkTo(arrived.x + Math.sin(f) * walk, arrived.z + Math.cos(f) * walk, { seconds: 10 });
        const back = t.walkTo(arrived.x, arrived.z, { seconds: 10 });
        feet.stop();
        t.watchers.delete(watch);
        t.step(0.5);
        t.render();
        return { area, loose, off: t.offGround(), broken: t.brokenPositions(), ahead, back, feet: feet.report() };
      }, [go.toString(), walk]);
      expect(r.area, `got to ${name}`).toBe(area);
      expect(r.loose, 'a grounded snake should follow the slope').toBeLessThan(.15);
      expect(r.off, name).toEqual([]);
      expect(r.broken, name).toEqual([]);
      expect(r.ahead.arrived, `${name}, walking off: ${JSON.stringify(r.ahead)}`).toBe(true);
      expect(r.back.arrived, `${name}, walking back: ${JSON.stringify(r.back)}`).toBe(true);
      expect(r.feet.below, `${name}: sank into the ground at ${JSON.stringify(r.feet.at)}`).toBeLessThan(0.15);
      expect(r.feet.above, `${name}: floated while standing`).toBeLessThan(0.15);
      if (name === 'the Deep') {
        const view = await page.evaluate(() => {
          const { deep, test: t, cameraRig, camera } = game;
          const through = () => [...cameraRig.faded.keys()].some(mesh => mesh.material.opacity < 1);
          // Look back through the ship from alongside the hull.
          t.teleport(deep.wreckSpot.x, deep.wreckSpot.z - 5, { facing: Math.PI });
          t.step(0.4);
          const ship = through();
          // Zoom out through the south cliff until the camera is outside the trench.
          t.teleport(deep.center.x, deep.center.z - deep.edgeRadius(0, -1) + 3, { facing: 0 });
          t.press('zoomOut', 120);
          t.render();
          return { ship, cliff: through(), outside: !deep.contains(camera.position.x, camera.position.z), mode: game.underwater.mode };
        });
        expect(view).toEqual({ ship: true, cliff: true, outside: true, mode: 'deep' });
      }
    }
  });
}

test('Amberfall checkpoint, shrine sight lines, and opening treasure on a hill', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle' });
  const r = await page.evaluate(async () => {
    const t = game.test;
    const { afterSeconds } = await import('/src/entities/Monster.js');
    const actions = [];
    for (const name of ['first', 'second']) afterSeconds(game, 1 / 60, () => actions.push(name));
    t.frame();
    const winstonFree = !game.questLog.entries.get('winston')?.target;
    // Stand by the rune and look back through the fire spire.
    const s = game.pathIsle.shrines.find((s) => s.id === 'fire');
    t.teleport(s.stone.x + s.toHall.x, s.stone.z + s.toHall.z);
    game.cameraRig.yaw = Math.atan2(-s.toHall.x, -s.toHall.z);
    t.step(0.3);
    const through = [...game.cameraRig.faded].some(([mesh]) => mesh.material.opacity < 1);
    const chest = game.entities.find(e => e.constructor.name === 'Chest' && e.object3d.position.y > 1 && !e.opened);
    const at = chest.object3d.position;
    t.teleport(at.x, at.z + 1.15);
    t.press('interact');
    const coins = game.entities.filter(e => e.kind === 'coin');
    const above = coins.length > 0 && coins.every(c => c.object3d.position.y > at.y + 0.8);
    const sparkles = game.particles.list.filter(p => Math.abs(p.pos.x - at.x) < 1 && Math.abs(p.pos.z - at.z) < 1);
    t.step(0.8);
    const bounce = sparkles.length && sparkles.every(p => p.pos.y >= at.y);
    return { actions, winstonFree, through, opened: chest.opened, above, bounce };
  });
  expect(r).toEqual({ actions: ['first', 'second'], winstonFree: true, through: true, opened: true, above: true, bounce: true });
});
