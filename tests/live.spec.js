// The website itself (a production build: no cheats, no test driver): it loads, and a new
// adventure starts and plays. npm run check:build runs it on a fresh build before deploying;
// npm run check:live runs it on the real site after.
import { test, expect } from './helpers.js';

test('the game loads and a new adventure starts', async ({ page }) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 400 }); // (drawing without a graphics card is slow)
  await page.goto('/');
  await expect(page.locator('#loading')).toHaveCount(0, { timeout: 60_000 }); // the world is built
  await expect(page.locator('#app canvas')).toBeVisible();
  await expect(page.locator('.title a[href="/editor.html"]')).toBeVisible();
  // (force: the menus pop in with a little animation, which takes a while to settle here)
  await page.locator('[data-choice="new"]').click();
  await page.locator('.class-card[data-class="warrior"]').click();
  await page.locator('.class-picker [data-done], [data-done]').filter({ visible: true }).first().click();
  await expect(page.locator('.customizer')).toBeVisible();
  await page.locator('.customizer [data-done]').click(); // how Bobert looks
  await expect(page.locator('body')).toHaveClass(/in-cutscene/, { timeout: 15_000 }); // the intro
  await expect(async () => {
    // Skip it (once it lets you). Only while it's still playing: a press after it ends pauses the game.
    if (await page.locator('body.in-cutscene').count()) await page.keyboard.press('Escape');
    await expect(page.locator('body')).not.toHaveClass(/in-cutscene/, { timeout: 1000 });
  }).toPass({ timeout: 30_000 });
  // (A press that landed just as the intro ended opens the pause menu: close it again.)
  const pause = page.locator('.pause:not(.hidden)');
  await page.waitForTimeout(300);
  if (await pause.count()) {
    await page.keyboard.press('Escape');
    await expect(pause).toHaveCount(0);
  }
  await expect(page.locator('.quest-objective').first()).toContainText('merchant', { timeout: 15_000 });
  // Walk to the merchant with the keyboard, following the quest arrow, and talk to him.
  await page.locator('#app canvas').click({ position: { x: 10, y: 10 } });
  const held = new Set();
  const hold = async (keys) => {
    for (const k of held) if (!keys.includes(k)) await page.keyboard.up(k), held.delete(k);
    for (const k of keys) if (!held.has(k)) await page.keyboard.down(k), held.add(k);
  };
  const deadline = Date.now() + 40_000;
  let reached = false;
  while (Date.now() < deadline && !reached) {
    const way = await page.evaluate(() => {
      const turn = /rotate\(([-\d.e]+)rad\)/.exec(document.querySelector('.quest-arrow')?.style.transform ?? '');
      return { angle: turn ? +turn[1] : 0, distance: document.querySelector('.quest-distance')?.textContent, prompt: !document.querySelector('.prompt')?.classList.contains('hidden') };
    });
    if (way.prompt && /Merchant|merchant/.test(await page.locator('.prompt').textContent())) reached = true;
    else {
      const keys = [];
      if (Math.cos(way.angle) > 0.38) keys.push('KeyW');
      if (Math.cos(way.angle) < -0.38) keys.push('KeyS');
      if (Math.sin(way.angle) > 0.38) keys.push('KeyD');
      if (Math.sin(way.angle) < -0.38) keys.push('KeyA');
      await hold(keys);
      await page.waitForTimeout(100);
    }
  }
  await hold([]);
  expect(reached, 'walked to the merchant').toBe(true);
  await page.keyboard.press('KeyT');
  await expect(page.locator('.dialog-name')).toHaveText(/Merchant/);
  for (let i = 0; i < 40 && (await page.locator('.dialog').isVisible()); i++) {
    await page.keyboard.press('Enter');
    await page.waitForTimeout(150);
  }
  await expect(page.locator('.dialog')).toBeHidden();
  await expect(page.locator('.quest-objective').first()).not.toContainText('Talk to the merchant'); // his quest has started
  expect(await page.evaluate(() => typeof window.game)).toBe('undefined'); // (no cheats on the website)
});
