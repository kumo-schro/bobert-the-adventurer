// 02-relief: geometry with everything the relief shader needs per vertex:
//   aT, aB    tangent frame in world space (T x B = N), so the height map knows which way is "up"
//   aUv       surface coordinates in world units (one texture tile = 1 unit)
//   aFace     (fu, fv, sizeU, sizeV): where we are on this face, and the face's size, for bevels
//   aEdge     bit mask of face edges that are convex (exposed) and get rounded: 1 u0, 2 u1, 4 v0, 8 v1
//   aMat      (layer, metalness, emissive, vertex AO)
//   color     tint (linear), multiplied with the layer's albedo
import * as THREE from 'three';
import { M, MATERIALS } from '../scene.js';
import { L } from './bake.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

export class Builder {
  constructor() {
    this.a = { position: [], normal: [], color: [], aT: [], aB: [], aUv: [], aFace: [], aEdge: [], aMat: [] };
    this.index = [];
    this.n = 0;
  }
  /** One quad: 4 corners (CCW seen from the outside). */
  quad(P, N, T, B, look, { fuv, size = [1, 1], edge = 0, ao = [1, 1, 1, 1], uvOrigin = null }) {
    const { a } = this;
    const uv0 = uvOrigin ?? [0, 0];
    for (let i = 0; i < 4; i++) {
      const p = P[i];
      a.position.push(p.x, p.y, p.z);
      a.normal.push(N.x, N.y, N.z);
      a.color.push(look.tint.r, look.tint.g, look.tint.b);
      a.aT.push(T.x, T.y, T.z);
      a.aB.push(B.x, B.y, B.z);
      a.aUv.push(p.dot(T) - uv0[0], p.dot(B) - uv0[1]);
      a.aFace.push(fuv[i][0], fuv[i][1], size[0], size[1]);
      a.aEdge.push(edge);
      a.aMat.push(look.layer, look.metal, look.emissive, ao[i]);
    }
    const v = this.n;
    if (ao[0] + ao[2] > ao[1] + ao[3]) this.index.push(v, v + 1, v + 2, v, v + 2, v + 3);
    else this.index.push(v + 1, v + 2, v + 3, v + 1, v + 3, v);
    this.n += 4;
  }
  /** A raw vertex (for meshes with their own topology). */
  vertex(p, N, T, B, uv, look, ao = 1) {
    const { a } = this;
    a.position.push(p.x, p.y, p.z);
    a.normal.push(N.x, N.y, N.z);
    a.color.push(look.tint.r, look.tint.g, look.tint.b);
    a.aT.push(T.x, T.y, T.z);
    a.aB.push(B.x, B.y, B.z);
    a.aUv.push(uv[0], uv[1]);
    a.aFace.push(0.5, 0.5, 1, 1);
    a.aEdge.push(0);
    a.aMat.push(look.layer, look.metal, look.emissive, ao);
    return this.n++;
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    const sizes = { position: 3, normal: 3, color: 3, aT: 3, aB: 3, aUv: 2, aFace: 4, aEdge: 1, aMat: 4 };
    for (const [k, arr] of Object.entries(this.a)) g.setAttribute(k, new THREE.Float32BufferAttribute(arr, sizes[k]));
    g.setIndex(new THREE.Uint32BufferAttribute(this.index, 1));
    g.computeBoundingSphere();
    return g;
  }
}

const white = new THREE.Color(1, 1, 1);
/** How a material looks: which baked layer, a tint, metalness, glow. */
export function lookFor(mat, n, { terrain = false } = {}) {
  const tint = (id) => new THREE.Color(MATERIALS[id].color);
  const top = n && n.y > 0.5, bottom = n && n.y < -0.5;
  switch (mat) {
    case M.GRASS: return { layer: top ? L.grassTop : bottom ? L.dirt : L.grassSide, tint: white, metal: 0, emissive: 0 };
    case M.DIRT: return { layer: L.dirt, tint: white, metal: 0, emissive: 0 };
    case M.SAND: return { layer: L.sand, tint: white, metal: 0, emissive: 0 };
    case M.STONE: return { layer: terrain ? L.cliff : L.boulder, tint: white, metal: 0, emissive: 0 };
    case M.PATH: return { layer: top ? L.cobble : L.dirt, tint: white, metal: 0, emissive: 0 };
    case M.BARK: return { layer: L.bark, tint: white, metal: 0, emissive: 0 };
    case M.LEAVES: return { layer: L.leaves, tint: white, metal: 0, emissive: 0 };
    case M.PINE: return { layer: L.pine, tint: white, metal: 0, emissive: 0 };
    case M.PLANK: return { layer: L.plank, tint: white, metal: 0, emissive: 0 };
    case M.ROOF: return { layer: L.shingle, tint: white, metal: 0, emissive: 0 };
    case M.WALLSTONE: return { layer: L.fieldstone, tint: white, metal: 0, emissive: 0 };
    case M.BRICK: return { layer: L.brick, tint: white, metal: 0, emissive: 0 };
    case M.DOOR: return { layer: L.woodV, tint: tint(mat).multiplyScalar(1.6), metal: 0, emissive: 0 };
    case M.SHIRT: case M.PANTS: return { layer: L.fabric, tint: tint(mat), metal: 0, emissive: 0 };
    case M.HAIR: return { layer: L.hair, tint: tint(mat), metal: 0, emissive: 0 };
    case M.STEEL: case M.GOLD: return { layer: L.metal, tint: tint(mat), metal: 1, emissive: 0 };
    case M.IRON: return { layer: L.metal, tint: tint(mat), metal: 0.6, emissive: 0 };
    case M.EYEWHITE: case M.EYEBLACK: return { layer: L.gloss, tint: tint(mat), metal: 0, emissive: 0 };
    case M.WINDOW: return { layer: L.smooth, tint: tint(mat), metal: 0, emissive: 1.5 };
    case M.GLOW: return { layer: L.smooth, tint: tint(mat), metal: 0, emissive: 6 };
    default: return { layer: L.smooth, tint: tint(mat), metal: 0, emissive: 0 };
  }
}

/** Tangent frame for an axis-aligned face normal, with B pointing "up" on walls. */
export function frameFor(N) {
  let B;
  if (Math.abs(N.y) > 0.9) B = V(0, 0, N.y > 0 ? -1 : 1);
  else B = V(0, 1, 0);
  B = B.sub(N.clone().multiplyScalar(B.dot(N))).normalize();
  const T = new THREE.Vector3().crossVectors(B, N).normalize();
  return { T, B };
}

const FACES = [
  { n: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

/** Meshes a voxel grid (from scene.voxelize) into the builder. */
export function meshVoxels(builder, vox, { terrain = false, skip = (m) => m === M.WATER, skipBottom = false, aoStrength = 0.5, filter = null } = {}) {
  const { data, nx, ny, nz, origin, step } = vox;
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 0 : data[x + nx * (y + ny * z)]);
  const solid = (x, y, z) => { const m = at(x, y, z); return m !== 0 && !skip(m); };
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const m = at(x, y, z);
    if (!m || skip(m) || (filter && !filter(m))) continue;
    for (const face of FACES) {
      const [fx, fy, fz] = face.n;
      if (skipBottom && fy < 0) continue;
      if (solid(x + fx, y + fy, z + fz)) continue;
      const N = V(fx, fy, fz);
      const { T, B } = frameFor(N);
      // convex edges: the in-plane neighbour is air
      const dirs = [T.clone().negate(), T, B.clone().negate(), B];
      let edge = 0;
      dirs.forEach((d, i) => {
        const qx = x + Math.round(d.x), qy = y + Math.round(d.y), qz = z + Math.round(d.z);
        if (!solid(qx, qy, qz)) edge |= 1 << i;
      });
      const P = [], ao = [];
      for (const [cx, cy, cz] of face.corners) {
        const sx = cx * 2 - 1, sy = cy * 2 - 1, sz = cz * 2 - 1;
        const ox = x + fx, oy = y + fy, oz = z + fz;
        const a1 = fx ? [0, sy, 0] : [sx, 0, 0];
        const a2 = fz ? [0, sy, 0] : [0, 0, sz];
        const s1 = solid(ox + a1[0], oy + a1[1], oz + a1[2]);
        const s2 = solid(ox + a2[0], oy + a2[1], oz + a2[2]);
        const s3 = solid(ox + a1[0] + a2[0], oy + a1[1] + a2[1], oz + a1[2] + a2[2]);
        const level = s1 && s2 ? 3 : (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0);
        ao.push(1 - (level / 3) * aoStrength);
        P.push(V(origin[0] + (x + cx) * step, origin[1] + (y + cy) * step, origin[2] + (z + cz) * step));
      }
      const us = P.map((p) => p.dot(T)), vs = P.map((p) => p.dot(B));
      const u0 = Math.min(...us), v0 = Math.min(...vs);
      const fuv = P.map((_, i) => [(us[i] - u0) / step, (vs[i] - v0) / step]);
      builder.quad(P, N, T, B, lookFor(m, N, { terrain }), { fuv, size: [step, step], edge, ao });
    }
  }
}

/**
 * A box with axes (unit vectors) ax, ay, az and half sizes h. Texture coordinates start at each
 * face's lower corner (so planks and shingle rows line up with the bottom edge).
 */
export function meshBox(builder, c, h, axes, mat, { edge = 15, uvJitter = 0, skipFaces = [], look = null } = {}) {
  const center = V(...c);
  for (let i = 0; i < 3; i++) for (const s of [1, -1]) {
    if (skipFaces.includes(`${i}${s}`)) continue;
    const N = axes[i].clone().multiplyScalar(s);
    const others = [0, 1, 2].filter((k) => k !== i);
    // B = the other axis that points most upward (or, on flat faces, most towards -z)
    let [j, k] = others;
    const upness = (ax) => (Math.abs(N.y) > 0.9 ? Math.abs(ax.z) : Math.abs(ax.y));
    if (upness(axes[k]) > upness(axes[j])) [j, k] = [k, j];
    let B = axes[j].clone();
    if (Math.abs(N.y) > 0.9 ? B.z * N.y > 0 : B.y < 0) B.negate();
    const T = new THREE.Vector3().crossVectors(B, N);
    const hT = h[k], hB = h[j];
    const fc = center.clone().addScaledVector(N, h[i]);
    const S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    const P = S.map(([su, sv]) => fc.clone().addScaledVector(T, su * hT).addScaledVector(B, sv * hB));
    const fuv = S.map(([su, sv]) => [(su + 1) / 2, (sv + 1) / 2]);
    const uvOrigin = [P[0].dot(T) - uvJitter, P[0].dot(B)];
    builder.quad(P, N, T, B, look ?? lookFor(mat, N), { fuv, size: [2 * hT, 2 * hB], edge, uvOrigin });
  }
}

export const AXES = [V(1, 0, 0), V(0, 1, 0), V(0, 0, 1)];
export function axesY(rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  return [V(c, 0, s), V(0, 1, 0), V(-s, 0, c)]; // matches scene.js primDistance
}

/** A Y cylinder (sides only), u around in world units, v up. */
export function meshCylinder(builder, c, r, height, mat, segs = 24) {
  const look = lookFor(mat, V(1, 0, 0));
  const ring = [];
  for (let i = 0; i <= segs; i++) {
    const th = -Math.PI + (i / segs) * Math.PI * 2;
    const N = V(Math.cos(th), 0, Math.sin(th));
    const T = V(Math.sin(th), 0, -Math.cos(th));
    const B = V(0, 1, 0);
    const u = -th * r;
    const a = builder.vertex(V(c[0] + N.x * r, c[1], c[2] + N.z * r), N, T, B, [u, 0], look);
    const b = builder.vertex(V(c[0] + N.x * r, c[1] + height, c[2] + N.z * r), N, T, B, [u, height], look);
    ring.push([a, b]);
  }
  for (let i = 0; i < segs; i++) {
    const [a, b] = ring[i], [c2, d] = ring[i + 1];
    builder.index.push(a, b, d, a, d, c2);
  }
}

/** An ellipsoid (smooth layers only: no relief on it). */
export function meshEllipsoid(builder, c, r, mat, { look = null, segs = 32 } = {}) {
  const lk = look ?? lookFor(mat, null);
  const rows = [];
  for (let j = 0; j <= segs; j++) {
    const ph = (j / segs) * Math.PI; // 0 top
    const row = [];
    for (let i = 0; i <= segs * 2; i++) {
      const th = (i / (segs * 2)) * Math.PI * 2;
      const d = V(Math.sin(ph) * Math.cos(th), Math.cos(ph), Math.sin(ph) * Math.sin(th));
      const p = V(c[0] + d.x * r[0], c[1] + d.y * r[1], c[2] + d.z * r[2]);
      const N = V(d.x / r[0], d.y / r[1], d.z / r[2]).normalize();
      let T = V(-Math.sin(th), 0, Math.cos(th));
      const B = new THREE.Vector3().crossVectors(N, T).normalize();
      if (B.lengthSq() < 0.5) T = V(1, 0, 0);
      row.push(builder.vertex(p, N, T, B.lengthSq() < 0.5 ? V(0, 0, 1) : B, [th * r[0], ph * r[1]], lk));
    }
    rows.push(row);
  }
  for (let j = 0; j < segs; j++) for (let i = 0; i < segs * 2; i++) {
    const a = rows[j][i], b = rows[j][i + 1], c2 = rows[j + 1][i], d = rows[j + 1][i + 1];
    builder.index.push(a, b, d, a, d, c2);
  }
}
