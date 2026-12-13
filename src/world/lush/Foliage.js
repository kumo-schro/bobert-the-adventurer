// A light layer of living foliage over the blocks: patches of grass blades on the grass tops
// (swaying in the wind, pushed aside by whoever walks through), leaves over the tree blocks, a
// fern or a mushroom at the foot of a tree, wildflowers, dune grass on beaches and dry tufts on
// the fire island. (A lighter take on the art/lush branch, which also had ivy, vines, pebbles,
// haze and drifting motes.) It's built in 16x16 patches around the camera from what
// the blocks told lush/surfaces.js (so it follows the hills and grows wherever the world has
// grass), and patches far away are thrown out again. Only drawing: nothing here changes the game.
import * as THREE from 'three';
import { Entity } from '../../core/Entity.js';
import { surfaces, CHUNK, KIND, FACE_NORMALS } from './surfaces.js';
import { lush, PUSHERS, foliageMaterial } from './materials.js';
import { grassMesh, grassFraction, grassMaterial } from './grass.js';
import { sprigGeometry, frondGeometry, flowerHeadGeometry, stemGeometry, capGeometry, stalkGeometry } from './shapes.js';
import { createNoise2D } from '../../utils/random.js';
import { PLACES } from '../../config.js';

const CELL = CHUNK;
const SUB = 4; // the grass checks for things in its way on a grid of quarter blocks

// Materials (shared by every patch).
const MATS = {
  leaf: foliageMaterial({ transl: 0.85, flutter: 0.05, fade: true }),
  fern: foliageMaterial({ transl: 0.8, flutter: 0.05, far: lush.grassFar }),
  flower: foliageMaterial({ transl: 0.6, flutter: 0.06, center: true }),
  stem: foliageMaterial({ transl: 0.3, flutter: 0.06 }),
  cap: foliageMaterial({ transl: 0.2, flutter: 0, far: lush.grassFar, side: THREE.FrontSide }),
};
const GEOS = {
  sprig: sprigGeometry(),
  fern: frondGeometry(),
  flower: flowerHeadGeometry(),
  stem: stemGeometry(),
  cap: capGeometry(),
  stalk: stalkGeometry(),
};

// Palettes (set in sRGB, kept in linear like everything else).
const C = (hex) => new THREE.Color(hex);
const AMBER = ['#c88e36', '#c5a643', '#97a339', '#d9b850', '#b8893d', '#b39c3d'].map(C);
const MAPLE = ['#f4a036', '#ca512c', '#ee7433', '#ecb538'].map(C);
const MEADOW = ['#4c9a2c', '#62ad35', '#7dbd42', '#3f8a2a', '#8cc44c', '#5a9e30'].map(C);
const JUNGLE = ['#2f8a2a', '#3a9a2c', '#227a26', '#46a332', '#2c7f3a', '#1f6e2a'].map(C);
const DRY = C('#c2b35a');
const DUNE = ['#a7b85a', '#b9c06a', '#93a84e'].map(C);
const ASH = ['#6e645b', '#7d7166', '#5c544d', '#8a7d70'].map(C);
const LEAF_TINT = ['#3f8f2e', '#4fa336', '#5cb03c', '#367f2b', '#6bbb44', '#2f7426'].map(C);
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
  ['ferns', GEOS.fern, MATS.fern],
  ['heads', GEOS.flower, MATS.flower],
  ['stems', GEOS.stem, MATS.stem],
  ['caps', GEOS.cap, MATS.cap],
  ['stalks', GEOS.stalk, MATS.cap],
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
    this.lastCam = new THREE.Vector3(1e9, 0, 0);
    this.detail = 1; // draw distance, adjusted without rebuilding patches
    this.object3d.name = 'foliage';
    this.layers = Object.fromEntries(LAYERS.map(([name, geo, mat]) => [name, new Layer(geo, mat)]));
  }

  onAdd(game) {
    game.foliage = this;
    this.baseGrassFar = 38;
    this.baseLeafFar = 60;
    lush.grassFar.value = this.baseGrassFar;
    lush.leafFar.value = this.baseLeafFar;
  }

  addSamples(group) {
    for (const [, geo, mat] of [['leaves', GEOS.sprig, MATS.leaf], ...LAYERS]) {
      const mesh = new THREE.InstancedMesh(geo, mat, 1);
      mesh.setColorAt(0, mat.color);
      group.add(mesh);
    }
    group.add(new THREE.Mesh(new THREE.InstancedBufferGeometry(), grassMaterial));
  }

  /** Before drawing: grow patches near the camera, drop far ones, move the wind and the pushers. */
  prepare(game) {
    const cam = game.camera.position;
    lush.time.value = game.elapsed;
    surfaces.resolve(game.scene);
    this.updatePushers(game);

    // Pulled far back, the grass reaches a bit further (it's thin out there, so it costs little).
    const pulled = Math.max(0, (game.cameraRig?.zoom ?? 0) - 14);
    const gfar = lush.grassFar.value = (this.baseGrassFar + Math.min(24, pulled * 0.8)) * this.detail;
    const far = lush.leafFar.value = (this.baseLeafFar + Math.min(18, pulled * 0.6)) * this.detail;
    const travel = cam.distanceTo(this.lastCam);
    if (this.growing || travel > 1 || this.lastVersion !== surfaces.version || Math.abs(far - this.lastFar) > 1) {
      this.lastCam.copy(cam);
      this.lastVersion = surfaces.version;
      this.lastFar = far;
      const want = [];
      const c0x = Math.floor((cam.x - far) / CELL);
      const c1x = Math.floor((cam.x + far) / CELL);
      const c0z = Math.floor((cam.z - far) / CELL);
      const c1z = Math.floor((cam.z + far) / CELL);
      for (let cx = c0x; cx <= c1x; cx++) {
        for (let cz = c0z; cz <= c1z; cz++) {
          const ch = surfaces.chunk(cx, cz);
          if (!ch?.hasFaces) continue;
          const d = this.cellDistance(cx, cz, cam, true);
          if (d > far + 2) continue;
          const key = surfaces.key(cx, cz);
          const cell = this.cells.get(key);
          const grassy = d < gfar + (cell?.grassy ? 18 : 5);
          if (cell && cell.sig === ch.version && cell.grassy === grassy) continue;
          want.push({ ch, key, d, grassy });
        }
      }
      // Travel used to grow the entire new island in one frame. Always draw the nearest
      // ground first, then stream the rest, including during a boat trip or a teleport.
      want.sort((a, b) => a.d - b.d);
      const until = performance.now() + (travel > 30 ? 5 : 1.8);
      this.growing = false;
      for (const { ch, key, grassy } of want) {
        this.dispose(key);
        this.build(ch, key, grassy);
        if (performance.now() >= until) {
          this.growing = true;
          break;
        }
      }
      for (const [key, cell] of this.cells) {
        const distance = this.cellDistance(cell.cx, cell.cz, cam, true);
        if (distance > far + 14 || !surfaces.chunk(cell.cx, cell.cz)?.hasFaces) this.dispose(key);
        else cell.group.visible = distance <= far + 2;
      }
    }
    if (this.layersDirty) {
      this.layersDirty = false;
      const cells = [...this.cells.values()].filter((c) => c.parts);
      for (const [name] of LAYERS) this.layers[name].fill(this.object3d, cells.map((c) => c.parts[name]));
    }
    // Draw only as many blades as can be seen from here (they're in rank order).
    const gf = lush.grassFar.value;
    lush.grassDensity.value = this.detail;
    for (const cell of this.cells.values()) {
      if (!cell.grass) continue;
      const d = this.cellDistance(cell.cx, cell.cz, cam, false);
      const f = Math.min(1, grassFraction(d, gf) * this.detail + 0.065);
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

  dispose(key) {
    const cell = this.cells.get(key);
    if (!cell) return;
    this.object3d.remove(cell.group);
    cell.grass?.geometry.dispose();
    cell.canopy?.dispose();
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

  build(ch, key, grassy) {
    const { cx, cz, version: sig } = ch;
    const x0 = cx * CELL;
    const z0 = cz * CELL;
    const r = rng(cx * 73856093 ^ cz * 19349663);
    const rb = rng(cx * 83492791 ^ cz * 2654435761); // (the blades' own, so the rest grows the same with or without them)
    const q = 0.88;
    const faces = [], boxes = [];
    for (const layer of ch.layers.values()) {
      faces.push(layer.faces.a.subarray(0, layer.faces.length));
      boxes.push(layer.boxes.a.subarray(0, layer.boxes.length));
    }
    const group = new THREE.Group();
    const cell = { cx, cz, group, sig, grassy, grass: null, top: -Infinity };
    this.cells.set(key, cell);
    this.object3d.add(group);

    // Where the ground tops are in this patch (to see what stands on them).
    const top = new Float32Array(CELL * CELL).fill(-Infinity);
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
    const amber = Math.hypot(x0 + CELL / 2 - PLACES.pathIsle.x, z0 + CELL / 2 - PLACES.pathIsle.z) < PLACES.pathIsle.radius + 60;
    const palette = jungle ? JUNGLE : amber ? AMBER : MEADOW;
    const leafTint = amber ? MAPLE : LEAF_TINT;
    const blades = Array.from({ length: 16 }, () => ({ pos: [], shape: [], lean: [], color: [] }));
    const leaves = new Batch();
    const ferns = new Batch();
    const heads = new Batch();
    const stems = new Batch();
    const caps = new Batch();
    const stalks = new Batch();
    const trunks = [];
    const noise = (x, z, s) => this.noise(x * s, z * s);

    const addBlade = (x, y, z, h, w, lx, lz, bend, col) => {
      const rank = rb();
      const b = blades[Math.min(15, Math.floor(rank * 16))];
      b.pos.push(x, y, z);
      // Keep exact world positions, pack bounded local values into normalized
      // integers. The shader unpacks yaw, height and lean (26 bytes vs 52).
      b.shape.push(Math.round(rb() * 65535), Math.round(h * 32767.5), Math.round(w * 65535), Math.round(rank * 65535));
      b.lean.push(Math.round(lx * 63.5), Math.round(lz * 63.5), Math.round(bend * 127));
      b.color.push(Math.round(Math.min(1, col.r) * 255), Math.round(Math.min(1, col.g) * 255), Math.round(Math.min(1, col.b) * 255));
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
            // in patches: thick here, a few blades there, bare in between
            const thick = Math.min(1, Math.max(0, (lushN - 0.32) / 0.4));
            const count = grassy ? (jungle ? 36 : 4 + 36 * thick * thick) * sx * sz * q : 0;
            const patch = noise(bx + 9, bz - 4, 0.11);
            const bloom = noise(bx - 30, bz + 70, 0.09);
            const base = _c.clone();
            for (let b = 0; b < count; b++) {
              const u = rb(), v = rb();
              const x = fx0 + u * sx, z = fz0 + v * sz;
              if (isBlocked(x, z)) continue;
              let h = jungle ? 0.26 + 0.4 * Math.pow(patch, 1.2) + rb() * 0.2 : 0.13 + 0.28 * Math.pow(patch, 1.4) + rb() * 0.1;
              if (nearBlocked(x, z, 0.5)) h *= 0.55;
              let lx = (rb() - 0.5) * 0.45, lz = (rb() - 0.5) * 0.45;
              const edges = [1 - u, u, 1 - v, v];
              for (let e = 0; e < 4; e++) {
                if (drop[e] < 0.25 || edges[e] > 0.25) continue;
                const k = ((0.25 - edges[e]) / 0.25) * (drop[e] > 0.9 ? 1.3 : 0.8);
                if (e === 0) lx += k; else if (e === 1) lx -= k; else if (e === 2) lz += k; else lz -= k;
                h *= 1.15;
              }
              const col = _c.copy(palette[(rb() * palette.length) | 0]).lerp(base, 0.35);
              if (rb() < 0.04) col.copy(DRY);
              if (!jungle) col.lerp(DRY, Math.max(0, patch - 0.62) * 0.8);
              col.multiplyScalar(0.82 + rb() * 0.3);
              addBlade(x, y - 0.02, z, h, 0.045 + rb() * 0.03, lx, lz, 1, col);
            }
            // Wildflowers, in patches.
            if (bloom > 0.62 && r() < (bloom - 0.62) * 3 * q) {
              const pal = PETALS[Math.floor(noise(bx + 200, bz, 0.05) * 7.99)];
              for (let k = 0; k < 1 + r() * 3; k++) {
                const x = fx0 + r() * sx, z = fz0 + r() * sz;
                if (!isBlocked(x, z)) flower(x, y, z, 0.22 + r() * 0.2, pal);
              }
            }
            // Ferns: lots in the jungle, now and then elsewhere (more round the trunks, below).
            if (jungle && r() < 0.025 * q * (0.5 + lushN)) {
              const x = fx0 + r() * sx, z = fz0 + r() * sz;
              if (!isBlocked(x, z)) this.fern(ferns, x, y, z, (jungle ? 1.2 : 0.8) + r() * 0.5, r);
            }
          } else if (kind === KIND.SAND) {
            // Dune grass near the grass.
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
          } else {
            // Ash: dry grey tufts in patches.
            const tuft = noise(bx, bz, 0.25);
            if (grassy && tuft > 0.5) {
              for (let b = 0; b < 30 * (tuft - 0.5) * q; b++) {
                const x = fx0 + rb() * sx, z = fz0 + rb() * sz;
                if (isBlocked(x, z)) continue;
                addBlade(x, y - 0.02, z, 0.12 + rb() * 0.22, 0.04, (rb() - 0.5) * 0.5, (rb() - 0.5) * 0.5, 0.3, _c.copy(ASH[(rb() * 4) | 0]).multiplyScalar(0.7 + rb() * 0.4));
              }
            }
          }
        } else if (kind === KIND.LEAVES) {
          // Cover the canopy blocks in leaves (not the red apples, and not the kelp down in the Deep).
          if (by < -3 || (!amber && F[i + 8] > F[i + 9] * 1.5)) continue;
          const count = f === 3 ? 0.35 : f === 2 ? 1.5 : 1;
          const fcx = bx + n[0] * sx * 0.5, fcy = by + n[1] * sy * 0.5, fcz = bz + n[2] * sz * 0.5;
          const base = _c.clone();
          for (let k = 0; k < count && (k + 1 <= count || r() < count - k); k++) {
            const a = (r() - 0.5) * 1.05, b = (r() - 0.5) * 1.05;
            const ox = n[0] ? 0 : a, oy = n[1] ? 0 : (n[0] ? a : b), oz = n[2] ? 0 : b;
            _p.set(fcx + ox + n[0] * r() * 0.12, fcy + oy + n[1] * r() * 0.12, fcz + oz + n[2] * r() * 0.12);
            basis(n[0] + (r() - 0.5) * 1.2, n[1] + (r() - 0.5) * 1.2 + 0.3, n[2] + (r() - 0.5) * 1.2, r() - 0.5, r() - 0.5 + (f === 3 ? -1 : 0.4), r() - 0.5);
            const s = 0.55 + r() * 0.3;
            const col = _c.copy(leafTint[(r() * leafTint.length) | 0]).lerp(base, 0.55).multiplyScalar((f === 2 ? 1.05 : f === 3 ? 0.7 : 0.9) + r() * 0.2);
            leaves.add(_p, _q, s, s, s, col);
          }
        } else if (kind === KIND.BARK) {
          const bottom = by - sy / 2;
          const g = surfaces.surfAt(bx, bz);
          if (Math.abs(bottom - g) < 0.05) trunks.push(bx, g, bz, Math.max(sx, sz));
        }
      }
    }

    // Ferns and mushrooms round the foot of each tree.
    for (let i = 0; i < trunks.length; i += 4) {
      const tx = trunks[i], ty = trunks[i + 1], tz = trunks[i + 2], tw = trunks[i + 3];
      if (top[Math.floor(tx - x0) + Math.floor(tz - z0) * CELL] === -Infinity) continue;
      const clusters = Math.round((jungle ? 2 : 0.3) + r() * 1.2);
      for (let c = 0; c < clusters; c++) {
        const a = r() * 6.28, d = tw * 0.5 + 0.5 + r() * 1.6;
        const x = tx + Math.cos(a) * d, z = tz + Math.sin(a) * d;
        if (isBlocked(x, z) || Math.abs(surfaces.surfAt(x, z) - ty) > 0.1) continue;
        this.fern(ferns, x, ty, z, 0.7 + r() * 0.6, r);
      }
      const shrooms = r() < 0.35 ? Math.round(r() * 2 * q) : 0;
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

    // Blades, in rank order.
    let total = 0;
    for (const b of blades) total += b.pos.length / 3;
    if (total > 0) {
      const pos = new Float32Array(total * 3);
      const shape = new Uint16Array(total * 4);
      const lean = new Int8Array(total * 3);
      const color = new Uint8Array(total * 3);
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
    // Leaves are by far the biggest batch. Keep static GPU buffers per patch so moving
    // one tile doesn't copy the whole forest, and the camera can cull what is behind it.
    const n = leaves.c.length / 3;
    if (n > 0) {
      const mesh = cell.canopy = new THREE.InstancedMesh(GEOS.sprig, MATS.leaf, n);
      mesh.instanceMatrix.array.set(leaves.m);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(leaves.c), 3);
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      mesh.boundingSphere.radius += 0.4; // wind
      group.add(mesh);
    }
    cell.parts = { ferns: ferns.done(), heads: heads.done(), stems: stems.done(), caps: caps.done(), stalks: stalks.done() };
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
}
