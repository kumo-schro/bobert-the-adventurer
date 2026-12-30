// Saving and loading gives you back the same game, even in the awkward moments (in the boat,
// swimming, halfway through a quest), and saves from earlier versions of the game still load
// the same way (tests/saves/: never change those files, add new ones).
import { readdirSync, readFileSync } from 'node:fs';
import { test, expect, openGame, saveAndLoad, differences } from './helpers.js';

// Things that are allowed to change while the page reloads: the time of day, and how the weapon
// in hand is noted down (none noted = the class's first weapon).
const IGNORE = ['world.time', 'player.equipped'];

test('a knight, levelled up, on the jungle island', async ({ page }) => {
  await openGame(page, { checkpoint: 'jungle' });
  await page.evaluate(() => {
    const t = game.test;
    const p = game.player;
    p.setSubclass('knight');
    p.giveShield();
    while (p.level < 7) {
      p.addXp(p.xpToNext - p.xp);
      t.step(2);
      t.closeMenus();
    }
    p.addCoins(123);
    t.walkTo(game.jungle.arrive.x + 4, game.jungle.arrive.z - 6);
  });
  const { before, after } = await saveAndLoad(page);
  expect(differences(before, after, { ignore: IGNORE })).toEqual([]);
  expect(after.player.level).toBe(7);
});

test('out at sea in the boat', async ({ page }) => {
  await openGame(page, { checkpoint: 'boat' });
  await page.evaluate(() => {
    const t = game.test;
    t.press('interact'); // build it
    t.press('interact'); // get in
    const b = game.boat.object3d.position;
    t.walkTo(b.x + 40, b.z + 10, { seconds: 6 });
  });
  const { before, after } = await saveAndLoad(page);
  expect(before.player.inBoat).toBe(true);
  expect(differences(before, after, { ignore: IGNORE })).toEqual([]);
  const r = await page.evaluate(() => {
    const t = game.test;
    const b = game.boat.object3d.position.clone();
    t.walkTo(b.x + 30, b.z, { seconds: 4 }); // and it still sails
    return { inBoat: game.player.boat === game.boat, sailed: game.boat.object3d.position.distanceTo(b) };
  });
  expect(r.inBoat).toBe(true);
  expect(r.sailed).toBeGreaterThan(10);
});

test('swimming in the sea', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const t = game.test;
    t.teleport(game.dock.end - 2, game.dock.z);
    t.walkTo(game.dock.end + 8, game.dock.z, { seconds: 8 });
  });
  const { before, after } = await saveAndLoad(page);
  expect(before.player.swimming).toBe(true);
  expect(differences(before, after, { ignore: IGNORE })).toEqual([]);
});

test('an Amberfall puzzle solved, its chest not opened yet', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle' });
  await page.evaluate(() => {
    const t = game.test;
    t.playQuest('isle'); // choose a path at the Hall
    const quests = game.entities.flatMap((e) => e.quests ?? []);
    const slimes = quests.find((q) => q.id === 'amberSlimes');
    const lanterns = quests.find((q) => q.id === 'lanterns');
    slimes.start();
    slimes.finish();
    lanterns.start();
    lanterns.puzzle.finish(game);
    t.step(0.5);
  });
  const { before, after } = await saveAndLoad(page);
  expect(before.quests.lanterns).toEqual({ stage: 'active', progress: 'solved' });
  expect(differences(before, after, { ignore: IGNORE })).toEqual([]);
  // The chest is waiting, and opening it finishes the puzzle.
  const r = await page.evaluate(() => {
    const t = game.test;
    const lanterns = game.entities.flatMap((e) => e.quests ?? []).find((q) => q.id === 'lanterns');
    return t.playQuest(lanterns);
  });
  expect(r.done, r.steps.join('\n')).toBe(true);
});

test('in the middle of a duel: it starts again', async ({ page }) => {
  await openGame(page, { checkpoint: 'oak' });
  const started = await page.evaluate(() => {
    const t = game.test;
    t.talkTo('Master Oak');
    t.closeDialog();
    return game.quests.oak.stage;
  });
  expect(started).toBe('active');
  const { before, after } = await saveAndLoad(page);
  expect(after.quests.oak.stage).toBe('offer');
  expect(differences(before, after, { ignore: IGNORE })).toEqual([]);
  const r = await page.evaluate(() => {
    const t = game.test;
    game.player.godMode = true;
    return t.playQuest(game.quests.oak, { talkFirst: t.find('Master Oak') });
  });
  expect(r.done, r.steps.join('\n')).toBe(true);
});

test('saving at a crystal, then Continue on the title screen, with a new sword in hand', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up' });
  const sword = await page.evaluate(() => {
    const t = game.test;
    const p = game.player;
    t.closeMenus();
    const sword = p.classDef.weapons[1];
    p.giveWeapon(sword.id, { use: false }); // (found in a chest)
    t.press('weapons'); // the weapons bag
    return { id: sword.id, name: sword.name };
  });
  // Take it out of the bag.
  await page.locator('.shop:not(.hidden) .shop-item', { hasText: sword.name }).getByRole('button', { name: /Use$/ }).click();
  sword.inHand = await page.evaluate(() => {
    game.test.step(0.2);
    game.test.closeMenus();
    return game.player.weapon.id;
  });
  expect(sword.inHand, 'took the new sword out of the bag').toBe(sword.id);
  // Walk to a save crystal: it asks for a name for the adventure.
  const asked = await page.evaluate(() => {
    const t = game.test;
    const p = game.player.object3d.position;
    const crystal = [...game.savePoints].sort((a, b) => a.object3d.position.distanceTo(p) - b.object3d.position.distanceTo(p))[0].object3d.position;
    t.hopNear(crystal, 2.5); // (somewhere with nothing in the way)
    t.walkTo(crystal.x, crystal.z, { within: 1 });
    return game.saveMenu.isOpen;
  });
  expect(asked, 'the crystal asks for a name').toBe(true);
  await page.locator('.save-name').fill('Crystal test');
  await page.locator('.save-new button[type="submit"]').click();
  const before = await page.evaluate(async () => {
    game.test.step(0.2);
    game.test.closeMenus();
    const { describeSave } = await import('/src/testing/describeSave.js');
    return describeSave(game);
  });
  // With just the keyboard, get past the name and Save button, then confirm Load.
  const press = async (key) => {
    await page.keyboard.press(key);
    await page.evaluate(() => game.test.frame());
  };
  await press('Escape');
  await press('Tab'); // Resume
  await press('Tab'); // Save & load
  await press('Enter');
  await expect(page.locator('.save-name')).toBeFocused();
  await press('Tab'); // Save
  await press('Tab'); // Load
  const load = page.locator('.save-menu [data-load]');
  await expect(load).toBeFocused();
  await press('Enter');
  await expect(load).toHaveText('Sure? Load');
  await expect(load).toBeFocused();
  await Promise.all([page.waitForURL(/\?test$/), page.keyboard.press('Enter')]);
  await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
  expect(await page.evaluate(() => game.saveName)).toBe('Crystal test');
  // Come back later: the title screen's Continue carries on from the save.
  await page.goto('/?test');
  await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
  await page.evaluate(() => game.test.step(0.5));
  await expect(page.locator('[data-choice="continue"]')).toContainText('Crystal test');
  await press('Shift+Tab'); // Load a saved game
  await press('Space');
  await expect(load).toBeFocused();
  await press('Tab');
  await expect(page.locator('.save-menu [data-delete]')).toBeFocused();
  await page.locator('.save-menu [data-close]').click(); // the title mustn't cover the list
  await page.evaluate(() => game.test.frame());
  await expect(page.locator('.title [data-choice="load"]')).toBeFocused();
  await page.locator('[data-choice="continue"]').click();
  await Promise.all([page.waitForEvent('load'), page.evaluate(() => setTimeout(() => game.test.step(0.2)))]); // (the page reloads into the save)
  await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
  const r = await page.evaluate(async () => {
    const t = game.test;
    t.step(0.5);
    t.closeMenus();
    const { describeSave } = await import('/src/testing/describeSave.js');
    const after = describeSave(game);
    // The sword still works.
    const { Slime } = await import('/src/entities/Slime.js');
    const slime = t.spawn(Slime, { distance: 4, health: 150 });
    t.fight(slime, { seconds: 4 });
    return { after, hit: 150 - slime.health, title: document.body.classList.contains('title-open') };
  });
  expect(r.title, 'still on the title screen').toBe(false);
  expect(differences(before, r.after)).toEqual([]);
  expect(r.after.weapon).toBe(sword.id);
  expect(r.hit, 'the sword hits').toBeGreaterThan(0);
});

test('a save with quest progress from the newer Bobert still opens, and those quests start over', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done' });
  const ids = ['gems', 'shells', 'planks', 'wellStones'];
  await page.evaluate(async (ids) => {
    const { saveGame, loadSave } = await import('/src/saves.js');
    const save = saveGame(game, 'Newer Bobert');
    for (const id of ids) save.data.quests[id] = { stage: 'active', progress: { step: 1 } };
    localStorage.setItem('bobert-saves', JSON.stringify([save]));
    setTimeout(() => loadSave(save.id));
  }, ids);
  await page.waitForURL(/\?test$/);
  await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
  const quests = await page.evaluate((ids) => {
    const all = game.entities.flatMap((e) => e.quests ?? []);
    return ids.map((id) => all.find((q) => q.id === id)).map((q) => ({ stage: q.stage, found: q.found, allThere: q.gems.length === q.count }));
  }, ids);
  expect(quests).toEqual(ids.map(() => ({ stage: 'active', found: 0, allThere: true })));
});

// ---- Saves from earlier versions of the game ----

const FIXTURES = new URL('./saves/', import.meta.url);
for (const file of readdirSync(FIXTURES).filter((f) => f.endsWith('.json'))) {
  test(`an old save still loads the same: ${file}`, async ({ page }) => {
    const { save, expected } = JSON.parse(readFileSync(new URL(file, FIXTURES), 'utf8'));
    await page.addInitScript((save) => {
      if (sessionStorage.getItem('fixture-loaded')) return;
      sessionStorage.setItem('fixture-loaded', '1');
      localStorage.setItem('bobert-saves', JSON.stringify([save]));
      sessionStorage.setItem('bobert-load-save', save.id);
    }, save);
    await page.goto('/?test');
    await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
    const now = await page.evaluate(async () => {
      game.test.step(0.5);
      game.test.closeMenus();
      const { describeSave } = await import('/src/testing/describeSave.js');
      return describeSave(game);
    });
    expect(now).toEqual(expected);
  });
}

// MAKE_SAVES=1 npx playwright test saves -g "make" writes the files in tests/saves/ (only for new
// ones: the old ones must stay exactly as they were, as saves made by an older version of the game).
const MAKE = [
  {
    file: 'knight-level-7-jungle.json',
    checkpoint: 'jungle',
    setup: () => {
      const t = game.test;
      const p = game.player;
      p.setSubclass('knight');
      p.giveShield();
      for (let pick = 0; p.level < 7; pick++) {
        p.addXp(p.xpToNext - p.xp);
        t.step(2);
        game.levelUp.answer?.(pick % 2); // (alternate the boosts)
        t.closeMenus();
      }
      t.walkTo(game.jungle.arrive.x + 4, game.jungle.arrive.z - 6);
    },
  },
  {
    file: 'paladin-level-10-amberfall.json',
    checkpoint: 'isle',
    setup: () => {
      const t = game.test;
      const p = game.player;
      t.playQuest('isle');
      p.setSubclass('paladin');
      for (let pick = 0; p.level < 10; pick++) {
        p.addXp(p.xpToNext - p.xp);
        t.step(2);
        game.levelUp.answer?.(pick % 2);
        t.closeMenus();
      }
      p.smiteKills = 3;
    },
  },
  {
    file: 'mage-in-the-boat.json',
    checkpoint: 'boat',
    cls: 'mage',
    setup: () => {
      const t = game.test;
      t.press('interact');
      t.press('interact');
      const b = game.boat.object3d.position;
      t.walkTo(b.x + 40, b.z + 10, { seconds: 6 });
    },
  },
  {
    file: 'monk-early.json',
    checkpoint: 'geared-up',
    cls: 'monk',
    setup: () => {
      const t = game.test;
      const p = game.player;
      p.addXp(p.xpToNext - p.xp);
      t.step(2);
      t.closeMenus();
      t.teleport(-20, 30);
    },
  },
];

// Generating fixtures is a maintenance command. Don't start a browser page
// for each one just to skip it during ordinary test runs.
for (const make of process.env.MAKE_SAVES === '1' ? MAKE : []) {
  test(`make ${make.file}`, async ({ page }) => {
    const { writeFileSync, existsSync } = await import('node:fs');
    const path = new URL(make.file, FIXTURES);
    test.skip(existsSync(path), 'already made (never change an old save)');
    await openGame(page, { checkpoint: make.checkpoint, cls: make.cls });
    const save = await page.evaluate(async (setup) => {
      new Function(`return (${setup})`)()();
      game.test.step(0.5);
      game.test.closeMenus();
      const { saveGame, loadSave } = await import('/src/saves.js');
      const made = saveGame(game, 'Old adventure');
      setTimeout(() => loadSave(made.id));
      return made;
    }, make.setup.toString());
    // What it looks like loaded into the version of the game that made it.
    await page.waitForURL(/\?test$/);
    await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
    const expected = await page.evaluate(async () => {
      game.test.step(0.5);
      game.test.closeMenus();
      const { describeSave } = await import('/src/testing/describeSave.js');
      return describeSave(game);
    });
    writeFileSync(path, `${JSON.stringify({ save, expected }, null, 1)}\n`);
  });
}
