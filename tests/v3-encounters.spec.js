import { test, expect, openGame } from './helpers.js';

test('a hunting pair splits up and takes turns marking Bobert', async ({ page }) => {
  await openGame(page);
  const pairs = await page.evaluate(async () => {
    const { Spider } = await import('/src/entities/Spider.js');
    const { Panther } = await import('/src/entities/JungleMonsters.js');
    const { test: t } = game;
    const { x, z } = game.spring.arena;
    return [Spider, Panther].map(Kind => {
      t.teleport(x, z);
      const first = t.spawn(Kind, { at: { x: x - 1, z: z - 4 } });
      const second = t.spawn(Kind, { at: { x: x + 1, z: z - 4 } });
      t.step(.35);
      const split = !!first.special && !second.special && second.object3d.position.x > second.home.x;
      const turn = t.step(4, () => second.special) && !first.special;
      game.remove(first);
      game.remove(second);
      t.step(1);
      return { split, turn };
    });
  });
  for (const pair of pairs) expect(pair).toEqual({ split: true, turn: true });
});

test('lure two thorns together and escape their reach to tangle the Viniac', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { Vine } = await import('/src/entities/JungleMonsters.js');
    const { test: t, player } = game;
    const { x, z } = game.spring.arena;
    t.teleport(x, z + 6);
    const vine = t.spawn(Vine, { at: { x, z } });
    const hp = player.health;
    if (!t.step(5, () => vine.slams.length)) return 'no warning';
    t.frame();
    const taught = /tangle/i.test(game.bossBar.hintEl.textContent);
    t.walkTo(x + 3.6, z + 6, { within: .25, seconds: .7 });
    t.walkTo(x + 8, z + 6, { within: .25, seconds: .7 });
    if (!t.step(2, () => vine.tangled)) return 'no tangle';
    if (vine.slams.length || player.health < hp || !vine.opportunity) return 'no opening';
    return taught && t.step(8, () => vine.slams.length && !vine.tangled);
  })).toBe(true);
});

test('Velizar rises above the fireballs and lands where the shadow was, leaving room to strike back', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { Velizar } = await import('/src/entities/Velizar.js');
    const { DB } = await import('/src/data/db.js');
    DB.monsters.all.stats.phaseAt.value = 1;
    const { test: t, player } = game;
    const { x, z } = game.spring.arena;
    t.teleport(x, z + 6);
    const hp = player.health;
    const dragon = t.spawn(Velizar, { at: { x, z } });
    if (!t.step(8, () => dragon.special?.shape === 'twins')) return 'no fireballs';
    if (!t.step(5, () => dragon.special?.shape === 'target')) return 'no dive';
    const dive = dragon.special;
    const pos = dragon.object3d.position;
    const wasMarked = dive.zones[0].hits(player.object3d.position);
    t.walkTo(x + 4.6, z + 6, { within: .25, seconds: .8 });
    const view = game.cameraRig;
    const peakZoom = view.zoom;
    if (peakZoom <= view.distance) return "dive out of frame";
    const flew = !dragon.onGround && pos.y > game.heightAt(pos.x, pos.z);
    const landed = t.step(4, () => dragon.opportunity) && dragon.onGround && dive.zones[0].hits(pos);
    if (!landed || !flew || !wasMarked || player.health !== hp) return { landed, flew, wasMarked, hp: player.health };
    t.walkTo(pos.x, pos.z, { within: dragon.radius + .7 });
    if (view.zoom >= peakZoom) return "view still pulled back";
    t.face(pos.x, pos.z);
    t.press('swing');
    return t.step(1, () => dragon.health < dragon.maxHealth && dragon.opportunity);
  })).toBe(true);
});

test('in the nightmare, footsteps become runes and leading them beneath Thomage pulls him down', async ({ page }) => {
  await openGame(page);
  expect(await page.evaluate(async () => {
    const { Thomage } = await import('/src/entities/Thomage.js');
    const { DB } = await import('/src/data/db.js');
    DB.monsters.all.stats.phaseAt.value = 1;
    const { test: t, player } = game;
    const { x, z } = game.spring.arena;
    t.teleport(x, z + 6);
    const mage = t.spawn(Thomage, { at: { x, y: game.heightAt(x, z), z } });
    if (!t.step(5, () => mage.state === 'cast' && mage.spell === 'runes')) return 'no runes';
    const hp = player.health;
    t.walkTo(x, z - 6, { within: .3, seconds: 2.5 });
    const caught = t.step(4, () => mage.state === 'tired');
    return caught && mage.spells < mage.stats.spellsBeforeRest && player.health === hp;
  })).toBe(true);
});

test('answering the owl’s tune on the star restores music, pauses cleanly and stays in the arena', async ({ page }) => {
  await openGame(page, { checkpoint: 'prophecy' });
  expect(await page.evaluate(() => {
    const { arena, test: t, player } = game;
    t.closeMenus();
    arena.start('theHush');
    const owl = arena.round.boss;
    if (!t.step(4, () => owl.special)) return 'no owl';
    const quiet = owl.scoreVolume;
    const tone = owl.special.refrain;
    if (!tone) return 'no star';
    t.pressKey('Escape');
    const left = owl.special.time;
    t.step(3);
    if (!game.pauseMenu.isOpen || owl.special.time !== left) return 'beat slipped';
    t.pressKey('Escape');
    const { x, z } = tone.center;
    const hp = player.health;
    t.walkTo(x, z, { within: .2, seconds: 1 });
    t.step(3, () => owl.opportunity);
    const first = owl.rest;
    if (!(owl.scoreVolume > quiet && player.health === hp)) return 'no reply';
    if (!t.step(8, () => owl.special)) return 'missing second attack';
    t.step(4, () => owl.rest > 0);
    if (!(owl.rest < first)) return 'no extra time';
    if (!t.step(8, () => owl.special)) return 'missing third attack';
    const mark = owl.special.refrain.root;
    t.teleport(arena.gate.x, arena.gate.z);
    t.step(3);
    if (arena.round || mark.parent || game.monsters.includes(owl)) return 'leaked star';
    arena.start('theHush');
    return arena.round.boss.scoreVolume === quiet;
  })).toBe(true);
});

test('Ward’s star can turn a lethal cut aside and protect against one more', async ({ page }) => {
  await openGame(page, { checkpoint: 'summer' });
  expect(await page.evaluate(async () => {
    const { SeasonBoss } = await import('/src/entities/SeasonBoss.js');
    const { player, test: t, summer } = game;
    t.closeMenus();
    const { x, z } = summer.arena;
    t.teleport(x, z + 5);
    const ward = game.add(new SeasonBoss('shadowWard', summer.arena));
    if (!t.step(4, () => ward.special)) return 'no warning';
    const star = ward.special.refrain;
    if (!star) return 'no star';
    const hp = player.health;
    const marked = ward.special.zones.some(zone => zone.hits(star.center));
    t.walkTo(star.center.x, star.center.z, { within: .2, seconds: 1 });
    if (!t.step(4, () => ward.opportunity) || !ward.songGuard || hp !== player.health) return 'no guard';
    const nextCut = () => t.step(6, () => ward.special) && t.step(4, () => !ward.special);
    t.face(x, z);
    t.hold('shield');
    if (!nextCut() || !ward.songGuard || player.health !== hp) return 'spent star on a block';
    t.release('shield');
    return marked && nextCut() && !ward.songGuard && hp === player.health && t.step(12, () => player.dead);
  })).toBe(true);
});

test('thread both luminous currents to stop Charibdis before the whirlpool breaks', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up' });
  expect(await page.evaluate(() => {
    const { arena, player, test: t } = game;
    t.closeMenus();
    arena.start('charibdis');
    const fish = arena.round.boss;
    if (!t.step(3, () => fish.whirling)) return 'no whirlpool';
    const begin = fish.phaseTimer;
    if (!fish.currents) return 'no currents';
    const start = game.elapsed;
    const at = fish.object3d.position;
    for (const gate of fish.currents) {
      const p = gate.getWorldPosition(at.clone());
      t.walkTo(p.x, p.z, { within: .35, seconds: 1.5 });
    }
    const calm = !fish.whirling && !fish.whirlpool.visible && game.elapsed - start < begin;
    t.face(at.x, at.z);
    t.press('bow');
    return calm && player.swimming && t.step(1.2, () => fish.health < fish.maxHealth);
  })).toBe(true);
});

test('bait King Stuart through a guard to break their charge and leave both open', async ({ page }) => {
  await openGame(page, { checkpoint: 'geared-up' });
  expect(await page.evaluate(async () => {
    const { KingStuart, TulaneGuard } = await import('/src/entities/KingStuart.js');
    const { DB } = await import('/src/data/db.js');
    DB.monsters.all.stats.phaseAt.value = 1;
    const { test: t } = game;
    t.closeMenus();
    const { x, z } = game.spring.arena;
    t.teleport(x, z - 3);
    const king = t.spawn(KingStuart, { at: { x, z } });
    if (!t.step(10, () => king.special)) return 'no charge';
    const charge = king.special;
    // A guard joins the lane. Draw away perpendicular to the committed charge.
    const post = charge.origin.clone().addScaledVector(charge.dir, charge.range * .65);
    const guard = t.spawn(TulaneGuard, { at: post });
    t.walkTo(x + 4.5, z - 3, { within: .35, seconds: 1 });
    const toppled = t.step(1, () => king.downTimer > 0 && guard.downTimer > 0);
    return toppled && !king.special && !guard.special && !!king.opportunity;
  })).toBe(true);
});

test('the boss bar enters clear of the quest panel and keeps the dodge cue alongside the star', async ({ page }) => {
  await openGame(page, { checkpoint: 'prophecy' });
  expect(await page.evaluate(async () => {
    const { TheHush } = await import('/src/entities/FrostMonsters.js');
    const { test: t, bossBar } = game;
    t.closeMenus();
    const { x, z } = game.frost.roost;
    t.teleport(x, z - 7);
    const owl = game.add(new TheHush({ x, z }));
    if (!t.step(4, () => owl.special)) return 'no move';
    t.frame();
    const [intro] = bossBar.el.getAnimations();
    if (intro) {
      intro.pause();
      intro.currentTime = 0;
    }
    const panel = document.querySelector('.quests').getBoundingClientRect();
    const start = bossBar.el.getBoundingClientRect();
    if (!panel.width || start.right > panel.left) return 'overlap';
    if (intro) intro.finish();
    return bossBar.hintEl.textContent.includes(owl.special.hint) && bossBar.el.textContent.includes('★');
  })).toBe(true);
});
