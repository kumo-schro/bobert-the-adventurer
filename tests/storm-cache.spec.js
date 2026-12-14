import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('a dry Rain Lily gives a clue, rain reveals its seed, and a reload cannot pay twice', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up', query: '&weather=clear' });
  const visit = await page.evaluate(() => {
    const { test: t, player, stormCache: flower, dialog, weather, questLog } = game;
    t.closeMenus();
    const { position } = flower.object3d;
    const tracked = questLog.tracked;
    const before = player.coins;
    t.hopNear(position, 6);
    t.walkTo(position.x, position.z, { within: 1.8, seconds: 4 });
    t.press('interact');
    const clue = questLog.toasts.some(toast => /rain/i.test(toast.text) && /crystal/i.test(toast.text));
    const locked = !player.stormCache && before === player.coins && !flower.seed.visible;

    weather.set('rain');
    t.step(1.5);
    const offered = flower.seed.visible && /seed/i.test(dialog.promptLabel.textContent);
    weather.set('clear');
    t.step(1.5);
    t.press('interact');
    const closed = !player.stormCache && before === player.coins && !flower.seed.visible;
    weather.set('rain');
    t.step(1.5);
    t.press('interact');
    t.step(.2);
    const reward = player.coins > before && !!player.buffs.quickFeet && !!player.stormCache;
    return { clue, locked, offered, closed, reward, sameQuest: tracked === questLog.tracked };
  });
  expect(visit).toEqual({ clue: true, locked: true, offered: true, closed: true, reward: true, sameQuest: true });
  await saveAndLoad(page);
  const replay = await page.evaluate(() => {
    const { test: t, player, stormCache: flower } = game;
    t.closeMenus();
    const before = player.coins;
    game.weather.set('lightning');
    t.step(1);
    t.press('interact');
    t.step(.2);
    return player.stormCache && !flower.seed.visible && player.coins === before;
  });
  expect(replay).toBe(true);
});

test('thunderstorms also open the Rain Lily with motion reduced', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page, { checkpoint: 'geared-up', query: '&weather=lightning' });
  const visit = await page.evaluate(() => {
    const { test: t, stormCache: flower, player } = game;
    t.closeMenus();
    const p = flower.object3d.position;
    t.hopNear(p, 5);
    t.walkTo(p.x, p.z, { within: 1.8, seconds: 4 });
    const still = game.effects.reduced && flower.seed.visible && !flower.drops.visible;
    t.press('interact');
    t.step(.1);
    return { still, claimed: player.stormCache };
  });
  expect(visit).toEqual({ still: true, claimed: true });
});
