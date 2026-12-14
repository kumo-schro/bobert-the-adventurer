// Saved games, kept in the browser (localStorage). Press Esc in the game to save or load.
//
// A save remembers the player (class and subclass, gear, coins, powers, where they are), every quest's stage, and
// the things that change in the world (the bigger forge, the boat, opened chests...). It does not
// remember every monster: they come back when a save is loaded, like after a fresh start.
//
// Loading reloads the page and sets the fresh game up from the save (like the debug checkpoints).
// Saves from a different SAVES.version can't be loaded: bump it after big changes to the game
// (or teach migrate() how to bring the older saves up to date).

import { comboIds, setCombo } from './entities/combat.js';
import { Chest } from './entities/Chest.js';
import { Pickup } from './entities/Pickup.js';
import { FORGE_SHOP } from './shops.js';
import { SAVES, CLASSES, DEFAULT_CLASS, CRYSTALS, HEART } from './config.js';

const STORAGE_KEY = 'bobert-saves';
const LOAD_KEY = 'bobert-load-save'; // the save to load after the page reloads

/** Everything that's saved: [{ id, name, version, savedAt, summary, tracked, data }], newest first. */
export function listSaves() {
  try {
    const saves = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    return Array.isArray(saves) ? saves.sort((a, b) => b.savedAt.localeCompare(a.savedAt)) : [];
  } catch {
    return [];
  }
}

function writeSaves(saves) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(saves));
}

export const canLoad = (save) => save.version === SAVES.version || save.version === 1 || save.version === 2;

/**
 * Brings an older save up to date.
 * Version 1: wood, stone, arrows and golden health are gone, the dodge is everyone's now (Jackson
 * teaches the Perfect Dodge), and the dream powers were reshuffled.
 * Version 2: health was counted in whole hearts; now it's thirds of a heart (HEART = 3), so saved
 * health is x3. (maxHealth isn't saved: it's rebuilt from the class, gear and level.)
 */
function migrate(data, version) {
  if (version === 1) {
    const p = data.player;
    p.knowsPerfectDodge = p.knowsDodge;
    p.hasDreamDash = p.hasDash;
    p.food = (p.food ?? []).map((id) => ({ goldenApple: 'apple', stew: 'bread', feast: 'pie' })[id] ?? id);
    const q = data.quests;
    if (q.wood) q.planks = { stage: q.wood.stage };
    if (q.stone) q.wellStones = { stage: q.stone.stage };
  }
  if (version <= 2 && data.player.health !== undefined) data.player.health *= HEART;
  // Earlier saves and checkpoints could skip the flag on Finn's first lesson.
  const lesson = data.quests?.crystal?.stage;
  if (data.player.hasCrystal || data.player.visitedJungle || ['active', 'turnIn', 'complete'].includes(lesson)) {
    data.player.canSwimFromBeach = true;
  }
  // Active contracts in older saves already let the player through the door.
  for (const [id, q] of Object.entries(data.quests ?? {})) {
    // Old camp pickups give the same share of progress in their new puzzles.
    if (['gems', 'shells', 'planks', 'wellStones'].includes(id) && q.stage === 'active' && Array.isArray(q.progress)) {
      q.progress = { found: q.progress.length };
    }
    if (id.startsWith('dungeon-') && q.stage === 'active' && q.progress === undefined) q.progress = { key: [0, 1, 2] };
  }
  // Older saves had no charge meters. Start with fresh books and an empty ultimate.
  data.player.bookUse ??= {};
  data.player.ultimateCharge ??= 0;
  return data;
}

/** Save the game under `name`. A save with the same name is replaced. Returns the save. */
export function saveGame(game, name) {
  if (game.practice) return;
  const saves = listSaves();
  const old = saves.find((s) => s.name.toLowerCase() === name.toLowerCase());
  const save = {
    id: old?.id ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name,
    version: SAVES.version,
    savedAt: new Date().toISOString(),
    summary: summarize(game),
    tracked: game.questLog.tracked,
    data: saveData(game),
  };
  writeSaves([save, ...saves.filter((s) => s !== old)]);
  game.saveName = name; // the adventure you're playing now: save points save to it
  return save;
}

export function deleteSave(id) {
  writeSaves(listSaves().filter((s) => s.id !== id));
}

/** Restart the game from a save (the page reloads, then applyPendingLoad picks it up). */
export function loadSave(id) {
  sessionStorage.setItem(LOAD_KEY, id);
  location.href = location.pathname + (new URLSearchParams(location.search).has('test') ? '?test' : ''); // drop any ?checkpoint=... (but tests stay tests)
}

/** Called once the fresh game is built: load the save asked for before the reload, if any. */
export function applyPendingLoad(game) {
  worldChests(game); // note the world's chests now, before any puzzle makes more
  let id;
  try {
    id = sessionStorage.getItem(LOAD_KEY);
    sessionStorage.removeItem(LOAD_KEY);
  } catch {
    return null;
  }
  const save = id && listSaves().find((s) => s.id === id);
  if (!save || !canLoad(save)) return null;
  apply(game, migrate(save.data, save.version));
  game.saveName = save.name;
  return save;
}

// ---- What goes into a save ----

const PLAYER_FIELDS = [
  'bookUse', 'ultimateCharge', 'auroraTrials', 'starMemories', 'stormCache', 'verses', 'cascadeGarden',
  'coins', 'health', 'food', 'buffs', 'heartCrystals', 'hasConduit', 'magic', 'swiftCrystal', 'seaCrystal', 'luckyCrystal',
  'visitedFire', 'visitedTulane', 'knowsSpin', 'knowsSkyStrike', 'knowsPerfectDodge', 'hasDoubleJump', 'hasDreamDash',
  'hasDreamHeal', 'hasCrystal', 'hasKey', 'visitedJungle', 'canSwimFromBeach', 'winstonFreed', 'visitedIsle', 'visitedFrost', 'subclassBow',
  'visitedSpring', 'visitedSummer', 'shownAurora', 'heardProphecy', 'briarAlly', 'solAlly', 'reforged', 'wardFreed',
  'xp', 'level', 'levelPicks', // levelling up (see leveling.js)
  'treasures', // royal treasures from the forge, after King Stuart
  'smiteKills', 'smiteReady', // a paladin's Divine Smite
];

/** Every quest in the game (they all belong to someone), in the order they're given out. */
function allQuests(game) {
  return game.entities.flatMap((e) => e.quests ?? []);
}

/** The chests that are part of the world (not ones a puzzle makes later), in a fixed order. */
function worldChests(game) {
  game.worldChests ??= game.entities.filter((e) => e instanceof Chest);
  return game.worldChests;
}

/** Everything a save holds about the game right now (tests compare it before and after loading). */
export function saveData(game) {
  const p = game.player;
  const pos = p.object3d.position;
  const player = Object.fromEntries(PLAYER_FIELDS.map((f) => [f, structuredClone(p[f])]));
  // Coins still flying to Bobert (from a chest just opened, or a monster) count as his already.
  player.coins += game.entities.reduce((sum, e) => sum + (e instanceof Pickup && e.kind === 'coin' ? e.value : 0), 0);
  Object.assign(player, {
    class: p.class,
    subclass: p.subclass,
    weapons: [...p.weapons], // every weapon owned (both classes'), and the one in use for each class
    equipped: { ...p.equipped },
    combos: Object.fromEntries(Object.entries(p.combos).map(([id, moves]) => [id, comboIds(moves)])),
    shieldTier: p.shieldTier,
    bowTier: p.bowTier,
    armor: p.armor,
    position: { x: pos.x, y: p.boat ? 0 : pos.y, z: pos.z },
    facing: p.model.root.rotation.y,
    spawn: { x: p.spawn.x, y: p.spawn.y, z: p.spawn.z }, // the last save crystal touched
    swimming: p.swimming,
    inBoat: !!p.boat,
    look: p.look,
  });
  game.arena.prepareSave(player);
  const quests = {};
  for (const q of allQuests(game)) quests[q.id] = { stage: q.stage, progress: q.stage === 'active' ? q.saveProgress?.() : undefined };
  return {
    player,
    quests,
    world: {
      time: game.dayNight.time,
      weather: game.weather.save(),
      crystals: [...game.crystals.visited],
      seaWays: game.seaWays.save(),
      windRoad: game.windRoad.save(),
      windmill: { ...game.windmill.scores },
      lanternDay: game.fair.spentDay,
      trail: game.trail.save(),
      fieldGuide: game.guide.save(),
      echoTimes: structuredClone(game.arena.records),
      innDisplay: game.inn.featured,
      forgeBuilt: FORGE_SHOP.forgeBuilt,
      pipCrystalShown: !!game.pip?.crystalShown,
      boatBuilt: !!game.boat?.built,
      boat: game.boat?.built ? { x: game.boat.object3d.position.x, z: game.boat.object3d.position.z, heading: game.boat.heading } : undefined,
      trapdoorOpen: !!game.quests.crystal.trapdoor.open,
      caveUnlocked: !game.charibdisCave.locked,
      chests: worldChests(game).flatMap((c, i) => (c.opened ? [i] : [])),
      dungeons: Object.fromEntries((game.dungeons ?? []).map((d) => [d.id, d.saveState()])), // the rooms done in each (fights won, puzzles solved)
    },
  };
}

/** A short line for the save list: where you are and how far along. */
function summarize(game) {
  const p = game.player;
  const pos = p.object3d.position;
  const area = game.arena.round ? 'Echo Arena' : game.suggestions?.areaName(pos.x, pos.y, pos.z) ?? '';
  const done = allQuests(game).filter((q) => q.stage === 'complete').length;
  const where = area ? `${area[0].toUpperCase()}${area.slice(1)} · ` : ''; // "The jungle · ..."
  return `${p.className} · ${where}${p.coins} coins · ${done} quest${done === 1 ? '' : 's'} done`;
}

// ---- Setting a fresh game up from a save ----

function apply(game, data) {
  const toast = game.questLog.toast;
  game.questLog.toast = () => {}; // no "you got..." messages while everything is put back
  try {
    applyPlayer(game, data.player);
    game.guide.load(data.world.fieldGuide);
    applyQuests(game, upgradeQuests(data));
    applyWorld(game, data.world);
    placePlayer(game, data.player);
    for (const point of game.savePoints) point.resumeAt(game.player.object3d.position);
    game.windRoad.load(data.world.windRoad);
    game.windmill.load(data.world.windmill);
  } finally {
    game.questLog.toast = toast;
  }
}

function applyPlayer(game, saved) {
  const p = game.player;
  p.setClass(CLASSES[saved.class] ? saved.class : DEFAULT_CLASS); // saves from before there were classes are warriors
  p.setSubclass(saved.subclass ?? null); // chosen at the Hall of Paths, on Amberfall
  if (saved.shieldTier >= 0) p.giveShield();
  if (saved.shieldTier >= 1) p.upgradeShield();
  if (saved.weapons) {
    for (const id of saved.weapons) p.weapons.add(id);
    Object.assign(p.equipped, saved.equipped);
    if (!p.ownsWeapon(p.weapon.id)) delete p.equipped[p.class]; // (not ours after all? back to the first one)
    p.useWeapon(p.weapon.id);
  } else if ((saved.weaponTier ?? saved.swordTier ?? 0) >= 1) {
    p.upgradeWeapon(); // saves from when there was only one better weapon (swordTier: its name in even older ones)
  }
  if (saved.combos) {
    for (const def of Object.values(CLASSES)) {
      for (const w of def.weapons) if (saved.combos[w.id]) setCombo(p, w, saved.combos[w.id]);
    }
  }
  if (saved.bowTier >= 0) p.giveBow();
  if (saved.bowTier >= 1) p.upgradeBow();
  p.bowTier = Math.max(p.bowTier, saved.bowTier ?? -1); // (kept even by a class that doesn't use a bow)
  p.bow.visible = p.hasBow;
  if (saved.armor) p.giveArmor();
  p.maxHealth += (saved.heartCrystals ?? 0) * CRYSTALS.heart.health; // Pip's heart crystals
  for (const f of PLAYER_FIELDS) if (saved[f] !== undefined) p[f] = saved[f];
  if (game.constellation.complete) p.maxHealth += HEART;
  const health = p.health;
  p.refreshLevelStats(); // the health, speed and so on that the levels give (adds to maxHealth)
  p.health = Math.min(health, p.maxHealth);
  p.shownLevel = p.level; // (no "you learned..." again for abilities from before the save)
  if (saved.look) game.customizer?.wear(saved.look);
  if (saved.spawn) p.spawn.set(saved.spawn.x, saved.spawn.y, saved.spawn.z);
}

/**
 * Saves from when fame (120 of it) brought Tulane's herald: if he'd come (or the king is beaten
 * already), the Deep's quest counts as done, so nobody is sent back for it.
 */
function upgradeQuests(data) {
  const quests = data.quests ?? {};
  const heraldCame = (data.player?.fame ?? 0) >= 120 || quests.king?.stage === 'complete';
  if (heraldCame && quests.deep?.stage !== 'complete') return { ...quests, deep: { stage: 'complete' } };
  return quests;
}

function applyQuests(game, saved) {
  for (const quest of allQuests(game)) {
    const { stage, progress } = saved[quest.id] ?? {};
    if (stage === 'complete') {
      quest.stage = 'complete';
      quest.completedAt = game.elapsed - 9999; // long ago, so the next quest in a chain is ready
      game.questLog.complete(quest.id);
      game.player.winTrophies(game, quest.id, { quiet: true }); // a boss's weapon (saves from before there were trophies get theirs now)
      quest.onFinish(); // what finishing it changed for good (no reward again)
    } else if (stage === 'turnIn') {
      quest.readyToTurnIn();
    } else if (stage === 'active' && !quest.restartsWhenLoaded) {
      quest.start();
      if (progress !== undefined) quest.loadProgress?.(progress);
    }
  }
}

function applyWorld(game, world) {
  game.dayNight.time = world.time;
  game.weather.load(world.weather);
  game.fair.spentDay = world.lanternDay ?? null;
  game.crystals.visited = new Set(world.crystals ?? []);
  // Before world travel, only Amberfall stops were listed. The last
  // stone is still known, even if the player saved back out at sea.
  const spawn = game.player.spawn;
  spawn.y = game.heightAt(spawn.x, spawn.z);
  const anchor = game.crystals.anchorPoint;
  if (anchor) game.crystals.visited.add(anchor.route);
  game.trail.load(world.trail);
  game.seaWays.load(world.seaWays);
  game.arena.records = world.echoTimes ?? {};
  game.inn.restore(world.innDisplay);
  if (world.forgeBuilt && !FORGE_SHOP.forgeBuilt) {
    FORGE_SHOP.forgeBuilt = true;
    FORGE_SHOP.onBuilt?.(); // the forge's big new wing
  }
  if (world.boatBuilt) {
    game.boat.built = true;
    game.boat.object3d.visible = true;
    if (world.boat) {
      // Wherever you left it (out by the jungle, maybe).
      game.boat.object3d.position.x = world.boat.x;
      game.boat.object3d.position.z = world.boat.z;
      game.boat.heading = world.boat.heading ?? 0;
      game.boat.placedFromSave = true;
    }
  }
  const trapdoor = game.quests.crystal.trapdoor;
  if (world.trapdoorOpen && !trapdoor.open) trapdoor.unlock(game);
  if (world.caveUnlocked && game.charibdisCave.locked) game.charibdisCave.unlock(game);
  const chests = worldChests(game);
  for (const i of world.chests) if (chests[i]) chests[i].opened = true;
  for (const d of game.dungeons ?? []) d.restore(game, world.dungeons?.[d.id]);
  if (world.pipCrystalShown && game.pip) {
    game.pip.openShop();
    if (game.quests.crystal.stage === 'complete') game.quests.crystal.pointToTrapdoor();
  }
  // The trapdoor's quest-log line is done once you've met Old Man Keegan.
  if (game.quests.keegan.stage !== 'offer') game.questLog.complete('trapdoor');
}

function placePlayer(game, saved) {
  const { x, y, z } = saved.position;
  game.teleport(x, z, { y, facing: saved.facing, swimming: saved.swimming && !saved.inBoat });
  if (saved.inBoat && game.boat.built) {
    const boat = game.boat;
    if (!boat.placedFromSave) {
      // (older saves only know where Bobert was)
      boat.object3d.position.x = x;
      boat.object3d.position.z = z;
    }
    const heading = boat.heading;
    boat.board(game);
    boat.heading = boat.placedFromSave ? heading : boat.heading;
    const seat = boat.seat();
    game.teleport(seat.x, seat.z, { y: seat.y, facing: boat.heading });
    game.player.boat = boat; // (teleport doesn't take you out of the boat)
  }
}
