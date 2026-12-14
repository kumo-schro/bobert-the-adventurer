import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('the split log is there on the first walk, but an ordinary jump cannot wake it', async ({ page }) => {
  await openGame(page);
  const clue = await page.evaluate(() => {
    const t = game.test, wood = game.refrain?.sites[0];
    if (!wood) return '';
    t.teleport(wood.pos.x, wood.pos.z);
    t.press('jump');
    t.step(1);
    t.press('interact');
    return !game.refrain.awake(wood) && game.dialog.pages.join(' ');
  });
  expect(clue).toMatch(/Sky Strike/);
});

test('the fourth beat waits through a map break, keeps the verse across a reload and gives Sky Strike a rebound', async ({ page }) => {
  await openGame(page, { checkpoint: 'vine' });
  const listening = await page.evaluate(() => {
    const { test: t, refrain, player: p } = game;
    if (!refrain) return false;
    t.closeMenus();
    const wood = refrain.sites[0];
    t.teleport(wood.pos.x, wood.pos.z);
    t.step(.2);
    t.press('jump');
    t.step(.5, () => p.object3d.position.y - wood.pos.y > 1.28);
    t.press('swing');
    t.step(.7, () => refrain.awake(wood));
    t.step(.2);
    t.press('map');
    const start = refrain.time;
    t.step(1.3);
    const waited = game.map.isOpen && start === refrain.time;
    t.press('map');
    return waited && refrain.awake(wood);
  });
  expect(listening).toBe(true);
  await saveAndLoad(page);
  const solved = await page.evaluate(() => {
    const { test: t, refrain } = game;
    const ready = t.step(4, () => game.dialog.promptEl.classList.contains('ready'));
    t.press('interact');
    return ready && refrain.solved(refrain.sites[0]) && game.dialog.isOpen;
  });
  expect(solved).toBe(true);
  await page.evaluate(() => game.test.closeDialog());
  await saveAndLoad(page);
  const jump = await page.evaluate(() => {
    const { test: t, player: p, refrain } = game;
    const floor = game.heightAt(p.object3d.position.x, p.object3d.position.z);
    t.hold('jump');
    t.step(.5, () => p.object3d.position.y - floor > 1.28);
    t.press('swing');
    const dived = p.skyStriking;
    const bounced = t.step(1.2, () => p.object3d.position.y > floor + 2);
    t.releaseAll();
    return { dived, bounced, kept: refrain.solved(refrain.sites[0]) };
  });
  expect(jump).toEqual({ dived: true, bounced: true, kept: true });
});

test('a dash, a flowering vine and a glide each wake their own verse', async ({ page }) => {
  await openGame(page, { checkpoint: 'prophecy', cls: 'mage' });
  const verses = await page.evaluate(() => {
    const { test: t, refrain, player: p } = game;
    if (!refrain) return [];
    t.closeMenus();
    const results = [];
    for (const site of refrain.sites.slice(1)) {
      t.teleport(site.pos.x, site.pos.z, { facing: 0 });
      t.step(.15);
      if (site.id === 'tide') {
        t.hold('forward');
        t.press('dodge');
      } else if (site.id === 'vine') t.press('interact');
      else t.hold('jump');
      const opened = t.step(1.8, () => refrain.awake(site));
      t.releaseAll();
      t.step(1.3, () => p.onGround && !p.rolling);
      results.push(opened);
    }
    return results;
  });
  expect(verses).toEqual([true, true, true]);
});

test('the map journal offers a return trip without spoilers and keeps the chosen clue on Continue', async ({ page }) => {
  await openGame(page, { checkpoint: 'dream-powers' });
  await page.evaluate(() => { game.test.closeMenus(); game.test.press('map'); });
  const journal = page.getByRole('button', { name: /fourth beat/i });
  expect(await journal.count()).toBe(1);
  await journal.click();
  const pages = page.locator('.verses');
  await expect(pages).toContainText('The split log');
  await expect(pages).not.toContainText('The broken mast');
  await pages.getByRole('button', { name: /track the twin sails/i }).click();
  await page.evaluate(() => { game.test.step(.2); game.test.press('map'); });
  await journal.click();
  await pages.getByRole('button', { name: /track the split log/i }).click();
  expect(await page.evaluate(() => game.questLog.entries.has('verse-tide'))).toBe(false);
  expect(await page.evaluate(() => {
    game.test.step(.2);
    return game.questLog.tracked;
  })).toBe('verse-wood');
  await saveAndLoad(page);
  expect(await page.evaluate(() => game.questLog.tracked)).toBe('verse-wood');
});

test('after the rescue Ward waits for Bobert to finish their duet', async ({ page }) => {
  await page.goto('/?test&practice=homecoming');
  await page.waitForFunction(() => window.game?.test);
  const finale = await page.evaluate(() => {
    const { test: t, player: p } = game;
    t.step(.2);
    t.press('interact');
    const talking = game.dialog.isOpen;
    t.closeDialog();
    t.step(4);
    const waiting = !p.verses.home && game.dialog.promptEl.classList.contains('ready');
    t.press('interact');
    return { talking, waiting, home: p.verses.home };
  });
  expect(finale).toEqual({ talking: true, waiting: true, home: 'answered' });
});

test('the prince claps the unfinished Aurora call in the opening scene', async ({ page }) => {
  await openGame(page);
  const opening = await page.evaluate(async () => {
    const { AURORA_PITCHES } = await import('/src/entities/songbook.js');
    const { intro, sound, test: t } = game;
    const notes = [], gaps = [];
    const play = sound.play.bind(sound);
    sound.play = (id, options) => {
      if (id === 'note') notes.push(options.pitch);
      play(id, options);
    };
    intro.queue();
    t.step(4.1, () => {
      if (intro.prince) {
        const { handL, handR } = intro.prince;
        const v = handL.position.clone();
        gaps.push(handL.getWorldPosition(v).distanceTo(handR.getWorldPosition(v.clone())));
      }
      return false;
    });
    return { notes, expected: AURORA_PITCHES.slice(0, 3), clapped: Math.min(...gaps) < .3 && Math.max(...gaps) > .6 };
  });
  expect(opening.notes).toEqual(opening.expected);
  expect(opening.clapped).toBe(true);
});
