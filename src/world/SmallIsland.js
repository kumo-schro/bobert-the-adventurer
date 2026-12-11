import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { grassMaterial, sandMaterial, blockMaterial } from '../core/textures.js';
import { createRng, createNoise2D } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { Chest } from '../entities/Chest.js';
import { SEED, SEA } from '../config.js';
import { Heightfield, withLobes, slopeBuilders, slopeMeshes, lifted, SLOPE_COLORS } from './terrain.js';

const SAND = '#f5dfa0';
const WET_SAND = '#e3c47f';
const GRASS = ['#5cc93b', '#6fd64a', '#4fb83a'];
const ROCK = ['#c9c2b5', '#b8b1a4', '#aaa497'];

/**
 * A little island's outline: a wobbly circle of radius `r` with one or two bumps sticking out
 * (each island different, from its seed). Returns edge(dx, dz).
 */
export function smallIslandEdge(r, seed, { lobes = null, wobble = 0.35 } = {}) {
  const noise = createNoise2D(seed);
  const rng = createRng(seed);
  lobes ??= Array.from({ length: rng.int(1, 2) }, () => ({ angle: rng.range(0, Math.PI * 2), width: rng.range(0.6, 1.1), length: r * rng.range(0.25, 0.5) }));
  return withLobes((dx, dz) => {
    const a = Math.atan2(dz, dx);
    return r + (noise(Math.cos(a) * 1.4 + 9, Math.sin(a) * 1.4 + 9) - 0.5) * r * wobble;
  }, lobes);
}

/**
 * Adds a sandy island with a grassy middle (like a tiny main island) to the builders: { grass, sand }
 * and, with a heightfield, { side, cliff } for its slopes. `edge(dx, dz)` is its outline.
 */
export function islandGround(builders, rng, X, Z, r, { edge = () => r, field = null } = {}) {
  const { grass, sand } = builders;
  const reach = r * 1.6 + 2;
  for (let ix = Math.floor(X - reach); ix < X + reach; ix++) {
    for (let iz = Math.floor(Z - reach); iz < Z + reach; iz++) {
      const x = ix + 0.5;
      const z = iz + 0.5;
      const d = Math.hypot(x - X, z - Z);
      const e = edge(x - X, z - Z);
      if (d > e) continue;
      if (d > e - 1.5) sand.box(x, (SEA.floor - 1) / 2, z, 1, -1 - SEA.floor, 1, vary(WET_SAND, rng)); // down to the seabed
      else if (d > e - 4) sand.add(x, -0.5, z, vary(SAND, rng));
      else {
        const base = vary(rng.pick(GRASS), rng, 0.06);
        if (field) field.build(x, z, { top: grass, side: builders.side, cliff: builders.cliff }, { top: GRASS, ...SLOPE_COLORS }, rng, base);
        else grass.add(x, -0.5, z, base);
      }
    }
  }
}

/** A berry bush or a boulder at (x, z) (on the ground at height `y`). */
export function bushOrRock(builder, rng, x, z, y = 0) {
  builder = lifted(builder, y);
  if (rng.chance(0.5)) {
    builder.box(x, 0.4, z, 1.2, 0.8, 1.2, vary('#3fae3a', rng, 0.06));
    builder.box(x + 0.2, 0.85, z, 0.2, 0.2, 0.2, '#ff4d6d');
  } else {
    builder.box(x, 0.3, z, 1.1, 0.6, 0.9, vary(rng.pick(ROCK), rng, 0.05));
  }
}

/**
 * A little island out at sea: a place to rest while swimming. Some have a treasure chest.
 * Walk off the beach to swim on. Registers as walkable land.
 */
export class SmallIsland extends Entity {
  constructor({ x, z, radius = 8, chest = 0 }, index = 0) {
    super();
    this.center = { x, z };
    this.radius = radius;
    this.chestCoins = chest;
    this.swimFromShore = true;
    const rng = createRng(SEED + 60 + index);
    this.edge = smallIslandEdge(radius, SEED + 70 + index);
    // A little hill in the middle (the chest's spot stays flat).
    this.field = new Heightfield({ center: { x, z }, reach: radius * 1.6 + 2, edge: this.edge, seed: SEED + 80 + index, hills: 2, hillScale: 7, shore: 4, rise: 3, flatBlend: 3 });
    if (chest) this.field.keepFlat(x + 0.5, z - 0.5, 1.8);
    this.field.compute();
    const ground = { grass: new VoxelBuilder(), sand: new VoxelBuilder(), ...slopeBuilders() };
    const props = new VoxelBuilder();
    islandGround(ground, rng, x, z, radius, { edge: this.edge, field: this.field });
    for (let i = 0; i < Math.round(radius / 2); i++) {
      const a = rng.range(0, Math.PI * 2);
      const d = rng.range(1.5, radius - 4);
      const px = x + Math.cos(a) * d;
      const pz = z + Math.sin(a) * d;
      bushOrRock(props, rng, px, pz, this.field.heightAt(px, pz));
    }
    this.object3d.add(
      ground.grass.build({ merge: true, cullBottom: true, castShadow: false, material: grassMaterial }),
      ground.sand.build({ merge: true, cullBottom: true, castShadow: false, material: sandMaterial }),
      ...slopeMeshes(ground),
      props.build({ merge: true, material: blockMaterial }),
    );
  }

  onAdd(game) {
    game.lands.push(this);
    if (this.chestCoins) game.add(new Chest({ x: this.center.x + 0.5, z: this.center.z - 0.5 }, { coins: this.chestCoins }));
  }

  isInside(x, z, margin = 0) {
    const dx = x - this.center.x;
    const dz = z - this.center.z;
    return Math.hypot(dx, dz) < this.edge(dx, dz) - 2 - margin;
  }

  heightAt(x, z) {
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }
}
