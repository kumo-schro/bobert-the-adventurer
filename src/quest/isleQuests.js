import { Quest } from './Quest.js';
import { fragmentNear } from './fragments.js';
import { Collectible } from '../entities/Collectible.js';
import { part } from '../models/character.js';
import { createRng } from '../utils/random.js';
import { SEED } from '../config.js';
import * as THREE from 'three';

// The quests from Amberfall's three villages (their words are in src/data/dialogue.json, wired up
// as AMBERFALL in story.js). Every elder has three, one after another: a job (beat some monsters, or
// find some things), a puzzle, and a boss.

/** Beat `count` monsters that `match(monster)`, anywhere. The arrow points at the nearest one, if there's one close. */
export class IsleHuntQuest extends Quest {
  constructor(game, { story, count, match, what, near = null, ...rest }) {
    super(game, { title: story.title, text: story.text, ...rest });
    this.count = count;
    this.match = match;
    this.what = what; // "amber slimes"
    this.near = near; // where to point when none are about
    this.done = 0;
  }

  onStart() {
    this.done = 0;
    if (!this.watching) (this.game.defeatWatchers ??= []).push((m) => this.defeated(m));
    this.watching = true;
    this.updateObjective();
  }

  defeated(monster) {
    if (this.stage !== 'active' || !this.match(monster)) return;
    this.done++;
    if (this.done >= this.count) this.readyToTurnIn(`That's ${this.count} ${this.what}!`);
    else this.updateObjective();
  }

  saveProgress() {
    return this.done;
  }

  loadProgress(done) {
    this.done = Math.min(done, this.count - 1);
    this.updateObjective();
  }

  nearest() {
    const p = this.game.player.object3d.position;
    let best = null;
    for (const m of this.game.monsters) {
      if (!this.match(m)) continue;
      const d = m.object3d.position.distanceTo(p);
      if (d < 70 && (!best || d < best.d)) best = { m, d };
    }
    return best?.m ?? null;
  }

  updateObjective(focus = true) {
    const wait = this.id === 'nightBats' && !this.game.dayNight.isNight;
    this.game.questLog.set(this.id, {
      title: this.title, focus,
      objective: wait ? 'Rest until dusk at the Hollowmere crystal' : `Defeat ${this.what} (${this.done}/${this.count})`,
      target: wait ? this.game.crystals.stops.find(s => s.stop === 'Hollowmere') : () => this.nearest() ?? this.near,
    });
  }

  update(_dt, game) {
    if (this.stage !== 'active' || this.id !== 'nightBats' || this.night === game.dayNight.isNight) return;
    this.night = game.dayNight.isNight;
    this.updateObjective(false); // Dawn and dusk shouldn't switch the player's tracked quest.
  }
}

/** A shiny golden acorn. */
function createAcorn() {
  const g = new THREE.Group();
  part(g, [0.5, 0.55, 0.5], '#ffcf3f', [0, 0.35, 0], { emissive: '#ffb300' });
  part(g, [0.6, 0.2, 0.6], '#8a5a35', [0, 0.7, 0]);
  part(g, [0.08, 0.2, 0.08], '#5e3b22', [0, 0.88, 0]);
  return g;
}

/** A rolled-up scroll from the royal library, tied with a blue ribbon. */
export function createScroll() {
  const g = new THREE.Group();
  part(g, [0.7, 0.3, 0.3], '#f3e6c4', [0, 0.3, 0]);
  part(g, [0.12, 0.36, 0.36], '#2f5fb8', [0, 0.3, 0]);
  for (const s of [-1, 1]) part(g, [0.08, 0.36, 0.36], '#c9a15a', [s * 0.38, 0.3, 0]);
  return g;
}

/** A golden flower from the castle gardens. */
export function createGoldFlower() {
  const g = new THREE.Group();
  part(g, [0.08, 0.5, 0.08], '#3fae3a', [0, 0.25, 0]);
  part(g, [0.4, 0.12, 0.4], '#ffcf3f', [0, 0.55, 0], { emissive: '#ffb300' });
  part(g, [0.16, 0.14, 0.16], '#2f5fb8', [0, 0.6, 0]);
  return g;
}

/** Find `count` things (golden acorns, unless `model` says otherwise) in the grass round a village. */
export class IsleCollectQuest extends Quest {
  constructor(game, { story, count, island, village, itemName, model = createAcorn, color = '#ffcf3f', ...rest }) {
    super(game, { title: story.title, text: story.text, ...rest });
    this.model = model;
    this.color = color;
    this.count = count;
    this.island = island;
    this.village = village;
    this.itemName = itemName;
    this.items = [];
  }

  onStart() {
    const { game, island, village } = this;
    const rng = createRng(SEED + 311);
    const c = village.center;
    this.items = [];
    for (let attempt = 0; attempt < 2000 && this.items.length < this.count; attempt++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(village.radius + 4, village.radius + 45);
      const x = c.x + Math.cos(a) * d;
      const z = c.z + Math.sin(a) * d;
      if (!island.isInside(x, z, 6) || island.isKeptClear(x, z, 1)) continue;
      if (game.colliders.some((col) => col.radius && Math.hypot(col.x - x, col.z - z) < col.radius + 1.5)) continue;
      if (this.items.some((g) => Math.hypot(g.object3d.position.x - x, g.object3d.position.z - z) < 14)) continue;
      const item = game.add(new Collectible({ x, z }, { color: this.color, model: this.model() }));
      item.onCollect = () => this.collected(item);
      this.items.push(item);
    }
    this.count = this.items.length;
    this.all = [...this.items];
    this.updateObjective();
  }

  saveProgress() {
    return this.all.flatMap((g, i) => (this.items.includes(g) ? [] : [i]));
  }

  loadProgress(found) {
    for (const i of found) if (this.all[i]) this.game.remove(this.all[i]);
    this.items = this.all.filter((_, i) => !found.includes(i));
    this.updateObjective();
  }

  collected(item) {
    this.items = this.items.filter((g) => g !== item);
    if (!this.items.length) this.readyToTurnIn(`You found all the ${this.itemName}s!`);
    else {
      this.game.questLog.toast(`Found a ${this.itemName}! (${this.count - this.items.length}/${this.count})`);
      this.updateObjective();
    }
  }

  updateObjective() {
    const p = this.game.player.object3d.position;
    this.setObjective(`Find the ${this.itemName}s round ${this.village.name} (${this.count - this.items.length}/${this.count})`, () =>
      [...this.items].sort((a, b) => a.object3d.position.distanceTo(p) - b.object3d.position.distanceTo(p))[0] ?? null,
    );
  }
}

/** Solve a puzzle (see world/IslePuzzles.js), then open the chest it leaves. */
export class IslePuzzleQuest extends Quest {
  constructor(game, { story, puzzle, objective, ...rest }) {
    super(game, { title: story.title, text: story.text, ...rest });
    this.puzzle = puzzle;
    this.objective = objective;
  }

  onStart() {
    this.puzzle.activate();
    this.setObjective(this.objective, this.puzzle);
    this.puzzle.onSolved = (chest) => {
      this.setObjective('Open the treasure chest', chest);
      chest.onOpen = () => this.readyToTurnIn();
    };
  }

  // Saved after solving it, but before opening the chest? The chest is waiting when the game loads.
  saveProgress() {
    return this.puzzle.solved ? 'solved' : undefined;
  }

  loadProgress(saved) {
    if (saved === 'solved') this.puzzle.finish(this.game, { quiet: true });
  }
}

/**
 * Beat a boss (made by `make()`, in its clearing past the village). Knocked out? It goes away
 * until you ask the elder again. Saved in the middle of the fight? It starts again.
 */
export class IsleBossQuest extends Quest {
  constructor(game, { story, make, objective, ...rest }) {
    super(game, { title: story.title, text: story.text, ...rest });
    this.make = make;
    this.objective = objective;
    this.restartsWhenLoaded = true;
  }

  onStart() {
    this.boss = this.game.add(this.make());
    this.boss.onDefeated = () => {
      this.boss = null;
      this.readyToTurnIn(`You defeated ${this.title}!`);
    };
    this.setObjective(this.objective, this.boss);
  }

  update() {
    const { game } = this;
    if (this.stage !== 'active' || !game.player.dead || !this.boss) return;
    for (const m of [this.boss, ...(this.boss.minions ?? [])]) if (game.monsters.includes(m)) game.remove(m);
    this.boss = null;
    this.stage = 'offer';
    game.questLog.remove(this.id);
    game.onStoryStep?.();
  }
}

/**
 * Explore one of Amberfall's dungeons (world/Dungeon.js) and open the treasure chest at the
 * bottom. Follow the trail of key pieces to its door, then clear the rooms one by one. Already found
 * its treasure before Ida asked? Then it's done straight away.
 */
export class DungeonQuest extends Quest {
  constructor(game, { story, dungeon, ...rest }) {
    super(game, { title: story.title, text: story.text, ...rest });
    this.objective = story.objective;
    this.dungeon = dungeon;
    dungeon.expedition = this;
    this.found = [];
    this.fragments = [];
    dungeon.onCleared = () => {
      if (this.stage === 'active') this.readyToTurnIn();
    };
  }

  get unlocked() {
    // Older saves may already have explored rooms without a contract from Ida.
    return this.stage === 'complete' || this.stage === 'turnIn' || this.found.length === 3 ||
      this.dungeon.cleared || this.dungeon.saveState().length > 0;
  }

  onStart() {
    if (this.dungeon.cleared) return this.readyToTurnIn();
    if (this.unlocked) {
      this.found = [0, 1, 2]; // A returning explorer already knows the way in.
      return this.pointAhead();
    }
    const { game, dungeon } = this;
    const index = game.dungeons.indexOf(dungeon);
    const v = game.pathIsle.villages[index];
    this.village = v.def.name;
    const road = { x: v.center.x + v.toHall.x * 14, z: v.center.z + v.toHall.z * 14 };
    const color = ['#ffaf25', '#8ee6ff', '#ffe868'][index];
    this.fragments = [road, v.puzzleSpot, v.bossSpot].map((spot, i) =>
      fragmentNear(game, spot, color, () => {
        this.found.push(i);
        this.fragments[i] = null;
        this.pointAhead();
        if (this.unlocked) game.questLog.toast(`${dungeon.name} key complete!`, { icon: '🔑' });
      }));
    this.pointAhead();
  }

  pointAhead() {
    if (this.unlocked) this.setObjective(this.objective, () => this.dungeon.nextTarget(this.game));
    else this.setObjective(`Gather key pieces near ${this.village} · ${this.found.length}/3`,
      () => this.fragments.find(Boolean));
  }

  saveProgress() {
    return { key: [...this.found] };
  }

  loadProgress({ key }) {
    this.found = [...key];
    for (const i of this.found) {
      this.game.remove(this.fragments[i]);
      this.fragments[i] = null;
    }
    this.pointAhead();
  }
}
