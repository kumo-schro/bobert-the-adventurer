import { test, expect, openGame, saveAndLoad } from './helpers.js';

test.use({ hasTouch: true });

async function turn(page, index, count) {
  const walked = await page.evaluate(({ index, count }) => {
    const t = game.test;
    const { x, z } = game.cascadeGarden.controls[index].questPosition;
    const walk = t.walkTo(x, z, { within: .4, seconds: 3 });
    for (let i = 0; i < count; i++) {
      t.press('interact');
      t.step(.32);
    }
    return walk;
  }, { index, count });
  expect(walked.arrived, JSON.stringify(walked)).toBe(true);
}

const flowers = page => page.evaluate(() => game.cascadeGarden.art.flowers.map(f => f.water.visible));

test('split Julian’s stream, save a single bloom and ride the restored garden without a second prize', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done', cls: 'mage', query: '&touch' });
  const visit = await page.evaluate(() => {
    const { test: t, cascadeGarden: garden } = game;
    t.closeMenus();
    const fork = garden.controls[0].questPosition;
    t.teleport(fork.x, fork.z);
    const locked = !garden.object3d.visible && game.dialog.promptEl.classList.contains('hidden');
    const julian = t.find('Julian');
    const played = t.playQuest(julian.quest, { talkFirst: julian });
    if (!played.done) return { locked, played };
    const wheel = julian.quest.puzzle;
    const at = wheel.object3d.position.clone().add(wheel.wheel.position);
    t.teleport(at.x, at.z);
    const tracked = game.questLog.tracked;
    t.walkTo(at.x, at.z - 2, { within: .35, seconds: 2 });
    t.walkTo(fork.x, at.z - 2, { within: .35, seconds: 2 });
    const walk = t.walkTo(fork.x, fork.z + 1, { within: .3, seconds: 6 });
    return { locked, played, arrived: walk.arrived, tracked, coins: game.player.coins };
  });
  expect(visit).toMatchObject({ locked: true, played: { done: true }, arrived: true });
  await expect(page.locator('.prompt')).toContainText('fork');
  await page.locator('.touch-controls .talk').tap();
  await page.evaluate(() => game.test.step(.4));
  await turn(page, 1, 2);
  await turn(page, 2, 1);
  await turn(page, 3, 3);
  expect(await flowers(page)).toEqual([true, false]);
  expect(await page.evaluate(() => game.questLog.tracked)).toBe(visit.tracked);
  await saveAndLoad(page);
  expect(await flowers(page)).toEqual([true, false]);

  // Disconnect the first bloom. Even with both sets of bends lined up the
  // prize waits until both inlets get water at the same time.
  await turn(page, 0, 2);
  await turn(page, 4, 1);
  await turn(page, 5, 1);
  await turn(page, 6, 2);
  expect(await flowers(page)).toEqual([false, true]);
  expect(await page.evaluate(() => game.player.coins)).toBe(visit.coins);
  await turn(page, 0, 3);
  expect(await flowers(page)).toEqual([true, true]);
  const prize = await page.evaluate(() => game.player.coins);
  expect(prize).toBeGreaterThan(visit.coins);

  await saveAndLoad(page); // while the falls are still opening
  await expect(page.locator('.prompt')).toContainText(/ride the fountain/i);
  const ride = await page.evaluate(() => {
    const { test: t, player: p, cascadeGarden: garden } = game;
    const y = p.object3d.position.y;
    t.press('interact');
    t.step(.4);
    const lifted = p.object3d.position.y > y && !p.onGround;
    t.step(1.5);
    return { lifted, landed: p.onGround, falls: garden.art.cascade.visible, coins: p.coins, bad: t.brokenPositions() };
  });
  expect(ride).toEqual({ lifted: true, landed: true, falls: true, coins: prize, bad: [] });
});
