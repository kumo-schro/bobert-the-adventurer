// A brand new adventure, the way a new player starts one: the title screen, picking a class,
// how Bobert looks, the intro in Tulane, then home, with the merchant's quest to do.
import { test, expect } from './helpers.js';

// (One class: the others start the same way, and they each play part of the story in story.spec.js.)
const cls = 'mage';
test(`a new adventure as a ${cls}: title, class, look, intro, then home`, async ({ page }) => {
  await page.goto('/?test');
  await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
  const step = (s) => page.evaluate((s) => game.test.step(s), s);
  await step(0.5);
  // The title screen: the world behind it is there to see.
  const title = await page.evaluate(() => {
    game.test.render();
    return game.test.brokenPositions();
  });
  expect(title).toEqual([]);
  await page.locator('[data-choice="new"]').click();
  await step(0.5);
  // Tab through the classes and try on the mage with the keyboard.
  const classes = page.locator('.class-card');
  for (let i = 0, count = await classes.count(); i < count; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement.dataset.class) === cls) break;
  }
  await page.keyboard.press('Space');
  await step(0.2);
  await expect(page.locator('.class-card.chosen')).toBeFocused();
  await page.keyboard.press('Enter');
  await step(0.5);
  const customizer = page.locator('.customizer');
  await customizer.locator('[data-part="hairStyle"][data-value="curly"]').click();
  await customizer.locator('[data-gear]').click();
  await step(.2);
  const preview = await page.evaluate(() => {
    game.test.render();
    return [game.customizer.showGear, game.player.model.hairStyle, game.player.hat?.visible];
  });
  expect(preview).toEqual([true, 'curly', true]);
  await customizer.locator('[data-done]').click();
  await step(0.5);
  const r = await page.evaluate(() => {
    const t = game.test;
    const started = game.intro.playing;
    // The intro plays to the end (clicking through what the soldiers say at the end of it).
    for (let i = 0; i < 180 && game.intro.playing; i++) {
      t.step(1);
      if (game.dialog.isOpen) t.closeDialog();
    }
    const finished = !game.intro.playing;
    const broken = t.brokenPositions();
    t.step(2);
    t.closeMenus(); // (a tip or two)
    t.render();
    const off = t.offGround(); // everything at home stands on the ground
    const p = game.player;
    const pos = p.object3d.position;
    // Walk straight ahead to the merchant the soldiers pointed us toward.
    // The last shot of the intro used to face away from the first quest.
    const target = game.quests.main.giver;
    t.hold('forward');
    const found = t.step(4, () => !game.dialog.promptEl.classList.contains('hidden') &&
      game.dialog.promptLabel.textContent.includes(target.name));
    t.release('forward');
    t.step(.2);
    const walk = t.walkTo(pos.x + 6, pos.z + 6, { seconds: 6 });
    return {
      cls: p.class, found,
      broken,
      off,
      started,
      finished,
      home: game.terrain.isInside(pos.x, pos.z),
      onGround: Math.abs(pos.y - game.heightAt(pos.x, pos.z)) < 0.15,
      walk,
      lines: t.whatNext().lines.map((l) => l.objective),
    };
  });
  expect(r.cls).toBe(cls);
  expect(r.broken).toEqual([]);
  expect(r.off, 'everything at home stands on the ground').toEqual([]);
  expect(r.started, 'the intro played').toBe(true);
  expect(r.finished, 'the intro ended').toBe(true);
  expect(r.home).toBe(true);
  expect(r.onGround).toBe(true);
  expect(r.found, 'the first quest is straight ahead').toBe(true);
  expect(r.walk.arrived, JSON.stringify(r.walk)).toBe(true);
  expect(r.lines).toContain('Talk to the merchant at the market stall');
});
