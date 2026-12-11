import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { stoneTexture, basaltTexture, texturedVoxelMaterial, blockMaterial, cobbleMaterial, dirtMaterial, basaltMaterial } from '../core/textures.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { Chest } from '../entities/Chest.js';
import { Spider } from '../entities/Spider.js';
import { monsterStats } from '../data/db.js';
import { DUNGEON_MONSTERS, GUARDIANS, QueenSkitter } from '../entities/DungeonMonsters.js';
import { PushBlocks, Braziers, LightBeams } from './DungeonPuzzles.js';
import { DUNGEON_LAYOUTS } from './dungeonLayouts.js';
import { DUNGEONS, SEED } from '../config.js';
import { DUNGEON_TEXT } from '../story.js';
import { keyName } from '../controls.js';

const WALL = 4; // how tall the walls are
const CORRIDOR = 2; // half the width of the corridors between the rooms
const GAP = 8; // how long the corridors are, wall to wall
const EARTH = 7; // how far the dark earth reaches past the walls

const stoneMaterial = texturedVoxelMaterial(stoneTexture);
// Fade a window around Bobert, even with the camera right on a corner between wall chunks.
const cutawayStone = texturedVoxelMaterial(stoneTexture, { fadeNearCamera: true });
const cutawayEarth = texturedVoxelMaterial(basaltTexture, { fadeNearCamera: true });
const glowMaterial = new THREE.MeshBasicMaterial(); // amber veins, crystals and torch flames glow in the dark

// How each dungeon looks.
const STYLES = {
  mine: {
    floor: ['#6b5338', '#5f4a32', '#76603f'],
    paving: dirtMaterial,
    wall: ['#7a5a3c', '#6b4e33', '#86664a'],
    earth: ['#2e2116', '#35271a'],
    glow: ['#ffb347', '#ff9a1f', '#ffcf3f'],
    veins: 0.07,
    beams: '#5e3b22', // wooden supports along the walls
    block: '#a08a6a',
    blockTrim: '#7a6448',
  },
  caves: {
    floor: ['#3e4452', '#454b5a', '#383e4b'],
    paving: basaltMaterial,
    wall: ['#4d4f63', '#55576d', '#44465a'],
    earth: ['#15141d', '#1b1a25'],
    glow: ['#b98cff', '#7af0ff', '#ff6bd5'],
    veins: 0.09,
    block: '#7d7f94',
    blockTrim: '#5f6175',
    blockMark: '#b98cff',
  },
  vault: {
    floor: ['#e8dcc0', '#d9cba8'],
    paving: cobbleMaterial,
    checker: true,
    wall: ['#d9c49a', '#cdb68a', '#e3d1ab'],
    earth: ['#2a2016', '#30251a'],
    glow: ['#ffcf3f', '#ffe08a'],
    veins: 0.02,
    trim: '#c9912a', // a gold stripe along the top of the walls
    block: '#e0cfa6',
    blockTrim: '#c9912a',
  },
};

/** How far (x, z) is from a rectangle { x, z, hx, hz } (0 inside it). */
function rectDistance(x, z, r) {
  const dx = Math.max(0, Math.abs(x - r.x) - r.hx);
  const dz = Math.max(0, Math.abs(z - r.z) - r.hz);
  return Math.hypot(dx, dz);
}

// ---- Rooms ----

/** A room of a dungeon. `done` rooms let you through the door on their north side. */
class Room {
  constructor(dungeon, def, index, center, half) {
    this.dungeon = dungeon;
    this.def = def;
    this.kind = def.kind;
    this.index = index;
    this.center = center;
    this.half = half;
    this.cleared = true;
    this.fighting = false;
    this.savable = false; // (rooms that change: fights, guardians and puzzles)
  }

  isDone() {
    return this.cleared;
  }

  /** Is the player (or any point) inside the room, at least `margin` from its walls? */
  contains(p, margin = 0) {
    return Math.abs(p.x - this.center.x) < this.half - margin && Math.abs(p.z - this.center.z) < this.half - margin;
  }

  /** Where the quest arrow points while this is the room to get through. */
  target() {
    return { questPosition: new THREE.Vector3(this.center.x, 0, this.center.z) };
  }

  onAdd() {}

  update() {}

  restore() {
    this.cleared = true;
  }

  /** A hint, the first time you walk into a room that needs one. */
  hint(game) {
    if (this.hinted || this.isDone()) return;
    if (!this.contains(game.player.object3d.position, 1)) return;
    this.hinted = true;
    const text = DUNGEON_TEXT.hints[this.kind];
    const use = game.touchControls?.enabled ? 'Use' : keyName(game.input.bindings.interact[0]);
    if (text) game.questLog?.toast(text.replace(/(press )T\b/gi, `$1${use}`), { seconds: 7, icon: '🧩' });
  }
}

/** Where you come down: the stairs back up to Amberfall. */
class EntryRoom extends Room {
  update(dt, game) {
    const p = game.player.object3d.position;
    const s = this.dungeon.stairs;
    const d = Math.hypot(p.x - s.x, p.z - s.z);
    if (d < 2.2 && !game.player.dead) game.dialog.offerInteraction(`Press T to climb the stairs up to Amberfall`, d, () => this.dungeon.leave(game));
  }
}

/** The treasure at the bottom (its chest is added by Dungeon.placeTreasure), and a rope up. */
class VaultRoom extends Room {
  constructor(...args) {
    super(...args);
    this.rope = { x: this.center.x - 3.5, z: this.center.z + this.half - 1.6 };
    this.chestSpot = { x: this.center.x + 1, z: this.center.z + 1.5 };
  }

  update(dt, game) {
    const p = game.player.object3d.position;
    const d = Math.hypot(p.x - this.rope.x, p.z - this.rope.z);
    if (d < 1.8 && !game.player.dead) game.dialog.offerInteraction('Press T to climb the rope up to Amberfall', d, () => this.dungeon.leave(game));
  }

  target() {
    const chest = this.dungeon.chest;
    if (chest && !chest.opened) return chest;
    return { questPosition: new THREE.Vector3(this.rope.x, 0, this.rope.z) };
  }
}

/**
 * Walk in and the doors slam shut behind you: beat every monster to open them. Knocked out (or
 * gone)? The monsters go, and the doors open again: it starts over when you come back.
 */
class FightRoom extends Room {
  constructor(...args) {
    super(...args);
    this.cleared = false;
    this.savable = true;
    this.monsters = [];
  }

  update(dt, game) {
    if (this.cleared) return;
    const player = game.player;
    const p = player.object3d.position;
    if (!this.fighting) {
      if (!player.dead && !game.isUiOpen() && this.contains(p, 1.2)) this.start(game);
      return;
    }
    // The fight includes the half-corridors up to both gates. Rolling or being
    // knocked into one shouldn't make the monsters disappear.
    if (player.dead || !this.contains(p, -GAP / 2)) {
      this.reset(game);
      return;
    }
    this.monsters = this.monsters.filter((m) => m.health > 0 && game.monsters.includes(m));
    if (this.beaten()) this.finish(game);
    else if (!game.isUiOpen()) this.whileFighting(dt, game);
  }

  beaten() {
    return !this.monsters.length;
  }

  whileFighting() {}

  /** Spots for `n` monsters across the far half of the room. */
  spots(n) {
    const { x, z } = this.center;
    const across = Math.min(3, (this.half * 2 - 4) / Math.max(1, n - 1));
    return Array.from({ length: n }, (_, i) => ({ x: x + (i - (n - 1) / 2) * across, z: z + this.half * 0.4 + (i % 2) * 1.5 }));
  }

  start(game) {
    this.fighting = true;
    this.spawn(game);
    game.sound?.play('close', { volume: 1.5 });
    game.cameraRig?.shake(0.15);
  }

  spawn(game) {
    const names = this.def.monsters ?? [];
    this.spots(names.length).forEach((spot, i) => this.add(game, DUNGEON_MONSTERS[names[i]](spot)));
    game.questLog?.toast(DUNGEON_TEXT.hints.fight, { icon: '⚔️' });
  }

  add(game, monster) {
    monster.aggro = true; // (they know you're here)
    game.add(monster);
    this.monsters.push(monster);
    const pos = monster.object3d.position;
    game.particles?.burst(new THREE.Vector3(pos.x, pos.y + 0.8, pos.z), { count: 16, colors: this.dungeon.style.glow, speed: 4, size: 0.14 });
    return monster;
  }

  finish(game) {
    this.cleared = true;
    this.fighting = false;
    game.sound?.play('open', { volume: 1.5 });
    game.questLog?.toast('The doors swing open!', { icon: '🔓' });
  }

  reset(game) {
    for (const m of this.monsters) if (game.monsters.includes(m)) game.remove(m);
    this.monsters = [];
    this.fighting = false;
  }

  target(game) {
    if (!this.fighting) return super.target(game);
    const p = game.player.object3d.position;
    let nearest = null;
    for (const m of this.monsters) {
      if (!nearest || m.object3d.position.distanceToSquared(p) < nearest.object3d.position.distanceToSquared(p)) nearest = m;
    }
    return nearest ?? super.target(game);
  }
}

/** A fight with one big guardian (with a big health bar). Queen Skitter calls little spiders too. */
class GuardianRoom extends FightRoom {
  spawn(game) {
    const { x, z } = this.center;
    this.guardian = this.add(game, GUARDIANS[this.def.guardian]({ x, z: z + this.half * 0.4 }));
    this.callTimer = 3;
    game.questLog?.toast(`${this.guardian.boss} wakes up!`, { icon: '⚠️', seconds: 4 });
  }

  beaten() {
    return !this.monsters.includes(this.guardian);
  }

  /** Queen Skitter's little spiders, scuttling out from the walls now and then. */
  whileFighting(dt, game) {
    if (!(this.guardian instanceof QueenSkitter)) return;
    const calls = this.guardian.stats;
    this.callTimer -= dt;
    if (this.callTimer > 0) return;
    this.callTimer = calls.callEvery;
    if (this.monsters.length - 1 >= calls.callMost) return;
    const { x, z } = this.center;
    for (let i = 0; i < calls.callCount; i++) {
      const side = calls.callCount > 1 ? (i / (calls.callCount - 1)) * 2 - 1 : 0; // from -1 (left wall) to 1 (right)
      this.add(game, new Spider({ x: x + side * (this.half - 1.5), z: z + (Math.random() - 0.5) * this.half }, monsterStats('amberSpider')));
    }
    game.questLog?.toast(`${this.guardian.boss} calls her spiders!`);
  }

  finish(game) {
    // Her little spiders scatter.
    for (const m of this.monsters) {
      if (!game.monsters.includes(m)) continue;
      game.particles?.burst(m.object3d.position.clone().setY(0.6), { count: 10, colors: m.colors, speed: 3, size: 0.12 });
      game.remove(m);
    }
    this.monsters = [];
    super.finish(game);
  }
}

/** A puzzle (see DungeonPuzzles.js): solve it and the door opens. */
class PuzzleRoom extends Room {
  constructor(...args) {
    super(...args);
    this.cleared = false;
    this.savable = true;
  }

  isDone() {
    return !!this.puzzle?.solved;
  }

  onAdd(game) {
    const Kind = { blocks: PushBlocks, braziers: Braziers, beams: LightBeams }[this.kind];
    const def = { burn: DUNGEONS.burn, ...this.def };
    this.puzzle = game.add(new Kind(this, def, this.dungeon.style));
  }

  update(dt, game) {
    this.hint(game);
  }

  target(game) {
    this.puzzle.guide(game.player.object3d.position);
    return this.puzzle;
  }

  restore(game) {
    if (!this.puzzle.solved) this.puzzle.finish(game, { quiet: true });
  }
}

const ROOMS = { entry: EntryRoom, vault: VaultRoom, fight: FightRoom, guardian: GuardianRoom, blocks: PuzzleRoom, braziers: PuzzleRoom, beams: PuzzleRoom };

// ---- The dungeon ----

/**
 * One of Amberfall's dungeons: a line of rooms under the ground, from the stairs down (south) to
 * the treasure (north), joined by corridors with iron gates. A room's gate opens when it's done
 * (its monsters beaten, or its puzzle solved). Built far away from everything, like Keegan's
 * cellar: its door on Amberfall (DungeonDoor) takes you down, and the stairs (or the rope by
 * the treasure) bring you back up. Its rooms are in DUNGEON_LAYOUTS, its words in DUNGEON_TEXT.
 * Exposes `arrive`, `stairs`, `saveSpot`, `rooms`, `chest` (once placeTreasure has run), `door`.
 * `onCleared()` is called when its treasure chest is opened.
 */
export class Dungeon extends Entity {
  constructor(id) {
    super();
    this.id = id;
    this.def = DUNGEON_LAYOUTS[id];
    this.text = DUNGEON_TEXT[id];
    this.name = this.text.name;
    this.style = STYLES[this.def.style];
    this.rng = createRng(SEED + this.def.seed);
    const { x, z } = DUNGEONS.places[id];
    this.x = x;
    let at = z;
    let before = 0;
    this.rooms = this.def.rooms.map((def, i) => {
      const half = def.half ?? DUNGEONS.room;
      if (i > 0) at += before + GAP + half;
      before = half;
      return new ROOMS[def.kind](this, def, i, { x, z: at }, half);
    });
    const first = this.rooms[0];
    const last = this.rooms.at(-1);
    this.south = first.center.z - first.half;
    this.north = last.center.z + last.half;
    this.vault = last;
    // The floor: the rooms, and the corridors between them (each with a gate in the middle).
    this.rects = this.rooms.map((r) => ({ x, z: r.center.z, hx: r.half, hz: r.half }));
    this.gates = [];
    for (let i = 0; i + 1 < this.rooms.length; i++) {
      const a = this.rooms[i].center.z + this.rooms[i].half;
      const b = this.rooms[i + 1].center.z - this.rooms[i + 1].half;
      this.rects.push({ x, z: (a + b) / 2, hx: CORRIDOR, hz: (b - a) / 2 + 2 }); // (reaching into both rooms, so there's no seam where they meet)
      this.gates.push({ room: i, z: (a + b) / 2, open: true, sink: 1 });
    }
    this.arrive = { x, z: this.south + 3.4, facing: 0 };
    this.stairs = { x, z: this.south + 1.2 };
    this.saveSpot = { x: x - 3.5, z: first.center.z + 1 };
    this.door = null; // (its DungeonDoor on Amberfall)
    this.chest = null;
    this.onCleared = null;
    this.build();
    this.updateGates(0);
  }

  /** On the floor (rooms and corridors), `margin` in from the walls? (Gates don't count.) */
  floorAt(x, z, margin = 0) {
    if (z < this.south + margin || z > this.north - margin) return false;
    return this.rects.some((r) => Math.abs(x - r.x) < r.hx - margin && Math.abs(z - r.z) < r.hz - margin);
  }

  isInside(x, z, margin = 0) {
    if (!this.floorAt(x, z, 0.5 + margin)) return false;
    // A closed gate stops you (and the monsters).
    return !this.gates.some((g) => !g.open && Math.abs(x - this.x) < CORRIDOR + 0.5 && Math.abs(z - g.z) < 0.6 + Math.max(0, margin));
  }

  heightAt(x, z) {
    return this.floorAt(x, z) ? 0 : null;
  }

  /** Somewhere down here (or in its walls)? */
  contains(x, z) {
    return Math.abs(x - this.x) < 40 && z > this.south - 30 && z < this.north + 30;
  }

  /** The treasure has been found (its chest opened). */
  get cleared() {
    return !!this.chest?.opened;
  }

  build() {
    const { rng, style } = this;
    const X = this.x;
    const widest = Math.max(...this.rooms.map((r) => r.half));
    const floor = new VoxelBuilder();
    const walls = new VoxelBuilder();
    const earth = new VoxelBuilder();
    const glow = new VoxelBuilder();
    const wood = new VoxelBuilder();
    // The stairs up, cut into the south wall of the first room.
    const stairs = (x, z) => Math.abs(x - X) < 1.5 && z < this.south && z > this.south - 5;
    for (let ix = Math.floor(X - widest - EARTH); ix < X + widest + EARTH; ix++) {
      for (let iz = Math.floor(this.south - EARTH); iz < this.north + EARTH; iz++) {
        const x = ix + 0.5;
        const z = iz + 0.5;
        const d = Math.min(...this.rects.map((r) => rectDistance(x, z, r)));
        if (d === 0) {
          const color = style.checker ? style.floor[(ix + iz) & 1] : rng.pick(style.floor);
          floor.add(x, -0.5, z, vary(color, rng, 0.04));
        } else if (stairs(x, z)) {
          const h = Math.min(WALL, (this.south - z) * 0.9);
          floor.box(x, h / 2 - 0.25, z, 1, h + 0.5, 1, vary(style.floor[0], rng, 0.04));
        } else if (d < 1.2) {
          walls.box(x, WALL / 2, z, 1, WALL, 1, vary(rng.pick(style.wall), rng, 0.05));
          if (rng.chance(style.veins)) glow.box(x, rng.range(0.6, WALL - 0.6), z, 1.06, rng.range(0.2, 0.5), 1.06, rng.pick(style.glow));
          if (style.trim) glow.box(x, WALL - 0.3, z, 1.02, 0.2, 1.02, style.trim);
        } else if (d < EARTH) {
          earth.box(x, WALL / 2, z, 1, WALL, 1, vary(rng.pick(style.earth), rng, 0.05));
        }
      }
    }
    // Daylight shining down the stairs.
    const beam = new THREE.Mesh(new THREE.BoxGeometry(3, WALL + 2, 3), new THREE.MeshBasicMaterial({ color: '#fff6c9', transparent: true, opacity: 0.12, depthWrite: false }));
    beam.position.set(X, (WALL + 2) / 2, this.south - 2.5);
    this.object3d.add(beam);
    for (const room of this.rooms) this.decorate(room, { glow, wood, walls });
    for (const gate of this.gates) this.buildGate(gate, { walls, glow, wood });

    this.object3d.add(
      floor.build({ merge: true, cullBottom: true, chunk: 24, castShadow: false, material: style.paving }),
      walls.build({ merge: true, chunk: 24, material: cutawayStone }),
      earth.build({ merge: true, chunk: 24, cullBottom: true, castShadow: false, material: cutawayEarth }),
      wood.build({ merge: true, material: blockMaterial }),
      glow.build({ merge: true, castShadow: false, receiveShadow: false, material: glowMaterial }),
    );
  }

  /** Torches on the side walls, and each dungeon's own touches. */
  decorate(room, { glow, wood }) {
    const { x, z } = room.center;
    const h = room.half;
    for (const side of [-1, 1]) {
      const wx = x + side * (h - 0.15);
      for (const dz of [-h / 2, h / 2]) {
        wood.box(wx, 2.2, z + dz, 0.3, 0.6, 0.3, '#3b2a1a');
        glow.box(wx, 2.65, z + dz, 0.26, 0.4, 0.26, '#ff9a1f');
        glow.box(wx, 2.95, z + dz, 0.16, 0.25, 0.16, '#ffd23f');
      }
      if (this.style.beams) {
        // Pit props and brass caps. Leave the door clear for the camera.
        for (let dz = -h + 1.5; dz < h - 1; dz += 4.5) {
          wood.box(wx, WALL / 2, z + dz, 0.4, WALL, 0.4, this.style.beams);
          wood.box(wx, WALL - 0.4, z + dz, 0.58, 0.45, 0.8, '#b17c39');
        }
        const span = h - CORRIDOR;
        wood.box(x + side * (h - span / 2), WALL - 0.25, z - h + 0.2, span, 0.4, 0.4, this.style.beams);
      } else if (this.id === 'caves') {
        // Clusters growing out of the rock on either side of the way ahead.
        for (let i = -1; i <= 1; i++) {
          const cx = x + side * (h - 2 + i * 0.45);
          const height = i === 0 ? 2.8 : i === side ? 1.9 : 1.2;
          const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -side * i * 0.32);
          wood.box(cx, height / 2, z + h - 0.17, 0.45, height, 0.48, '#8056ad', tilt);
          glow.box(cx + side * i * height * 0.16, height, z + h - 0.17, 0.34, 0.45, 0.36, this.style.glow[i + 1], tilt);
        }
      } else if (this.id === 'vault') {
        // Turquoise panels with a little gold sun in relief.
        const cx = x + side * (h - 2);
        const cz = z + h - 0.08;
        wood.box(cx, 2, cz, 2.1, WALL, 0.16, '#1b777f');
        for (const y of [0.4, WALL - 0.4]) glow.box(cx, y, cz - 0.1, 2.1, 0.12, 0.08, this.style.trim);
        glow.box(cx, 2, cz - 0.1, 0.72, 0.72, 0.12, '#ffe08a');
        for (const sign of [-1, 1]) {
          glow.box(cx + sign * 0.66, 2, cz - 0.1, 0.34, 0.16, 0.12, '#ffb347');
          glow.box(cx, 2 + sign * 0.74, cz - 0.1, 0.16, 0.5, 0.12, '#ffb347');
        }
      }
    }
    if (room.kind === 'vault') {
      // Heaps of gold and gems round the walls.
      for (let i = 0; i < 26; i++) {
        const a = this.rng.range(0, Math.PI * 2);
        const gx = x + Math.cos(a) * (h - 0.9);
        const gz = z + Math.sin(a) * (h - 0.9);
        glow.box(gx, 0.2, gz, this.rng.range(0.4, 0.9), this.rng.range(0.2, 0.5), this.rng.range(0.4, 0.9), this.rng.pick(['#ffcf3f', '#ffe08a', '#ff6bd5', '#7af0ff']));
      }
      // The rope up, in a shaft of daylight.
      const { rope } = room;
      wood.box(rope.x, WALL / 2 + 1, rope.z, 0.14, WALL + 2, 0.14, '#c9a15a');
      for (let y = 0.5; y < WALL; y += 0.65) wood.box(rope.x, y, rope.z, 0.28, 0.2, 0.28, '#875424');
      const light = new THREE.Mesh(new THREE.BoxGeometry(1.6, WALL + 2, 1.6), new THREE.MeshBasicMaterial({ color: '#fff6c9', transparent: true, opacity: 0.14, depthWrite: false }));
      light.position.set(rope.x, (WALL + 2) / 2, rope.z);
      this.object3d.add(light);
    }
  }

  /** An iron gate across a corridor, in a stone frame. Open, it sinks into the floor. */
  buildGate(gate, { walls, glow, wood }) {
    const X = this.x;
    // Floor inlays lead toward the treasure. In the mine the path follows old cart tracks.
    for (const side of [-1, 1]) {
      if (this.style.beams) wood.box(X + side * 0.92, 0.05, gate.z, 0.15, 0.1, GAP, '#a2a3ab');
      for (let i = 0; i < 3; i++) glow.box(X + side * (0.11 + i * 0.22), 0.06, gate.z - i * 0.22, 0.22, 0.04, 0.34, this.style.glow[0]);
    }
    if (this.style.beams) {
      for (let i = 0.5; i < GAP; i++) wood.box(X, 0.015, gate.z - GAP / 2 + i, 2.5, 0.05, 0.26, this.style.beams);
    }
    walls.box(X, WALL - 0.3, gate.z, CORRIDOR * 2 + 0.6, 0.6, 0.8, '#6f7480');
    const iron = new VoxelBuilder();
    for (let bx = -CORRIDOR + 0.5; bx < CORRIDOR; bx += 0.6) iron.box(bx, (WALL - 0.6) / 2, 0, 0.14, WALL - 0.6, 0.14, '#3b3b3b');
    for (const y of [0.8, 2.2]) iron.box(0, y, 0, CORRIDOR * 2, 0.14, 0.12, '#3b3b3b');
    const bars = iron.build({ merge: true, material: blockMaterial });
    bars.position.set(X, -WALL, gate.z);
    this.object3d.add(bars);
    gate.bars = bars;
  }

  onAdd(game) {
    game.lands.push(this);
    (game.dungeons ??= []).push(this);
    game.cameraBlockers.push(...this.gates.map((g) => g.bars));
    for (const room of this.rooms) room.onAdd(game);
    this.setActive(false);
  }

  /** Keep underground scenery and camera raycasts out of the overworld. */
  setActive(active) {
    this.active = active;
    this.object3d.visible = active;
    for (const room of this.rooms) if (room.puzzle) room.puzzle.object3d.visible = active;
  }

  /** The treasure chest in the last room. (Added after the rest of the world's chests: see main.js.) */
  placeTreasure(game) {
    const spot = this.vault.chestSpot;
    this.chest = game.add(new Chest(spot, { coins: DUNGEONS.chests[this.id], facing: Math.PI }));
    this.chest.onOpen = () => {
      game.questLog?.toast(`You found the treasure of ${this.name}!`, { icon: '👑', seconds: 5 });
      this.onCleared?.();
    };
  }

  /** Down the stairs from the door on Amberfall. */
  enter(game) {
    this.setActive(true);
    this.updateGates(0);
    game.player.boat = null;
    game.teleport(this.arrive.x, this.arrive.z, { facing: this.arrive.facing });
    game.sound?.play('step');
    game.questLog?.toast(`${this.name[0].toUpperCase()}${this.name.slice(1)}`, { icon: '🕯️', seconds: 3 });
  }

  /** Back up to the door on Amberfall. */
  leave(game) {
    const { x, z } = this.door.front;
    game.teleport(x, z, { facing: Math.atan2(this.door.toward.x, this.door.toward.z) });
    game.sound?.play('step');
  }

  /** The rope by the treasure is a shortcut once the last gate is open. */
  exitFor(p) {
    const rope = this.vault.rope;
    const distance = (to) => (p.x - to.x) ** 2 + (p.z - to.z) ** 2;
    if (distance(rope) < distance(this.stairs) && this.gates.every((g) => g.open)) return rope;
    return this.stairs;
  }

  /** Where the quest arrow points: the door (from outside), then the next room to get through, then the treasure. */
  nextTarget(game) {
    const p = game.player.object3d.position;
    if (!this.contains(p.x, p.z)) return this.door;
    const room = this.rooms.find((r) => !r.isDone()) ?? this.vault;
    return room.target(game);
  }

  /** The rooms done for good (for saves.js): fights won and puzzles solved. */
  saveState() {
    return this.rooms.flatMap((r, i) => (r.savable && r.isDone() ? [i] : []));
  }

  restore(game, done = []) {
    for (const i of done) this.rooms[i]?.restore(game);
    this.updateGates(0);
  }

  updateGates(dt) {
    for (const gate of this.gates) {
      const room = this.rooms[gate.room];
      gate.open = room.isDone() && !room.fighting && !this.rooms[gate.room + 1].fighting;
      const want = gate.open ? 1 : 0;
      gate.sink = dt === 0 ? want : gate.sink + Math.sign(want - gate.sink) * Math.min(Math.abs(want - gate.sink), dt * (gate.open ? 1.5 : 6));
      gate.bars.position.y = -gate.sink * WALL;
      gate.bars.visible = this.active && gate.sink < 1;
    }
  }

  update(dt, game) {
    const p = game.player.object3d.position;
    const inside = this.contains(p.x, p.z);
    if (!inside && !this.active) return;
    if (inside !== this.active) this.setActive(inside); // one final update on leaving to reset any fight
    for (const room of this.rooms) room.update(dt, game);
    this.updateGates(dt);
  }
}

/**
 * The way down into a dungeon, out in the wilds of Amberfall: a stone doorway in a rocky mound,
 * with torches either side. `toward` is the way it faces; you stand at `front` and press T.
 */
export class DungeonDoor extends Entity {
  constructor({ x, z, toward }, dungeon) {
    super();
    this.dungeon = dungeon;
    dungeon.door = this;
    this.toward = toward;
    this.object3d.position.set(x, 0, z);
    this.front = { x: x + toward.x * 3.8, z: z + toward.z * 3.8 };
    this.questPosition = new THREE.Vector3(this.front.x, 0, this.front.z);
    this.collider = { x, z, radius: 2.6, sound: 'stone' };
  }

  onAdd(game) {
    const pos = this.object3d.position;
    pos.y = game.heightAt(pos.x, pos.z);
    this.questPosition.y = pos.y;
    game.colliders.push(this.collider);
    this.object3d.rotation.y = Math.atan2(this.toward.x, this.toward.z); // (its front, +z, faces `toward`)
    const style = this.dungeon.style;
    const rng = createRng(SEED + this.dungeon.def.seed + 7);
    const rock = new VoxelBuilder();
    const glow = new VoxelBuilder();
    // A rocky mound, highest at the back.
    for (let dx = -3; dx <= 3; dx++) {
      for (let dz = -3; dz <= 1; dz++) {
        const h = 4.2 - (dx * dx) * 0.28 - ((dz + 1.2) ** 2) * 0.3 + rng.range(-0.3, 0.3);
        if (h < 0.6) continue;
        rock.box(dx, h / 2 - 0.3, dz, 1, h + 0.6, 1, vary(rng.pick(['#8d8f96', '#7d8088', '#9a9ca3']), rng, 0.05));
        if (rng.chance(0.18)) glow.box(dx + rng.range(-0.3, 0.3), h + 0.1, dz, 0.3, 0.6, 0.3, rng.pick(style.glow));
      }
    }
    // The stone doorway, dark inside, with steps going down.
    for (const s of [-1, 1]) rock.box(s * 1.35, 1.5, 1.7, 0.7, 3, 0.8, '#b9b2a4');
    rock.box(0, 3.2, 1.7, 3.4, 0.6, 0.9, '#b9b2a4');
    rock.box(0, 1.5, 1.4, 2.0, 3, 0.4, '#0d0a08');
    for (let i = 0; i < 3; i++) rock.box(0, 0.25 - i * 0.25, 1.95 - i * 0.3, 2, 0.2, 0.3, '#5f6066');
    // Torches either side.
    for (const s of [-1, 1]) {
      rock.box(s * 2.4, 0.9, 2.6, 0.25, 1.8, 0.25, '#5e3b22');
      glow.box(s * 2.4, 1.95, 2.6, 0.32, 0.4, 0.32, '#ff9a1f');
      glow.box(s * 2.4, 2.25, 2.6, 0.18, 0.25, 0.18, '#ffd23f');
    }
    this.object3d.add(rock.build({ merge: true, material: stoneMaterial }), glow.build({ merge: true, castShadow: false, material: glowMaterial }));
  }

  update(dt, game) {
    const player = game.player;
    if (player.dead) return;
    const p = player.object3d.position;
    const d = Math.hypot(p.x - this.front.x, p.z - this.front.z);
    if (d < 3) game.dialog.offerInteraction(this.dungeon.text.door, d, () => this.dungeon.enter(game));
  }
}
