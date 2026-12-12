import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('a spider aims at the old spot, leaves time to escape, then rests', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Spider } = await import('/src/entities/Spider.js');
    const t = game.test;
    const p = game.player;
    t.teleport(-20, 30);
    const spider = t.spawn(Spider, { distance: 4 });
    const health = p.health;
    if (!t.step(2, () => spider.special)) return { warning: false };
    const mark = spider.special.group;
    t.step();
    const tip = document.querySelector('.foe-tip');
    const weakness = tip?.textContent.includes('slash') ?? false;
    const warning = mark.visible && !!mark.parent && p.health === health;
    t.hold('right');
    const rested = t.step(3, () => spider.opportunity);
    t.releaseAll();
    t.step();
    const opening = tip?.classList.contains('opening') ?? false;
    const escaped = p.health === health;
    const cleared = !mark.parent;
    // Stay put for the next one.
    const aimed = t.step(8, () => spider.special);
    const hit = aimed && t.step(3, () => p.health < health);
    return { warning, weakness, opening, rested, escaped, cleared, hit };
  });
  expect(result).toEqual({ warning: true, weakness: true, opening: true, rested: true, escaped: true, cleared: true, hit: true });

  // A player can review a new enemy after leaving the encounter and reloading.
  await page.evaluate(() => game.test.teleport(0, 0));
  await saveAndLoad(page);
  await page.evaluate(() => game.test.pressKey('Escape'));
  const guide = page.getByRole('button', { name: /Field guide/ });
  expect(await guide.count()).toBe(1);
  await guide.click();
  await page.evaluate(() => game.test.frame());
  await page.locator('.guide [data-foe="spider"]').click();
  await expect(page.locator('.guide-detail')).toContainText(/Spider/);
  await expect(page.locator('.guide-detail')).toContainText(/slash/i);
  await page.locator('.guide [data-foe="theHush"]').click();
  await expect(page.locator('.guide-detail')).not.toContainText('The Hush');
  await expect(page.locator('.guide-detail')).toContainText('Frostreach');
  await page.evaluate(() => game.test.pressKey('Escape'));
  await expect(page.locator('.pause')).toBeVisible();
});

test('boss warnings change with the stage and clear on defeat or knockout', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test;
    t.teleport(-20, 30);
    game.player.godMode = true;
    const p = game.player.object3d.position;
    const boss = game.add(Slime.boss({ x: p.x, z: p.z + 2 }));
    if (!t.step(4, () => boss.special)) return { warning: false };
    t.step();
    const first = boss.special.shape;
    const warning = document.querySelector('.boss-hint')?.textContent === boss.special.hint;
    for (let i = 0; i < 12 && !boss.enraged && boss.health > 0; i++) {
      const m = boss.object3d.position;
      t.walkTo(m.x, m.z, { within: boss.radius + 1.6 });
      t.face(m.x, m.z);
      t.press('swing');
      t.step(0.55);
    }
    const changed = t.step(10, () => boss.special && boss.special.shape !== first);
    t.step();
    const stage = document.querySelector('.boss-stage')?.textContent;
    const mark = boss.special?.group;
    game.remove(boss);
    return { warning, changed, stage, cleared: !!mark && !mark.parent };
  });
  expect(result).toEqual({ warning: true, changed: true, stage: 'Stage 2', cleared: true });
  const canceled = await page.evaluate(async () => {
    const { GiantCrab } = await import('/src/entities/DeepMonsters.js');
    const p = game.player, t = game.test;
    game.deep.travel(game);
    t.closeMenus();
    const crab = t.spawn(GiantCrab, { distance: 7 });
    const marked = t.step(12, () => crab.warning.visible);
    if (!marked) return { marked };
    p.godMode = false;
    const pos = p.object3d.position;
    p.takeDamage(game, p.maxHealth * 2, pos.x - 1, pos.z);
    t.step(.2);
    return { marked, down: p.dead, canceled: !crab.warning.visible };
  });
  expect(canceled).toEqual({ marked: true, down: true, canceled: true });
});

test('a slash hits a spider harder, and waiting for it to rest adds another bonus', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { Spider } = await import('/src/entities/Spider.js');
    const t = game.test;
    t.teleport(-20, 30);
    const strike = (Kind, wait = false) => {
      const m = t.spawn(Kind, { distance: 2.5, health: 150 });
      if (wait) {
        t.step(2, () => m.special && m.special.time < m.special.windup / 2);
        t.press('jump');
        t.step(2, () => m.opportunity);
      }
      t.face(m.object3d.position.x, m.object3d.position.z);
      t.press('swing');
      t.step(1, () => m.health < m.maxHealth);
      const damage = m.maxHealth - m.health;
      game.remove(m);
      t.step(1.5);
      return damage;
    };
    return [strike(Slime), strike(Spider), strike(Spider, true)];
  });
  const [normal, weak, rested] = result;
  expect(normal).toBeGreaterThan(0);
  expect(weak).toBeGreaterThan(normal);
  expect(rested).toBeGreaterThan(weak);
});
