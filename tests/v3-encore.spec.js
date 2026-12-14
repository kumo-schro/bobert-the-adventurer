import { test, expect, openGame, saveAndLoad } from './helpers.js';

async function drum(page) {
  await page.evaluate(() => {
    const { arena, test: t } = game;
    t.teleport(arena.gate.x, arena.gate.z);
    t.step(.3);
    t.press('interact');
  });
  return page.locator('.shop:not(.hidden) .shop-item', { hasText: 'Echo Encore' });
}

// Start at the end of Cinder's ritual, then actually play the duel and credits.
async function rescue(page, cls = 'warrior') {
  await openGame(page, { checkpoint: 'prophecy', cls });
  await page.evaluate(() => {
    const { player: p, test: t, seasons } = game;
    t.closeMenus();
    Object.assign(p, { shownAurora: true, heardProphecy: true, briarAlly: true, solAlly: true, reforged: true });
    p.useWeapon(seasons.aurora.id);
    game.onStoryStep();
  });
  await expect(await drum(page)).toHaveCount(0);
  expect(await page.evaluate(() => game.arena.menu.isOpen)).toBe(true);
  await page.evaluate(() => {
    const { test: t, player: p, seasons } = game;
    t.closeMenus();
    const { x, z } = game.summer.arena;
    t.teleport(x, z - 2);
    t.step(.3);
    t.press('interact');
    t.closeDialog();
    p.godMode = true;
    t.fight(seasons.boss, { seconds: 90 });
    t.step(.4);
    t.closeDialog();
    t.step(.3);
    p.godMode = false;
  });
  await page.getByRole('button', { name: 'Explore the islands' }).click();
  await expect(page.locator('.season-credits')).toHaveCount(0);
  // Thomage's unfinished duel in this checkpoint resets on load. Track a
  // different job so we can verify the choice through the rematches and save.
  await page.evaluate(() => game.questLog.track('jungle'));
  const item = await drum(page);
  await expect(item).toHaveCount(1);
  return item.getByRole('button');
}

const key = (page, code) => page.evaluate(code => game.test.pressKey(code), code);
const tick = page => page.evaluate(() => game.test.step(.15));
const supplies = () => {
  const p = game.player;
  return [p.health, p.food, p.magic, p.ultimateCharge, p.bookUse, p.smiteKills, p.smiteReady, Object.keys(p.buffs),
    p.coins, p.xp, game.fair.spentDay, game.questLog.tracked, p.auroraTrials];
};
async function clearAct(page) {
  expect(await page.evaluate(() => {
    const { test: t, arena, player } = game;
    player.godMode = true;
    const { boss } = arena.round;
    const result = t.fight(boss, { seconds: 120 });
    t.step(.25);
    player.godMode = false;
    return result.beaten && !result.wentAway && !game.entities.some(e => e.echo);
  })).toBe(true);
}

test('rescue Ward, take gifts between acts and replay for a better time and upgraded trophy', async ({ page }) => {
  const play = await rescue(page);
  const before = await page.evaluate(supplies);
  await play.click();
  await tick(page);
  const panel = page.getByRole('dialog', { name: 'Echo Encore' });
  await expect(panel).toContainText('Bloom Cup');
  await panel.getByRole('button', { name: /Start cup/ }).click();
  await tick(page);
  await expect(page.locator('.boss-pace')).toContainText('Act 1/3');
  expect(await page.evaluate(() => {
    const { test: t, player: p, arena } = game;
    // Give the slime time to land a hit, and leave a split we can beat later.
    const hurt = t.step(16, () => p.health < p.maxHealth);
    t.pressKey('Escape');
    const time = arena.round.elapsed;
    t.step(2);
    const paused = arena.round.elapsed === time;
    t.pressKey('Escape');
    return hurt && paused;
  })).toBe(true);
  await clearAct(page);
  await expect(panel).toContainText('Queen Skitter');
  await expect(panel).toContainText('health');
  expect(await page.evaluate(() => game.player.health < game.player.maxHealth)).toBe(true);
  await key(page, 'Digit1');
  await tick(page);
  expect(await page.evaluate(() => game.player.health === game.player.maxHealth && game.player.shieldHits > 0)).toBe(true);
  await expect(page.locator('.boss-pace')).toContainText('Act 2/3');
  await clearAct(page);
  await panel.getByRole('button', { name: /Charge/ }).click();
  await tick(page);
  expect(await page.evaluate(async () => {
    const { monsterStats } = await import('/src/data/db.js');
    const { boss } = game.arena.round;
    return game.player.ultimateCharge === 100 && game.player.buffs.quickFeet > 0 && boss.maxHealth > monsterStats(boss.species).health;
  })).toBe(true);
  await clearAct(page);
  await expect(panel).toContainText('Bloom Cup won');
  expect(await page.evaluate(supplies)).toEqual(before);
  const first = await page.evaluate(() => {
    const { arena, player: p } = game;
    return { record: arena.records.encore.cups.bloom[p.subclass], single: arena.records[p.subclass],
      cup: arena.art.trophies[0].cup.visible, wings: arena.art.trophies[0].wings.visible };
  });
  expect(first).toMatchObject({ cup: true, wings: false, record: { flawless: false, unaided: false } });
  expect(first.single).toBeUndefined();
  await panel.getByRole('button', { name: /Retry/ }).click();
  await tick(page);
  await expect(page.locator('.boss-pace')).toContainText('Aim');
  await clearAct(page);
  await expect(panel).toContainText('ahead');
  await key(page, 'Digit3');
  await clearAct(page);
  await key(page, 'Digit3');
  await clearAct(page);
  await expect(panel).toContainText('No gifts');
  await key(page, 'Escape');
  await saveAndLoad(page);
  const replay = await page.evaluate(() => {
    const { arena, player: p } = game;
    const trophy = arena.art.trophies[0];
    return { record: arena.records.encore.cups.bloom[p.subclass], cup: trophy.cup.visible,
      wings: trophy.wings.visible, star: trophy.star.visible };
  });
  expect(replay).toMatchObject({ cup: true, wings: true, star: true, record: { flawless: true, unaided: true } });
  expect(replay.record.best).toBeLessThan(first.record.best);
  expect(replay.record.wins).toBeGreaterThan(first.record.wins);
  await expect(await drum(page)).toContainText('Blaze Cup');
});

test('withdraw, lose or load mid-cup without taking supplies, spending a charm or awarding a win', async ({ page }) => {
  await rescue(page, 'mage');
  const before = await page.evaluate(supplies);
  await key(page, 'Digit1');
  await key(page, 'Digit1');
  await clearAct(page);
  await key(page, 'Escape');
  await tick(page);
  expect(await page.evaluate(supplies)).toEqual(before);
  expect(await page.evaluate(() => !game.arena.round && !game.arena.records.encore)).toBe(true);
  await drum(page);
  await key(page, 'Digit1');
  await key(page, 'ArrowLeft');
  await key(page, 'Digit1');
  expect(await page.evaluate(() => {
    const { arena, player: p, test: t } = game;
    const sea = p.swimming && arena.art.sea.visible;
    t.step(90, () => !arena.round);
    return sea && !arena.round && !p.dead && !p.swimming && !arena.art.sea.visible && !arena.records.encore;
  })).toBe(true);
  await expect(page.getByRole('dialog', { name: 'Echo Encore' })).toContainText('Try again');
  expect(await page.evaluate(supplies)).toEqual(before);
  await key(page, 'Digit1');
  await tick(page);
  expect(await page.evaluate(() => {
    const { test: t, player: p } = game;
    t.press('power');
    t.press('swing');
    t.step(.6);
    return p.swimming && Object.keys(p.bookUse).length > 0;
  })).toBe(true);
  await page.evaluate(async () => {
    const { saveGame, loadSave } = await import('/src/saves.js');
    const save = saveGame(game, 'Sea cup');
    setTimeout(() => loadSave(save.id));
  });
  await page.waitForURL(/\?test$/);
  await page.waitForFunction(() => window.game?.test);
  await tick(page);
  expect(await page.evaluate(supplies)).toEqual(before);
  expect(await page.evaluate(() => {
    const { arena, player: p } = game;
    const pos = p.object3d.position;
    return !p.swimming && !arena.round && !game.entities.some(e => e.echo) && !arena.records.encore &&
      Math.hypot(pos.x - arena.gate.x, pos.z - arena.gate.z) < 2;
  })).toBe(true);
});

test.describe('touchscreen', () => {
  test.use({ hasTouch: true, viewport: { width: 667, height: 375 } });
  test('pick a cup and gift by touch, then walk out before the final', async ({ page }) => {
    const play = await rescue(page);
    await play.tap();
    await tick(page);
    const panel = page.getByRole('dialog', { name: 'Echo Encore' });
    await panel.getByRole('button', { name: /Blaze Cup/ }).tap();
    const start = panel.getByRole('button', { name: /Start cup/ });
    await expect(start).toBeInViewport({ ratio: 1 });
    await start.tap();
    await tick(page);
    await clearAct(page);
    await page.setViewportSize({ width: 360, height: 640 });
    expect(await panel.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await panel.getByRole('button', { name: /No gift/ }).tap();
    await tick(page);
    expect(await page.evaluate(() => {
      const { arena, test: t } = game;
      const foe = arena.round.id;
      t.walkTo(arena.gate.x + 2, arena.gate.z, { run: true });
      t.step(3);
      return foe === 'goldfang' && !arena.round && !arena.records.encore && !game.entities.some(e => e.echo);
    })).toBe(true);
  });
});

test('finish Blaze and Frost at the stand and keep a slower run separate from single rivals and other paths', async ({ page }) => {
  await openGame(page, { checkpoint: 'prophecy', cls: 'monk', query: '&practice=encore' });
  await expect(page.getByRole('dialog', { name: 'Echo Encore' })).toBeVisible();
  const original = await page.evaluate(() => {
    const { arena, player: p, test: t } = game;
    t.closeMenus();
    // A save with a single-rival time, a previous win on another path
    // and an unrecognized featured cup should still open on the first cup.
    arena.records[p.subclass] = { kingStuart: { best: .5 } };
    arena.records.encore = { next: 'missing', cups: {
      blaze: { knight: { best: .5, wins: 1, flawless: true } },
      frost: { [p.subclass]: { best: .5, wins: 1, splits: [.1, .2, .5] } },
    } };
    const { x, z } = arena.art.counter;
    t.walkTo(x, z - 2);
    t.press('interact');
    return structuredClone(arena.records);
  });
  const panel = page.getByRole('dialog', { name: 'Echo Encore' });
  await expect(panel.locator('[aria-pressed=true]')).toContainText('Bloom Cup');
  await key(page, 'ArrowRight');
  await expect(panel).toContainText('Set your first time');
  for (const id of ['blaze', 'frost']) {
    await key(page, 'Digit1');
    expect(await page.evaluate(() => game.arena.round?.run.cup.id)).toBe(id);
    await clearAct(page);
    await key(page, 'Digit3');
    await clearAct(page);
    await key(page, 'Digit2');
    await clearAct(page);
    await expect(panel).toContainText('won!');
    await panel.getByRole('button', { name: /Next cup/ }).click();
    await tick(page);
  }
  const result = await page.evaluate(() => {
    const { arena, player: p } = game;
    return { records: arena.records, path: p.subclass, trophies: arena.art.trophies.map(t => t.cup.visible) };
  });
  expect(result.records[result.path]).toEqual(original[result.path]);
  const { blaze, frost } = result.records.encore.cups;
  expect(blaze.knight).toEqual(original.encore.cups.blaze.knight);
  expect(blaze[result.path].best).toBeGreaterThan(0);
  expect(frost[result.path].splits).toEqual(original.encore.cups.frost[result.path].splits);
  expect(frost[result.path].wins).toBeGreaterThan(original.encore.cups.frost[result.path].wins);
  expect(result.trophies).toEqual([false, true, true]);
  await expect(panel.locator('[aria-pressed=true]')).toContainText('Bloom Cup');
});
