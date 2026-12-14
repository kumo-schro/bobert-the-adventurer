import { test, expect, openGame, saveAndLoad } from './helpers.js';

// Cross each strait using Winston's menu. Keep the route locked until the boss is handed in.
async function sail(page, from, destination) {
  return page.evaluate(([from, destination]) => {
    const t = game.test;
    t.closeMenus();
    const spot = game[from].winstonSpot;
    t.teleport(spot.x, spot.z - 1.6);
    t.step(.3);
    t.press('interact');
    const items = game.ui.find(m => m.isOpen && m.items)?.items() ?? [];
    const choice = items.findIndex(item => item.name.includes(destination));
    if (choice >= 0) t.pressKey('Digit' + (choice + 1));
    t.step(.4);
    const pos = game.player.object3d.position;
    return { choices: items.map(i => i.name), at: game.areaOf(pos.x, pos.z) };
  }, [from, destination]);
}

async function talk(page, who) {
  return page.evaluate(who => {
    const t = game.test;
    t.closeMenus();
    const npc = who.split('.').reduce((o, key) => o[key], game);
    t.hopNear(npc.object3d.position, 3);
    const pages = t.talkTo(npc);
    t.closeDialog();
    t.step(.3);
    return pages?.join(' ');
  }, who);
}

async function touch(page, id, order) {
  return page.evaluate(([id, order]) => {
    const t = game.test;
    const q = game.quests[id];
    for (const i of order) {
      const pos = q.stations[i].questPosition;
      t.teleport(pos.x, pos.z - 2);
      t.step(.3);
      t.press('interact');
      t.step(.2);
    }
    return { lit: q.lit, stage: q.stage };
  }, [id, order]);
}

test('free Winston, wake spring, light summer and open the way to autumn', async ({ page }) => {
  test.setTimeout(180_000);
  await openGame(page, { checkpoint: 'winston' });
  await talk(page, 'winston');
  await page.evaluate(() => game.test.step(4));
  const first = await sail(page, 'tulane', 'Bloomwake');
  expect(first.at).toBe('spring');
  expect(first.choices.join()).not.toMatch(/Amberfall|Sunspire|Frostreach/);
  for (const [land, job, boss, destination, next] of [
    ['spring', 'buds', 'thornhart', 'Sunspire', 'summer'],
    ['summer', 'beacons', 'sunscale', 'Amberfall', 'isle'],
  ]) {
    await talk(page, land + '.giver');
    if (land === 'summer') {
      expect((await touch(page, job, [0, 2])).lit).toEqual([]);
    }
    const order = land === 'spring' ? [2, 0, 1] : [0, 1, 2];
    expect((await touch(page, job, order.slice(0, 1))).lit).toEqual(order.slice(0, 1));
    await saveAndLoad(page);
    expect((await touch(page, job, order.slice(1))).stage).toBe('turnIn');
    await talk(page, land + '.giver');
    await talk(page, land + '.giver');
    const result = await page.evaluate(boss => {
      const t = game.test, q = game.quests[boss];
      if (!q.boss) return { stage: q.stage };
      game.player.godMode = true;
      t.hopNear(q.boss.object3d.position, 6);
      t.step(4, () => q.boss.special);
      const shape = q.boss.special?.shape;
      t.fight(q.boss, { seconds: 90 });
      t.closeMenus();
      t.step(3); // collect the coins before leaving the clearing
      return { shape, stage: q.stage };
    }, boss);
    expect(result).toEqual({ shape: land === 'spring' ? 'target' : 'line', stage: 'turnIn' });
    await talk(page, land + '.giver');
    expect((await sail(page, land, destination)).at).toBe(next);
  }
});

for (const [cls, craft, form] of [['warrior', 'blacksmith', 'Blade'], ['monk', 'martial artist', 'Gauntlets'], ['mage', 'wandmaker', 'Staff']]) {
  test(cls + ' shows Winston the Aurora and hears the prophecy' + (cls === 'warrior' ? ', frees Ward and reaches the credits' : ''), async ({ page }) => {
    await openGame(page, { checkpoint: 'prophecy', cls });
    const speech = await talk(page, 'frost.winston');
    expect(speech).toContain(craft);
    expect(speech).toContain('Aurora ' + form);
    expect((await sail(page, 'frost', 'Sunspire')).at).toBe('summer');
    const prophecy = await talk(page, 'seasons.master');
    expect(prophecy).toContain('Geef');
    expect(prophecy).toContain('Aurora ' + form);
    if (cls !== 'warrior') return;
    test.setTimeout(240_000);

    await talk(page, 'summer.giver');
    await saveAndLoad(page);
    expect((await sail(page, 'summer', 'Bloomwake')).at).toBe('spring');
    await talk(page, 'spring.giver');
    expect((await sail(page, 'spring', 'Sunspire')).at).toBe('summer');
    await talk(page, 'seasons.master');
    expect(await page.evaluate(() => !!game.player.reforged)).toBe(false);
    await forgeTrials(page);
    const before = await page.evaluate(() => game.player.damageWith(game.seasons.aurora));
    await talk(page, 'seasons.master');
    expect(await page.evaluate(() => game.player.attackDamage)).toBeGreaterThan(before);
    const challenge = await talk(page, 'seasons.ward');
    const lost = await page.evaluate(() => {
      const t = game.test;
      const warned = t.step(4, () => game.seasons.boss?.special);
      // The Lantern Fair charm may save Bobert from the first strike.
      const down = t.step(18, () => game.player.dead);
      t.step(6);
      return { warned, down, retry: !game.seasons.boss && !game.seasons.ward.hidden };
    });
    expect(lost).toEqual({ warned: true, down: true, retry: true });
    const retry = await talk(page, 'seasons.ward');
    expect(retry.length).toBeLessThan(challenge.length);
    await page.evaluate(() => {
      const t = game.test;
      game.player.godMode = true;
      t.fight(game.seasons.boss, { seconds: 90 });
      t.step(.3);
      t.closeDialog();
      t.step(.4);
    });
    const credits = page.locator('.season-credits');
    await expect(credits).toContainText('The End');
    expect(await credits.locator('span').allTextContents()).toEqual([
      'Oak', 'Julian', 'Ollie', 'Ward', 'Hana', 'Elda', 'Hatty', 'Ani', 'Grayson',
      'Barrett', 'Jackson', 'Max', 'Jonah', 'Eve', 'Aleli', 'Evie', 'Clara', 'Emi',
    ]);
    await credits.getByText('Explore the islands').click({ timeout: 8000 });
    await expect(credits).toHaveCount(0);
    await saveAndLoad(page);
    expect(await page.evaluate(() => game.player.wardFreed && game.seasons.ward.hidden && !game.seasons.homeWard.hidden)).toBe(true);
  });
}


// Use the arrow and the real arena drum. Neither leaving a trial nor visiting
// Cinder early can pay a bounty, spend gold, or skip part of the ritual.
async function forgeTrials(page) {
  // The arrow leads to a puzzle. Walking over a spot earns nothing.
  // Walk between its controls and use the same action as the touch button.
  const play = actions => page.evaluate(actions => {
    const t = game.test;
    t.closeMenus();
    const { x, z } = game.questLog.entries.get('next').target.questPosition;
    t.teleport(x, z - 1.8);
    const before = game.player.auroraTrials.found.length;
    for (const [dx, dz] of actions) {
      t.walkTo(x + dx, z + dz, { within: .55, seconds: 3 });
      t.press('interact');
      t.step(.55);
    }
    return [before, game.player.auroraTrials.found.length];
  }, actions);
  // Bloomwake's cups hold one, two and three drops. Grow three vines.
  // A first pour of one would leave the last vine needing four drops
  // from a single cup. It should let us retry that pour immediately.
  const one = [-3.2, 0], two = [0, 0], three = [3.2, 0];
  expect(await play([two, one, three, one, two, three])).toEqual([0, 3]);
  for (let i = 0; i < 3; i++) {
    // Stand behind the beam to shine from Sunrise to Noon to Sunset to the forge.
    const lit = await page.evaluate(i => {
      const { test: t, summer } = game;
      const { x, z } = game.questLog.entries.get('next').target.questPosition;
      const next = summer.stations[i + 1] ?? summer.forge;
      const angle = Math.atan2(x - next.x, z - next.z);
      t.teleport(x + 3 * Math.sin(angle), z + 3 * Math.cos(angle));
      t.press('interact');
      t.step(.3);
      return game.player.auroraTrials.found.length;
    }, i);
    expect(lit).toBe(4 + i);
    if (i === 1) await saveAndLoad(page);
  }
  // The fans blow away from Bobert. Use the board edges and two rocks
  // to stop the leaf on the third star, one square in from the edge.
  const left = [3.6, 0], right = [-3.6, 0], up = [0, -3.6], down = [0, 3.6];
  expect(await play([left, up, right, down, left, up])).toEqual([6, 9]);
  const low = [-3.2, 0], mid = [0, 0], high = [3.2, 0];
  expect(await play([low, high, high, mid, low, low, mid, high, mid])).toEqual([9, 12]);

  const rematch = choice => page.evaluate(async choice => {
    const t = game.test, p = game.player, arena = game.arena;
    t.closeMenus();
    const { monsterStats } = await import('/src/data/db.js');
    const { x, z } = arena.gate;
    t.teleport(x, z);
    t.step(.2);
    const coins = p.coins;
    t.press('interact');
    t.pressKey('Digit' + (choice || 1));
    t.step(.2);
    const round = arena.round;
    if (!round) return null;
    const base = monsterStats(round.id);
    const harder = round.boss.maxHealth > base.health && round.boss.damage > base.damage;
    if (choice) {
      p.godMode = true;
      t.fight(round.boss, { seconds: 240 });
    } else {
      t.teleport(x, z);
      t.step(2);
    }
    t.step(.3);
    return { harder, wins: p.auroraTrials.wins.length, gold: p.coins - coins, finished: !arena.round };
  }, choice);
  expect(await rematch(0)).toEqual({ harder: true, wins: 0, gold: 0, finished: true });
  for (let i = 1; i <= 4; i++) {
    expect(await rematch(i)).toEqual({ harder: true, wins: i, gold: 2500, finished: true });
    if (i === 2) await saveAndLoad(page);
  }
  const repeat = await rematch(1);
  expect(repeat.wins).toBe(4);
  expect(repeat.gold).toBeGreaterThan(0);
  expect(repeat.gold).toBeLessThan(2500);
  expect(await page.evaluate(() => {
    const { player, questLog, test } = game;
    const gold = player.coins;
    const target = () => questLog.entries.get('next').target;
    // Model spending elsewhere, then earning enough for the purchase again.
    player.coins -= gold;
    test.frame();
    const backToArena = target() !== game.seasons.master;
    player.addCoins(gold);
    test.frame();
    return backToArena && target() === game.seasons.master;
  })).toBe(true);
  await talk(page, 'seasons.master');
  const paid = await page.evaluate(() => {
    const t = game.test, p = game.player;
    const before = p.coins;
    t.pressKey('Digit1');
    t.pressKey('Digit1');
    t.closeMenus();
    p.godMode = false;
    return before - p.coins;
  });
  expect(paid).toBe(10000);
  await saveAndLoad(page);
}
