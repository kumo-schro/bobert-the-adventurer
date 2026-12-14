import { test, expect, openGame } from './helpers.js';

async function practice(page, id, cls = 'warrior') {
  await page.goto('/?test&practice=' + id + '&class=' + cls);
  await page.waitForFunction(() => window.game?.test);
  await page.evaluate(() => game.test.step(.15));
}

test('debug search opens playable scenes with the selected class', async ({ page }) => {
  await openGame(page, { cls: 'monk' });
  await page.keyboard.press('Backquote');
  await page.evaluate(() => game.test.step(.1));
  const menu = page.locator('.debug-menu');
  const brokenLinks = await page.evaluate(async () => {
    const { SCENES } = await import('/src/review/scenes.js');
    const { DB } = await import('/src/data/db.js');
    return SCENES.filter(s => (s.monster && !DB.monsters[s.monster]) || (s.character && !DB.characters[s.character])
      || document.querySelectorAll(`.debug-menu a[data-scene="${s.id}"]`).length !== 1).map(s => s.id);
  });
  expect(brokenLinks).toEqual([]);
  await menu.getByRole('searchbox').fill('rain lily');
  await menu.getByRole('link', { name: /Rain Lily/ }).click();
  await page.waitForFunction(() => window.game?.test);
  const found = await page.evaluate(() => {
    game.test.step(1.5);
    game.test.press('interact');
    return game.player.class === 'monk' && game.player.stormCache;
  });
  expect(found).toBeTruthy();
});

test('practice starts in an active fight, and Ward waits for the challenge', async ({ page }) => {
  await practice(page, 'thornhart', 'mage');
  expect(await page.evaluate(() => game.quests.thornhart.boss?.object3d.position.distanceTo(game.player.object3d.position))).toBeLessThan(15);
  await practice(page, 'ward');
  expect(await page.evaluate(() => {
    game.test.press('interact');
    return game.dialog.isOpen && game.player.reforged;
  })).toBe(true);
});

test('Pine Run starts on the ice facing its single arch', async ({ page }) => {
  await practice(page, 'trail-1');
  expect(await page.evaluate(() => {
    const trail = game.quests.frostBells.trails[0];
    game.test.hold('forward');
    game.test.step(2, () => trail.done);
    game.test.releaseAll();
    return trail.done;
  })).toBe(true);
});

test('Moon Grove points at the puzzle and the first flower wakes immediately', async ({ page }) => {
  await practice(page, 'moon-grove');
  const result = await page.evaluate(() => {
    const grove = game.pathIsle.puzzles.bells;
    const quest = game.pathIsle.villages.flatMap(v => v.elder.quests).find(q => q.puzzle === grove);
    const tracked = game.questLog.tracked === quest.id;
    game.test.press('interact');
    return { tracked, awake: grove.next > 0 };
  });
  expect(result).toEqual({ tracked: true, awake: true });
});

test('an Echo rematch starts with the chosen boss in range', async ({ page }) => {
  await practice(page, 'echo-queenSkitter');
  expect(await page.evaluate(() => {
    game.test.press('lock');
    return game.player.combat.target?.species;
  })).toBe('queenSkitter');
});

test('practice tracks the selected instrument, then follows the ghost ship’s glowing knot', async ({ page }) => {
  await practice(page, 'verse-wood', 'monk');
  expect.soft(await page.evaluate(() => {
    const { questLog: log, refrain } = game;
    return log.entries.get(log.tracked)?.target?.questPosition === refrain.sites[0].pos;
  })).toBe(true);
  await practice(page, 'moonwake');
  const guidance = await page.evaluate(() => {
    const { test: t, seaWays: sea, questLog: log } = game;
    const aimed = () => {
      const target = log.entries.get(log.tracked)?.target;
      return (typeof target === 'function' ? target() : target)?.questPosition;
    };
    const [a, b] = sea.ship.knots;
    const first = aimed()?.x === a.x;
    t.walkTo(a.x, a.z, { seconds: 18, within: 2 });
    t.step(.25);
    return { first, next: aimed()?.x === b.x };
  });
  expect(guidance).toEqual({ first: true, next: true });
});
