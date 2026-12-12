import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('the Weapons tab lists each class and lets us change stats without losing them between pages', async ({ page }) => {
  await page.goto('/editor.html#/weapons');
  await expect(page.locator('.tab.active')).toHaveText('Weapons');
  for (const weapon of ['Book of Sparks', 'Open Hand', 'Bow', 'Wooden-Handled Sword']) {
    await page.locator('.grid td.name a', { hasText: weapon }).first().click();
    await expect(page.locator('.stats td.stat').first()).toBeVisible();
    await page.locator('.tab', { hasText: 'Weapons' }).click();
  }
  const first = page.locator('.grid td.num input').first();
  const before = Number(await first.inputValue());
  await first.fill(String(before + 1));
  await page.locator('.grid td.name a').first().click();
  await expect(page.locator('.stats input').first()).toHaveValue(String(before + 1));
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
});

test('combo timing, a missed finisher leaves an opening, and switching weapons clears the queue', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const t = game.test;
    const p = game.player;
    t.teleport(-20, 30);
    const tap = () => {
      t.press('swing');
      t.step(1.5, () => !p.isAttacking);
      return p.move;
    };
    const hit = () => {
      const before = p.health;
      p.takeDamage(game, 1, p.object3d.position.x, p.object3d.position.z + 1);
      return before - p.health;
    };
    // Compare an ordinary hit with one just after the quick combo misses.
    const normal = hit();
    t.step(2);
    tap();
    const quick = tap().kind;
    const end = tap().finisher;
    const exposed = hit();
    t.step(2);
    const back = hit();
    t.step(1);
    // Wait for the follow-up hint instead of tapping quickly.
    tap();
    const hint = t.step(1, () => !!p.followUp);
    const wait = tap().kind;
    p.giveWeapon('spear');
    const spear = tap().kind;
    t.press('swing');
    t.step(0.2);
    t.press('swing');
    const queued = p.queuedSwing;
    p.useWeapon('wooden');
    t.step(0.1);
    return { quick, end, normal, exposed, back, hint, wait, spear, queued, swinging: p.isAttacking };
  });
  expect(r.quick).toBe('slash');
  expect(r.end).toBe(true);
  expect(r.normal).toBeGreaterThan(0);
  expect(r.exposed, 'missing the finisher leaves an opening').toBeGreaterThan(r.normal);
  expect(r.back, 'the opening closes').toBe(r.normal);
  expect(r.hint).toBe(true);
  expect(r.wait).toBe('thrust');
  expect(r.spear).toBe('thrust');
  expect(r.queued).toBe(true);
  expect(r.swinging).toBe(false);
});

test('storm gear gets progressively stronger in rain and lightning, unlike ordinary gear', async ({ page }) => {
  await openGame(page);
  const sets = await page.evaluate(() => {
    const p = game.player;
    const t = game.test;
    const weather = game.weather;
    const read = () => ['clear', 'rain', 'lightning'].map(kind => {
      weather.set(kind);
      t.frame();
      if (weather.kind !== kind) throw new Error('The weather did not change');
      return p.attackDamage;
    });
    const ordinary = read();
    const charged = [];
    for (const [cls, id] of [['warrior', 'stormhammer'], ['mage', 'starfall'], ['monk', 'thunder']]) {
      p.setClass(cls);
      p.giveWeapon(id);
      charged.push(read());
    }
    p.setClass('mage');
    p.setSubclass('storm');
    p.useWeapon('apprentice');
    charged.push(read());
    const hud = game.statusBar.el.querySelector('.weather').textContent;
    const day = weather.day;
    game.dayNight.time = 0.99999;
    t.frame();
    const tomorrow = weather.day;
    weather.set('lightning');
    t.frame();
    return { ordinary, charged, hud, day, tomorrow };
  });
  expect(new Set(sets.ordinary).size).toBe(1);
  expect(sets.hud).toContain('⚡');
  expect(sets.tomorrow).toBeGreaterThan(sets.day);
  for (const [clear, rain, lightning] of sets.charged) {
    expect(clear).toBeLessThan(rain);
    expect(rain).toBeLessThan(lightning);
  }
  const { before, after } = await saveAndLoad(page);
  expect(after.world.weather).toEqual(before.world.weather);
  expect(await page.evaluate(() => game.weather.kind)).toBe('lightning');
});

test('a Ranger follows a sword hit with a volley and a Rogue strikes out of a roll', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const p = game.player, t = game.test;
    t.teleport(-20, 30);
    p.setSubclass('ranger');
    const m = t.spawn(Slime, { distance: 2.5, health: 120 });
    t.press('swing');
    t.step(1, () => !p.isAttacking);
    const connected = m.health < m.maxHealth;
    game.remove(m);
    const shoot = () => {
      t.press('bow');
      t.step(1, () => !p.drawing);
      const arrows = game.entities.filter(e => e.constructor.name === 'Arrow').length;
      t.step(3);
      return arrows;
    };
    const volley = shoot();
    const regular = shoot();
    p.setSubclass('rogue');
    t.hold('forward');
    t.press('dodge');
    t.release('forward');
    t.press('swing');
    t.step(1, () => p.isAttacking);
    return { connected, volley, regular, thrust: p.move.kind === 'thrust' };
  });
  expect(r.connected).toBe(true);
  expect(r.regular).toBeGreaterThan(0);
  expect(r.volley).toBeGreaterThan(r.regular);
  expect(r.thrust).toBe(true);
});

test('all three classes can topple a monster with a combo and strike again before it gets up', async ({ page }) => {
  await openGame(page);
  const rows = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const p = game.player;
    const t = game.test;
    const out = [];
    for (const cls of ['warrior', 'monk', 'mage']) {
      t.teleport(-20, 30);
      p.setClass(cls);
      const m = t.spawn(Slime, { distance: p.casts ? 6 : 2.5, health: 120 });
      m.chaseRange = 0;
      t.face(m.object3d.position.x, m.object3d.position.z);
      for (let step = 0; step < p.moves.length; step++) {
        t.press('swing');
        t.step(2, () => !p.isAttacking);
      }
      const down = t.step(0.6, () => m.downTimer > 0);
      const before = m.health;
      t.press('swing');
      const follow = t.step(1, () => m.health < before && m.downTimer > 0);
      out.push({ cls, down, follow });
      game.remove(m);
    }
    return out;
  });
  for (const { cls, down, follow } of rows) {
    expect(down, cls + ' knocked it over').toBe(true);
    expect(follow, cls + ' hit again').toBe(true);
  }
});

test('fast shots hit up close and stop at a thin wall or the end of their range', async ({ page }) => {
  await openGame(page);
  const shots = await page.evaluate(async () => {
    const { Spider } = await import('/src/entities/Spider.js');
    const { Slime } = await import('/src/entities/Slime.js');
    const { DB } = await import('/src/data/db.js');
    const t = game.test, p = game.player;
    p.giveBow();
    const results = {};
    for (const cls of ['warrior', 'mage']) {
      p.setClass(cls);
      const shoot = (close = false) => {
        t.teleport(-20, 30, { facing: 0 });
        const target = t.spawn(close ? Spider : Slime, { distance: close ? 1.1 : 2.6, health: 120 });
        t.press(p.casts ? 'swing' : 'bow', 1);
        // A slow device can take 50 ms between frames.
        for (let i = 0; i < 18; i++) game.advance(0.05);
        game.remove(target);
        return target.health < target.maxHealth;
      };
      const wall = { x: -20, z: 31.35, halfX: 1, halfZ: 0.05 };
      game.colliders.push(wall);
      const throughWall = shoot();
      game.colliders.splice(game.colliders.indexOf(wall), 1);
      const range = DB.weapons[p.casts ? p.weapon.id : 'bow'].stats.range;
      const normal = range.value;
      range.value = 0.4;
      const pastRange = shoot();
      range.value = normal;
      results[cls] = { throughWall, pastRange, clear: shoot(), close: shoot(true) };
    }
    return results;
  });
  for (const [cls, hits] of Object.entries(shots)) {
    expect.soft(hits, cls).toEqual({ throughWall: false, pastRange: false, clear: true, close: true });
  }
});

test('a splash never cancels a direct hit from a piercing spell or a fan', async ({ page }) => {
  await openGame(page, { cls: 'mage' });
  const hits = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test, p = game.player;
    p.giveWeapon('dragonfire');
    p.setSubclass('frost');
    t.teleport(-20, 30, { facing: 0 });
    const slime = (x, z) => t.spawn(Slime, { at: { x, z }, health: 120 });
    const front = slime(-20, 33.5), back = slime(-20, 35.5);
    t.press('swing');
    t.step(1);
    // Ordinary knockback from the explosion has worn off. Ice lasts longer.
    const frozen = [front, back].every(m => m.health < m.maxHealth && m.stunTimer > 0);
    game.remove(front);
    game.remove(back);
    p.setSubclass('fire');
    t.teleport(-20, 30, { facing: 0 });
    const center = slime(-20, 36), side = slime(-18.4, 36), nearby = slime(-20, 37.6);
    t.press('swing');
    t.step(1);
    const hurt = m => m.maxHealth - m.health;
    return { frozen, center: hurt(center), side: hurt(side), splash: hurt(nearby) };
  });
  expect.soft(hits.frozen).toBe(true);
  expect(hits.splash).toBeGreaterThan(0);
  expect(hits.center).toBeGreaterThan(hits.splash);
  expect(hits.side).toBeGreaterThan(hits.splash);
});

test('frost pierces a line, a delayed cast fans out, and a Turtle counters after guarding', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const p = game.player;
    const t = game.test;
    t.teleport(-20, 30, { facing: 0 });
    p.setClass('mage');
    p.setSubclass('frost');
    const a = t.spawn(Slime, { distance: 3.5, health: 120 });
    const b = t.spawn(Slime, { distance: 6, health: 120 });
    a.chaseRange = b.chaseRange = 0;
    t.press('swing');
    t.step(2, () => !!p.followUp);
    const bothFrozen = [a, b].every(m => m.health < m.maxHealth && m.stunTimer > 0);
    game.remove(a);
    game.remove(b);
    t.press('swing');
    const spray = t.step(1, () => game.entities.filter(e => e.constructor.name === 'MagicBolt').length > 1);
    p.setClass('monk');
    p.giveShield();
    p.setSubclass('turtle');
    t.hold('shield');
    t.step(0.1);
    const pos = p.object3d.position;
    const blocked = p.takeDamage(game, 1, pos.x, pos.z - 1);
    t.release('shield');
    t.step(1, () => !!p.followUp);
    const foe = t.spawn(Slime, { distance: 2, health: 120 });
    t.press('swing');
    const counter = t.step(1, () => foe.downTimer > 0);
    return { bothFrozen, spray, blocked, counter };
  });
  expect(result.bothFrozen).toBe(true);
  expect(result.spray).toBe(true);
  expect(result.blocked).toBe('blocked');
  expect(result.counter).toBe(true);
});

test('each weapon, book and technique plays the sequence shown in the bag', async ({ page }) => {
  await openGame(page);
  const issues = await page.evaluate(async () => {
    const { CLASSES } = await import('/src/config.js');
    const { WEAPON_BAG } = await import('/src/shops.js');
    const p = game.player;
    const t = game.test;
    t.teleport(-20, 30);
    const issues = [];
    const seen = new Set();
    for (const cls of Object.keys(CLASSES)) {
      p.setClass(cls);
      for (const w of p.classDef.weapons) {
        p.giveWeapon(w.id);
        // Refill if the previous book needed a rest.
        if (p.casts) t.step(p.castRestTime + 1, () => p.castsLeft >= p.moves.length);
        const item = WEAPON_BAG.items(p).find(item => item.using);
        const moves = [];
        for (let i = 0; i < p.moves.length; i++) {
          t.press('swing');
          if (!p.isAttacking) break;
          moves.push(p.move.name);
          t.step(6, () => !p.isAttacking);
        }
        const combo = moves.join(' → ');
        if (!p.move.finisher || !item?.description.includes(combo) || seen.has(combo)) issues.push(w.name);
        seen.add(combo);
      }
    }
    return issues;
  });
  expect(issues).toEqual([]);
});

test('learn a combo on the cave path, come back for the late beat and earn one ribbon', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-quest', cls: 'mage' });
  // Stay on the arrow from the merchant. It should guide us around the buildings,
  // without claiming we've arrived at every turn in the lane.
  const walk = await page.evaluate(() => {
    const t = game.test, pos = game.player.object3d.position, stall = game.village.merchantSpot;
    // At the cave entrance a tree can stand directly between Bobert and the camera.
    const forest = game.entities.find(e => e.constructor.name === 'Forest');
    const trees = game.cameraRig.raycaster.intersectObject(forest.object3d);
    const obscured = trees.some(h => !h.object.material.fadeNearCamera && h.object.material.opacity === 1);
    t.teleport(stall.x + 1.7, stall.z + 1);
    t.step(.4);
    const entry = game.questLog.entries.get(game.questLog.tracked);
    const cave = game.cave.entrance;
    let early = false, passedMill = false;
    t.hold('forward');
    for (let i = 0; i < 1500 && game.areaOf(pos.x, pos.z) !== 'cave'; i++) {
      const goal = game.route(game.cave.bossSpot);
      t.aimAt(goal.x, goal.z);
      t.frame();
      if (game.windmill.pad.distanceTo(pos) < 3) passedMill = true;
      if (entry.distanceEl.textContent === 'Here!' && Math.hypot(cave.x - pos.x, cave.z - pos.z) > 5) early = true;
    }
    t.releaseAll();
    return { obscured, early, passedMill, area: game.areaOf(pos.x, pos.z) };
  });
  expect(walk).toEqual({ obscured: false, early: false, passedMill: true, area: 'cave' });
  const tunnel = await page.evaluate(() => {
    const { cave, cameraRig: camera, test: t } = game;
    const at = game.player.object3d.position;
    const e = cave.entrance;
    // Walk up to one of the timber posts. Its base stops us before the rock face.
    t.teleport(e.x + 1.4, e.z + 1);
    t.walkTo(e.x + 1.4, e.z - 1, { within: .1, seconds: .7 });
    const post = at.z >= e.z;
    t.teleport(e.x, e.z + 1);
    // Enter backwards, with the mountain already faded between the camera and Bobert.
    t.aimAt(e.x, e.z + 10);
    t.step(.6);
    t.hold('back');
    const inside = t.step(2, () => cave.inside);
    t.releaseAll();
    const clear = !camera.faded.has(cave.roof) && game.underwater.mode === 'cave';
    t.press('map');
    const localMap = game.map.isOpen && game.map.region()?.id === 'cave';
    t.press('map');
    const turn = game.route(cave.bossSpot);
    const aroundRock = turn.destination === cave.bossSpot && turn.remaining > 0;
    // Follow the live directions around the corner and back. No pathfinder.
    const follow = (goal, reached) => {
      t.hold('forward');
      const ok = t.step(10, () => {
        if (reached()) return true;
        if (!game.player.isAttacking && t.monstersNear(3.5).length) t.press('swing', 1);
        if (game.isUiOpen()) { t.closeMenus(); t.hold('forward'); }
        const step = game.route(goal);
        t.aimAt(step.x, step.z);
        return false;
      });
      t.releaseAll();
      return ok;
    };
    const chamber = follow(cave.bossSpot, () => cave.cells.get(Math.floor(at.x) + ',' + Math.floor(at.z))?.chamber);
    // Looking down one passage from the elbow must leave the other walls solid.
    const bend = cave.trail[2];
    t.teleport(bend.x, bend.z, { facing: Math.PI });
    t.step(.4);
    const walls = cave.walls.material.opacity === 1;
    // Turn back from behind the west chest, around the solid lid.
    const chest = cave.chests[0].object3d.position;
    t.teleport(chest.x - 1, chest.z + 1);
    const aroundChest = game.route(game.village.merchantSpot).z < at.z;
    // The slime can chase us into the crossing and drop the artifact there.
    const crossing = cave.trail[3];
    const toCrossing = game.route(crossing).destination === crossing;
    const returned = follow(game.village.merchantSpot, () => at.z >= e.z && Math.abs(at.x - e.x) < 2);
    return { post, inside, clear, localMap, aroundRock, chamber, walls, aroundChest, toCrossing, returned };
  });
  expect(tunnel).toEqual({
    post: true, inside: true, clear: true, localMap: true, aroundRock: true,
    chamber: true, walls: true, aroundChest: true, toCrossing: true, returned: true,
  });
  const first = await page.evaluate(() => {
    const t = game.test, p = game.player, yard = game.windmill;
    if (!yard) return { active: false };
    const spot = yard.pad;
    t.teleport(spot.x, spot.z);
    // The fast trip skipped the walk home, when the staff would recharge.
    t.step(p.castRestTime + .2, () => p.castsLeft === p.maxCasts);
    const tracked = game.questLog.tracked;
    const coins = p.coins;
    t.press('interact');
    for (let i = 0; i < p.moves.length; i++) {
      t.press('swing');
      t.step(2, () => !p.isAttacking);
    }
    return { active: yard.active, combo: yard.progress, stayed: game.questLog.tracked === tracked, coins: p.coins - coins };
  });
  expect(first).toEqual({ active: true, combo: 1, stayed: true, coins: 0 });
  await saveAndLoad(page);
  const end = await page.evaluate(() => {
    const t = game.test, p = game.player, yard = game.windmill;
    t.closeMenus();
    const resume = yard.progress;
    t.press('interact');
    const late = () => {
      t.press('swing');
      const cue = t.step(2, () => p.followUp);
      t.press('swing');
      t.step(1.5);
      return cue && !yard.active;
    };
    const coins = p.coins;
    const won = late();
    const paid = p.coins;
    t.press('interact');
    for (let i = 0; i < p.moves.length; i++) {
      t.press('swing');
      t.step(2, () => !p.isAttacking);
    }
    const replay = late();
    const once = p.coins === paid;
    // A Crane's roll attack is a finisher on its own, not a complete combo.
    p.setClass('monk');
    p.setSubclass('crane');
    t.teleport(yard.pad.x, yard.pad.z + 1, { facing: Math.PI });
    t.step(.2);
    t.press('interact');
    t.hold('forward');
    t.press('dodge');
    t.release('forward');
    t.press('swing');
    t.step(1, () => p.isAttacking);
    t.step(1);
    const kick = p.move.name === 'Flying kick';
    return { resume, won, paid: paid > coins, replay, once, kick, needsCombo: yard.progress === 0 };
  });
  expect(end).toEqual({ resume: 1, won: true, paid: true, replay: true, once: true, kick: true, needsCombo: true });
});
