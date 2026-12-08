// Turns a big voxel grid into one compact three.js BufferGeometry: only faces that touch air,
// per-corner ambient occlusion, per-voxel colors. Typed arrays throughout so a ~1M-face mesh
// builds in a second or two and fits in ~60 MB.
//
//   position  Float32 x3
//   normal    Int8 x3 (normalized)
//   color     Uint8 x3 (normalized, sRGB: convert to linear in the shader)
//   aux       Uint8 x4 (normalized): ao (1 = open), emissive, material id / 255, 0
//
// `faces` picks which of the 6 directions to build: faces nobody can see (pointing away from
// both the camera and the sun) can be skipped.
import * as THREE from 'three';

const DIRS = [
  { n: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];

/**
 * colorOf(m, i, j, k, out) writes sRGB 0..255 into out[0..2] and returns emissive 0..255.
 * opaque(m) says whether a material hides the faces behind it (default: any non-zero).
 */
export function meshVoxels(vox, colorOf, { faces = [true, true, true, true, true, true], ao = 0.62 } = {}) {
  const { data, nx, ny, nz, origin, step } = vox;
  const sy = nx, sz = nx * ny;
  const solid = (i, j, k) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && data[i + sy * j + sz * k] !== 0;
  const dirs = DIRS.map((d, n) => ({ ...d, use: faces[n], off: d.n[0] + sy * d.n[1] + sz * d.n[2] }));

  // Pass 1: count faces
  let count = 0;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0, idx = sy * j + sz * k; i < nx; i++, idx++) {
    if (!data[idx]) continue;
    for (const d of dirs) if (d.use && !solid(i + d.n[0], j + d.n[1], k + d.n[2])) count++;
  }

  const pos = new Float32Array(count * 12);
  const nor = new Int8Array(count * 12);
  const col = new Uint8Array(count * 12);
  const aux = new Uint8Array(count * 16);
  const index = new Uint32Array(count * 6);
  const rgb = [0, 0, 0];
  let f = 0;
  const occ = [0, 0, 0, 0];
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0, idx = sy * j + sz * k; i < nx; i++, idx++) {
    const m = data[idx];
    if (!m) continue;
    let colored = false, em = 0;
    for (const d of dirs) {
      if (!d.use) continue;
      const [fx, fy, fz] = d.n;
      if (solid(i + fx, j + fy, k + fz)) continue;
      if (!colored) { em = colorOf(m, i, j, k, rgb) | 0; colored = true; }
      const ox = i + fx, oy = j + fy, oz = k + fz;
      for (let c = 0; c < 4; c++) {
        const [cx, cy, cz] = d.corners[c];
        const sx = cx * 2 - 1, syy = cy * 2 - 1, szz = cz * 2 - 1;
        let a1x = 0, a1y = 0, a1z = 0, a2x = 0, a2y = 0, a2z = 0;
        if (fx) { a1y = syy; a2z = szz; } else if (fy) { a1x = sx; a2z = szz; } else { a1x = sx; a2y = syy; }
        const s1 = solid(ox + a1x, oy + a1y, oz + a1z);
        const s2 = solid(ox + a2x, oy + a2y, oz + a2z);
        const s3 = solid(ox + a1x + a2x, oy + a1y + a2y, oz + a1z + a2z);
        const level = s1 && s2 ? 3 : (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0);
        occ[c] = 1 - (level / 3) * ao;
        const v = f * 4 + c;
        pos[v * 3] = origin[0] + (i + cx) * step;
        pos[v * 3 + 1] = origin[1] + (j + cy) * step;
        pos[v * 3 + 2] = origin[2] + (k + cz) * step;
        nor[v * 3] = fx * 127; nor[v * 3 + 1] = fy * 127; nor[v * 3 + 2] = fz * 127;
        col[v * 3] = rgb[0]; col[v * 3 + 1] = rgb[1]; col[v * 3 + 2] = rgb[2];
        aux[v * 4] = Math.round(occ[c] * 255); aux[v * 4 + 1] = em; aux[v * 4 + 2] = m; aux[v * 4 + 3] = 0;
      }
      const b = f * 4, t = f * 6;
      if (occ[0] + occ[2] > occ[1] + occ[3]) {
        index[t] = b; index[t + 1] = b + 1; index[t + 2] = b + 2; index[t + 3] = b; index[t + 4] = b + 2; index[t + 5] = b + 3;
      } else {
        index[t] = b + 1; index[t + 1] = b + 2; index[t + 2] = b + 3; index[t + 3] = b + 1; index[t + 4] = b + 3; index[t + 5] = b;
      }
      f++;
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3, true));
  geo.setAttribute('aux', new THREE.BufferAttribute(aux, 4, true));
  geo.setIndex(new THREE.BufferAttribute(index, 1));
  geo.computeBoundingSphere();
  geo.userData.faces = count;
  return geo;
}
