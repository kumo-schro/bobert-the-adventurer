import { test, expect, openGame } from './helpers.js';

test('Finn’s crystal unlocks sailing, but the jungle still needs the first crossing', async ({ page }) => {
  await openGame(page, { checkpoint: 'crystal-done', cls: 'mage', query: '&touch' });
  const trip = await page.evaluate(() => {
    const { test: t, dock, boat, player: p } = game;
    t.teleport(dock.end - 1, dock.z, { facing: Math.PI / 2 });
    const coins = p.coins;
    t.press('interact');
    t.press('interact');
    const aboard = p.boat === boat && p.coins < coins;
    if (!aboard) return { aboard };
    p.addBuff(game, 'luckyTail');
    const full = p.buffs.luckyTail;
    t.walkTo(dock.end + 28, dock.z + 9, { run: true, within: 2 });
    t.press('interact');
    const choices = boat.menu.items();
    const gated = boat.menu.isOpen && !choices.some(c => /jungle|fire island/i.test(c.name));
    const pricePaid = p.coins;
    const stop = boat.object3d.position.clone();
    const remaining = p.buffs.luckyTail;
    t.step(1);
    const timed = remaining < full && remaining === p.buffs.luckyTail;
    const moored = stop.x === boat.object3d.position.x && stop.z === boat.object3d.position.z;
    t.pressKey('Digit' + (1 + choices.findIndex(c => c.name.includes('swim'))));
    t.step(.4);
    const swam = p.swimming && !p.boat;
    t.teleport(dock.end - 1, dock.z);
    t.press('interact'); // call it back
    t.press('interact');
    const recalled = p.boat === boat && p.coins === pricePaid;
    return { aboard, gated, moored, swam, recalled, timed };
  });
  expect(trip).toEqual({ aboard: true, gated: true, moored: true, swam: true, recalled: true, timed: true });
  const wave = page.getByRole('button', { name: 'Bow wave' });
  await expect(page.getByRole('button', { name: 'Brace' })).toBeVisible();
  await wave.click();
  expect(await page.evaluate(() => {
    game.test.step(.1);
    return game.boat.surf.waveCooldown > 0;
  })).toBe(true);
  await page.evaluate(() => game.test.press('interact'));
  await expect(page.getByRole('button', { name: 'Attack', exact: true })).toBeVisible();
});

test('at sea the crew can send a wave, brace on the flash, or steer out of danger', async ({ page }) => {
  await openGame(page, { checkpoint: 'boat', cls: 'monk' });
  const fight = await page.evaluate(async () => {
    const { Shark } = await import('/src/entities/Shark.js');
    const { Eel } = await import('/src/entities/Eel.js');
    const { test: t, boat, player: p } = game;
    t.press('interact');
    t.press('interact');
    boat.sailTo(game, 330, 170);
    const shark = t.spawn(Shark, { distance: 7, health: 100 });
    const boss = t.spawn(Eel, { distance: 10, kind: 'serpent' });
    const hp = p.health;
    t.press('swing');
    const wave = t.step(.6, () => shark.health < shark.maxHealth);
    const hurt = shark.health;
    const cue = t.step(2, () => game.statusBar.shield.el.classList.contains('hot'));
    // The guard is the standard controller's left bumper, even without a shield.
    const pad = { connected: true, mapping: 'standard', axes: [0, 0, 0, 0],
      buttons: Array.from({ length: 17 }, (_, i) => ({ pressed: i === 4 })) };
    Object.defineProperty(navigator, 'getGamepads', { value: () => [pad] });
    window.dispatchEvent(new Event('gamepadconnected'));
    t.frame();
    pad.buttons[4].pressed = false;
    t.step(.6);
    const reflected = p.health === hp && shark.health < hurt && boat.surf.boost > 0;
    const bossSafe = boss.health === boss.maxHealth;
    boat.sailTo(game, 300, 190);
    t.spawn(Eel, { distance: 4 });
    const danger = t.step(3, () => p.health < hp);
    const after = p.health;
    const secondCue = t.step(6, () => boat.surf.ready);
    t.hold('forward');
    t.hold('dodge');
    t.step(1);
    const escaped = secondCue && p.health >= after && boat.object3d.position.z > 195;
    return { wave, cue, reflected, bossSafe, danger, escaped };
  });
  expect(fight).toEqual({ wave: true, cue: true, reflected: true, bossSafe: true, danger: true, escaped: true });
});
