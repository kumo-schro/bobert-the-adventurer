// Where the foliage grows. Every merged VoxelBuilder mesh (the ground, hills, trees, houses...)
// tells this registry about its boxes and visible faces as it's built (see VoxelBuilder.js). Once
// the mesh is in the scene its faces are put in 16x16 chunks of the world, in world coordinates,
// so the foliage (lush/Foliage.js) can ask "what's in this chunk?": grass tops to grow blades
// on, leaf blocks to cover with leaves, walls for ivy, cliffs for vines, and every box, so
// nothing grows through a road, a floor or a trunk. It also knows how high the ground is under
// the sea (for the water's depth and foam).
import * as THREE from 'three';

export const CHUNK = 16;

// What grows on a face, by the material's texture (see textures.js: material.foliage).
export const KIND = { NONE: 0, GRASS: 1, SAND: 2, ASH: 3, LEAVES: 4, STONE: 5, WALL: 6, DIRT: 7, BARK: 8, COBBLE: 9 };
const GROUNDISH = new Set([KIND.GRASS, KIND.SAND, KIND.ASH, KIND.DIRT, KIND.STONE, KIND.COBBLE]);

// The six faces in VoxelBuilder's order: +x, -x, +y, -y, +z, -z.
export const FACE_NORMALS = [
  [1, 0, 0],
  [-1, 0, 0],
  [0, 1, 0],
  [0, -1, 0],
  [0, 0, 1],
  [0, 0, -1],
];

/** A Float32Array that grows. */
class Floats {
  constructor(n = 64) {
    this.a = new Float32Array(n);
    this.length = 0;
  }
  push(...v) {
    if (this.length + v.length > this.a.length) {
      const b = new Float32Array(Math.max(this.a.length * 2, this.length + v.length));
      b.set(this.a);
      this.a = b;
    }
    for (let i = 0; i < v.length; i++) this.a[this.length++] = v[i];
  }
}

class Chunk {
  constructor(cx, cz) {
    this.cx = cx;
    this.cz = cz;
    this.boxes = new Floats(); // x0 y0 z0 x1 y1 z1
    this.faces = new Floats(); // kind, face (0..5), x y z (box center), sx sy sz, r g b  (11 each)
    this.points = new Floats(); // kind, x y z, r g b (7 each): flowers and such
    this.surf = new Float32Array(CHUNK * CHUNK).fill(-Infinity); // highest ground-ish top face per cell
    this.version = 0;
  }
}

const _m = new THREE.Matrix4();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();

class Surfaces {
  constructor() {
    this.chunks = new Map();
    this.pending = [];
    this.version = 0; // goes up whenever anything new lands (the foliage rebuilds what changed)
    this.dirty = new Set(); // chunk keys changed since the foliage last looked
  }

  key(cx, cz) {
    return cx * 100003 + cz;
  }

  chunk(cx, cz, create = false) {
    const k = this.key(cx, cz);
    let c = this.chunks.get(k);
    if (!c && create) this.chunks.set(k, (c = new Chunk(cx, cz)));
    return c;
  }

  /**
   * Called by VoxelBuilder for each merged mesh: `items` (the boxes), `list` (which of them went
   * into this mesh), `visible(i, face)`, and the foliage kind of its material.
   */
  addMerged(mesh, items, list, visible, kind) {
    const boxes = new Float32Array(list.length * 6);
    let nb = 0;
    const faces = [];
    for (const i of list) {
      const v = items[i];
      if (v.rotation) continue;
      boxes[nb++] = v.x - v.sx / 2;
      boxes[nb++] = v.y - v.sy / 2;
      boxes[nb++] = v.z - v.sz / 2;
      boxes[nb++] = v.x + v.sx / 2;
      boxes[nb++] = v.y + v.sy / 2;
      boxes[nb++] = v.z + v.sz / 2;
      if (!kind) continue;
      _c.set(v.color);
      for (let f = 0; f < 6; f++) {
        if (kind === KIND.BARK ? f !== 3 : !visible(i, f)) continue; // (a trunk: one record per box, its bottom)
        faces.push(kind, f, v.x, v.y, v.z, v.sx, v.sy, v.sz, _c.r, _c.g, _c.b);
      }
    }
    this.pending.push({ mesh, boxes: boxes.subarray(0, nb), faces: new Float32Array(faces) });
  }

  /** A point of interest (a flower...) in world coordinates. */
  addPoint(kind, x, y, z, color) {
    _c.set(color);
    const c = this.chunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK), true);
    c.points.push(kind, x, y, z, _c.r, _c.g, _c.b);
    this.touch(c);
  }

  touch(c) {
    c.version++;
    this.version++;
    this.dirty.add(this.key(c.cx, c.cz));
  }

  /** Put every pending mesh that's now in the scene into the chunks (in world coordinates). */
  resolve(scene) {
    if (!this.pending.length) return;
    const still = [];
    for (const p of this.pending) {
      let o = p.mesh;
      while (o.parent) o = o.parent;
      if (o !== scene) {
        still.push(p);
        continue;
      }
      p.mesh.updateWorldMatrix(true, false);
      this.place(p, p.mesh.matrixWorld);
    }
    this.pending = still;
  }

  place({ boxes, faces }, matrix) {
    const identity = isIdentity(matrix);
    _m.copy(matrix);
    const touched = new Set();
    const b = [0, 0, 0, 0, 0, 0];
    for (let i = 0; i < boxes.length; i += 6) {
      for (let k = 0; k < 6; k++) b[k] = boxes[i + k];
      if (!identity) transformBox(b);
      const cx0 = Math.floor(b[0] / CHUNK);
      const cx1 = Math.floor((b[3] - 1e-4) / CHUNK);
      const cz0 = Math.floor(b[2] / CHUNK);
      const cz1 = Math.floor((b[5] - 1e-4) / CHUNK);
      if ((cx1 - cx0 + 1) * (cz1 - cz0 + 1) > 16) continue; // huge (far mountains): nothing grows there
      for (let cx = cx0; cx <= cx1; cx++) {
        for (let cz = cz0; cz <= cz1; cz++) {
          const c = this.chunk(cx, cz, true);
          c.boxes.push(b[0], b[1], b[2], b[3], b[4], b[5]);
          touched.add(c);
        }
      }
    }
    for (let i = 0; i < faces.length; i += 11) {
      const kind = faces[i];
      let f = faces[i + 1];
      _v.set(faces[i + 2], faces[i + 3], faces[i + 4]);
      let sx = faces[i + 5];
      let sy = faces[i + 6];
      let sz = faces[i + 7];
      if (!identity) {
        _v.applyMatrix4(_m);
        // Turn the face's normal (and the box's size) with the mesh (whole quarter turns).
        _n.fromArray(FACE_NORMALS[f]).transformDirection(_m);
        f = nearestFace(_n);
        const s = new THREE.Vector3(sx, sy, sz).applyMatrix4(new THREE.Matrix4().extractRotation(_m));
        sx = Math.abs(s.x);
        sy = Math.abs(s.y);
        sz = Math.abs(s.z);
      }
      const c = this.chunk(Math.floor(_v.x / CHUNK), Math.floor(_v.z / CHUNK), true);
      c.faces.push(kind, f, _v.x, _v.y, _v.z, sx, sy, sz, faces[i + 8], faces[i + 9], faces[i + 10]);
      touched.add(c);
      if (f === 2 && GROUNDISH.has(kind)) {
        // The top of the ground in each cell it covers.
        const top = _v.y + sy / 2;
        for (let x = Math.floor(_v.x - sx / 2 + 0.01); x < _v.x + sx / 2 - 0.01; x++) {
          for (let z = Math.floor(_v.z - sz / 2 + 0.01); z < _v.z + sz / 2 - 0.01; z++) {
            const cc = this.chunk(Math.floor(x / CHUNK), Math.floor(z / CHUNK), true);
            const k = (x - cc.cx * CHUNK) + (z - cc.cz * CHUNK) * CHUNK;
            if (top > cc.surf[k]) cc.surf[k] = top;
            touched.add(cc);
          }
        }
      }
    }
    for (const c of touched) this.touch(c);
  }

  /** Top of the ground in the cell at (x, z) (-Infinity if nothing's there). */
  surfAt(x, z) {
    const ix = Math.floor(x);
    const iz = Math.floor(z);
    const c = this.chunk(Math.floor(ix / CHUNK), Math.floor(iz / CHUNK));
    if (!c) return -Infinity;
    return c.surf[(ix - c.cx * CHUNK) + (iz - c.cz * CHUNK) * CHUNK];
  }
}

function isIdentity(m) {
  const e = m.elements;
  const id = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
  for (let i = 0; i < 16; i++) if (Math.abs(e[i] - id[i]) > 1e-6) return false;
  return true;
}

function transformBox(b) {
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let k = 0; k < 8; k++) {
    _v.set(k & 1 ? b[3] : b[0], k & 2 ? b[4] : b[1], k & 4 ? b[5] : b[2]).applyMatrix4(_m);
    x0 = Math.min(x0, _v.x); y0 = Math.min(y0, _v.y); z0 = Math.min(z0, _v.z);
    x1 = Math.max(x1, _v.x); y1 = Math.max(y1, _v.y); z1 = Math.max(z1, _v.z);
  }
  b[0] = x0; b[1] = y0; b[2] = z0; b[3] = x1; b[4] = y1; b[5] = z1;
}

function nearestFace(n) {
  let best = 0;
  let bestDot = -2;
  FACE_NORMALS.forEach((f, i) => {
    const d = f[0] * n.x + f[1] * n.y + f[2] * n.z;
    if (d > bestDot) {
      bestDot = d;
      best = i;
    }
  });
  return best;
}

export const surfaces = new Surfaces();
