// The core controls, played with the real keys (see game.test in src/testing/TestDriver.js).
import { test, expect, openGame } from './helpers.js';

test('walking, running, jumping and rolling over the hills', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(() => {
    const t = game.test;
    const p = game.player.object3d.position;
    const feet = t.watchGround();
    // From low ground up a hill (the highest spot near the village, from the lowest ground 20 m off).
    let hill = null;
    for (let x = -60; x <= 60; x += 4) {
      for (let z = -60; z <= 60; z += 4) {
        if (game.isWalkable(x, z, 3) && !game.isReserved(x, z) && (!hill || game.heightAt(x, z) > hill.y)) hill = { x, z, y: game.heightAt(x, z) };
      }
    }
    let start = null;
    for (let a = 0; a < 64; a++) {
      const x = hill.x + Math.sin((a / 64) * Math.PI * 2) * 20;
      const z = hill.z + Math.cos((a / 64) * Math.PI * 2) * 20;
      if (game.isWalkable(x, z, 3) && (!start || game.heightAt(x, z) < start.y)) start = { x, z, y: game.heightAt(x, z) };
    }
    t.teleport(start.x, start.z);
    const walk = t.walkTo(hill.x, hill.z);
    const climbed = p.y - start.y;
    // Running is faster than walking (back down the hill, the way we came).
    const speed = () => Math.hypot(game.player.velocity.x, game.player.velocity.z);
    t.aimAt(start.x, start.z);
    t.hold('forward');
    t.step(0.8);
    const walked = speed();
    t.hold('dodge');
    t.step(1); // (a roll first, then running)
    const ran = speed();
    t.releaseAll();
    t.step(0.5);
    // A jump goes up and comes back down.
    const ground = p.y;
    t.press('jump');
    let top = ground;
    t.step(1.5, () => ((top = Math.max(top, p.y)), false));
    // A roll moves you along.
    const before = p.clone();
    t.hold('forward');
    t.press('dodge');
    const rolling = game.player.rolling;
    t.step(0.3);
    t.releaseAll();
    t.step(0.5);
    return { hill: hill.y - start.y, walk, climbed, walked, ran, jump: top - ground, landed: Math.abs(p.y - game.heightAt(p.x, p.z)) < 0.1, rolling, rolled: Math.hypot(p.x - before.x, p.z - before.z), feet: feet.report() };
  });
  expect(r.hill).toBeGreaterThan(1.5);
  expect(r.walk.arrived).toBe(true);
  expect(r.climbed).toBeGreaterThan(1.5);
  expect(r.ran).toBeGreaterThan(r.walked * 1.3);
  expect(r.jump).toBeGreaterThan(1);
  expect(r.landed).toBe(true);
  expect(r.rolling).toBe(true);
  expect(r.rolled).toBeGreaterThan(2);
  expect(r.feet.below, `sank into the ground at ${JSON.stringify(r.feet.at)}`).toBeLessThan(0.15);
  expect(r.feet.above, 'floated while standing').toBeLessThan(0.15);
});

test('every class beats a slime with its attack', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { CLASSES } = await import('/src/config.js');
    const t = game.test;
    const out = {};
    t.teleport(-20, 30);
    for (const id of Object.keys(CLASSES)) {
      game.player.setClass(id);
      t.step(0.5);
      const slime = t.spawn(Slime, { distance: 3, health: 9 });
      const fight = t.fight(slime, { seconds: 20 });
      out[id] = fight.beaten;
      t.step(1);
    }
    return out;
  });
  for (const [id, beaten] of Object.entries(r)) expect(beaten, `${id} beat the slime`).toBe(true);
});

test('blocking with the shield stops a monster hurting you', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test;
    const p = game.player;
    p.giveShield();
    const standNear = (shield) => {
      t.teleport(-20, 30);
      p.health = p.maxHealth;
      const slime = t.spawn(Slime, { distance: 2.5, health: 297 });
      if (shield) t.hold('shield');
      for (let i = 0; i < 60 * 8; i++) t.face(slime.object3d.position.x, slime.object3d.position.z);
      t.releaseAll();
      game.remove(slime);
      return p.maxHealth - p.health;
    };
    return { hurtWithout: standNear(false), hurtWith: standNear(true) };
  });
  expect(r.hurtWithout, 'the slime attacks when you just stand there').toBeGreaterThan(0);
  expect(r.hurtWith).toBe(0);
});

test('the bow shoots an arrow that hits', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test;
    t.teleport(-20, 30);
    game.player.giveBow();
    const slime = t.spawn(Slime, { distance: 7, health: 60 });
    slime.chaseRange = 0; // (stay put)
    t.face(slime.object3d.position.x, slime.object3d.position.z);
    t.press('bow');
    t.step(2);
    const hurt = 60 - slime.health;
    game.remove(slime);
    // A ranger can release early. The pips should light the moment an arrow can fly.
    const p = game.player;
    p.setSubclass('ranger');
    p.upgradeBow();
    t.hold('bow');
    t.step(2, () => p.drawing && p.charge >= p.drawTime);
    const ready = document.querySelectorAll('.charge-pips .on').length > 0;
    const charged = t.step(10, () => p.arrowDamage === p.maxArrowDamage);
    const full = document.querySelectorAll('.charge-pips .on').length;
    t.release('bow');
    return { hurt, ready, charged, full, pips: Math.ceil(p.maxArrowDamage / (await import('/src/config.js')).HEART) };
  });
  expect(r.hurt).toBeGreaterThan(0);
  expect(r.ready).toBe(true);
  expect(r.charged).toBe(true);
  expect(r.full).toBe(r.pips);
});

test('into the sea off the dock, and out again on a beach', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { SEA } = await import('/src/config.js');
    const t = game.test;
    const p = game.player;
    const pos = p.object3d.position;
    const dock = game.dock;
    t.teleport(dock.end - 3, dock.z);
    t.walkTo(dock.end + 6, dock.z, { seconds: 10 });
    const swam = p.swimming;
    // The nearest beach low enough to climb out on.
    let beach = null;
    for (let r = 4; r < 80 && !beach; r += 2) {
      for (let a = 0; a < 48 && !beach; a++) {
        const x = pos.x + Math.sin((a / 48) * Math.PI * 2) * r;
        const z = pos.z + Math.cos((a / 48) * Math.PI * 2) * r;
        if (game.isWalkable(x, z, 2) && !game.dock.isInside(x, z) && game.heightAt(x, z) <= SEA.level + 1) beach = { x, z };
      }
    }
    const out = t.walkTo(beach.x, beach.z, { seconds: 40, within: 1.5 });
    t.step(0.5);
    return { swam, beach, out, swimming: p.swimming, onGround: p.onGround, aboveGround: pos.y - game.heightAt(pos.x, pos.z) };
  });
  expect(r.swam).toBe(true);
  expect(r.out.arrived, JSON.stringify(r)).toBe(true);
  expect(r.swimming).toBe(false);
  expect(Math.abs(r.aboveGround)).toBeLessThan(0.15);
});

test('building the boat, sailing off and getting out again', async ({ page }) => {
  await openGame(page, { checkpoint: 'boat' });
  const r = await page.evaluate(() => {
    const t = game.test;
    const p = game.player;
    const boat = game.boat;
    t.press('interact'); // build it
    t.step(0.2);
    const built = boat.built;
    t.press('interact'); // get in
    t.step(0.2);
    const boarded = p.boat === boat;
    // Sail straight out to sea for a while.
    const start = boat.object3d.position.clone();
    const away = { x: start.x + 60, z: start.z };
    t.walkTo(away.x, away.z, { seconds: 8, within: 3 });
    const sailed = boat.object3d.position.distanceTo(start);
    // Back to the dock and out.
    t.walkTo(game.dock.end + 2, game.dock.z, { seconds: 30, within: 3 });
    t.press('interact');
    t.step(0.5);
    const pos = p.object3d.position;
    return { built, boarded, sailed, inBoat: !!p.boat, onLand: game.isWalkable(pos.x, pos.z), aboveGround: pos.y - game.heightAt(pos.x, pos.z) };
  });
  expect(r.built).toBe(true);
  expect(r.boarded).toBe(true);
  expect(r.sailed).toBeGreaterThan(15);
  expect(r.inBoat).toBe(false);
  expect(r.onLand).toBe(true);
  expect(Math.abs(r.aboveGround)).toBeLessThan(0.15);
});

test('knocked out, then back at the save crystal with full health', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test;
    const p = game.player;
    t.teleport(-20, 30);
    p.health = 3;
    const slime = t.spawn(Slime, { distance: 2, health: 297 });
    // With retreats between attacks, a splash aimed from outside its own
    // radius can leave a stationary player healing faster than the foe hits.
    const knockedOut = t.step(10, () => p.dead);
    game.remove(slime);
    const back = t.step(10, () => !p.dead);
    t.step(0.5);
    const pos = p.object3d.position;
    return { knockedOut, back, health: p.health, maxHealth: p.maxHealth, atSpawn: pos.distanceTo(p.spawn) < 1.5, aboveGround: pos.y - game.heightAt(pos.x, pos.z) };
  });
  expect(r.knockedOut).toBe(true);
  expect(r.back).toBe(true);
  expect(r.health).toBe(r.maxHealth);
  expect(r.atSpawn).toBe(true);
  expect(Math.abs(r.aboveGround)).toBeLessThan(0.15);
});

test('levelling up: the menu opens, a boost is picked, and the game goes on', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    const p = game.player;
    p.addXp(p.xpToNext - p.xp);
    game.test.step(2); // (the celebration, then the menu)
  });
  await expect(page.locator('.level-up')).toBeVisible();
  await page.locator('.level-up button[data-slot="1"]').click();
  const r = await page.evaluate(() => {
    game.test.step(0.5);
    const p = game.player;
    return { level: p.level, pick: p.levelPicks[2], uiOpen: game.isUiOpen() };
  });
  expect(r).toEqual({ level: 2, pick: 1, uiOpen: false });
  // Passing the old cap still earns a choice and progress toward the next level.
  const beyond = await page.evaluate(async () => {
    const { xpForNext } = await import('/src/leveling.js');
    const p = game.player;
    for (let l = p.level; l <= 10; l++) p.addXp(xpForNext(l));
    for (let i = 0; i < 10 && p.pendingLevel; i++) {
      game.test.step(1.1);
      game.test.closeMenus();
    }
    p.addXp(1);
    return { grew: p.level > 10, picked: p.levelPicks[11] !== undefined, earning: p.xp > 0 && p.xpToNext > p.xp };
  });
  expect(beyond).toEqual({ grew: true, picked: true, earning: true });
});

test('on a phone: walk, talk, tap through dialogue and lose focus while attacking', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page, { query: '&touch' });
  const step = (s) => page.evaluate((s) => game.test.step(s), s);
  const where = () => page.evaluate(() => ({ x: game.player.object3d.position.x, z: game.player.object3d.position.z }));
  await page.evaluate(() => game.test.closeMenus());
  await step(0.5);
  // Push the stick up (forward) with a finger, then let go.
  const stick = await page.locator('.touch-controls .stick').boundingBox();
  const cx = stick.x + stick.width / 2;
  const cy = stick.y + stick.height / 2;
  const start = await where();
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx, cy - 40);
  await step(1);
  const pushed = await where();
  await page.mouse.up();
  await step(0.4);
  const letGo = await where();
  await step(0.6);
  const after = await where();
  const moved = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  expect(moved(start, pushed), 'the stick walks').toBeGreaterThan(1.5);
  expect(moved(letGo, after), 'and stops when you let go').toBeLessThan(0.1);
  // Walk up to the merchant, tap Use, and tap through what he says.
  await page.evaluate(() => {
    const t = game.test;
    const m = t.find('Merchant').object3d.position;
    t.hopNear(m, 2.5);
    t.walkTo(m.x, m.z, { within: 1.6 });
    t.face(m.x, m.z);
    t.step(0.2);
  });
  await page.locator('.touch-controls .talk').click();
  await step(0.3);
  await expect(page.locator('.dialog-name')).toHaveText('Merchant');
  for (let i = 0; i < 40 && (await page.evaluate(() => game.dialog.isOpen)); i++) {
    await page.locator('.dialog').click();
    await step(0.1);
  }
  expect(await page.evaluate(() => game.dialog.isOpen), 'tapping reads through to the end').toBe(false);

  await test.step('one finger looks around, two zoom or recenter without attacking', async () => {
    const cdp = await page.context().newCDPSession(page);
    const touch = (type, ...points) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: points.map(([x, y = 390], id) => ({ x, y, id })),
    });
    const view = () => page.evaluate(() => {
      const { yaw, distance } = game.cameraRig;
      const behind = Math.cos(yaw - game.player.model.root.rotation.y - Math.PI);
      return { yaw, distance, behind, swings: game.player.swingId };
    });
    const before = await view();
    const thumb = [cx, cy - 40];
    await touch('touchStart', thumb, [130]);
    await touch('touchMove', thumb, [260]);
    await step();
    expect(await page.evaluate(() => game.input.held('forward'))).toBe(true);
    await touch('touchEnd');
    await step(0.3);
    const turned = await view();
    expect(turned.yaw).not.toBeCloseTo(before.yaw);
    expect(turned.distance).toBeCloseTo(before.distance);

    // The first finger stays still throughout, but must never count as a sword tap.
    await touch('touchStart', [130], [230]);
    await touch('touchMove', [130], [310]);
    await step();
    expect((await view()).distance).toBeLessThan(turned.distance);
    await touch('touchMove', [130], [230]);
    await touch('touchEnd');
    await step(0.3);
    const pinched = await view();
    expect(pinched.distance).toBeCloseTo(turned.distance);
    expect(pinched.yaw).toBeCloseTo(turned.yaw);
    expect(pinched.swings).toBe(before.swings);

    // Pause with fingers still down. After resuming, only a fresh gesture should move the camera.
    await touch('touchStart', [130], [230]);
    await page.keyboard.press('Escape');
    await step();
    await expect(page.locator('.pause')).toBeVisible();
    await page.keyboard.press('Escape');
    await step(0.1);
    await touch('touchMove', [130], [310]);
    await touch('touchEnd');
    await step();
    expect((await view()).distance).toBeCloseTo(pinched.distance);

    await touch('touchStart', [130], [230]);
    await touch('touchEnd');
    await step(1);
    const centered = await view();
    expect(centered.behind).toBeCloseTo(1);
    expect(centered.swings).toBe(before.swings);
    await touch('touchStart', [130]);
    await touch('touchEnd');
    await step();
    expect((await view()).swings).toBeGreaterThan(centered.swings);
    await cdp.detach();
  });

  await test.step('losing focus releases a held touch attack', async () => {
    const swing = page.locator('.touch-buttons .attack');
    await swing.hover();
    await page.mouse.down();
    await expect(swing).toHaveClass(/down/);
    await page.evaluate(() => window.dispatchEvent(new Event('blur')));
    await expect(swing).not.toHaveClass(/down/, { timeout: 1500 });
    await page.mouse.up();
  });
});

test('looking around and switching windows never leave a click or movement queued', async ({ page }) => {
  await openGame(page);
  // Interrupt the first music download. A transient error should recover
  // without leaving the village or toggling music a second time.
  let attempts = 0;
  await page.route('**/music/*.m4a', route => ++attempts === 1
    ? route.fulfill({ contentType: 'audio/mp4', body: 'incomplete' })
    : route.continue());
  await page.mouse.move(460, 350);
  await page.mouse.down();
  await page.mouse.move(540, 350);
  await page.mouse.move(460, 350);
  await page.mouse.up();
  const clicked = await page.evaluate(() => game.input.clicked);
  await page.mouse.down();
  await page.keyboard.down('KeyW');
  const stuck = await page.evaluate(() => {
    window.dispatchEvent(new Event('blur'));
    return game.input.drag.active || game.input.held('forward') || game.input.hit('forward');
  });
  await page.mouse.up();
  await page.keyboard.up('KeyW');
  await page.waitForFunction(() => game.sound.ctx?.state === 'running');
  const paused = await page.evaluate(() => {
    const t = game.test;
    t.frame(); // switching windows opens the pause menu
    const at = game.elapsed;
    t.step(2);
    const stopped = game.pauseMenu.isOpen && at === game.elapsed;
    const track = game.music.track;
    document.querySelector('.pause [data-choice="music"]').click();
    t.step(.1);
    const quiet = !!track && !game.music.track;
    document.querySelector('.pause [data-choice="music"]').click();
    t.step(.1);
    const music = quiet && game.music.track === track && at === game.elapsed;
    t.pressKey('Escape');
    t.step(0.2);
    return { stopped, music, resumed: !game.isUiOpen() && game.elapsed > at };
  });
  expect({ clicked, stuck, ...paused }).toEqual({ clicked: false, stuck: false, stopped: true, music: true, resumed: true });
  await page.evaluate(async () => {
    await Promise.all(game.music.loading.values());
    game.test.step(10);
    await Promise.all(game.music.loading.values());
  });
  expect(attempts, 'retry the interrupted track').toBeGreaterThan(1);

  await test.step('a hit pause ends on time and can be switched off without leaving the fight', async () => {
    const strike = (counter = false) => page.evaluate(async counter => {
      const { Spider } = await import('/src/entities/Spider.js');
      const t = game.test;
      t.closeMenus();
      t.teleport(-20, 30);
      const spider = t.spawn(Spider, { distance: 1.7 });
      const health = spider.health;
      if (counter) game.player.perfectDodge(game);
      t.press('swing');
      const hit = t.step(1, () => spider.health < health);
      const shock = game.cameraRig.shakeAmount > .001;
      const stopped = game.hitStopTimer > 0;
      // At a lower frame rate the last bit of a hit pause can finish partway
      // through a frame. The rest of that frame still belongs to the player.
      if (game.hitStopTimer > .03) t.step(1, () => game.hitStopTimer <= .03);
      const remaining = game.hitStopTimer ?? 0;
      const at = game.elapsed, slowAt = game.slowMoTimer;
      game.advance(.05);
      const keptTime = counter
        ? game.slowMoTimer < slowAt && game.elapsed - at < .05 - remaining
        : game.elapsed - at >= .05 - remaining - .0001;
      if (game.monsters.includes(spider)) game.remove(spider);
      t.step(1);
      return { hit, shock, stopped, keptTime };
    }, counter);
    expect.soft(await strike()).toEqual({ hit: true, shock: true, stopped: true, keptTime: true });
    expect.soft(await strike(true), 'a counter stays in slow motion after impact').toMatchObject({ hit: true, stopped: true, keptTime: true });
    const toggle = async choice => {
      const button = page.locator(`.pause [data-choice="${choice}"]`);
      expect(await button.count(), choice).toBe(1);
      await button.click();
      await page.evaluate(() => game.test.frame());
    };
    const escape = () => page.evaluate(() => game.test.pressKey('Escape'));
    // A touch display can have a mouse as its primary pointer and no on-screen stick.
    const cdp = await page.context().newCDPSession(page);
    const pinch = (type, x) => cdp.send('Input.dispatchTouchEvent', {
      type, touchPoints: x ? [{ x: 240, y: 300, id: 0 }, { x, y: 300, id: 1 }] : [],
    });
    await pinch('touchStart', 380);
    await pinch('touchMove', 440);
    const zoom = await page.evaluate(() => {
      // The normal loop records times after drawing. Supply a slow interval
      // right before Escape, without stalling the browser to manufacture it.
      game.test.frame();
      game.meter.frame(game, 10);
      game.meter.frame(game, 30);
      return game.cameraRig.distance;
    });
    await page.keyboard.press('Escape');
    const time = await page.evaluate(() => {
      game.test.frame();
      game.meter.frame(game, 130);
      return game.elapsed;
    });
    await toggle('performance');
    expect.soft(await page.locator('.timings').innerText(), 'catch the hitch just before Pause').toContain('1 over 50 ms');
    await toggle('motion');
    await toggle('impact');
    await toggle('meter');
    await expect(page.locator('.pause [data-choice="meter"]')).toContainText('FPS');
    await escape();
    await expect(page.locator('.pause [data-choice="performance"]')).toBeFocused();
    expect(await page.evaluate(() => game.elapsed)).toBe(time);
    await escape();
    await pinch('touchMove', 510);
    await pinch('touchEnd');
    await cdp.detach();
    await page.evaluate(() => game.test.frame());
    expect.soft(await page.evaluate(() => game.cameraRig.distance), 'pause cancels the pinch').toBeCloseTo(zoom);
    expect(await strike()).toMatchObject({ hit: true, shock: false, stopped: false });
  });
});

test('on a phone: one active quest after loading, pause releases the stick, and swiping in the bag never equips', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page, { checkpoint: 'boat', query: '&touch' });
  const frame = () => page.evaluate(() => game.test.frame());
  const click = async (selector) => {
    await page.locator(selector).click();
    await frame();
  };
  const quests = page.locator('.quest-entry:visible');
  expect.soft(await quests.count(), 'completed quests stay out of the way').toBe(1);
  const hud = await page.locator('.hearts').boundingBox();
  const tracker = await page.locator('.quests').boundingBox();
  expect.soft(hud.x + hud.width, 'the tracker leaves health visible').toBeLessThan(tracker.x);
  // Pause with a second finger while still walking, then let go.
  const stick = await page.locator('.stick').boundingBox();
  await page.mouse.move(stick.x + stick.width / 2, stick.y + 12);
  await page.mouse.down();
  await frame();
  await page.keyboard.press('Escape');
  await frame();
  expect.soft(await page.evaluate(() => game.input.held('forward')), 'pause lets go of the stick').toBe(false);
  await page.mouse.up();
  await page.setViewportSize({ width: 844, height: 390 });
  await click('.pause [data-choice="weapons"]');
  const bag = page.locator('.shop:visible');
  const before = await page.evaluate(() => game.player.weapon.id);
  await expect(bag.locator('.aurora')).toContainText('The Hush');
  await expect(bag.locator('.aurora button')).toHaveCount(0);
  const button = bag.locator('.buy:enabled').last();
  await button.scrollIntoViewIfNeeded();
  await button.hover();
  await page.mouse.down();
  await frame();
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await frame();
  expect(await page.evaluate(() => game.player.weapon.id), 'dragging off a button cancels the tap').toBe(before);
  await button.click();
  await frame();
  expect(await page.evaluate(() => game.player.weapon.id)).not.toBe(before);
  await click('.shop:visible [data-close]');
  // Trying to change a binding without a physical keyboard must still let us leave.
  await click('.pause [data-choice="controls"]');
  await frame(); // controls render on the first frame of the open menu
  await click('.controls-menu [data-action="jump"]');
  await click('.controls-menu [data-close]');
  expect(await page.locator('.pause').isVisible(), 'Done returns to pause even when waiting for a key').toBe(true);
  await click('.pause [data-choice="resume"]');
  await frame();
  expect(await page.evaluate(() => game.isUiOpen())).toBe(false);
});

test('a stationary two-finger press still centers the camera on a slow frame', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page, { query: '&touch' });
  const before = await page.evaluate(() => {
    game.test.closeMenus();
    game.test.hold('camLeft');
    game.test.step(.5);
    game.test.releaseAll();
    return game.player.swingId;
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', {
    type: 'touchStart', touchPoints: [{ x: 130, y: 390, id: 0 }, { x: 230, y: 390, id: 1 }],
  });
  // Deliberately exceed the single-finger hold threshold without moving either finger.
  await page.waitForTimeout(350);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const after = await page.evaluate(() => {
    game.test.step(1);
    return { behind: Math.cos(game.cameraRig.yaw - game.player.model.root.rotation.y - Math.PI), swing: game.player.swingId };
  });
  expect(after.behind).toBeCloseTo(1);
  expect(after.swing).toBe(before);
});
