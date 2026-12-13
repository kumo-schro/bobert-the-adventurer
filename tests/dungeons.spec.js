// Amberfall's dungeons (src/world/Dungeon.js): Ida sends you down each one, and you can play it
// through to the treasure with the real controls (fights, pushing blocks, lighting braziers,
// turning mirrors), following the quest arrow. Saving keeps the rooms you've done, and being
// knocked out in a fight starts it over.
import { test, expect, openGame, saveAndLoad, differences } from './helpers.js';

/**
 * (In the page) Ida's quest for dungeon `id`, played through: talk to her, follow the arrow to the
 * door, get through every room, open the treasure, climb back up and tell her. Earlier dungeons
 * count as done already (Ida gives them one after another).
 */
function playDungeon({ id, attack }) {
  const t = game.test;
  const out = { steps: [], arrow: [] };
  const dungeon = game.dungeons.find((d) => d.id === id);
  const quest = game.quests[`dungeon-${id}`];
  for (const q of game.ida.quests) {
    if (q === quest) break;
    q.stage = 'complete'; // (done before)
    q.completedAt = game.elapsed - 999;
  }
  game.player.godMode = true; // (this checks the dungeon works, not how hard the fights are)
  t.closeMenus();
  const where = () => {
    const target = game.questLog.entries.get(quest.id)?.target;
    const goal = typeof target === 'function' ? target() : target;
    return goal?.questPosition ?? goal?.object3d?.position ?? null;
  };
  const ida = game.ida;
  t.hopNear(ida.object3d.position);
  t.talkTo(ida);
  t.closeDialog();
  out.started = quest.stage;
  // The key has to be made first. The arrow leads us to each piece in turn.
  for (const fragment of quest.fragments) {
    const pos = fragment.object3d.position;
    out.arrow.push(['next key piece', where() === pos]);
    t.hopNear(pos, 3);
    t.walkTo(pos.x, pos.z, { within: .8 });
    t.step(.2);
  }
  // The arrow points at the door, out past the village.
  const door = dungeon.door;
  out.arrow.push(['door', where()?.distanceTo(door.questPosition) < 1]);
  t.hopNear(door.questPosition, 4);
  t.walkTo(door.front.x, door.front.z, { within: 0.8 });
  t.press('interact');
  t.step(0.5);
  const p = game.player.object3d.position;
  out.wentDown = dungeon.contains(p.x, p.z);
  if (!out.wentDown) return out;
  for (const room of dungeon.rooms) {
    if (room.kind === 'entry' || room.kind === 'vault') continue;
    const goal = where();
    out.arrow.push([room.kind, !!goal && room.contains(goal, -0.5)]);
    const r = t.playRoom(room, { attack });
    out.steps.push(...r.steps);
    if (!r.done) {
      out.stuck = room.kind;
      return out;
    }
  }
  // The treasure.
  const chest = dungeon.chest;
  out.arrow.push(['chest', where() === chest.object3d.position]);
  const c = chest.object3d.position;
  // (a level-up can pop up on the way, after the guardian: pick a boost and go on)
  const walkOn = (x, z, within) => {
    for (let i = 0; i < 3 && t.walkAround(x, z, { within }).stoppedBy; i++) t.closeMenus();
  };
  walkOn(c.x, c.z - 1.5, 0.4);
  t.face(c.x, c.z);
  t.press('interact');
  t.step(1);
  out.chest = chest.opened;
  out.afterChest = quest.stage;
  // Back up the rope, and back to Ida.
  const rope = dungeon.vault.rope;
  const exit = game.route(where());
  out.arrow.push(['rope by the treasure', exit && Math.hypot(exit.x - rope.x, exit.z - rope.z) < 1]);
  walkOn(rope.x, rope.z, 0.8);
  t.press('interact');
  t.step(0.5);
  out.backUp = game.pathIsle.contains(p.x, p.z);
  out.arrow.push(['back to Ida', where()?.distanceTo(ida.object3d.position) < 1]);
  const gear = game.player.ownedWeapons.length, weapon = game.player.weapon.id;
  const played = t.playQuest(quest);
  out.loot = game.player.ownedWeapons.length > gear && weapon === game.player.weapon.id;
  out.steps.push(...played.steps);
  out.done = quest.stage;
  t.render();
  out.broken = t.brokenPositions();
  return out;
}

const DUNGEONS = [
  { id: 'mine', name: 'the Old Amber Mine (fights and blocks, then Old Rumble)', cls: 'warrior' },
  { id: 'caves', name: 'the Echo Caves (braziers, fights and blocks, then Queen Skitter)', cls: 'mage' },
  { id: 'vault', name: 'the Sunstone Vault (mirrors, braziers and fights, then Goldfang)', cls: 'monk' },
];

for (const { id, name, cls } of DUNGEONS) {
  test(`${name}, as a ${cls}: played through to the treasure, following the arrow`, async ({ page }) => {
    test.setTimeout(240_000);
    await openGame(page, { checkpoint: 'dungeons', cls });
    const r = await page.evaluate(playDungeon, { id, attack: 'swing' });
    const log = r.steps.join('\n');
    expect(r.started, 'Ida gave the quest').toBe('active');
    expect(r.wentDown, 'the door took us down').toBe(true);
    expect(r.stuck, `stuck in a room:\n${log}`).toBeUndefined();
    for (const [what, ok] of r.arrow) expect(ok, `the arrow pointed at the ${what}`).toBe(true);
    expect(r.chest, 'opened the treasure').toBe(true);
    expect(r.afterChest, 'the treasure finishes the job').toBe('turnIn');
    expect(r.backUp, 'climbed back up to Amberfall').toBe(true);
    expect(r.done, `handed in to Ida:\n${log}`).toBe('complete');
    expect(r.loot, 'a new weapon in the bag, without switching').toBe(true);
    expect(r.broken).toEqual([]);
  });
}

test('saving in a dungeon: the rooms you did stay done, and you come back where you were', async ({ page }) => {
  test.setTimeout(180_000);
  await openGame(page, { checkpoint: 'dungeons' });
  const r = await page.evaluate(() => {
    const t = game.test;
    const mine = game.dungeons.find((d) => d.id === 'mine');
    game.player.godMode = true;
    t.closeMenus();
    mine.enter(game);
    t.step(0.5);
    t.closeMenus();
    const steps = [...t.playRoom(mine.rooms[1]).steps, ...t.playRoom(mine.rooms[2]).steps];
    return { steps, done: mine.saveState() };
  });
  expect(r.done, r.steps.join('\n')).toEqual([1, 2]);
  const { before, after } = await saveAndLoad(page);
  expect(after.world.dungeons.mine).toEqual([1, 2]);
  expect(differences(before, after, { ignore: ['world.time', 'player.equipped'] })).toEqual([]);
  const loaded = await page.evaluate(() => {
    const t = game.test;
    const mine = game.dungeons.find((d) => d.id === 'mine');
    const p = game.player.object3d.position;
    t.closeMenus();
    // Walk on into the next fight: the gates of the rooms done are open.
    const walk = t.walkAround(mine.rooms[3].center.x, mine.rooms[3].center.z - 3);
    return { inMine: mine.contains(p.x, p.z), gates: mine.gates.map((g) => g.open), blocksOnPlates: mine.rooms[2].puzzle.plates.every((pl) => mine.rooms[2].puzzle.blockAt(pl.x, pl.z)), walked: walk.arrived, fighting: mine.rooms[3].fighting };
  });
  expect(loaded.inMine).toBe(true);
  expect(loaded.blocksOnPlates).toBe(true);
  expect(loaded.walked, 'walked on through the open gates').toBe(true);
  expect(loaded.fighting, 'into the next fight').toBe(true);
});

test('knocked out in a dungeon fight: the monsters go, the gates open, and it starts over next time', async ({ page }) => {
  test.setTimeout(120_000);
  await openGame(page, { checkpoint: 'dungeons' });
  const r = await page.evaluate(() => {
    const t = game.test;
    const p = game.player;
    const mine = game.dungeons.find((d) => d.id === 'mine');
    const room = mine.rooms[1];
    t.closeMenus();
    mine.enter(game);
    t.step(0.5);
    t.closeMenus();
    t.walkAround(room.center.x, room.center.z - room.half + 2.5);
    const out = { fighting: room.fighting, monsters: room.monsters.length, gatesShut: !mine.gates[0].open };
    // Backing up against the *inside* of the shut gate mustn't reset the encounter.
    const gate = mine.gates[0];
    const first = room.monsters[0];
    const back = t.walkTo(room.center.x, gate.z + 1, { within: 0.4, seconds: 2, run: true });
    out.backedUp = back.arrived;
    out.stillFighting = !gate.open && room.fighting && room.monsters.includes(first);
    t.walkTo(room.center.x, room.center.z - room.half + 2.5);
    p.health = 3; // (one more hit...)
    out.knockedOut = t.step(60, () => p.dead);
    t.step(0.2); // (the dungeon notices next frame)
    out.after = { fighting: room.fighting, monstersLeft: room.monsters.filter((m) => game.monsters.includes(m)).length, gateOpen: mine.gates[0].open, done: room.isDone() };
    t.step(6); // back up again
    t.closeMenus();
    // Back down, and in again: it starts over.
    if (!mine.contains(p.object3d.position.x, p.object3d.position.z)) mine.enter(game);
    t.step(0.5);
    t.closeMenus();
    t.walkAround(room.center.x, room.center.z - room.half + 2.5);
    out.again = { fighting: room.fighting, monsters: room.monsters.length };
    return out;
  });
  expect(r.fighting).toBe(true);
  expect(r.monsters).toBeGreaterThan(0);
  expect(r.gatesShut, 'the gate slammed shut behind us').toBe(true);
  expect(r.backedUp, 'backed up against the shut gate').toBe(true);
  expect(r.stillFighting, 'the same fight continues up to the gate').toBe(true);
  expect(r.knockedOut).toBe(true);
  expect(r.after).toEqual({ fighting: false, monstersLeft: 0, gateOpen: true, done: false });
  expect(r.again.fighting, 'it starts over').toBe(true);
  expect(r.again.monsters).toBeGreaterThan(0);
});

test('a brazier waits while reading the map, then goes out if you are too slow', async ({ page }) => {
  await openGame(page, { checkpoint: 'dungeons', query: '&touch' });
  const r = await page.evaluate(() => {
    const t = game.test;
    const caves = game.dungeons.find((d) => d.id === 'caves');
    const puzzle = caves.rooms[1].puzzle;
    t.closeMenus();
    caves.enter(game);
    t.step(0.5);
    t.closeMenus();
    const b = puzzle.braziers[0];
    const { x: cx, z: cz } = puzzle.center;
    const d = Math.hypot(cx - b.x, cz - b.z);
    t.walkAround(b.x + ((cx - b.x) / d) * 1.3, b.z + ((cz - b.z) / d) * 1.3, { within: 0.4 });
    t.face(b.x, b.z);
    const hint = game.questLog.toastsEl.textContent;
    t.press('interact');
    const lit = puzzle.lit;
    const goal = caves.nextTarget(game).questPosition;
    const next = puzzle.braziers.some((other) => other !== b && Math.hypot(other.x - goal.x, other.z - goal.z) < 1);
    t.press('map');
    const reading = game.map.isOpen && game.map.el.querySelector('.map-title').textContent === caves.name;
    t.step(puzzle.burn + 1);
    const paused = puzzle.lit;
    t.press('map');
    t.step(puzzle.burn + 1);
    return { hint, lit, next, reading, paused, later: puzzle.lit, solved: puzzle.solved, gateOpen: caves.gates[1].open };
  });
  expect(r.lit, 'lit one').toBe(1);
  expect(r.hint, 'no automatic tutorial when the room opens').not.toMatch(/Press (Use|T)\b/i);
  expect(r.reading, 'opened a map of these caves').toBe(true);
  expect.soft(r.paused, 'still burning after reading the map').toBe(r.lit);
  expect.soft(r.next, 'arrow points to another brazier').toBe(true);
  expect(r.later, 'it went out').toBe(0);
  expect(r.solved).toBe(false);
  expect(r.gateOpen).toBe(false);
});

test('Ida’s doors stay locked until the key is whole, but a legacy contract still works', async ({ page }) => {
  await openGame(page, { checkpoint: 'dungeons' });
  const tryDoor = () => page.evaluate(() => {
    const t = game.test, mine = game.dungeons[0];
    t.closeMenus();
    t.teleport(mine.door.front.x, mine.door.front.z);
    t.step(.25);
    t.press('interact');
    t.step(.25);
    const p = game.player.object3d.position;
    return mine.contains(p.x, p.z);
  });
  expect(await tryDoor()).toBe(false);
  await page.evaluate(() => {
    const t = game.test;
    t.hopNear(game.ida.object3d.position);
    t.talkTo(game.ida);
    t.closeDialog();
    const pos = game.quests['dungeon-mine'].fragments.at(-1).object3d.position;
    t.teleport(pos.x, pos.z);
    t.step(.3);
  });
  await saveAndLoad(page);
  expect(await page.evaluate(() => game.quests['dungeon-mine'].saveProgress().key)).toEqual([2]);
  expect(await tryDoor()).toBe(false);
  // Simulate the previous format, where active contracts already allowed entry.
  await page.evaluate(async () => {
    const { saveGame, loadSave } = await import('/src/saves.js');
    const save = saveGame(game, 'Old contract');
    delete save.data.quests['dungeon-mine'].progress;
    localStorage.setItem('bobert-saves', JSON.stringify([save]));
    setTimeout(() => loadSave(save.id));
  });
  await page.waitForFunction(() => window.game?.test && window.game.quests['dungeon-mine'].unlocked);
  expect(await tryDoor()).toBe(true);
});

test('village quests award gear for all classes without switching the weapon in hand', async ({ page }) => {
  await openGame(page, { checkpoint: 'merchant-done' });
  const results = await page.evaluate(() => {
    const t = game.test, p = game.player;
    t.closeMenus();
    p.godMode = true;
    const weapon = p.weapon.id;
    const play = id => {
      const q = game.entities.flatMap(e => e.quests ?? []).find(q => q.id === id);
      return t.playQuest(q, { talkFirst: q.giver });
    };
    const gems = play('gems'), hunt = play('hunt');
    return { gems, hunt, kept: p.weapon.id === weapon, shield: p.hasShield, coins: p.coins };
  });
  expect(results.gems.done, results.gems.steps.join('\n')).toBe(true);
  expect(results.hunt.done, results.hunt.steps.join('\n')).toBe(true);
  expect(results.shield && results.kept).toBe(true);
  await saveAndLoad(page);
  const loaded = await page.evaluate(() => {
    const p = game.player;
    return {
      coins: p.coins,
      gear: ['warrior', 'mage', 'monk'].map(cls => {
        p.setClass(cls);
        return p.hasShield && p.ownedWeapons.some(w => w.id !== p.weapon.id);
      }),
    };
  });
  expect(loaded).toEqual({ coins: results.coins, gear: [true, true, true] });
  const banner = await page.evaluate(() => {
    game.questLog.celebrate('Gear', { item: { icon: '⭐', name: '<b>Rare</b>' } });
    return game.questLog.bannerEl.textContent;
  });
  expect(banner).toContain('<b>Rare</b>');
});
