import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('four leads outside Crestview stay beside their landmarks overnight', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done' });
  const places = await page.evaluate(async () => {
    const { PLACES } = await import('/src/config.js');
    const t = game.test;
    t.closeMenus();
    const leads = [['Pip', game.dock.keeperSpot], ['Jonah', PLACES.slimeMeadow],
      ['Elda', PLACES.stoneCircle], ['Julian', PLACES.hamlet]];
    return leads.map(([name, site]) => {
      const npc = t.find(name);
      const { x, z } = npc.object3d.position;
      game.dayNight.rest(false);
      t.step(.5);
      game.dayNight.rest(true);
      t.step(.5);
      return {
        name, out: Math.hypot(x, z) > 30, near: Math.hypot(x - site.x, z - site.z) < 33,
        stayed: npc.object3d.position.distanceTo({ x, y: game.heightAt(x, z), z }) < 1,
        walkable: game.isWalkable(x, z, 1),
      };
    });
  });
  for (const place of places) expect(place, place.name).toMatchObject({ out: true, near: true, stayed: true, walkable: true });
});

test('Hollowmere moon moths guide the player, keep progress on a wrong turn and reveal treasure', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(() => {
    const { test: t } = game;
    const grove = game.pathIsle.puzzles.bells;
    grove.activate();
    const visit = i => {
      const { x, z } = grove.flowers[i];
      game.teleport(x, z);
      t.step(.1);
      t.press('interact');
    };
    visit(1);
    if (grove.next) return false;
    visit(0);
    visit(2);
    if (grove.next !== 1) return false;
    for (let i = 1; i < grove.flowers.length; i++) visit(i);
    return grove.solved;
  })).toBe(true);
});

test('a trip cancels a dodge and starts the camera at eye level with steady framing', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(() => {
    const { test: t, player: p, cameraRig: rig } = game;
    t.hold('forward');
    t.press('dodge');
    t.releaseAll();
    t.step(.1);
    if (!p.rolling) return false;
    rig.shake(.4);
    game.teleport(game.dock.keeperSpot.x - 2, game.dock.z);
    return !p.rolling && !rig.shakeAmount && rig.focus.y > p.object3d.position.y + 1
      && !p.pose.rotation.x && !p.pose.position.z;
  })).toBe(true);
});

test('the curse shields Ward until the blade sticks, then a combo takes just one seal', async ({ page }) => {
  await openGame(page, { checkpoint: 'summer' });
  expect(await page.evaluate(async () => {
    const { SeasonBoss } = await import('/src/entities/SeasonBoss.js');
    const { player: p, test: t, summer } = game;
    t.closeMenus();
    p.godMode = true;
    p.setSubclass('paladin');
    p.smiteReady = true;
    const ward = game.add(new SeasonBoss('shadowWard', summer.arena));
    t.hopNear(ward.object3d.position, 1.9);
    if (!t.step(4, () => ward.special)) return 'no warning';
    t.press('swing');
    t.step(.45);
    if (!p.smiteReady) return 'wasted smite';
    if (ward.health !== ward.maxHealth) return 'hit through the curse';
    if (!t.step(5, () => ward.rest > 0)) return 'no opening';
    t.press('swing');
    if (!t.step(.65, () => ward.health < ward.maxHealth)) return 'missed the opening';
    const afterHit = ward.health;
    t.press('swing');
    t.step(.6);
    return ward.health === afterHit && !ward.opportunity ? 'one seal' : 'more than one seal';
  })).toBe('one seal');
});

test('losing in the orchard leaves the boss quest active with a fresh guardian', async ({ page }) => {
  await openGame(page, { checkpoint: 'spring' });
  expect(await page.evaluate(() => {
    const { test: t, quests: q } = game;
    t.closeMenus();
    q.buds.finish();
    q.thornhart.start();
    const first = q.thornhart.boss;
    t.hopNear(first.object3d.position, 4);
    if (!t.step(120, () => game.player.dead)) return 'survived';
    t.step(7);
    const { stage, boss } = q.thornhart;
    return stage === 'active' && !game.monsters.includes(first) && boss && boss.health === boss.maxHealth
      && game.questLog.entries.get('thornhart')?.target === boss ? 'retry' : stage;
  })).toBe('retry');
});

test('Dream Dash flows back into the running pose before control returns', async ({ page }) => {
  await openGame(page, { checkpoint: 'dream-powers' });
  const dash = await page.evaluate(() => {
    const { test: t, player: p } = game;
    t.closeMenus();
    t.hold('forward');
    t.press('dodge');
    let before, peak = 0;
    for (let i = 0; i < 35 && p.rolling; i++) {
      before = Math.abs(p.pose.rotation.x);
      peak = Math.max(peak, before);
      t.frame();
    }
    t.releaseAll();
    return { leaned: peak > .3, eased: before < peak / 2, done: !p.rolling };
  });
  expect(dash).toEqual({ leaned: true, eased: true, done: true });
});

test('the four camp puzzles have walkable controls on level ground near their flags', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done' });
  const sites = await page.evaluate(async () => {
    const { colliderAt } = await import('/src/core/collision.js');
    game.test.closeMenus();
    return ['gems', 'shells', 'planks', 'wellStones'].map(id => {
      const quest = game.entities.flatMap(e => e.quests ?? []).find(q => q.id === id);
      quest.start();
      const spots = quest.puzzle.controls.map(c => c.questPosition);
      const camp = quest.giver.object3d.position;
      return {
        id, separate: spots.some(p => p.distanceTo(spots[0]) > 2),
        near: spots.every(p => p.distanceTo(camp) < 40),
        clear: spots.every(p => game.isWalkable(p.x, p.z, .75) && p.y === quest.puzzle.object3d.position.y &&
          !colliderAt(p.x, p.z, game.colliders, c => c.moving || c.isMonster)),
        guided: spots.includes(game.questLog.entries.get(id).target?.questPosition),
      };
    });
  });
  for (const site of sites) expect(site, site.id).toMatchObject({ separate: true, near: true, clear: true, guided: true });
});

test('the camp flags stand beside the giver on approach from Crestview', async ({ page }) => {
  await openGame(page);
  const sightlines = await page.evaluate(async () => {
    const { TrailCamps } = await import('/src/world/TrailCamps.js');
    const camps = game.entities.find(e => e instanceof TrailCamps);
    return camps.sites.map(({ spot, prop }) => {
      const dx = prop.position.x - spot.x, dz = prop.position.z - spot.z;
      return Math.abs(spot.x * dz - spot.z * dx) / Math.hypot(spot.x, spot.z);
    });
  });
  for (const width of sightlines) expect(width).toBeGreaterThan(1);
});

test('returning to the moonflowers after saving halfway keeps the moth at the next flower', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle' });
  await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    const [bats, grove] = game.pathIsle.villages[1].elder.quests;
    bats.finish();
    grove.start();
    for (const { x, z } of grove.puzzle.flowers.slice(0, 2)) {
      t.teleport(x, z);
      t.step(.3);
      t.press('interact');
    }
  });
  const count = () => page.evaluate(() => game.pathIsle.puzzles.bells.next);
  expect(await count()).toBe(2);
  await saveAndLoad(page);
  expect(await count()).toBe(2);
});

test('the camp givers stay available when the village goes to sleep', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done' });
  const friends = await page.evaluate(() => {
    const t = game.test;
    t.closeMenus();
    game.dayNight.rest(false);
    t.step(2);
    return ['Pip','Elda','Julian','Jonah'].filter(name => {
      const npc = t.find(name);
      t.hopNear(npc.object3d.position, 2);
      t.step(.2);
      return npc.object3d.visible && !npc.asleep && game.dialog.promptLabel.textContent.includes(name);
    });
  });
  expect(friends).toEqual(['Pip','Elda','Julian','Jonah']);
});

test('Thornhart aims when the roots finish and commits once the charge lane appears', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { SeasonBoss } = await import('/src/entities/SeasonBoss.js');
    const { test: t, spring } = game;
    const { x, z } = spring.arena;
    t.teleport(x, z + 6);
    const stag = game.add(new SeasonBoss('thornhart', spring.arena));
    if (!t.step(3, () => stag.special)) return 'no roots';
    t.walkTo(x + 4, z + 5, { within: .3, seconds: .85 });
    if (!t.step(3, () => stag.special?.rushTime)) return 'no charge';
    const charge = stag.special;
    const aimed = charge.zones.some(zone => zone.hits(game.player.object3d.position));
    t.walkTo(x, z + 6, { within: .3, seconds: .5 });
    return aimed && !charge.zones.some(zone => zone.hits(game.player.object3d.position));
  })).toBe(true);
});

test('a frozen rush stops hurting Bobert until the monster thaws', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { Rimehare } = await import('/src/entities/FrostMonsters.js');
    const { freezeMonster } = await import('/src/entities/effects.js');
    const { test: t, player } = game;
    t.teleport(-20, 30);
    const hare = t.spawn(Rimehare, { distance: 5 });
    if (!t.step(4, () => hare.special?.released)) return 'no rush';
    const health = player.health;
    freezeMonster(game, hare, 2);
    const pos = hare.object3d.position;
    t.walkTo(pos.x, pos.z, { within: 1.2, seconds: 1 });
    if (player.health < health) return 'hit while frozen';
    return t.step(3, () => player.health < health);
  })).toBe(true);
});

test('an interrupted crossing releases the curtain and lets the player keep moving', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(() => {
    const { test: t, statusBar, player } = game;
    const start = player.object3d.position.clone();
    game.sail('Lost ferry', () => { throw new Error('Interrupted trip'); });
    t.step(.35);
    for (const a of statusBar.fadeEl.getAnimations()) a.finish();
    t.hold('forward');
    t.step(.4);
    t.releaseAll();
    return !game.crossing && getComputedStyle(statusBar.fadeEl).opacity === '0' && start.distanceTo(player.object3d.position) > .2;
  })).toBe(true);
});
