import * as THREE from 'three';
import { KIND, CELLS } from './micro.js';

// The near half of the micro-voxels (core/micro.js is the shader half): real little voxels on the
// surfaces close to the camera. Grass blades and flowers on the grass, raised cobbles and stones in
// walls, overlapping shingles on roofs, lumpy leaf clusters, bark ridges, pebbles.
//
// VoxelBuilder registers the visible faces of everything it builds (in the mesh's own space). The
// faces are bucketed into CELL x CELL patches; each frame (from Game.render) patches near the
// camera get built (a few milliseconds' worth per frame, everything at once after a jump) and far
// ones are thrown away, so only a ring around you ever holds detail. Each patch is one
// InstancedMesh of little boxes, a child of the mesh it decorates: it moves, hides and turns
// see-through with it, and uses its material (so the shader's micro-voxels, the day and night and
// the leaves fading out of the camera's way all apply).
//
// It's only looks: nothing here collides, casts a shadow or can be clicked.

const CELL = 16; // patch size, in blocks
const LOD_NEAR = 30; // full detail closer than this...
const LOD_FAR = 58; // ...thinner detail up to this, none beyond
const HYSTERESIS = 5;
const BUDGET_MS = 3; // building time per frame (unless the camera jumped)
const S = 1 / CELLS; // one little voxel

// How far each kind of surface gets detail (blocks), and which faces: 'top' or 'all' or 'sides'.
const DETAIL = {
  [KIND.grass]: { reach: LOD_FAR, faces: 'top' },
  [KIND.dirt]: { reach: 40, faces: 'top' },
  [KIND.sand]: { reach: 36, faces: 'top' },
  [KIND.cobble]: { reach: 48, faces: 'top' },
  [KIND.brick]: { reach: 48, faces: 'sides' },
  [KIND.rock]: { reach: 44, faces: 'all' },
  [KIND.basalt]: { reach: 44, faces: 'all' },
  [KIND.roofX]: { reach: 64, faces: 'top' },
  [KIND.roofZ]: { reach: 64, faces: 'top' },
  [KIND.leaf]: { reach: LOD_FAR, faces: 'all' },
  [KIND.bark]: { reach: 44, faces: 'sides' },
};
export const hasDetail = (kind) => DETAIL[kind] !== undefined;
/** Does this face of a box of this kind get detail? (axis 0 x, 1 y, 2 z; side +1 / -1) */
export function wantsDetail(kind, axis, side) {
  const which = DETAIL[kind]?.faces;
  if (which === 'all') return true;
  if (which === 'top') return axis === 1 && side > 0;
  return which === 'sides' && axis !== 1;
}

// A face record: center (3), axis, side, size along u, size along v, color (3), kind, item's open
// sides (bits as in VoxelBuilder's FACES), seed.
export const FACE_STRIDE = 13;

// u and v directions of a face on each axis (as in VoxelBuilder)
const OTHER = [
  [1, 2],
  [2, 0],
  [0, 1],
];

// --- Deterministic randomness, so a patch built again looks the same ---------------------------
function hash(a, b, c) {
  let h = Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
// The shader's hash (micro.js microH: pcg3d), so near cobbles line up with the far pattern.
function microH(x, y, z) {
  let a = (x + 4096) >>> 0;
  let b = (y + 4096) >>> 0;
  let c = (z + 4096) >>> 0;
  a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
  b = (Math.imul(b, 1664525) + 1013904223) >>> 0;
  c = (Math.imul(c, 1664525) + 1013904223) >>> 0;
  a = (a + Math.imul(b, c)) >>> 0;
  b = (b + Math.imul(c, a)) >>> 0;
  c = (c + Math.imul(a, b)) >>> 0;
  a ^= a >>> 16;
  b ^= b >>> 16;
  c ^= c >>> 16;
  a = (a + Math.imul(b, c)) >>> 0;
  return (a & 0xffffff) / 16777216;
}
function cobbleJoint(x, row) {
  const hx = microH(x, row, 91);
  for (let d = -2; d <= 2; d++) if (d !== 0 && microH(x + d, row, 91) <= hx) return false;
  return true;
}

class Rng {
  constructor(seed) {
    this.s = (seed >>> 0) || 1;
  }
  next() {
    let t = (this.s = (this.s + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  int(n) {
    return Math.floor(this.next() * n);
  }
}

// --- The little box every detail is made of: 1x1x1 standing on y = 0, without a bottom, darker
// at its foot (the shade where it meets the surface).
const detailBox = (() => {
  const g = new THREE.BoxGeometry(1, 1, 1);
  g.translate(0, 0.5, 0);
  // BoxGeometry face order: +x, -x, +y, -y, +z, -z (6 indices each): drop -y
  const index = Array.from(g.index.array);
  g.setIndex([...index.slice(0, 18), ...index.slice(24)]);
  g.deleteAttribute('uv');
  const pos = g.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) colors.fill(0.6 + 0.4 * pos.getY(i), i * 3, i * 3 + 3);
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return g;
})();

const noRaycast = () => {};

// --- Writing boxes ----------------------------------------------------------------------------

class BoxWriter {
  constructor() {
    this.cap = 4096;
    this.n = 0;
    this.m = new Float32Array(this.cap * 16);
    this.c = new Float32Array(this.cap * 3);
    this.k = new Uint8Array(this.cap);
  }
  reset() {
    this.n = 0;
  }
  grow() {
    this.cap *= 2;
    const m = new Float32Array(this.cap * 16);
    m.set(this.m);
    this.m = m;
    const c = new Float32Array(this.cap * 3);
    c.set(this.c);
    this.c = c;
    const k = new Uint8Array(this.cap);
    k.set(this.k);
    this.k = k;
  }
  /**
   * A box standing on a face: f = the face frame (origin, U, V, N unit vectors), (u, v) its
   * middle on the face, (wu, wv) its size along U and V, h how far it sticks out (from `lift`).
   */
  box(f, u, v, wu, wv, h, lift, r, g, b, kind) {
    if (this.n === this.cap) this.grow();
    const o = this.n * 16;
    const m = this.m;
    const U = f.U;
    const N = f.N;
    const Z = f.Z;
    m[o] = U[0] * wu;
    m[o + 1] = U[1] * wu;
    m[o + 2] = U[2] * wu;
    m[o + 3] = 0;
    m[o + 4] = N[0] * h;
    m[o + 5] = N[1] * h;
    m[o + 6] = N[2] * h;
    m[o + 7] = 0;
    m[o + 8] = Z[0] * wv;
    m[o + 9] = Z[1] * wv;
    m[o + 10] = Z[2] * wv;
    m[o + 11] = 0;
    m[o + 12] = f.o[0] + U[0] * u + f.V[0] * v + N[0] * lift;
    m[o + 13] = f.o[1] + U[1] * u + f.V[1] * v + N[1] * lift;
    m[o + 14] = f.o[2] + U[2] * u + f.V[2] * v + N[2] * lift;
    m[o + 15] = 1;
    const c = this.n * 3;
    this.c[c] = r;
    this.c[c + 1] = g;
    this.c[c + 2] = b;
    this.k[this.n] = kind;
    this.n++;
  }
}

const writer = new BoxWriter();

// A face's frame: o = its lowest corner (u = 0, v = 0) on the face plane; U, V along it; N out;
// Z = U x N (the box's depth axis, so boxes keep a right-handed basis).
const frame = { o: [0, 0, 0], U: [0, 0, 0], V: [0, 0, 0], N: [0, 0, 0], Z: [0, 0, 0] };
function setFrame(faces, i) {
  const axis = faces[i + 3];
  const side = faces[i + 4];
  const [a, b] = OTHER[axis];
  frame.U.fill(0);
  frame.V.fill(0);
  frame.N.fill(0);
  frame.U[a] = 1;
  frame.V[b] = 1;
  frame.N[axis] = side;
  // Z = U x N
  const U = frame.U;
  const N = frame.N;
  frame.Z[0] = U[1] * N[2] - U[2] * N[1];
  frame.Z[1] = U[2] * N[0] - U[0] * N[2];
  frame.Z[2] = U[0] * N[1] - U[1] * N[0];
  frame.o[0] = faces[i];
  frame.o[1] = faces[i + 1];
  frame.o[2] = faces[i + 2];
  frame.o[a] -= faces[i + 5] / 2;
  frame.o[b] -= faces[i + 6] / 2;
  return frame;
}

// --- What grows on each kind of surface ---------------------------------------------------------

const FLOWER_COLORS = [
  [1, 0.12, 0.2],
  [1, 0.75, 0.05],
  [1, 0.42, 0.62],
  [0.55, 0.3, 1],
  [1, 1, 1],
  [1, 0.4, 0.08],
];

/**
 * The tile layout the shader uses for bricks and cobbles (micro.js microTiles: tiles w wide and
 * rowH tall, every other row shifted, a one-cell joint at the start of each), as a list of
 * stones on a face: [u0, v0, u1, v1] in cells, clipped to the face.
 */
function tiles(cu0, cv0, cu1, cv1, w, rowH, shift, out) {
  out.length = 0;
  for (let row = Math.floor(cv0 / rowH); row * rowH < cv1; row++) {
    const off = (((row % 2) + 2) % 2) * shift;
    const v0 = Math.max(cv0, row * rowH + 1);
    const v1 = Math.min(cv1, row * rowH + rowH);
    if (v1 <= v0) continue;
    for (let t = Math.floor((cu0 + off) / w); t * w - off < cu1; t++) {
      const u0 = Math.max(cu0, t * w - off + 1);
      const u1 = Math.min(cu1, t * w - off + w);
      if (u1 > u0) out.push(u0, v0, u1, v1, row, t);
    }
  }
  return out;
}
const _tiles = [];

function detailFace(faces, i, lod, cover, toWorld) {
  const kind = faces[i + 10];
  const f = setFrame(faces, i);
  const su = faces[i + 5];
  const sv = faces[i + 6];
  const r = faces[i + 7];
  const g = faces[i + 8];
  const b = faces[i + 9];
  const seed = faces[i + 12];
  const rng = new Rng(seed * 7919 + lod);
  const area = su * sv;
  const near = lod === 0;
  const top = faces[i + 3] === 1 && faces[i + 4] > 0;

  switch (kind) {
    case KIND.grass: {
      if (!top) return;
      const nu = Math.round(su * CELLS);
      const nv = Math.round(sv * CELLS);
      const count = Math.round(area * (near ? 18 : 7));
      // something standing on this grass (a path, a floor, a fence...)? then no blades poke through
      if (cover && cover(toWorld, f.o, su, sv)) return;
      for (let n = 0; n < count; n++) {
        const cu = rng.int(nu);
        const cv = rng.int(nv);
        const roll = rng.next();
        const cells = 1 + (roll > 0.55 ? 1 : 0) + (roll > 0.88 ? 1 : 0) + (roll > 0.97 ? 1 : 0);
        const shade = 0.86 + 0.28 * rng.next();
        const sun = rng.next() > 0.88;
        const k = sun ? 1.12 : 1;
        writer.box(f, (cu + 0.5) * S, (cv + 0.5) * S, S, S, cells * S, 0, r * shade * k, g * shade * k, b * shade * (sun ? 0.7 : 1), KIND.detail);
      }
      if (near && rng.next() < 0.045 * area) {
        // a little flower: a stem and a cross of petals around a yellow middle
        const cu = 1 + rng.int(nu - 2);
        const cv = 1 + rng.int(nv - 2);
        const stem = 2 + rng.int(2);
        const [pr, pg, pb] = FLOWER_COLORS[rng.int(FLOWER_COLORS.length)];
        const u = (cu + 0.5) * S;
        const v = (cv + 0.5) * S;
        writer.box(f, u, v, S, S, stem * S, 0, r * 0.8, g * 0.8, b * 0.8, KIND.detail);
        const y = stem * S;
        for (const [du, dv] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) writer.box(f, u + du * S, v + dv * S, S, S, S, y, pr, pg, pb, KIND.detail);
        writer.box(f, u, v, S, S, S * 1.3, y, 1, 0.8, 0.1, KIND.detail);
      }
      return;
    }
    case KIND.cobble: {
      if (!top) return;
      // the cobbles of the shader's pattern (rows 5 deep with a joint, uneven lengths), each a
      // little dome of two steps; a face builds the ones that start on it
      const x0 = Math.round(f.o[0] * CELLS);
      const z0 = Math.round(f.o[2] * CELLS);
      const x1 = x0 + Math.round(sv * CELLS); // top faces: U = z, V = x
      const z1 = z0 + Math.round(su * CELLS);
      for (let row = Math.floor(z0 / 5); row * 5 < z1; row++) {
        if (row * 5 < z0) continue; // starts on the face before
        for (let x = x0 - 1; x < x1; x++) {
          if (!cobbleJoint(x, row) || x + 1 < x0) continue;
          let e = x + 1;
          while (e < x + 9 && !cobbleJoint(e, row)) e++;
          const w = e - x - 1;
          if (w <= 0) continue;
          const cu = (row * 5 + 3 - z0) * S; // rows 1..4 of the 5
          const cv = ((x + 1 + e) / 2 - x0) * S;
          const h = 0.04 + 0.06 * microH(x, row, 94);
          // the shader colors and domes its top just like the far pattern (same stone, same tint)
          writer.box(f, cu, cv, 4 * S, w * S, h, 0, r, g, b, KIND.cobble);
        }
      }
      return;
    }
    case KIND.brick: {
      // the stones of the shader's pattern, standing a little proud of their joints
      const a = OTHER[faces[i + 3]];
      const cu0 = Math.round(f.o[a[0]] * CELLS);
      const cv0 = Math.round(f.o[a[1]] * CELLS);
      // across = the horizontal one of U/V, up = y
      const swap = a[0] === 1; // x faces: U = y, V = z -> across is V
      const [au0, av0, an, bn] = swap ? [cv0, cu0, Math.round(sv * CELLS), Math.round(su * CELLS)] : [cu0, cv0, Math.round(su * CELLS), Math.round(sv * CELLS)];
      tiles(au0, av0, au0 + an, av0 + bn, 4, 4, 2, _tiles);
      for (let t = 0; t < _tiles.length; t += 6) {
        const [u0, v0, u1, v1, row, col] = _tiles.slice(t, t + 6);
        const hs = hash(row, col, kind * 31 + faces[i + 3] * 7 + faces[i + 4]);
        const h = 0.035 + 0.05 * hs;
        const shade = 0.84 + 0.3 * hash(col, row, 5);
        const cu = ((u0 + u1) / 2 - au0) * S;
        const cv = ((v0 + v1) / 2 - av0) * S;
        const wu = (u1 - u0) * S;
        const wv = (v1 - v0) * S;
        if (swap) writer.box(f, cv, cu, wv, wu, h, 0, r * shade, g * shade, b * shade, KIND.detail);
        else writer.box(f, cu, cv, wu, wv, h, 0, r * shade, g * shade, b * shade, KIND.detail);
      }
      return;
    }
    case KIND.rock:
    case KIND.basalt: {
      // knobbly stones sticking out here and there (and moss on top)
      const count = Math.max(1, Math.round(area * (near ? 2.2 : 1)));
      for (let n = 0; n < count && n < 24; n++) {
        const w = (2 + rng.int(3)) * S;
        const d = (2 + rng.int(2)) * S;
        if (w > su || d > sv) continue;
        const u = w / 2 + Math.floor(rng.next() * (su - w) * CELLS) * S;
        const v = d / 2 + Math.floor(rng.next() * (sv - d) * CELLS) * S;
        const shade = 0.82 + 0.3 * rng.next();
        const mossy = kind === KIND.rock && top && rng.next() < 0.45;
        const [mr, mg, mb] = mossy ? [0.09 * shade, 0.2 * shade, 0.04 * shade] : [r * shade, g * shade, b * shade];
        writer.box(f, u, v, w, d, S * (1 + rng.int(2)) * 0.6, 0, mr, mg, mb, KIND.detail);
      }
      return;
    }
    case KIND.roofX:
    case KIND.roofZ: {
      if (!top) return;
      // a row of tiles along the ridge every two little voxels, each overlapping the next one down
      const alongX = kind === KIND.roofX;
      // U = z, V = x on top faces (OTHER[1] = [2, 0])
      const rowsAlongU = !alongX; // rows run along z
      const nRow = Math.round((rowsAlongU ? sv : su) * CELLS);
      const nAlong = Math.round((rowsAlongU ? su : sv) * CELLS);
      const a0 = Math.round(f.o[rowsAlongU ? 2 : 0] * CELLS);
      const r0 = Math.round(f.o[rowsAlongU ? 0 : 2] * CELLS);
      for (let rr = 0; rr < nRow; rr += 2) {
        const row = Math.floor((r0 + rr) / 2);
        const off = (row & 1) * 1;
        for (let t = Math.floor((a0 + off) / 3); (t * 3 - off) < a0 + nAlong; t++) {
          const s0 = Math.max(a0, t * 3 - off + 1) - a0;
          const s1 = Math.min(a0 + nAlong, t * 3 - off + 3) - a0;
          if (s1 <= s0) continue;
          const shade = 0.82 + 0.3 * hash(row, t, 23);
          const along = ((s0 + s1) / 2) * S;
          const len = (s1 - s0) * S;
          const across = (rr + 1) * S;
          const thick = 0.07 + 0.02 * hash(t, row, 3);
          if (rowsAlongU) writer.box(f, along, across, len, 2 * S, thick, 0, r * shade, g * shade, b * shade, KIND.detail);
          else writer.box(f, across, along, 2 * S, len, thick, 0, r * shade, g * shade, b * shade, KIND.detail);
        }
      }
      // the lip of the step below: an overhanging edge of tiles
      const open = faces[i + 11];
      const sides = alongX ? [[4, 0, 1], [5, 0, -1]] : [[0, 1, 0], [1, -1, 0]]; // face bit, direction in (x, z)
      for (const [bit, dx, dz] of sides) {
        if (!(open & (1 << bit))) continue;
        // in frame terms: U = z, V = x
        const du = dz;
        const dv = dx;
        const cu = su / 2 + (du * (su + S)) / 2;
        const cv = sv / 2 + (dv * (sv + S)) / 2;
        const wu = du ? S * 1.5 : su + S;
        const wv = dv ? S * 1.5 : sv + S;
        writer.box(f, cu, cv, wu, wv, 0.09, -0.02, r * 0.85, g * 0.85, b * 0.85, KIND.detail);
      }
      return;
    }
    case KIND.leaf: {
      // lumpy clusters of leaves sticking out of the canopy
      const count = Math.round(area * (near ? 7 : 3));
      for (let n = 0; n < count && n < 64; n++) {
        const w = (1 + rng.int(2)) * S;
        const d = (1 + rng.int(2)) * S;
        const u = w / 2 + Math.floor(rng.next() * (su - w + 1e-6) * CELLS) * S;
        const v = d / 2 + Math.floor(rng.next() * (sv - d + 1e-6) * CELLS) * S;
        const roll = rng.next();
        const shade = 0.72 + 0.5 * rng.next();
        const spark = roll > 0.9;
        writer.box(f, u, v, w, d, S * (1 + rng.int(2)), 0, r * shade * (spark ? 1.15 : 1), g * shade * (spark ? 1.25 : 1), b * shade * (spark ? 0.8 : 1), KIND.leaf);
      }
      return;
    }
    case KIND.bark: {
      if (faces[i + 3] === 1) return;
      // ridges running up the trunk
      const across = faces[i + 3] === 0 ? sv : su; // x faces: U = y (up), V = z
      const upIsU = faces[i + 3] === 0;
      const height = upIsU ? su : sv;
      const n = Math.round(across * CELLS);
      for (let c = 0; c < n; c++) {
        if (hash(Math.round((upIsU ? f.o[2] : f.o[0]) * CELLS) + c, faces[i + 3], faces[i + 4] * 3) > 0.42) continue;
        const shade = 0.85 + 0.25 * rng.next();
        const ac = (c + 0.5) * S;
        // broken into lengths
        let y = 0;
        while (y < height - 1e-6) {
          const len = Math.min(height - y, (2 + rng.int(6)) * S);
          if (rng.next() < 0.8) {
            if (upIsU) writer.box(f, y + len / 2, ac, len, S, 0.06, 0, r * shade, g * shade, b * shade, KIND.detail);
            else writer.box(f, ac, y + len / 2, S, len, 0.06, 0, r * shade, g * shade, b * shade, KIND.detail);
          }
          y += len + S;
        }
      }
      return;
    }
    case KIND.dirt:
    case KIND.sand: {
      if (!top) return;
      const count = kind === KIND.dirt ? Math.round(area * (near ? 3 : 1)) : rng.next() < 0.35 * area ? 1 : 0;
      for (let n = 0; n < count; n++) {
        const u = (Math.floor(rng.next() * su * CELLS) + 0.5) * S;
        const v = (Math.floor(rng.next() * sv * CELLS) + 0.5) * S;
        const shade = kind === KIND.dirt ? 1.0 + 0.4 * rng.next() : 0.75 + 0.5 * rng.next();
        const grey = kind === KIND.dirt ? 0.35 : 0.2;
        const l = (r + g + b) / 3;
        writer.box(f, u, v, S, S, S * 0.6, 0, (r + (l - r) * grey) * shade, (g + (l - g) * grey) * shade, (b + (l - b) * grey) * shade, KIND.detail);
      }
      return;
    }
  }
}

// --- The registry ------------------------------------------------------------------------------

const _v = new THREE.Vector3();
const _m = new THREE.Matrix4();

class Patch {
  constructor(mesh, faces, center, radius, reach) {
    this.mesh = mesh;
    this.faces = faces;
    this.center = center; // local
    this.radius = radius;
    this.reach = reach;
    this.lod = -1;
    this.detail = null;
    this.dist = 0;
  }
}

/** Ground covered by something else (a path on the grass): world cells -> [ymin, ymax] list. */
class Cover {
  constructor() {
    this.cells = new Map();
    this.pending = [];
  }
  add(mesh, boxes) {
    this.pending.push({ mesh, boxes });
  }
  // Adds the boxes of meshes that are now in the scene (their place in the world is known).
  flush() {
    if (!this.pending.length) return;
    const left = [];
    for (const p of this.pending) {
      if (!inScene(p.mesh)) {
        left.push(p);
        continue;
      }
      p.mesh.updateWorldMatrix(true, false);
      const e = p.mesh.matrixWorld.elements;
      const [tx, ty, tz] = [e[12], e[13], e[14]];
      const b = p.boxes;
      for (let i = 0; i < b.length; i += 6) {
        const x0 = Math.floor(b[i] + tx + 0.01);
        const x1 = Math.ceil(b[i + 3] + tx - 0.01);
        const z0 = Math.floor(b[i + 2] + tz + 0.01);
        const z1 = Math.ceil(b[i + 5] + tz - 0.01);
        if ((x1 - x0) * (z1 - z0) > 256) continue;
        for (let x = x0; x < x1; x++) {
          for (let z = z0; z < z1; z++) {
            const key = (x + 32768) * 65536 + (z + 32768);
            let list = this.cells.get(key);
            if (!list) this.cells.set(key, (list = []));
            list.push(b[i + 1] + ty, b[i + 4] + ty);
          }
        }
      }
    }
    this.pending = left;
  }
  // Is a face at world corner o (size su x sv on top) covered between its top and a blade's height?
  covered(x, y, z, su, sv) {
    for (let cx = Math.floor(x + 0.01); cx < x + su - 0.01; cx++) {
      for (let cz = Math.floor(z + 0.01); cz < z + sv - 0.01; cz++) {
        const list = this.cells.get((cx + 32768) * 65536 + (cz + 32768));
        if (!list) continue;
        for (let i = 0; i < list.length; i += 2) if (list[i] < y + 0.4 && list[i + 1] > y + 0.01) return true;
      }
    }
    return false;
  }
}

function inScene(o) {
  while (o.parent) o = o.parent;
  return o.isScene === true;
}
function visibleInScene(o) {
  for (; o; o = o.parent) {
    if (!o.visible) return false;
    if (o.isScene) return true;
  }
  return false;
}

class MicroDetailSystem {
  constructor() {
    this.patches = [];
    this.cover = new Cover();
    this.lastCamera = new THREE.Vector3(1e9, 0, 0);
    this.enabled = true;
    this.reachScale = 1; // less of it on slow (software) graphics, see Game
    this.stats = { built: 0, boxes: 0, ms: 0 };
  }

  /** From VoxelBuilder: the detail faces of a mesh (Float32Array, FACE_STRIDE per face). */
  register(mesh, faces) {
    if (!faces.length) return;
    // bucket into patches (mesh space, by x and z)
    const buckets = new Map();
    for (let i = 0; i < faces.length; i += FACE_STRIDE) {
      const key = `${Math.floor(faces[i] / CELL)},${Math.floor(faces[i + 2] / CELL)}`;
      let list = buckets.get(key);
      if (!list) buckets.set(key, (list = []));
      list.push(i);
    }
    for (const list of buckets.values()) {
      const out = new Float32Array(list.length * FACE_STRIDE);
      const min = [Infinity, Infinity, Infinity];
      const max = [-Infinity, -Infinity, -Infinity];
      let reach = 0;
      list.forEach((i, n) => {
        out.set(faces.subarray(i, i + FACE_STRIDE), n * FACE_STRIDE);
        for (let a = 0; a < 3; a++) {
          min[a] = Math.min(min[a], faces[i + a]);
          max[a] = Math.max(max[a], faces[i + a]);
        }
        reach = Math.max(reach, DETAIL[faces[i + 10]].reach);
      });
      const center = new THREE.Vector3((min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2);
      const radius = Math.hypot(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 + 1;
      this.patches.push(new Patch(mesh, out, center, radius, reach));
    }
  }

  /** From VoxelBuilder: boxes (xmin, ymin, zmin, xmax, ymax, zmax) that stand on the ground. */
  addCover(mesh, boxes) {
    if (boxes.length) this.cover.add(mesh, boxes);
  }

  /** Each frame, before drawing: build what's come near, drop what's gone far. */
  update(camera) {
    if (!this.enabled) return;
    const t0 = performance.now();
    this.cover.flush();
    const cam = camera.position;
    const jumped = cam.distanceToSquared(this.lastCamera) > 20 * 20;
    this.lastCamera.copy(cam);
    const todo = [];
    const patches = this.patches;
    for (let p = 0; p < patches.length; p++) {
      const patch = patches[p];
      const mesh = patch.mesh;
      if (!visibleInScene(mesh)) {
        if (patch.detail) this.drop(patch);
        continue;
      }
      _v.copy(patch.center).applyMatrix4(mesh.matrixWorld);
      const d = Math.max(0, _v.distanceTo(cam) - patch.radius);
      patch.dist = d;
      const reach = patch.reach * this.reachScale;
      const nearReach = Math.min(LOD_NEAR * this.reachScale, reach);
      const want = d < nearReach ? 0 : d < reach ? 1 : -1;
      if (patch.lod === -1) {
        if (want >= 0) todo.push(patch);
      } else {
        // keep what's there unless it's well past a boundary
        const keep =
          (patch.lod === 0 && d < nearReach + HYSTERESIS) ||
          (patch.lod === 1 && d < reach + HYSTERESIS && d > nearReach - HYSTERESIS);
        if (!keep) {
          if (want === -1) this.drop(patch);
          else todo.push(patch);
        }
      }
      if (patch.detail) {
        // follow the mesh's material (it turns see-through when it's in the camera's way)
        patch.detail.material = mesh.material;
        patch.detail.visible = mesh.material.colorWrite !== false;
      }
    }
    todo.sort((a, b) => a.dist - b.dist);
    for (const patch of todo) {
      if (!jumped && performance.now() - t0 > BUDGET_MS) break;
      this.build(patch, patch.dist < Math.min(LOD_NEAR * this.reachScale, patch.reach * this.reachScale) ? 0 : 1);
    }
    this.stats.ms = performance.now() - t0;
    if (jumped) this.stats.jumpMs = this.stats.ms; // building everything around you at once
  }

  build(patch, lod) {
    const { mesh, faces } = patch;
    writer.reset();
    mesh.updateWorldMatrix(true, false);
    const e = mesh.matrixWorld.elements;
    const toWorld = [e[12], e[13], e[14]];
    const cover = (tw, o, su, sv) => this.cover.covered(o[0] + tw[0], o[1] + tw[1], o[2] + tw[2], su, sv);
    for (let i = 0; i < faces.length; i += FACE_STRIDE) detailFace(faces, i, lod, cover, toWorld);
    if (patch.detail) this.drop(patch);
    patch.lod = lod;
    if (writer.n === 0) return;
    const n = writer.n;
    const geometry = detailBox.clone();
    geometry.setAttribute('microKindI', new THREE.InstancedBufferAttribute(writer.k.slice(0, n), 1));
    const inst = new THREE.InstancedMesh(geometry, mesh.material, n);
    inst.instanceMatrix.array.set(writer.m.subarray(0, n * 16));
    inst.instanceColor = new THREE.InstancedBufferAttribute(writer.c.slice(0, n * 3), 3);
    inst.castShadow = false;
    inst.receiveShadow = true;
    inst.raycast = noRaycast;
    inst.matrixAutoUpdate = false;
    inst.userData.microDetail = true;
    inst.computeBoundingSphere();
    mesh.add(inst);
    patch.detail = inst;
    this.stats.built++;
    this.stats.boxes += n;
  }

  drop(patch) {
    const d = patch.detail;
    if (d) {
      d.parent?.remove(d);
      d.geometry.dispose();
      d.dispose();
      this.stats.boxes -= d.count;
    }
    patch.detail = null;
    patch.lod = -1;
  }

  /** Number of detail boxes alive right now (for measuring). */
  get boxes() {
    return this.stats.boxes;
  }
}

export const microDetail = new MicroDetailSystem();
