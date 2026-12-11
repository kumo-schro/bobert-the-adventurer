import { test, expect, openGame } from './helpers.js';

test('sidestep a skate trail, trip the hare with a thrust, and ring the Bellwing down with an arrow', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up' });
  const result = await page.evaluate(async () => {
    const { Rimehare, Bellwing } = await import('/src/entities/FrostMonsters.js');
    const p = game.player;
    const t = game.test;
    t.teleport(-20, 30);
    const health = p.health;
    const skater = t.spawn(Rimehare, { distance: 4 });
    if (!t.step(2, () => skater.special)) return { warned: false };
    const trail = skater.special;
    t.aimAt(skater.home.x, skater.home.z);
    t.hold('right');
    t.step(3, () => skater.opportunity);
    t.releaseAll();
    const passed = skater.object3d.position.distanceTo(skater.home) > trail.origin.distanceTo(trail.zones[0].center);
    const escaped = !!skater.opportunity && !trail.group.parent && p.health === health;
    game.remove(skater);

    t.teleport(-20, 30);
    p.giveWeapon('spear');
    const hare = t.spawn(Rimehare, { distance: 2.5 });
    t.step(2, () => hare.special);
    t.press('swing');
    const tripped = t.step(2, () => hare.downTimer > 0 && !hare.special);
    game.remove(hare);
    t.step(1);

    const bird = t.spawn(Bellwing, { distance: 4 });
    const pos = bird.object3d.position;
    const high = pos.y;
    t.step(2, () => bird.special);
    const circle = bird.special?.group;
    t.face(pos.x, pos.z);
    t.press('bow');
    const landed = t.step(2, () => bird.downTimer > 0 && pos.y < high);
    t.step(1);
    return { passed, escaped, tripped, landed, silent: !!circle && !circle.parent && p.health === health };
  });
  expect(result).toEqual({ passed: true, escaped: true, tripped: true, landed: true, silent: true });
});

test('The Hush shows three stages, combines the ring and cross, and bows after the last pattern', async ({ page }) => {
  await openGame(page, { checkpoint: 'dungeons' });
  const result = await page.evaluate(async () => {
    const { TheHush } = await import('/src/entities/FrostMonsters.js');
    const t = game.test;
    t.teleport(-20, 30);
    game.player.godMode = true;
    const owl = t.spawn(TheHush, { distance: 4 });
    const stages = new Set();
    let ring, cross, combined, bow;
    const watch = () => {
      const move = owl.special;
      stages.add(document.querySelector('.boss-stage').textContent);
      if (move?.shape === 'ring') ring = move;
      if (move?.shape === 'cross') {
        if (!cross) cross = move;
        if (move.zones.length > cross.zones.length) combined = move;
      }
      if (combined && owl.rest > 0 && owl.opportunity) bow = true;
    };
    t.watchers.add(watch);
    const { beaten } = t.fight(owl, { seconds: 60 });
    t.watchers.delete(watch);
    return {
      stages: [...stages].filter(Boolean),
      cleared: [ring, cross, combined].every((m) => m && !m.group.parent),
      bow: !!bow,
      beaten,
    };
  });
  expect(result).toEqual({ stages: ['Stage 1', 'Stage 2', 'Stage 3'], cleared: true, bow: true, beaten: true });
});
