import { test, expect, openGame } from './helpers.js';

test('sidestep a skate trail, trip the hare with a thrust, and bring the Frostkite down with an arrow', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up' });
  const result = await page.evaluate(async () => {
    const { Rimehare, Frostkite } = await import('/src/entities/FrostMonsters.js');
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

    const bird = t.spawn(Frostkite, { distance: 4 });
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
    // Shooting at the roost from beyond the arena mustn't hurt a helpless boss.
    // Inside it, a single shot should draw her out even beyond her sight range.
    const home = game.frost.roost;
    const owl = t.spawn(TheHush, { at: home });
    const shoot = (d) => {
      t.teleport(home.x, home.z - d);
      t.face(home.x, home.z);
      t.press('bow');
      t.step(1.6);
    };
    const reach = owl.stats.guardRadius + owl.stats.specialRange;
    shoot(reach + 2);
    const guarded = owl.health === owl.maxHealth;
    shoot((reach + owl.stats.notice) / 2);
    const answered = owl.health < owl.maxHealth && t.step(6, () => !!owl.special);
    t.teleport(home.x, home.z - 4);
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
      guarded, answered, stages: [...stages].filter(Boolean),
      cleared: [ring, cross, combined].every((m) => m && !m.group.parent),
      bow: !!bow,
      beaten,
    };
  });
  expect(result).toEqual({ guarded: true, answered: true, stages: ['Stage 1', 'Stage 2', 'Stage 3'], cleared: true, bow: true, beaten: true });
});
