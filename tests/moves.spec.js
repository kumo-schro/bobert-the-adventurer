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

test('changing a weapon stat reaches the weapon in hand and the arrows we fire', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { DB } = await import('/src/data/db.js');
    const p = game.player;
    p.giveBow();
    const read = () => [p.attackDamage, p.arrowDamage];
    const before = read();
    const stats = [p.weapon.id, 'bow'].map(id => DB.weapons[id].stats.damage);
    for (const stat of stats) stat.value++;
    const after = read();
    for (const stat of stats) stat.value--;
    return { before, after, back: read() };
  });
  expect(r.after.every((n, i) => n > r.before[i])).toBe(true);
  expect(r.back).toEqual(r.before);
});

test('tap quickly for a combo or wait for a different move, and switching weapons clears the queue', async ({ page }) => {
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
    tap();
    const quick = tap().kind;
    const end = tap().finisher;
    t.step(1);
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
    return { quick, end, hint, wait, spear, queued, swinging: p.isAttacking };
  });
  expect(r.quick).toBe('slash');
  expect(r.end).toBe(true);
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

test('a missed melee finisher leaves a brief opening for monsters', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const p = game.player;
    const t = game.test;
    t.teleport(-20, 30);
    const hit = () => {
      const before = p.health;
      p.takeDamage(game, 1, p.object3d.position.x, p.object3d.position.z + 1);
      return before - p.health;
    };
    const normal = hit();
    t.step(2);
    for (let i = 0; i < 3; i++) {
      t.press('swing');
      t.step(1, () => !p.isAttacking);
    }
    const exposed = hit();
    t.step(2);
    return { normal, exposed, back: hit() };
  });
  expect(r.normal).toBeGreaterThan(0);
  expect(r.exposed).toBeGreaterThan(r.normal);
  expect(r.back).toBe(r.normal);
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

test('losing focus releases a held touch attack', async ({ page }) => {
  await openGame(page, { query: '&touch' });
  const swing = page.locator('.touch-buttons .attack');
  await swing.hover();
  await page.mouse.down();
  await expect(swing).toHaveClass(/down/);
  await page.evaluate(() => window.dispatchEvent(new Event('blur')));
  await expect(swing).not.toHaveClass(/down/, { timeout: 1500 });
  await page.mouse.up();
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
