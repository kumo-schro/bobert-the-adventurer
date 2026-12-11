import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('wait for the night watch, talk to Willa after dark and take a crystal back to the Hall', async ({ page }) => {
  await openGame(page, { checkpoint: 'dungeons' });
  const result = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    const w = t.find('Willa');
    const c = game.savePoints.find(s => s.name.includes('Hollowmere'));
    const { x, z } = c.object3d.position;
    t.teleport(x + 2.1, z);
    t.step(.2);
    t.press('interact');
    const menu = game.ui.find(m => m.isOpen && m.items);
    const dusk = menu?.items().findIndex(i => i.name.includes('dusk')) ?? -1;
    if (dusk >= 0) t.pressKey('Digit' + (dusk + 1));
    t.step(5);
    const night = game.dayNight.isNight;
    const canTalk = !w.asleep && !!t.talkTo(w);
    t.closeMenus();
    t.teleport(x + 2.1, z);
    t.step(.1);
    t.press('interact');
    const hall = menu?.items().findIndex(i => i.name === 'Hall of Paths') ?? -1;
    const locked = menu?.items().find(i => i.name === 'Maplewood')?.locked;
    if (hall >= 0) t.pressKey('Digit' + (hall + 1));
    const p = game.player.object3d.position;
    const h = game.pathIsle.hall;
    return { night, canTalk, locked: !!locked, arrived: Math.hypot(p.x - h.x, p.z - h.z) < 15 };
  });
  expect(result).toEqual({ night: true, canTalk: true, locked: true, arrived: true });
  const { before, after } = await saveAndLoad(page);
  expect(after.world.crystals).toEqual(before.world.crystals);
  expect(after.world.crystals).toContain('Hollowmere');
  expect(after.player.spawn).toEqual(before.player.spawn);
  expect(after.world.weather).toEqual(before.world.weather);
});

test('Night Watch keeps the fair tracked and the arrow follows the sleeping elder home', async ({ page }) => {
  await openGame(page, { checkpoint: 'dungeons' });
  const result = await page.evaluate(() => {
    const t = game.test;
    const log = game.questLog;
    t.closeMenus();
    for (const npc of [t.find('Willa'), game.fair.giver]) {
      const { x, z } = npc.object3d.position;
      t.teleport(x, z - 2);
      t.talkTo(npc);
      t.closeDialog();
    }
    const rest = (stop, when) => {
      const { x, z } = game.crystals.stops.find(s => s.stop === stop).object3d.position;
      t.teleport(x + 2.1, z);
      t.press('interact');
      const index = game.crystals.items().findIndex(i => i.name.includes(when));
      t.pressKey('Digit' + (index + 1));
      t.step(.2);
    };
    const day = game.weather.day;
    const fair = log.entries.get('fair');
    const elder = fair.target;
    rest('Hall of Paths', 'dusk');
    const tracked = log.tracked;
    const nightGoal = log.entries.get('nightBats').objective;
    t.teleport(elder.post.x, elder.post.z);
    const away = fair.distanceEl.textContent;
    t.teleport(elder.home.x, elder.home.z);
    const home = fair.distanceEl.textContent;
    rest('Maplewood', 'morning');
    return {
      tracked, nightGoal, away, home, awake: !elder.asleep, morning: fair.distanceEl.textContent,
      dayGoal: log.entries.get('nightBats').objective, days: game.weather.day - day,
    };
  });
  expect(result.tracked).toBe('fair');
  expect(result.nightGoal).toContain('Defeat');
  expect(result.away).toMatch(/\d+ m/);
  expect(result.home).toMatch(/asleep here.*morning.*crystal/i);
  expect(result.awake).toBe(true);
  expect(result.morning).not.toContain('asleep');
  expect(result.dayGoal).toContain('dusk');
  expect(result.days).toBe(1);
  // Explicitly choose the other quest. Recreating Pella's quest last must not
  // override a player's choice when they continue.
  const picked = await page.evaluate(() => {
    game.test.press('quests');
    game.questLog.entries.get('nightBats').el.click();
    game.test.step(.2);
    return game.questLog.tracked;
  });
  expect(picked).toBe('nightBats');
  const { before, after } = await saveAndLoad(page);
  expect(after.world.weather).toEqual(before.world.weather);
  expect(await page.evaluate(() => game.questLog.tracked)).toBe(picked);
});

test('ride the wind rings to the Hall, bank the first prize once and step off the road to end the boost', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle' });
  const r = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    game.player.godMode = true;
    const road = game.windRoad;
    const run = () => {
      const coins = game.player.coins;
      for (const ring of road.rings) {
        t.walkTo(ring.x, ring.z + .5, { within: .4, seconds: 8 });
        t.closeMenus();
      }
      return game.player.coins - coins;
    };
    const prize = run();
    const boosted = road.boost > 0;
    game.pathIsle.travel(game);
    t.step(.2);
    const reset = !road.boost;
    const replay = run();
    return { prize, boosted, reset, replay, best: road.best };
  });
  expect(r.prize).toBeGreaterThan(0);
  expect(r.replay).toBe(0);
  expect(r.best).toBeGreaterThan(0);
  expect(r.boosted && r.reset).toBe(true);
});

test('light the village lamps, save halfway through the fair and keep the charm between adventures', async ({ page }) => {
  await openGame(page, { checkpoint: 'fair' });
  const first = await page.evaluate(() => {
    const t = game.test;
    const q = game.fair;
    t.closeMenus();
    if (!q || !t.talkTo(q.giver)) return false;
    t.closeDialog();
    const lamp = q.lamps[0].questPosition;
    t.walkAround(lamp.x, lamp.z, { within: 1.55 });
    t.press('interact');
    return q.lit.has(0);
  });
  expect(first, 'Pella gave us a light and we lit one lamp').toBe(true);
  const { before, after } = await saveAndLoad(page);
  expect(after.quests.fair).toEqual(before.quests.fair);
  const result = await page.evaluate(() => {
    const t = game.test;
    const q = game.fair;
    t.closeMenus();
    for (const { questPosition: p } of q.lamps.slice(1)) {
      t.walkAround(p.x, p.z, { within: 1.55 });
      t.press('interact');
    }
    t.step(.5);
    const released = q.sky.visible && game.dayNight.isNight;
    t.talkTo(q.giver);
    t.closeDialog();
    const p = game.player;
    t.step(2);
    p.takeDamage(game, p.maxHealth * 2, p.object3d.position.x - 1, p.object3d.position.z);
    return { stage: q.stage, released, saved: !p.dead && q.spentDay === game.weather.day };
  });
  expect(result).toEqual({ stage: 'complete', released: true, saved: true });
  const dawn = await page.evaluate(async () => {
    const { DAY } = await import('/src/config.js');
    const { player, weather, test: t } = game;
    const day = weather.day;
    const tomorrow = weather.forecast(day + 1);
    player.godMode = true;
    t.step(DAY.length, () => !game.dayNight.isNight);
    player.godMode = false;
    player.takeDamage(game, player.maxHealth * 2, player.object3d.position.x - 1, player.object3d.position.z);
    return {
      days: weather.day - day, forecast: weather.today === tomorrow,
      saved: !player.dead && game.fair.spentDay === weather.day,
    };
  });
  expect(dawn).toEqual({ days: 1, forecast: true, saved: true });
});
