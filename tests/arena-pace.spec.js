import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('boss timing follows the warning, freezes on pause and runs down during the opening', async ({ page }) => {
  await openGame(page, { checkpoint: 'frost' });
  const observed = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    game.arena.start('gelationusSlime');
    const { boss } = game.arena.round;
    const bar = document.querySelector('.boss-bar');
    const read = () => {
      const el = bar.querySelector('.boss-timing');
      return el && !el.hidden ? Number(el.style.transform.slice(7, -1)) : null;
    };
    if (!t.step(8, () => boss.special)) return { warning: false };
    t.step();
    const first = read();
    t.step(boss.special.time / 3);
    const next = read();
    t.pressKey('Escape');
    const paused = read();
    t.step(.5);
    const frozen = paused === read() && game.isUiOpen();
    t.pressKey('Escape');
    if (!t.step(6, () => boss.rest > 0)) return { opening: false };
    t.step();
    const full = read();
    t.step(boss.rest / 2);
    const opening = bar.classList.contains('opening') && full > read() && read() > 0;
    const { x, z } = game.arena.gate;
    t.teleport(x, z);
    t.step(4);
    return { warning: first !== null && next > first, opening, frozen, cleared: read() === null };
  });
  expect(observed).toEqual({ warning: true, opening: true, frozen: true, cleared: true });
});

test('race the best Echo, replay from the first slot and keep the faster splits across a save', async ({ page }) => {
  await openGame(page, { checkpoint: 'frost' });
  const first = await page.evaluate(() => {
    const t = game.test, { arena, player: p } = game;
    t.closeMenus();
    p.godMode = true;
    arena.start('kingStuart');
    const round = arena.round;
    t.fight(round.boss, { seconds: 90 });
    t.step(1.5);
    t.press('interact');
    return arena.records[round.path]?.[round.id];
  });
  expect(first?.splits?.length).toBeGreaterThan(0);
  const choice = page.locator('.shop:not(.hidden) .shop-item').first();
  await expect(choice).toContainText('Stuart');
  await expect(choice).toContainText('Again');
  const second = await page.evaluate(() => {
    const t = game.test, { arena } = game;
    t.pressKey('Digit1');
    t.step(.25);
    const r = arena.round;
    if (r?.id !== 'kingStuart') return null;
    const badge = document.querySelector('.boss-pace');
    const target = badge?.textContent;
    t.step(r.record.best + 1);
    let split, restored = false;
    const watch = () => {
      if (badge.textContent.includes('behind')) split = badge.textContent;
      else if (split && badge.textContent === target) restored = true;
    };
    t.watchers.add(watch);
    t.fight(r.boss, { seconds: 90 });
    t.watchers.delete(watch);
    t.step(.5);
    return { target, split, restored, record: arena.records[r.path][r.id] };
  });
  expect(second?.target).toMatch(/Best/);
  expect(second.split).toMatch(/behind/);
  expect(second.restored).toBe(true);
  expect(second.record).toEqual(first);
  await saveAndLoad(page);
  expect(await page.evaluate(() => Object.values(game.arena.records).find(records => records.kingStuart)?.kingStuart)).toEqual(first);
});

test('an old best time still works and a retry never displaces the trials of Yore', async ({ page }) => {
  await openGame(page, { checkpoint: 'prophecy', query: '&practice=trials' });
  const result = await page.evaluate(() => {
    const { arena, player: p, test: t } = game;
    const trials = game.seasons.trials.choices().map(item => item.name);
    const path = p.subclass ?? p.class;
    // A record made before quarter times were stored.
    arena.records[path] = { gelationusSlime: { best: .1, flawless: true } };
    p.godMode = true;
    arena.start('gelationusSlime');
    t.step(.25);
    const target = document.querySelector('.boss-pace').textContent;
    const won = t.fight(arena.round.boss, { seconds: 90 }).beaten;
    t.step(1.5);
    t.press('interact');
    const names = arena.menu.items().slice(0, trials.length).map(item => item.name);
    t.pressKey('Digit1');
    t.step(.25);
    return {
      target, won, star: arena.records[path].gelationusSlime.flawless,
      order: trials.length > 0 && names.join() === trials.join(),
      trial: arena.round?.trial, hidden: document.querySelector('.boss-pace').hidden,
    };
  });
  expect(result.target).toContain('Best');
  expect(result).toMatchObject({ won: true, star: true, order: true, trial: true, hidden: true });
});
