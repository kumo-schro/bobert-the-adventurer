import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('lock, change target, dodge backwards and leave combat entirely by keyboard', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test, p = game.player;
    t.teleport(0, 0);
    const a = t.spawn(Slime, { at: { x: 0, z: 3 } }), b = t.spawn(Slime, { at: { x: 3, z: 1 } });
    t.press('lock');
    const first = p.combat.target;
    t.press('cycleTarget');
    const second = p.combat.target;
    const before = p.object3d.position.distanceTo(second.object3d.position);
    t.press('dodge');
    const rolled = p.rolling;
    t.step(.16);
    const farther = p.object3d.position.distanceTo(second.object3d.position) > before;
    t.teleport(0, 0);
    return { switched: first !== second && [a, b].includes(first) && [a, b].includes(second), rolled, farther, cleared: !p.combat.target };
  })).toEqual({ switched: true, rolled: true, farther: true, cleared: true });
});

test('each book remembers spent charges across swaps, saves and a night until dawn', async ({ page }) => {
  await openGame(page, { cls: 'mage' });
  const result = await page.evaluate(() => {
    const p = game.player, t = game.test;
    p.giveWeapon('wizard', { use: false });
    t.press('swing');
    t.step(6);
    const used = p.castsLeft < p.maxCasts;
    t.press('quickNext');
    const fresh = p.weapon.id === 'wizard' && p.castsLeft === p.maxCasts;
    t.press('quickPrev');
    return { used, fresh, back: p.weapon.id === 'apprentice' && p.castsLeft < p.maxCasts };
  });
  expect(result).toEqual({ used: true, fresh: true, back: true });
  await saveAndLoad(page);
  expect(await page.evaluate(() => {
    const p = game.player;
    game.dayNight.rest(false);
    const stillSpent = p.castsLeft < p.maxCasts;
    game.dayNight.rest(true);
    return stillSpent && p.castsLeft === p.maxCasts;
  })).toBe(true);
});

test('Blood Moon nights repeat, strengthen living monsters, and end at dawn', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const m = game.test.spawn(Slime);
    game.dayNight.rest(false);
    const power = m.power, speed = m.speedScale, nights = [];
    for (let i = 1; i <= 21; i++) {
      game.dayNight.rest(false);
      game.test.frame();
      if (game.weather.bloodMoon && m.power > power && m.speedScale > speed) nights.push(i);
      game.dayNight.rest(true);
      if (game.weather.bloodMoon) return null;
    }
    return nights;
  })).toEqual([8, 9, 10, 18, 19, 20]);
});

test('a single-charge book carries a full combo, then fires basic sparks until rested', async ({ page }) => {
  await openGame(page, { cls: 'mage' });
  expect(await page.evaluate(() => {
    const t = game.test, p = game.player;
    p.giveWeapon('starfall');
    const casts = [];
    for (let j = 0; j <= p.moves.length; j++) {
      t.press('swing');
      casts.push(p.isAttacking && !p.spark);
      t.step(3, () => !p.isAttacking);
    }
    const spent = p.sparkOnly && !casts.pop() && casts.every(Boolean);
    t.press('quickPrev');
    t.press('quickNext');
    return spent && p.sparkOnly;
  })).toBe(true);
});

test('hits charge a class move and empty air never spends it', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const p = game.player, t = game.test;
    // Use separate opponents so each attack starts in reach without a wall.
    for (let i = 0; i < 20 && p.ultimateCharge < 100; i++) {
      const dummy = t.spawn(Slime, { at: { x: 0, z: 1.65 }, health: 999 });
      t.press('lock');
      t.press('swing');
      t.step(2, () => !p.isAttacking);
      game.remove(dummy);
      t.teleport(0, 0);
    }
    const ready = p.ultimateCharge === 100;
    t.press('ultimate');
    const kept = p.ultimateCharge === 100;
    const enemy = t.spawn(Slime, { at: { x: 0, z: 3 }, health: 999 });
    const before = enemy.health;
    t.press('ultimate');
    return { ready, kept, spent: !p.ultimateCharge, struck: enemy.health < before };
  })).toEqual({ ready: true, kept: true, spent: true, struck: true });
});

test('Blender forest and animated creatures share meshes and preserve classic placements', async ({ page }) => {
  const read = async () => page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { Spider } = await import('/src/entities/Spider.js');
    const forest = game.entities.find(e => e.constructor.name === 'Forest');
    const a = game.test.spawn(Slime), b = game.test.spawn(Slime);
    const spider = game.test.spawn(Spider);
    const jelly = a.body.getObjectByName('Jelly');
    const shared = !!jelly && jelly.geometry === b.body.getObjectByName('Jelly').geometry;
    const leg = spider.body.getObjectByName('SpiderLeg');
    const trees = forest.object3d.getObjectByName('Orchard');
    const spots = forest.trees.map(({ x, z, radius }) => [x, z, radius]);
    return { shared, animated: !!leg && spider.legs.some(l => l.hip === leg), instanced: !!trees?.isInstancedMesh, spots };
  });
  await openGame(page);
  const modern = await read();
  expect(modern).toMatchObject({ shared: true, animated: true, instanced: true });
  await openGame(page, { query: '&art=classic' });
  expect(await read()).toEqual({ shared: false, animated: false, instanced: false, spots: modern.spots });
});

test('arena choices keep equipped gear and the real spellbooks still recover at dawn', async ({ page }) => {
  await openGame(page, { checkpoint: 'frost', cls: 'mage' });
  expect(await page.evaluate(async () => {
    const { saveGame } = await import('/src/saves.js');
    const { test: t, arena, player: p } = game;
    t.closeMenus();
    p.giveWeapon('wizard');
    const { x, z } = arena.gate;
    t.teleport(x, z);
    t.step(.2);
    game.dayNight.rest(false);
    t.press('swing');
    t.step(2, () => !p.isAttacking);
    const spent = p.castsLeft < p.maxCasts;
    t.press('interact');
    t.pressKey('Digit1');
    t.step(.2);
    if (!arena.round) return null;
    const kept = p.weapon.id === 'wizard';
    game.dayNight.rest(true);
    const saved = saveGame(game, 'Challenge').data.player;
    t.teleport(x, z);
    t.step(2);
    return { spent, kept, saved: !saved.bookUse.wizard, returned: !arena.round && !p.bookUse.wizard };
  })).toEqual({ spent: true, kept: true, saved: true, returned: true });
});
