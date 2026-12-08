import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { grassMaterial, sandMaterial } from '../core/textures.js';
import { createRng, createNoise2D, fbm } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { SEED, WORLD, SEA, PLACES } from '../config.js';
import { Heightfield, withLobes, slopeBuilders, slopeMeshes, SLOPE_COLORS } from './terrain.js';

const GRASS = ['#4a9e36', '#55aa3b', '#62b543', '#70c04c']; // sunny, but a natural green (not neon)
const SAND = '#f5dfa0';
const WET_SAND = '#e3c47f';

// Headlands sticking out of the coast (angles in radians, 0 = east, toward the dock: kept clear of
// the dock and of the little islands and sharks out at sea).
const LOBES = [
  { angle: 0.8, width: 0.32, length: 24 }, // north-east, past Willowby
  { angle: 2.3, width: 0.3, length: 20 }, // north-west
  { angle: 3.6, width: 0.38, length: 26 }, // south-west
  { angle: -0.75, width: 0.28, length: 18 }, // south-east, beside the cave mountain
];
const REACH = WORLD.islandRadius + 16 + 28;

/**
 * A big island of grass voxels with a sandy beach. The coast wobbles in and out (bays, and a few
 * long headlands) so it isn't a perfect circle, and the grass rolls up into hills, with rocky
 * plateaus here and there. The village, the roads, the dock and the other places on it stay flat.
 * Registers itself as game.terrain so others can query height and bounds. Call shape(game) once
 * everything that needs flat ground has been added (see main.js): that builds the grass and hills.
 */
export class Ground extends Entity {
  constructor({ radius = WORLD.islandRadius } = {}) {
    super();
    this.radius = radius;
    this.noise = createNoise2D(SEED);
    this.edge = withLobes((x, z) => this.baseEdge(x, z), LOBES);
    this.field = new Heightfield({
      center: { x: 0, z: 0 },
      reach: REACH,
      edge: (x, z) => this.edgeRadius(x, z),
      seed: SEED + 500,
      hills: 4,
      hillScale: 30,
      cliffs: 2.5,
      cliffScale: 40,
      cliffAmount: 0.3,
      shore: 7,
      rise: 14,
      flatBlend: 8,
    });
    const rng = createRng(SEED);
    const sand = new VoxelBuilder();
    this.grassCells = [];

    for (let x = -REACH; x < REACH; x++) {
      for (let z = -REACH; z < REACH; z++) {
        const cx = x + 0.5;
        const cz = z + 0.5;
        const d = Math.hypot(cx, cz);
        const edge = this.edgeRadius(cx, cz);
        if (d > edge) continue;

        if (d > edge - 1.5) {
          // Outer ring sits one block lower so it looks like sand under the water.
          sand.box(cx, (SEA.floor - 1) / 2, cz, 1, -1 - SEA.floor, 1, vary(WET_SAND, rng)); // down to the seabed
        } else if (d > edge - 4) {
          sand.add(cx, -0.5, cz, vary(SAND, rng));
        } else {
          // Blend between grass shades with noise for soft meadow patches.
          const n = fbm(this.noise, cx * 0.06, cz * 0.06, 3);
          const shade = GRASS[Math.min(GRASS.length - 1, Math.floor(n * GRASS.length * 1.2))];
          this.grassCells.push(cx, cz, shade);
        }
      }
    }
    this.object3d.add(sand.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: sandMaterial }));
  }

  /**
   * Raises the hills and builds the grass. Everywhere already reserved (the village, the roads,
   * the dock, the cave mountain, the stone circle...) stays flat, and so does the slime meadow.
   */
  shape(game) {
    const { field } = this;
    for (const a of game.reservedAreas) field.keepFlat(a.x, a.z, a.radius + 2);
    field.keepFlat(PLACES.slimeMeadow.x, PLACES.slimeMeadow.z, 16);
    field.keepFlat(0, 0, 14); // where Bobert wakes up
    field.compute();
    const rng = createRng(SEED + 3);
    const builders = { top: new VoxelBuilder(), ...slopeBuilders() };
    const cells = this.grassCells;
    for (let i = 0; i < cells.length; i += 3) {
      const x = cells[i];
      const z = cells[i + 1];
      builders.top.add(x, -0.5, z, vary(cells[i + 2], rng, 0.03));
      field.build(x, z, builders, { top: cells[i + 2], ...SLOPE_COLORS }, rng);
    }
    this.grassCells = null;
    this.object3d.add(
      builders.top.build({ merge: true, cullBottom: true, chunk: 48, castShadow: false, material: grassMaterial }),
      ...slopeMeshes(builders),
    );
  }

  /** Distance from the middle to the coast in the direction of (x, z): bays, headlands and wiggles. */
  edgeRadius(x, z) {
    return this.edge(x, z);
  }

  baseEdge(x, z) {
    const angle = Math.atan2(z, x);
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    const big = this.noise(c * 1.6 + 50, s * 1.6 + 50) - 0.5; // a few big bulges and bays
    const small = this.noise(c * 6 + 80, s * 6 + 80) - 0.5; // smaller wiggles
    return this.radius + big * 24 + small * 7;
  }

  /** True if (x, z) is on dry walkable land (with some margin from the beach). */
  isInside(x, z, margin = 0) {
    return Math.hypot(x, z) < this.edgeRadius(x, z) - 2 - margin;
  }

  /** True if (x, z) is grass rather than beach. */
  isGrass(x, z, margin = 0) {
    return Math.hypot(x, z) < this.edgeRadius(x, z) - 4 - margin;
  }

  heightAt(x, z) {
    return this.field.heightAt(x, z);
  }

  onAdd(game) {
    game.terrain = this;
  }
}
