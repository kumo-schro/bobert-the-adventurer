import { test, expect, openGame } from './helpers.js';

test('laptop keys cover combat and camera, trackpad taps stay steady and dragging never attacks', async ({ page }) => {
  await openGame(page);
  const frame = () => page.evaluate(() => game.test.frame());
  const controls = await page.evaluate(() => {
    const { input, test: t, player } = game;
    const key = id => input.bindings[id]?.[0];
    const attack = code => {
      t.pressKey(code);
      const hit = player.isAttacking;
      t.step(1);
      return hit;
    };
    const yaw = game.cameraRig.yaw, zoom = game.cameraRig.distance;
    t.hold('camLeft');
    t.hold('zoomIn');
    t.step(.25);
    t.release('camLeft');
    t.release('zoomIn');
    return { preset: input.preset, laptop: attack('KeyH'), classic: attack('Enter'),
      turned: game.cameraRig.yaw !== yaw, zoomed: game.cameraRig.distance < zoom,
      shortcuts: ['lock', 'cycleTarget', 'quickPrev', 'quickNext', 'ultimate'].map(key) };
  });
  expect.soft(controls).toMatchObject({ preset: 'Laptop', laptop: true, classic: true, turned: true, zoomed: true,
    shortcuts: ['KeyV', 'KeyX', 'Digit1', 'Digit2', 'KeyU'] });

  const yaw = await page.evaluate(() => game.cameraRig.yaw);
  await page.mouse.move(526, 372);
  await page.mouse.down();
  await page.mouse.move(528, 375);
  await page.mouse.up();
  await frame();
  expect(await page.evaluate(() => game.cameraRig.yaw)).toBe(yaw);
  expect(await page.evaluate(() => game.player.isAttacking)).toBe(true);
  await page.evaluate(() => game.test.step(1));
  await page.mouse.down();
  await page.mouse.move(625, 370);
  await page.mouse.up();
  await frame();
  expect(await page.evaluate(() => game.cameraRig.yaw)).not.toBe(yaw);
  expect(await page.evaluate(() => game.player.isAttacking)).toBe(false);
});

test('old controls keep their shortcuts and each layout remembers its own changes', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('bobert-controls-v2', JSON.stringify({ jump: ['KeyV'], eat: ['Digit1'] })));
  await openGame(page);
  const frame = () => page.evaluate(() => game.test.frame());
  const click = async selector => {
    await page.locator('.controls-menu ' + selector).click();
    await frame();
  };
  const saved = await page.evaluate(() => {
    const { bindings, preset } = game.input;
    const keys = Object.values(bindings).flat();
    return { preset, jump: bindings.jump, eat: bindings.eat,
      unique: keys.length === new Set(keys).size && Object.values(bindings).every(list => list.length > 0) };
  });
  expect(saved).toEqual({ preset: 'Classic', jump: ['KeyV'], eat: ['Digit1'], unique: true });
  await page.keyboard.press('Control');
  await frame();
  await click('[data-preset="Laptop"]');
  await click('[data-action="jump"]');
  await page.keyboard.press('v');
  await frame();
  expect(await page.evaluate(() => game.input.bindings.lock)).toEqual(['Space']);
  await click('[data-preset="Classic"]');
  expect(await page.evaluate(() => game.input.bindings.eat)).toEqual(['Digit1']);
  await click('[data-preset="Laptop"]');
  await click('[data-close]');
  await page.reload();
  await page.waitForFunction(() => !!window.game?.test);
  expect(await page.evaluate(() => [game.input.preset, game.input.bindings.jump, game.input.bindings.lock]))
    .toEqual(['Laptop', ['KeyV'], ['Space']]);
});

test('a standard gamepad moves, attacks and pauses without carrying held buttons back into play', async ({ page }) => {
  await page.addInitScript(() => {
    window.pad = { index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, () => ({ pressed: false })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [window.pad] });
  });
  await openGame(page);
  const result = await page.evaluate(() => {
    const { test: t, player, input, cameraRig } = game;
    const start = player.object3d.position.clone(), yaw = cameraRig.yaw;
    pad.axes = [.5, -.7, .7, 0];
    t.step(.3);
    const moved = player.object3d.position.distanceTo(start) > .1;
    const looked = yaw !== cameraRig.yaw;
    pad.axes = [0, 0, .05, 0];
    pad.buttons[2].pressed = true;
    t.frame();
    const attack = player.isAttacking;
    pad.buttons[9].pressed = true;
    t.frame();
    const paused = game.pauseMenu.isOpen;
    pad.buttons[9].pressed = false;
    t.frame();
    pad.buttons[9].pressed = true;
    t.frame();
    pad.buttons[9].pressed = false;
    t.frame();
    const resumed = !game.isUiOpen() && !input.held('swing') && !input.axisOf('camRight', 'camLeft');
    pad.buttons[2].pressed = false;
    pad.axes[0] = 1;
    t.frame();
    const steering = input.axisOf('left', 'right') > 0;
    window.pad = null;
    t.frame();
    return { moved, looked, attack, paused, resumed, steering, disconnected: !input.axisOf('left', 'right') };
  });
  expect(result).toEqual({ moved: true, looked: true, attack: true, paused: true, resumed: true, steering: true, disconnected: true });
  for (const button of [0, 1]) {
    expect(await page.evaluate(async button => {
      const { openCredits } = await import('/src/ui/Credits.js');
      openCredits(game, false);
      window.pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
        buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === button })) };
      window.dispatchEvent(new Event('gamepadconnected'));
      game.test.frame();
      return !document.querySelector('dialog[open]');
    }, button)).toBe(true);
    await expect(page.locator('.season-credits')).toHaveCount(0);
  }
});

test('touch combat shortcuts fit on small screens, releasing the stick leaves held keyboard keys alone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openGame(page, { checkpoint: 'boat', query: '&touch' });
  const frame = () => page.evaluate(() => game.test.frame());
  const stick = await page.locator('.stick').boundingBox();
  await page.keyboard.down('w');
  await page.mouse.move(stick.x + stick.width / 2, stick.y + 8);
  await page.mouse.down();
  await frame();
  await page.mouse.up();
  expect.soft(await page.evaluate(() => game.input.held('forward'))).toBe(true);
  await page.keyboard.up('w');
  for (const [width, height] of [[320, 568], [844, 390], [1024, 768]]) {
    await page.setViewportSize({ width, height });
    await frame();
    const missing = await page.evaluate(() => {
      return ['lock', 'quickPrev', 'quickNext', 'ultimate', 'swing', 'jump', 'dodge'].filter(action => {
        const el = document.querySelector(`.touch-controls [data-action="${action}"]`);
        if (!el) return true;
        const r = el.getBoundingClientRect();
        return r.width < 38 || r.height < 38 || !el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
    });
    expect(missing).toEqual([]);
  }
});

test('pause shows current shortcuts and holding Enter to resume cannot keep attacking', async ({ page }) => {
  await openGame(page);
  await page.evaluate(() => {
    game.input.rebind('lock', 'KeyY');
    game.test.pressKey('Escape');
  });
  const help = page.locator('.pause-help li');
  await page.keyboard.press('Tab');
  await page.keyboard.down('Enter');
  await page.evaluate(() => game.test.frame());
  await page.keyboard.down('Enter'); // simulated auto-repeat as the menu closes
  await page.evaluate(() => game.test.frame());
  await page.keyboard.up('Enter');
  expect.soft(await page.evaluate(() => game.player.isAttacking || game.isUiOpen())).toBe(false);
  await page.evaluate(() => game.test.pressKey('Escape'));
  const shortcuts = page.getByRole('button', { name: 'How to play' });
  await expect(shortcuts).toBeVisible();
  await shortcuts.click();
  await page.evaluate(() => game.test.frame());
  await expect(help.first()).toBeVisible();
  expect(await help.filter({ hasText: 'Lock' }).locator('kbd').allTextContents()).toContain('Y');
  expect(await help.filter({ hasText: 'Zoom' }).locator('kbd').allTextContents()).toEqual(['-', '=']);
  await page.evaluate(() => game.test.pressKey('Escape'));
  await expect(shortcuts).toBeFocused();
  await expect(help.first()).toBeHidden();
});

test('Tab and Enter select shop items beyond the number keys', async ({ page }) => {
  await openGame(page);
  await page.evaluate(async () => {
    const { Shop } = await import('/src/ui/Shop.js');
    let lastBought = false;
    const shop = game.add(new Shop({
      title: 'Market', greeting: 'Welcome',
      items: () => Array.from({ length: 12 }, (_, i) => ({
        name: 'Item ' + i, icon: '', description: '', price: 0,
        owned: i === 11 && lastBought,
        buy: () => { if (i === 11) lastBought = true; }, bought: 'Selected item ' + i,
      })),
    }));
    shop.open();
    game.test.frame();
  });
  for (let i = 0; i < 11; i++) await page.keyboard.press('Tab');
  expect(await page.evaluate(() => document.activeElement.dataset.index)).toBe('10');
  await page.keyboard.press('Enter');
  await page.evaluate(() => game.test.frame());
  await expect(page.locator('.shop:not(.hidden) .modal-message')).toHaveText('Selected item 10');
  await expect(page.locator('.shop:not(.hidden) [data-index="10"]')).toBeFocused();
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.evaluate(() => game.test.frame());
  await expect(page.locator('.shop:not(.hidden) [data-close]')).toBeFocused();
});

test('a nearby villager cannot steal the tracked merchant prompt as Bobert approaches', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const t = game.test;
    const merchant = game.quests.main.giver;
    const spot = merchant.object3d.position;
    t.walkTo(spot.x, spot.z, { within: 2.7 });
    // Put a passer-by closer than the tracked merchant even though the
    // side quest givers have moved out of the village.
    const { Npc } = await import('/src/entities/Npc.js');
    const { LOOKS } = await import('/src/models/people.js');
    const p = game.player.object3d.position;
    game.add(new Npc({ name: 'Neighbor', look: LOOKS.villager, position: { x: p.x + 1.8, z: p.z } }));
    t.step(.2);
    const shown = game.dialog.promptLabel.textContent;
    t.press('interact');
    return { shown, speaker: game.dialog.focus?.name };
  })).toEqual({ shown: 'Talk to Merchant', speaker: 'Merchant' });
});
