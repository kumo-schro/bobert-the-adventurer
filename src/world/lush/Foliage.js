// Living foliage over the blocks, everywhere you go: grass blades on every grass top (drooping
// over the edges), leaves covering the trees, ivy on house walls, vines hanging off cliffs, ferns
// and mushrooms round the trunks, wildflowers, pebbles on beaches and paths. On the fire island,
// ash tufts and glowing embers instead. It's built in 32x32 patches around the camera from what
// the blocks told lush/surfaces.js (so it follows the hills and grows wherever the world has
// grass), and patches far away are thrown out again. Only drawing: nothing here changes the game.
import * as THREE from 'three';
import { Entity } from '../../core/Entity.js';
import { surfaces, CHUNK, KIND, FACE_NORMALS } from './surfaces.js';
import { lush, PUSHERS, foliageMaterial } from './materials.js';
import { grassMesh, grassFraction } from './grass.js';
import { sprigGeometry, leafGeometry, frondGeometry, flowerHeadGeometry, stemGeometry, capGeometry, stalkGeometry, pebbleGeometry } from './shapes.js';
import { createNoise2D } from '../../utils/random.js';
import { createMotes } from './motes.js';
import { PLACES } from '../../config.js';

const CELL = 32; // a patch of foliage (2x2 of the registry's chunks)
const PER = CELL / CHUNK;
const SUB = 4; // the grass checks for things in its way on a grid of quarter blocks

// Materials (shared by every patch).
const MATS = {
  leaf: foliageMaterial({ transl: 0.85, flutter: 0.05, fade: true }),
  ivy: foliageMaterial({ transl: 0.5, flutter: 0.02, far: lush.grassFar }),
  fern: foliageMaterial({ transl: 0.8, flutter: 0.05, far: lush.grassFar }),
  flower: foliageMaterial({ transl: 0.6, flutter: 0.06, center: true }),
  stem: foliageMaterial({ transl: 0.3, flutter: 0.06 }),
  cap: foliageMaterial({ transl: 0.2, flutter: 0, far: lush.grassFar, side: THREE.FrontSide }),
  pebble: foliageMaterial({ transl: 0, flutter: 0, far: lush.grassFar, side: THREE.FrontSide }),
  ember: foliageMaterial({ transl: 0, flutter: 0, far: lush.grassFar, side: THREE.FrontSide, emissive: '#ff5a14' }),
};
MATS.pebble.flatShading = true;
const GEOS = {
  leaf: leafGeometry({ width: 0.55 }),
  sprig: sprigGeometry(),
  fern: frondGeometry(),
  flower: flowerHeadGeometry(),
  stem: stemGeometry(),
  cap: capGeometry(),
  stalk: stalkGeometry(),
  pebble: pebbleGeometry(),
};

// Palettes (set in sRGB, kept in linear like everything else).
const C = (hex) => new THREE.Color(hex);
const MEADOW = ['#4c9a2c', '#62ad35', '#7dbd42', '#3f8a2a', '#8cc44c', '#5a9e30'].map(C);
const JUNGLE = ['#2f8a2a', '#3a9a2c', '#227a26', '#46a332', '#2c7f3a', '#1f6e2a'].map(C);
const DRY = C('#c2b35a');
const DUNE = ['#a7b85a', '#b9c06a', '#93a84e'].map(C);
const ASH = ['#6e645b', '#7d7166', '#5c544d', '#8a7d70'].map(C);
const LEAF_TINT = ['#3f8f2e', '#4fa336', '#5cb03c', '#367f2b', '#6bbb44', '#2f7426'].map(C);
const IVY = ['#2e6e25', '#3b7f2c', '#25601f', '#4a8f33'].map(C);
const PETALS = ['#ffffff', '#fff3b0', '#ffd23f', '#b07cf0', '#ff7fae', '#e8384f', '#6fa8ff', '#ff9a3c'].map(C);

const _m = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _s = new THREE.Vector3();
const _p = new THREE.Vector3();
const _x = new THREE.Vector3();
const _y = new THREE.Vector3();
const _z = new THREE.Vector3();
const _c = new THREE.Color();

/** A quaternion whose z axis points along `zAxis` and whose y axis is as close to `yHint` as it can be. */
function basis(zx, zy, zz, yx, yy, yz) {
  _z.set(zx, zy, zz).normalize();
  _y.set(yx, yy, yz).addScaledVector(_z, -(yx * _z.x + yy * _z.y + yz * _z.z));
  if (_y.lengthSq() < 1e-4) _y.set(1, 0, 0).addScaledVector(_z, -_z.x);
  _y.normalize();
  _x.crossVectors(_y, _z);
  return _q.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

/** Collects instances (matrix + color) for one InstancedMesh. */
class Batch {
  constructor() {
    this.m = [];
    this.c = [];
  }
  add(p, q, sx, sy, sz, color) {
    _m.compose(p, q, _s.set(sx, sy, sz));
    for (let i = 0; i < 16; i++) this.m.push(_m.elements[i]);
    this.c.push(color.r, color.g, color.b);
  }
  /** The finished instances: { n, m: matrices, c: colors }. */
  done() {
    return { n: this.c.length / 3, m: new Float32Array(this.m), c: new Float32Array(this.c) };
  }
}

// The kinds of instanced foliage. Every patch's instances of one kind are drawn together in one
// InstancedMesh (patches change rarely; drawing hundreds of small meshes would cost far more).
const LAYERS = [
  ['leaves', GEOS.sprig, MATS.leaf],
  ['ivy', GEOS.leaf, MATS.ivy],
  ['ferns', GEOS.fern, MATS.fern],
  ['heads', GEOS.flower, MATS.flower],
  ['stems', GEOS.stem, MATS.stem],
  ['caps', GEOS.cap, MATS.cap],
  ['stalks', GEOS.stalk, MATS.cap],
  ['pebbles', GEOS.pebble, MATS.pebble],
  ['embers', GEOS.pebble, MATS.ember],
];

class Layer {
  constructor(geo, mat) {
    this.geo = geo;
    this.mat = mat;
    this.mesh = null;
  }

  /** Gather this kind's instances from every patch. */
  fill(parent, parts) {
    let n = 0;
    for (const p of parts) n += p.n;
    if (!this.mesh || this.mesh.instanceMatrix.count < n) {
      if (this.mesh) {
        parent.remove(this.mesh);
        this.mesh.dispose();
      }
      const capacity = Math.max(256, Math.ceil(n * 1.4));
      this.mesh = new THREE.InstancedMesh(this.geo, this.mat, capacity);
      this.mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
      this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      this.mesh.frustumCulled = false; // (spread all round the camera)
      this.mesh.receiveShadow = true;
      this.mesh.castShadow = false;
      parent.add(this.mesh);
    }
    const mesh = this.mesh;
    let o = 0;
    for (const p of parts) {
      mesh.instanceMatrix.array.set(p.m, o * 16);
      mesh.instanceColor.array.set(p.c, o * 3);
      o += p.n;
    }
    mesh.count = n;
    mesh.visible = n > 0;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, n * 16);
    mesh.instanceMatrix.needsUpdate = true;
    mesh.instanceColor.clearUpdateRanges();
    mesh.instanceColor.addUpdateRange(0, n * 3);
    mesh.instanceColor.needsUpdate = true;
  }
}

/** A small fast random number generator (each patch always grows the same). */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Foliage extends Entity {
  constructor() {
    super();
    this.cells = new Map(); // key -> { group, sig, grass }
    this.noise = createNoise2D(4242);
    this.noise2 = createNoise2D(4343);
    this.lastCam = new THREE.Vector3(1e9, 0, 0);
    this.quality = 1; // 0.3 on a slow (software) renderer
    this.object3d.name = 'foliage';
    this.motes = createMotes();
    this.object3d.add(this.motes);
    this.layers = Object.fromEntries(LAYERS.map(([name, geo, mat]) => [name, new Layer(geo, mat)]));
  }

  onAdd(game) {
    game.foliage = this;
    if (game.lowPower) this.quality = 0.25;
    this.baseGrassFar = this.quality < 1 ? 26 : 42;
    this.baseLeafFar = this.quality < 1 ? 40 : 70;
    lush.grassFar.value = this.baseGrassFar;
    lush.leafFar.value = this.baseLeafFar;
  }

  /** Before drawing: grow patches near the camera, drop far ones, move the wind and the pushers. */
  prepare(game) {
    const cam = game.camera.position;
    lush.time.value = game.elapsed;
    lush.daylight.value = game.dayNight?.daylight ?? 1;
    const mode = game.underwater?.mode ?? 'normal';
    lush.waterLevel.value = mode === 'normal' ? game.water?.mesh.position.y ?? -0.4 : -1e4; // (no sea tint down in the Deep)
    surfaces.resolve(game.scene);
    this.updatePushers(game);
    // On the fire island: embers instead of pollen, and no moss on the rocks.
    const fire = PLACES.fireIsland;
    this.onFire = Math.hypot(cam.x - fire.x, cam.z - fire.z) < fire.radius + 60;
    lush.moss.value = this.onFire ? 0 : 1;
    const mu = this.motes.userData.uniforms;
    const focus = game.player?.object3d.position ?? cam;
    mu.uCenter.value.set(focus.x, focus.y + 3.5, focus.z);
    mu.uNight.value = 1 - lush.daylight.value;
    mu.uFire.value = this.onFire ? 1 : 0;
    this.motes.visible = mode === 'normal' && !game.dream?.contains?.(cam.x, cam.y, cam.z);

    // Pulled far back, the grass reaches a bit further (it's thin out there, so it costs little).
    const pulled = Math.max(0, (game.cameraRig?.zoom ?? 0) - 14);
    lush.grassFar.value = Math.min(this.baseGrassFar + pulled * 0.9, this.baseGrassFar * 1.9);
    lush.leafFar.value = Math.min(this.baseLeafFar + pulled * 0.6, this.baseLeafFar * 1.4);
    const far = lush.leafFar.value;
    const jumped = cam.distanceTo(this.lastCam) > 30;
    this.lastCam.copy(cam);
    const want = [];
    const c0x = Math.floor((cam.x - far) / CELL);
    const c1x = Math.floor((cam.x + far) / CELL);
    const c0z = Math.floor((cam.z - far) / CELL);
    const c1z = Math.floor((cam.z + far) / CELL);
    for (let cx = c0x; cx <= c1x; cx++) {
      for (let cz = c0z; cz <= c1z; cz++) {
        const d = this.cellDistance(cx, cz, cam, true);
        if (d < far + 2) want.push({ cx, cz, d });
      }
    }
    want.sort((a, b) => a.d - b.d);
    let budget = jumped ? Infinity : 10; // ms per frame for growing new patches
    const start = performance.now();
    const gfar = lush.grassFar.value;
    for (const { cx, cz, d } of want) {
      const key = cx * 100003 + cz;
      const sig = this.signature(cx, cz);
      const cell = this.cells.get(key);
      // Grass blades only in patches near enough to see them (dropped again well past that).
      const grassy = cell ? (cell.grassy ? d < gfar + 30 : d < gfar + 6) : d < gfar + 6;
      if (cell && cell.sig === sig && cell.grassy === grassy) continue;
      if (performance.now() - start > budget) break;
      if (cell) this.dispose(key);
      this.build(cx, cz, key, sig, grassy);
    }
    // Patches far away go.
    for (const [key, cell] of this.cells) {
      if (this.cellDistance(cell.cx, cell.cz, cam, true) > far + 24) this.dispose(key);
    }
    if (this.layersDirty) {
      this.layersDirty = false;
      const cells = [...this.cells.values()].filter((c) => c.parts);
      for (const [name] of LAYERS) this.layers[name].fill(this.object3d, cells.map((c) => c.parts[name]));
    }
    // Draw only as many blades as can be seen from here (they're in rank order).
    const gf = lush.grassFar.value;
    for (const cell of this.cells.values()) {
      if (!cell.grass) continue;
      const d = this.cellDistance(cell.cx, cell.cz, cam, false);
      const f = Math.min(1, grassFraction(d, gf) + 0.13);
      cell.grass.visible = d < gf;
      cell.grass.geometry.instanceCount = Math.ceil(cell.grass.userData.total * f);
    }
  }

  /** Distance from the camera to the nearest point of a patch (flat, or counting its height above the ground). */
  cellDistance(cx, cz, cam, flat) {
    const dx = Math.max(cx * CELL - cam.x, 0, cam.x - (cx + 1) * CELL);
    const dz = Math.max(cz * CELL - cam.z, 0, cam.z - (cz + 1) * CELL);
    if (flat) return Math.hypot(dx, dz);
    const dy = Math.max(0, cam.y - (this.cells.get(cx * 100003 + cz)?.top ?? 0));
    return Math.hypot(dx, dy, dz);
  }

  signature(cx, cz) {
    let s = 0;
    for (let i = 0; i < PER; i++) {
      for (let j = 0; j < PER; j++) {
        const ch = surfaces.chunk(cx * PER + i, cz * PER + j);
        if (ch) s += ch.version * (1 + i * 7 + j * 13);
      }
    }
    return s;
  }

  dispose(key) {
    const cell = this.cells.get(key);
    if (!cell) return;
    this.object3d.remove(cell.group);
    cell.grass?.geometry.dispose(); // (it shares the blade's index and position)
    this.cells.delete(key);
    this.layersDirty = true;
  }

  updatePushers(game) {
    const cam = game.camera.position;
    const list = [];
    const add = (o, r) => {
      if (!o?.object3d?.visible && o?.object3d) return;
      const p = o.object3d.position;
      const d = (p.x - cam.x) ** 2 + (p.z - cam.z) ** 2;
      if (d < 60 * 60) list.push({ p, r, d });
    };
    if (game.player) add(game.player, 0.75);
    for (const m of game.monsters ?? []) add(m, Math.max(0.8, (m.radius ?? 0.6) + 0.35));
    for (const e of game.entities) {
      if (e.pushesGrass === false) continue;
      const n = e.constructor.name;
      if (n === 'Npc' || n === 'Chest' || n === 'Pickup' || n === 'Collectible' || n === 'SavePoint' || n === 'Artifact' || n === 'Familiar' || n === 'TrainingPost') add(e, n === 'Npc' ? 0.7 : 0.9);
    }
    list.sort((a, b) => a.d - b.d);
    const u = lush.push.value;
    for (let i = 0; i < PUSHERS; i++) {
      const it = list[i];
      if (it) u[i].set(it.p.x, it.p.y, it.p.z, it.r);
      else u[i].set(0, -9999, 0, 0);
    }
  }

  // ---- Growing a patch -----------------------------------------------------------------------

  build(cx, cz, key, sig, grassy = true) {
    const x0 = cx * CELL;
    const z0 = cz * CELL;
    const r = rng(cx * 73856093 ^ cz * 19349663);
    const rb = rng(cx * 83492791 ^ cz * 2654435761); // (the blades' own, so the rest grows the same with or without them)
    const q = this.quality;
    const faces = [];
    const boxes = [];
    const points = [];
    for (let i = 0; i < PER; i++) {
      for (let j = 0; j < PER; j++) {
        const ch = surfaces.chunk(cx * PER + i, cz * PER + j);
        if (!ch) continue;
        faces.push(ch.faces.a.subarray(0, ch.faces.length));
        boxes.push(ch.boxes.a.subarray(0, ch.boxes.length));
        points.push(ch.points.a.subarray(0, ch.points.length));
      }
    }
    const group = new THREE.Group();
    const cell = { cx, cz, group, sig, grassy, grass: null, top: -Infinity };
    this.cells.set(key, cell);
    this.object3d.add(group);
    if (!faces.length) return;

    // Where the ground tops are in this patch (to see what stands on them).
    const top = new Float32Array(CELL * CELL).fill(-Infinity);
    const kindAt = new Uint8Array(CELL * CELL);
    for (const F of faces) {
      for (let i = 0; i < F.length; i += 11) {
        const kind = F[i];
        if (F[i + 1] !== 2 || (kind !== KIND.GRASS && kind !== KIND.SAND && kind !== KIND.ASH)) continue;
        const y = F[i + 3] + F[i + 6] / 2;
        const ix = Math.floor(F[i + 2] - x0);
        const iz = Math.floor(F[i + 4] - z0);
        if (ix < 0 || iz < 0 || ix >= CELL || iz >= CELL) continue;
        if (y > top[ix + iz * CELL]) {
          top[ix + iz * CELL] = y;
          kindAt[ix + iz * CELL] = kind;
        }
        cell.top = Math.max(cell.top, y);
      }
    }
    // Anything standing on them (a road, a floor, a trunk, a wall, a fence) keeps the grass off.
    const N = CELL * SUB;
    const blocked = new Uint8Array(N * N);
    for (const B of boxes) {
      for (let i = 0; i < B.length; i += 6) {
        const bx0 = B[i] - x0, by0 = B[i + 1], bz0 = B[i + 2] - z0, bx1 = B[i + 3] - x0, by1 = B[i + 4], bz1 = B[i + 5] - z0;
        if (bx1 <= 0 || bz1 <= 0 || bx0 >= CELL || bz0 >= CELL) continue;
        for (let ix = Math.max(0, Math.floor(bx0)); ix < Math.min(CELL, Math.ceil(bx1)); ix++) {
          for (let iz = Math.max(0, Math.floor(bz0)); iz < Math.min(CELL, Math.ceil(bz1)); iz++) {
            const y = top[ix + iz * CELL];
            if (y === -Infinity || by0 > y + 0.35 || by1 < y + 0.02) continue;
            const sx0 = Math.max(ix * SUB, Math.floor((bx0 - 0.05) * SUB));
            const sx1 = Math.min((ix + 1) * SUB, Math.ceil((bx1 + 0.05) * SUB));
            const sz0 = Math.max(iz * SUB, Math.floor((bz0 - 0.05) * SUB));
            const sz1 = Math.min((iz + 1) * SUB, Math.ceil((bz1 + 0.05) * SUB));
            for (let sx = sx0; sx < sx1; sx++) for (let sz = sz0; sz < sz1; sz++) blocked[sx + sz * N] = 1;
          }
        }
      }
    }
    const isBlocked = (x, z) => {
      const sx = Math.floor((x - x0) * SUB);
      const sz = Math.floor((z - z0) * SUB);
      if (sx < 0 || sz < 0 || sx >= N || sz >= N) return false;
      return blocked[sx + sz * N] === 1;
    };
    const nearBlocked = (x, z, d) => isBlocked(x + d, z) || isBlocked(x - d, z) || isBlocked(x, z + d) || isBlocked(x, z - d);

    const jungle = Math.hypot(x0 + CELL / 2 - PLACES.jungle.x, z0 + CELL / 2 - PLACES.jungle.z) < PLACES.jungle.radius + 70;
    const blades = Array.from({ length: 16 }, () => ({ pos: [], shape: [], lean: [], color: [] }));
    const leaves = new Batch();
    const ivy = new Batch();
    const ferns = new Batch();
    const heads = new Batch();
    const stems = new Batch();
    const caps = new Batch();
    const stalks = new Batch();
    const pebbles = new Batch();
    const embers = new Batch();
    const trunks = [];
    const noise = (x, z, s) => this.noise(x * s, z * s);

    const addBlade = (x, y, z, h, w, lx, lz, bend, col) => {
      const rank = rb();
      const b = blades[Math.min(15, Math.floor(rank * 16))];
      b.pos.push(x, y, z);
      b.shape.push(rb() * Math.PI * 2, h, w, rank);
      b.lean.push(lx, lz, bend);
      b.color.push(col.r, col.g, col.b);
    };
    const flower = (x, y, z, h, color, big = 1) => {
      const tx = x + (r() - 0.5) * 0.08;
      const tz = z + (r() - 0.5) * 0.08;
      _p.set(x, y - 0.02, z);
      _y.set(tx - x, h, tz - z);
      const len = _y.length();
      _q.setFromUnitVectors(_x.set(0, 1, 0), _y.normalize());
      stems.add(_p, _q, 1, len, 1, _c.set('#4a8a2c'));
      _p.set(tx, y + h, tz);
      _q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.6 + 0.2, r() * 6.28, (r() - 0.5) * 0.5));
      const s = (0.07 + r() * 0.04) * big;
      heads.add(_p, _q, s, s, s, _c.copy(color).multiplyScalar(0.9 + r() * 0.2));
    };

    // Every wall face here (to see how tall a wall is).
    const wallKey = (f, x, y, z) => `${f},${Math.round(x * 2)},${Math.round(y * 2)},${Math.round(z * 2)}`;
    const walls = new Set();
    for (const F of faces) {
      for (let i = 0; i < F.length; i += 11) {
        if (F[i] === KIND.WALL && F[i + 1] !== 2 && F[i + 1] !== 3) walls.add(wallKey(F[i + 1], F[i + 2], F[i + 3], F[i + 4]));
      }
    }

    for (const F of faces) {
      for (let i = 0; i < F.length; i += 11) {
        const kind = F[i];
        const f = F[i + 1];
        const bx = F[i + 2], by = F[i + 3], bz = F[i + 4], sx = F[i + 5], sy = F[i + 6], sz = F[i + 7];
        _c.setRGB(F[i + 8], F[i + 9], F[i + 10]);
        const n = FACE_NORMALS[f];

        if (f === 2 && (kind === KIND.GRASS || kind === KIND.SAND || kind === KIND.ASH)) {
          const y = by + sy / 2;
          const fx0 = bx - sx / 2, fz0 = bz - sz / 2;
          if (surfaces.surfAt(bx, bz) > y + 0.1) continue; // buried under a hill
          // Which sides drop away (the blades lean out over them).
          const drop = [
            y - surfaces.surfAt(fx0 + sx + 0.5, bz),
            y - surfaces.surfAt(fx0 - 0.5, bz),
            y - surfaces.surfAt(bx, fz0 + sz + 0.5),
            y - surfaces.surfAt(bx, fz0 - 0.5),
          ];
          if (kind === KIND.GRASS) {
            const lushN = noise(bx, bz, 0.07) * 0.6 + noise(bx + 50, bz, 0.23) * 0.4;
            const count = grassy ? (jungle ? 95 : 58 + 34 * lushN) * sx * sz * q : 0;
            const patch = noise(bx + 9, bz - 4, 0.11);
            const bloom = noise(bx - 30, bz + 70, 0.09);
            const base = _c.clone();
            for (let b = 0; b < count; b++) {
              const u = rb(), v = rb();
              const x = fx0 + u * sx, z = fz0 + v * sz;
              if (isBlocked(x, z)) continue;
              let h = jungle ? 0.3 + 0.5 * Math.pow(patch, 1.2) + rb() * 0.25 : 0.16 + 0.36 * Math.pow(patch, 1.4) + rb() * 0.12;
              if (nearBlocked(x, z, 0.5)) h *= 0.55;
              let lx = (rb() - 0.5) * 0.45, lz = (rb() - 0.5) * 0.45;
              const edges = [1 - u, u, 1 - v, v];
              for (let e = 0; e < 4; e++) {
                if (drop[e] < 0.25 || edges[e] > 0.25) continue;
                const k = ((0.25 - edges[e]) / 0.25) * (drop[e] > 0.9 ? 1.3 : 0.8);
                if (e === 0) lx += k; else if (e === 1) lx -= k; else if (e === 2) lz += k; else lz -= k;
                h *= 1.15;
              }
              const pal = jungle ? JUNGLE : MEADOW;
              const col = _c.copy(pal[(rb() * pal.length) | 0]).lerp(base, 0.35);
              if (rb() < 0.04) col.copy(DRY);
              if (!jungle) col.lerp(DRY, Math.max(0, patch - 0.62) * 0.8);
              col.multiplyScalar(0.82 + rb() * 0.3);
              addBlade(x, y - 0.02, z, h, 0.045 + rb() * 0.03, lx, lz, 1, col);
            }
            // Wildflowers, in patches (and the meadow's own flowers come as points, below).
            if (bloom > 0.62 && r() < (bloom - 0.62) * 3 * q) {
              const pal = PETALS[Math.floor(noise(bx + 200, bz, 0.05) * 7.99)];
              for (let k = 0; k < 1 + r() * 3; k++) {
                const x = fx0 + r() * sx, z = fz0 + r() * sz;
                if (!isBlocked(x, z)) flower(x, y, z, 0.22 + r() * 0.2, pal);
              }
            }
            // Ferns: lots in the jungle, now and then elsewhere (more round the trunks, below).
            if (r() < (jungle ? 0.05 : 0.004) * q * (0.5 + lushN)) {
              const x = fx0 + r() * sx, z = fz0 + r() * sz;
              if (!isBlocked(x, z)) this.fern(ferns, x, y, z, (jungle ? 1.2 : 0.8) + r() * 0.5, r);
            }
          } else if (kind === KIND.SAND) {
            // Dune grass near the grass, shells and pebbles further down the beach.
            const nearGrass = Math.max(-drop[0], -drop[1], -drop[2], -drop[3]) > -0.1 && y >= -0.05;
            const tuft = noise(bx, bz, 0.3);
            if (grassy && nearGrass && tuft > 0.55 && y > -0.2) {
              // in clumps, leaning out from the middle
              for (let k = 0; k < 2; k++) {
                const ccx = fx0 + 0.2 + rb() * (sx - 0.4), ccz = fz0 + 0.2 + rb() * (sz - 0.4);
                if (isBlocked(ccx, ccz)) continue;
                for (let bl = 0; bl < 16 * q; bl++) {
                  const a = rb() * 6.28, d = Math.sqrt(rb()) * 0.16;
                  const x = ccx + Math.cos(a) * d, z = ccz + Math.sin(a) * d;
                  addBlade(x, y - 0.02, z, 0.22 + rb() * 0.32, 0.03, Math.cos(a) * (0.25 + d * 2), Math.sin(a) * (0.25 + d * 2), 0.6, _c.copy(DUNE[(rb() * 3) | 0]).multiplyScalar(0.8 + rb() * 0.3));
                }
              }
            }
            if (r() < 0.35 * q) this.pebble(pebbles, fx0 + r() * sx, y, fz0 + r() * sz, 0.04 + r() * 0.05, r() < 0.5 ? '#e8dcc0' : '#bfb39a', r);
          } else {
            // Ash: dry grey tufts in patches, glowing embers, black pebbles.
            const tuft = noise(bx, bz, 0.25);
            if (grassy && tuft > 0.5) {
              for (let b = 0; b < 30 * (tuft - 0.5) * q; b++) {
                const x = fx0 + rb() * sx, z = fz0 + rb() * sz;
                if (isBlocked(x, z)) continue;
                addBlade(x, y - 0.02, z, 0.12 + rb() * 0.22, 0.04, (rb() - 0.5) * 0.5, (rb() - 0.5) * 0.5, 0.3, _c.copy(ASH[(rb() * 4) | 0]).multiplyScalar(0.7 + rb() * 0.4));
              }
            }
            const glow = noise(bx + 90, bz - 20, 0.4);
            if (glow > 0.6 && r() < 0.6 * q) {
              for (let k = 0; k < 3; k++) {
                const x = fx0 + r() * sx, z = fz0 + r() * sz;
                if (isBlocked(x, z)) continue;
                _p.set(x, y + 0.01, z);
                _q.setFromEuler(new THREE.Euler(r(), r() * 6, r()));
                const s = 0.025 + r() * 0.04;
                embers.add(_p, _q, s, s * 0.6, s, _c.set(r() < 0.5 ? '#ff8a2a' : '#ffcf4a'));
              }
            }
            if (r() < 0.3 * q) this.pebble(pebbles, fx0 + r() * sx, y, fz0 + r() * sz, 0.05 + r() * 0.08, r() < 0.5 ? '#2a2624' : '#3d3633', r);
          }
        } else if (kind === KIND.LEAVES) {
          // Cover the canopy blocks in leaves (not the red apples, and not the kelp down in the Deep).
          if (by < -3 || (F[i + 8] > F[i + 9] * 1.5)) continue;
          const count = f === 3 ? 1 : f === 2 ? 3 : 2;
          const fcx = bx + n[0] * sx * 0.5, fcy = by + n[1] * sy * 0.5, fcz = bz + n[2] * sz * 0.5;
          const base = _c.clone();
          for (let k = 0; k < count * Math.min(1, q * 2); k++) {
            const a = (r() - 0.5) * 1.05, b = (r() - 0.5) * 1.05;
            const ox = n[0] ? 0 : a, oy = n[1] ? 0 : (n[0] ? a : b), oz = n[2] ? 0 : b;
            _p.set(fcx + ox + n[0] * r() * 0.12, fcy + oy + n[1] * r() * 0.12, fcz + oz + n[2] * r() * 0.12);
            basis(n[0] + (r() - 0.5) * 1.2, n[1] + (r() - 0.5) * 1.2 + 0.3, n[2] + (r() - 0.5) * 1.2, r() - 0.5, r() - 0.5 + (f === 3 ? -1 : 0.4), r() - 0.5);
            const s = 0.55 + r() * 0.3;
            const col = _c.copy(LEAF_TINT[(r() * LEAF_TINT.length) | 0]).lerp(base, 0.55).multiplyScalar((f === 2 ? 1.05 : f === 3 ? 0.7 : 0.9) + r() * 0.2);
            leaves.add(_p, _q, s, s, s, col);
          }
        } else if (kind === KIND.WALL && f !== 2 && f !== 3) {
          // Ivy climbing house walls from the ground, in strands, here and there (not on stalls
          // and fences: only walls at least two blocks high).
          const fy0 = by - sy / 2;
          const ground = surfaces.surfAt(bx + n[0] * (sx / 2 + 0.5), bz + n[2] * (sz / 2 + 0.5));
          if (ground === -Infinity || Math.abs(fy0 - ground) > 0.3) continue;
          let rows = 1;
          while (rows < 8 && walls.has(wallKey(f, bx, by + rows * sy, bz))) rows++;
          if (rows * sy < 1.9) continue;
          const patch = noise(bx + n[0] * 3, bz + n[2] * 3, 0.3);
          if (patch < 0.42) continue;
          const reach = Math.min(rows * sy, 0.8 + (patch - 0.42) * 10);
          const fcx = bx + n[0] * (sx / 2 + 0.02), fcz = bz + n[2] * (sz / 2 + 0.02);
          const wide = n[0] ? sz : sx;
          const strands = 1 + (r() < 0.6 ? 1 : 0);
          for (let st = 0; st < strands; st++) {
            const a0 = (r() - 0.5) * wide * 0.8;
            const seed = r() * 6.28;
            for (let y = 0; y < reach; y += 0.085) {
              const a = a0 + Math.sin(y * 2.1 + seed) * 0.16;
              if (Math.abs(a) > wide / 2 || r() > 0.85 * Math.min(1, q * 2)) continue;
              const side = r() < 0.08 ? (r() - 0.5) * 0.7 : (r() - 0.5) * 0.12;
              _p.set(fcx + (n[0] ? r() * 0.03 : a + side), fy0 + y, fcz + (n[2] ? r() * 0.03 : a + side));
              basis(n[0] + (r() - 0.5) * 1.1, (r() - 0.5) * 0.8, n[2] + (r() - 0.5) * 1.1, r() - 0.5, 1 + r() - 0.5, r() - 0.5);
              const sc = (0.19 + r() * 0.11) * (1 - 0.45 * (y / reach));
              ivy.add(_p, _q, sc, sc, sc, _c.copy(IVY[(r() * IVY.length) | 0]).multiplyScalar(0.8 + r() * 0.35));
            }
          }
        } else if (kind === KIND.GRASS && f !== 2 && f !== 3) {
          // Vines hanging down where the grass ends at a drop.
          const ftop = by + sy / 2;
          if (surfaces.surfAt(bx, bz) > ftop + 0.1) continue;
          const below = surfaces.surfAt(bx + n[0] * (sx / 2 + 0.5), bz + n[2] * (sz / 2 + 0.5));
          const dropH = ftop - Math.max(below, -0.4);
          if (dropH < 0.9 || r() > (jungle ? 0.8 : 0.45)) continue;
          const strands = 1 + ((r() * (jungle ? 3 : 2)) | 0);
          for (let v = 0; v < strands; v++) {
            const a = (r() - 0.5) * (n[0] ? sz : sx);
            const ex = bx + n[0] * (sx / 2) + (n[0] ? 0 : a);
            const ez = bz + n[2] * (sz / 2) + (n[2] ? 0 : a);
            const len = 0.3 + r() * (dropH - 0.25) * (jungle ? 1 : 0.8);
            let sway = 0;
            for (let s = 0; s < len; s += 0.09) {
              sway += (r() - 0.5) * 0.06;
              _p.set(ex + n[0] * (0.03 + r() * 0.03) + n[2] * sway, ftop - s, ez + n[2] * (0.03 + r() * 0.03) + n[0] * sway);
              basis(n[0] + (r() - 0.5), (r() - 0.5) * 0.5, n[2] + (r() - 0.5), (r() - 0.5) * 0.8, -1, (r() - 0.5) * 0.8);
              const sc = (0.13 + r() * 0.07) * (1 - 0.4 * (s / len));
              ivy.add(_p, _q, sc, sc, sc, _c.copy(LEAF_TINT[(r() * LEAF_TINT.length) | 0]).multiplyScalar(0.75 + r() * 0.3));
            }
          }
        } else if (kind === KIND.BARK) {
          const bottom = by - sy / 2;
          const g = surfaces.surfAt(bx, bz);
          if (Math.abs(bottom - g) < 0.05) trunks.push(bx, g, bz, Math.max(sx, sz));
        } else if ((kind === KIND.DIRT || kind === KIND.COBBLE) && f === 2) {
          const y = by + sy / 2;
          if (kind === KIND.COBBLE) continue;
          const k = 0.45;
          for (let b = 0; b < k * sx * sz * q * 2; b++) {
            if (r() > 0.5) continue;
            this.pebble(pebbles, bx + (r() - 0.5) * sx, y, bz + (r() - 0.5) * sz, 0.025 + r() * 0.035, r() < 0.5 ? '#cfc4ad' : '#b0a58f', r);
          }
        }
      }
    }

    // Ferns and mushrooms round the foot of each tree.
    for (let i = 0; i < trunks.length; i += 4) {
      const tx = trunks[i], ty = trunks[i + 1], tz = trunks[i + 2], tw = trunks[i + 3];
      if (top[Math.floor(tx - x0) + Math.floor(tz - z0) * CELL] === -Infinity) continue;
      const clusters = Math.round((jungle ? 4 : 2) + r() * 2);
      for (let c = 0; c < clusters; c++) {
        const a = r() * 6.28, d = tw * 0.5 + 0.5 + r() * 1.6;
        const x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d;
        if (isBlocked(x, z) || Math.abs(surfaces.surfAt(x, z) - ty) > 0.1) continue;
        this.fern(ferns, x, ty, z, 0.7 + r() * 0.6, r);
      }
      const shrooms = Math.round(r() * 4 * q);
      for (let k = 0; k < shrooms; k++) {
        const a = r() * 6.28, d = tw * 0.5 + 0.2 + r() * 0.9;
        const x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d;
        if (isBlocked(x, z) || Math.abs(surfaces.surfAt(x, z) - ty) > 0.1) continue;
        const s = 0.7 + r() * 0.8;
        const red = r() < 0.55;
        _p.set(x, ty - 0.01, z);
        _q.identity();
        stalks.add(_p, _q, s, s, s, _c.set('#f3ead8'));
        _p.set(x, ty + 0.13 * s, z);
        _q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3));
        caps.add(_p, _q, 0.11 * s, 0.08 * s, 0.11 * s, _c.set(red ? '#d8342b' : '#b07a42'));
      }
    }

    // The meadow's own flowers (from Flowers.js).
    for (const P of points) {
      for (let i = 0; i < P.length; i += 7) {
        const x = P[i + 1], y = P[i + 2], z = P[i + 3];
        if (isBlocked(x, z)) continue;
        if (r() > q * 2) continue;
        flower(x, y, z, 0.3 + r() * 0.18, _c.setRGB(P[i + 4], P[i + 5], P[i + 6]).clone(), 1.35);
      }
    }

    // Blades, in rank order.
    let total = 0;
    for (const b of blades) total += b.pos.length / 3;
    if (total > 0) {
      const pos = new Float32Array(total * 3);
      const shape = new Float32Array(total * 4);
      const lean = new Float32Array(total * 3);
      const color = new Float32Array(total * 3);
      let o = 0;
      let lo = Infinity, hi = -Infinity;
      for (const b of blades) {
        pos.set(b.pos, o * 3);
        shape.set(b.shape, o * 4);
        lean.set(b.lean, o * 3);
        color.set(b.color, o * 3);
        o += b.pos.length / 3;
        for (let i = 1; i < b.pos.length; i += 3) {
          lo = Math.min(lo, b.pos[i]);
          hi = Math.max(hi, b.pos[i]);
        }
      }
      const bounds = new THREE.Box3(new THREE.Vector3(x0 - 1, lo - 0.2, z0 - 1), new THREE.Vector3(x0 + CELL + 1, hi + 1.2, z0 + CELL + 1));
      cell.grass = grassMesh({ pos, shape, lean, color }, bounds);
      group.add(cell.grass);
    }
    cell.parts = { leaves: leaves.done(), ivy: ivy.done(), ferns: ferns.done(), heads: heads.done(), stems: stems.done(), caps: caps.done(), stalks: stalks.done(), pebbles: pebbles.done(), embers: embers.done() };
    this.layersDirty = true;
  }

  fern(batch, x, y, z, size, r) {
    const fronds = 6 + ((r() * 4) | 0);
    const col = new THREE.Color('#3f8f2c').lerp(new THREE.Color('#79b445'), r() * 0.6).multiplyScalar(0.8 + r() * 0.3);
    _p.set(x, y - 0.02, z);
    for (let f = 0; f < fronds; f++) {
      const yaw = (f / fronds) * Math.PI * 2 + r() * 0.4;
      _q.setFromEuler(new THREE.Euler(-0.15 + r() * 0.35, yaw, 0, 'YXZ'));
      const s = size * (0.75 + r() * 0.4);
      batch.add(_p, _q, s, s, s, _c.copy(col).multiplyScalar(0.9 + r() * 0.2));
    }
  }

  pebble(batch, x, y, z, s, color, r) {
    _p.set(x, y + s * 0.12, z);
    _q.setFromEuler(new THREE.Euler(r(), r() * 6, r()));
    batch.add(_p, _q, s * (1 + r() * 0.4), s * 0.5, s, _c.set(color).multiplyScalar(0.8 + r() * 0.4));
  }
}
