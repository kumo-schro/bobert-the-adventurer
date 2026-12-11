// Helpers shared by the art-direction pages (three.js ones). Raw-WebGL pages only need
// `canvas()` and `ready()`.
import * as THREE from 'three';
import { CAMERA, MATERIALS, SUN_DIRECTION, M } from './scene.js';

export const WIDTH = 1600;
export const HEIGHT = 900;

/** A 1600x900 canvas filling the page. */
export function canvas() {
  document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
  const c = document.createElement('canvas');
  c.width = WIDTH;
  c.height = HEIGHT;
  c.style.cssText = 'display:block;width:100vw;height:56.25vw;max-height:100vh;max-width:177.78vh;margin:auto';
  document.body.appendChild(c);
  return c;
}

/** Call when the frame is finished: the screenshot script waits for this. */
export function ready() {
  window.__ready = true;
}

/** A WebGLRenderer on a fresh canvas, sized for the screenshots. */
export function renderer(options = {}) {
  const r = new THREE.WebGLRenderer({ canvas: canvas(), antialias: true, preserveDrawingBuffer: true, ...options });
  r.setPixelRatio(1);
  r.setSize(WIDTH, HEIGHT, false);
  r.outputColorSpace = THREE.SRGBColorSpace;
  return r;
}

/** The shared camera (every screenshot is framed the same). */
export function camera() {
  const cam = new THREE.PerspectiveCamera(CAMERA.fov, WIDTH / HEIGHT, 0.1, 400);
  cam.position.set(...CAMERA.position);
  cam.lookAt(new THREE.Vector3(...CAMERA.target));
  return cam;
}

export const sunDirection = new THREE.Vector3(...SUN_DIRECTION);

/** A THREE.Color for a material id (linear, ready for lighting). */
export function matColor(id) {
  return new THREE.Color(MATERIALS[id]?.color ?? '#ff00ff');
}

export { M };

/**
 * Turns a voxel grid (from scene.voxelize) into one BufferGeometry: only the faces that touch air
 * (or water, for solid voxels), with vertex colors and per-corner ambient occlusion
 * (the classic "smooth voxel lighting": each corner is darkened by the 3 voxels around it).
 *
 * options:
 *   color(mat, x, y, z, face) -> THREE.Color   per-face color (default: the material color)
 *   skip(mat) -> bool                           don't build these materials (default: water)
 *   ao: number                                  how dark full occlusion is (0..1, default 0.55)
 * The geometry has position, normal, color and a `mat` attribute (the material id per vertex),
 * plus uv (0..1 across each voxel face) for texturing.
 */
export function voxelGeometry(vox, { color, skip = (m) => m === M.WATER, ao = 0.55 } = {}) {
  const { data, nx, ny, nz, origin, step } = vox;
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 0 : data[x + nx * (y + ny * z)]);
  const solid = (x, y, z) => {
    const m = at(x, y, z);
    return m !== 0 && !skip(m);
  };
  const positions = [], normals = [], colors = [], uvs = [], mats = [];
  const indices = [];
  const c = new THREE.Color();
  // Each face: normal, then the 4 corners as offsets from the voxel's min corner, and the two
  // "side" axes used to look up the neighbours for AO.
  const FACES = [
    { n: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
    { n: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
    { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
    { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
    { n: [0, 0, 1], corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
    { n: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
  ];
  const UV = [[0, 0], [0, 1], [1, 1], [1, 0]];
  let vertex = 0;
  for (let z = 0; z < nz; z++) {
    for (let y = 0; y < ny; y++) {
      for (let x = 0; x < nx; x++) {
        const m = at(x, y, z);
        if (!m || skip(m)) continue;
        for (const face of FACES) {
          const [fx, fy, fz] = face.n;
          if (solid(x + fx, y + fy, z + fz)) continue;
          const base = color ? color(m, x, y, z, face.n) : matColor(m);
          const occl = [];
          for (const [cx, cy, cz] of face.corners) {
            // The 3 neighbours in front of this face around this corner
            const sx = cx * 2 - 1, sy = cy * 2 - 1, sz = cz * 2 - 1; // -1 or +1 towards the corner
            const ox = x + fx, oy = y + fy, oz = z + fz;
            const a1 = fx ? [0, sy, 0] : [sx, 0, 0];
            const a2 = fz ? [0, sy, 0] : fy ? [0, 0, sz] : [0, 0, sz];
            const s1 = solid(ox + a1[0], oy + a1[1], oz + a1[2]);
            const s2 = solid(ox + a2[0], oy + a2[1], oz + a2[2]);
            const s3 = solid(ox + a1[0] + a2[0], oy + a1[1] + a2[1], oz + a1[2] + a2[2]);
            const level = s1 && s2 ? 3 : (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0);
            occl.push(1 - (level / 3) * ao);
            positions.push(origin[0] + (x + cx) * step, origin[1] + (y + cy) * step, origin[2] + (z + cz) * step);
            normals.push(fx, fy, fz);
            mats.push(m);
          }
          occl.forEach((o, i) => {
            c.copy(base).multiplyScalar(o);
            colors.push(c.r, c.g, c.b);
            uvs.push(...UV[i]);
          });
          // Flip the quad's diagonal so AO interpolates without the classic seam
          if (occl[0] + occl[2] > occl[1] + occl[3]) indices.push(vertex, vertex + 1, vertex + 2, vertex, vertex + 2, vertex + 3);
          else indices.push(vertex + 1, vertex + 2, vertex + 3, vertex + 1, vertex + 3, vertex);
          vertex += 4;
        }
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('mat', new THREE.Float32BufferAttribute(mats, 1));
  geo.setIndex(vertex > 65535 ? new THREE.Uint32BufferAttribute(indices, 1) : new THREE.Uint16BufferAttribute(indices, 1));
  return geo;
}

/** A small deterministic random number generator (0..1). */
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296;
}

/**
 * The objects (PRIMS) as plain three.js meshes, each with its material id in userData.mat:
 * boxes as boxes, ellipsoids as spheres, cylinders, cones and the roof as a prism.
 * `material(mat, prim)` makes each mesh's material (default: Lambert in the material color).
 * `segments` sets how round the round things are.
 */
export function primMeshes(prims, { material, segments = 24 } = {}) {
  const group = new THREE.Group();
  for (const prim of prims) {
    let geo;
    const [cx, cy, cz] = prim.c;
    const mesh = new THREE.Mesh();
    switch (prim.type) {
      case 'box':
        geo = new THREE.BoxGeometry(prim.h[0] * 2, prim.h[1] * 2, prim.h[2] * 2);
        mesh.position.set(cx, cy, cz);
        mesh.rotation.y = prim.rotY ?? 0;
        break;
      case 'ellipsoid':
        geo = new THREE.SphereGeometry(1, segments * 2, segments);
        mesh.position.set(cx, cy, cz);
        mesh.scale.set(...prim.r);
        break;
      case 'cylinder':
        geo = new THREE.CylinderGeometry(prim.r, prim.r, prim.height, segments);
        mesh.position.set(cx, cy + prim.height / 2, cz);
        break;
      case 'cone':
        geo = new THREE.ConeGeometry(prim.r, prim.height, segments);
        mesh.position.set(cx, cy + prim.height / 2, cz);
        break;
      case 'roof': {
        const [hx, hy, hz] = prim.h;
        const shape = new THREE.Shape([new THREE.Vector2(-hz, 0), new THREE.Vector2(hz, 0), new THREE.Vector2(0, hy)]);
        geo = new THREE.ExtrudeGeometry(shape, { depth: hx * 2, bevelEnabled: false });
        geo.translate(0, 0, -hx);
        geo.rotateY(Math.PI / 2);
        mesh.position.set(cx, cy, cz);
        break;
      }
    }
    mesh.geometry = geo;
    mesh.material = material ? material(prim.mat, prim) : new THREE.MeshLambertMaterial({ color: matColor(prim.mat) });
    mesh.userData.mat = prim.mat;
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}
