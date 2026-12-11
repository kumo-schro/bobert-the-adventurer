import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { stoneTexture, sandTexture, texturedVoxelMaterial, basaltMaterial } from '../core/textures.js';
import { createRng, createNoise2D } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { LavaMonster } from '../entities/LavaMonster.js';
import { EmberBat, MagmaSlime, ObsidianGolem } from '../entities/FireMonsters.js';
import { addWild } from '../entities/Monster.js';
import { SEED, PLACES, SEA, FIRE } from '../config.js';
import { monsterStats } from '../data/db.js';
import { Heightfield, withLobes, lifted } from './terrain.js';

const BASALT = ['#433c39', '#4a4340', '#403936', '#4f4643'];
const ASH = ['#6e6560', '#7a706a'];
const BLACK_SAND = '#2b2726';
const rockMaterial = texturedVoxelMaterial(stoneTexture);
const groundMaterial = basaltMaterial;
// Black sand: rippled like any sand, but nothing grows on it (a copy of sandTexture, so the foliage doesn't know it).
const blackSandMaterial = texturedVoxelMaterial({ ...sandTexture });
// Lava glows on its own (and pulses a little, see update).
const lavaMaterial = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ff4a12', emissiveIntensity: 0.85 });
const hot = new THREE.MeshBasicMaterial();
const matrix = new THREE.Matrix4();

/** One instanced draw per vent. Droplets fall back into their own pool. The ash
 * above the big crater billows outward and drifts off to one side instead. */
function makeVent({ x, z, r }, y, crater = false) {
  const b = new VoxelBuilder();
  const drops = crater ? 30 : 14;
  const smoke = crater ? 12 : 0;
  const bits = [];
  for (let i = 0; i < drops + smoke; i++) {
    const ash = i >= drops;
    const a = i * 2.4;
    const d = r * (.28 + .4 * (i % 5) / 4);
    const size = ash ? 4 + i % 3 : (crater ? .62 : .17) * (1 + .3 * (i % 4));
    bits.push({ ash, size, dx: d * Math.cos(a), dz: d * Math.sin(a), phase: ash ? (i - drops) / smoke : i / drops });
    const colors = ash ? ['#383145', '#483e54', '#655261'] : ['#ff6236', '#ffb12c', '#fff092'];
    b.add(0, 0, 0, colors[i % 3]);
  }
  const mesh = b.build({ material: hot, castShadow: false, receiveShadow: false });
  mesh.position.set(x, y, z);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.boundingSphere.set(new THREE.Vector3(0, crater ? 10 : 2, 0), crater ? 21 : 6);
  mesh.visible = false;
  return { mesh, bits, crater };
}

function animateVent(vent, time, player) {
  const { mesh, bits, crater } = vent;
  const distanceSq = (player.x - mesh.position.x) ** 2 + (player.z - mesh.position.z) ** 2;
  mesh.visible = crater || distanceSq < 55 * 55;
  if (!mesh.visible) return;
  const pulse = .5 + .5 * Math.sin(time * 2 + mesh.position.z);
  // Lava pools bubble up as you approach.
  const height = crater ? 5 + 6 * pulse : .6 + pulse * (1.8 + 3 * Math.max(0, 1 - distanceSq / (15 * 15)));
  for (let i = 0; i < bits.length; i++) {
    const { ash, size, dx, dz, phase } = bits[i];
    const t = (time / (ash ? 5 : crater ? 2 : 1.3) + phase) % 1;
    const arc = 4 * t * (1 - t);
    const spread = ash ? .26 + t * .5 : .12 + t * .87;
    const h = ash ? t * 24 : arc * height * (.7 + .18 * (i % 4));
    const s = size * (ash ? arc : 1 - .52 * t);
    matrix.makeScale(s, ash ? s * .76 : s * (2 - arc), s);
    matrix.setPosition(dx * spread + (ash ? 10 * t * t : 0), h, dz * spread);
    mesh.setMatrixAt(i, matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/** Sulphur fans grading from amber at the base to lemon-yellow tips. */
function sulphur(b, x, y, z, scale) {
  const layers = [[.22, 1, .51, '#b8491a'], [.64, .92, .38, '#ff991c'], [.92, .54, .18, '#fff26b']];
  for (let i = 0; i < 5; i++) {
    const yaw = z + 2.4 * i;
    const tilt = .1 + .21 * i;
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, -tilt, 'YXZ'));
    const h = scale * (1 - i * .1), w = scale * .22;
    for (const [offset, breadth, length, color] of layers) {
      const d = h * offset;
      const width = w * breadth;
      b.box(x + d * Math.sin(tilt) * Math.cos(yaw), y + d * Math.cos(tilt), z - d * Math.sin(tilt) * Math.sin(yaw),
        width, h * length, width, color, q);
    }
  }
}

/**
 * The fire island: a volcano island far across the sea, open once the Viniac is beaten. Captain
 * Finn (on the jungle beach) takes you here, or you can sail your boat. Rivers of lava run down
 * from the volcano: walking on them burns (Frosty Feet from Pip's Frost Crystal stops that), and
 * now and then a lava monster climbs out of one. Velizar the dragon lives in the lair beside the
 * volcano. Exposes `arrive`, `finnSpot`, `emberSpot`, `lairSpot`; `travel(game)` takes you there.
 */
export class FireIsland extends Entity {
  constructor({ x, z, radius } = PLACES.fireIsland) {
    super();
    this.center = { x, z };
    this.radius = radius;
    this.noise = createNoise2D(SEED + 131);
    this.rng = createRng(SEED + 131);
    // Rocky headlands (none to the north, where you land).
    this.edgeWithLobes = withLobes((dx, dz) => this.baseEdge(dx, dz), [
      { angle: 0.3, width: 0.35, length: 18 },
      { angle: 2.0, width: 0.4, length: 22 },
      { angle: -2.6, width: 0.3, length: 14 },
    ]);
    this.swimFromShore = true; // walk off the beach into the sea (to swim out to your boat)
    // You arrive on the north beach, looking up at the volcano.
    const north = this.edgeRadius(0, -1) - 4;
    this.arrive = { x, z: z - north + 2, facing: 0 };
    this.finnSpot = { x: x - 2.5, z: z - north + 1.5 };
    this.emberSpot = { x: x + 3, z: z - north + 6 };
    this.volcano = { x: x + 6, z: z + 24, r: 13 };
    this.lairSpot = { x: x - 24, z: z + 17 }; // Velizar's lair, beside the volcano
    // Lava rivers (lines from the volcano) and pools. Lava is this wide.
    this.lavaWidth = 2.6;
    this.flows = [
      [[x + 1, z + 13], [x - 6, z + 4], [x - 16, z - 2], [x - 31, z - 7]],
      [[x + 13, z + 14], [x + 18, z + 4], [x + 22, z - 10], [x + 33, z - 19]],
    ];
    this.pools = [
      { x: x - 9, z: z - 21, r: 3 },
      { x: x + 30, z: z + 6, r: 2.5 },
    ];
    this.lavaPoints = []; // spots along the lava where monsters can climb out
    this.monsterTimer = 6;
    this.emberTimer = 0;
    // Basalt hills and ledges. The lava, the volcano, the lair and the landing beach stay flat.
    this.field = new Heightfield({ center: { x, z }, reach: radius + 34, edge: (dx, dz) => this.edgeRadius(dx, dz), seed: SEED + 133, hills: 3, hillScale: 20, cliffs: 3, cliffScale: 26, cliffAmount: 0.35, shore: 6, rise: 9, flatBlend: 6 });
    for (const flow of this.flows) {
      for (let i = 0; i < flow.length - 1; i++) this.field.keepFlatAlong({ x: flow[i][0], z: flow[i][1] }, { x: flow[i + 1][0], z: flow[i + 1][1] }, this.lavaWidth / 2 + 3.5);
    }
    for (const p of this.pools) this.field.keepFlat(p.x, p.z, p.r + 3.5);
    this.field.keepFlat(this.volcano.x, this.volcano.z, this.volcano.r + 4);
    this.field.keepFlat(this.lairSpot.x, this.lairSpot.z, 16);
    this.field.keepFlat(this.arrive.x, this.arrive.z, 10);
    this.field.keepFlat(this.emberSpot.x, this.emberSpot.z, 4);
    this.field.compute();
  }

  edgeRadius(dx, dz) {
    return this.edgeWithLobes(dx, dz);
  }

  baseEdge(dx, dz) {
    const a = Math.atan2(dz, dx);
    return this.radius + (this.noise(Math.cos(a) * 1.6 + 40, Math.sin(a) * 1.6 + 40) - 0.5) * 14;
  }

  isInside(x, z, margin = 0) {
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    return Math.hypot(dx, dz) < this.edgeRadius(dx, dz) - 2 - margin;
  }

  heightAt(x, z) {
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }

  /** Is (x, z) on a lava river or pool? */
  isLava(x, z) {
    const half = this.lavaWidth / 2;
    for (const flow of this.flows) {
      for (let i = 0; i < flow.length - 1; i++) {
        if (distToSegment(x, z, flow[i], flow[i + 1]) < half) return true;
      }
    }
    return this.pools.some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
  }

  /** Somewhere on the island (and not in the volcano)? */
  contains(x, z) {
    return this.isInside(x, z, -6);
  }

  onAdd(game) {
    game.lands.push(this);
    game.fireIsland = this;
    this.buildGround();
    this.buildVolcano(game);
    this.vents = [makeVent(this.volcano, this.craterY, true)];
    for (const pool of this.pools) this.vents.push(makeVent(pool, this.field.heightAt(pool.x, pool.z) - .1));
    for (const vent of this.vents) this.object3d.add(vent.mesh);
    this.buildLair(game);
    this.buildRocks(game);
    this.spawnMonsters(game);
  }

  /** Ember bats, magma slimes and obsidian golems around the island (not on the landing beach). */
  spawnMonsters(game) {
    const rng = createRng(SEED + 137);
    const { x: X, z: Z } = this.center;
    const spots = [];
    const pick = (from) => {
      for (let attempt = 0; attempt < 200; attempt++) {
        const x = X + rng.range(-this.radius - 20, this.radius + 20);
        const z = Z + rng.range(-this.radius - 20, this.radius + 20);
        if (!this.isInside(x, z, 4) || this.isLava(x, z) || this.nearLava(x, z, 2)) continue;
        if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < from) continue;
        if (Math.hypot(x - this.volcano.x, z - this.volcano.z) < this.volcano.r + 3) continue;
        if (Math.hypot(x - this.lairSpot.x, z - this.lairSpot.z) < 14) continue;
        if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 7)) continue;
        const spot = { x, z };
        spots.push(spot);
        return spot;
      }
      return null;
    };
    // (How many of each: `count` in src/data/monsters.json.)
    for (const [Kind, id, from] of [[EmberBat, 'emberBat', 16], [MagmaSlime, 'magmaSlime', 14], [ObsidianGolem, 'obsidianGolem', 24]]) {
      const count = monsterStats(id).count;
      for (let i = 0; i < count; i++) {
        const s = pick(from);
        if (s) addWild(game, () => new Kind(s));
      }
    }
  }

  /** Captain Finn (or your boat) brings you here. */
  travel(game) {
    game.player.boat = null;
    game.teleport(this.arrive.x, this.arrive.z, { facing: this.arrive.facing });
    this.arrived(game);
    game.questLog?.toast('You arrived at the fire island! Careful: lava burns.');
  }

  /** Here for the first time (with Finn, or in your own boat). */
  arrived(game) {
    game.player.visitedFire = true;
    game.questLog?.remove('fireIsland');
  }

  buildGround() {
    const { rng } = this;
    const ground = new VoxelBuilder();
    const sand = new VoxelBuilder();
    const lava = new VoxelBuilder();
    const cliff = new VoxelBuilder();
    const slopes = { top: ground, side: ground, cliff };
    const colors = { top: BASALT, side: ASH, cliff: ['#3a3431', '#332e2b', '#463f3b'] };
    const { x: X, z: Z } = this.center;
    const reach = this.radius + 34;
    for (let ix = Math.floor(X - reach); ix < X + reach; ix++) {
      for (let iz = Math.floor(Z - reach); iz < Z + reach; iz++) {
        const x = ix + 0.5;
        const z = iz + 0.5;
        const dx = x - X;
        const dz = z - Z;
        const d = Math.hypot(dx, dz);
        const edge = this.edgeRadius(dx, dz);
        if (d > edge) continue;
        if (d > edge - 1.5) sand.box(x, (SEA.floor - 1) / 2, z, 1, -1 - SEA.floor, 1, vary(BLACK_SAND, rng));
        else if (d > edge - 3.5) sand.add(x, -0.5, z, vary(BLACK_SAND, rng, 0.08));
        else if (this.isLava(x, z)) {
          lava.box(x, -0.15, z, 1, 0.2, 1, rng.pick(['#ff5a1f', '#ff7a1f', '#ff3b12', '#ffb02e']));
          ground.add(x, -0.75, z, '#2a2422'); // the lava's bed
          this.lavaPoints.push({ x, z });
        } else {
          ground.add(x, -0.5, z, vary(this.noise(x * 0.07 + 40, z * 0.07 + 40) > 0.68 ? rng.pick(ASH) : rng.pick(BASALT), rng, 0.03)); // patches of ash, not a checkerboard
          this.field.build(x, z, slopes, colors, rng);
        }
      }
    }
    // Keep only a few of the lava spots for monsters to climb out of.
    this.lavaPoints = this.lavaPoints.filter((_, i) => i % 9 === 0);
    this.lava = lava.build({ merge: true, cullBottom: true, castShadow: false, receiveShadow: false, material: lavaMaterial });
    this.object3d.add(
      ground.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: groundMaterial }),
      cliff.build({ merge: true, cullBottom: true, chunk: 48, material: rockMaterial }),
      sand.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: blackSandMaterial }), // black sand
      this.lava,
    );
  }

  /** The volcano: a stack of dark rock rings with a glowing crater, and lava down its side. */
  buildVolcano(game) {
    const { rng } = this;
    const rock = new VoxelBuilder();
    const glow = new VoxelBuilder();
    const { x: VX, z: VZ, r: R } = this.volcano;
    const height = 14;
    this.craterY = height - 1.1;
    for (let y = 0; y < height; y++) {
      const r = R * (1 - (y / height) * 0.65);
      const crater = y >= height - 2 ? r - 3 : 0;
      for (let ix = Math.floor(VX - r); ix <= VX + r; ix++) {
        for (let iz = Math.floor(VZ - r); iz <= VZ + r; iz++) {
          const d = Math.hypot(ix + 0.5 - VX, iz + 0.5 - VZ);
          if (d > r || d < r - 2.5 || d < crater) continue; // a hollow shell, open at the top
          rock.add(ix + 0.5, y + 0.5, iz + 0.5, vary(rng.pick(BASALT), rng, 0.06));
        }
      }
    }
    // Lava filling the crater, and streaks running down the front toward the rivers
    const top = R * 0.35;
    for (let ix = Math.floor(VX - top); ix <= VX + top; ix++) {
      for (let iz = Math.floor(VZ - top); iz <= VZ + top; iz++) {
        if (Math.hypot(ix + 0.5 - VX, iz + 0.5 - VZ) < top - 0.5) glow.add(ix + 0.5, height - 1.6, iz + 0.5, rng.pick(['#ff5a1f', '#ffb02e', '#ff3b12']));
      }
    }
    for (const [dx, dz] of [[-0.45, -0.9], [0.5, -0.85]]) {
      for (let y = 0; y < height; y++) {
        const r = R * (1 - (y / height) * 0.65);
        glow.box(VX + dx * r, y + 0.5, VZ + dz * r, 1.6, 1.02, 1.6, rng.pick(['#ff5a1f', '#ff7a1f']));
      }
    }
    this.object3d.add(rock.build({ merge: true, material: rockMaterial }), glow.build({ merge: true, castShadow: false, material: lavaMaterial }));
    game.colliders.push({ x: VX, z: VZ, radius: R - 0.5 });
    const light = new THREE.PointLight('#ff6a2a', 30, 40, 1.6);
    light.position.set(VX, height + 2, VZ);
    this.object3d.add(light);
  }

  /** Velizar's lair: a ring of tall obsidian spikes around a flat, scorched floor. */
  buildLair(game) {
    const { rng } = this;
    const b = new VoxelBuilder();
    const bands = new VoxelBuilder();
    const { x: LX, z: LZ } = this.lairSpot;
    const r = 12;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      if (Math.abs(Math.sin(a + 0.8)) > 0.97) continue; // a gap to walk in through
      const x = LX + Math.cos(a) * r;
      const z = LZ + Math.sin(a) * r;
      const h = rng.range(2.5, 5);
      b.box(x, h / 2, z, 1.1, h, 1.1, vary('#1d1a24', rng, 0.08));
      // Swept horns bend inwards, with a glowing ember trapped between dark layers.
      for (let j = 0; j < 3; j++) {
        const d = j * j * .12, w = .91 - .24 * j;
        b.box(x - d * Math.cos(a), h + .3 + .6 * j, z - d * Math.sin(a), w, .6, w, '#322744');
      }
      bands.box(x, h - .28, z, 1.16, .19, 1.16, '#ff7730');
      bands.box(x, h - .64, z, 1.13, .08, 1.13, '#ffcf53');
      game.colliders.push({ x, z, radius: 0.7 });
    }
    // Scorch marks and old bones on the floor
    for (let i = 0; i < 26; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(0, r - 2);
      b.box(LX + Math.cos(a) * d, 0.02, LZ + Math.sin(a) * d, rng.range(0.8, 2), 0.04, rng.range(0.8, 2), '#1f1b1a');
    }
    for (let i = 0; i < 5; i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(4, r - 2);
      b.box(LX + Math.cos(a) * d, 0.1, LZ + Math.sin(a) * d, 1.2, 0.18, 0.18, '#e8dcc8');
    }
    this.object3d.add(b.build({ material: basaltMaterial }), bands.build({ material: hot, castShadow: false, receiveShadow: false }));
    game.reservedAreas.push({ ...this.lairSpot, radius: r });
  }

  /** Big basalt boulders and glowing cracks around the island. */
  buildRocks(game) {
    const { rng } = this;
    const rocks = new VoxelBuilder();
    const crystals = new VoxelBuilder();
    for (const [dx, dz, h] of [[-7.8, 5.4, 1.7], [-7, 4.8, .86], [6.3, 6.8, 1.3], [5.6, 7.1, .77], [2, 11, .83]]) {
      const x = this.arrive.x + dx, z = this.arrive.z + dz;
      sulphur(crystals, x, this.field.heightAt(x, z), z, h);
    }
    const { x: X, z: Z } = this.center;
    let placed = 0;
    for (let attempt = 0; attempt < 300 && placed < 22; attempt++) {
      const x = X + rng.range(-this.radius - 20, this.radius + 20);
      const z = Z + rng.range(-this.radius - 20, this.radius + 20);
      if (!this.isInside(x, z, 5) || this.isLava(x, z) || this.nearLava(x, z, 3)) continue;
      if (Math.hypot(x - this.volcano.x, z - this.volcano.z) < this.volcano.r + 3) continue;
      if (Math.hypot(x - this.lairSpot.x, z - this.lairSpot.z) < 14) continue;
      if (Math.hypot(x - this.arrive.x, z - this.arrive.z) < 8) continue;
      const s = rng.range(0.9, 1.8);
      const ground = this.field.heightAt(x, z);
      const b = lifted(rocks, ground);
      b.box(x, s * 0.5, z, s * 1.4, s, s * 1.2, vary(rng.pick(BASALT), rng, 0.06));
      b.box(x + s * 0.2, s * 1.15, z - 0.1, s * 0.8, s * 0.5, s * 0.7, vary(rng.pick(BASALT), rng, 0.06));
      if (placed % 3) sulphur(crystals, x + .2 * s, ground + 1.4 * s, z - .1, s * .89);
      game.colliders.push({ x, z, radius: s * 0.75 });
      placed++;
    }
    this.object3d.add(rocks.build({ material: basaltMaterial }), crystals.build({ castShadow: false }));
  }

  nearLava(x, z, distance) {
    for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
      if (this.isLava(x + Math.cos(a) * distance, z + Math.sin(a) * distance)) return true;
    }
    return false;
  }

  update(dt, game) {
    const player = game.player;
    const p = player?.object3d.position;
    // The plume is visible on the way in by boat. Skip even the coastline
    // noise when Bobert is on another island.
    if (!p || Math.abs(p.z - this.center.z) > this.radius + 150 || Math.abs(p.x - this.center.x) > this.radius + 150) return;
    for (let i = 0; i < this.vents.length; i++) animateVent(this.vents[i], game.elapsed, p);
    if (!this.contains(p.x, p.z)) return;
    // The lava glows brighter and dimmer.
    lavaMaterial.emissiveIntensity = 0.8 + Math.sin(game.elapsed * 2.2) * 0.12;

    // Walking on lava burns (a little at a time, and pushes you back out).
    this.burnTimer = Math.max(0, (this.burnTimer ?? 0) - dt);
    const onLava = this.isLava(p.x, p.z) && !player.swimming && !player.dead && p.y < 0.4;
    if (onLava && !player.buffs.frostyFeet && this.burnTimer === 0 && !game.isUiOpen()) {
      this.burnTimer = FIRE.lavaEvery;
      const v = Math.hypot(player.velocity.x, player.velocity.z);
      const f = player.model.root.rotation.y;
      const ax = v > 0.5 ? player.velocity.x / v : Math.sin(f);
      const az = v > 0.5 ? player.velocity.z / v : Math.cos(f);
      player.takeDamage(game, FIRE.lavaDamage, p.x + ax, p.z + az, { hazard: true }); // pushed back the way you came (rolling can't dodge lava)
      game.particles?.burst(p.clone().setY(p.y + 0.3), { count: 14, colors: ['#ff5a1f', '#ffd23f', '#3b2a2a'], speed: 3, size: 0.14, gravity: -4, life: 0.5 });
      if (!this.warned) {
        this.warned = true;
        game.questLog?.toast('Ouch! Lava burns. (A Frost Crystal from Pip keeps your feet cool.)', 4);
      }
    }

    // Embers float up from the lava near you.
    this.emberTimer -= dt;
    if (this.emberTimer <= 0 && this.lavaPoints.length) {
      this.emberTimer = 0.25;
      const spot = this.lavaPoints[Math.floor(Math.random() * this.lavaPoints.length)];
      if (Math.hypot(spot.x - p.x, spot.z - p.z) < 35) {
        game.particles?.burst(new THREE.Vector3(spot.x, 0.1, spot.z), { count: 3, colors: ['#ff7a1f', '#ffd23f'], speed: 1.2, size: 0.1, gravity: -2.5, life: 1.2 });
      }
    }

    // Now and then (not often), a lava monster climbs out of a lava flow near you.
    this.monsterTimer -= dt;
    if (this.monsterTimer <= 0) {
      const lavaMonsters = monsterStats('lavaMonster'); // (how often, and how many: src/data/monsters.json)
      this.monsterTimer = lavaMonsters.everyMin + Math.random() * (lavaMonsters.everyMax - lavaMonsters.everyMin);
      const alive = game.monsters.filter((m) => m.isLavaMonster).length;
      const near = this.lavaPoints.filter((s) => {
        const d = Math.hypot(s.x - p.x, s.z - p.z);
        return d > 6 && d < 22;
      });
      if (alive < lavaMonsters.most && near.length && !player.dead) {
        const spot = near[Math.floor(Math.random() * near.length)];
        game.add(new LavaMonster(spot));
      }
    }
  }
}

function distToSegment(x, z, [ax, az], [bx, bz]) {
  const vx = bx - ax;
  const vz = bz - az;
  const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz)));
  return Math.hypot(x - (ax + vx * t), z - (az + vz * t));
}
