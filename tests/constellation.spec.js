import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('catching the stars in any order restores one juggling act and one permanent reward', async ({ page }) => {
  await openGame(page, { checkpoint: 'frost', cls: 'monk' });
  const visits = await page.evaluate(() => {
    const { test: t, constellation, player, dialog } = game;
    t.closeMenus();
    const tracked = game.questLog.tracked;
    const start = player.maxHealth;
    const found = [];
    for (const site of [...constellation.sites].reverse()) {
      const { x, z } = site.pos;
      t.hopNear(site.pos, 3.5);
      const walk = t.walkTo(x, z, { seconds: 3 });
      t.press('map');
      if (!game.map.el.textContent.includes(site.clue)) throw Error('no local clue for ' + site.id);
      t.press('map');
      t.step(.05);
      const prompt = dialog.promptEl;
      if (!walk.arrived || !/catch/i.test(prompt.textContent)) throw Error(site.id + ' ' + prompt.textContent);
      t.step(2, () => prompt.classList.contains('ready'));
      t.step(2, () => !prompt.classList.contains('ready'));
      t.step(.08);
      t.press('interact');
      if (player.starMemories.includes(site.id)) throw Error('caught outside the arc');
      t.step(2, () => prompt.classList.contains('ready'));
      t.press('interact');
      t.step(1.6);
      found.push({ id: site.id, known: player.starMemories.includes(site.id), tracked: tracked === game.questLog.tracked });
    }
    return { found, start, max: player.maxHealth };
  });
  expect(visits.found).toHaveLength(6);
  for (const visit of visits.found) expect(visit.known && visit.tracked, visit.id).toBe(true);
  expect(visits.max).toBeGreaterThan(visits.start);
  await saveAndLoad(page);
  const replay = await page.evaluate(() => {
    const { test: t, constellation, player } = game;
    t.closeMenus();
    const prompt = game.dialog.promptEl.textContent;
    t.press('interact');
    t.step(3);
    const juggling = constellation.juggling.visible;
    t.hold('forward');
    t.press('dodge');
    t.releaseAll();
    return { prompt, juggling, stopped: !constellation.juggling.visible, ids: player.starMemories, max: player.maxHealth };
  });
  expect(replay.prompt).toMatch(/remember/i);
  expect(replay.ids).toEqual(visits.found.map(v => v.id));
  expect(replay.max).toBe(visits.max);
  expect(replay.juggling && replay.stopped).toBe(true);
});
