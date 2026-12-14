import { test, expect, openGame, saveAndLoad } from './helpers.js';

test.use({ hasTouch: true });

async function accept(page, name) {
  const result = await page.evaluate(name => {
    const t = game.test;
    t.closeMenus();
    const npc = t.find(name);
    t.hopNear(npc.object3d.position);
    t.talkTo(npc);
    t.closeDialog();
    return npc.quest.stage;
  }, name);
  expect(result).toBe('active');
}

async function arrive(page, id, index = null) {
  await page.evaluate(({ id, index }) => {
    const t = game.test;
    const q = game.entities.flatMap(e => e.quests ?? []).find(q => q.id === id);
    const target = index === null ? game.questLog.entries.get(id).target : q.puzzle.controls[index];
    const p = target.questPosition;
    t.hopNear(p);
    t.walkTo(p.x, p.z, { within: .4, seconds: 2 });
    t.step(.2);
  }, { id, index });
}

async function use(page, tap = false) {
  if (tap) await page.locator('.touch-controls .talk').tap();
  else await page.evaluate(() => game.test.press('interact'));
  await page.evaluate(() => game.test.step(.5));
}

const state = (page, id) => page.evaluate(id => game.test.snapshot().quests[id], id);

test('Pip’s glass keeps the right notes after a mistake, a reload and a class change', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done', cls: 'mage', query: '&touch' });
  await accept(page, 'Pip');
  await arrive(page, 'gems');
  await expect(page.locator('.prompt')).toContainText('short');
  await use(page, true);
  const first = await state(page, 'gems');
  expect(first.progress.step).toBeGreaterThan(0);
  await use(page); // repeat the short note instead of playing the tall one
  expect(await state(page, 'gems')).toEqual(first);
  await saveAndLoad(page);
  expect(await state(page, 'gems')).toEqual(first);
  const result = await page.evaluate(() => {
    const { test: t, player: p } = game;
    p.setClass('monk');
    const [glass, boat] = game.pip.quests;
    const weapon = p.weapon.id;
    const played = t.playQuest(glass);
    return { ...played, kept: p.weapon.id === weapon, later: !boat.available, got: p.ownsWeapon('palm') };
  });
  expect(result, result.steps.join('\n')).toMatchObject({ done: true, kept: true, later: true, got: true });
});

test('tide gates lift by standing on shells, then mooring the boat earns gear for all three classes', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up', cls: 'monk' });
  await accept(page, 'Pip');
  const start = await state(page, 'shells');
  await arrive(page, 'shells', 2); // the last gate cannot drain the first pool
  await page.evaluate(() => game.test.step(1));
  expect(await state(page, 'shells')).toEqual(start);
  await arrive(page, 'shells');
  await page.evaluate(() => game.test.step(1));
  const first = await state(page, 'shells');
  expect(first.progress.step).toBeGreaterThan(0);
  await saveAndLoad(page);
  expect(await state(page, 'shells')).toEqual(first);
  for (let i = 0; i < 2; i++) {
    await arrive(page, 'shells');
    await page.evaluate(() => game.test.step(1));
  }
  await arrive(page, 'shells');
  await expect(page.locator('.prompt')).toContainText(/tie/i);
  await use(page);
  expect((await state(page, 'shells')).stage).toBe('turnIn');
  const result = await page.evaluate(() => {
    const { test: t, player: p } = game;
    const weapon = p.weapon.id;
    const played = t.playQuest(game.pip.quests[1]);
    return { ...played, kept: p.weapon.id === weapon, got: ['knight', 'wizard', 'tiger'].every(id => p.ownsWeapon(id)) };
  });
  expect(result, result.steps.join('\n')).toMatchObject({ done: true, kept: true, got: true });
});

test('the slime returns to an open gap and repaired boards stay up across a save', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up' });
  await accept(page, 'Jonah');
  for (let i = 0; i < 3; i++) {
    await arrive(page, 'planks');
    const ready = () => page.evaluate(() => game.test.step(6, () => game.dialog.promptEl.matches('.ready:not(.hidden)')));
    expect(await ready()).toBe(true);
    if (i === 1) { // miss a whole bounce
      const before = await state(page, 'planks');
      await page.evaluate(() => game.test.step(6, () => !game.dialog.promptEl.matches('.ready')));
      expect(await state(page, 'planks')).toEqual(before);
      expect(await ready()).toBe(true);
    }
    await use(page);
    if (i === 0) {
      const first = await state(page, 'planks');
      expect(first.progress.step).toBeGreaterThan(0);
      await saveAndLoad(page);
      expect(await state(page, 'planks')).toEqual(first);
    }
  }
  expect((await state(page, 'planks')).stage).toBe('turnIn');
  await saveAndLoad(page);
  expect(await page.evaluate(() => game.test.playQuest(game.test.find('Jonah').quest).done)).toBe(true);
});

test('the spring remembers a half-turned bend, fills the channel and keeps the wheel turning', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done' });
  await accept(page, 'Julian');
  await arrive(page, 'wellStones');
  const start = await state(page, 'wellStones');
  await use(page);
  const turn = await state(page, 'wellStones');
  expect(turn.progress).not.toEqual(start.progress);
  expect(turn.progress.step).toBe(start.progress.step);
  await saveAndLoad(page);
  expect(await state(page, 'wellStones')).toEqual(turn);
  const played = await page.evaluate(() => game.test.playQuest(game.test.find('Julian').quest));
  expect(played.done, played.steps.join('\n')).toBe(true);
  await saveAndLoad(page);
  expect(await page.evaluate(() => {
    const t = game.test;
    const { wheel, controls } = t.find('Julian').quest.puzzle;
    const { x, z } = controls.at(-1).questPosition;
    t.teleport(x, z);
    const angle = wheel.rotation.z;
    t.step(.5);
    return angle !== wheel.rotation.z && t.brokenPositions().length === 0;
  })).toBe(true);
});

test('old scattered finds become a head start and never skip handing the job in', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done' });
  await page.evaluate(async () => {
    const { saveGame, loadSave } = await import('/src/saves.js');
    const save = saveGame(game, 'Old camps');
    for (const id of ['gems', 'shells', 'planks', 'wellStones']) {
      save.data.quests[id] = { stage: 'active', progress: [3, 1] };
    }
    localStorage.setItem('bobert-saves', JSON.stringify([save]));
    setTimeout(() => loadSave(save.id));
  });
  await page.waitForURL(/\?test$/);
  await page.waitForFunction(() => window.game?.test);
  for (const id of ['gems', 'shells', 'planks', 'wellStones']) {
    const q = await state(page, id);
    expect(q.stage, id).toBe('active');
    expect(q.progress.step, id).toBeGreaterThan(0);
  }
});
