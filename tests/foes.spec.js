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
    game.questLog.celebrate(game.mainQuest.title);
    const boss = game.add(Slime.boss({ x: p.x, z: p.z + 2 }));
    t.step(.2);
    const covered = game.questLog.bannerEl.checkVisibility({ visibilityProperty: true });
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
    t.step(.1);
    const reward = game.questLog.bannerEl.checkVisibility({ visibilityProperty: true });
    return { warning, changed, stage, cleared: !!mark && !mark.parent, covered, reward };
  });
  expect(result).toEqual({ warning: true, changed: true, stage: 'Stage 2', cleared: true, covered: false, reward: true });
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

test('follow the warnings across a hill, dodge the panther’s tail and walk between cracks', async ({ page }) => {
  await openGame(page);
  const encounters = await page.evaluate(async () => {
    const { Spider } = await import('/src/entities/Spider.js');
    const { Gargoyle } = await import('/src/entities/Gargoyle.js');
    const { Panther, Gorilla } = await import('/src/entities/JungleMonsters.js');
    const { ObsidianGolem } = await import('/src/entities/FireMonsters.js');
    const { AmberGolem } = await import('/src/entities/DungeonMonsters.js');
    const { monsterStats } = await import('/src/data/db.js');
    const { test: t, player } = game;
    const x = -20, z = 30;
    const walk = (across, forward) => t.walkTo(x + across, z - forward, { within: .25, seconds: 1 });
    const lessons = [];
    // Face each species on the same hillside. Check that the
    // marked and unmarked spots agree with the outcome of the dodge.
    const face = (Kind, id, distance, escape) => {
      t.teleport(x, z);
      t.aimAt(x, z - distance);
      const m = game.add(new Kind({ x, z: z - distance, y: game.heightAt(x, z) + 1 }, monsterStats(id)));
      const health = player.health;
      const marked = (dx, dz) => m.special?.zones.some(zone => zone.hits({ x: x + dx, z: z + dz }));
      const start = t.step(3, () => m.special);
      t.step(); // The HUD reads the new attack on its next frame.
      const tip = document.querySelector('.foe-tip');
      const warned = start && tip.getBoundingClientRect().width > 0 && tip.textContent.includes(m.special.hint);
      // A steep half-step used to cover parts of the warning. Sample the
      // actual drawn triangles, including the part crossing the hillside.
      let buried = false;
      if (start) {
        const move = m.special;
        for (const mesh of move.group.children.filter(o => o.isMesh)) {
          const { index, attributes: { position } } = mesh.geometry;
          for (let i = 0; i < (index?.count ?? position.count); i += 3) {
            const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
            const mid = axis => (position[axis](a) + position[axis](b) + position[axis](c)) / 3;
            const h = game.heightAt(move.origin.x + mid('getX'), move.origin.z + mid('getZ'));
            buried ||= move.origin.y + mid('getY') < h - .01;
          }
        }
      }
      const learned = !!start && !!escape(m, marked);
      const rested = t.step(3, () => m.rest > 0);
      lessons.push({ id, warned, learned, rested, buried, safe: player.health === health });
      game.remove(m);
    };
    face(Gargoyle, 'amberGargoyle', 3, (_, marked) => !marked(0, 0) && marked(2, 0));
    face(Spider, 'amberSpider', 4, (_, marked) => marked(2, 0) && !marked(0, -2) && walk(0, 2).arrived);
    face(Gorilla, 'amberGorilla', 2.8, (m, marked) => {
      const behind = m.object3d.position.z - z - 2;
      return marked(0, behind) && !marked(2, -2.8) && walk(2, 2.8).arrived;
    });
    face(ObsidianGolem, 'amberGolem', 6.4, (_, marked) => marked(0, 0) && !marked(0, -2.5) && walk(0, 2.5).arrived);
    face(AmberGolem, 'dungeonGolem', 6, (_, marked) => !marked(0, 0) && marked(1.6, 0));
    face(Panther, 'amberPanther', 4, (m, marked) => {
      const first = m.special;
      walk(1.65, 0);
      t.step(2, () => m.special !== first);
      t.step();
      const hint = document.querySelector('.foe-tip');
      if (!m.special || !hint.getBoundingClientRect().width || !hint.textContent.includes(m.special.hint)) return false;
      if (first.group.parent || m.opportunity || !marked(1.65, 0)) return false;
      return walk(4.5, 0).arrived;
    });
    // The same small step that would dodge a tower stone walks into the halo.
    face(Gargoyle, 'amberGargoyle', 3, () => walk(2, 0).arrived);
    return lessons;
  });
  const last = encounters.pop();
  expect(encounters.filter(e => !e.warned || !e.learned || !e.rested || e.buried || !e.safe)).toEqual([]);
  expect(last.safe, 'stepping into the falling stones hurts').toBe(false);
});
