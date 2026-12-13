import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('the first songbird leaves the quest alone and remembers its gift after loading', async ({ page }) => {
  await openGame(page);
  const first = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    const tracked = game.questLog.tracked;
    const coins = game.player.coins;
    t.press('map');
    const clue = game.map.el.textContent;
    t.press('map');
    const { x, z } = game.trail.birds[0].pos;
    const walk = t.walkTo(x, z, { seconds: 3 });
    t.press('interact');
    t.step(2);
    return { clue, walk, tracked, after: game.questLog.tracked, earned: game.player.coins - coins };
  });
  expect(first.clue).toContain('Crestview');
  expect(first.clue).not.toMatch(/tower|tulane|jungle/i);
  expect(first.walk.arrived).toBe(true);
  expect(first.earned).toBeGreaterThan(0);
  expect(first.after).toBe(first.tracked);
  const { before, after } = await saveAndLoad(page);
  expect(after.world.trail).toEqual(before.world.trail);
  const replay = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    const coins = game.player.coins;
    const prompt = game.dialog.promptEl.textContent;
    t.press('interact');
    const singing = !!game.trail.song;
    t.step(2);
    return { prompt, singing, earned: game.player.coins - coins };
  });
  expect(replay.prompt).toMatch(/replay/i);
  expect(replay.singing).toBe(true);
  expect(replay.earned).toBe(0);
});

test('the flock sings in discovery order and its trophy stays on display at the inn', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle', cls: 'mage' });
  const results = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    const visits = [];
    // Return to the old places with everything open. Save the plaza for last.
    const order = [...game.trail.birds].reverse();
    for (const bird of order) {
      t.hopNear(bird.pos, 2.8);
      t.closeMenus();
      const walk = t.walkTo(bird.pos.x, bird.pos.z, { seconds: 3 });
      const prompt = game.dialog.promptEl.textContent;
      const coins = game.player.coins;
      t.press('interact');
      t.step(3, () => order.every((b) => b.model.visible));
      const singers = order.filter((b) => b.model.visible).map((b) => b.id);
      t.step(1);
      visits.push({ id: bird.id, walk, prompt, singers, gift: game.player.coins - coins });
    }
    t.press('map');
    return { visits, clue: game.map.el.textContent };
  });
  for (const visit of results.visits) {
    expect(visit.walk.arrived, JSON.stringify(visit)).toBe(true);
    expect(visit.prompt, visit.id).toMatch(/whistle/i);
    expect(visit.gift, visit.id).toBeGreaterThan(0);
  }
  const last = results.visits.at(-1);
  expect(last.singers).toEqual(results.visits.map((v) => v.id));
  expect(last.gift).toBeGreaterThan(results.visits[0].gift);
  expect(results.clue).toContain('whole flock');

  // Walk from the last nest to the inn. The room is built on the first visit.
  const visit = await page.evaluate(async () => {
    const { test: t, inn, player } = game;
    t.press('map');
    const unloaded = !inn.room;
    const { x, z } = inn.door;
    t.walkTo(x, z, { within: 1.2, seconds: 7 });
    t.press('interact');
    if (!inn.isOpen) return { at: player.object3d.position.toArray(), prompt: game.dialog.promptEl.textContent };
    await inn.ready;
    const time = game.elapsed;
    t.step(2);
    return { unloaded, stopped: time === game.elapsed, open: inn.isOpen };
  });
  expect(visit).toEqual({ unloaded: true, stopped: true, open: true });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.evaluate(() => game.test.render());
  const room = page.locator('.inn');
  const stand = room.locator('[data-do=display]');
  const owl = room.locator('[data-trophy=hush]');
  const bird = room.locator('[data-trophy=birds]');
  await owl.click();
  await expect(stand).toBeHidden();
  await page.evaluate(() => game.test.render());
  const position = await bird.boundingBox();
  await page.keyboard.press('ArrowRight');
  await page.evaluate(() => { game.test.frame(); game.test.render(); });
  // The shelf stays under the player's finger and Enter plays the current
  // trophy, even if focus was on a different button before using the arrows.
  expect(Math.abs((await bird.boundingBox()).y - position.y)).toBeLessThan(2);
  expect(await bird.evaluate(button => document.activeElement === button)).toBe(true);
  await page.keyboard.press('Enter');
  const notes = await page.evaluate(() => {
    const j = game.inn.jingle;
    game.test.step(2.5);
    return j && !game.inn.jingle && j.notes.slice(0, j.next).map(b => b.id);
  });
  expect(notes).toEqual(last.singers);
  await stand.click();
  await room.locator('[data-do=dusk]').click();
  await page.evaluate(() => game.test.step(.2));
  expect(await page.evaluate(() => game.dayNight.isNight && game.inn.display?.visible)).toBe(true);
  const { after } = await saveAndLoad(page);
  expect(after.world.innDisplay).toBe('birds');
  const stayed = await page.evaluate(async () => {
    const { inn, test: t } = game;
    await inn.ready;
    // Give everyone a chance to go to bed, including the nearby villagers.
    t.step(12, () => t.find('Clara').asleep);
    const visible = inn.display?.visible;
    t.press('interact');
    t.render();
    return visible && inn.chosen === 'birds' && inn.isOpen;
  });
  expect(stayed).toBe(true);
  await room.locator('[data-do=morning]').click();
  expect(await page.evaluate(() => {
    const t = game.test;
    t.step(.3);
    if (game.inn.isOpen || game.dayNight.isNight || t.find('Clara').asleep) return false;
    const { x, z } = game.inn.door;
    const walk = t.walkTo(x, z, { within: .2, seconds: 1 });
    t.press('interact');
    return walk.arrived && game.inn.isOpen;
  }), 'a villager waking up should leave the doorway clear').toBe(true);
});
