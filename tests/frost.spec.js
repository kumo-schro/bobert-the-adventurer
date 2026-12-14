import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('sail with Winston, skate over the lake and leave the snow behind on the voyage home', async ({ page }) => {
  await openGame(page, { checkpoint: 'fair' });
  const trip = await page.evaluate(() => {
    const t = game.test;
    const p = game.player;
    t.closeMenus();
    game.pathIsle.travel(game);
    const sail = (spot, dest) => {
      t.teleport(spot.x, spot.z - 1.6);
      t.step(.15);
      t.press('interact');
      const shop = game.ui.find(m => m.isOpen && m.items);
      const choice = shop?.items().findIndex(item => item.name.includes(dest)) ?? -1;
      if (choice < 0) return false;
      t.pressKey('Digit' + (choice + 1));
      t.step(.4);
      return true;
    };
    game.weather.set('rain');
    if (!sail(game.pathIsle.winstonSpot, 'Frostreach')) return { sailed: false };
    const snow = game.weather.kind;
    const f = game.frost;
    const speed = (x, z) => {
      t.teleport(x, z);
      t.aimAt(x, z + 15);
      t.hold('forward');
      t.hold('dodge');
      t.step(.98);
      const speed = p.velocity.length();
      t.releaseAll();
      t.step(1.2);
      return speed;
    };
    const normal = speed(f.arrive.x, f.arrive.z);
    const fast = speed(f.center.x, f.center.z - 18);
    const stopped = p.velocity.length() < .2;
    const sailed = sail(f.winstonSpot, 'Home');
    const home = game.areaOf(p.object3d.position.x, p.object3d.position.z);
    return { sailed, snow, glided: fast > normal, stopped, home, weather: game.weather.kind };
  });
  expect(trip).toEqual({ sailed: true, snow: 'snow', glided: true, stopped: true, home: 'home', weather: 'rain' });
});

test('guide the puffins, skate the aurora trails across a reload, defeat The Hush and glide', async ({ page }) => {
  await openGame(page, { checkpoint: 'frost' });
  // At the wrong house, Tavi should point to Mira in his own words.
  const directions = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    const q = game.quests.frostBells;
    t.hopNear(q.giver.object3d.position, 3);
    t.talkTo(q.giver);
    const pages = game.dialog.pages;
    t.closeDialog();
    return { pages, expected: q.text.locked };
  });
  expect(directions.pages).toEqual(directions.expected);
  const birds = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    game.player.godMode = true;
    const q = game.quests.puffins;
    if (!q) return { done: false };
    const run = t.playQuest(q, { talkFirst: q.giver });
    const next = game.questLog.entries.get('next')?.target?.name;
    return { ...run, next };
  });
  expect(birds.done, JSON.stringify(birds.steps)).toBe(true);
  expect(birds.next).toBe('Tavi');
  const first = await page.evaluate(() => {
    const q = game.quests.frostBells;
    const t = game.test;
    t.hopNear(q.giver.object3d.position, 3);
    t.talkTo(q.giver);
    t.closeDialog();
    const trail = q.trails.at(-1);
    const last = trail.gates.at(-1);
    t.hopNear(last, 5);
    t.walkTo(last.x, last.z);
    const skipped = trail.crossed;
    const gate = trail.gates[0];
    t.hopNear(gate, 5);
    t.walkTo(gate.x, gate.z);
    return { skipped, crossed: trail.crossed, stage: q.stage };
  });
  expect(first).toEqual({ skipped: 0, crossed: 1, stage: 'active' });
  const { before, after } = await saveAndLoad(page);
  expect(after.quests.frostBells).toEqual(before.quests.frostBells);
  const roost = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    game.player.godMode = true;
    const q = game.quests.frostBells;
    for (const trail of q.trails) {
      t.hopNear(trail.gates[trail.crossed], 5);
      for (const gate of trail.gates.slice(trail.crossed)) {
        if (!game.frost.onIce(gate.x, gate.z)) return { onSnow: gate };
        t.walkTo(gate.x, gate.z, { run: true, seconds: 5 });
      }
      if (!trail.done || !trail.ribbon.visible) return { missed: trail.name, crossed: trail.crossed };
    }
    if (q.stage !== 'turnIn') return { trails: q.saveProgress() };
    t.playQuest(q);
    const boss = game.quests.hush;
    t.talkTo(boss.giver);
    t.closeDialog();
    const save = game.savePoints.find(s => s.name.includes('owl roost')).object3d.position;
    t.hopNear(save, 3);
    t.walkTo(save.x, save.z, { within: 1.4 });
    t.step(.2);
    return { active: boss.stage, touched: game.player.spawn.distanceTo(save) < 2 };
  });
  expect(roost).toEqual({ active: 'active', touched: true });
  // Continue from the autosave by the roost. A fresh boss should be waiting.
  const reload = page.waitForEvent('framenavigated');
  await page.evaluate(async () => {
    const { loadSave, listSaves } = await import('/src/saves.js');
    setTimeout(() => loadSave(listSaves()[0].id));
  });
  await reload;
  await page.waitForFunction(() => window.game?.test);
  const final = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    game.player.godMode = true;
    const boss = game.quests.hush;
    if (!boss.boss || boss.stage !== 'active') return { atRoost: false, stage: boss.stage };
    t.step(.1);
    const sky = game.quests.frostBells.trails.every(r => r.done && r.ribbon.visible);
    const awake = boss.chick?.object3d.visible && !boss.chick.asleep;
    const run = t.playQuest(boss);
    t.step(.6);
    t.hold('jump');
    const gliding = t.step(1.4, () => game.player.gliding);
    t.release('jump');
    t.step(.85);
    return { sky, settled: !!(awake && boss.chick.asleep), gliding, landed: game.player.onGround && !game.player.gliding, ...run };
  });
  expect(final.done, JSON.stringify(final)).toBe(true);
  expect(final.sky).toBe(true);
  expect(final.settled).toBe(true);
  expect(final.gliding && final.landed).toBe(true);
  const forms = await page.evaluate(() => {
    const p = game.player;
    return ['warrior', 'mage', 'monk'].map(id => {
      p.setClass(id);
      return p.ownedWeapons.find(w => w.ultimate)?.name;
    });
  });
  expect(forms).toEqual(['Aurora Blade', 'Aurora Staff', 'Aurora Gauntlets']);
});
