// The shared diorama every art direction renders: a small hilly island with a cottage, two trees,
// rocks, a lantern, a path, Bobert with his sword and a slime. No three.js in here, so raw-WebGL
// pages can use it too.
//
// Units are game units (1 = one block in the current game; Bobert is 2 tall). Y is up.
// Water is the plane y = 0. Bobert stands near the origin, facing +Z (towards the camera).
//
//   terrainHeight(x, z)  height of the ground (below 0 = sea floor)
//   groundMaterial(x, y, z, top)  what the ground is made of at a point (top = within the top layer)
//   PRIMS                every object as a list of simple shapes, each with a material id
//   primDistance(p, prim) signed distance to one shape (negative = inside)
//   materialAt(x, y, z)  the material at a point, or 0 for air: voxelize the scene at any size
//   voxelize(step)       { data: Uint8Array, nx, ny, nz, origin, step } of the whole scene
//   GLSL                 a GLSL string with terrainHeight(), mapScene(p) -> vec2(distance, mat),
//                        hitMaterial(p, mat) and matColor(mat) for ray marchers
//   CAMERA               the shared camera framing every screenshot uses

export const M = {
  AIR: 0, GRASS: 1, DIRT: 2, SAND: 3, STONE: 4, PATH: 5, WATER: 6, BARK: 7, LEAVES: 8, PINE: 9,
  PLANK: 10, ROOF: 11, WALLSTONE: 12, WINDOW: 13, DOOR: 14, SKIN: 15, SHIRT: 16, PANTS: 17,
  HAIR: 18, SHOE: 19, STEEL: 20, GOLD: 21, SLIME: 22, EYEWHITE: 23, EYEBLACK: 24, GLOW: 25,
  FLOWER_RED: 26, FLOWER_YELLOW: 27, IRON: 28, BRICK: 29, CHEEK: 30,
};

// Base colors (sRGB hex), close to the current game's palette. `emissive` ones give off light.
export const MATERIALS = {
  [M.GRASS]: { name: 'grass', color: '#5fb440' },
  [M.DIRT]: { name: 'dirt', color: '#8a5a32' },
  [M.SAND]: { name: 'sand', color: '#f0d896' },
  [M.STONE]: { name: 'stone', color: '#8c8f94' },
  [M.PATH]: { name: 'path', color: '#b8ab95' },
  [M.WATER]: { name: 'water', color: '#3aa6d8' },
  [M.BARK]: { name: 'bark', color: '#6b4426' },
  [M.LEAVES]: { name: 'leaves', color: '#3f9a3a' },
  [M.PINE]: { name: 'pine', color: '#2f7a46' },
  [M.PLANK]: { name: 'plank', color: '#c08a55' },
  [M.ROOF]: { name: 'roof', color: '#6a4bc4' },
  [M.WALLSTONE]: { name: 'wall stone', color: '#a3a39b' },
  [M.WINDOW]: { name: 'window', color: '#ffd774', emissive: 1.2 },
  [M.DOOR]: { name: 'door', color: '#5b3a22' },
  [M.SKIN]: { name: 'skin', color: '#ffcc99' },
  [M.SHIRT]: { name: 'shirt', color: '#ff4f6d' },
  [M.PANTS]: { name: 'pants', color: '#3d5afe' },
  [M.HAIR]: { name: 'hair', color: '#6b3e1f' },
  [M.SHOE]: { name: 'shoe', color: '#2b2b2b' },
  [M.STEEL]: { name: 'steel', color: '#cfd8e0', metal: true },
  [M.GOLD]: { name: 'gold', color: '#f2c233', metal: true },
  [M.SLIME]: { name: 'slime', color: '#62e06a', translucent: true },
  [M.EYEWHITE]: { name: 'eye white', color: '#ffffff' },
  [M.EYEBLACK]: { name: 'eye black', color: '#141414' },
  [M.GLOW]: { name: 'lantern glow', color: '#ffb347', emissive: 3 },
  [M.FLOWER_RED]: { name: 'red flower', color: '#e8384f' },
  [M.FLOWER_YELLOW]: { name: 'yellow flower', color: '#ffd23f' },
  [M.IRON]: { name: 'iron', color: '#3a3a40', metal: true },
  [M.BRICK]: { name: 'brick', color: '#9c4a3a' },
  [M.CHEEK]: { name: 'cheek', color: '#f29a9a' },
};

export const WATER_LEVEL = 0;

// The camera every screenshot uses (fov is vertical, in degrees). 16:9 at 1600x900.
export const CAMERA = { position: [21, 17.5, 29], target: [1, 2.2, 0.5], fov: 38 };
export const SUN_DIRECTION = normalize([0.55, 0.8, 0.35]); // towards the sun

function normalize([x, y, z]) {
  const l = Math.hypot(x, y, z);
  return [x / l, y / l, z / l];
}

const smoothstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

// Flat pads where things stand: [x, z, half width x, half width z, height]
const HOUSE = { x: 7, z: -4, hx: 3.6, hz: 3, y: 3.5 };
const PADS = [[HOUSE.x, HOUSE.z, HOUSE.hx + 0.6, HOUSE.hz + 0.6, HOUSE.y]];

/** Ground height. Written so the GLSL version below matches it exactly. */
export function terrainHeight(x, z) {
  const a = Math.atan2(z, x);
  const r = Math.hypot(x, z * 1.15) / (19 + 1.6 * Math.sin(3 * a + 0.5) + 1.0 * Math.sin(5 * a + 2.0));
  let h = mix(-3.5, 2.2, 1 - smoothstep(0.78, 1.08, r));
  h += (1 - smoothstep(0.2, 0.95, r)) * (0.9 * Math.sin(x * 0.27 + 1.0) * Math.cos(z * 0.31) + 0.5 * Math.sin(x * 0.61 + z * 0.43));
  h += 6.5 * Math.exp(-((x + 8) ** 2 + (z + 9) ** 2) / 38); // the big hill at the back left
  h += 1.6 * Math.exp(-((x - 13) ** 2 + (z + 3) ** 2) / 10); // a little knoll on the right
  for (const [px, pz, hx, hz, py] of PADS) {
    const d = Math.max(Math.abs(x - px) - hx, Math.abs(z - pz) - hz);
    h = mix(h, py, 1 - smoothstep(0, 2.2, d));
  }
  return h;
}

// The path from the cottage door down to Bobert, as line segments [x1, z1, x2, z2].
const PATH = [[7, -0.6, 5, 2.5], [5, 2.5, 1.5, 4], [1.5, 4, -1.5, 7.5]];
function pathDistance(x, z) {
  let best = 1e9;
  for (const [x1, z1, x2, z2] of PATH) {
    const dx = x2 - x1, dz = z2 - z1;
    const t = Math.min(1, Math.max(0, ((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz)));
    best = Math.min(best, Math.hypot(x - x1 - dx * t, z - z1 - dz * t));
  }
  return best;
}

/** What the ground is made of. `depth` = how far below the surface the point is. */
export function groundMaterial(x, z, depth, h = terrainHeight(x, z)) {
  if (h < 0.7) return depth < 1.5 ? M.SAND : M.STONE;
  const slope = Math.hypot(terrainHeight(x + 0.5, z) - h, terrainHeight(x, z + 0.5) - h) / 0.5;
  if (slope > 1.25) return M.STONE;
  if (depth < 0.6) {
    if (pathDistance(x, z) < 0.85) return M.PATH;
    return M.GRASS;
  }
  return depth < 2.5 ? M.DIRT : M.STONE;
}

// ---- Objects ---------------------------------------------------------------------------------
// Shapes: box {c, h (half size), rotY?, r? (rounded)}, ellipsoid {c, r: [rx, ry, rz]},
// cylinder {c (base center), r, height}, cone {c (base center), r, height},
// roof {c (center of the eaves), h: [half length along x, height, half depth along z]}.

const g = (x, z) => terrainHeight(x, z);
export const PRIMS = [];
const add = (type, mat, props, group) => PRIMS.push({ type, mat, group, ...props });

// Cottage
{
  const { x, z, y } = HOUSE;
  add('box', M.WALLSTONE, { c: [x, y + 0.4, z], h: [3.2, 0.4, 2.6] }, 'house');
  add('box', M.PLANK, { c: [x, y + 2.0, z], h: [3.0, 1.2, 2.4] }, 'house');
  add('box', M.BARK, { c: [x - 3.0, y + 2.0, z + 2.4], h: [0.22, 1.25, 0.22] }, 'house');
  add('box', M.BARK, { c: [x + 3.0, y + 2.0, z + 2.4], h: [0.22, 1.25, 0.22] }, 'house');
  add('box', M.BARK, { c: [x - 3.0, y + 2.0, z - 2.4], h: [0.22, 1.25, 0.22] }, 'house');
  add('box', M.BARK, { c: [x + 3.0, y + 2.0, z - 2.4], h: [0.22, 1.25, 0.22] }, 'house');
  add('roof', M.ROOF, { c: [x, y + 3.2, z], h: [3.6, 2.2, 3.1] }, 'house');
  add('box', M.BRICK, { c: [x + 1.8, y + 4.6, z - 1.0], h: [0.4, 1.3, 0.4] }, 'house');
  add('box', M.DOOR, { c: [x - 0.9, y + 1.65, z + 2.42], h: [0.55, 0.85, 0.06] }, 'house');
  add('box', M.GOLD, { c: [x - 0.55, y + 1.6, z + 2.5], h: [0.06, 0.06, 0.04] }, 'house');
  add('box', M.WINDOW, { c: [x + 1.4, y + 2.15, z + 2.42], h: [0.55, 0.45, 0.05] }, 'house');
  add('box', M.BARK, { c: [x + 1.4, y + 2.15, z + 2.47], h: [0.06, 0.5, 0.03] }, 'house');
  add('box', M.WINDOW, { c: [x + 3.02, y + 2.15, z], h: [0.05, 0.45, 0.55] }, 'house');
  add('box', M.WALLSTONE, { c: [x - 0.9, y + 0.85, z + 2.95], h: [0.7, 0.1, 0.4] }, 'house'); // step
}

// The big round tree
{
  const x = -6.5, z = -2.5, y = g(x, z);
  add('cylinder', M.BARK, { c: [x, y - 0.5, z], r: 0.55, height: 5.2 }, 'tree');
  add('box', M.BARK, { c: [x + 0.8, y + 3.4, z], h: [0.9, 0.18, 0.18], rotY: 0.4 }, 'tree');
  add('ellipsoid', M.LEAVES, { c: [x, y + 5.6, z], r: [2.6, 2.1, 2.6] }, 'tree');
  add('ellipsoid', M.LEAVES, { c: [x + 1.8, y + 4.5, z + 0.6], r: [1.6, 1.3, 1.6] }, 'tree');
  add('ellipsoid', M.LEAVES, { c: [x - 1.7, y + 4.8, z + 0.4], r: [1.5, 1.3, 1.5] }, 'tree');
  add('ellipsoid', M.LEAVES, { c: [x + 0.3, y + 6.9, z - 0.6], r: [1.6, 1.3, 1.6] }, 'tree');
}

// Two pines
for (const [x, z, s] of [[-12, 4, 1], [-10.2, 7.2, 0.75]]) {
  const y = g(x, z);
  add('cylinder', M.BARK, { c: [x, y - 0.5, z], r: 0.3 * s, height: 2.2 * s }, 'pine');
  add('cone', M.PINE, { c: [x, y + 1.2 * s, z], r: 2.0 * s, height: 2.8 * s }, 'pine');
  add('cone', M.PINE, { c: [x, y + 2.6 * s, z], r: 1.6 * s, height: 2.5 * s }, 'pine');
  add('cone', M.PINE, { c: [x, y + 3.9 * s, z], r: 1.1 * s, height: 2.2 * s }, 'pine');
}

// Rocks
for (const [x, z, rx, ry, rz] of [[11.5, 4.5, 1.3, 0.9, 1.0], [12.6, 5.6, 0.7, 0.5, 0.6], [-3.5, 10.5, 0.9, 0.6, 0.8], [-14, -2, 1.6, 1.1, 1.3]]) {
  add('ellipsoid', M.STONE, { c: [x, g(x, z) + ry * 0.3, z], r: [rx, ry, rz] }, 'rock');
}

// Lantern post by the path
{
  const x = 3.2, z = 2.0, y = g(x, z);
  add('box', M.IRON, { c: [x, y + 1.2, z], h: [0.09, 1.2, 0.09] }, 'lantern');
  add('box', M.IRON, { c: [x, y + 2.5, z], h: [0.26, 0.05, 0.26] }, 'lantern');
  add('box', M.GLOW, { c: [x, y + 2.75, z], h: [0.18, 0.22, 0.18] }, 'lantern');
  add('box', M.IRON, { c: [x, y + 3.02, z], h: [0.24, 0.06, 0.24] }, 'lantern');
}

// Bobert (feet on the ground, facing +Z). His right side is -X; the sword is in his left (+X) hand.
export const BOBERT = (() => {
  const x = 0.2, z = 5.2;
  return { x, z, y: g(x, z) };
})();
{
  const { x, z, y } = BOBERT;
  const p = (dx, dy, dz) => [x + dx, y + dy, z + dz];
  for (const s of [-1, 1]) {
    add('box', M.SHOE, { c: p(0.16 * s, 0.07, 0.03), h: [0.15, 0.07, 0.18] }, 'bobert');
    add('box', M.PANTS, { c: p(0.16 * s, 0.45, 0), h: [0.14, 0.31, 0.15] }, 'bobert');
    add('box', M.SHIRT, { c: p(0.44 * s, 1.18, 0), h: [0.12, 0.3, 0.13] }, 'bobert');
    add('box', M.SKIN, { c: p(0.44 * s, 0.8, 0), h: [0.11, 0.09, 0.11] }, 'bobert');
    add('box', M.EYEBLACK, { c: p(0.11 * s, 1.79, 0.28), h: [0.045, 0.065, 0.012] }, 'bobert');
    add('box', M.CHEEK, { c: p(0.19 * s, 1.66, 0.28), h: [0.05, 0.03, 0.01] }, 'bobert');
  }
  add('box', M.PANTS, { c: p(0, 0.8, 0), h: [0.32, 0.05, 0.19] }, 'bobert');
  add('box', M.SHIRT, { c: p(0, 1.11, 0), h: [0.31, 0.36, 0.18] }, 'bobert');
  add('box', M.SKIN, { c: p(0, 1.75, 0), h: [0.28, 0.28, 0.27] }, 'bobert');
  add('box', M.HAIR, { c: p(0, 2.06, -0.02), h: [0.3, 0.06, 0.3] }, 'bobert');
  add('box', M.HAIR, { c: p(0, 1.85, -0.22), h: [0.3, 0.2, 0.08] }, 'bobert');
  add('box', M.HAIR, { c: p(0, 1.98, 0.22), h: [0.3, 0.05, 0.06] }, 'bobert');
  add('box', M.EYEBLACK, { c: p(0, 1.6, 0.28), h: [0.09, 0.025, 0.01] }, 'bobert'); // smile
  // Sword, held up in the left hand
  add('box', M.BARK, { c: p(0.47, 0.8, 0.12), h: [0.04, 0.14, 0.04] }, 'sword');
  add('box', M.GOLD, { c: p(0.47, 0.97, 0.12), h: [0.05, 0.03, 0.22] }, 'sword');
  add('box', M.STEEL, { c: p(0.47, 1.62, 0.12), h: [0.03, 0.62, 0.075] }, 'sword');
}

// The slime, hopping over from the right
export const SLIME = (() => {
  const x = 4.6, z = 7.4;
  return { x, z, y: g(x, z) };
})();
{
  const { x, z, y } = SLIME;
  add('ellipsoid', M.SLIME, { c: [x, y + 0.55, z], r: [0.95, 0.72, 0.9] }, 'slime');
  for (const s of [-1, 1]) {
    add('ellipsoid', M.EYEWHITE, { c: [x + 0.28 * s - 0.15, y + 0.82, z + 0.72], r: [0.17, 0.2, 0.1] }, 'slime');
    add('ellipsoid', M.EYEBLACK, { c: [x + 0.28 * s - 0.17, y + 0.8, z + 0.8], r: [0.08, 0.1, 0.05] }, 'slime');
  }
}

// Little things: flowers and grass tufts (positions only; each style draws them its own way).
// Not part of PRIMS / GLSL, to keep ray marching fast.
export const FLOWERS = [];
export const TUFTS = [];
{
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  while (FLOWERS.length < 70) {
    const x = (rand() - 0.5) * 34, z = (rand() - 0.5) * 30;
    const h = terrainHeight(x, z);
    if (groundMaterial(x, z, 0, h) !== M.GRASS || insideAnyPrim([x, h + 0.2, z], 0.6)) continue;
    FLOWERS.push({ x, y: h, z, mat: rand() < 0.5 ? M.FLOWER_RED : M.FLOWER_YELLOW });
  }
  while (TUFTS.length < 400) {
    const x = (rand() - 0.5) * 36, z = (rand() - 0.5) * 32;
    const h = terrainHeight(x, z);
    if (groundMaterial(x, z, 0, h) !== M.GRASS || insideAnyPrim([x, h + 0.2, z], 0.3)) continue;
    TUFTS.push({ x, y: h, z });
  }
}

function insideAnyPrim(p, margin) {
  return PRIMS.some((prim) => primDistance(p, prim) < margin);
}

// ---- Distances -------------------------------------------------------------------------------

export function primDistance([px, py, pz], prim) {
  const [cx, cy, cz] = prim.c;
  let x = px - cx, y = py - cy, z = pz - cz;
  switch (prim.type) {
    case 'box': {
      if (prim.rotY) {
        const c = Math.cos(prim.rotY), s = Math.sin(prim.rotY);
        [x, z] = [c * x + s * z, -s * x + c * z];
      }
      const qx = Math.abs(x) - prim.h[0], qy = Math.abs(y) - prim.h[1], qz = Math.abs(z) - prim.h[2];
      return Math.hypot(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qy, qz), 0);
    }
    case 'ellipsoid': {
      const [rx, ry, rz] = prim.r;
      const k0 = Math.hypot(x / rx, y / ry, z / rz);
      const k1 = Math.hypot(x / (rx * rx), y / (ry * ry), z / (rz * rz));
      return k1 === 0 ? -Math.min(rx, ry, rz) : (k0 * (k0 - 1)) / k1;
    }
    case 'cylinder': {
      const dr = Math.hypot(x, z) - prim.r;
      const dy = Math.abs(y - prim.height / 2) - prim.height / 2;
      return Math.min(Math.max(dr, dy), 0) + Math.hypot(Math.max(dr, 0), Math.max(dy, 0));
    }
    case 'cone': {
      // Cone with its base at y = 0 and tip at y = height (bound, good enough for marching)
      const q = Math.hypot(x, z);
      const k = prim.r / prim.height;
      const side = (q - prim.r * (1 - y / prim.height)) / Math.sqrt(1 + k * k);
      return Math.max(side, -y, y - prim.height);
    }
    case 'roof': {
      // A gable roof: ridge along x, eaves at y = 0, ridge at y = h[1], half depth h[2]
      const [hx, hy, hz] = prim.h;
      const slope = Math.hypot(hy, hz);
      const plane = (Math.abs(z) * hy + y * hz - hy * hz) / slope;
      return Math.max(plane, -y, Math.abs(x) - hx, -(plane + 0.5)); // 0.5 thick shell
    }
  }
  return 1e9;
}

/** Material at a point (0 = air). Objects win over the ground; water fills up to y = 0. */
export function materialAt(x, y, z) {
  for (const prim of PRIMS) if (primDistance([x, y, z], prim) < 0) return prim.mat;
  const h = terrainHeight(x, z);
  if (y < h) return groundMaterial(x, z, h - y, h);
  if (y < WATER_LEVEL) return M.WATER;
  return M.AIR;
}

/** Scene bounds (covers the island and everything on it). */
export const BOUNDS = { min: [-24, -4, -22], max: [24, 14, 22] };

/**
 * Voxelizes the scene at voxel size `step`. Samples each voxel's center.
 * Returns { data, nx, ny, nz, origin, step }; index = x + nx * (y + ny * z).
 * Options: water (fill the sea with WATER voxels), objects (false = just the ground).
 * At step 0.125 this is 384 x 144 x 352 (19M voxels): use a smaller box via `bounds` if needed.
 */
export function voxelize(step = 1, { bounds = BOUNDS, water = true, objects = true } = {}) {
  const [x0, y0, z0] = bounds.min;
  const nx = Math.round((bounds.max[0] - x0) / step);
  const ny = Math.round((bounds.max[1] - y0) / step);
  const nz = Math.round((bounds.max[2] - z0) / step);
  const data = new Uint8Array(nx * ny * nz);
  // Only test the shapes whose bounds reach this column
  const boxes = PRIMS.map((prim) => primBounds(prim));
  for (let k = 0; k < nz; k++) {
    const z = z0 + (k + 0.5) * step;
    for (let i = 0; i < nx; i++) {
      const x = x0 + (i + 0.5) * step;
      const h = terrainHeight(x, z);
      const near = !objects ? [] : PRIMS.filter((_, n) => x >= boxes[n][0] && x <= boxes[n][3] && z >= boxes[n][2] && z <= boxes[n][5]);
      let top = null;
      for (let j = 0; j < ny; j++) {
        const y = y0 + (j + 0.5) * step;
        let mat = 0;
        for (const prim of near) {
          if (primDistance([x, y, z], prim) < 0) { mat = prim.mat; break; }
        }
        if (!mat) {
          if (y < h) {
            if (top === null) top = groundMaterial(x, z, 0, h);
            const depth = h - y;
            mat = depth <= Math.max(0.6, step) ? top : groundMaterial(x, z, depth, h);
          } else if (water && y < WATER_LEVEL) mat = M.WATER;
        }
        data[i + nx * (j + ny * k)] = mat;
      }
    }
  }
  return { data, nx, ny, nz, origin: [x0, y0, z0], step };
}

function primBounds(prim) {
  const [cx, cy, cz] = prim.c;
  let rx, ry, rz;
  if (prim.type === 'box') {
    const ext = prim.rotY ? Math.hypot(prim.h[0], prim.h[2]) : null;
    [rx, ry, rz] = ext ? [ext, prim.h[1], ext] : prim.h;
  } else if (prim.type === 'ellipsoid') [rx, ry, rz] = prim.r;
  else if (prim.type === 'roof') [rx, ry, rz] = [prim.h[0], prim.h[1] * 2, prim.h[2]];
  else return [cx - prim.r - 0.1, cy - 0.1, cz - prim.r - 0.1, cx + prim.r + 0.1, cy + prim.height + 0.1, cz + prim.r + 0.1];
  return [cx - rx - 0.1, cy - ry - 0.1, cz - rz - 0.1, cx + rx + 0.1, cy + ry + 0.1, cz + rz + 0.1];
}

// ---- GLSL ------------------------------------------------------------------------------------

const f = (n) => (Number.isInteger(n) ? `${n}.0` : `${+n.toFixed(5)}`);
const v3 = ([a, b, c]) => `vec3(${f(a)}, ${f(b)}, ${f(c)})`;
const hexToVec3 = (hex) => {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

function primGLSL(prim, i) {
  const q = `p - ${v3(prim.c)}`;
  switch (prim.type) {
    case 'box':
      return prim.rotY
        ? `sdBox(rotY(${q}, ${f(prim.rotY)}), ${v3(prim.h)})`
        : `sdBox(${q}, ${v3(prim.h)})`;
    case 'ellipsoid': return `sdEllipsoid(${q}, ${v3(prim.r)})`;
    case 'cylinder': return `sdCylinderY(${q}, ${f(prim.r)}, ${f(prim.height)})`;
    case 'cone': return `sdConeY(${q}, ${f(prim.r)}, ${f(prim.height)})`;
    case 'roof': return `sdRoof(${q}, ${v3(prim.h)})`;
  }
  throw new Error(`prim ${i}`);
}

function buildGLSL() {
  const pads = PADS.map(([px, pz, hx, hz, py]) =>
    `  { float d = max(abs(x - ${f(px)}) - ${f(hx)}, abs(z - ${f(pz)}) - ${f(hz)}); h = mix(h, ${f(py)}, 1.0 - smoothstep(0.0, 2.2, d)); }`).join('\n');
  const paths = PATH.map(([x1, z1, x2, z2]) => `  d = min(d, sdSeg2(p, vec2(${f(x1)}, ${f(z1)}), vec2(${f(x2)}, ${f(z2)})));`).join('\n');
  // Group the objects so the marcher can skip a whole group when it's far away.
  const groups = new Map();
  PRIMS.forEach((prim, i) => {
    if (!groups.has(prim.group)) groups.set(prim.group, []);
    groups.get(prim.group).push(i);
  });
  let body = '';
  for (const [name, list] of groups) {
    const b = list.map((i) => primBounds(PRIMS[i])).reduce((a, c) => [
      Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.min(a[2], c[2]), Math.max(a[3], c[3]), Math.max(a[4], c[4]), Math.max(a[5], c[5])]);
    const center = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
    const half = [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2];
    body += `  // ${name}\n  { float bd = sdBox(p - ${v3(center)}, ${v3(half)});\n    if (bd > res.x) {} else if (bd > 0.5) { res.x = min(res.x, bd); } else {\n`;
    for (const i of list) body += `      { float d = ${primGLSL(PRIMS[i], i)}; if (d < res.x) res = vec2(d, ${f(PRIMS[i].mat)}); }\n`;
    body += `  } }\n`;
  }
  const colors = Object.entries(MATERIALS).map(([id, m]) => `  if (m < ${f(+id + 0.5)}) return ${v3(hexToVec3(m.color))};`).join('\n');
  return `// ---- generated by art/style-directions/scene.js ----
// Material ids (float): see M in scene.js. GRASS 1, DIRT 2, SAND 3, STONE 4, PATH 5, WATER 6,
// BARK 7, LEAVES 8, PINE 9, PLANK 10, ROOF 11, WALLSTONE 12, WINDOW 13, DOOR 14, SKIN 15,
// SHIRT 16, PANTS 17, HAIR 18, SHOE 19, STEEL 20, GOLD 21, SLIME 22, EYEWHITE 23, EYEBLACK 24,
// GLOW 25, FLOWER_RED 26, FLOWER_YELLOW 27, IRON 28, BRICK 29, CHEEK 30
float sdBox(vec3 p, vec3 b) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0); }
float sdEllipsoid(vec3 p, vec3 r) { float k0 = length(p / r); float k1 = length(p / (r * r)); return k0 * (k0 - 1.0) / max(k1, 1e-6); }
float sdCylinderY(vec3 p, float r, float h) { vec2 d = vec2(length(p.xz) - r, abs(p.y - h * 0.5) - h * 0.5); return min(max(d.x, d.y), 0.0) + length(max(d, 0.0)); }
float sdConeY(vec3 p, float r, float h) { float k = r / h; float side = (length(p.xz) - r * (1.0 - p.y / h)) / sqrt(1.0 + k * k); return max(side, max(-p.y, p.y - h)); }
float sdRoof(vec3 p, vec3 h) { float slope = length(h.yz); float pl = (abs(p.z) * h.y + p.y * h.z - h.y * h.z) / slope; return max(max(pl, -p.y), max(abs(p.x) - h.x, -(pl + 0.5))); }
vec3 rotY(vec3 p, float a) { float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
float sdSeg2(vec2 p, vec2 a, vec2 b) { vec2 pa = p - a, ba = b - a; float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0); return length(pa - ba * t); }

float terrainHeight(vec2 xz) {
  float x = xz.x, z = xz.y;
  float a = atan(z, x);
  float r = length(vec2(x, z * 1.15)) / (19.0 + 1.6 * sin(3.0 * a + 0.5) + 1.0 * sin(5.0 * a + 2.0));
  float h = mix(-3.5, 2.2, 1.0 - smoothstep(0.78, 1.08, r));
  h += (1.0 - smoothstep(0.2, 0.95, r)) * (0.9 * sin(x * 0.27 + 1.0) * cos(z * 0.31) + 0.5 * sin(x * 0.61 + z * 0.43));
  h += 6.5 * exp(-((x + 8.0) * (x + 8.0) + (z + 9.0) * (z + 9.0)) / 38.0);
  h += 1.6 * exp(-((x - 13.0) * (x - 13.0) + (z + 3.0) * (z + 3.0)) / 10.0);
${pads}
  return h;
}

float pathDistance(vec2 p) {
  float d = 1e9;
${paths}
  return d;
}

// Ground material for a point on (or under) the surface; depth = how far below the surface.
float groundMaterial(vec2 xz, float depth) {
  float h = terrainHeight(xz);
  if (h < 0.7) return depth < 1.5 ? 3.0 : 4.0;
  float slope = length(vec2(terrainHeight(xz + vec2(0.5, 0.0)) - h, terrainHeight(xz + vec2(0.0, 0.5)) - h)) / 0.5;
  if (slope > 1.25) return 4.0;
  if (depth < 0.6) return pathDistance(xz) < 0.85 ? 5.0 : 1.0;
  return depth < 2.5 ? 2.0 : 4.0;
}

// Objects only (no ground, no water): vec2(distance, material)
vec2 mapObjects(vec3 p) {
  vec2 res = vec2(1e9, 0.0);
${body}  return res;
}

// Ground: an approximate distance (heightfield, scaled down so marching stays safe).
// Its material is -1: call hitMaterial() once you've hit something to get the real one.
vec2 mapGround(vec3 p) {
  return vec2((p.y - terrainHeight(p.xz)) * 0.55, -1.0);
}

float hitMaterial(vec3 p, float m) { return m < 0.0 ? groundMaterial(p.xz, max(terrainHeight(p.xz) - p.y, 0.0)) : m; }

// Everything except water. Water is the plane y = 0: handle it in the shader.
// Returns vec2(distance, material); material -1 = ground (see hitMaterial).
vec2 mapScene(vec3 p) {
  vec2 a = mapGround(p);
  vec2 b = mapObjects(p);
  return a.x < b.x ? a : b;
}

vec3 matColor(float m) {
${colors}
  return vec3(1.0, 0.0, 1.0);
}
// ---- end generated ----
`;
}

export const GLSL = buildGLSL();
