import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { barkTexture, leafTexture, stoneTexture, texturedVoxelMaterial, grassMaterial, sandMaterial, blockMaterial } from '../core/textures.js';
import { createRng, createNoise2D } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { part } from '../models/character.js';
import { Chest } from '../entities/Chest.js';
import { Gargoyle } from '../entities/Gargoyle.js';
import { NightBat } from '../entities/NightBat.js';
import { amberSlime } from '../entities/IsleBosses.js';
import { addWild } from '../entities/Monster.js';
import { Gorilla, Panther } from '../entities/JungleMonsters.js';
import { ObsidianGolem } from '../entities/FireMonsters.js';
import { dressHall } from '../quest/LanternFair.js';
import { IsleVillage } from './IsleVillage.js';
import { LanternRing, BellFrame, ChimeStones } from './IslePuzzles.js';
import { SEED, PLACES, SEA, ISLE, CLASSES } from '../config.js';
import { AMBERFALL } from '../story.js';
import { lines, fill, monsterStats } from '../data/db.js';
import { Heightfield, withLobes, slopeBuilders, slopeMeshes, lifted, SLOPE_COLORS } from './terrain.js';

const GRASS = ['#d49a42', '#d4b857', '#b78843', '#ceab58']; // a sunny, golden meadow
const TRAMPLED = ['#a16438', '#9b6a42', '#9c7441']; // the flattened grass of a boss's clearing
const SAND = '#f2dca0';
const WET_SAND = '#dcc58a';
const COBBLE = ['#bf9276', '#cfa985', '#c49771', '#dfbc93'];
const MARBLE = ['#efe9dc', '#e6dfd0', '#f6f1e6', '#ddd5c4'];
// Autumn trees: every one is orange, red or gold.
const LEAVES = [
  ['#e8842a', '#f09a3a', '#d9731f'],
  ['#c9402c', '#d9553a', '#b33524'],
  ['#f2c14e', '#e8b23a', '#ffd76b'],
];
const PLAZA = 14; // radius of the Hall of Paths' round floor
const PATH = 1.7; // half the width of the roads

const barkMaterial = texturedVoxelMaterial(barkTexture);
const leafMaterial = texturedVoxelMaterial(leafTexture, { fadeNearCamera: true }); // leaves get out of the camera's way
const stoneMaterial = texturedVoxelMaterial(stoneTexture);
const glow = (emissive) => new THREE.MeshLambertMaterial({ color: '#ffffff', emissive, emissiveIntensity: 0.85 });
const goldGlow = glow('#ffb300');

/**
 * Something to walk up to and use with T: the Stone of Paths in the Hall, and the rune stone in
 * front of each shrine. `prompt` is the text shown; `onUse(game)` runs when T is pressed.
 * `big`: the Hall's own stone, with a star of light floating over it.
 */
export class PathStone extends Entity {
  constructor({ x, z }, { prompt, onUse, color = '#ffe66b', big = false }) {
    super();
    this.prompt = prompt;
    this.onUse = onUse;
    this.object3d.position.set(x, 0, z);
    if (big) {
      part(this.object3d, [3.2, 0.3, 3.2], MARBLE[0], [0, 0.15, 0]);
      part(this.object3d, [2.2, 0.3, 2.2], MARBLE[1], [0, 0.45, 0]);
      part(this.object3d, [0.9, 1.0, 0.9], MARBLE[2], [0, 1.1, 0]);
      part(this.object3d, [1.1, 0.14, 1.1], '#ffcf3f', [0, 1.67, 0], { emissive: '#ffcf3f' });
    } else {
      part(this.object3d, [1.1, 0.3, 0.8], '#8d8f96', [0, 0.15, 0]);
      part(this.object3d, [0.8, 1.3, 0.4], '#a8a39a', [0, 0.95, 0]);
      part(this.object3d, [0.6, 0.2, 0.42], '#8d8f96', [0, 1.65, 0]);
    }
    // The light: a star over the big stone, a rune glowing on the front of a small one.
    this.light = new THREE.Group();
    this.light.position.set(0, big ? 2.5 : 1.05, big ? 0 : 0.22);
    const size = big ? 0.5 : 0.26;
    for (const turn of big ? [0, Math.PI / 4] : [0]) {
      const gem = part(this.light, [size, size, big ? size : 0.06], color, [0, 0, 0], { emissive: color });
      gem.material.emissiveIntensity = 0.95;
      gem.rotation.set(big ? turn : 0, big ? turn : 0, Math.PI / 4);
      gem.castShadow = false;
    }
    this.object3d.add(this.light);
    this.big = big;
    this.radius = big ? 3.4 : 2.6; // how close you need to be
    this.collider = big ? { x, z, halfX: 1.6, halfZ: 1.6, sound: 'stone' } : { x, z, radius: 0.6, sound: 'stone' };
  }

  onAdd(game) {
    game.colliders.push(this.collider);
  }

  update(dt, game) {
    if (this.big) {
      this.light.rotation.y += dt * 1.2;
      this.light.position.y = 2.5 + Math.sin(game.elapsed * 2) * 0.15;
    }
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    this.object3d.visible = game.camera.position.distanceToSquared(pos) < 112 ** 2;
    const dist = Math.hypot(p.x - pos.x, p.z - pos.z);
    if (dist < this.radius && !game.isUiOpen() && !game.player.dead) game.dialog?.offerInteraction(this.prompt, dist, () => this.onUse(game));
  }
}

/**
 * Amberfall (it used to be called the Isle of Paths): a huge island of golden meadows and autumn
 * trees, far across the sea.
 * Winston sails you here from Tulane once King Stuart is beaten and you've let him out of his cage.
 * A road runs from the south beach to the Hall of Paths in the middle, where you choose a subclass
 * at the Stone of Paths (choose(game)). More roads lead out from the Hall like the spokes of a wheel,
 * one to a shrine for every subclass in CLASSES (config.js): the warriors' paths are in the west of
 * the island and the mages' in the east. At a shrine's rune stone you can read about its path and
 * choose it too. Old pillars line the roads (gargoyles sleep on the tall ones), tough monsters roam
 * the meadows, and there's treasure behind some of the shrines. You can't swim away.
 * Further out are three villages (IsleVillage.js: Maplewood in the west, Hollowmere in the north
 * and Emberbrook in the east), each with its own road from the Hall, a puzzle out in the meadow
 * (IslePuzzles.js) and a clearing where a boss waits (their quests are in quest/isleQuests.js).
 * Amber slimes roam the meadows, and at night bats come out (updateBats).
 * A shrine is built by SHRINES[<subclass id>] at the bottom of this file (a plain glowing stone if
 * a subclass has none yet).
 * Exposes `arrive`, `winstonSpot`, `hall`, `hallStone`, `shrines`, `villages`, `puzzles`, `dungeonDoors`; `travel(game)` takes you there.
 */
export class PathIsle extends Entity {
  constructor({ x, z, radius } = PLACES.pathIsle) {
    super();
    this.center = { x, z };
    this.radius = radius;
    this.noise = createNoise2D(SEED + 171);
    this.rng = createRng(SEED + 171);
    // Long headlands (none to the south, where you land).
    this.edgeWithLobes = withLobes((dx, dz) => this.baseEdge(dx, dz), [
      { angle: 0.35, width: 0.3, length: 26 },
      { angle: 1.4, width: 0.25, length: 20 },
      { angle: 2.5, width: 0.35, length: 28 },
      { angle: -2.6, width: 0.22, length: 18 },
      { angle: -0.6, width: 0.25, length: 22 },
    ]);
    const south = this.edgeRadius(0, -1) - 4;
    this.arrive = { x, z: z - south + 3, facing: 0 }; // on the south beach, looking up the road
    this.winstonSpot = { x: x + 3.5, z: z - south + 5 };
    this.hall = { x, z: z + 6 };
    // Southwest of the Hall, in the gap between the beach road and the warriors.
    this.arena = { x: this.hall.x - 43, z: this.hall.z - 111, radius: 18 };
    this.arenaGate = { x: this.arena.x, z: this.arena.z - this.arena.radius - 5 };
    // One shrine for every subclass in the game, on a ring round the Hall. Each class has its own
    // part of the ring (`isle` in CLASSES): the warriors' down the west side, the monks' across the
    // north and the mages' down the east, leaving the south open for the road up from the beach.
    this.shrines = [];
    const SECTORS = { west: [-2.62, -0.87], north: [-0.87, 0.87], east: [0.87, 2.62] }; // angles (0 = north of the Hall, east is +)
    Object.values(CLASSES).forEach((c, n) => {
      const paths = Object.entries(c.subclasses ?? {});
      const side = c.isle ?? (n % 2 ? 'east' : 'west');
      const [from, to] = SECTORS[side] ?? SECTORS.west;
      paths.forEach(([id, path], i) => {
        // West runs north to south (from the top), east and north run from the north-west round.
        const k = (i + 0.5) / paths.length;
        const a = side === 'west' ? to + (from - to) * k : from + (to - from) * k;
        this.shrines.push({
          id,
          path,
          owner: c,
          side,
          name: path.shrine ?? `the shrine of the ${path.name}`,
          short: path.name,
          color: path.color ?? '#ffe66b',
          x: this.hall.x + Math.sin(a) * ISLE.shrineRing,
          z: this.hall.z + Math.cos(a) * ISLE.shrineRing,
        });
      });
    });
    for (const s of this.shrines) {
      // The rune stone stands in front of the shrine, on the side facing the Hall.
      const d = Math.hypot(this.hall.x - s.x, this.hall.z - s.z);
      s.toHall = { x: (this.hall.x - s.x) / d, z: (this.hall.z - s.z) / d };
      s.turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(s.toHall.x, s.toHall.z)); // turns +Z to face the Hall
      s.stone = { x: s.x + s.toHall.x * 5.5, z: s.z + s.toHall.z * 5.5 };
    }
    this.placeVillages();
    this.placeDungeonDoors();
    // The roads: beach to Hall, Hall to each shrine, and Hall to each village.
    this.roads = [
      [[this.arrive.x, this.arrive.z - 2], [this.hall.x, this.hall.z]],
      ...this.shrines.map((s) => [[this.hall.x, this.hall.z], [s.x, s.z]]),
      ...this.villages.map((v) => [[this.hall.x, this.hall.z], [v.center.x + v.toHall.x * 6, v.center.z + v.toHall.z * 6]]),
    ];
    this.roads.push([[this.hall.x, this.arenaGate.z], [this.arenaGate.x, this.arenaGate.z]]);
    // Reuse segment vectors in the ground loop (hundreds of thousands of tiles).
    this.segments = this.roads.map(([[x, z], [ex, ez]]) => {
      const dx = ex - x, dz = ez - z;
      return { x, z, dx, dz, len2: dx * dx + dz * dz || 1 };
    });
    this.trees = [];
    this.pillars = [];
    // Golden hills, and rocky plateaus out in the wilds. The roads, the Hall, the shrines, the
    // villages (with their puzzles and boss clearings) and the landing stay flat.
    this.field = new Heightfield({ center: { x, z }, reach: radius + 46, edge: (dx, dz) => this.edgeRadius(dx, dz), seed: SEED + 175, hills: 4, hillScale: 34, cliffs: 3, cliffScale: 48, cliffAmount: 0.3, shore: 8, rise: 14, flatBlend: 8 });
    // (The same places as isKeptClear(x, z, 2), stamped one by one: testing every spot on this big
    // island against every road was slow.)
    const f = this.field;
    for (const [a, b] of this.roads) f.keepFlatAlong({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }, PATH + 3.5);
    for (const v of this.villages) {
      f.keepFlat(v.center.x, v.center.z, v.radius + 2);
      f.keepFlat(v.puzzleSpot.x, v.puzzleSpot.z, 11);
      f.keepFlat(v.bossSpot.x, v.bossSpot.z, 14);
    }
    f.keepFlat(this.arena.x, this.arena.z, this.arena.radius + 8);
    f.keepFlat(this.hall.x, this.hall.z, PLAZA + 5);
    f.keepFlat(this.arrive.x, this.arrive.z, 12);
    for (const s of this.shrines) f.keepFlat(s.x, s.z, 11);
    f.keepFlat(this.winstonSpot.x, this.winstonSpot.z, 5);
    for (const d of this.dungeonDoors) f.keepFlat(d.x, d.z, 9);
    this.field.compute();
  }

  /**
   * The three villages, out past the shrines: roughly west, north and east of the Hall, each in
   * the middle of a gap between two shrine roads so its own road doesn't run into a shrine.
   */
  placeVillages() {
    const { hall } = this;
    const taken = [...this.shrines.map((s) => Math.atan2(s.x - hall.x, s.z - hall.z)), Math.PI].sort((a, b) => a - b); // (and the road up from the beach)
    const gaps = taken.map((a, i) => {
      const b = i + 1 < taken.length ? taken[i + 1] : taken[0] + Math.PI * 2;
      return (a + b) / 2;
    });
    const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    this.villages = AMBERFALL.villages.map((def, i) => {
      const want = [-1.75, 0, 1.75][i];
      const a = gaps.reduce((best, g) => (Math.abs(wrap(g - want)) < Math.abs(wrap(best - want)) ? g : best));
      const center = { x: hall.x + Math.sin(a) * ISLE.villageRing, z: hall.z + Math.cos(a) * ISLE.villageRing };
      const toHall = { x: -Math.sin(a), z: -Math.cos(a) };
      const village = new IsleVillage({ name: def.name, center, toHall, roofs: def.roofs, seed: SEED + 400 + i * 17 });
      village.toHall = toHall;
      village.def = def;
      return village;
    });
  }

  /**
   * Where the doors down to the dungeons are (see Dungeon.js): one out in the wilds past each
   * village, straight on from the road in, facing back toward the village. Each { x, z, toward }.
   */
  placeDungeonDoors() {
    this.dungeonDoors = this.villages.map((v) => {
      const out = { x: -v.toHall.x, z: -v.toHall.z };
      let spot = null;
      for (let d = v.radius + 34; d >= v.radius + 16 && !spot; d -= 2) {
        const x = v.center.x + out.x * d;
        const z = v.center.z + out.z * d;
        if (this.isInside(x, z, 16)) spot = { x, z };
      }
      spot ??= { x: v.center.x + out.x * (v.radius + 16), z: v.center.z + out.z * (v.radius + 16) };
      return { ...spot, toward: { ...v.toHall } };
    });
  }

  edgeRadius(dx, dz) {
    return this.edgeWithLobes(dx, dz);
  }

  baseEdge(dx, dz) {
    const a = Math.atan2(dz, dx);
    return this.radius + (this.noise(Math.cos(a) * 1.7 + 80, Math.sin(a) * 1.7 + 80) - 0.5) * 18;
  }

  isInside(x, z, margin = 0) {
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    return Math.hypot(dx, dz) < this.edgeRadius(dx, dz) - 2 - margin;
  }

  heightAt(x, z) {
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }

  /** Somewhere on the island? */
  contains(x, z) {
    return this.isInside(x, z, -6);
  }

  /** How far (x, z) is from the nearest road. */
  roadDistance(x, z) {
    let best = Infinity;
    for (const s of this.segments) {
      const dx = x - s.x, dz = z - s.z;
      const t = Math.max(0, Math.min(1, (dx * s.dx + dz * s.dz) / s.len2));
      best = Math.min(best, (dx - t * s.dx) ** 2 + (dz - t * s.dz) ** 2);
    }
    return Math.sqrt(best);
  }

  /** Is (x, z) somewhere scenery and monsters should keep out of (roads, the Hall, the shrines, the villages, the landing)? */
  isKeptClear(x, z, margin = 0) {
    if (Math.hypot(x - this.arena.x, z - this.arena.z) < this.arena.radius + 9 + margin) return true;
    if (this.roadDistance(x, z) < PATH + 1.5 + margin) return true;
    for (const v of this.villages) {
      if (v.contains(x, z, margin)) return true;
      if (Math.hypot(x - v.puzzleSpot.x, z - v.puzzleSpot.z) < 9 + margin || Math.hypot(x - v.bossSpot.x, z - v.bossSpot.z) < 12 + margin) return true;
    }
    if (Math.hypot(x - this.hall.x, z - this.hall.z) < PLAZA + 3 + margin) return true;
    if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < 10 + margin) return true;
    if (this.dungeonDoors.some((d) => Math.hypot(x - d.x, z - d.z) < 7 + margin)) return true;
    return this.shrines.some((s) => Math.hypot(x - s.x, z - s.z) < 9 + margin);
  }

  onAdd(game) {
    game.lands.push(this);
    game.pathIsle = this;
    this.buildGround();
    this.buildHall(game);
    this.buildShrines(game);
    for (const v of this.villages) game.add(v);
    const [maple, hollow, ember] = this.villages;
    this.puzzles = {
      lanterns: game.add(new LanternRing(maple.puzzleSpot)),
      bells: game.add(new BellFrame(hollow.puzzleSpot)),
      chimes: game.add(new ChimeStones(ember.puzzleSpot, SEED + 333)),
    };
    this.buildPillars(game);
    this.buildTrees(game);
    this.placeTreasure(game);
    this.spawnMonsters(game);
  }

  /** Winston's boat brings you here. */
  travel(game) {
    const p = game.player;
    p.boat = null;
    game.teleport(this.arrive.x, this.arrive.z, { facing: this.arrive.facing });
    if (!p.visitedIsle) game.questLog?.toast(`${ISLE.name}! Run through the gold rings to reach the Hall of Paths.`, { seconds: 6, icon: '🧭' });
    p.visitedIsle = true;
    this.updateQuest(game);
  }

  /** The quest log line, from Winston getting out of his cage until a path is chosen. */
  updateQuest(game) {
    const p = game.player;
    const log = game.questLog;
    if (!log) return;
    game.onStoryStep?.();
    const title = `The Hall of Paths`;
    if (p.subclass) {
      if (log.entries.has('isle') && !log.entries.get('isle').done) log.complete('isle');
    } else if (p.visitedIsle) {
      log.set('isle', { title, objective: 'Follow the road to the Hall of Paths, in the middle of the island, and choose your path', target: this.hallStone });
    } else if (p.winstonFreed) {
      log.set('isle', { title, objective: `Winston will sail you to ${ISLE.name}, where heroes choose their path. Talk to him in Tulane.`, target: game.winston });
    }
  }

  /**
   * Choose a subclass (at the Stone of Paths, or a shrine's rune stone: `id` is that shrine's path).
   * A shrine for another class's path just tells you about it.
   */
  choose(game, id = null) {
    const p = game.player;
    const mine = p.classDef.subclasses ?? {};
    if (id && !mine[id]) {
      const shrine = this.shrines.find((s) => s.id === id);
      const side = this.shrines.find((s) => s.owner === p.classDef)?.side;
      game.dialog.show(
        'A rune stone',
        fill(lines('runeStone.otherPath'), {
          path: shrine?.path.name ?? '???',
          tagline: shrine?.path.tagline ?? '',
          owner: shrine?.owner.name.toLowerCase() ?? 'stranger',
          mine: p.classDef.name.toLowerCase(),
          side: side ?? 'other part',
        }),
      );
      return;
    }
    // Turn our back to the stone, so the picker's view of Bobert has the open meadow behind it.
    const stone = id ? this.shrines.find((s) => s.id === id).stone : this.hall;
    const pos = p.object3d.position;
    if (Math.hypot(pos.x - stone.x, pos.z - stone.z) < 6) p.model.root.rotation.y = Math.atan2(pos.x - stone.x, pos.z - stone.z);
    game.classPicker.open({
      subclass: true,
      price: ISLE.changePrice, // (the first path is free)
      onPick: (picked) => this.chosen(game, picked),
      onChangeClass: id ? null : () => this.changeClass(game), // only at the Stone of Paths
    });
    if (id) game.classPicker.select(id);
  }

  /** Change class (for ISLE.changePrice coins), then choose a path for the new one (free). */
  changeClass(game) {
    const before = game.player.class;
    game.classPicker.open({
      price: ISLE.changePrice,
      onPick: (picked) => {
        if (picked === before) return;
        const c = game.player.classDef;
        game.questLog?.toast(`You are a ${c.name.toLowerCase()} now!`, { seconds: 5, icon: c.icon });
        this.updateQuest(game);
        this.choose(game);
      },
    });
  }

  chosen(game, id) {
    const p = game.player;
    const pos = p.object3d.position;
    const path = p.classDef.subclasses[id];
    game.particles?.burst(pos.clone().setY(pos.y + 1.2), { count: 40, colors: ['#ffe66b', '#ffffff', '#c8a8ff'], speed: 5, size: 0.14, gravity: -3, life: 1.2 });
    game.questLog?.toast(`You walk the path of the ${path.name}!`, { seconds: 6, icon: path.icon });
    game.sound?.play('quest');
    this.updateQuest(game);
  }

  buildGround() {
    const { rng } = this;
    const grass = new VoxelBuilder();
    const sand = new VoxelBuilder();
    const stone = new VoxelBuilder();
    const slopes = { top: grass, ...slopeBuilders() };
    const { x: X, z: Z } = this.center;
    const reach = this.radius + 46;
    for (let ix = Math.floor(X - reach); ix < X + reach; ix++) {
      for (let iz = Math.floor(Z - reach); iz < Z + reach; iz++) {
        const x = ix + 0.5;
        const z = iz + 0.5;
        const d = Math.hypot(x - X, z - Z);
        const edge = this.edgeRadius(x - X, z - Z);
        if (d > edge) continue;
        const toHall = Math.hypot(x - this.hall.x, z - this.hall.z);
        if (d > edge - 1.5) sand.box(x, (SEA.floor - 1) / 2, z, 1, -1 - SEA.floor, 1, vary(WET_SAND, rng));
        else if (d > edge - 5) sand.add(x, -0.5, z, vary(SAND, rng));
        else if ((x - this.arena.x) ** 2 + (z - this.arena.z) ** 2 < (this.arena.radius + 2) ** 2) stone.add(x, -0.5, z, vary(rng.pick(COBBLE), rng, 0.03));
        else if (toHall < PLAZA) stone.add(x, -0.5, z, vary(rng.pick(MARBLE), rng, 0.03));
        else if (this.roadDistance(x, z) < PATH || this.shrines.some((s) => Math.hypot(x - s.x, z - s.z) < 6.5)) stone.add(x, -0.5, z, vary(rng.pick(COBBLE), rng, 0.04));
        else if (this.villages.some((v) => Math.hypot(x - v.puzzleSpot.x, z - v.puzzleSpot.z) < 6.5)) stone.add(x, -0.5, z, vary(rng.pick(COBBLE), rng, 0.04));
        else if (this.villages.some((v) => Math.hypot(x - v.bossSpot.x, z - v.bossSpot.z) < 9 - rng.range(0, 1.5))) grass.add(x, -0.5, z, vary(rng.pick(TRAMPLED), rng, 0.05)); // a boss's clearing
        else {
          this.field.build(x, z, slopes, { top: GRASS, ...SLOPE_COLORS }, rng, vary(rng.pick(GRASS), rng, 0.05));
        }
      }
    }
    this.object3d.add(
      grass.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: grassMaterial }),
      sand.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: sandMaterial }),
      stone.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: stoneMaterial }),
      ...slopeMeshes(slopes),
    );
  }

  /** The Hall of Paths: a ring of tall white pillars round the Stone of Paths. */
  buildHall(game) {
    const { rng } = this;
    const b = new VoxelBuilder();
    const gold = new VoxelBuilder();
    const { x: HX, z: HZ } = this.hall;
    // A ring of pillars round the edge of the floor. So many roads come in that they can't all
    // miss them, so each pillar shuffles a little to stand as far from the roads' middles as it can.
    const RING = 10;
    const tops = [];
    for (let i = 0; i < RING; i++) {
      let best = null;
      for (let k = -4; k <= 4; k++) {
        const a = ((i + 0.5) / RING) * Math.PI * 2 + k * 0.03;
        const spot = { x: HX + Math.sin(a) * (PLAZA - 2), z: HZ + Math.cos(a) * (PLAZA - 2) };
        spot.clear = this.roadDistance(spot.x, spot.z);
        if (!best || spot.clear > best.clear) best = spot;
      }
      if (best.clear < 1) continue;
      const { x, z } = best;
      tops.push(best);
      b.box(x, 0.25, z, 1.6, 0.5, 1.6, vary(MARBLE[3], rng, 0.03));
      b.box(x, 3.5, z, 1, 6, 1, vary(rng.pick(MARBLE), rng, 0.03));
      b.box(x, 6.75, z, 1.6, 0.5, 1.6, vary(MARBLE[3], rng, 0.03));
      gold.box(x, 7.25, z, 0.6, 0.5, 0.6, '#ffcf3f');
      game.colliders.push({ x, z, radius: 0.8, sound: 'stone' });
    }
    const pillars = b.build({ merge: true, material: stoneMaterial });
    this.object3d.add(dressHall(this.hall, tops), pillars, gold.build({ merge: true, castShadow: false, material: goldGlow }));
    game.cameraBlockers.push(pillars);
    this.hallStone = game.add(new PathStone(this.hall, { prompt: 'Press T to touch the Stone of Paths', onUse: (g) => this.choose(g), big: true }));
  }

  /** A shrine for each path, with its rune stone out front. */
  buildShrines(game) {
    const { rng } = this;
    const stone = new VoxelBuilder();
    const deco = new VoxelBuilder();
    const glows = new Map(); // glowing parts, one builder for each color of light
    const glowing = (emissive) => glows.get(emissive) ?? glows.set(emissive, new VoxelBuilder()).get(emissive);
    const builders = { stone, deco, fire: glowing('#ff5a14'), ice: glowing('#4fc3ff'), glowing, rng };
    for (const s of this.shrines) {
      (SHRINES[s.id] ?? plainShrine)(builders, s, game);
      s.entity = game.add(new PathStone(s.stone, { prompt: `Press T to read the rune stone (${s.path.name})`, onUse: (g) => this.choose(g, s.id), color: s.color }));
    }
    const walls = stone.build({ merge: true, chunk: 48, material: stoneMaterial });
    this.object3d.add(walls, deco.build({ merge: true, chunk: 48, material: blockMaterial }));
    for (const [emissive, b] of glows) if (b.count) this.object3d.add(b.build({ merge: true, castShadow: false, material: glow(emissive) }));
    game.cameraBlockers.push(walls);
  }

  /** Old pillars along the roads, some broken. Gargoyles sleep on the tall ones. */
  buildPillars(game) {
    const { rng } = this;
    const b = new VoxelBuilder();
    for (const [a, c] of this.roads) {
      const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
      const dir = { x: (c[0] - a[0]) / len, z: (c[1] - a[1]) / len };
      let side = 1;
      const spoke = a[0] === this.hall.x && a[1] === this.hall.z; // a road out to a shrine (not the one up from the beach)
      for (let t = spoke ? 30 : 14; t < len - 12; t += spoke ? 18 : 12) {
        side = -side;
        const x = a[0] + dir.x * t - dir.z * side * (PATH + 1.6);
        const z = a[1] + dir.z * t + dir.x * side * (PATH + 1.6);
        if (Math.hypot(x - this.arena.x, z - this.arena.z) < this.arena.radius + 9) continue;
        if (!this.isInside(x, z, 4) || Math.hypot(x - this.hall.x, z - this.hall.z) < PLAZA + 2) continue;
        if (this.shrines.some((s) => Math.hypot(x - s.x, z - s.z) < 9) || this.roadDistance(x, z) < PATH + 1) continue;
        if (this.villages.some((v) => v.contains(x, z, 4))) continue;
        const h = rng.chance(0.4) ? rng.int(1, 2) : rng.int(4, 5);
        b.box(x, 0.2, z, 1.5, 0.4, 1.5, vary(MARBLE[3], rng, 0.04));
        b.box(x, h / 2 + 0.2, z, 1, h, 1, vary(rng.pick(MARBLE), rng, 0.04));
        if (h > 3) b.box(x, h + 0.35, z, 1.4, 0.3, 1.4, vary(MARBLE[3], rng, 0.04));
        else b.box(x + rng.range(-1.4, 1.4), 0.3, z + rng.range(-1.4, 1.4), 0.9, 0.6, 0.9, vary(MARBLE[1], rng, 0.04)); // a fallen piece
        const pillar = { x, z, radius: 0.75, sound: 'stone', top: h > 3 ? h + 0.5 : null };
        this.pillars.push(pillar);
        game.colliders.push(pillar);
      }
    }
    this.object3d.add(b.build({ merge: true, chunk: 48, material: stoneMaterial }));
  }

  buildTrees(game) {
    const { rng } = this;
    const trunkBuilder = new VoxelBuilder();
    const leafBuilder = new VoxelBuilder();
    const { x: X, z: Z } = this.center;
    for (let attempt = 0; attempt < 40000 && this.trees.length < ISLE.trees; attempt++) {
      const x = Math.floor(X + rng.range(-this.radius - 28, this.radius + 28)) + 0.5;
      const z = Math.floor(Z + rng.range(-this.radius - 28, this.radius + 28)) + 0.5;
      if (!this.isInside(x, z, 6) || this.isKeptClear(x, z, 2)) continue;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 7)) continue;
      // A round autumn tree (on a hill, maybe).
      const ground = this.field.heightAt(x, z);
      const trunks = lifted(trunkBuilder, ground);
      const leaves = lifted(leafBuilder, ground);
      const h = rng.int(4, 6);
      const r = rng.range(2.1, 2.9);
      const palette = rng.pick(LEAVES);
      for (let y = 0; y < h; y++) trunks.add(x, y + 0.5, z, vary('#7a5230', rng, 0.05));
      const top = Math.ceil(r);
      for (let dx = -top; dx <= top; dx++) {
        for (let dy = -1; dy <= top; dy++) {
          for (let dz = -top; dz <= top; dz++) {
            if (dx * dx + dy * dy * 1.4 + dz * dz > r * r + rng.range(-0.8, 0.6)) continue;
            leaves.add(x + dx, h + dy + 0.5, z + dz, vary(rng.pick(palette), rng, 0.05));
          }
        }
      }
      const tree = { x, z, radius: 0.8, sound: 'wood' };
      this.trees.push(tree);
      game.colliders.push(tree);
    }
    this.object3d.add(trunkBuilder.build({ merge: true, chunk: 48, material: barkMaterial }), leafBuilder.build({ merge: true, chunk: 48, material: leafMaterial }));
  }

  /** A chest behind some of the shrines (spread round the ring), and the last one at the far north end of the island. */
  placeTreasure(game) {
    const behind = ISLE.chests.length - 1;
    const step = Math.max(1, Math.ceil(this.shrines.length / Math.max(1, behind)));
    const spots = this.shrines.filter((_, i) => i % step === 0).slice(0, behind).map((s) => ({ x: s.x - s.toHall.x * 6.5, z: s.z - s.toHall.z * 6.5, facing: Math.atan2(s.toHall.x, s.toHall.z) }));
    spots.push({ x: this.center.x, z: this.center.z + this.edgeRadius(0, 1) - 12, facing: Math.PI });
    spots.forEach((spot, i) => game.add(new Chest(spot, { coins: ISLE.chests[i + ISLE.chests.length - spots.length], facing: spot.facing })));
  }

  /**
   * Gargoyles on the tall pillars; panthers, gorillas, golems and amber slimes in the meadows (not
   * near the landing). They're much tougher than anywhere else: their numbers (and how many there
   * are) are amberGargoyle, amberPanther... in src/data/monsters.json.
   */
  spawnMonsters(game) {
    const rng = createRng(SEED + 173);
    const { x: X, z: Z } = this.center;
    const nearVillage = (x, z, d) => this.villages.some((v) => Math.hypot(x - v.center.x, z - v.center.z) < v.radius + d);
    const tall = this.pillars.filter((p) => p.top && Math.hypot(p.x - this.arrive.x, p.z - this.arrive.z) > 30 && !nearVillage(p.x, p.z, 18));
    const gargoyles = monsterStats('amberGargoyle');
    for (let i = 0; i < gargoyles.count && tall.length; i++) {
      const p = tall.splice(rng.int(0, tall.length - 1), 1)[0];
      addWild(game, () => new Gargoyle({ x: p.x, y: p.top, z: p.z }, gargoyles));
    }
    const spots = [];
    const pick = (fromBeach) => {
      for (let attempt = 0; attempt < 300; attempt++) {
        const x = X + rng.range(-this.radius - 28, this.radius + 28);
        const z = Z + rng.range(-this.radius - 28, this.radius + 28);
        if (!this.isInside(x, z, 5) || this.isKeptClear(x, z, 4)) continue;
        if (Math.hypot(x - this.arena.x, z - this.arena.z) < this.arena.radius + monsterStats('all').giveUpDistance) continue;
        if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < fromBeach || nearVillage(x, z, 20)) continue;
        if (this.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2.5)) continue;
        if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 12)) continue;
        const spot = { x, z };
        spots.push(spot);
        return spot;
      }
      return null;
    };
    for (const [Kind, id, from] of [[Panther, 'amberPanther', 34], [Gorilla, 'amberGorilla', 40], [ObsidianGolem, 'amberGolem', 46]]) {
      const stats = monsterStats(id);
      for (let i = 0; i < stats.count; i++) {
        const s = pick(from);
        if (s) addWild(game, () => new Kind(s, stats));
      }
    }
    // Amber slimes, out in the meadows.
    for (let i = 0; i < monsterStats('amberSlime').count; i++) {
      const s = pick(30);
      if (s) addWild(game, () => amberSlime(s));
    }
  }

  /**
   * More treasure out in the wilds, past the villages. (Added after everything else in the world,
   * so the chests saved games already know about keep their places in the list: see saves.js.)
   */
  placeWildTreasure(game) {
    const { x: X, z: Z } = this.center;
    ISLE.wildChests.forEach((coins, i) => {
      // Between the villages and the shore, spread round the island (not the south, where you land).
      const a = -2.2 + (i / Math.max(1, ISLE.wildChests.length - 1)) * 4.4;
      for (let d = 0.8; d > 0.5; d -= 0.03) {
        const x = X + Math.sin(a) * this.edgeRadius(Math.sin(a), Math.cos(a)) * d;
        const z = Z + Math.cos(a) * this.edgeRadius(Math.sin(a), Math.cos(a)) * d;
        if (!this.isInside(x, z, 8) || this.isKeptClear(x, z, 2)) continue;
        if (game.colliders.some((c) => c.radius && Math.hypot(c.x - x, c.z - z) < c.radius + 2)) continue;
        game.add(new Chest({ x, z }, { coins, facing: Math.atan2(X - x, Z - z) }));
        return;
      }
    });
  }

  update(dt, game) {
    this.updateBats(dt, game);
  }

  /**
   * Night bats: while it's night and you're on the island, now and then a bat comes flapping out
   * of the dark somewhere near you (never in a village), up to nightBat's `most` at once (see
   * src/data/monsters.json). At dawn they all fly away. Sail away and they're gone.
   */
  updateBats(dt, game) {
    const p = game.player.object3d.position;
    // Rematches take place away from the wild flock. Only Duskwing can
    // bring her own bats into the ring, including through dawn.
    const here = !game.arena?.round && this.contains(p.x, p.z);
    if (!game.dayNight?.isNight || !here) {
      if (!this.batsOut) return;
      this.batsOut = false;
      for (const m of [...game.monsters]) {
        if (!m.isNightBat || m.echo) continue;
        if (here && m.object3d.position.distanceTo(p) < 200) m.flyAway();
        else game.remove(m);
      }
      return;
    }
    this.batTimer = (this.batTimer ?? 2) - dt;
    if (this.batTimer > 0 || game.player.dead || game.isUiOpen()) return;
    const bats = monsterStats('nightBat'); // (how often they come, and how many: src/data/monsters.json)
    this.batTimer = bats.everyMin + Math.random() * (bats.everyMax - bats.everyMin);
    if (game.monsters.filter((m) => m.isNightBat && !m.leaving).length >= bats.most) return;
    const [near, far] = [bats.nearMin, bats.nearMax];
    for (let attempt = 0; attempt < 20; attempt++) {
      const a = Math.random() * Math.PI * 2;
      const d = near + Math.random() * (far - near);
      const x = p.x + Math.cos(a) * d;
      const z = p.z + Math.sin(a) * d;
      if (!this.isInside(x, z, 4) || this.villages.some((v) => v.contains(x, z, 8))) continue;
      game.add(new NightBat({ x, y: game.heightAt(x, z) + 2.5 + Math.random() * 1.5, z }));
      this.batsOut = true;
      return;
    }
  }
}

// How each path's shrine is built: (builders, shrine, game).
const SHRINES = {
  /** The Knight's Keep: a little stone tower with battlements and a shield banner. */
  knight({ stone, deco, rng }, s, game) {
    const wall = ['#a8a39a', '#b5b0a6', '#9a958c'];
    stone.box(s.x, 3.5, s.z, 5, 7, 5, vary(rng.pick(wall), rng, 0.03));
    for (const [dx, dz] of [[-2, -2], [0, -2], [2, -2], [-2, 0], [2, 0], [-2, 2], [0, 2], [2, 2]]) stone.box(s.x + dx, 7.4, s.z + dz, 1, 0.8, 1, vary(rng.pick(wall), rng, 0.03));
    // The door and the banner are on the side facing the Hall.
    const f = s.toHall;
    const face = (out, up, w, h, color, side = 0) => deco.box(s.x + f.x * out - f.z * side, up, s.z + f.z * out + f.x * side, Math.abs(f.z) * w + Math.abs(f.x) * 0.12 + 0.02, h, Math.abs(f.x) * w + Math.abs(f.z) * 0.12 + 0.02, color);
    face(2.56, 1.2, 1.5, 2.4, '#4a2f1a'); // door
    face(2.6, 4.6, 1.8, 2.4, '#2f5fb8'); // banner
    face(2.66, 4.8, 0.9, 1.1, '#ffcf3f'); // a gold shield on it
    deco.box(s.x, 8.6, s.z, 0.14, 1.8, 0.14, '#5e3b22');
    deco.box(s.x + 0.5, 9.1, s.z, 0.9, 0.6, 0.06, '#2f5fb8'); // flag
    game.colliders.push({ x: s.x, z: s.z, halfX: 2.5, halfZ: 2.5, sound: 'stone' });
  },

  /** The Berserker's Ring: a ring of great bone tusks round a bonfire. */
  berserker({ deco, fire, rng }, s, game) {
    const bone = '#f2ead8';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      const x = s.x + Math.sin(a) * 4.4;
      const z = s.z + Math.cos(a) * 4.4;
      const lean = { x: -Math.sin(a) * 0.35, z: -Math.cos(a) * 0.35 }; // each tusk curves in over the fire
      for (let k = 0; k < 4; k++) deco.box(x + lean.x * k * k * 0.5, 0.6 + k * 1.15, z + lean.z * k * k * 0.5, 0.75 - k * 0.14, 1.25, 0.75 - k * 0.14, vary(bone, rng, 0.03));
      game.colliders.push({ x, z, radius: 0.5, sound: 'wood' });
    }
    for (const [dx, dz, r] of [[0.5, 0, 0], [-0.3, 0.4, 1.1], [-0.2, -0.45, 2.2]]) deco.box(s.x + dx, 0.2, s.z + dz, 1.5, 0.3, 0.32, '#5e3b22', new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), r)); // logs
    fire.box(s.x, 0.6, s.z, 0.8, 0.7, 0.8, '#ff7a2a');
    fire.box(s.x, 1.2, s.z, 0.5, 0.6, 0.5, '#ffb347');
    fire.box(s.x, 1.7, s.z, 0.25, 0.4, 0.25, '#ffe08a');
    game.colliders.push({ x: s.x, z: s.z, radius: 1, sound: 'wood' });
  },

  /** The Fire Spire: black rock, cracked with glowing lava. */
  fire({ stone, fire, rng }, s, game) {
    const rock = ['#3a3533', '#433d3a', '#352f2d'];
    let y = 0;
    for (const [w, h] of [[4.4, 1.6], [3.4, 2], [2.4, 2.2], [1.5, 2.2], [0.8, 1.6]]) {
      stone.box(s.x + rng.range(-0.2, 0.2), y + h / 2, s.z + rng.range(-0.2, 0.2), w, h, w, vary(rng.pick(rock), rng, 0.03));
      for (const side of [-1, 1]) fire.box(s.x + side * (w / 2 + 0.01), y + h / 2, s.z + rng.range(-w / 4, w / 4), 0.06, h * 0.7, 0.3, '#ff7a2a'); // lava cracks
      fire.box(s.x + rng.range(-w / 4, w / 4), y + h / 2, s.z + w / 2 + 0.01, 0.3, h * 0.6, 0.06, '#ff9a3d');
      y += h;
    }
    fire.box(s.x, y + 0.5, s.z, 0.7, 0.9, 0.7, '#ffb347'); // a flame at the very top
    game.colliders.push({ x: s.x, z: s.z, radius: 2.4, sound: 'stone' });
  },

  /** The Frost Spire: a cluster of tall ice crystals. */
  frost({ ice, rng }, s, game) {
    ice.box(s.x, 4, s.z, 1.5, 8, 1.5, '#bfe9ff');
    ice.box(s.x, 8.5, s.z, 0.8, 1.2, 0.8, '#e8fbff');
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const d = rng.range(1.4, 2.4);
      const h = rng.range(2.4, 5.2);
      const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(Math.cos(a), 0, -Math.sin(a)), 0.28);
      ice.box(s.x + Math.sin(a) * d, h / 2, s.z + Math.cos(a) * d, 0.9, h, 0.9, rng.pick(['#9fdcff', '#bfe9ff', '#7ad8ff']), tilt);
    }
    game.colliders.push({ x: s.x, z: s.z, radius: 2.6, sound: 'stone' });
  },
};

/**
 * A monk's shrine: a little two-tiered pagoda on a stone step, with red pillars, a roof in the
 * path's color with turned-up corners, and a lantern glowing on top. Each path has its own touch.
 */
function pagoda({ stone, deco, glowing, rng }, s, game) {
  const roof = new THREE.Color(s.color).offsetHSL(0, -0.15, -0.18).getStyle();
  const pillar = '#b8322c';
  stone.box(s.x, 0.25, s.z, 6, 0.5, 6, vary('#a8a39a', rng, 0.03)); // the step
  for (const [dx, dz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) deco.box(s.x + dx, 2, s.z + dz, 0.5, 3, 0.5, pillar);
  deco.box(s.x, 1.6, s.z, 3, 2.2, 3, '#e8dcc0'); // paper walls
  deco.box(s.x, 3.6, s.z, 6.4, 0.5, 6.4, roof); // first roof
  deco.box(s.x, 4.0, s.z, 5, 0.4, 5, roof);
  for (const [dx, dz] of [[-3.1, -3.1], [3.1, -3.1], [-3.1, 3.1], [3.1, 3.1]]) deco.box(s.x + dx, 3.95, s.z + dz, 0.5, 0.4, 0.5, roof); // turned-up corners
  deco.box(s.x, 4.8, s.z, 2.4, 1.2, 2.4, '#e8dcc0'); // the upper floor
  deco.box(s.x, 5.6, s.z, 4, 0.4, 4, roof); // second roof
  deco.box(s.x, 5.95, s.z, 2.8, 0.35, 2.8, roof);
  for (const [dx, dz] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) deco.box(s.x + dx, 5.9, s.z + dz, 0.4, 0.35, 0.4, roof);
  deco.box(s.x, 6.6, s.z, 0.2, 1, 0.2, '#ffcf3f'); // the spire
  glowing(s.color).box(s.x, 7.3, s.z, 0.6, 0.6, 0.6, '#ffffff'); // a lantern of the path's color
  // The door faces the Hall.
  deco.box(s.x + s.toHall.x * 1.52, 1.2, s.z + s.toHall.z * 1.52, Math.abs(s.toHall.z) * 1 + 0.12, 1.8, Math.abs(s.toHall.x) * 1 + 0.12, '#4a2f1a');
  game.colliders.push({ x: s.x, z: s.z, radius: 2.6, sound: 'wood' });
}
for (const id of ['tiger', 'crane', 'turtle', 'dragon', 'sage']) SHRINES[id] = pagoda;

/**
 * For shrines that face the Hall: box(builder, right, up, forward, w, h, d, color) puts a box
 * `forward` blocks toward the Hall from the shrine's middle and `right` blocks to the side, turned
 * to face the Hall.
 */
const facingHall = (s) => (b, right, up, forward, w, h, d, color) =>
  b.box(s.x + s.toHall.x * forward + s.toHall.z * right, up, s.z + s.toHall.z * forward - s.toHall.x * right, w, h, d, color, s.turn);

Object.assign(SHRINES, {
  /** The Ranger's Lookout: a wooden watchtower with a green roof, and an archery target beside it. */
  ranger({ deco, rng }, s, game) {
    const box = facingHall(s);
    const wood = ['#8a5a35', '#7a4f2e', '#96633b'];
    for (const [x, z] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) box(deco, x, 3, z, 0.4, 6, 0.4, vary(rng.pick(wood), rng, 0.04)); // legs
    box(deco, 0, 6.1, 0, 4, 0.3, 4, vary(wood[0], rng, 0.04)); // the platform...
    for (const [x, z, w, d] of [[0, -1.9, 4, 0.2], [-1.9, 0, 0.2, 4], [1.9, 0, 0.2, 4]]) box(deco, x, 6.8, z, w, 0.2, d, wood[1]); // ...its railing
    for (const [x, z] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) box(deco, x, 7.4, z, 0.2, 2.4, 0.2, wood[1]);
    for (let i = 0; i < 4; i++) box(deco, 0, 8.8 + i * 0.5, 0, 4.6 - i * 1.2, 0.5, 4.6 - i * 1.2, vary('#3f8a45', rng, 0.04)); // roof
    for (let i = 0; i < 6; i++) box(deco, 0, 0.5 + i, -1.5, 1, 0.14, 0.14, wood[2]); // a ladder up the back
    // The target, off to one side.
    box(deco, 4, 0.9, 0, 0.2, 1.8, 0.2, wood[1]);
    box(deco, 4, 1.9, 0.02, 1.5, 1.5, 0.2, '#f2f2f2');
    box(deco, 4, 1.9, 0.08, 1, 1, 0.2, '#d6402f');
    box(deco, 4, 1.9, 0.14, 0.45, 0.45, 0.2, '#ffd23f');
    game.colliders.push({ x: s.x, z: s.z, radius: 2.3, sound: 'wood' }, { x: s.x + s.toHall.z * 4, z: s.z - s.toHall.x * 4, radius: 0.6, sound: 'wood' });
  },

  /** The Rogue's Hideout: a dark tent with a purple lantern by the door. */
  rogue({ deco, glowing, rng }, s, game) {
    const box = facingHall(s);
    const cloth = ['#2b2b3a', '#33334a', '#252533'];
    for (let i = 0; i < 5; i++) box(deco, 0, 0.45 + i * 0.9, 0, 4.6 - i * 1, 0.9, 4.2, vary(rng.pick(cloth), rng, 0.02)); // the tent, narrower toward the top
    box(deco, 0, 1.1, 2.12, 1.1, 2.2, 0.06, '#12121a'); // the way in
    box(deco, 0, 4.9, 0, 0.3, 0.6, 4.6, '#5e3b22'); // ridge pole
    box(deco, 1.9, 1.2, 2.6, 0.16, 2.4, 0.16, '#5e3b22'); // a post...
    box(glowing('#b98cff'), 1.9, 2.5, 2.6, 0.4, 0.45, 0.4, '#d9c2ff'); // ...with a lantern
    box(deco, -1.6, 0.35, 2.7, 0.8, 0.7, 0.8, '#6b4423'); // a crate of loot
    game.colliders.push({ x: s.x, z: s.z, radius: 2.5, sound: 'wood' });
  },

  /** The Paladin's Chapel: white columns under a golden roof, round a light that never goes out. */
  paladin({ stone, deco, glowing, rng }, s, game) {
    const box = facingHall(s);
    box(stone, 0, 0.25, 0, 5, 0.5, 5, vary(MARBLE[1], rng, 0.03));
    for (const [x, z] of [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]]) box(stone, x, 2.75, z, 0.8, 4.5, 0.8, vary(MARBLE[2], rng, 0.03));
    for (let i = 0; i < 4; i++) box(deco, 0, 5.3 + i * 0.6, 0, 5.2 - i * 1.3, 0.6, 5.2 - i * 1.3, vary('#f2c94c', rng, 0.03)); // golden roof
    box(stone, 0, 1, 0, 1.2, 1, 1.2, vary(MARBLE[0], rng, 0.03)); // an altar...
    box(glowing('#ffcf3f'), 0, 2.2, 0, 0.7, 0.7, 0.7, '#fff2b0'); // ...and its light
    game.colliders.push({ x: s.x, z: s.z, radius: 2.9, sound: 'stone' });
  },

  /** The Summoner's Circle: a ring of dark stones with glowing runes, round a floating crystal. */
  summoner({ stone, glowing, rng }, s, game) {
    const green = glowing('#58e07a');
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const x = s.x + Math.sin(a) * 4;
      const z = s.z + Math.cos(a) * 4;
      const h = rng.range(2.6, 3.8);
      const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      stone.box(x, h / 2, z, 1.1, h, 0.8, vary('#4a4266', rng, 0.03), turn);
      green.box(s.x + Math.sin(a) * 3.58, h * 0.6, s.z + Math.cos(a) * 3.58, 0.4, 0.6, 0.06, '#b8ffd6', turn); // a rune, facing in
      game.colliders.push({ x, z, radius: 0.65, sound: 'stone' });
    }
    stone.box(s.x, 0.2, s.z, 2.2, 0.4, 2.2, vary('#3a3350', rng, 0.03));
    green.box(s.x, 2.2, s.z, 0.8, 1.2, 0.8, '#b8ffd6', new THREE.Quaternion().setFromEuler(new THREE.Euler(0.6, 0.6, 0)));
    game.colliders.push({ x: s.x, z: s.z, radius: 1.1, sound: 'stone' });
  },

  /** The Musician's Stage: a wooden stage with a red curtain, and a giant glowing music note. */
  musician({ deco, glowing, rng }, s, game) {
    const box = facingHall(s);
    const pink = glowing('#ff4fb0');
    for (let x = -2.5; x <= 2.5; x += 1) box(deco, x, 0.3, 0, 0.96, 0.6, 4.4, vary('#a0703f', rng, 0.05)); // the stage
    box(deco, 0, 2.6, -2.1, 6, 4, 0.3, vary('#b02a2a', rng, 0.02)); // the curtain behind it
    box(deco, 0, 4.75, -2.1, 6.4, 0.4, 0.5, '#ffcf3f');
    for (const x of [-2.9, 2.9]) box(deco, x, 2.5, -1.9, 0.5, 5, 0.5, '#5e3b22');
    // The note.
    box(pink, -0.5, 1.2, 0, 1.2, 0.9, 0.6, '#ffc2e6');
    box(pink, 0, 2.5, 0, 0.26, 2.8, 0.26, '#ffc2e6');
    box(pink, 0.5, 3.7, 0, 1, 0.5, 0.26, '#ffc2e6');
    game.colliders.push({ x: s.x, z: s.z, radius: 2.9, sound: 'wood' });
  },

  /** The Storm Tower: a thin dark tower with a lightning rod, and lightning running down it. */
  storm({ stone, deco, glowing, rng }, s, game) {
    const yellow = glowing('#ffd21a');
    const rock = ['#3f4a66', '#475274', '#38425c'];
    for (let i = 0; i < 5; i++) stone.box(s.x, 1 + i * 2, s.z, 2.6 - i * 0.2, 2, 2.6 - i * 0.2, vary(rng.pick(rock), rng, 0.03));
    stone.box(s.x, 10.3, s.z, 3, 0.6, 3, vary(rock[1], rng, 0.03)); // the top
    deco.box(s.x, 12.2, s.z, 0.2, 3.2, 0.2, '#b0b6bd'); // the rod
    yellow.box(s.x, 14, s.z, 0.6, 0.6, 0.6, '#fff2b0');
    // A zig-zag of lightning down the side that faces the Hall.
    const box = facingHall(s);
    for (let i = 0; i < 6; i++) box(yellow, i % 2 ? 0.35 : -0.35, 8.6 - i * 1.4, 1.34 - (i > 3 ? 0 : 0.1 * (4 - i)) + 0.1, 0.3, 1.5, 0.08, '#fff2b0');
    game.colliders.push({ x: s.x, z: s.z, radius: 1.7, sound: 'stone' });
  },
});

/** A shrine for a subclass that has no building of its own yet: a tall stone with a glowing top. */
function plainShrine({ stone, glowing, rng }, s, game) {
  stone.box(s.x, 0.3, s.z, 2.4, 0.6, 2.4, vary('#8d8f96', rng, 0.03));
  stone.box(s.x, 3, s.z, 1.4, 4.8, 1.4, vary('#a8a39a', rng, 0.03));
  glowing(s.color).box(s.x, 5.8, s.z, 0.9, 0.9, 0.9, '#ffffff');
  game.colliders.push({ x: s.x, z: s.z, radius: 1.3, sound: 'stone' });
}
