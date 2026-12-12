// The paths' special abilities, used with the real keys.
import { test, expect, openGame } from './helpers.js';

/** (In the page) a warrior on `path`, levelled up to `level` (taking the first boost each time). */
function becomeWarrior([path, level]) {
  const t = game.test;
  const p = game.player;
  p.setClass('warrior');
  p.setSubclass(path);
  p.giveShield();
  p.giveBow();
  while (p.level < level) {
    p.addXp(p.xpToNext - p.xp);
    t.step(2);
    t.closeMenus();
  }
  t.teleport(-20, 30);
}

test("knight's Shield Bash: tap block twice to charge, nothing gets through, monsters take a hit", async ({ page }) => {
  await openGame(page);
  await page.evaluate(becomeWarrior, ['knight', 3]);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test;
    const p = game.player;
    const slime = t.spawn(Slime, { distance: 3, health: 60 });
    t.face(slime.object3d.position.x, slime.object3d.position.z);
    t.press('shield');
    t.step(4 / 60);
    t.press('shield');
    const bashing = p.bashTimer > 0;
    // Hit from the front mid-charge: it doesn't hurt, or knock you back (the charge goes on).
    const speed = p.velocity.length();
    const health = p.health;
    const hurt = p.takeDamage(game, 1, p.object3d.position.x + Math.sin(p.model.root.rotation.y), p.object3d.position.z + Math.cos(p.model.root.rotation.y));
    const keptGoing = p.velocity.length() >= speed * 0.9;
    const lost = health - p.health;
    t.step(0.6);
    return { bashing, hurt, lost, keptGoing, slimeLost: 60 - slime.health };
  });
  expect(r.bashing).toBe(true);
  expect(r.hurt).toBe('blocked');
  expect(r.lost).toBe(0);
  expect(r.keptGoing, 'knocked back mid-charge').toBe(true);
  expect(r.slimeLost, 'the bash hit the slime').toBeGreaterThan(0);
});

test("rogue's Sneak Attack: double damage on a monster that hasn't noticed you (never a boss)", async ({ page }) => {
  await openGame(page);
  await page.evaluate(becomeWarrior, ['rogue', 5]);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const { SlimeKing } = await import('/src/entities/IsleBosses.js');
    const t = game.test;
    const hit = (m) => {
      const h = m.health;
      t.face(m.object3d.position.x, m.object3d.position.z);
      t.press('swing');
      t.step(0.6);
      return h - m.health;
    };
    // Walk into reach before the slime's first wandering hop. A longer walk
    // to its old position can put Bobert directly underneath the landing.
    const slime = t.spawn(Slime, { distance: 5, health: 150 });
    t.walkTo(slime.object3d.position.x, slime.object3d.position.z, { within: slime.radius + 1.6 });
    const unaware = !slime.aggro;
    const sneak = hit(slime);
    // Block the hop back, then let the recoil finish before attacking again.
    // Compare the same opening move, with and without surprise.
    t.hold('shield');
    t.step(1);
    t.walkTo(slime.object3d.position.x, slime.object3d.position.z, { within: slime.radius + 1.6 });
    t.step(1, () => game.player.stunTimer <= 0);
    t.release('shield');
    const alerted = slime.aggro;
    const normal = hit(slime);
    game.remove(slime);
    t.step(1); // let the thrust follow-up window close
    // A boss is never caught off guard.
    const boss = t.spawn(SlimeKing, { distance: 3 });
    const bossHit = hit(boss);
    return { unaware, alerted, sneak, normal, bossHit };
  });
  expect(r.unaware).toBe(true);
  expect(r.alerted).toBe(true);
  expect(r.normal).toBeGreaterThan(0);
  expect(r.sneak).toBe(r.normal * 2);
  expect(r.bossHit).toBe(r.normal);
});

test("paladin's Divine Smite: every 10th attack that lands (arrows too) does extra damage", async ({ page }) => {
  await openGame(page);
  await page.evaluate(becomeWarrior, ['paladin', 5]);
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test;
    const hits = [];
    const land = (attack) => {
      // Fresh targets so a jelly splash can't interrupt a bow shot, and there's
      // no knockdown bonus competing with Divine Smite.
      const slime = t.spawn(Slime, { distance: 2, health: 600 });
      const h = slime.health;
      const m = slime.object3d.position;
      t.face(m.x, m.z);
      t.press(attack);
      t.step(attack === 'bow' ? 1.2 : 0.6);
      hits.push(h - slime.health);
      game.remove(slime);
    };
    for (let i = 0; i < 5; i++) land('swing');
    for (let i = 0; i < 4; i++) land('bow');
    land('swing'); // the 10th
    land('swing'); // (then back to normal)
    return { hits };
  });
  const normal = r.hits[0];
  expect(r.hits.slice(0, 9).every((h) => h > 0), `every attack landed: ${r.hits}`).toBe(true);
  expect(r.hits[9], `the 10th smites: ${r.hits}`).toBeGreaterThan(normal);
  expect(r.hits[10], `then back to normal: ${r.hits}`).toBe(normal);
});

test('at the Hall of Paths: choose a path, use it, change path, then change class', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle', cls: 'warrior' });
  const r = await page.evaluate(async () => {
    const { Slime } = await import('/src/entities/Slime.js');
    const t = game.test;
    const p = game.player;
    const out = {};
    game.player.godMode = true;
    t.closeMenus();
    while (p.level < 5) {
      p.addXp(p.xpToNext - p.xp); // (the checkpoint starts at level 1: paths' abilities come with levels)
      t.step(2);
      t.closeMenus();
    }
    const hall = game.pathIsle.hallStone.object3d.position;
    const touchStone = () => {
      t.closeMenus();
      t.hopNear(hall);
      t.walkTo(hall.x, hall.z, { within: 1.6, seconds: 8 });
      t.face(hall.x, hall.z);
      t.press('interact');
      t.step(0.3);
      if (!game.classPicker.isOpen) out.notOpen = { menu: t.openMenu(), distance: p.object3d.position.distanceTo(hall), prompt: document.querySelector('.prompt')?.textContent };
      return game.classPicker.isOpen;
    };
    const bash = () => {
      t.step(1.5); // (after the last one)
      t.press('shield');
      t.step(4 / 60);
      t.press('shield');
      const bashing = p.bashTimer > 0;
      t.step(1);
      return bashing;
    };
    out.opened = touchStone();
    out.picked = t.pick('knight');
    out.knight = { subclass: p.subclass, bashes: bash() };
    const wearingSteel = () => p.armorParts?.some(m => m.visible && m.parent) ?? false;
    out.armored = p.armor && wearingSteel();
    // Sky Strike (Master Oak taught it): jump, swing in the air, and slam down on a slime.
    t.walkTo(p.object3d.position.x + 6, p.object3d.position.z, { seconds: 3 });
    t.closeMenus(); // (a save crystal asks for a name)
    const slime = t.spawn(Slime, { distance: 1.5, health: 150 });
    slime.chaseRange = 0;
    t.press('jump');
    t.step(0.3);
    t.press('jump'); // (a double jump: high enough to strike from)
    const high = t.step(1.5, () => p.object3d.position.y - game.heightAt(p.object3d.position.x, p.object3d.position.z) > 1.3);
    t.press('swing');
    const struck = p.skyStriking;
    t.step(1, () => !p.skyStriking);
    const landing = slime.health;
    t.step(1);
    out.skyStrike = { high, struck, slimeLost: 150 - landing, hitAgain: slime.health < landing };
    game.remove(slime);
    // Change path (it costs coins).
    p.coins += 20000; // (coins to spare: earning them isn't what this checks)
    const coins = p.coins;
    out.reopened = touchStone();
    if (!out.reopened) return out;
    out.repicked = t.pick('rogue');
    out.rogue = { subclass: p.subclass, paid: coins - p.coins, bashes: bash() };
    // Change class: the button in the picker, then a class, then a path for it.
    out.openedForClass = touchStone();
    if (!out.openedForClass) return out;
    out.switchButton = !!game.classPicker.el.querySelector('[data-switch]');
    game.classPicker.el.querySelector('[data-switch]').click();
    t.step(0.2);
    out.classCards = [...game.classPicker.el.querySelectorAll('[data-class]')].map((c) => c.dataset.class);
    if (!out.classCards.includes('mage')) return out;
    t.pick('mage');
    t.step(0.2);
    out.pathPickerAgain = game.classPicker.isOpen;
    t.pick();
    t.closeMenus();
    const mage = { class: p.class, subclass: p.subclass, casts: !!p.casts };
    const bolts = p.castsLeft;
    t.press('swing');
    t.step(0.5);
    mage.cast = p.castsLeft < bolts;
    out.mage = mage;
    out.stoneskin = p.armor && !wearingSteel();
    return out;
  });
  expect(r.opened, 'touching the Stone of Paths opens the picker').toBe(true);
  expect(r.picked).toBe(true);
  expect(r.reopened && r.openedForClass, `touching the stone again: ${JSON.stringify(r)}`).toBe(true);
  expect(r.classCards, 'the classes, after "Change class"').toContain('mage');
  expect(r.knight).toEqual({ subclass: 'knight', bashes: true });
  expect(r.skyStrike.high, 'jumped high enough to Sky Strike').toBe(true);
  expect(r.skyStrike.hitAgain, 'the landing already counted the overhead swing').toBe(false);
  expect(r.skyStrike.struck, 'swinging in the air starts a Sky Strike').toBe(true);
  expect(r.skyStrike.slimeLost, 'the Sky Strike hit the slime').toBeGreaterThan(0);
  expect(r.reopened && r.repicked).toBe(true);
  expect(r.rogue.subclass).toBe('rogue');
  expect(r.rogue.paid, 'changing path costs coins').toBeGreaterThan(0);
  expect(r.rogue.bashes, 'a rogue has no Shield Bash').toBe(false);
  expect(r.pathPickerAgain, 'a new class picks a new path').toBe(true);
  expect(r.mage.class).toBe('mage');
  expect(r.armored && r.stoneskin, 'steel armor changes to stoneskin with the class').toBe(true);
  expect(r.mage.subclass).toBeTruthy();
  expect(r.mage.cast, 'the mage casts a bolt').toBe(true);
});
