import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { ashlarTexture, barkMaterial, leafMaterial, texturedVoxelMaterial, grassMaterial, sandMaterial, blockMaterial } from '../core/textures.js';
import { TREE_KINDS } from '../models/trees.js';
import { IsleVillage } from './IsleVillage.js';
import { Lane } from './Road.js';
import { lantern, pennants, pierFlag } from './Harbor.js';
import { createRng, createNoise2D } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { SEED, PLACES, SEA } from '../config.js';
import { monsterStats } from '../data/db.js';
import { Heightfield, withLobes, slopeBuilders, slopeMeshes, lifted, SLOPE_COLORS } from './terrain.js';
import { addWild } from '../entities/Monster.js';
import { royalSlime } from '../entities/IsleBosses.js';
import { Panther } from '../entities/JungleMonsters.js';

const GRASS = ['#3fae4a', '#48b852', '#379c40', '#52bf5b'];
const COBBLE = ['#a8a39a', '#b5b0a6', '#9a958c', '#c0bbb1'];
const WALL = ['#c9c2b4', '#bdb5a6', '#d4cdbf', '#b3ab9b'];
const BLUE = '#2f5fb8';
const GOLD = '#ffcf3f';
const stoneMaterial = texturedVoxelMaterial(ashlarTexture); // cut stone walls, cobbles on top
const glowMaterial = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffb347', emissiveIntensity: 0.9 });

const HALF = 15; // the castle walls make a square this far from the middle of the courtyard
const WALL_HEIGHT = 5;
const GATE = 2.6; // half the width of the gate
const CAGE = 1.5; // Winston's cage is a square this far from its middle
const IRON = ['#3a3d45', '#44474f', '#33363d'];
const ROAD = 1.6; // half the width of the cobbled road from the pier up to the gate
const TREES = 120;
// The town: a square of houses on each side of the road, halfway between the pier and the castle.
const TOWNS = [
  { name: 'Westgate', dx: -40, dz: -48, roofs: ['#2f5fb8', '#d9493f', '#e8e2d4'] },
  { name: 'Eastgate', dx: 40, dz: -48, roofs: ['#2f5fb8', '#ffcf3f', '#7a4fd1'] },
];

// The king's three-point crown, woven into a pointed blue banner. The high rod and
// border help the crest stand out against the grey stone even from the far pier.
function standard(b, x, y, z) {
  b.box(x, y + 1.34, z, 2.16, 0.14, 0.16, GOLD);
  b.box(x, y + 0.2, z, 1.7, 2.2, 0.1, BLUE);
  b.box(x, y - 1.02, z, 1.16, 0.24, 0.1, BLUE);
  b.box(x, y - 1.26, z, 0.6, 0.24, 0.1, BLUE);
  for (const side of [-1, 1]) {
    b.box(x + side * 0.8, y + 0.2, z - 0.07, 0.1, 2.2, 0.06, GOLD);
    b.box(x + side * 0.43, y + 0.3, z - 0.08, 0.22, 0.38, 0.08, GOLD);
  }
  b.box(x, y + 0.4, z - 0.08, 0.24, 0.58, 0.08, GOLD);
  b.box(x, y - 0.04, z - 0.08, 1.08, 0.3, 0.08, GOLD);
  b.box(x, y - 0.39, z - 0.08, 1, 0.14, 0.08, GOLD);
}

/**
 * Tulane Kingdom, Bobert's home, far across the sea. A white stone castle with corner towers,
 * blue and gold banners, a cobbled courtyard and King Stuart's golden throne. The intro starts
 * here (Bobert juggling swords for the king), and once Bobert is famous again, Tulane's herald
 * brings him back to face the king. You can't swim away (the currents are too strong).
 * Outside the walls is the town: a cobbled road runs from the pier up to the gate, with a square
 * of houses on each side of it (Westgate and Eastgate, see TOWNS), and trees all round.
 * In the west of the courtyard stands an iron cage: King Stuart locked Winston the wayfinder in it.
 * Once the king is beaten you can open it (openCage), and Winston sails you to Amberfall.
 * Exposes `arrive`, `captainSpot`, `courtyard`, `jugglerSpot`, `kingSpot`, `princeSpot`, `throneSpot`,
 * `guardSpots`, `cageSpot` (inside the cage), `winstonSpot` (where Winston stands once he's out) and
 * `towns` (IsleVillages, for main.js to put the townsfolk in);
 * `travel(game)` takes you there.
 */
export class Tulane extends Entity {
  constructor({ x, z, radius } = PLACES.tulane) {
    super();
    this.center = { x, z };
    this.radius = radius;
    this.noise = createNoise2D(SEED + 151);
    // Original post-terrain RNG state. Streaming must never move trees or treasure in older saves.
    this.rng = createRng(2674170719);
    // Green headlands round the kingdom (none to the south, where the pier is).
    this.edgeWithLobes = withLobes((dx, dz) => this.baseEdge(dx, dz), [
      { angle: 0.9, width: 0.35, length: 20 },
      { angle: 2.4, width: 0.4, length: 24 },
      { angle: -0.35, width: 0.3, length: 16 },
      { angle: -2.75, width: 0.3, length: 14 },
    ]);
    const south = this.edgeRadius(0, -1) - 4;
    this.arrive = { x, z: z - south + 3, facing: 0 }; // on the pier, looking up at the castle
    this.captainSpot = { x: x + 3, z: z - south + 4 };
    this.courtyard = { x, z: z + 6 };
    this.throneSpot = { x, z: this.courtyard.z + HALF - 3 };
    this.kingSpot = { x, z: this.throneSpot.z - 1.6 };
    this.princeSpot = { x: x + 2.6, z: this.throneSpot.z - 2 };
    this.jugglerSpot = { x, z: this.courtyard.z + 2 };
    this.cageSpot = { x: x - 10.5, z: this.courtyard.z - 4 };
    this.winstonSpot = { x: this.cageSpot.x + CAGE + 2.2, z: this.cageSpot.z, facing: Math.PI / 2 }; // just outside its door
    this.cageOpen = false;
    this.towns = TOWNS.map((t, i) => {
      const town = new IsleVillage({ name: t.name, center: { x: x + t.dx, z: z + t.dz }, toHall: { x: -Math.sign(t.dx), z: 0 }, roofs: t.roofs, seed: SEED + 161 + i * 13 });
      town.lane = [{ x: x + Math.sign(t.dx) * (ROAD + 0.4), z: z + t.dz }, { x: x + t.dx - Math.sign(t.dx) * 6, z: z + t.dz }]; // from the road to the square
      return town;
    });
    this.guardSpots = [
      { x: x - 4.5, z: this.courtyard.z + 8, facing: Math.PI / 2 },
      { x: x + 4.5, z: this.courtyard.z + 8, facing: -Math.PI / 2 },
      { x: x - GATE - 1.2, z: this.courtyard.z - HALF - 1.6, facing: Math.PI },
      { x: x + GATE + 1.2, z: this.courtyard.z - HALF - 1.6, facing: Math.PI },
    ];
    // Rolling hills round the castle and the towns, with a few rocky ledges further out. The
    // castle, the road, the towns and the pier stay flat.
    this.field = new Heightfield({ center: { x, z }, reach: radius + 36, edge: (dx, dz) => this.edgeRadius(dx, dz), seed: SEED + 153, hills: 4, hillScale: 26, cliffs: 2.5, cliffScale: 34, cliffAmount: 0.3, shore: 7, rise: 12, flatBlend: 7 });
    this.field.keepFlatWhere((px, pz) => this.isKeptClear(px, pz, 1));
    this.field.keepFlat(this.captainSpot.x, this.captainSpot.z, 4);
    this.field.compute();
  }

  edgeRadius(dx, dz) {
    return this.edgeWithLobes(dx, dz);
  }

  baseEdge(dx, dz) {
    const a = Math.atan2(dz, dx);
    return this.radius + (this.noise(Math.cos(a) * 1.5 + 60, Math.sin(a) * 1.5 + 60) - 0.5) * 18;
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

  onAdd(game) {
    game.lands.push(this);
    game.tulane = this;
    game.terrainStream.add(this, SEED + 151,
      (x, z, depth) => depth < 4 ? '#ecd38f' : Math.abs(x - this.center.x) < ROAD || (Math.abs(x - this.courtyard.x) < HALF && Math.abs(z - this.courtyard.z) < HALF) ? COBBLE[0] : GRASS[0]);
    this.buildCastle(game);
    this.buildCage(game);
    for (const town of this.towns) {
      game.add(town);
      game.add(new Lane(town.lane[0], town.lane[1], { seed: 7, skipNear: { ...town.center, radius: 6.5 } }));
    }
    this.buildTrees(game);
    this.spawnMonsters(game);
  }

  /** Royal slimes and panthers, out past the town (never near the road, the castle or a square). */
  spawnMonsters(game) {
    const rng = createRng(SEED + 163);
    const { x: X, z: Z } = this.center;
    const spots = [];
    const pick = () => {
      for (let attempt = 0; attempt < 400; attempt++) {
        const x = X + rng.range(-this.radius - 24, this.radius + 24);
        const z = Z + rng.range(-this.radius - 24, this.radius + 24);
        if (!this.isInside(x, z, 5) || this.isKeptClear(x, z, 10)) continue;
        if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < 35 || this.towns.some((t) => Math.hypot(x - t.center.x, z - t.center.z) < t.radius + 14)) continue;
        if (game.colliders.some((c) => c.radius && Math.hypot(c.x - x, c.z - z) < c.radius + 2)) continue;
        if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 10)) continue;
        const spot = { x, z };
        spots.push(spot);
        return spot;
      }
      return null;
    };
    for (let i = 0; i < monsterStats('royalSlime').count; i++) {
      const s = pick();
      if (s) addWild(game, () => royalSlime(s));
    }
    for (let i = 0; i < monsterStats('panther').tulaneCount; i++) {
      const s = pick();
      if (s) addWild(game, () => new Panther(s));
    }
  }

  /** Is (x, z) somewhere trees should keep out of (the castle, the road, the towns, the pier)? */
  isKeptClear(x, z, margin = 0) {
    const { x: X } = this.center;
    const { x: CX, z: CZ } = this.courtyard;
    if (Math.abs(x - CX) < HALF + 5 + margin && Math.abs(z - CZ) < HALF + 5 + margin) return true;
    if (Math.abs(x - X) < ROAD + 4 + margin && z < CZ) return true;
    if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < 12 + margin) return true;
    for (const t of this.towns) {
      if (t.contains(x, z, margin + 2)) return true;
      const [a, b] = t.lane;
      if (Math.abs(z - a.z) < 4 + margin && x > Math.min(a.x, b.x) - 1 && x < Math.max(a.x, b.x) + 1) return true;
    }
    return false;
  }

  buildTrees(game) {
    const rng = createRng(SEED + 157);
    const parts = { trunk: new VoxelBuilder(), leaves: new VoxelBuilder() };
    const trees = [];
    const { x: X, z: Z } = this.center;
    for (let attempt = 0; attempt < 6000 && trees.length < TREES; attempt++) {
      const x = Math.floor(X + rng.range(-this.radius - 24, this.radius + 24)) + 0.5;
      const z = Math.floor(Z + rng.range(-this.radius - 24, this.radius + 24)) + 0.5;
      if (!this.isInside(x, z, 5) || this.isKeptClear(x, z)) continue;
      if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 6)) continue;
      const y = this.field.heightAt(x, z);
      const { radius } = rng.pick(TREE_KINDS)({ trunk: lifted(parts.trunk, y), leaves: lifted(parts.leaves, y) }, x, z, rng);
      const tree = { x, z, radius, sound: 'wood' };
      trees.push(tree);
      game.colliders.push(tree);
    }
    // Trunks are sparse. Batch more of them together, but keep the dense canopies easy to cull.
    this.object3d.add(
      parts.trunk.build({ merge: true, chunk: 72, material: barkMaterial }),
      parts.leaves.build({ merge: true, chunk: 56, material: leafMaterial }),
    );
  }

  /** Winston's cage: iron bars on three sides, and a barred door (with a big gold lock) facing the courtyard. */
  buildCage(game) {
    const { rng } = this;
    const { x: X, z: Z } = this.cageSpot;
    const cage = new VoxelBuilder();
    const door = new VoxelBuilder();
    const bar = (b, x, z) => b.box(x, 1.6, z, 0.16, 3.2, 0.16, vary(rng.pick(IRON), rng, 0.02));
    cage.box(X, 0.08, Z, CAGE * 2 + 0.4, 0.16, CAGE * 2 + 0.4, '#8d8f96'); // a stone floor
    cage.box(X, 3.3, Z, CAGE * 2 + 0.4, 0.22, CAGE * 2 + 0.4, IRON[0]); // the roof
    for (let t = -CAGE; t <= CAGE; t += 0.5) {
      bar(cage, X - CAGE, Z + t);
      bar(cage, X + t, Z - CAGE);
      bar(cage, X + t, Z + CAGE);
      if (Math.abs(t) < CAGE) bar(door, X + CAGE, Z + t);
    }
    for (const t of [-CAGE, CAGE]) bar(cage, X + CAGE, Z + t); // the door's posts
    for (const y of [0.9, 2.4]) {
      cage.box(X - CAGE, y, Z, 0.2, 0.14, CAGE * 2, IRON[1]);
      cage.box(X, y, Z - CAGE, CAGE * 2, 0.14, 0.2, IRON[1]);
      cage.box(X, y, Z + CAGE, CAGE * 2, 0.14, 0.2, IRON[1]);
      door.box(X + CAGE, y, Z, 0.2, 0.14, CAGE * 2 - 0.4, IRON[1]);
    }
    door.box(X + CAGE + 0.14, 1.5, Z, 0.16, 0.5, 0.44, GOLD); // the lock
    door.box(X + CAGE + 0.23, 1.42, Z, 0.04, 0.16, 0.1, '#2b2b2b'); // its keyhole
    this.cageDoor = door.build({ merge: true, material: blockMaterial });
    this.object3d.add(cage.build({ merge: true, material: blockMaterial }), this.cageDoor);
    const wall = (x, z, halfX, halfZ) => {
      const c = { x, z, halfX, halfZ, sound: 'stone' };
      game.colliders.push(c);
      return c;
    };
    wall(X - CAGE, Z, 0.15, CAGE + 0.15);
    wall(X, Z - CAGE, CAGE + 0.15, 0.15);
    wall(X, Z + CAGE, CAGE + 0.15, 0.15);
    this.cageDoorCollider = wall(X + CAGE, Z, 0.15, CAGE + 0.15);
  }

  /** Swing Winston's cage open (for good): the door and its lock are gone. `quiet`: no sound or sparkles (loading a save). */
  openCage(game, { quiet = false } = {}) {
    if (this.cageOpen) return;
    this.cageOpen = true;
    this.object3d.remove(this.cageDoor);
    const i = game.colliders.indexOf(this.cageDoorCollider);
    if (i !== -1) game.colliders.splice(i, 1);
    if (quiet) return;
    const { x, z } = this.cageSpot;
    game.sound?.play('chest');
    game.particles?.burst(new THREE.Vector3(x + CAGE, 1.5, z), { count: 26, colors: ['#ffcf3f', '#ffffff', '#8d8f96'], speed: 4.5, size: 0.13, life: 0.9 });
    game.cameraRig?.shake(0.2);
  }

  /** The herald's ship (or Captain Finn) brings you here. */
  travel(game) {
    game.player.boat = null;
    game.teleport(this.arrive.x, this.arrive.z, { facing: this.arrive.facing });
    game.player.visitedTulane = true;
    // Here at last: the quest panel points at the king (not at the herald back home).
    if (game.questLog?.entries.has('tulane')) game.questLog.set('tulane', { title: 'The King of Tulane', objective: 'Face King Stuart on his throne', target: game.kingNpc });
  }

  buildGround(group, tile, rng) {
    const { x: x0, z: z0, size } = tile;
    const grass = new VoxelBuilder();
    const sand = new VoxelBuilder();
    const cobble = new VoxelBuilder();
    const slopes = { top: grass, ...slopeBuilders() };
    const { x: X, z: Z } = this.center;
    const { x: CX, z: CZ } = this.courtyard;
    for (let ix = x0 - 1; ix <= x0 + size; ix++) {
      for (let iz = z0 - 1; iz <= z0 + size; iz++) {
        const x = ix + 0.5;
        const z = iz + 0.5;
        const d = Math.hypot(x - X, z - Z);
        const edge = this.edgeRadius(x - X, z - Z);
        if (d > edge) continue;
        if (d > edge - 1.5) sand.box(x, (SEA.floor - 1) / 2, z, 1, -1 - SEA.floor, 1, vary('#dcc58a', rng));
        else if (d > edge - 4) sand.add(x, -0.5, z, vary('#ecd38f', rng));
        else if (Math.abs(x - CX) < HALF && Math.abs(z - CZ) < HALF) cobble.add(x, -0.5, z, vary(rng.pick(COBBLE), rng, 0.04));
        else if (Math.abs(x - X) < ROAD && z < CZ - HALF) {
          // The herald's colours repeat along the edges, pointing straight to the gate.
          const stone = vary(rng.pick(COBBLE), rng, 0.04);
          const row = Math.floor(CZ - HALF - z) % 8;
          const trim = row === 1 ? GOLD : row < 3 ? BLUE : stone;
          cobble.add(x, -0.5, z, Math.abs(x - X) > 1 ? trim : stone);
        } else {
          this.field.build(x, z, slopes, { top: GRASS, ...SLOPE_COLORS }, rng, vary(rng.pick(GRASS), rng, 0.05));
        }
      }
    }
    group.add(
      grass.build({ merge: true, cullBottom: true, tile, chunk: size, castShadow: false, material: grassMaterial }),
      sand.build({ merge: true, cullBottom: true, tile, chunk: size, castShadow: false, material: sandMaterial }),
      cobble.build({ merge: true, cullBottom: true, tile, chunk: size, castShadow: false, material: stoneMaterial }),
      ...slopeMeshes(slopes, tile),
    );
  }

  buildCastle(game) {
    const { rng } = this;
    const walls = new VoxelBuilder();
    const deco = new VoxelBuilder();
    const glow = new VoxelBuilder();
    const flags = [];
    const { x: CX, z: CZ } = this.courtyard;
    const wallBox = (x, z, w, d) => {
      walls.box(x, WALL_HEIGHT / 2, z, w, WALL_HEIGHT, d, vary(rng.pick(WALL), rng, 0.03));
      game.colliders.push({ x, z, halfX: w / 2, halfZ: d / 2, sound: 'stone' });
    };
    // Four walls, with a gate in the south one
    wallBox(CX, CZ + HALF, HALF * 2 + 1.5, 1.5);
    wallBox(CX - HALF, CZ, 1.5, HALF * 2);
    wallBox(CX + HALF, CZ, 1.5, HALF * 2);
    const side = (HALF - GATE) / 2;
    wallBox(CX - GATE - side, CZ - HALF, HALF - GATE, 1.5);
    wallBox(CX + GATE + side, CZ - HALF, HALF - GATE, 1.5);
    // Battlements along the tops
    for (let t = -HALF; t <= HALF; t += 1.5) {
      for (const [x, z] of [[CX + t, CZ + HALF], [CX - HALF, CZ + t], [CX + HALF, CZ + t], [CX + t, CZ - HALF]]) {
        if (z === CZ - HALF && Math.abs(x - CX) < GATE + 0.5) continue;
        walls.box(x, WALL_HEIGHT + 0.4, z, 0.8, 0.8, 0.8, vary(rng.pick(WALL), rng, 0.03));
      }
    }
    // The gatehouse arch over the gate, with a banner
    walls.box(CX, WALL_HEIGHT + 1, CZ - HALF, GATE * 2 + 2, 2, 1.8, vary(WALL[0], rng, 0.03));
    for (const s of [-1, 1]) wallBox(CX + s * (GATE + 0.6), CZ - HALF, 1.2, 1.8);
    const front = CZ - HALF;
    // Hang the standards on the wall mesh so they fade with the wall as you enter.
    standard(walls, CX, WALL_HEIGHT + 0.7, front - 0.97);
    walls.box(CX, WALL_HEIGHT + 2.12, front, GATE * 2 + 2.6, 0.24, 2.2, '#948a7a');
    for (const s of [-1, 1]) {
      const x = CX + s * (GATE + 0.6);
      walls.box(x, WALL_HEIGHT - 0.08, front, 1.62, 0.42, 2.18, '#948a7a');
      lantern(deco, glow, x, WALL_HEIGHT + 2.24, front);
      standard(walls, CX + s * 9, 3, front - 0.81);
    }
    // Corner towers with blue roofs
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = CX + sx * HALF;
        const z = CZ + sz * HALF;
        walls.box(x, 4.5, z, 4, 9, 4, vary(WALL[1], rng, 0.03));
        for (let i = 0; i < 4; i++) deco.box(x, 9.4 + i * 0.7, z, 4.4 - i * 1.1, 0.7, 4.4 - i * 1.1, BLUE);
        walls.box(x, 8.85, z, 4.6, 0.4, 4.6, '#948a7a');
        deco.box(x, 8.5, z, 4.1, 0.3, 4.1, GOLD);
        for (const dx of [-0.85, 0.85]) {
          deco.box(x + dx, 6.9, z - 2.03, 0.74, 1.94, 0.1, '#31324d');
          glow.box(x + dx, 6.9, z - 2.1, 0.35, 1.42, 0.08, '#ffcb68');
        }
        deco.box(x, 13.05, z, 0.14, 2.5, 0.14, '#5e3b22');
        deco.add(x, 14.3, z, GOLD, 0.32);
        flags.push({ x, y: 13.3, z, scale: 1.45 });
        game.colliders.push({ x, z, halfX: 2, halfZ: 2, sound: 'stone' });
      }
    }
    // Banners hanging inside the walls
    for (const t of [-9, -3, 3, 9]) standard(walls, CX + t, 3.2, CZ + HALF - 0.81);
    // The throne on its dais, and a red carpet up to it
    const { x: TX, z: TZ } = this.throneSpot;
    deco.box(TX, 0.2, TZ, 6, 0.4, 4, '#8d8f96');
    deco.box(TX, 0.55, TZ + 0.3, 4.4, 0.3, 3, '#a8a39a');
    deco.box(TX, 1.3, TZ + 0.6, 1.6, 1.2, 1.2, GOLD); // seat
    deco.box(TX, 1.95, TZ + 0.6, 1.2, 0.12, 1.0, '#c0392b'); // cushion
    deco.box(TX, 2.8, TZ + 1.15, 1.6, 2.6, 0.3, GOLD); // tall back
    deco.box(TX, 3.6, TZ + 1.0, 0.5, 0.5, 0.06, '#3fd0ff'); // a jewel
    for (const s of [-1, 1]) deco.box(TX + s * 0.75, 1.9, TZ + 0.6, 0.15, 0.4, 1.0, GOLD); // arms
    const length = TZ - 2 - front;
    deco.box(TX, 0.03, front + length / 2, 2, 0.06, length, '#b02a2a');
    for (const s of [-1, 1]) {
      deco.box(TX + s * 0.9, 0.065, front + length / 2, 0.08, 0.02, length, GOLD);
      for (let z = front + 1; z < TZ - 2; z += 3) {
        deco.box(TX + s * 0.77, 0.065, z, 0.18, 0.02, 0.18, GOLD);
      }
    }
    game.colliders.push({ x: TX, z: TZ + 0.8, halfX: 1, halfZ: 0.9, sound: 'stone' });
    // Torches on the walls
    for (const [x, z] of [[CX - HALF + 1, CZ - 6], [CX - HALF + 1, CZ + 6], [CX + HALF - 1, CZ - 6], [CX + HALF - 1, CZ + 6], [CX - GATE - 1.5, CZ - HALF + 1], [CX + GATE + 1.5, CZ - HALF + 1]]) {
      deco.box(x, 2.6, z, 0.2, 0.8, 0.2, '#5e3b22');
      glow.box(x, 3.15, z, 0.3, 0.35, 0.3, '#ffb347');
    }
    // A little pier on the south beach, where boats come in
    const { x: AX, z: AZ } = this.arrive;
    for (let z = AZ - 8; z < AZ + 1; z += 1) deco.box(AX, -0.05, z + 0.5, 3, 0.2, 0.9, vary('#a0703f', rng, 0.06));
    for (const s of [-1, 1]) for (const z of [AZ - 7, AZ - 3]) deco.box(AX + s * 1.4, -1, z, 0.3, 2.4, 0.3, '#6b4423');
    for (const s of [-1, 1]) {
      const x = AX + s * 1.4;
      lantern(deco, glow, x, 0.2, AZ - 7);
      pierFlag(deco, flags, x, 0.2, AZ - 3);
    }
    this.object3d.add(pennants(flags, GOLD, BLUE));
    this.walls = walls.build({ merge: true, material: stoneMaterial });
    this.object3d.add(this.walls, deco.build({ merge: true, material: blockMaterial }), glow.build({ merge: true, castShadow: false, material: glowMaterial }));
    game.cameraBlockers.push(this.walls);
    game.reservedAreas.push({ ...this.courtyard, radius: HALF + 3 });
  }
}
