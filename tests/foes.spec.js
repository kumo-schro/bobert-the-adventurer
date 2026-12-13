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
  expect(result).toEqual({ warning: true, weakness: false, opening: true, rested: true, escaped: true, cleared: true, hit: true });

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
  await page.evaluate(() => game.test.pressKey('Escape'));
  await saveAndLoad(page);
  expect(await page.evaluate(async () => {
    const { Spider } = await import('/src/entities/Spider.js');
    const t = game.test;
    t.teleport(-20, 30);
    const spider = t.spawn(Spider, { distance: 4 });
    t.step(2, () => spider.special);
    t.step();
    return document.querySelector('.foe-tip').textContent;
  })).not.toContain('slash');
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
        // Land first so the short slash can step into reach.
        t.step(2, () => m.opportunity && game.player.onGround);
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
      const warned = start && tip.getBoundingClientRect().width > 0 && tip.textContent === '!';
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
      if (!m.special || !hint.getBoundingClientRect().width || hint.textContent !== '!') return false;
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

test('monsters and bosses stay within reach while tired, back away, then attack again', async ({ page }) => {
  await openGame(page);
  const rounds = await page.evaluate(async () => {
    const { Spider } = await import('/src/entities/Spider.js');
    const { Slime } = await import('/src/entities/Slime.js');
    const { test: t, player } = game;
    t.teleport(-20, 30);
    const p = player.object3d.position;
    const fight = foe => {
      player.godMode = true;
      const pos = foe.object3d.position;
      const range = () => Math.hypot(pos.x - p.x, pos.z - p.z);
      if (!t.step(5, () => foe.rest > 0)) return { rested: false };
      // Stand right against it. The first step away shouldn't count as a bite.
      t.walkTo(pos.x, pos.z, { within: foe.radius + .45, seconds: .5 });
      player.godMode = false;
      const health = player.health;
      const close = range();
      const heldStill = foe.rest > 0 && t.step(4, () => foe.rest <= 0 || range() !== close) && foe.rest <= 0;
      const fled = t.step(1, () => range() > close + .5);
      const safe = player.health === health;
      const attacked = t.step(8, () => foe.special);
      game.remove(foe);
      return { heldStill, fled, safe, attacked };
    };
    return [fight(t.spawn(Spider, { distance: 3 })), fight(game.add(Slime.boss({ x: p.x, z: p.z + 3 })))];
  });
  for (const round of rounds) expect.soft(round).toEqual({ heldStill: true, fled: true, safe: true, attacked: true });
});

test('a short retreat ends even during a hop or flight', async ({ page }) => {
  await openGame(page);
  const rounds = await page.evaluate(async () => {
    const { SlimeKing } = await import('/src/entities/IsleBosses.js');
    const { Wisp } = await import('/src/entities/Wisp.js');
    const { DB } = await import('/src/data/db.js');
    const { test: t, player } = game;
    t.teleport(-20, 30);
    player.godMode = true;
    const p = player.object3d.position;
    // End the retreat well before the slime touches down.
    DB.monsters.all.stats.backOffTime.value = .25;
    return [SlimeKing, Wisp].map(Kind => {
      const foe = t.spawn(Kind, { at: { x: p.x, y: p.y + 1, z: p.z + 3 } });
      const pos = foe.object3d.position;
      const range = () => Math.hypot(pos.x - p.x, pos.z - p.z);
      if (!t.step(4, () => foe.rest > 0)) throw new Error('No opening');
      const start = range();
      if (!t.step(4, () => foe.backOffTime <= 0)) throw new Error('Still retreating');
      const end = range();
      const inAir = foe.flying || !foe.onGround;
      const drifted = t.step(.5, () => range() > end);
      game.remove(foe);
      return { retreated: end > start, inAir, drifted };
    });
  });
  for (const round of rounds) expect.soft(round).toEqual({ retreated: true, inAir: true, drifted: false });
});

test('weaker knockback reduces both pushes and a zero-push sword leaves the foe in place', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { DB } = await import('/src/data/db.js');
    const { test: t, player } = game;
    const scale = DB.monsters.all.stats.knockbackScale;
    const push = DB.weapons[player.weapon.id].stats.knockback;
    const hit = (strength, weaponPush = 1) => {
      scale.value = strength;
      push.value = weaponPush;
      t.teleport(-20, 30);
      const foe = t.spawn(Slime, { distance: 2, health: 150 });
      const start = foe.object3d.position.clone();
      t.press('swing');
      if (!t.step(1, () => foe.health < foe.maxHealth)) throw new Error('Missed the slime');
      t.step(.15);
      const travel = foe.object3d.position.distanceTo(start);
      game.remove(foe);
      t.step(1.5);
      return travel;
    };
    const hurt = strength => {
      scale.value = strength;
      t.teleport(-20, 30);
      const start = player.object3d.position.clone();
      const hp = player.health;
      const foe = t.spawn(Slime, { distance: 1 });
      if (!t.step(1, () => player.health < hp)) throw new Error('Missed Bobert');
      game.remove(foe);
      t.step(2);
      return player.object3d.position.distanceTo(start);
    };
    return { full: hit(1), light: hit(.5), none: hit(1, 0), hurt: hurt(1), lighter: hurt(.5) };
  });
  expect.soft(result.full).toBeGreaterThan(result.light);
  expect.soft(result.light).toBeGreaterThan(0);
  expect.soft(result.none).toBe(0);
  expect.soft(result.hurt).toBeGreaterThan(result.lighter);
  expect.soft(result.lighter).toBeGreaterThan(0);
});

test('Jackson and King Stuart leave room after both a regular attack and a rush', async ({ page }) => {
  await openGame(page);
  const rounds = await page.evaluate(async () => {
    const { KingStuart } = await import('/src/entities/KingStuart.js');
    const { DB } = await import('/src/data/db.js');
    const { test: t, player } = game;
    player.godMode = true;
    DB.monsters.all.stats.phaseAt.value = 1; // start in stage two
    const p = player.object3d.position;
    return [at => game.quests.jacksonDuel.makeFighter(at), at => new KingStuart(at)].map(make => {
      t.teleport(-20, 30);
      const foe = game.add(make({ x: p.x, z: p.z + 3 }));
      const pos = foe.object3d.position;
      const range = () => Math.hypot(p.x - pos.x, p.z - pos.z);
      t.step(5, () => foe.opening);
      const regular = t.step(3, () => foe.backOffTime > 0 || foe.special) && foe.backOffTime > 0;
      if (!t.step(5, () => foe.special) || !t.step(3, () => foe.rest > 0)) throw new Error('No rush');
      // Catch up during the opening. Even at close range there should be
      // room to breathe before he draws back his sword again.
      t.walkTo(pos.x, pos.z, { within: foe.radius + .6, seconds: .6 });
      const close = range();
      t.step(3, () => foe.rest <= 0);
      const rush = t.step(1, () => foe.state === 'windup' || range() > close + .5) && foe.state !== 'windup';
      const next = t.step(5, () => foe.state === 'windup');
      game.remove(foe);
      return { regular, rush, next };
    });
  });
  for (const round of rounds) expect.soft(round).toEqual({ regular: true, rush: true, next: true });
});

test('the artifact slime leaps at the old mark and lands in reach of a counter', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { test: t, player } = game;
    const x = -20, z = 30;
    t.teleport(x, z);
    const boss = game.add(Slime.boss({ x, z: z - 4 }));
    const pos = boss.object3d.position;
    const hp = player.health;
    if (!t.step(3, () => boss.special)) return { warned: false };
    const mark = boss.special;
    t.render();
    t.hold('right');
    const cleared = t.step(1, () => !mark.zones[0].hits(player.object3d.position));
    t.releaseAll();
    const jumped = t.step(1, () => !boss.onGround && boss.special === mark && pos.z > mark.origin.z);
    const landed = t.step(2, () => boss.opportunity) && boss.onGround && mark.zones[0].hits(pos);
    const safe = player.health === hp;
    t.face(pos.x, pos.z);
    t.press('swing');
    const counter = t.step(1, () => boss.health < boss.maxHealth && boss.opportunity);
    return { cleared, jumped, landed, safe, counter };
  });
  expect(result).toEqual({ cleared: true, jumped: true, landed: true, safe: true, counter: true });
});

test('stage two bosses change the safe ground before leaving a real opening', async ({ page }) => {
  await openGame(page);
  const rounds = await page.evaluate(async () => {
    const { SeasonBoss } = await import('/src/entities/SeasonBoss.js');
    const { AmberColossus } = await import('/src/entities/IsleBosses.js');
    const { DB } = await import('/src/data/db.js');
    const { test: t, player } = game;
    DB.monsters.all.stats.phaseAt.value = 1;
    const { x, z } = game.spring.arena;
    return ['thornhart', 'sunscale', 'amberColossus'].map(id => {
      t.teleport(x, z);
      const spot = { x, z: z - 8 };
      const boss = game.add(id === 'amberColossus' ? new AmberColossus(spot) : new SeasonBoss(id, spot));
      const health = player.health;
      if (!t.step(4, () => boss.special)) return { id, warned: false };
      const first = boss.special;
      const across = id === 'thornhart' ? 0 : id === 'sunscale' ? 4 : 3;
      const ahead = id === 'amberColossus' ? 3 : 0;
      t.walkTo(x + across, z - ahead, { within: .2, seconds: 1 });
      t.step(3, () => boss.special !== first);
      const second = boss.special;
      if (!second || first.group.parent || boss.opportunity) return { id, followUp: false };
      const marked = (move, dx, dz) => move.zones.some(zone => zone.hits({ x: x + dx, z: z - dz }));
      const escaped = !marked(first, across, ahead);
      let changed;
      if (id === 'thornhart') {
        changed = marked(second, 0, 0) && !marked(second, 3, 0);
        t.walkTo(x + 3, z, { within: .2, seconds: 1 });
      } else if (id === 'sunscale') {
        // The stinger sweeps back through the old charge lane.
        const end = first.origin.clone().addScaledVector(first.dir, first.range);
        changed = marked(second, 0, 0) && !marked(second, across, ahead) && second.dir.dot(first.dir) < 0 &&
          end.distanceTo(second.origin) < .01;
      } else {
        changed = marked(second, across, ahead);
        // Slip back across the original crack.
        t.walkTo(x, z - ahead, { within: .35, seconds: 1 });
      }
      const rested = t.step(3, () => boss.opportunity) && !second.group.parent &&
        (id !== 'thornhart' || boss.downTimer > 0);
      game.remove(boss);
      return { id, escaped, changed, rested, safe: player.health === health };
    });
  });
  for (const round of rounds) expect.soft(round).toEqual({ id: round.id, escaped: true, changed: true, rested: true, safe: true });
});

test('a jump clears a low splash but a raised web still catches you', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Spider } = await import('/src/entities/Spider.js');
    const { monsterStats } = await import('/src/data/db.js');
    const { test: t, player } = game;
    const { x, z } = game.spring.arena;
    return ['spider', 'amberSpider'].map(id => {
      t.teleport(x, z);
      const spider = game.add(new Spider({ x, z: z - 4 }, monsterStats(id)));
      const hp = player.health;
      if (!t.step(2, () => spider.special?.time < .3)) return { warned: false };
      t.press('jump');
      t.step(1, () => spider.rest > 0);
      const airborne = !player.onGround;
      const hurt = player.health < hp;
      t.step(1);
      game.remove(spider);
      return { airborne, hurt };
    });
  });
  expect(result).toEqual([{ airborne: true, hurt: false }, { airborne: true, hurt: true }]);
});

test('leaving a clearing cancels a second strike and its warning', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { SeasonBoss } = await import('/src/entities/SeasonBoss.js');
    const { test: t } = game;
    const { x, z } = game.spring.arena;
    t.teleport(x, z + 8);
    const stag = game.add(new SeasonBoss('thornhart', { x, z }));
    t.step(4, () => stag.special?.rushTime);
    const warning = stag.special?.group;
    t.teleport(x, z + stag.arenaRadius + 1);
    return { warned: !!warning, canceled: !stag.special && !warning?.parent && !stag.rest };
  });
  expect(result).toEqual({ warned: true, canceled: true });
});
