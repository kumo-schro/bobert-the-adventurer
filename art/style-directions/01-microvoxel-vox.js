// Fast, detailed voxelizer for the micro-voxel pages (01-microvoxel, and 04-pathtraced reuses it).
//
// scene.voxelize() samples every cell of BOUNDS against every nearby shape, which is slow at
// step 0.125 (19M cells). This one works per column for the ground (one terrainHeight and one
// groundMaterial call per column) and per shape bounding box for the objects, then sculpts the
// small stuff that only exists at this size:
//   grass blades and tufts, flowers (stem + petal cross), cobbles on the path, plank grooves and
//   stone-course mortar on the cottage, overlapping roof shingles, bark grooves, lumpy leaf
//   clusters, jagged pine skirts, knobbly rocks.
// Shapes thinner than a voxel (eyes, window mullion, door handle, sword) are inflated to one voxel
// and drawn last so they stay visible.
import { M, PRIMS, FLOWERS, TUFTS, BOUNDS, terrainHeight, groundMaterial, primDistance } from './scene.js';

// Extra material ids used only by these pages.
export const X = { BLADE: 31, BLADE_TIP: 32, STEM: 33, GAP: 34, PETAL_WHITE: 35, MOSS: 36 };
export const EXTRA_COLORS = {
  [X.BLADE]: '#57b23c',
  [X.BLADE_TIP]: '#a6d84e',
  [X.STEM]: '#3c8a2c',
  [X.GAP]: '#6e6150',
  [X.PETAL_WHITE]: '#fff6e2',
  [X.MOSS]: '#6f9c3a',
};

export function hash3(x, y, z) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(z | 0, 1274126177)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

const fade = (t) => t * t * (3 - 2 * t);
/** Smooth 3D value noise, 0..1. */
export function noise3(x, y, z) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const l = (a, b, t) => a + (b - a) * t;
  const h = (dx, dy, dz) => hash3(ix + dx, iy + dy, iz + dz);
  return l(
    l(l(h(0, 0, 0), h(1, 0, 0), fx), l(h(0, 1, 0), h(1, 1, 0), fx), fy),
    l(l(h(0, 0, 1), h(1, 0, 1), fx), l(h(0, 1, 1), h(1, 1, 1), fx), fy),
    fz,
  );
}
export const fbm3 = (x, y, z) => 0.55 * noise3(x, y, z) + 0.3 * noise3(x * 2.1 + 5.2, y * 2.1, z * 2.1) + 0.15 * noise3(x * 4.3, y * 4.3 + 1.7, z * 4.3);

/** Cobble cells on the path: { id, edge } (edge = distance to the cell border, roughly). */
export function cobble(x, z, size = 0.42) {
  const gx = x / size, gz = z / size;
  const ix = Math.floor(gx), iz = Math.floor(gz);
  let d1 = 9, d2 = 9, id = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      const cx = ix + a, cz = iz + b;
      const px = cx + 0.15 + 0.7 * hash3(cx, cz, 11), pz = cz + 0.15 + 0.7 * hash3(cx, cz, 23);
      const d = Math.hypot(gx - px, gz - pz);
      if (d < d1) { d2 = d1; d1 = d; id = hash3(cx, cz, 5); } else if (d < d2) d2 = d;
    }
  }
  return { id, edge: (d2 - d1) * size };
}

// Same as scene.js's (not exported there).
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

/**
 * Builds the detailed voxel grid. Returns { data, nx, ny, nz, origin, step, top } where
 * index = x + nx * (y + ny * z) (same layout as scene.voxelize) and top[i + nx * k] is the ground's
 * top voxel j per column. Water is not stored (draw it as a plane at y = 0).
 * options: detail (sculpt the small stuff, default true), bounds.
 */
export function buildVoxels(step = 0.125, { detail = true, bounds = BOUNDS } = {}) {
  const t0 = performance.now();
  const [x0, y0, z0] = bounds.min;
  const nx = Math.round((bounds.max[0] - x0) / step);
  const ny = Math.round((bounds.max[1] - y0) / step);
  const nz = Math.round((bounds.max[2] - z0) / step);
  const data = new Uint8Array(nx * ny * nz);
  const top = new Int16Array(nx * nz).fill(-1);
  const I = (i, j, k) => i + nx * (j + ny * k);
  const cx = (i) => x0 + (i + 0.5) * step, cy = (j) => y0 + (j + 0.5) * step, cz = (k) => z0 + (k + 0.5) * step;

  // ---- ground, per column
  for (let k = 0; k < nz; k++) {
    const z = cz(k);
    for (let i = 0; i < nx; i++) {
      const x = cx(i);
      const h = terrainHeight(x, z);
      const jt = Math.min(ny - 1, Math.ceil((h - y0) / step - 0.5) - 1); // last j with center < h
      if (jt < 0) continue;
      top[i + nx * k] = jt;
      const topMat = groundMaterial(x, z, 0, h);
      for (let j = 0; j <= jt; j++) {
        const depth = h - cy(j);
        let m;
        if (depth <= Math.max(0.6, step)) m = topMat;
        else if (topMat === M.SAND || h < 0.7) m = depth < 1.5 ? M.SAND : M.STONE;
        else if (topMat === M.STONE) m = M.STONE;
        else m = depth < 2.5 ? M.DIRT : M.STONE;
        data[I(i, j, k)] = m;
      }
    }
  }

  // ---- objects: first shape in PRIMS wins, so fill in reverse and overwrite. Thin ones last.
  const thin = (p) => p.type === 'box' && Math.min(...p.h) < step * 0.6;
  // Eyes go last too: in PRIMS the slime's body comes before its eyes, so "first shape wins" would
  // swallow them. Among these small details the later one wins (mullion over window, handle over
  // door, pupil over eye white).
  const late = (p) => thin(p) || p.mat === M.EYEWHITE || p.mat === M.EYEBLACK;
  const order = [...PRIMS.filter((p) => !late(p)).reverse(), ...PRIMS.filter(late)];
  const roofPrim = PRIMS.find((p) => p.type === 'roof');
  const housePlank = PRIMS.find((p) => p.mat === M.PLANK);
  const houseBase = PRIMS.find((p) => p.mat === M.WALLSTONE);
  for (const prim0 of order) {
    let prim = prim0;
    if (thin(prim)) prim = { ...prim, h: prim.h.map((v) => Math.max(v, step * 0.6)) };
    const b = primBounds(prim);
    const pad = detail ? (prim.mat === M.LEAVES ? 0.7 : prim.mat === M.STONE || prim.mat === M.PINE ? 0.35 : prim.type === 'roof' ? 0.3 : 0) : 0;
    const i0 = Math.max(0, Math.floor((b[0] - pad - x0) / step)), i1 = Math.min(nx - 1, Math.ceil((b[3] + pad - x0) / step));
    const j0 = Math.max(0, Math.floor((b[1] - pad - y0) / step)), j1 = Math.min(ny - 1, Math.ceil((b[4] + pad - y0) / step));
    const k0 = Math.max(0, Math.floor((b[2] - pad - z0) / step)), k1 = Math.min(nz - 1, Math.ceil((b[5] + pad - z0) / step));
    const p = [0, 0, 0];
    for (let k = k0; k <= k1; k++) {
      p[2] = cz(k);
      for (let j = j0; j <= j1; j++) {
        p[1] = cy(j);
        for (let i = i0; i <= i1; i++) {
          p[0] = cx(i);
          let d = primDistance(p, prim);
          if (detail) d = sculpt(prim0, d, p, step);
          if (d < 0) data[I(i, j, k)] = prim.mat;
        }
      }
    }
  }

  if (detail) {
    // Roof shingles: an extra, patterned layer just outside the roof's slopes.
    {
      const [hx, hy, hz] = roofPrim.h;
      const slope = Math.hypot(hy, hz);
      const b = primBounds(roofPrim);
      for (let k = Math.floor((b[2] - 0.4 - z0) / step); k <= Math.ceil((b[5] + 0.4 - z0) / step); k++) {
        for (let j = Math.floor((b[1] - y0) / step); j <= Math.ceil((b[4] - y0) / step); j++) {
          for (let i = Math.floor((b[0] - 0.4 - x0) / step); i <= Math.ceil((b[3] + 0.4 - x0) / step); i++) {
            const lx = cx(i) - roofPrim.c[0], ly = cy(j) - roofPrim.c[1], lz = cz(k) - roofPrim.c[2];
            const pl = (Math.abs(lz) * hy + ly * hz - hy * hz) / slope;
            if (pl < 0 || pl >= step * 1.05 || ly < -0.08 || Math.abs(lx) > hx + 0.06) continue;
            const s = (Math.abs(lz) / hz) * slope;
            const { lip, gap } = shingle(lx, s);
            if (lip && !gap && !data[I(i, j, k)]) data[I(i, j, k)] = M.ROOF;
          }
        }
      }
    }

    // Path cobbles: raise each cobble one voxel, sink the joints.
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const jt = top[i + nx * k];
        if (jt < 0 || data[I(i, jt, k)] !== M.PATH || jt + 1 >= ny || data[I(i, jt + 1, k)]) continue;
        const { edge } = cobble(cx(i), cz(k));
        if (edge > 0.075) data[I(i, jt + 1, k)] = M.PATH;
        else data[I(i, jt, k)] = X.GAP;
      }
    }

    // Grass blades everywhere, thicker in the tufts.
    const tuftAt = new Float32Array(nx * nz);
    for (const t of TUFTS) {
      const ti = Math.floor((t.x - x0) / step), tk = Math.floor((t.z - z0) / step);
      for (let a = -3; a <= 3; a++) for (let c = -3; c <= 3; c++) {
        const r = Math.hypot(a, c) * step;
        if (r < 0.38 && ti + a >= 0 && ti + a < nx && tk + c >= 0 && tk + c < nz) tuftAt[ti + a + nx * (tk + c)] = Math.max(tuftAt[ti + a + nx * (tk + c)], 1 - r / 0.38);
      }
    }
    for (let k = 0; k < nz; k++) {
      for (let i = 0; i < nx; i++) {
        const jt = top[i + nx * k];
        if (jt < 0 || data[I(i, jt, k)] !== M.GRASS) continue;
        const tuft = tuftAt[i + nx * k];
        const r = hash3(i, k, 77);
        const n = noise3(cx(i) * 0.45, 0, cz(k) * 0.45);
        const meadow = Math.min(1, Math.max(0, (n - 0.56) / 0.3)); // patches of longer grass
        let hgt = 0;
        if (tuft > 0 && r < 0.7) hgt = 2 + Math.floor(hash3(i, k, 5) * (2 + 3 * tuft));
        else if (r < 0.02 + 0.22 * meadow * meadow) hgt = 1 + Math.floor(hash3(i, k, 9) * (1.3 + 2.4 * meadow));
        for (let n = 1; n <= hgt; n++) {
          if (jt + n >= ny || data[I(i, jt + n, k)]) break;
          data[I(i, jt + n, k)] = n === hgt && hgt > 1 ? X.BLADE_TIP : X.BLADE;
        }
      }
    }

    // Flowers: a stem, a petal cross and a bright middle.
    FLOWERS.forEach((f, n) => {
      const i = Math.floor((f.x - x0) / step), k = Math.floor((f.z - z0) / step);
      const jt = top[i + nx * k];
      if (jt < 0) return;
      const stem = 3 + Math.floor(hash3(n, 1, 2) * 2);
      for (let s = 1; s <= stem; s++) data[I(i, jt + s, k)] = X.STEM;
      // a leaf
      data[I(i + 1, jt + 2, k)] = X.STEM;
      const jh = jt + stem + 1;
      const petal = f.mat;
      data[I(i, jh, k)] = petal === M.FLOWER_RED ? M.FLOWER_YELLOW : X.PETAL_WHITE;
      for (const [a, c] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) data[I(i + a, jh, k + c)] = petal;
      if (hash3(n, 3, 4) < 0.5) for (const [a, c] of [[1, 1], [-1, -1], [1, -1], [-1, 1]]) data[I(i + a, jh, k + c)] = petal;
      data[I(i, jh + 1, k)] = petal;
    });

    // Moss on the tops of rocks and the cottage's stone course.
    for (let k = 1; k < nz - 1; k++) {
      for (let j = 1; j < ny - 1; j++) {
        for (let i = 1; i < nx - 1; i++) {
          const m = data[I(i, j, k)];
          if ((m !== M.STONE && m !== M.WALLSTONE) || data[I(i, j + 1, k)]) continue;
          if (m === M.STONE && top[i + nx * k] === j) continue; // not cliffs and sea floor
          if (noise3(cx(i) * 2.2, cy(j) * 2.2, cz(k) * 2.2) > 0.58) data[I(i, j, k)] = X.MOSS;
        }
      }
    }
  }
  return { data, nx, ny, nz, origin: [x0, y0, z0], step, top, ms: performance.now() - t0 };

  // ---- sculpting: tweak a shape's distance at a point
  function sculpt(prim, d, p, s) {
    const [x, y, z] = p;
    if (prim.mat === M.LEAVES && prim.type === 'ellipsoid') {
      // lumpy clusters with a few holes
      return d + 0.55 * (fbm3(x * 1.4, y * 1.4, z * 1.4) - 0.5) + 0.22 * (noise3(x * 4.5, y * 4.5, z * 4.5) - 0.5);
    }
    if (prim.mat === M.STONE && prim.type === 'ellipsoid') {
      return d + 0.32 * (fbm3(x * 1.8 + 3, y * 1.8, z * 1.8) - 0.5);
    }
    if (prim.mat === M.PINE && prim.type === 'cone') {
      const lx = x - prim.c[0], ly = y - prim.c[1], lz = z - prim.c[2];
      if (ly < -0.25 || ly > prim.height) return 1;
      const a = Math.atan2(lz, lx);
      const teeth = Math.abs(((a / (2 * Math.PI)) * 13 + ly * 0.35 + 10) % 1 - 0.5) * 2; // 0..1 zigzag
      const droop = Math.max(0, ly) / prim.height;
      const rr = prim.r * (1 - droop) * (0.8 + 0.28 * teeth) + 0.18 * (noise3(x * 3, y * 3, z * 3) - 0.5);
      const skirt = ly < 0 ? (ly > -0.25 * teeth ? 0 : 1) : 0; // the teeth hang down a little
      return skirt ? 1 : Math.hypot(lx, lz) - rr;
    }
    if (prim.mat === M.BARK && prim.type === 'cylinder' && d > -s * 1.2 && d < 0) {
      const a = Math.atan2(z - prim.c[2], x - prim.c[0]);
      const f = ((a / (2 * Math.PI)) * (prim.r > 0.4 ? 12 : 7) + 0.35 * noise3(0, y * 1.2, 0) + 10) % 1;
      return f < 0.22 ? 1 : d;
    }
    if (prim === housePlank && d > -s && d < 0) {
      const ly = y - (prim.c[1] - prim.h[1]);
      if (ly < 2.3 && ((ly / 0.375) % 1) < 0.3) return 1; // a groove between boards
      return d;
    }
    if (prim === houseBase && d > -s && d < 0) {
      const ly = y - (prim.c[1] - prim.h[1]);
      const row = Math.floor(ly / 0.27);
      if ((ly / 0.27) % 1 < 0.34) return 1; // mortar course
      const along = Math.abs(z - prim.c[2]) > prim.h[2] - s * 1.5 ? x : z;
      if (((along / 0.55 + row * 0.5 + 10) % 1) < 0.2) return 1; // mortar joint
      return d;
    }
    return d;
  }
}

/** Roof shingle pattern at (x along the ridge, s = distance down the slope). */
export function shingle(x, s) {
  const rowH = 0.42;
  const row = Math.floor(s / rowH);
  const f = s / rowH - row;
  const u = (x + (row % 2) * 0.27 + 10) / 0.54;
  const col = Math.floor(u);
  return { row, col, lip: f > 0.4, gap: u - col < 0.12, f };
}
