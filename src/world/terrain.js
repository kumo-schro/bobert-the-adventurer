// Hills and cliffs for the islands. Every island used to be flat (the ground at height 0); now
// each one has a Heightfield: rolling hills that go up in half-block steps (Bobert walks up a
// half block without jumping, see STEP_UP in Player.js), and here and there a plateau with steep
// cliffs on some sides and a gentle ramp up on others.
//
// The land stays flat (height 0) along the beach and wherever an island keeps clear (villages,
// roads, the castle, the dock...), and rises gently away from them, so buildings, roads and the
// people on them never end up on a slope.
//
//   const field = new Heightfield({ center, reach, edge, seed, hills: 4, cliffs: 3 });
//   field.keepFlat(x, z, radius);          // a circle that stays at height 0
//   field.keepFlatWhere((x, z) => ...);    // ...or anywhere a test says so
//   field.compute();
//   field.heightAt(x, z);                  // 0, 0.5, 1, 1.5...
//   field.build(x, z, { top, side, cliff }, colors, rng, baseColor) // the voxels for one column (see below)

import { createNoise2D, fbm } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { dirtMaterial, cliffTexture, texturedVoxelMaterial } from '../core/textures.js';

const rockMaterial = texturedVoxelMaterial(cliffTexture);

/** How far offshore are we? Expand the collision coastline until it
 * reaches the point. Open ocean takes just the first check. */
export function shoreDistance(game, { x, z }, limit) {
  let near = 0, far = limit;
  if (!game.isWalkable(x, z, -far)) return far;
  while (far - near > .01) {
    const mid = (near + far) / 2;
    if (game.isWalkable(x, z, -mid)) far = mid;
    else near = mid;
  }
  return far;
}

/** The usual colors for a hillside: grass on top (the island's own), then earth, then rock. */
export const SLOPE_COLORS = {
  side: ['#8a6a45', '#7d5f3d', '#94744d'],
  cliff: ['#9a958c', '#8b867d', '#a8a39a', '#b3ada2'],
};

/** Two more builders for an island's ground: the earth under the grass, and the rock of a cliff. */
export function slopeBuilders() {
  return { side: new VoxelBuilder(), cliff: new VoxelBuilder() };
}

/** Meshes for slopeBuilders(), to add to the island. */
export function slopeMeshes({ side, cliff }, tile = null) {
  const chunk = tile?.size ?? 48;
  return [
    side.build({ merge: true, cullBottom: true, tile, chunk, castShadow: false, material: dirtMaterial }),
    cliff.build({ merge: true, cullBottom: true, tile, chunk, material: rockMaterial }),
  ];
}

export const STEP = 0.5; // the land goes up in half blocks

const smoothstep = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));

/**
 * An island's outline with peninsulas: the usual wobbly circle (`base(angle)`), plus `lobes`
 * that only ever push the coast out (so nothing already on the island ends up in the sea).
 * Each lobe is { angle, width (radians, roughly), length (blocks) }.
 */
export function withLobes(base, lobes) {
  return (dx, dz) => {
    const a = Math.atan2(dz, dx);
    let r = base(dx, dz);
    for (const l of lobes) {
      const delta = Math.abs(a - l.angle) % (2 * Math.PI);
      const off = Math.min(delta, 2 * Math.PI - delta);
      if (off >= l.width) continue;
      const t = 1 - off / l.width;
      r += l.length * t * t * (3 - 2 * t);
    }
    return r;
  };
}

export class Heightfield {
  /**
   * center: { x, z }; reach: how far from the center the island can go; edge(dx, dz): distance
   * from the center to the coast in that direction.
   * hills: how tall the hills get (blocks); hillScale: how wide they are.
   * cliffs: how tall a plateau's cliffs are (0 for none); cliffScale: how big the plateaus are;
   * cliffAmount: roughly how much of the land is up on a plateau (0..1).
   * shore: how far in from the coast the land stays flat (the beach); rise: how far it takes to
   * get up to full height after that (and away from kept-flat places: flatBlend).
   */
  constructor({ center, reach, edge, seed, hills = 3, hillScale = 34, cliffs = 0, cliffScale = 46, cliffAmount = 0.3, shore = 6, rise = 14, flatBlend = 9 }) {
    this.cx = center.x;
    this.cz = center.z;
    this.edge = edge;
    this.reach = Math.ceil(reach);
    this.size = this.reach * 2;
    this.x0 = Math.floor(this.cx) - this.reach;
    this.z0 = Math.floor(this.cz) - this.reach;
    this.opts = { hills, hillScale, cliffs, cliffScale, cliffAmount, shore, rise, flatBlend };
    this.noise = createNoise2D(seed);
    this.noise2 = createNoise2D(seed + 7);
    this.noise3 = createNoise2D(seed + 13);
    const n = this.size * this.size;
    this.flat = new Uint8Array(n); // 1: keep at height 0
    this.heights = new Float32Array(n);
  }

  index(x, z) {
    const ix = Math.floor(x) - this.x0;
    const iz = Math.floor(z) - this.z0;
    if (ix < 0 || iz < 0 || ix >= this.size || iz >= this.size) return -1;
    return iz * this.size + ix;
  }

  /** Keep a circle flat (and the land rises gently away from it). */
  keepFlat(x, z, radius) {
    const r = Math.ceil(radius);
    for (let ix = Math.floor(x) - r; ix <= Math.floor(x) + r; ix++) {
      for (let iz = Math.floor(z) - r; iz <= Math.floor(z) + r; iz++) {
        if (Math.hypot(ix + 0.5 - x, iz + 0.5 - z) > radius) continue;
        const i = this.index(ix + 0.5, iz + 0.5);
        if (i >= 0) this.flat[i] = 1;
      }
    }
  }

  /**
   * Keep flat everywhere `test(x, z)` says so. `bounds` ({ x0, z0, x1, z1 }) only looks there
   * (much quicker on a big island when the test is slow).
   */
  keepFlatWhere(test, bounds = null) {
    const clampX = (v) => Math.min(this.size, Math.max(0, Math.floor(v) - this.x0));
    const clampZ = (v) => Math.min(this.size, Math.max(0, Math.floor(v) - this.z0));
    const [ix0, ix1] = bounds ? [clampX(bounds.x0), clampX(bounds.x1) + 1] : [0, this.size];
    const [iz0, iz1] = bounds ? [clampZ(bounds.z0), clampZ(bounds.z1) + 1] : [0, this.size];
    for (let iz = iz0; iz < Math.min(iz1, this.size); iz++) {
      for (let ix = ix0; ix < Math.min(ix1, this.size); ix++) {
        const x = this.x0 + ix + 0.5;
        const z = this.z0 + iz + 0.5;
        if (test(x, z)) this.flat[iz * this.size + ix] = 1;
      }
    }
  }

  /** Keep flat along a straight line from a to b ({ x, z } each), `radius` either side of it. */
  keepFlatAlong(a, b, radius) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len2 = dx * dx + dz * dz || 1;
    const near = (x, z) => {
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / len2));
      return Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)) < radius;
    };
    this.keepFlatWhere(near, { x0: Math.min(a.x, b.x) - radius, z0: Math.min(a.z, b.z) - radius, x1: Math.max(a.x, b.x) + radius, z1: Math.max(a.z, b.z) + radius });
  }

  /** Works out every height. Call once, after everything that keeps flat. */
  compute() {
    const { size, flat, heights } = this;
    const { hills, hillScale, cliffs, cliffScale, cliffAmount, shore, rise, flatBlend } = this.opts;

    // How far each cell is from the nearest kept-flat cell (a two-pass chamfer distance).
    const far = 1e6;
    const dist = new Float32Array(size * size);
    for (let i = 0; i < dist.length; i++) dist[i] = flat[i] ? 0 : far;
    const D = Math.SQRT2;
    for (let iz = 0; iz < size; iz++) {
      for (let ix = 0; ix < size; ix++) {
        const i = iz * size + ix;
        let d = dist[i];
        if (ix > 0) d = Math.min(d, dist[i - 1] + 1);
        if (iz > 0) {
          d = Math.min(d, dist[i - size] + 1);
          if (ix > 0) d = Math.min(d, dist[i - size - 1] + D);
          if (ix < size - 1) d = Math.min(d, dist[i - size + 1] + D);
        }
        dist[i] = d;
      }
    }
    for (let iz = size - 1; iz >= 0; iz--) {
      for (let ix = size - 1; ix >= 0; ix--) {
        const i = iz * size + ix;
        let d = dist[i];
        if (ix < size - 1) d = Math.min(d, dist[i + 1] + 1);
        if (iz < size - 1) {
          d = Math.min(d, dist[i + size] + 1);
          if (ix < size - 1) d = Math.min(d, dist[i + size + 1] + D);
          if (ix > 0) d = Math.min(d, dist[i + size - 1] + D);
        }
        dist[i] = d;
      }
    }

    // The raw heights: hills, and plateaus with cliffs (sharp in some places, a ramp in others).
    const sharp = new Uint8Array(size * size); // cliff edges here can be steep
    for (let iz = 0; iz < size; iz++) {
      for (let ix = 0; ix < size; ix++) {
        const i = iz * size + ix;
        const x = this.x0 + ix + 0.5;
        const z = this.z0 + iz + 0.5;
        const dx = x - this.cx;
        const dz = z - this.cz;
        const inland = this.edge(dx, dz) - Math.hypot(dx, dz);
        if (inland <= shore) continue;
        const m = smoothstep((inland - shore) / rise) * smoothstep(dist[i] / flatBlend);
        if (m <= 0) continue;
        const n = fbm(this.noise, x / hillScale, z / hillScale, 3);
        let h = hills * smoothstep((n - 0.38) / 0.4);
        if (cliffs > 0) {
          const p = fbm(this.noise2, x / cliffScale, z / cliffScale, 2);
          const ramp = this.noise3(x / 22, z / 22); // < 0.45: a cliff; above: a ramp up
          const w = ramp < 0.45 ? 0.012 : 0.03 + (ramp - 0.45) * 0.5;
          const t = 0.62 - cliffAmount * 0.25;
          h += cliffs * Math.min(1, Math.max(0, (p - t) / w + 0.5));
          if (ramp < 0.45 && m > 0.95) sharp[i] = 1;
        }
        heights[i] = Math.round((h * m) / STEP) * STEP;
      }
    }

    // Smooth out anything too steep to walk up (more than a half block from one cell to the
    // next), except at the cliffs. (Only ever lowers, so the kept-flat places stay at 0.)
    for (let pass = 0; pass < 3; pass++) {
      for (const dir of [1, -1]) {
        const start = dir > 0 ? 0 : size - 1;
        for (let iz = start; iz >= 0 && iz < size; iz += dir) {
          for (let ix = start; ix >= 0 && ix < size; ix += dir) {
            const i = iz * size + ix;
            if (sharp[i] || heights[i] === 0) continue;
            let lowest = heights[i];
            if (ix > 0) lowest = Math.min(lowest, heights[i - 1] + STEP);
            if (ix < size - 1) lowest = Math.min(lowest, heights[i + 1] + STEP);
            if (iz > 0) lowest = Math.min(lowest, heights[i - size] + STEP);
            if (iz < size - 1) lowest = Math.min(lowest, heights[i + size] + STEP);
            heights[i] = lowest;
          }
        }
      }
    }
  }

  /** Height of the ground at (x, z): 0 off the field, or before compute(). */
  heightAt(x, z) {
    const i = this.index(x, z);
    return i < 0 ? 0 : this.heights[i];
  }

  /** The lowest of the four cells around this one (how far down its sides show). */
  lowestAround(x, z) {
    return Math.min(this.heightAt(x - 1, z), this.heightAt(x + 1, z), this.heightAt(x, z - 1), this.heightAt(x, z + 1));
  }

  /**
   * The voxels that raise one column of ground from 0 up to its height, in half-block slabs:
   * the top one in `top` (grass), the next one down in `side` (earth), and the rest in `cliff`
   * (rock). The base reaches from -1 to the lowest visible slab, leaving no air gap
   * under a hill for the mesher to cover in hidden faces or the grass to grow in.
   * colors: { top, side, cliff } (a color or a list to pick from). Returns the height.
   */
  build(x, z, builders, colors, rng, baseColor) {
    const h = this.heightAt(x, z);
    const low = h > STEP ? Math.max(0, Math.min(h - STEP, this.lowestAround(x, z))) : 0;
    builders.top.box(x, (low - 1) / 2, z, 1, low + 1, 1, baseColor);
    if (h <= 0) return 0;
    const pick = (c) => (Array.isArray(c) ? c[Math.floor(rng.next() * c.length)] : c);
    for (let y = low; y < h - 1e-6; y += STEP) {
      const depth = h - y; // 0.5 for the top slab
      const kind = depth <= STEP ? 'top' : depth <= STEP * 2 ? 'side' : 'cliff';
      builders[kind].box(x, y + STEP / 2, z, 1, STEP, 1, vary(pick(colors[kind]), rng, kind === 'top' ? 0.04 : 0.05));
    }
    return h;
  }
}

/**
 * A VoxelBuilder-like wrapper that lifts everything added to it by `dy` (so a tree recipe, made
 * for flat ground, can grow on a hill).
 */
export function lifted(builder, dy) {
  if (!dy) return builder;
  return {
    add: (x, y, z, color, size) => builder.add(x, y + dy, z, color, size),
    box: (x, y, z, sx, sy, sz, color, rotation) => builder.box(x, y + dy, z, sx, sy, sz, color, rotation),
  };
}
