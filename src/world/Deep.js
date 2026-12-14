import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { stoneTexture, leafTexture, texturedVoxelMaterial, sandMaterial, plankMaterial } from '../core/textures.js';
import { createRng, createNoise2D } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { Chest } from '../entities/Chest.js';
import { SandCrab, Anglerfish } from '../entities/DeepMonsters.js';
import { addWild } from '../entities/Monster.js';
import { SEED, PLACES, SEA } from '../config.js';
import { monsterStats } from '../data/db.js';

const SAND = ['#8f8a6c', '#86836a', '#97916f'];
const DARK_SAND = ['#6f7466', '#767a68'];
const ROCK = ['#3e4b52', '#46555b', '#37444b', '#4d5a5c'];
const MOSS = ['#2f6b5a', '#3a7a5f', '#2a5f55'];
const KELP = ['#4f7a32', '#5f8a36', '#46702f', '#6b8a3a'];
const GLOW = ['#ff6bd5', '#7af0ff', '#b98cff', '#ffd23f', '#7dffb0'];
const WOOD = ['#8a6545', '#7d5b3d', '#967050', '#735438']; // (lighter than it looks: it's dark down here)
// The cliff is many layers thick. Clear a sight line through all of them, even at full zoom.
const rockMaterial = texturedVoxelMaterial(stoneTexture, { fadeNearCamera: true });
const kelpMaterial = texturedVoxelMaterial(leafTexture, { fadeNearCamera: true }); // kelp gets out of the camera's way
const glowMaterial = new THREE.MeshBasicMaterial(); // coral tips, anemones and mushroom caps glow in the dark
const RANGE = 2.8; // how close to stand to the bubble lift

/**
 * The Deep: the bottom of a sea trench, where a Tulane treasure ship sank long ago (the merchant's
 * last quest, see DeepQuest). Built far away from everything, like Keegan's cellar, and you get
 * here by diving where the bubbles rise out at sea (DiveSpot). Dark sand, rock cliffs all round,
 * kelp forests, glowing coral, rising bubbles and beams of light from far above. Sand crabs and
 * anglerfish live here, and Clawdia the giant crab guards the wreck. The bubble lift where you
 * arrive takes you back up. Underwater.js gives it its deep-sea look.
 * Exposes `arrive`, `liftSpot`, `saveSpot`, `wreckSpot`, `crabSpot`, `starSpot`; `travel(game)`.
 */
export class DeepWorld extends Entity {
  constructor({ x, z, radius } = PLACES.deep) {
    super();
    this.center = { x, z };
    this.radius = radius;
    this.noise = createNoise2D(SEED + 151);
    this.rng = createRng(SEED + 151);
    // You arrive at the south end (-z) and look north, toward the wreck.
    const south = this.edgeRadius(0, -1) - 16; // well away from the cliffs, so the camera isn't in them
    this.arrive = { x, z: z - south, facing: 0 };
    this.liftSpot = { x: x + 3, z: z - south - 1.5 };
    this.saveSpot = { x: x - 4, z: z - south + 1 };
    this.wreckSpot = { x: x + 2, z: z + 30 };
    this.crabSpot = { x: x + 1, z: z + 20 }; // Clawdia sleeps in front of the wreck
    this.starSpot = { x: x + 1, z: z + 23 }; // where the Star of Tulane turns up
    this.chestSpot = { x: x - 30, z: z + 4 };
    this.questPosition = new THREE.Vector3(this.liftSpot.x, 0, this.liftSpot.z); // (the lift, for the quest arrow)
    this.bubbleTimer = 0;
  }

  edgeRadius(dx, dz) {
    const a = Math.atan2(dz, dx);
    return this.radius + (this.noise(Math.cos(a) * 1.7 + 60, Math.sin(a) * 1.7 + 60) - 0.5) * 12;
  }

  isInside(x, z, margin = 0) {
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    return Math.hypot(dx, dz) < this.edgeRadius(dx, dz) - 2 - margin;
  }

  heightAt() {
    return null;
  }

  /** Somewhere in the Deep (or in its rock walls)? Used for the deep-sea look and area names. */
  contains(x, z) {
    return Math.hypot(x - this.center.x, z - this.center.z) < this.radius + 30;
  }

  onAdd(game) {
    game.lands.push(this);
    game.deep = this;
    this.blocked = [this.arrive, this.liftSpot, this.saveSpot, this.crabSpot, this.starSpot, this.chestSpot].map((s) => ({ ...s, r: 5 }));
    this.blocked.push({ ...this.wreckSpot, r: 11 }, { ...this.crabSpot, r: 9 });
    this.terrain = [];
    this.blockers = new THREE.Group();
    this.object3d.add(this.blockers);
    game.cameraBlockers.push(this.blockers);
    this.buildGround();
    this.buildWalls();
    this.buildWreck(game);
    this.buildPlants(game);
    this.buildFish();
    this.buildLight();
    this.buildBubbles();
    game.add(new Chest(this.chestSpot, { coins: 60, facing: Math.PI / 2 }));
    this.spawnMonsters(game);
  }

  addTerrain(group, parent = this.object3d) {
    this.terrain.push(...group.children);
    parent.add(group);
  }

  /** Is this spot kept clear (paths, the wreck, where you arrive)? */
  isBlocked(x, z, extra = 0) {
    return this.blocked.some((b) => Math.hypot(x - b.x, z - b.z) < b.r + extra);
  }

  /** Dive down from the bubbles out at sea. */
  travel(game) {
    game.player.boat = null;
    game.teleport(this.arrive.x, this.arrive.z, { facing: this.arrive.facing });
    game.sound?.play('splash');
    game.questLog?.toast('Down, down, down... into the Deep!', { icon: '🫧' });
  }

  /** The bubble lift: back up to the surface where you dived. */
  swimUp(game) {
    const { x, z } = PLACES.deepDive;
    game.teleport(x + 3, z, { y: SEA.level - SEA.swimDepth, facing: Math.PI, swimming: true });
    game.sound?.play('splash');
    game.questLog?.toast('Up, up, up... back to the surface!', { icon: '🫧' });
  }

  buildGround() {
    const { rng } = this;
    const sand = new VoxelBuilder();
    const { x: X, z: Z } = this.center;
    const reach = this.radius + 12;
    for (let ix = Math.floor(X - reach); ix < X + reach; ix++) {
      for (let iz = Math.floor(Z - reach); iz < Z + reach; iz++) {
        const x = ix + 0.5;
        const z = iz + 0.5;
        const dx = x - X;
        const dz = z - Z;
        if (Math.hypot(dx, dz) > this.edgeRadius(dx, dz) + 4) continue;
        // Patches of darker sand, and ripples.
        const n = this.noise(ix * 0.08, iz * 0.08);
        const ripple = Math.sin((x + z) * 0.9 + n * 6) > 0.85;
        const color = n < 0.38 ? rng.pick(DARK_SAND) : ripple ? '#a39c78' : rng.pick(SAND);
        sand.add(x, -0.5, z, vary(color, rng, 0.04));
      }
    }
    this.addTerrain(sand.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: sandMaterial }));
  }

  /** Rock cliffs all round, getting taller outward, with moss and coral on the ledges. */
  buildWalls() {
    const { rng } = this;
    const rock = new VoxelBuilder();
    const glow = new VoxelBuilder();
    const { x: X, z: Z } = this.center;
    const reach = this.radius + 16;
    for (let ix = Math.floor(X - reach); ix < X + reach; ix++) {
      for (let iz = Math.floor(Z - reach); iz < Z + reach; iz++) {
        const x = ix + 0.5;
        const z = iz + 0.5;
        const dx = x - X;
        const dz = z - Z;
        const d = Math.hypot(dx, dz);
        const edge = this.edgeRadius(dx, dz);
        if (d < edge - 1.5 || d > edge + 9) continue;
        const n = this.noise(ix * 0.15 + 9, iz * 0.15 + 9);
        const h = Math.max(1, Math.round(1 + (d - edge + 1.5) * 1.7 + n * 5));
        rock.box(x, h / 2, z, 1, h, 1, vary(rng.pick(ROCK), rng, 0.05));
        if (rng.chance(0.22)) rock.add(x, h + 0.25, z, vary(rng.pick(MOSS), rng, 0.06), 0.5);
        else if (d < edge + 3 && rng.chance(0.05)) glow.box(x, h + 0.3, z, 0.4, 0.6, 0.4, rng.pick(GLOW));
      }
    }
    this.addTerrain(rock.build({ merge: true, chunk: 48, cullBottom: true, castShadow: false, material: rockMaterial }), this.blockers);
    this.object3d.add(glow.build({ merge: true, castShadow: false, receiveShadow: false, material: glowMaterial }));
  }

  /** The sunken Tulane ship: its hull lies tilted in the sand, mast snapped, a torn royal sail. */
  buildWreck(game) {
    const { rng } = this;
    const hull = new VoxelBuilder();
    const cloth = new VoxelBuilder();
    const windows = new VoxelBuilder();
    const LEN = 9;
    for (let ix = -LEN; ix <= LEN; ix++) {
      const u = ix / (LEN + 0.5);
      const half = Math.max(0.8, 3.1 * Math.sqrt(1 - Math.max(0, u) ** 2 * 0.95) * (u < -0.85 ? 0.85 : 1)); // pointed bow at +x
      const broken = ix >= 2 && ix <= 4; // a big hole in the side
      for (let y = 0; y < 4; y++) {
        const w = half - (y === 0 ? 1 : 0);
        for (const side of [-1, 1]) {
          if (broken && side === 1 && y > 0) continue;
          if (rng.chance(0.08) && y > 0) continue; // missing planks
          hull.box(ix, y + 0.5, side * w, 1, 1, 0.5, vary(rng.pick(WOOD), rng, 0.05));
        }
        if (y === 0) hull.box(ix, 0.3, 0, 1, 0.5, w * 2, vary(rng.pick(WOOD), rng, 0.05)); // the bottom
      }
      // Brass portholes. A few still glow blue from the coral growing inside.
      if (ix % 2 === 0 && ix < LEN - 1) {
        hull.box(ix, 2.55, -half - 0.13, 1.12, 1.12, 0.6, '#dfaa4d');
        hull.box(ix, 2.55, -half - 0.44, 0.86, 0.86, 0.1, '#382643');
        if (ix !== -4 && ix !== 2) windows.box(ix, 2.55, -half - 0.51, 0.64, 0.64, 0.06, '#65e1e8');
      }
      if (ix < -LEN + 3) hull.box(ix, 4.2, 0, 1, 0.4, half * 2, vary(rng.pick(WOOD), rng, 0.05)); // the stern deck
      else if (!broken && rng.chance(0.6)) hull.box(ix, 3.3, rng.range(-1, 1), 1, 0.25, rng.range(1.5, half * 1.6), vary(rng.pick(WOOD), rng, 0.05)); // what's left of the deck
    }
    for (const side of [-1, 1]) hull.box(0, 3.8, side * 2.9, LEN * 2, 0.3, 0.3, '#e0b84a'); // gold trim along the rails
    hull.box(-LEN, 2.6, 0, 0.5, 3.5, 5.6, '#4c3b2b'); // the stern
    hull.box(-LEN - 0.3, 3.2, 0, 0.2, 1.2, 1.2, '#c9a13a'); // a gold crest
    hull.box(-LEN - 0.4, 3.2, 0, 0.2, 0.6, 0.6, '#2f4fa8');
    // The mast, snapped halfway, with a yard and a torn blue-and-gold sail.
    hull.box(0.5, 5, 0, 0.6, 7, 0.6, '#5e4632');
    hull.box(0.5, 7.8, 0, 5, 0.3, 0.3, '#5e4632');
    for (let i = 0; i < 9; i++) {
      const x = -1.7 + i * 0.55;
      const len = 1.5 + rng.range(0, 2.4);
      cloth.box(x, 7.6 - len / 2, 0.35, 0.55, len, 0.1, i % 3 === 1 ? '#ffc93c' : vary('#3a62c9', rng, 0.06));
    }
    const ship = new THREE.Group();
    ship.add(windows.build({ castShadow: false, receiveShadow: false, material: glowMaterial }));
    ship.add(hull.build({ castShadow: true, material: plankMaterial }), cloth.build({ castShadow: false }));
    const W = this.wreckSpot;
    ship.position.set(W.x, -0.6, W.z);
    ship.rotation.set(0, 0.35, 0.2); // turned, and leaning over on its side
    this.blockers.add(ship);
    // The top half of the mast, lying in the sand.
    const mast = new VoxelBuilder();
    mast.box(W.x - 7, 0.3, W.z - 6, 6, 0.6, 0.6, '#4c3b2b', new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.6, 0)));
    for (let i = 0; i < 6; i++) mast.box(W.x + rng.range(-9, 9), 0.2, W.z + rng.range(-9, -5), rng.range(0.5, 1.5), 0.3, 0.4, rng.pick(WOOD)); // planks
    mast.box(W.x + 6, 0.35, W.z - 8, 0.9, 0.7, 0.9, '#6a4f38'); // a barrel
    mast.box(W.x + 6, 0.35, W.z - 8, 0.95, 0.12, 0.95, '#3a3a3a');
    this.object3d.add(mast.build({ castShadow: true }));
    // Colliders along the hull.
    const a = ship.rotation.y;
    for (let t = -LEN + 1; t <= LEN - 1; t += 2.4) {
      game.colliders.push({ x: W.x + Math.cos(a) * t, z: W.z - Math.sin(a) * t, radius: 3, sound: 'wood' });
    }
  }

  /** Kelp forests, glowing coral, anemones, glowing mushrooms and boulders. */
  buildPlants(game) {
    const { rng } = this;
    const { x: X, z: Z } = this.center;
    const plants = new VoxelBuilder();
    const kelp = new VoxelBuilder();
    const glow = new VoxelBuilder();
    const rocks = new VoxelBuilder();
    // Sea fans frame the lift, then grow out of the rocks on the way to the ship.
    seaFan(plants, glow, this.arrive.x + 7, this.arrive.z + 3, 0, 1.15, 0);
    seaFan(plants, glow, this.arrive.x - 7, this.arrive.z + 4, 0, 0.94, 1);
    const spot = (margin) => {
      for (let i = 0; i < 40; i++) {
        const x = X + rng.range(-this.radius, this.radius);
        const z = Z + rng.range(-this.radius, this.radius);
        if (this.isInside(x, z, margin) && !this.isBlocked(x, z)) return { x, z };
      }
      return null;
    };
    // Kelp forests: clumps of tall, wavy kelp.
    for (let f = 0; f < 9; f++) {
      const c = spot(4);
      if (!c) continue;
      for (let k = 0; k < 9; k++) {
        const x = c.x + rng.range(-4, 4);
        const z = c.z + rng.range(-4, 4);
        if (!this.isInside(x, z, 1) || this.isBlocked(x, z)) continue;
        const h = rng.int(5, 11);
        const color = rng.pick(KELP);
        for (let y = 0; y < h; y++) {
          const sway = Math.sin(y * 0.7 + x) * 0.25;
          kelp.box(x + sway, y + 0.5, z, 0.3, 1, 0.3, vary(color, rng, 0.05));
          if (y % 2 === 1) kelp.box(x + sway + (y % 4 === 1 ? 0.35 : -0.35), y + 0.6, z, 0.45, 0.2, 0.25, vary(color, rng, 0.08)); // leaves
        }
        kelp.box(x + Math.sin(h * 0.7 + x) * 0.25, h + 0.2, z, 0.25, 0.4, 0.25, '#ffd23f'); // a float bulb
      }
    }
    // Coral: branchy, with glowing tips.
    for (let i = 0; i < 70; i++) {
      const s = spot(2);
      if (!s) continue;
      const color = rng.pick(GLOW);
      const base = vary(rng.pick(['#c9506b', '#7a5fb8', '#c98a3a', '#3f9a8a']), rng, 0.06);
      const h = rng.range(0.8, 2);
      plants.box(s.x, h / 2, s.z, 0.35, h, 0.35, base);
      plants.box(s.x + 0.35, h * 0.7, s.z, 0.25, h * 0.6, 0.25, base);
      plants.box(s.x - 0.3, h * 0.6, s.z + 0.2, 0.25, h * 0.5, 0.25, base);
      glow.box(s.x, h + 0.12, s.z, 0.3, 0.25, 0.3, color);
      glow.box(s.x + 0.35, h + 0.05, s.z, 0.22, 0.2, 0.22, color);
    }
    // Sea anemones: a ring of glowing tentacles.
    for (let i = 0; i < 40; i++) {
      const s = spot(2);
      if (!s) continue;
      const color = rng.pick(GLOW);
      plants.box(s.x, 0.2, s.z, 0.6, 0.4, 0.6, vary('#5a3f6b', rng, 0.08));
      for (let t = 0; t < 6; t++) {
        const a = (t / 6) * Math.PI * 2;
        glow.box(s.x + Math.cos(a) * 0.25, 0.6, s.z + Math.sin(a) * 0.25, 0.1, 0.5, 0.1, color);
      }
    }
    // Glowing mushrooms in little rings.
    for (let i = 0; i < 14; i++) {
      const c = spot(3);
      if (!c) continue;
      const color = rng.pick(['#7af0ff', '#7dffb0', '#b98cff']);
      for (let m = 0; m < 5; m++) {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(0.5, 1.8);
        const h = rng.range(0.4, 1.2);
        plants.box(c.x + Math.cos(a) * r, h / 2, c.z + Math.sin(a) * r, 0.18, h, 0.18, '#d9d2bf');
        glow.box(c.x + Math.cos(a) * r, h + 0.1, c.z + Math.sin(a) * r, 0.6, 0.22, 0.6, color);
      }
    }
    // Boulders (solid), some with moss and shells.
    for (let i = 0; i < 18; i++) {
      const s = spot(3);
      if (!s) continue;
      const w = rng.range(1.5, 3.2);
      const h = rng.range(1, 2.6);
      rocks.box(s.x, h / 2, s.z, w, h, w * rng.range(0.7, 1.2), vary(rng.pick(ROCK), rng, 0.05));
      rocks.box(s.x + 0.2, h + 0.15, s.z, w * 0.6, 0.3, w * 0.5, vary(rng.pick(MOSS), rng, 0.06));
      if (i % 3 !== 0) seaFan(plants, glow, s.x, s.z, h + 0.3, w * 0.33, i % 3);
      game.colliders.push({ x: s.x, z: s.z, radius: w * 0.6, sound: 'stone' });
    }
    // Shells and starfish scattered on the sand.
    for (let i = 0; i < 80; i++) {
      const s = spot(1);
      if (!s) continue;
      const c = rng.pick(['#ffb3c7', '#ffd6a5', '#ff7a3d', '#fff1d6']);
      plants.box(s.x, 0.05, s.z, 0.35, 0.1, 0.35, c);
      if (rng.chance(0.4)) {
        plants.box(s.x, 0.05, s.z, 0.7, 0.08, 0.15, c);
        plants.box(s.x, 0.05, s.z, 0.15, 0.08, 0.7, c);
      }
    }
    this.addTerrain(kelp.build({ merge: true, chunk: 48, castShadow: false, material: kelpMaterial }));
    this.object3d.add(
      plants.build({ merge: true, castShadow: false }),
      glow.build({ merge: true, castShadow: false, receiveShadow: false, material: glowMaterial }),
      rocks.build({ merge: true, castShadow: true, material: rockMaterial }),
    );
  }

  /** All four schools share one model and one draw. Its nose points along +x. */
  buildFish() {
    const fish = new VoxelBuilder();
    fish.box(0, 0, 0, 0.78, 0.4, 0.28, '#f7ffff');
    fish.box(-0.06, 0.23, 0, 0.33, 0.11, 0.09, '#598de6');
    fish.box(-0.18, 0, 0, 0.13, 0.41, 0.29, '#546bb9');
    fish.box(0.23, 0.05, 0, 0.1, 0.11, 0.31, '#132543');
    fish.box(-0.51, 0, 0, 0.25, 0.16, 0.09, '#74deff');
    fish.box(-0.67, 0, 0, 0.16, 0.39, 0.09, '#bcffff');
    const model = fish.build({ merge: true, register: false, material: glowMaterial });
    const schools = [
      [this.arrive.x, this.arrive.z + 3, '#7effff'],
      [this.center.x - 5, this.center.z - 11, '#ffbd55'],
      [this.chestSpot.x, this.chestSpot.z, '#ffa2bf'],
      [this.crabSpot.x + 5, this.crabSpot.z - 8, '#7effc1'],
    ];
    const rng = createRng(SEED + 194);
    this.shoal = [];
    this.fish = new THREE.InstancedMesh(model.geometry, model.material, schools.length * 9);
    this.fish.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (const [x, z, color] of schools) {
      const phase = this.shoal.length * 0.31;
      for (let i = 0; i < 9; i++) {
        this.fish.setColorAt(this.shoal.length, new THREE.Color(i === 0 ? '#fff0ae' : color));
        this.shoal.push({
          x, z, phase: phase + 0.6 - i * 0.21, height: rng.range(1.6, 3.3),
          radius: rng.range(2, 4), size: rng.range(0.68, 1.08), lift: 0,
        });
      }
    }
    this.fish.frustumCulled = false; // moving throughout the trench, already culled with it
    this.fishTime = 0;
    this.object3d.add(this.fish);
  }

  swimFish(dt, p, camera, reduced) {
    this.fishTime += dt * (reduced ? 0.08 : 0.36);
    for (let i = 0; i < this.shoal.length; i++) {
      const f = this.shoal[i];
      const a = this.fishTime + f.phase;
      const sin = Math.sin(a), cos = Math.cos(a);
      const x = f.x + 6.5 * sin, z = f.z + f.radius * cos;
      // Split to either side and arc up over Bobert, falling back into formation behind him.
      const near = Math.max(0, 1 - ((p.x - x) ** 2 + (p.z - z) ** 2) / 12);
      f.lift += (near - f.lift) * Math.min(1, dt * (near > f.lift ? 9 : 2));
      const y = f.height + f.lift * 2.1 + 0.2 * Math.sin(a * 5);
      const yaw = Math.atan2(f.radius * sin, 6.5 * cos) + 0.12 * Math.sin(a * 19);
      const side = z + (i % 2 ? -1 : 1) * f.lift;
      const d2 = (x - camera.x) ** 2 + (y - camera.y) ** 2 + (side - camera.z) ** 2;
      const size = f.size * THREE.MathUtils.smoothstep(d2, 1, 12);
      _matrix.makeRotationY(yaw).scale(_scale.setScalar(size)).setPosition(x, y, side);
      this.fish.setMatrixAt(i, _matrix);
    }
    this.fish.instanceMatrix.needsUpdate = true;
  }

  /** Beams of sunlight from far, far above. */
  buildLight() {
    const { rng } = this;
    const { x: X, z: Z } = this.center;
    const material = new THREE.MeshBasicMaterial({ color: '#bff6ff', transparent: true, opacity: 0.05, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
    this.beams = new THREE.InstancedMesh(new THREE.BoxGeometry(), material, 9);
    this.beamPhases = [];
    const beam = new THREE.Object3D();
    for (let i = 0; i < this.beams.count; i++) {
      const w = rng.range(2.5, 5);
      beam.scale.set(w, 40, w * 0.6);
      beam.position.set(X + rng.range(-this.radius * 0.7, this.radius * 0.7), 18, Z + rng.range(-this.radius * 0.7, this.radius * 0.7));
      beam.rotation.set(0.25, rng.range(0, Math.PI), 0.15);
      this.beamPhases.push(rng.range(0, 10));
      beam.updateMatrix();
      this.beams.setMatrixAt(i, beam.matrix);
      this.beams.setColorAt(i, _light);
    }
    this.object3d.add(this.beams);
  }

  /** Bubbles rising from vents in the sand, and a big column of them at the lift. */
  buildBubbles() {
    const { rng } = this;
    const { x: X, z: Z } = this.center;
    const COUNT = 140;
    this.bubbles = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.16, 0.16, 0.16),
      new THREE.MeshBasicMaterial({ color: '#d6f7ff', transparent: true, opacity: 0.55, depthWrite: false }),
      COUNT,
    );
    this.bubbles.frustumCulled = false;
    this.bubbleData = [];
    const vents = [];
    for (let i = 0; i < 10; i++) {
      for (let tries = 0; tries < 30; tries++) {
        const x = X + rng.range(-this.radius, this.radius);
        const z = Z + rng.range(-this.radius, this.radius);
        if (this.isInside(x, z, 3)) {
          vents.push({ x, z, spread: 0.3 });
          break;
        }
      }
    }
    const lift = { ...this.liftSpot, spread: 0.9 };
    for (let i = 0; i < COUNT; i++) {
      const from = i < 50 ? lift : rng.pick(vents);
      this.bubbleData.push({ from, x: from.x, z: from.z, y: rng.range(0, 14), speed: rng.range(1.2, 2.6), phase: rng.range(0, 10), size: rng.range(0.6, 1.6) });
    }
    this.object3d.add(this.bubbles);
    // A glowing ring on the sand where the lift is.
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(1.1, 1.5, 28),
      new THREE.MeshBasicMaterial({ color: '#9af5ff', transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(this.liftSpot.x, 0.05, this.liftSpot.z);
    this.liftRing = ring;
    this.object3d.add(ring);
  }

  spawnMonsters(game) {
    const rng = createRng(SEED + 157);
    const { x: X, z: Z } = this.center;
    const taken = [];
    const pick = () => {
      for (let attempt = 0; attempt < 200; attempt++) {
        const x = X + rng.range(-this.radius, this.radius);
        const z = Z + rng.range(-this.radius, this.radius);
        if (!this.isInside(x, z, 4) || this.isBlocked(x, z, 3)) continue;
        if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < 16) continue; // not right where you land
        if (taken.some((s) => Math.hypot(s.x - x, s.z - z) < 6)) continue;
        if (game.colliders.some((c) => c.radius && Math.hypot(c.x - x, c.z - z) < c.radius + 1)) continue;
        const spot = { x, z };
        taken.push(spot);
        return spot;
      }
      return null;
    };
    for (let i = 0; i < monsterStats('sandCrab').count; i++) {
      const s = pick();
      if (s) addWild(game, () => new SandCrab(s));
    }
    for (let i = 0; i < monsterStats('anglerfish').count; i++) {
      const s = pick();
      if (s) addWild(game, () => new Anglerfish(s, this));
    }
  }

  update(dt, game) {
    const player = game.player;
    const p = player.object3d.position;
    const near = Math.hypot(p.x - this.center.x, p.z - this.center.z) < this.radius + 40;
    this.object3d.visible = near || Math.hypot(game.camera.position.x - this.center.x, game.camera.position.z - this.center.z) < this.radius + 60;
    this.blockers.visible = this.object3d.visible; // skip the camera's ray tests outside the Deep
    if (!this.object3d.visible) return;
    // These chunks have world-space vertices. Skip whole walls beyond the haze.
    const range = (game.scene.fog?.far ?? Infinity) + 4;
    for (const mesh of this.terrain) mesh.visible = mesh.geometry.boundingBox.distanceToPoint(game.camera.position) < range;
    this.swimFish(dt, p, game.camera.position, game.effects.reduced);

    // Bubbles rise, wobble, and start again at the bottom.
    const m = _matrix;
    for (let i = 0; i < this.bubbleData.length; i++) {
      const b = this.bubbleData[i];
      b.y += b.speed * dt;
      if (b.y > 16) {
        b.y = 0;
        b.x = b.from.x + (Math.random() - 0.5) * b.from.spread * 2;
        b.z = b.from.z + (Math.random() - 0.5) * b.from.spread * 2;
      }
      const wob = Math.sin(game.elapsed * 3 + b.phase) * 0.15;
      m.makeScale(b.size, b.size, b.size).setPosition(b.x + wob, b.y, b.z + wob * 0.6);
      this.bubbles.setMatrixAt(i, m);
    }
    this.bubbles.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < this.beams.count; i++) {
      this.beams.setColorAt(i, _light.setScalar(1 + 0.5 * Math.sin(game.elapsed * 0.6 + this.beamPhases[i])));
    }
    this.beams.instanceColor.needsUpdate = true;
    this.liftRing.material.opacity = 0.45 + Math.sin(game.elapsed * 3) * 0.15;

    if (player.dead || !this.isInside(p.x, p.z, -4)) return;
    // Bobert breathes out a few bubbles now and then.
    this.bubbleTimer -= dt;
    if (this.bubbleTimer <= 0) {
      this.bubbleTimer = 1.6 + Math.random() * 1.5;
      player.bubbles?.(game);
    }
    // The bubble lift takes you back up.
    const d = Math.hypot(p.x - this.liftSpot.x, p.z - this.liftSpot.z);
    if (d < RANGE) game.dialog.offerInteraction('Press T to swim back up to the surface', d, () => this.swimUp(game));
  }
}

const _matrix = new THREE.Matrix4();
const _scale = new THREE.Vector3();
const _light = new THREE.Color();

/** A fan of antler coral with a second colour at the growing ends. */
function seaFan(reef, glow, x, z, y, scale, palette) {
  const [base, branch, tip] = [
    ['#bb4050', '#f67058', '#ffe485'],
    ['#623bc2', '#cb73fe', '#85ffff'],
    ['#108ba1', '#35d7c9', '#c9ff7e'],
  ][palette];
  const box = (b, u, v, w, h, color) =>
    b.box(x + u * scale, y + v * scale, z + u * 0.25 * scale, w * scale, h * scale, 0.3 * scale, color);
  box(reef, 0, 0.4, 0.56, 0.8, base);
  box(reef, 0, 0.18, 1.25, 0.36, base);
  box(glow, 0, 0.85, 1.38, 0.36, branch);
  for (const side of [-1, 0, 1]) {
    const u = side * 1.12;
    const h = side === 0 ? 2.45 : 1.88 + side * 0.25 * (palette - 1);
    if (side) box(glow, side * 0.88, 1.14, 0.7, 0.32, branch);
    box(glow, u, (0.98 + h) / 2, 0.29, h - 0.98, branch);
    box(glow, u + side * 0.15, h, 1.05, 0.24, branch);
    for (const j of [-1, 0, 1]) {
      const off = u + side * 0.15 + j * 0.43;
      const length = 0.72 + Math.cos(j * 2 + side + palette) * 0.34;
      box(glow, off, h + length / 2, 0.18, length, branch);
      box(glow, off, h + length + 0.11, 0.21, 0.22, tip);
    }
  }
}

/**
 * Where you dive down to the Deep: out at sea, a dark swirl on the seabed with a column of
 * bubbles rising from it, and a ring of foam on the surface. Once the merchant has told you about
 * the Deep, swim over it and press T to dive.
 */
export class DiveSpot extends Entity {
  constructor({ x, z } = PLACES.deepDive) {
    super();
    this.object3d.position.set(x, 0, z);
    this.questPosition = this.object3d.position;
    const swirl = new THREE.Mesh(new THREE.CircleGeometry(6, 32), new THREE.MeshBasicMaterial({ color: '#06202e' }));
    swirl.rotation.x = -Math.PI / 2;
    swirl.position.y = SEA.floor + 0.05;
    this.object3d.add(swirl);
    this.rings = [3, 5].map((r) => {
      const ring = new THREE.Mesh(
        new THREE.RingGeometry(r, r + 0.4, 40),
        new THREE.MeshBasicMaterial({ color: '#7af0ff', transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }),
      );
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = SEA.floor + 0.1;
      this.object3d.add(ring);
      return ring;
    });
    this.foam = new THREE.Mesh(
      new THREE.RingGeometry(2.2, 3.4, 32),
      new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.foam.rotation.x = -Math.PI / 2;
    this.foam.position.y = SEA.level + 0.12;
    this.object3d.add(this.foam);
    const COUNT = 50;
    this.bubbles = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshBasicMaterial({ color: '#e8fbff', transparent: true, opacity: 0.6, depthWrite: false }), COUNT);
    this.bubbles.frustumCulled = false;
    this.bubbleData = Array.from({ length: COUNT }, () => ({ x: (Math.random() - 0.5) * 3, z: (Math.random() - 0.5) * 3, y: SEA.floor + Math.random() * (SEA.level - SEA.floor), speed: 1.5 + Math.random() * 2, phase: Math.random() * 10 }));
    this.object3d.add(this.bubbles);
  }

  onAdd(game) {
    game.diveSpot = this;
  }

  update(dt, game) {
    const player = game.player;
    const p = player.object3d.position;
    const o = this.object3d.position;
    const d = Math.hypot(p.x - o.x, p.z - o.z);
    this.object3d.visible = d < 160;
    if (!this.object3d.visible) return;
    this.bubbleData.forEach((b, i) => {
      b.y += b.speed * dt;
      if (b.y > SEA.level) b.y = SEA.floor;
      const wob = Math.sin(game.elapsed * 3 + b.phase) * 0.2;
      _matrix.makeTranslation(b.x + wob, b.y, b.z);
      this.bubbles.setMatrixAt(i, _matrix);
    });
    this.bubbles.instanceMatrix.needsUpdate = true;
    this.foam.rotation.z += dt * 0.4;
    this.foam.material.opacity = 0.4 + Math.sin(game.elapsed * 2) * 0.15;
    this.rings.forEach((r, i) => (r.material.opacity = 0.35 + Math.sin(game.elapsed * 2 + i * 1.5) * 0.2));

    if (player.dead || d > 4.5 || !player.swimming) return;
    const quest = game.quests?.deep;
    if (quest && quest.stage !== 'offer') game.dialog.offerInteraction('Press T to dive into the Deep', d, () => game.deep.travel(game));
    else game.dialog.offerInteraction('Press T to look down', d, () => game.questLog.toast('Bubbles rise from far, far below... It goes down further than you can see. Is something down there?', { icon: '🫧', seconds: 5 }));
  }
}
