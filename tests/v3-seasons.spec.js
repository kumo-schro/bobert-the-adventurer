import { test, expect, openGame, saveAndLoad } from './helpers.js';

test.use({ hasTouch: true });

// A v2 player could pick up sparks in any order. Load real save data with
// gaps in all four seasons, and no fields from the new puzzles.
async function oldSparks(page) {
  await openGame(page, { checkpoint: 'prophecy', cls: 'mage' });
  await page.evaluate(async () => {
    const { saveGame, loadSave } = await import('/src/saves.js');
    const save = saveGame(game, 'Old sparks');
    Object.assign(save.data.player, {
      shownAurora: true, heardProphecy: true, briarAlly: true, solAlly: true,
      auroraTrials: { found: [11, 9, 2, 0, 3, 5, 6, 7], wins: [], paid: false },
    });
    localStorage.setItem('bobert-saves', JSON.stringify([save]));
    setTimeout(() => loadSave(save.id));
  });
  await page.waitForURL(/\?test$/);
  await page.waitForFunction(() => window.game?.test);
  await page.evaluate(() => game.test.step(.2));
}

test('old sparks keep their places, wrong moves are safe and each season resumes', async ({ page }) => {
  test.setTimeout(150_000);
  await oldSparks(page);
  const goal = () => page.evaluate(() => game.questLog.entries.get('next').objective);
  const found = () => page.evaluate(() => game.player.auroraTrials.found);
  const use = async (dx, dz, tap = false) => {
    await page.evaluate(([dx, dz]) => {
      const { x, z } = game.questLog.entries.get('next').target.questPosition;
      game.test.teleport(x + dx, z + dz);
      game.test.step(.3);
    }, [dx, dz]);
    await expect(page.locator('.prompt')).toBeVisible();
    if (tap) await page.locator('.touch-controls .talk').tap();
    else await page.evaluate(() => game.test.press('interact'));
    await page.evaluate(() => game.test.step(.6));
  };

  const old = await found();
  expect(await goal()).toMatch(/Bloomwake.*4 drops/);
  await use(3.2, 0, true);
  expect(await goal()).toMatch(/1 drop\b/);
  await saveAndLoad(page);
  expect(await goal()).toMatch(/1 drop\b/);
  await use(3.2, 0); // too much water, retry just this vine
  expect(await found()).toEqual(old);
  await use(0, 0);
  await use(0, 0);
  expect(await found()).toEqual([...old, 1]);

  expect(await goal()).toMatch(/Sunspire.*Noon/);
  await use(0, 2.6); // beam misses the hoop
  expect(await found()).toEqual([...old, 1]);
  await use(2.6, -.8);
  expect(await goal()).toMatch(/Amberfall/);

  // Slide along the edge, then reload. Finish without repeating that gust.
  await use(0, 3.6);
  await saveAndLoad(page);
  await use(3.6, 0);
  expect(await goal()).toMatch(/Amberfall/);
  await use(0, -3.6);
  expect(await goal()).toMatch(/Frostreach/);

  // Watch the lights on the ice in a silent world. The whole phrase
  // must be readable without relying on sound or the order of colours.
  const echo = await page.evaluate(() => {
    const t = game.test, target = game.questLog.entries.get('next').target;
    if (!game.sound.muted) t.press('mute');
    const { x, z } = target.questPosition;
    t.teleport(x, z - 3.2);
    t.step(3);
    t.press('interact');
    const lights = [];
    let last;
    for (let i = 0; i < 35; i++) {
      t.step(.1);
      const lit = target.keys.findIndex(k => k.flare.visible);
      if (lit >= 0 && lit !== last) lights.push(lit);
      last = lit;
    }
    return lights;
  });
  expect(echo).toEqual([2, 1, 0]);
  await use(-3.2, 0); // a wrong first note
  expect(await found()).toEqual([...old, 1, 4, 8]);
  await use(3.2, 0);
  await saveAndLoad(page);
  await use(0, -3.2); // replay keeps the first good note
  await use(0, 0);
  await use(-3.2, 0);
  expect(await found()).toEqual([...old, 1, 4, 8, 10]);
  expect(await goal()).toMatch(/Echo Arena/);
});
