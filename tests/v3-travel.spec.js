import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('a dream crystal remembers the return trip, even after a save, and a knockout sends you to the destination stone', async ({ page }) => {
  await openGame(page, { checkpoint: 'dream' });
  const choices = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    const dream = game.savePoints.find(s => s.name.includes('dream')).object3d.position;
    t.teleport(dream.x + 2.1, dream.z);
    t.step(.2);
    t.press('interact');
    return game.crystals.isOpen ? game.crystals.items().map(i => i.name) : [];
  });
  expect(choices).toContain('Crestview');
  expect(choices).not.toContain('Sunspire');
  await page.locator('.shop-item').filter({ hasText: 'Crestview' }).locator('.buy').click();
  await page.evaluate(() => game.test.step(.5));
  const { before, after } = await saveAndLoad(page);
  expect(after.world.crystals).toEqual(before.world.crystals);
  expect(after.world.crystals).toContain('The dream');
  expect(await page.evaluate(() => {
    const t = game.test;
    const home = game.savePoints.find(s => s.name.includes('village')).object3d.position;
    const atHome = game.player.object3d.position.distanceTo(home) < 2;
    t.press('interact');
    const items = game.crystals.items();
    t.pressKey('Digit' + (items.findIndex(i => i.name === 'The dream') + 1));
    t.step(.5);
    return atHome && game.underwater.mode === 'dream';
  })).toBe(true);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test, p = game.player;
    t.teleport(-20, 30);
    p.health = 3;
    const slime = t.spawn(Slime, { distance: 2, health: 297 });
    const down = t.step(10, () => p.dead);
    game.remove(slime);
    const notice = document.querySelector('.defeated-sub').textContent;
    const back = t.step(10, () => !p.dead);
    t.step(.2);
    const dream = game.savePoints.find(s => s.name.includes('dream')).object3d.position;
    return { down, notice, back, dream: p.object3d.position.distanceTo(dream) < 2,
      ready: p.onGround && !p.swimming && !p.boat && !game.saveMenu.isOpen && p.health === p.maxHealth };
  });
  expect(result).toMatchObject({ down: true, back: true, dream: true, ready: true });
  expect(result.notice).toMatch(/dream/i);
});

test('the tower route is discovered on foot but stays shut until Finn gives back the crystal', async ({ page }) => {
  await openGame(page, { checkpoint: 'crystal-quest' });
  const view = await page.evaluate(() => {
    const { test: t, dock, cellar, player } = game;
    // Fast-forwarding past Finn's swimming lesson should leave beaches open.
    const z = dock.z + 21;
    let x = game.terrain.radius;
    while (!game.terrain.isInside(x, z)) x--;
    t.teleport(x - 1, z, { facing: Math.PI / 2 });
    t.walkTo(x + 7, z, { seconds: 2 });
    const swam = player.swimming;
    const clear = !cellar.object3d.visible; // No giant fog-colored box behind the tower.
    t.teleport(cellar.arrive.x, cellar.arrive.z);
    return { swam, clear, inside: cellar.object3d.visible };
  });
  expect(view).toEqual({ swam: true, clear: true, inside: true });
  const menu = await page.evaluate(() => {
    const t = game.test;
    const c = game.savePoints.find(s => s.name.includes('tower')).object3d.position;
    t.teleport(c.x + 2.1, c.z);
    t.step(.15);
    t.press('interact');
    return { open: game.crystals.isOpen, hint: game.crystals.message,
      travel: game.crystals.items().some(i => i.buttonLabel === 'Travel') };
  });
  expect(menu.open).toBe(true);
  expect(menu.travel).toBe(false);
  expect(menu.hint).toMatch(/Finn/);
});

test('a crowd blocking every landing leaves Bobert and his recovery stone where they were', async ({ page }) => {
  await openGame(page, { checkpoint: 'dream' });
  const stayed = await page.evaluate(() => {
    const { test: t, player, crystals } = game;
    t.closeMenus();
    const dream = game.savePoints.find(s => s.name.includes('dream')).object3d.position;
    const home = game.savePoints.find(s => s.route === 'Crestview').object3d.position;
    t.teleport(dream.x + 1.4, dream.z);
    t.step(.2);
    t.closeMenus();
    const before = player.object3d.position.clone();
    const spawn = player.spawn.clone();
    game.colliders.push({ x: home.x, z: home.z, radius: 4 });
    t.press('interact');
    const index = crystals.items().findIndex(i => i.name === 'Crestview');
    if (!crystals.isOpen || index === -1) return false;
    t.pressKey('Digit' + (index + 1));
    t.step(.2);
    return before.distanceTo(player.object3d.position) < .1 && spawn.equals(player.spawn);
  });
  expect(stayed).toBe(true);
});

test('a v2 save away from its last stone remembers that return route and grounds a mid-jump spawn', async ({ page }) => {
  await openGame(page, { checkpoint: 'dream' });
  await page.evaluate(async () => {
    const { saveGame, loadSave } = await import('/src/saves.js');
    const t = game.test;
    t.closeMenus();
    const dream = game.savePoints.find(s => s.name.includes('dream')).object3d.position;
    t.teleport(dream.x + 1.4, dream.z);
    t.step(.2);
    t.closeMenus();
    t.teleport(-20, 30);
    const save = saveGame(game, 'The long way home');
    save.data.world.crystals = [];
    save.data.player.spawn.y += 1.5;
    localStorage.setItem('bobert-saves', JSON.stringify([save]));
    setTimeout(() => loadSave(save.id));
  });
  await page.waitForURL(/\?test$/);
  await page.waitForFunction(() => window.game?.test);
  expect(await page.evaluate(() => {
    const { x, y, z } = game.player.spawn;
    return { route: game.crystals.visited.has('The dream'), landed: y === game.heightAt(x, z) };
  })).toEqual({ route: true, landed: true });
});

test('every visited stone offers a safe landing and a working route back outside boss fights', async ({ page }) => {
  // Start before accepting the optional Thomage duel in the dream. During
  // that fight his arena includes the crystal, so travel is suspended.
  await openGame(page, { checkpoint: 'dream' });
  const issues = await page.evaluate(() => {
    const { test: t, player: p, crystals, savePoints } = game;
    t.closeMenus();
    const issues = [];
    for (const stone of savePoints) {
      const pos = stone.object3d.position;
      t.teleport(pos.x - 1.95, pos.z);
      t.step(.15);
      if (!crystals.visited.has(stone.route)) issues.push('Discover ' + stone.route);
      t.closeMenus();
    }
    for (const dest of savePoints) {
      t.press('interact');
      if (!crystals.isOpen) return [...issues, 'No menu at ' + crystals.anchorName + ' going to ' + dest.route];
      const index = crystals.items().findIndex(item => item.name === dest.route);
      if (index < 0) return [...issues, 'No trip to ' + dest.route];
      crystals.el.querySelector('[data-index="' + index + '"]').click();
      t.step(.4);
      if (crystals.anchorPoint !== dest || !p.onGround || p.swimming || p.boat || game.isUiOpen() ||
          p.object3d.position.distanceTo(dest.object3d.position) > 2) issues.push('Arrive ' + dest.route);
    }
    return issues;
  });
  expect(issues).toEqual([]);
});
