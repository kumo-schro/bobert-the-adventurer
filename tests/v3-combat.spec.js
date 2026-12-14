import { test, expect, openGame } from './helpers.js';

test('tap on gold and finish the sword tune to sweep behind you, or roll out to cancel', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openGame(page, { query: '&touch' });
  const attack = page.locator('.touch-controls [data-action="swing"]');
  const cue = page.locator('.follow-up');
  const tap = async (wait = false) => {
    await attack.click();
    await page.evaluate(wait => {
      const { test: t, player: p } = game;
      t.step(2, () => wait ? !!p.followUp : !p.isAttacking);
    }, wait);
  };
  for (const play of ['quick', 'roll', 'tune']) {
    await page.evaluate(() => game.test.teleport(-20, 30, { facing: 0 }));
    await tap(play !== 'quick');
    if (play === 'tune') await expect.soft(cue).toContainText('♪');
    await tap();
    if (play === 'tune') await expect.soft(cue).toContainText('Crescent');
    const hit = await page.evaluate(async play => {
      const { Slime } = await import('/src/entities/Slime.js');
      const { test: t, player: p } = game;
      if (play === 'roll') {
        t.hold('forward');
        t.press('dodge');
        t.release('forward');
        t.step(1, () => !p.rolling);
      }
      const pos = p.object3d.position;
      const front = t.spawn(Slime, { distance: 1.75, health: 150 });
      const rear = t.spawn(Slime, { at: { x: pos.x, z: pos.z - 2.1 }, health: 150 });
      t.face(front.object3d.position.x, front.object3d.position.z);
      t.press('swing');
      t.step(1, () => !p.isAttacking);
      game.remove(front);
      game.remove(rear);
      return { front: front.health < front.maxHealth, rear: rear.health < rear.maxHealth };
    }, play);
    expect.soft(hit, play).toEqual({ front: true, rear: play === 'tune' });
  }
});

test('a final note bounces sideways to a second monster, never through a wall', async ({ page }) => {
  await openGame(page, { cls: 'mage' });
  const plays = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { test: t, player: p } = game;
    return ['ordinary', 'blocked', 'clear'].map(play => {
      t.teleport(0, 0, { facing: 0 });
      game.dayNight.rest(true);
      t.press('swing');
      t.step(2, () => play === 'ordinary' ? !p.isAttacking : !!p.followUp);
      t.press('swing');
      t.step(2, () => !p.isAttacking);
      const wall = { x: 1.7, z: 3, halfX: .1, halfZ: 1.6 };
      if (play === 'blocked') game.colliders.push(wall);
      const front = t.spawn(Slime, { distance: 3, health: 150 });
      const side = t.spawn(Slime, { at: { x: 4, z: 3 }, health: 150 });
      t.press('swing');
      t.step(.85);
      if (play === 'blocked') game.colliders.splice(game.colliders.indexOf(wall), 1);
      game.remove(front);
      game.remove(side);
      return { direct: front.health < front.maxHealth, side: side.health < side.maxHealth };
    });
  });
  expect(plays).toEqual([{ direct: true, side: false }, { direct: true, side: false }, { direct: true, side: true }]);
});

test('lock passes to another attacker after a win, with a back roll even without a lock', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { Spider } = await import('/src/entities/Spider.js');
    const { test: t, player: p } = game;
    t.teleport(0, 0, { facing: 0 });
    const first = t.spawn(Slime, { distance: 1.8, health: 1 });
    t.press('lock');
    if (p.combat.target !== first) return false;
    const other = t.spawn(Spider, { at: { x: 5, z: 0 } });
    t.press('swing');
    t.step(1, () => !p.isAttacking);
    const passed = first.health <= 0 && p.combat.target === other;
    t.press('lock');
    const free = !p.combat.target;
    const pos = p.object3d.position;
    const before = pos.distanceTo(other.object3d.position);
    t.press('dodge');
    t.step(.14);
    return { passed, free, escaped: p.rolling && pos.distanceTo(other.object3d.position) > before };
  });
  expect(result).toEqual({ passed: true, free: true, escaped: true });
});

test('a deflected swing cannot power the Ranger volley', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { SeasonBoss } = await import('/src/entities/SeasonBoss.js');
    const { test: t, player: p } = game;
    t.teleport(0, 0, { facing: 0 });
    p.setSubclass('ranger');
    const ward = game.add(new SeasonBoss('shadowWard', { x: 0, z: 2 }));
    t.press('swing');
    t.step(1, () => ward.lastSwing === p.swingId);
    return { connected: ward.lastSwing === p.swingId, blocked: ward.health === ward.maxHealth, volley: p.volleyTime > 0 };
  });
  expect(result).toEqual({ connected: true, blocked: true, volley: false });
});

test('aim past a blocked enemy with a bow or a spellbook', async ({ page }) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { test: t, player: p } = game;
    p.giveBow();
    t.teleport(0, 0, { facing: 0 });
    game.colliders.push({ x: 0, z: 2, halfX: .35, halfZ: .05 });
    return ['warrior', 'mage'].map(cls => {
      p.setClass(cls);
      t.face(0, 10);
      const front = t.spawn(Slime, { distance: 3, health: 150 });
      const clear = t.spawn(Slime, { at: { x: 3, z: 5.5 }, health: 150 });
      t.press(p.casts ? 'swing' : 'bow');
      t.step(.9);
      game.remove(front);
      game.remove(clear);
      return front.health === front.maxHealth && clear.health < clear.maxHealth;
    });
  });
  expect(result).toEqual([true, true]);
});

test('the editor can scrub the late-beat pose and shows the effect it plays', async ({ page }) => {
  await page.goto('/editor.html#/weapons/wooden');
  const stage = page.locator('.model-stage');
  const animation = stage.getByLabel('Animation', { exact: true });
  await expect(animation).toContainText('Crescent');
  await animation.selectOption({ label: '♪ Crescent' });
  await stage.getByRole('button', { name: 'Pause', exact: true }).click();
  await stage.getByLabel('Time in animation').fill('920');
  await expect(stage.locator('.stage-hint')).toContainText('Sweep a wider circle');
});

test('two-tap, trophy and monk finishers change how a crowd fights back', async ({ page }) => {
  await openGame(page);
  const results = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { test: t, player: p } = game;
    const play = (cls, weapon, check) => {
      t.teleport(0, 0, { facing: 0 });
      p.setClass(cls);
      p.giveWeapon(weapon);
      for (let i = 0; i < p.moves.length - 1; i++) {
        t.press('swing');
        t.step(2, () => !!p.followUp);
      }
      const front = t.spawn(Slime, { distance: 2, health: 150 });
      const side = t.spawn(Slime, { at: { x: 3.5, z: 2 }, health: 150 });
      const x = side.object3d.position.x;
      t.press('swing');
      const hit = t.step(1, () => front.health < front.maxHealth);
      t.step(.24);
      const ok = hit && check(side, x);
      game.remove(front);
      game.remove(side);
      return ok;
    };
    return {
      push: play('warrior', 'club', (m, x) => m.object3d.position.x > x),
      pull: play('warrior', 'fang', (m, x) => m.object3d.position.x < x),
      frost: play('monk', 'frostkick', m => m.frozenUntil > game.elapsed),
      dream: play('monk', 'dreamstep', () => p.counterTimer > 0 && game.slowMoTimer > 0),
    };
  });
  expect(results).toEqual({ push: true, pull: true, frost: true, dream: true });
});

test('a close lock keeps even a little slime in sight past Bobert’s shoulder', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await openGame(page, { query: '&touch' });
  const clear = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { PLAYER_RADIUS } = await import('/src/entities/Player.js');
    const { test: t, player: p, camera } = game;
    t.teleport(0, 0, { facing: 0 });
    const foe = t.spawn(Slime, { distance: 1.8 });
    t.press('lock');
    t.step(.7);
    const at = p.object3d.position, m = foe.object3d.position;
    const ray = m.clone().sub(camera.position).setY(0).normalize();
    const off = Math.abs(ray.x * (m.z - at.z) - ray.z * (m.x - at.x));
    return p.combat.target === foe && off > PLAYER_RADIUS;
  });
  expect(clear).toBe(true);
});

test('the Monk can finish a tune at range with a fire wave or an Aurora comet', async ({ page }) => {
  await openGame(page, { cls: 'monk' });
  const result = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { test: t, player: p } = game;
    const finish = (path, weapon, timed) => {
      t.teleport(-20, 30, { facing: 0 });
      p.setSubclass(path);
      p.giveWeapon(weapon);
      for (let i = 0; i < p.moves.length - 1; i++) {
        t.press('swing');
        t.step(2, () => timed ? !!p.followUp : !p.isAttacking);
      }
      const foe = t.spawn(Slime, { distance: 7, health: 150 });
      const charge = p.ultimateCharge;
      t.press('swing');
      const hit = t.step(1.1, () => foe.health < foe.maxHealth);
      game.remove(foe);
      return hit && p.ultimateCharge - charge;
    };
    const plain = finish(null, 'auroraGauntlets', false);
    const comet = finish(null, 'auroraGauntlets', true);
    const wave = finish('dragon', 'dreamstep', true);
    return { comet: plain > 0 && comet > plain, wave: !!wave && p.counterTimer > 0 };
  });
  expect(result).toEqual({ comet: true, wave: true });
});
