import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { barkTexture, leafTexture, stoneTexture, texturedVoxelMaterial, grassMaterial, sandMaterial } from '../core/textures.js';
import { createRng, createNoise2D } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { Chest } from '../entities/Chest.js';
import { FlyTrap, Snake, Gorilla, Frog, Panther } from '../entities/JungleMonsters.js';
import { addWild } from '../entities/Monster.js';
import { monsterStats } from '../data/db.js';
import { SEED, PLACES, SEA } from '../config.js';
import { Heightfield, withLobes, slopeBuilders, slopeMeshes, lifted, SLOPE_COLORS } from './terrain.js';

const GRASS = ['#2f9e3a', '#38a83f', '#278a33', '#44b04a'];
const SAND = '#ecd38f';
const WET_SAND = '#d9bb72';
const barkMaterial = texturedVoxelMaterial(barkTexture);
const leafMaterial = texturedVoxelMaterial(leafTexture, { fadeNearCamera: true }); // leaves get out of the camera's way
const stoneMaterial = texturedVoxelMaterial(stoneTexture);
const gold = '#f9b636';

/** A fan of broad leaves and alternating, parrot-coloured bracts. */
function heliconia(b, x, y, z, h, color) {
  b.box(x, y + h * .5, z, .09, h, .09, '#529638');
  for (let i = 0; i < 5; i++) {
    const a = i * 2.4 + z;
    const lean = .68 + i * .14;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, -lean, 'YXZ'));
    const d = .44 * h * Math.sin(lean);
    b.box(x + Math.cos(a) * d, y + .44 * h * Math.cos(lean), z - Math.sin(a) * d,
      .11, .95 * h, .28 * h, i % 2 ? '#4bc96b' : '#13916a', q);
  }
  for (let i = 0; i < 4; i++) {
    const side = i % 2 ? 1 : -1;
    b.box(x + side * .08 * h, y + h * (.67 + i * .11), z, (.33 - .04 * i) * h, .12 * h, .15 * h, i === 3 ? gold : color);
    b.add(x + side * (.19 - .02 * i) * h, y + h * (.74 + i * .11), z, '#ffe555', .086 * h);
  }
}

/**
 * The jungle island, far across the sea. Captain Finn brings you here after Charibdis is
 * slain. Huge trees with vines, ferns, an old temple with treasure, and monsters: giant Venus
 * fly traps, snakes and gorillas. You can't swim away (the currents are too strong); talk to
 * Finn on the beach to go home. Master Oak lives in a clearing to the west, and the Vine (the
 * jungle's boss) grows to the east. Exposes `arrive`, `finnSpot`, `oakSpot`, `vineSpot`,
 * `portalSpot`, `barrettSpot`; `travel(game)` takes you there.
 */
export class Jungle extends Entity {
  constructor({ x, z, radius } = PLACES.jungle) {
    super();
    this.center = { x, z };
    this.radius = radius;
    this.noise = createNoise2D(SEED + 111);
    this.rng = createRng(SEED + 111);
    // Long jungly headlands (none to the south, where you land).
    this.edgeWithLobes = withLobes((dx, dz) => this.baseEdge(dx, dz), [
      { angle: -0.4, width: 0.4, length: 22 },
      { angle: -2.1, width: 0.45, length: 26 },
      { angle: 2.75, width: 0.3, length: 16 },
    ]);
    this.swimFromShore = true; // walk off the beach into the sea (to swim out to your boat)
    // You arrive on the south beach.
    const south = this.edgeRadius(0, 1) - 4;
    this.arrive = { x, z: z + south - 2, facing: Math.PI };
    this.finnSpot = { x: x + 2.5, z: z + south - 1.5 };
    this.templeSpot = { x: x - 4, z: z - radius * 0.45 };
    this.oakSpot = { x: x - 26, z: z + 6 }; // Master Oak's clearing
    this.vineSpot = { x: x + 26, z: z - 8 }; // where the Vine grows
    this.portalSpot = { x: x + 26, z: z + 1 }; // the dream portal opens here once the Vine is gone
    this.barrettSpot = { x: x + 14, z: z + south - 12 }; // Barrett the gecko sells buffs here
    this.clearings = [
      { ...this.oakSpot, r: 6 },
      { ...this.vineSpot, r: 11 },
      { ...this.portalSpot, r: 4 },
      { ...this.barrettSpot, r: 3 },
    ];
    this.trees = [];
    // Hills and rocky ledges under the trees (the beach, the temple and the clearings stay flat).
    this.field = new Heightfield({ center: { x, z }, reach: radius + 40, edge: (dx, dz) => this.edgeRadius(dx, dz), seed: SEED + 113, hills: 4, hillScale: 24, cliffs: 3, cliffScale: 30, cliffAmount: 0.3, shore: 7, rise: 10, flatBlend: 7 });
    this.field.keepFlat(this.arrive.x, this.arrive.z, 12);
    this.field.keepFlat(this.finnSpot.x, this.finnSpot.z, 4);
    const t = this.templeSpot;
    this.field.keepFlatWhere(() => true, { x0: t.x - 10, z0: t.z - 10, x1: t.x + 10, z1: t.z + 13 }); // the temple and the chests in front of it
    for (const c of this.clearings) this.field.keepFlat(c.x, c.z, c.r + 3);
    this.field.compute();
  }

  edgeRadius(dx, dz) {
    return this.edgeWithLobes(dx, dz);
  }

  baseEdge(dx, dz) {
    const a = Math.atan2(dz, dx);
    return this.radius + (this.noise(Math.cos(a) * 1.8 + 20, Math.sin(a) * 1.8 + 20) - 0.5) * 18;
  }

  isInside(x, z, margin = 0) {
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    return Math.hypot(dx, dz) < this.edgeRadius(dx, dz) - 2 - margin;
  }

  heightAt(x, z) {
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }

  onAdd(game) {
    game.lands.push(this);
    game.jungle = this;
    const plants = new VoxelBuilder();
    this.buildGround(plants);
    this.buildTemple(game);
    this.buildTrees(game, plants);
    this.object3d.add(plants.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false }));
    this.spawnMonsters(game);
  }

  /** Captain Finn takes you here. */
  travel(game) {
    game.player.boat = null;
    game.teleport(this.arrive.x, this.arrive.z, { facing: this.arrive.facing });
    game.player.visitedJungle = true; // now a boat can be built at the dock
    game.questLog?.toast('Captain Finn takes you to the jungle island!');
  }

  buildGround(flat) {
    const { rng } = this;
    const grass = new VoxelBuilder();
    const sand = new VoxelBuilder();
    const slopes = { top: grass, ...slopeBuilders() };
    const { x: X, z: Z } = this.center;
    const reach = this.radius + 40;
    for (let ix = Math.floor(X - reach); ix < X + reach; ix++) {
      for (let iz = Math.floor(Z - reach); iz < Z + reach; iz++) {
        const x = ix + 0.5;
        const z = iz + 0.5;
        const dx = x - X;
        const dz = z - Z;
        const d = Math.hypot(dx, dz);
        const edge = this.edgeRadius(dx, dz);
        if (d > edge) continue;
        if (d > edge - 1.5) sand.box(x, (SEA.floor - 1) / 2, z, 1, -1 - SEA.floor, 1, vary(WET_SAND, rng));
        else if (d > edge - 4) sand.add(x, -0.5, z, vary(SAND, rng));
        else {
          grass.add(x, -0.5, z, vary(rng.pick(GRASS), rng, 0.06));
          const y = this.field.build(x, z, slopes, { top: GRASS, ...SLOPE_COLORS }, rng);
          const plants = lifted(flat, y);
          // Ferns and big jungle flowers
          if (rng.chance(0.05)) {
            const c = vary('#2a8a35', rng, 0.08);
            plants.box(x, 0.25, z, 0.9, 0.12, 0.25, c);
            plants.box(x, 0.25, z, 0.25, 0.12, 0.9, c);
            plants.box(x, 0.4, z, 0.5, 0.12, 0.5, c);
          } else if (rng.chance(0.012)) {
            plants.box(x, 0.3, z, 0.12, 0.6, 0.12, '#2a8a35');
            plants.box(x, 0.65, z, 0.5, 0.12, 0.5, rng.pick(['#ff3b8d', '#ff9a1f', '#b46bff', '#ffd23f']));
            plants.box(x, 0.72, z, 0.16, 0.06, 0.16, '#ffe08a');
          }
        }
      }
    }
    // Frame the landing, leaving space around Finn, the bird's nest and the travel stone.
    for (const [dx, dz, h] of [[-7, -2, 1.9], [-6.4, -2.5, 1.2], [-3.6, -7, 1.6], [5.8, -1.8, 2.2], [7, -2, 1.5], [4, -8, 1.8]]) {
      const x = this.arrive.x + dx, z = this.arrive.z + dz;
      heliconia(flat, x, this.field.heightAt(x, z), z, h, h > 1.7 ? '#ff365c' : '#ff8326');
    }
    this.object3d.add(
      grass.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: grassMaterial }),
      sand.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: sandMaterial }),
      ...slopeMeshes(slopes),
    );
  }

  /** An old mossy stone temple with two treasure chests out front. */
  buildTemple(game) {
    const { rng } = this;
    const b = new VoxelBuilder();
    const { x: X, z: Z } = this.templeSpot;
    const stone = ['#8d8f96', '#9a9ca3', '#7d8088'];
    const moss = ['#3f8f4a', '#4fa35a'];
    // Stepped base
    for (let level = 0; level < 3; level++) {
      const half = 7 - level * 1.5;
      for (let ix = -half; ix < half; ix++) {
        for (let iz = -half; iz < half; iz++) {
          const edge = ix === -half || iz === -half || ix === half - 1 || iz === half - 1;
          if (!edge && level < 2) continue;
          b.add(X + ix + 0.5, level + 0.5, Z + iz + 0.5, vary(rng.chance(0.25) ? rng.pick(moss) : rng.pick(stone), rng, 0.05));
        }
      }
    }
    // Cores under the inset tiers, and plinths under the four corner pillars.
    b.box(X, .5, Z, 12, 1, 12, '#697475');
    b.box(X, 1.5, Z, 9, 1, 9, '#697475');
    const trim = new VoxelBuilder();
    for (const [px, pz] of [[-6, -6], [5, -6], [-6, 5], [5, 5]]) {
      const x = X + px + .5, z = Z + pz + .5;
      b.box(x, 2, z, 1.55, 2, 1.55, '#66797a');
      for (let y = 3; y < 6; y++) b.add(x, y + .5, z, vary(rng.pick(stone), rng, .05));
      trim.box(x, 3.08, z, 1.38, .16, 1.38, gold);
      trim.box(x, 5.82, z, 1.18, .21, 1.18, gold);
      trim.box(x, 6.18, z, 1.68, .36, 1.68, '#23665e');
      trim.box(x, 6.43, z, 1.44, .21, 1.44, '#72bf3c');
      heliconia(trim, x, 6.5, z, pz < 0 ? 2.2 : 1.4, '#ff385d');
    }
    // A jade frog, with paws hanging over the step and a little gold crown.
    const jade = '#298e75', lime = '#87c850', shade = '#173236';
    trim.box(X, 4.55, Z, 7, 3.1, 6, jade);
    trim.box(X, 4, Z + 3, 6.5, 2, 1.5, '#afdc76');
    trim.box(X, 5.5, Z + 2.6, 7.5, 1.5, 2.7, lime);
    trim.box(X, 4.5, Z + 3.81, 3.9, .25, .2, shade);
    trim.box(X, 6.44, Z, 3.2, .67, 2, gold);
    trim.box(X, 7.24, Z, .84, 1, 1.8, gold);
    trim.add(X, 6.58, Z + 1, '#ec416c', .52);
    const eyes = new VoxelBuilder();
    for (const s of [-1, 1]) {
      const x = X + s * 2.32;
      trim.box(x, 6.95, Z + 1.9, 2.6, 2.62, 3, jade);
      trim.box(x, 6.99, Z + 3.55, 2.22, 2.31, .32, gold);
      trim.box(x, 6.99, Z + 3.77, 1.94, 2, .15, '#fff5bc');
      eyes.box(x, 6.99, Z + 3.91, .98, 1.18, .16, '#162543');
      eyes.add(x - .21, 7.24, Z + 4.02, '#fffbea', .32);
      trim.box(X + s * 1.24, 7, Z, .6, .6, 1.7, gold);
      trim.box(X + s * .65, 5.62, Z + 3.96, .32, .31, .16, shade);
      trim.box(X + s * 2.06, 4.8, Z + 3.84, .26, .84, .3, shade);
      trim.box(X + s * 2.92, 5.25, Z + 3.99, .77, .37, .16, '#ff8765');
      trim.box(X + s * 3.7, 3.9, Z + 1, 1.25, 2, 4.8, jade);
      for (let i = 0; i < 3; i++) trim.box(X + s * (2.95 + i * .53), 3.04, Z + 3.87, .48, .68, 1.35, lime);
    }
    this.eyes = eyes.build({ castShadow: false });
    const steps = b.build({ merge: true, material: stoneMaterial });
    const frog = trim.build({ merge: true });
    this.object3d.add(steps, frog, this.eyes);
    game.cameraBlockers.push(steps, frog);
    // The temple is a solid block you can't walk through; the treasure sits out front.
    game.colliders.push({ x: X, z: Z, halfX: 7, halfZ: 7 });
    game.add(new Chest({ x: X - 2, z: Z + 8.5 }, { coins: 40 }));
    game.add(new Chest({ x: X + 2, z: Z + 8.5 }, { coins: 40 }));
  }

  update(_dt, game) {
    const p = game.player?.object3d.position;
    if (!p || Math.abs(p.z - this.templeSpot.z) > 45) return;
    // The two pupils move together, tracking Bobert as he passes the treasure.
    const dx = p.x - this.templeSpot.x, dz = p.z - this.templeSpot.z;
    const near = Math.max(0, 1 - (dx * dx + dz * dz) / (45 * 45));
    this.eyes.position.x = .43 * near * Math.tanh(dx / 5);
    this.eyes.position.y = -.35 * near;
  }

  buildTrees(game, plants) {
    const { rng } = this;
    // Decoration has its own sequence so it can't move trees or monster spawns.
    const flowers = createRng(SEED + 114);
    const trunkBuilder = new VoxelBuilder();
    const leafBuilder = new VoxelBuilder();
    const { x: X, z: Z } = this.center;
    for (let attempt = 0; attempt < 3000 && this.trees.length < 85; attempt++) {
      const x = Math.floor(X + rng.range(-this.radius - 26, this.radius + 26)) + 0.5;
      const z = Math.floor(Z + rng.range(-this.radius - 26, this.radius + 26)) + 0.5;
      if (!this.isInside(x, z, 3)) continue;
      if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < 8) continue; // keep the landing beach clear
      if (Math.abs(x - this.templeSpot.x) < 11 && Math.abs(z - this.templeSpot.z) < 13) continue;
      if (this.clearings.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 3)) continue;
      if (this.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 6.5)) continue;

      // A tall jungle tree: long trunk, flat layered canopy, and vines hanging down.
      const ground = this.field.heightAt(x, z);
      const trunks = lifted(trunkBuilder, ground);
      const leaves = lifted(leafBuilder, ground);
      const h = rng.int(9, 13);
      if (flowers.chance(.4)) {
        const fx = x + flowers.pick([-1, 1]), fz = z + flowers.pick([-1, 1]);
        heliconia(plants, fx, this.field.heightAt(fx, fz), fz, flowers.range(1.3, 2.4), flowers.pick(['#ff385d', '#ff8326', '#d452ff']));
      }
      for (let y = 0; y < h; y++) trunks.add(x, y + 0.5, z, vary('#6b4a2b', rng, 0.05));
      const palette = ['#1f8a3a', '#2a9e45', '#17752f'];
      for (const [dy, r] of [[0, 3.5], [1, 2.6], [2, 1.5]]) {
        for (let dx = -Math.ceil(r); dx <= Math.ceil(r); dx++) {
          for (let dz = -Math.ceil(r); dz <= Math.ceil(r); dz++) {
            if (dx * dx + dz * dz > r * r + rng.range(-1, 1)) continue;
            leaves.add(x + dx, h + dy + 0.5, z + dz, vary(rng.pick(palette), rng, 0.05));
            if (dy === 0 && dx * dx + dz * dz > (r - 1) ** 2 && rng.chance(0.18)) {
              const len = rng.int(2, 5);
              for (let v = 1; v <= len; v++) leaves.box(x + dx, h - v + 0.5, z + dz, 0.25, 1, 0.25, '#2e7d32'); // vine
              if (flowers.chance(.3)) {
                const y = ground + h - len;
                plants.box(x + dx, y + .1, z + dz, .62, .46, .62, '#e53983');
                plants.add(x + dx, y - .18, z + dz, '#ffb349', .36);
                plants.add(x + dx, y - .4, z + dz, '#ffe482', .18);
              }
            }
          }
        }
      }
      const tree = { x, z, radius: 0.8, sound: 'wood' };
      this.trees.push(tree);
      game.colliders.push(tree);
      game.gathering?.addNode({ kind: 'wood', x, z, radius: 0.8 });
    }
    this.object3d.add(trunkBuilder.build({ merge: true, chunk: 48, material: barkMaterial }), leafBuilder.build({ merge: true, chunk: 48, material: leafMaterial }));
  }

  spawnMonsters(game) {
    const rng = createRng(SEED + 112);
    const spots = [];
    const pick = (minFromBeach) => {
      for (let i = 0; i < 300; i++) {
        const x = this.center.x + rng.range(-this.radius - 26, this.radius + 26);
        const z = this.center.z + rng.range(-this.radius - 26, this.radius + 26);
        if (!this.isInside(x, z, 2)) continue;
        if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < minFromBeach) continue;
        if (Math.abs(x - this.templeSpot.x) < 9 && Math.abs(z - this.templeSpot.z) < 11) continue;
        if (this.trees.some((t) => Math.hypot(t.x - x, t.z - z) < 2)) continue;
        if (this.clearings.some((c) => Math.hypot(c.x - x, c.z - z) < c.r + 4)) continue;
        if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 7)) continue;
        const spot = { x, z };
        spots.push(spot);
        return spot;
      }
      return null;
    };
    // The jungle is big: lots of monsters, spread out (how many of each: `count` in src/data/monsters.json).
    for (const [Kind, id, from] of [[FlyTrap, 'flyTrap', 14], [Snake, 'snake', 16], [Gorilla, 'gorilla', 22], [Frog, 'frog', 14], [Panther, 'panther', 24]]) {
      const count = monsterStats(id).count;
      for (let i = 0; i < count; i++) {
        const s = pick(from);
        if (s) addWild(game, () => new Kind(s));
      }
    }
  }
}
