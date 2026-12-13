import * as THREE from 'three';
import { surfaces } from '../world/lush/surfaces.js';
import { ReliefMaterial } from './relief/ReliefMaterial.js';

const unitBox = new THREE.BoxGeometry(1, 1, 1);
export const voxelMaterial = new ReliefMaterial({ layers: 'toy' });

const _matrix = new THREE.Matrix4();
const _pos = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();
const _v = new THREE.Vector3();

/**
 * Collects colored boxes and turns them into a single InstancedMesh, so
 * thousands of voxels render in one draw call.
 *
 *   const b = new VoxelBuilder();
 *   b.add(0, 0.5, 0, '#ff0000');            // one 1x1x1 voxel centered at (0, 0.5, 0)
 *   b.box(0, 2, 0, 3, 1, 3, '#00ff00');      // a 3x1x3 box centered at (0, 2, 0)
 *   b.box(0, 2, 0, 3, 1, 3, '#00ff00', q);   // ...turned by the quaternion q (for railings)
 *   scene.add(b.build());
 *
 * For big scenery that never changes (the ground, trees, mountains...) pass `merge: true`:
 * the boxes are baked into one plain Mesh and every face that's pressed flat against another
 * box (the inside of a hill, the ground under a tree...) is left out, which is far less work
 * to draw. A merged mesh can't be changed box by box afterwards.
 *   b.build({ merge: true })                 // one Mesh
 *   b.build({ merge: true, cullBottom: true }) // ...also without the faces looking straight down
 *   b.build({ merge: true, chunk: 48 })      // a Group of Meshes, one per 48x48 patch, so patches
 *                                            // off screen (or outside the shadow area) are skipped
 */
export class VoxelBuilder {
  constructor() {
    this.items = [];
  }

  add(x, y, z, color, size = 1) {
    return this.box(x, y, z, size, size, size, color);
  }

  box(x, y, z, sx, sy, sz, color, rotation = null) {
    this.items.push({ x, y, z, sx, sy, sz, color, rotation });
    return this;
  }

  get count() {
    return this.items.length;
  }

  build({ castShadow = true, receiveShadow = true, material = voxelMaterial, merge = false, cullBottom = false, chunk = 0, register = true, tile = null } = {}) {
    if (merge) return this.buildMerged({ castShadow, receiveShadow, material, cullBottom, chunk, register, tile });
    const mesh = new THREE.InstancedMesh(unitBox, material, this.items.length);
    this.items.forEach((v, i) => {
      _matrix.compose(_pos.set(v.x, v.y, v.z), v.rotation ?? _quat, _scale.set(v.sx, v.sy, v.sz));
      mesh.setMatrixAt(i, _matrix);
      mesh.setColorAt(i, _color.set(v.color));
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    return mesh;
  }

  buildMerged({ castShadow, receiveShadow, material, cullBottom, chunk, register, tile }) {
    const grid = columnGrid(this.items);
    const hidden = grid?.masks ?? hiddenFaces(this.items);
    const relief = material.isReliefMaterial ? {
      material, shade: grid?.shade, solid: grid?.shade ? null : occupancy(this.items),
    } : null;
    const groups = new Map(); // chunk key -> list of item indices
    this.items.forEach((v, i) => {
      if (tile) {
        // Streamed ground includes a one-column border solely for bevels
        // and ambient occlusion. Keep the perimeter walls in case the next
        // patch is still showing its coarser, lower hillside.
        const x = v.x - tile.x, z = v.z - tile.z;
        if (x < 0 || z < 0 || x >= tile.size || z >= tile.size) return;
        if (x === 0.5) hidden[i] &= ~2;
        if (x === tile.size - 0.5) hidden[i] &= ~1;
        if (z === 0.5) hidden[i] &= ~32;
        if (z === tile.size - 0.5) hidden[i] &= ~16;
      }
      const key = chunk > 0 ? Math.floor(v.x / chunk) * 100003 + Math.floor(v.z / chunk) : 0;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(i);
    });

    const meshes = [];
    for (const list of groups.values()) {
      const geometry = mergedGeometry(this.items, list, hidden, cullBottom, relief);
      if (!geometry) continue;
      const mesh = new THREE.Mesh(geometry, vertexColorMaterial(material));
      mesh.onBeforeRender = syncMaterial;
      // Tell the foliage what's here (grass grows on grass tops, leaves cover leaf blocks...).
      // Geometry templates for instancing never enter the scene themselves.
      if (register) surfaces.addMerged(mesh, this.items, list, (i, fi) => visible(this.items[i], i, fi, hidden, cullBottom), material.foliage ?? 0);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      meshes.push(mesh);
    }
    if (chunk <= 0) return meshes[0] ?? new THREE.Mesh(new THREE.BufferGeometry(), vertexColorMaterial(material));
    const group = new THREE.Group();
    if (meshes.length) group.add(...meshes);
    return group;
  }
}

// --- Merging ---------------------------------------------------------------------------------

// The six faces of a box: axis (0 x, 1 y, 2 z), side (+1 / -1), and its corners as
// (u, v) in the other two axes, wound counter-clockwise seen from outside (like BoxGeometry).
const OTHER = [
  [1, 2],
  [2, 0],
  [0, 1],
];
const FACES = [];
for (let axis = 0; axis < 3; axis++) {
  for (const side of [1, -1]) {
    // For +side, (u, v) = OTHER[axis] gives a right-handed basis with the normal; flip for -side.
    const corners = side > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]];
    FACES.push({ axis, side, corners });
  }
}

const Q = 1e4; // positions are compared after rounding to this many steps per unit
const CELL = 4; // size of the lookup grid used to find touching faces
const q = (n) => Math.round(n * Q);

// Most of the world is made of columns of equal-width tiles. Finding a neighbour in
// a byte grid avoids building millions of string keys for the six faces of each one.
// A one-cell border lets us look off every edge without wrapping into the next row.
// Odd sizes, sparse scenery and turned blocks use the general face test below.
function columnGrid(items) {
  if (items.length < 64) return null;
  const { sx, sz, x, z } = items[0];
  if (!(sx > 0 && sz > 0)) return null;
  let x0 = x, x1 = x, z0 = z, z1 = z, y0 = Infinity, y1 = -Infinity;
  for (const v of items) {
    if (v.rotation || v.sx !== sx || v.sz !== sz || v.sy <= 0 ||
        !Number.isInteger((v.x - x) / sx) || !Number.isInteger((v.z - z) / sz) ||
        !Number.isInteger(2 * v.y - v.sy) || !Number.isInteger(2 * v.sy)) return null;
    x0 = Math.min(x0, v.x);
    x1 = Math.max(x1, v.x);
    z0 = Math.min(z0, v.z);
    z1 = Math.max(z1, v.z);
    y0 = Math.min(y0, 2 * v.y - v.sy);
    y1 = Math.max(y1, 2 * v.y + v.sy);
  }
  const width = (x1 - x0) / sx + 3;
  const layer = width * ((z1 - z0) / sz + 3);
  const count = layer * (y1 - y0 + 2);
  if (count > MAX_CELLS || count > items.length * 512) return null;
  const cells = new Uint8Array(count);
  const base = (v) => (2 * v.y - v.sy - y0 + 1) * layer + ((v.z - z0) / sz + 1) * width + (v.x - x0) / sx + 1;
  for (const v of items) {
    let at = base(v);
    for (let k = 0; k < 2 * v.sy; k++, at += layer) cells[at] = 1;
  }
  const masks = new Uint8Array(items.length);
  for (let i = 0; i < items.length; i++) {
    const v = items[i];
    let at = base(v);
    const below = cells[at - layer];
    let sides = 51; // +x, -x, +z, -z. A tall side needs a neighbour at every half step.
    for (let k = 0; k < 2 * v.sy; k++, at += layer) {
      sides &= cells[at + 1] | (cells[at - 1] << 1) | (cells[at + width] << 4) | (cells[at - width] << 5);
    }
    masks[i] = sides | (cells[at] << 2) | (below << 3);
  }
  // The shader rounds exposed edges and darkens corners next to other blocks.
  // On unit columns those samples fall in the same padded grid. Look directly
  // at the eight neighbours above each face instead of projecting 20 world
  // positions per face. The one-cell border handles sides at the map edge.
  if (sx !== 1 || sz !== 1) return { masks };
  const open = (a, b) => (cells[a] || cells[b]) ? 0 : 1;
  const occlusion = (a, b, diagonal) => a && b ? 3 : a + b + cells[diagonal];
  const shade = (v, { axis, side }, ao) => {
    const bottom = base(v), top = bottom + (2 * v.sy - 1) * layer;
    // Corner 0 is -u,-v and 2 is +u,+v on every face. Reverse the other
    // two for negative faces to match the winding in FACES.
    if (axis === 1) {
      const at = side > 0 ? top : bottom;
      const out = at + side * layer;
      const left = cells[out - 1], right = cells[out + 1];
      const back = cells[out - width], front = cells[out + width];
      ao[0] = occlusion(left, back, out - 1 - width);
      ao[2] = occlusion(right, front, out + 1 + width);
      ao[2 - side] = occlusion(left, front, out - 1 + width);
      ao[2 + side] = occlusion(right, back, out + 1 - width);
      return open(at - 1, out - 1) | open(at + 1, out + 1) << 1 |
        open(at + side * width, out + side * width) << 2 | open(at - side * width, out - side * width) << 3;
    }
    // A tall wall has two different rows of neighbours. Sample horizontal
    // edges near its top, as reliefFace does for arbitrary-sized scenery.
    const step = axis === 0 ? width : 1;
    const outward = axis === 0 ? side : side * width;
    const direction = axis === 0 ? side : -side;
    const lo = bottom + outward, hi = top + outward;
    const up = cells[hi + layer], down = cells[lo - layer];
    ao[0] = occlusion(cells[lo - step], down, lo - step - layer);
    ao[2] = occlusion(cells[hi + step], up, hi + step + layer);
    ao[2 - direction] = occlusion(cells[hi - step], up, hi - step + layer);
    ao[2 + direction] = occlusion(cells[lo + step], down, lo + step - layer);
    const across = step * direction;
    return open(top + across, hi + across) | open(top - across, hi - across) << 1 |
      open(bottom - layer, lo - layer) << 2 | open(top + layer, hi + layer) << 3;
  };
  return { masks, shade };
}

// Pack two signed cell coordinates and one of six face directions into the
// low 25 bits. Stay within JS's exact integer range even for faraway islands.
function faceKey(axis, side, plane, u, v) {
  if (Math.abs(plane) >= 2 ** 27 || u < -1024 || u >= 1024 || v < -1024 || v >= 1024)
    return `${axis},${side},${plane},${u},${v}`;
  return ((plane * 8 + axis * 2 + (side > 0 ? 1 : 0)) * 2048 + u + 1024) * 2048 + v + 1024;
}

/**
 * Works out which faces of the (unrotated) boxes are pressed flat against a face of another
 * box, so they can never be seen. Returns a Uint8Array with a bit per face (6 per box).
 */
function hiddenFaces(items) {
  const hidden = new Uint8Array(items.length);
  const index = new Map(); // "axis side,plane,cu,cv" -> indices of the boxes with a face there
  const lo = [0, 0, 0];
  const hi = [0, 0, 0];
  const bounds = (v) => {
    lo[0] = v.x - v.sx / 2;
    hi[0] = v.x + v.sx / 2;
    lo[1] = v.y - v.sy / 2;
    hi[1] = v.y + v.sy / 2;
    lo[2] = v.z - v.sz / 2;
    hi[2] = v.z + v.sz / 2;
  };

  // Put every face of every axis-aligned box in the grid cells it overlaps.
  items.forEach((v, i) => {
    if (v.rotation) return;
    bounds(v);
    for (const f of FACES) {
      const [a, b] = OTHER[f.axis];
      const plane = q(f.side > 0 ? hi[f.axis] : lo[f.axis]);
      const u0 = Math.floor(lo[a] / CELL);
      const u1 = Math.floor((hi[a] - 1e-6) / CELL);
      const v0 = Math.floor(lo[b] / CELL);
      const v1 = Math.floor((hi[b] - 1e-6) / CELL);
      if ((u1 - u0 + 1) * (v1 - v0 + 1) > 256) continue; // too big to index (at worst a few hidden faces still get drawn)
      for (let cu = u0; cu <= u1; cu++) {
        for (let cv = v0; cv <= v1; cv++) {
          const key = faceKey(f.axis, f.side, plane, cu, cv);
          let list = index.get(key);
          if (!list) index.set(key, (list = []));
          list.push(i);
        }
      }
    }
  });

  // A face is hidden if a face of another box points the other way on the same plane and
  // covers it completely.
  const eps = 1 / Q;
  items.forEach((v, i) => {
    if (v.rotation) return;
    bounds(v);
    const myLo = lo.slice();
    const myHi = hi.slice();
    FACES.forEach((f, fi) => {
      const [a, b] = OTHER[f.axis];
      const plane = q(f.side > 0 ? myHi[f.axis] : myLo[f.axis]);
      const cu = Math.floor((myLo[a] + myHi[a]) / 2 / CELL);
      const cv = Math.floor((myLo[b] + myHi[b]) / 2 / CELL);
      const list = index.get(faceKey(f.axis, -f.side, plane, cu, cv));
      if (!list) return;
      for (const j of list) {
        if (j === i) continue;
        bounds(items[j]);
        if (lo[a] <= myLo[a] + eps && hi[a] >= myHi[a] - eps && lo[b] <= myLo[b] + eps && hi[b] >= myHi[b] - eps) {
          hidden[i] |= 1 << fi;
          return;
        }
      }
    });
  });
  return hidden;
}

// Half floats represent all 2048 packed relief codes exactly. Only tiny local
// offsets lose precision, never world positions, colors or material indices.
const half = THREE.DataUtils.toHalfFloat;
const reliefCodes = Uint16Array.from({ length: 2048 }, (_, i) => half(i));

/**
 * One BufferGeometry (positions, normals, vertex colors) with the visible faces of `list`. For a
 * relief material, also aRelief per vertex: the corner relative to the middle of its box, and
 * (packed) the face's layer, which of its edges are on the outside (rounded) and how tucked in
 * the corner is (ambient occlusion). See relief/ReliefMaterial.js.
 */
function mergedGeometry(items, list, hidden, cullBottom, relief) {
  let faceCount = 0;
  for (const i of list) {
    for (let fi = 0; fi < 6; fi++) if (visible(items[i], i, fi, hidden, cullBottom)) faceCount++;
  }
  if (faceCount === 0) return null;

  const positions = new Float32Array(faceCount * 12);
  // Axis normals fit in signed bytes. Keep 16-bit linear color for shadowed/dark blocks.
  const normals = new Int8Array(faceCount * 12);
  const colors = new Uint16Array(faceCount * 12);
  const indices = faceCount * 4 > 65535 ? new Uint32Array(faceCount * 6) : new Uint16Array(faceCount * 6);
  const attribute = relief ? new THREE.Float16BufferAttribute(faceCount * 16, 4) : null;
  const reliefData = attribute?.array;
  const ao = [0, 0, 0, 0];
  const corner = [0, 0, 0];
  const size = [0, 0, 0];
  const normal = [0, 0, 0];
  let n = 0; // faces written

  for (const i of list) {
    const v = items[i];
    _color.set(v.color);
    size[0] = v.sx;
    size[1] = v.sy;
    size[2] = v.sz;
    const red = Math.round(Math.min(1, _color.r) * 65535);
    const green = Math.round(Math.min(1, _color.g) * 65535);
    const blue = Math.round(Math.min(1, _color.b) * 65535);
    for (let fi = 0; fi < 6; fi++) {
      if (!visible(v, i, fi, hidden, cullBottom)) continue;
      const f = FACES[fi];
      const [a, b] = OTHER[f.axis];
      normal[0] = normal[1] = normal[2] = 0;
      normal[f.axis] = f.side;
      if (v.rotation) {
        _v.fromArray(normal).applyQuaternion(v.rotation);
        _v.toArray(normal);
      }
      let packed = 0;
      if (relief) packed = reliefFace(relief, v, f, normal, ao);
      for (let c = 0; c < 4; c++) {
        const [cu, cv] = f.corners[c];
        corner[f.axis] = (f.side * size[f.axis]) / 2;
        corner[a] = (cu - 0.5) * size[a];
        corner[b] = (cv - 0.5) * size[b];
        _v.fromArray(corner);
        if (v.rotation) _v.applyQuaternion(v.rotation);
        if (relief) {
          const r = n * 16 + c * 4;
          reliefData[r] = half(_v.x);
          reliefData[r + 1] = half(_v.y);
          reliefData[r + 2] = half(_v.z);
          reliefData[r + 3] = reliefCodes[packed + 512 * ao[c]];
        }
        const o = n * 12 + c * 3;
        positions[o] = _v.x + v.x;
        positions[o + 1] = _v.y + v.y;
        positions[o + 2] = _v.z + v.z;
        normals[o] = Math.round(normal[0] * 127);
        normals[o + 1] = Math.round(normal[1] * 127);
        normals[o + 2] = Math.round(normal[2] * 127);
        colors[o] = red;
        colors[o + 1] = green;
        colors[o + 2] = blue;
      }
      // Split the quad along the diagonal that keeps the ambient occlusion smooth.
      const base = n * 4;
      const flip = relief && ao[0] + ao[2] > ao[1] + ao[3] ? 1 : 0;
      const k = n * 6;
      indices[k] = indices[k + 3] = base + flip;
      indices[k + 1] = base + 1 + flip;
      indices[k + 2] = indices[k + 4] = base + 2 + flip;
      indices[k + 5] = base + (flip ? 0 : 3);
      n++;
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3, true));
  if (relief) geometry.setAttribute('aRelief', attribute);
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  return geometry;
}

// --- Relief: rounded outside edges and ambient occlusion ---------------------------------------

const GRID = 0.5; // the occupancy grid's cell size
const MAX_CELLS = 24e6;

/** Which half-block cells are inside a (not turned) box: solid(x, y, z). */
function occupancy(items) {
  const lo = [Infinity, Infinity, Infinity];
  const hi = [-Infinity, -Infinity, -Infinity];
  for (const v of items) {
    if (v.rotation) continue;
    lo[0] = Math.min(lo[0], v.x - v.sx / 2);
    lo[1] = Math.min(lo[1], v.y - v.sy / 2);
    lo[2] = Math.min(lo[2], v.z - v.sz / 2);
    hi[0] = Math.max(hi[0], v.x + v.sx / 2);
    hi[1] = Math.max(hi[1], v.y + v.sy / 2);
    hi[2] = Math.max(hi[2], v.z + v.sz / 2);
  }
  if (lo[0] === Infinity) return null;
  const ox = lo[0] - 1, oy = lo[1] - 1, oz = lo[2] - 1;
  const nx = Math.ceil((hi[0] - ox + 1) / GRID), ny = Math.ceil((hi[1] - oy + 1) / GRID), nz = Math.ceil((hi[2] - oz + 1) / GRID);
  if (nx * ny * nz > MAX_CELLS) return null; // too big (the faraway mountains): every edge stays round
  const cells = new Uint8Array(nx * ny * nz);
  for (const v of items) {
    if (v.rotation) continue;
    // cells whose middle is inside the box
    let x0 = Math.ceil((v.x - v.sx / 2 - ox) / GRID - 0.5), x1 = Math.floor((v.x + v.sx / 2 - ox) / GRID - 0.5);
    let y0 = Math.ceil((v.y - v.sy / 2 - oy) / GRID - 0.5), y1 = Math.floor((v.y + v.sy / 2 - oy) / GRID - 0.5);
    let z0 = Math.ceil((v.z - v.sz / 2 - oz) / GRID - 0.5), z1 = Math.floor((v.z + v.sz / 2 - oz) / GRID - 0.5);
    // (a box thinner than a cell still fills the cell its middle is in: road tiles, rugs...)
    if (x1 < x0) x0 = x1 = Math.floor((v.x - ox) / GRID);
    if (y1 < y0) y0 = y1 = Math.floor((v.y - oy) / GRID);
    if (z1 < z0) z0 = z1 = Math.floor((v.z - oz) / GRID);
    for (let z = z0; z <= z1; z++) for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) cells[(z * ny + y) * nx + x] = 1;
  }
  return (x, y, z) => {
    const ix = Math.floor((x - ox) / GRID), iy = Math.floor((y - oy) / GRID), iz = Math.floor((z - oz) / GRID);
    if (ix < 0 || iy < 0 || iz < 0 || ix >= nx || iy >= ny || iz >= nz) return false;
    return cells[(iz * ny + iy) * nx + ix] === 1;
  };
}

const _n = new THREE.Vector3();
const _t = new THREE.Vector3();
const _b = new THREE.Vector3();
const _p = new THREE.Vector3();
const _fc = new THREE.Vector3();
const _d = new THREE.Vector3();
const _e = new THREE.Vector3();

/**
 * The packed relief data of one face (layer and outside edges), and its corners' ambient
 * occlusion (0..3) into `ao`. The face's frame (T across, B up) matches the shader's.
 */
function reliefFace({ material, solid, shade }, v, f, normal, ao) {
  const layer = material.layerFor(_color, normal[1]);
  if (shade) return shade(v, f, ao) + 16 * layer;
  ao.fill(0);
  if (!solid || v.rotation) return 15 + 16 * layer;
  _n.fromArray(normal);
  if (Math.abs(_n.y) > 0.9) _b.set(0, 0, -Math.sign(_n.y));
  else _b.set(0, 1, 0);
  _t.crossVectors(_b, _n);
  const half = [v.sx / 2, v.sy / 2, v.sz / 2];
  _fc.set(v.x, v.y, v.z).addScaledVector(_n, half[f.axis]);
  const top = v.y + v.sy / 2;
  // Outside edges: past the edge there's nothing, neither level with the face nor just above it.
  let edge = 0;
  const dirs = [_t, _t, _b, _b];
  for (let i = 0; i < 4; i++) {
    _d.copy(dirs[i]).multiplyScalar(i % 2 ? 1 : -1);
    const along = Math.abs(_d.x) > 0.5 ? half[0] : Math.abs(_d.y) > 0.5 ? half[1] : half[2];
    _p.copy(_fc).addScaledVector(_d, along + 0.25);
    // up the side of a tall box, look near its top (the part that usually shows)
    if (Math.abs(_n.y) < 0.5 && Math.abs(_d.y) < 0.5) _p.y = top - Math.min(0.25, half[1]);
    const into = Math.min(0.25, half[f.axis]); // (not out the far side of a thin tile)
    const inside = solid(_p.x - _n.x * into, _p.y - _n.y * into, _p.z - _n.z * into);
    const above = solid(_p.x + _n.x * 0.4, _p.y + _n.y * 0.4, _p.z + _n.z * 0.4);
    if (!inside && !above) edge |= 1 << i;
  }
  // Ambient occlusion at each corner: blocks just outside the face, beside and diagonal to it.
  const [a, b] = OTHER[f.axis];
  for (let c = 0; c < 4; c++) {
    const [cu, cv] = f.corners[c];
    const s1 = cu > 0.5 ? 1 : -1;
    const s2 = cv > 0.5 ? 1 : -1;
    _p.set(v.x, v.y, v.z).addScaledVector(_n, half[f.axis] + 0.25);
    _p.setComponent(a, _p.getComponent(a) + s1 * half[a]);
    _p.setComponent(b, _p.getComponent(b) + s2 * half[b]);
    _e.copy(_p);
    _e.setComponent(a, _p.getComponent(a) + s1 * 0.25);
    _e.setComponent(b, _p.getComponent(b) - s2 * 0.25);
    const side1 = solid(_e.x, _e.y, _e.z);
    _e.copy(_p);
    _e.setComponent(a, _p.getComponent(a) - s1 * 0.25);
    _e.setComponent(b, _p.getComponent(b) + s2 * 0.25);
    const side2 = solid(_e.x, _e.y, _e.z);
    _e.copy(_p);
    _e.setComponent(a, _p.getComponent(a) + s1 * 0.25);
    _e.setComponent(b, _p.getComponent(b) + s2 * 0.25);
    const diag = solid(_e.x, _e.y, _e.z);
    ao[c] = side1 && side2 ? 3 : (side1 ? 1 : 0) + (side2 ? 1 : 0) + (diag ? 1 : 0);
  }
  return edge + 16 * layer;
}

function visible(v, i, fi, hidden, cullBottom) {
  if (hidden[i] & (1 << fi)) return false;
  return !(cullBottom && !v.rotation && FACES[fi].axis === 1 && FACES[fi].side < 0);
}

// Merged meshes carry their colors per vertex instead of per instance, so they need a copy of
// the material with vertex colors switched on (shared by every merged mesh using it). Some
// materials are animated (glowing lava, clouds at night...), so before drawing, the copy picks
// up the original's current colors.
const vertexColorMaterials = new WeakMap(); // original -> copy
const originals = new WeakMap(); // copy -> original

function vertexColorMaterial(material) {
  let copy = vertexColorMaterials.get(material);
  if (!copy) {
    copy = material.clone();
    copy.vertexColors = true;
    if (copy.isReliefMaterial) copy.merged = true; // layers per face, from aRelief
    vertexColorMaterials.set(material, copy);
    originals.set(copy, material);
  }
  return copy;
}

function syncMaterial() {
  const copy = this.material;
  const original = originals.get(copy);
  if (!original) return; // e.g. swapped for a see-through clone by the camera
  copy.color.copy(original.color);
  copy.emissive?.copy(original.emissive);
  if (original.emissiveIntensity !== undefined) copy.emissiveIntensity = original.emissiveIntensity;
  copy.opacity = original.opacity;
  copy.colorWrite = original.colorWrite; // the cave hides its roof this way when you're inside
  copy.depthWrite = original.depthWrite;
}
