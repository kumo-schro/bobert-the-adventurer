import { test, expect, openGame } from './helpers.js';

test('the bubble lift lands in a swim and the return dive stays covered until the Deep is ready', async ({ page }) => {
  await openGame(page, { checkpoint: 'deep' });
  const trip = await page.evaluate(async () => {
    const { test: t, player, deep, camera, statusBar } = game;
    t.closeMenus();
    t.walkTo(deep.liftSpot.x, deep.liftSpot.z);
    t.press('interact', 1);
    const swimming = player.swimming && !player.onGround;
    const pos = player.object3d.position;
    const y = pos.y, view = camera.position.y;
    // Jump on the first frame out of the lift. There's no ground to jump from.
    t.press('jump', 1);
    const steady = !t.step(1, () => Math.abs(pos.y - y) > .2 || Math.abs(camera.position.y - view) > .2);

    t.press('interact', 1);
    // The browser can keep animating the fade while the next game frame is late.
    await statusBar.transition.ready;
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const covered = getComputedStyle(statusBar.fadeEl).opacity === '1';
    t.frame();
    const landed = deep.contains(pos.x, pos.z) && deep.object3d.visible && player.onGround && !player.swimming;
    return { swimming, steady, covered, landed };
  });
  expect(trip).toEqual({ swimming: true, steady: true, covered: true, landed: true });
  await expect(page.locator('.fade')).toHaveCSS('opacity', '0');
});
