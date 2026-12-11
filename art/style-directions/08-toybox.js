// 08 · Toy-box diorama: the island as a wooden-block model on a bedroom table, shot like a macro
// photo. Progressive: every frame jitters the camera across a lens aperture (real depth of
// field), the window light across an area (soft shadows) and a "sky" light over the hemisphere
// (ambient occlusion), and all frames are averaged in a float buffer.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { renderer as makeRenderer, camera as makeCamera, ready, rng, WIDTH, HEIGHT } from './common.js';
import { voxelize, PRIMS, M, MATERIALS, FLOWERS, TUFTS, CAMERA, terrainHeight } from './scene.js';

const TABLE_Y = -1;
const rand = rng(8);

// ---- painted wood: grain injected into MeshPhysicalMaterial ----------------------------------
const GRAIN_GLSL = /* glsl */ `
varying vec3 vGrainPos;
varying vec3 vGrainSeed;
uniform float uGrain;
uniform float uGrainScale;
float gHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float gNoise(vec3 x) {
  vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(gHash(i), gHash(i + vec3(1, 0, 0)), f.x), mix(gHash(i + vec3(0, 1, 0)), gHash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(gHash(i + vec3(0, 0, 1)), gHash(i + vec3(1, 0, 1)), f.x), mix(gHash(i + vec3(0, 1, 1)), gHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float woodGrain(vec3 p, vec3 seed) {
  vec3 q = p * uGrainScale + seed * 1.37;
  float sel = step(0.5, fract(seed.x * 0.37 + seed.z * 0.71 + seed.y * 0.13));
  float along = mix(q.x, q.z, sel);
  vec2 rc = mix(q.yz, q.yx, sel) + vec2(2.3 + fract(seed.x * 0.1), 1.1);
  float r = length(rc) * 7.0 + gNoise(q * 1.3) * 2.2 + gNoise(vec3(along * 0.5, rc * 2.0)) * 0.8;
  float rings = smoothstep(0.15, 0.55, abs(fract(r) - 0.5) * 2.0);
  float fibers = gNoise(vec3(along * 1.5, rc * 30.0));
  return rings * 0.75 + fibers * 0.25;
}
`;

function woodify(material, { grain = 0.25, scale = 1, instanced = false } = {}) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = { value: grain };
    shader.uniforms.uGrainScale = { value: scale };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGrainPos;\nvarying vec3 vGrainSeed;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vGrainPos = position; vGrainSeed = instanceMatrix[3].xyz;
        #else
          vGrainPos = (modelMatrix * vec4(position, 1.0)).xyz; vGrainSeed = vec3(0.0);
        #endif`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GRAIN_GLSL)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wg = woodGrain(vGrainPos, vGrainSeed);
        diffuseColor.rgb *= mix(1.0 - uGrain, 1.0 + uGrain * 0.25, wg);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor *= mix(1.25, 0.85, wg);`);
  };
  material.customProgramCacheKey = () => `wood${instanced}`;
  return material;
}

const paint = (color, opts = {}) => woodify(new THREE.MeshPhysicalMaterial({
  color, roughness: opts.rough ?? 0.5, clearcoat: opts.clearcoat ?? 0.35, clearcoatRoughness: 0.35,
  emissive: opts.emissive ?? '#000000', emissiveIntensity: opts.emissiveIntensity ?? 0,
}), { grain: opts.grain ?? 0.16, scale: opts.scale ?? 1 });

const plastic = (color, opts = {}) => new THREE.MeshPhysicalMaterial({
  color, roughness: opts.rough ?? 0.32, clearcoat: 0.9, clearcoatRoughness: 0.12, sheen: 0.3, sheenColor: '#ffffff',
  metalness: opts.metal ?? 0, emissive: opts.emissive ?? '#000000', emissiveIntensity: opts.emissiveIntensity ?? 0,
});

// ---- the blocks ------------------------------------------------------------------------------
const BLOCK_COLORS = {
  [M.GRASS]: '#56b33a', [M.DIRT]: '#c99560', [M.SAND]: '#f2cf72', [M.STONE]: '#97a2b0', [M.PATH]: '#ead6ad',
};

function buildBlocks(scene) {
  const vox = voxelize(1, { bounds: { min: [-24, TABLE_Y, -22], max: [24, 14, 22] }, water: false, objects: false });
  const { data, nx, ny, nz, origin, step } = vox;
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 0 : data[x + nx * (y + ny * z)]);
  const tops = new Map(); // column top heights, so the objects can stand on the blocks
  const list = [];
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const m = at(x, y, z);
    if (!m) continue;
    const key = `${x},${z}`;
    tops.set(key, Math.max(tops.get(key) ?? -1e9, origin[1] + (y + 1) * step));
    // keep every block near the surface (looking down the seams you'd otherwise see through)
    let buried = true;
    for (let dz = -1; dz <= 1 && buried; dz++) for (let dy = 0; dy <= 1 && buried; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!at(x + dx, y + dy, z + dz) && y + dy < ny) { buried = false; break; }
    }
    if (buried) continue;
    list.push([x, y, z, m]);
  }
  const geo = new RoundedBoxGeometry(0.97, 0.97, 0.97, 3, 0.1);
  const mat = woodify(new THREE.MeshPhysicalMaterial({ roughness: 0.55, clearcoat: 0.3, clearcoatRoughness: 0.4 }), { grain: 0.2, scale: 1.0, instanced: true });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  const m4 = new THREE.Matrix4(), c = new THREE.Color();
  list.forEach(([x, y, z, m], i) => {
    m4.makeTranslation(origin[0] + (x + 0.5) * step, origin[1] + (y + 0.5) * step, origin[2] + (z + 0.5) * step);
    mesh.setMatrixAt(i, m4);
    c.set(BLOCK_COLORS[m] ?? MATERIALS[m].color);
    c.offsetHSL((rand() - 0.5) * 0.025, (rand() - 0.5) * 0.08, (rand() - 0.5) * 0.06);
    mesh.setColorAt(i, c);
  });
  mesh.castShadow = mesh.receiveShadow = true;
  scene.add(mesh);
  const topAt = (wx, wz) => tops.get(`${Math.floor((wx - origin[0]) / step)},${Math.floor((wz - origin[2]) / step)}`) ?? TABLE_Y;
  return { topAt, count: list.length };
}

// ---- the toys on the island -----------------------------------------------------------------
function roundedBox(h, mat, r) {
  const rr = Math.min(r, Math.min(...h) * 0.95);
  return new THREE.Mesh(new RoundedBoxGeometry(h[0] * 2, h[1] * 2, h[2] * 2, 3, rr), mat);
}

function buildToys(scene, topAt) {
  const groups = {};
  for (const prim of PRIMS) (groups[prim.group] ??= []).push(prim);
  // Each group stands on the blocks under it (the blocks are terraced, the scene is smooth)
  const anchor = { house: [7, -4], tree: [-6.5, -2.5], lantern: [3.2, 2.0], bobert: [0.2, 5.2], sword: [0.2, 5.2], slime: [4.6, 7.4] };
  const pine = { 0: [-12, 4], 1: [-10.2, 7.2] };
  const mats = {
    [M.WALLSTONE]: paint('#b9b4a8'), [M.PLANK]: paint('#d69a5c', { grain: 0.3 }), [M.BARK]: paint('#7a4a28', { grain: 0.3 }),
    [M.ROOF]: paint('#6a45d0', { rough: 0.4, clearcoat: 0.6 }), [M.BRICK]: paint('#c0533e'), [M.DOOR]: paint('#6b3f22'),
    [M.GOLD]: plastic('#f2c233', { metal: 0.9, rough: 0.25 }), [M.WINDOW]: paint('#ffd774', { emissive: '#ffc84a', emissiveIntensity: 0.8 }),
    [M.LEAVES]: paint('#3fae3a', { rough: 0.35, clearcoat: 0.8, grain: 0.1 }), [M.PINE]: paint('#2a8a4c', { rough: 0.4, clearcoat: 0.6, grain: 0.1 }),
    [M.STONE]: new THREE.MeshPhysicalMaterial({ color: '#8f949c', roughness: 0.75 }),
    [M.IRON]: paint('#2c2c34', { rough: 0.4 }), [M.GLOW]: plastic('#ffcf6a', { emissive: '#ffb347', emissiveIntensity: 4 }),
    // Bobert: a glossy soft-plastic figure
    [M.SKIN]: plastic('#ffc896'), [M.SHIRT]: plastic('#ff3f5f'), [M.PANTS]: plastic('#3355ff'), [M.HAIR]: plastic('#6b3e1f'),
    [M.SHOE]: plastic('#2b2b2b'), [M.EYEBLACK]: plastic('#111111', { rough: 0.15 }), [M.CHEEK]: plastic('#f59a9a'),
    [M.STEEL]: plastic('#dfe6ee', { metal: 1, rough: 0.18 }), [M.EYEWHITE]: plastic('#ffffff', { rough: 0.15 }),
    // the slime: a squishy jelly toy
    [M.SLIME]: new THREE.MeshPhysicalMaterial({
      color: '#8dff7a', roughness: 0.15, transmission: 0.85, thickness: 0.9, ior: 1.38,
      attenuationColor: '#5fe05a', attenuationDistance: 2.5, clearcoat: 1, clearcoatRoughness: 0.12,
      emissive: '#2a8a20', emissiveIntensity: 0.35,
    }),
  };
  let pineIndex = 0;
  const pineCount = {};
  for (const [name, list] of Object.entries(groups)) {
    const group = new THREE.Group();
    for (const prim of list) {
      const mat = mats[prim.mat] ?? paint(MATERIALS[prim.mat].color);
      let mesh;
      const [cx, cy, cz0] = prim.c;
      // the slime toy's eyes are glued on the outside of the jelly
      const cz = name === 'slime' && prim.mat !== M.SLIME ? cz0 + 0.1 : cz0;
      switch (prim.type) {
        case 'box': {
          const r = name === 'bobert' ? Math.min(...prim.h) * 0.45 : name === 'house' ? 0.08 : 0.04;
          mesh = roundedBox(prim.h, mat, r);
          mesh.position.set(cx, cy, cz);
          mesh.rotation.y = prim.rotY ?? 0;
          break;
        }
        case 'ellipsoid':
          mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), mat);
          mesh.position.set(cx, cy, cz);
          mesh.scale.set(...prim.r);
          break;
        case 'cylinder':
          mesh = new THREE.Mesh(new THREE.CylinderGeometry(prim.r, prim.r * 1.08, prim.height, 32), mat);
          mesh.position.set(cx, cy + prim.height / 2, cz);
          break;
        case 'cone':
          mesh = new THREE.Mesh(new THREE.ConeGeometry(prim.r, prim.height, 40, 1), mat);
          mesh.position.set(cx, cy + prim.height / 2, cz);
          break;
        case 'roof': {
          // two painted slabs on a plank gable
          const [hx, hy, hz] = prim.h;
          const shape = new THREE.Shape([new THREE.Vector2(-hz + 0.4, 0), new THREE.Vector2(hz - 0.4, 0), new THREE.Vector2(0, hy - 0.3)]);
          const gable = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: hx * 2 - 0.8, bevelEnabled: false }), mats[M.PLANK]);
          gable.geometry.translate(0, 0, -(hx - 0.4));
          gable.geometry.rotateY(Math.PI / 2);
          gable.position.set(cx, cy, cz);
          gable.castShadow = gable.receiveShadow = true;
          group.add(gable);
          const len = Math.hypot(hy, hz), ang = Math.atan2(hy, hz);
          for (const s of [-1, 1]) {
            const slab = roundedBox([hx, 0.18, len / 2 + 0.15], mat, 0.08);
            slab.rotation.x = s * ang;
            slab.position.set(cx, cy + hy / 2 + 0.12, cz + s * (hz / 2) - s * 0.02);
            slab.castShadow = slab.receiveShadow = true;
            group.add(slab);
          }
          continue;
        }
      }
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    }
    // Stand each group on the blocks under it
    if (name === 'pine') {
      // two pines in one group: split them
      const children = [...group.children];
      for (const [k, [px, pz]] of Object.entries(pine)) {
        const sub = new THREE.Group();
        children.slice(k * 4, k * 4 + 4).forEach((ch) => sub.add(ch));
        sub.position.y = topAt(px, pz) - terrainHeight(px, pz);
        scene.add(sub);
      }
      continue;
    }
    if (name === 'rock') {
      for (const ch of [...group.children]) {
        ch.position.y += topAt(ch.position.x, ch.position.z) - terrainHeight(ch.position.x, ch.position.z) - 0.15;
        scene.add(ch);
      }
      continue;
    }
    const a = anchor[name];
    if (a) {
      let dy = topAt(a[0], a[1]) - terrainHeight(a[0], a[1]);
      if (name === 'house') dy = topAt(a[0], a[1]) - 3.5;
      group.position.y = dy;
    }
    scene.add(group);
  }
  void pineIndex; void pineCount;

  // Flowers: wooden pegs with painted bead heads
  const stem = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 8), paint('#3c9a3a', { grain: 0.05 }), FLOWERS.length);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 16, 12), plastic('#ffffff', { rough: 0.25 }), FLOWERS.length);
  const m4 = new THREE.Matrix4();
  FLOWERS.forEach((fl, i) => {
    const y = topAt(fl.x, fl.z);
    stem.setMatrixAt(i, m4.makeTranslation(fl.x, y + 0.25, fl.z));
    head.setMatrixAt(i, m4.makeTranslation(fl.x, y + 0.55, fl.z));
    head.setColorAt(i, new THREE.Color(fl.mat === M.FLOWER_RED ? '#ff3355' : '#ffd23f'));
  });
  for (const m of [stem, head]) { m.castShadow = m.receiveShadow = true; scene.add(m); }
  // Grass tufts: little felt-green plastic spikes
  const tufts = TUFTS.filter((_, i) => i % 2 === 0);
  const tuft = new THREE.InstancedMesh(new THREE.ConeGeometry(0.07, 0.42, 6), plastic('#4fc23a', { rough: 0.5 }), tufts.length * 3);
  let n = 0;
  for (const t of tufts) {
    const y = topAt(t.x, t.z);
    for (let k = 0; k < 3; k++) {
      const a = rand() * 6.28;
      m4.makeRotationZ((rand() - 0.5) * 0.4).setPosition(t.x + Math.cos(a) * 0.12, y + 0.18, t.z + Math.sin(a) * 0.12);
      tuft.setMatrixAt(n++, m4);
    }
  }
  tuft.castShadow = tuft.receiveShadow = true;
  scene.add(tuft);
}

// ---- the sea: a crumpled sheet of blue cellophane -------------------------------------------
function hash2(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function buildSea(scene) {
  const W = 54, D = 50, seg = 110;
  const geo = new THREE.PlaneGeometry(W, D, seg, seg).toNonIndexed();
  geo.rotateX(-Math.PI / 2);
  geo.rotateY(0.12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let h = 0;
    // ridged noise = sharp creases, like crumpled film
    h += 0.6 * (1 - Math.abs(vnoise(x * 0.12, z * 0.12) * 2 - 1));
    h += 0.35 * (1 - Math.abs(vnoise(x * 0.32 + 7, z * 0.32 + 3) * 2 - 1));
    h += 0.12 * (1 - Math.abs(vnoise(x * 0.8 + 1, z * 0.8 + 9) * 2 - 1));
    // the edges lift a little, as a loose sheet does
    const ex = Math.max(0, Math.abs(x) - W / 2 + 4), ez = Math.max(0, Math.abs(z) - D / 2 + 4);
    h += 0.06 * (ex * ex + ez * ez);
    pos.setY(i, TABLE_Y + 0.04 + h);
  }
  geo.computeVertexNormals(); // non-indexed: each little facet keeps its own normal
  const mat = new THREE.MeshPhysicalMaterial({
    color: '#3aa0f0', roughness: 0.14, metalness: 0.0, transmission: 0.45, thickness: 0.05, ior: 1.5,
    iridescence: 0.85, iridescenceIOR: 1.3, iridescenceThicknessRange: [200, 600], clearcoat: 1, clearcoatRoughness: 0.12,
    envMapIntensity: 1.6,
    specularIntensity: 1, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  scene.add(mesh);
  // a sheet of blue paper under the film so it reads as sea, not table
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(W - 1.5, D - 1.5), new THREE.MeshStandardMaterial({ color: '#5cc0ff', roughness: 0.9 }));
  paper.rotation.set(-Math.PI / 2, 0, 0.12);
  paper.position.y = TABLE_Y + 0.02;
  paper.receiveShadow = true;
  scene.add(paper);
}

// ---- the bedroom: table, wall, window, shelves, lamp, fairy lights ----------------------------
function wallpaperTexture() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#9fc6e6';
  g.fillRect(0, 0, 1024, 512);
  for (let x = 0; x < 1024; x += 64) { g.fillStyle = 'rgba(255,255,255,0.18)'; g.fillRect(x, 0, 22, 512); }
  const r = rng(3);
  for (let i = 0; i < 70; i++) {
    const x = r() * 1024, y = r() * 512, s = 6 + r() * 10;
    g.fillStyle = r() < 0.5 ? '#fff6c8' : '#ffffff';
    g.beginPath();
    for (let k = 0; k < 10; k++) {
      const a = (k / 10) * Math.PI * 2 - Math.PI / 2, rr = k % 2 ? s * 0.45 : s;
      g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
    }
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 1);
  return t;
}

function buildRoom(scene) {
  // the table
  const table = new THREE.Mesh(new THREE.BoxGeometry(260, 2, 260), paint('#b88552', { grain: 0.35, scale: 0.22, rough: 0.45, clearcoat: 0.5 }));
  table.position.set(0, TABLE_Y - 1, 0);
  table.receiveShadow = true;
  scene.add(table);

  const fwd = new THREE.Vector3(CAMERA.target[0] - CAMERA.position[0], 0, CAMERA.target[2] - CAMERA.position[2]).normalize();
  const right = new THREE.Vector3(-fwd.z, 0, fwd.x); // camera's right on the ground
  const room = new THREE.Group();
  room.position.copy(fwd.clone().multiplyScalar(52));
  room.rotation.y = Math.atan2(-fwd.x, -fwd.z);
  scene.add(room);
  // wall (local: x = right, y = up, the wall faces +z, towards the camera)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(300, 80), new THREE.MeshStandardMaterial({ map: wallpaperTexture(), roughness: 0.95 }));
  wall.position.set(0, 39, 0);
  wall.receiveShadow = true;
  room.add(wall);
  const skirting = new THREE.Mesh(new THREE.BoxGeometry(300, 2.5, 1), new THREE.MeshStandardMaterial({ color: '#f4efe6', roughness: 0.6 }));
  skirting.position.set(0, TABLE_Y + 1.25, 0.5);
  room.add(skirting);
  // the window with afternoon sun behind it
  const win = new THREE.Group();
  win.position.set(30, 13, 0.3);
  room.add(win);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(22, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff1c9').multiplyScalar(3.2) }));
  win.add(sky);
  const frameMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.5 });
  for (const [w, h, x, y] of [[23, 1, 0, 10], [23, 1.4, 0, -10], [1, 21, -11, 0], [1, 21, 11, 0], [0.6, 20, 0, 0], [22, 0.6, 0, 0]]) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.8), frameMat);
    bar.position.set(x, y, 0.3);
    win.add(bar);
  }
  // curtains
  for (const s of [-1, 1]) {
    const cg = new THREE.PlaneGeometry(7, 26, 40, 1);
    const p = cg.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, 0.8 * Math.sin(p.getX(i) * 2.2));
    cg.computeVertexNormals();
    const curtain = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: '#f08aa8', roughness: 0.9, side: THREE.DoubleSide }));
    curtain.position.set(30 + s * 14, 12, 1.5);
    room.add(curtain);
  }
  // a shelf with toys
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(26, 0.8, 4), paint('#f5f0e8', { grain: 0.05 }));
  shelf.position.set(-22, 14, 2);
  room.add(shelf);
  const toyCols = ['#ff5a5a', '#ffd23f', '#3fb4ff', '#6ad06a', '#b36bff', '#ff9a3f'];
  for (let i = 0; i < 9; i++) {
    const s = 1.4 + rand() * 1.8;
    const geo = i % 3 === 0 ? new THREE.SphereGeometry(s * 0.6, 24, 16) : new RoundedBoxGeometry(s, s * (1 + rand()), s, 2, 0.2);
    const toy = new THREE.Mesh(geo, plastic(toyCols[i % toyCols.length]));
    geo.computeBoundingBox();
    toy.position.set(-33 + i * 2.6, 14.4 - geo.boundingBox.min.y, 2);
    room.add(toy);
  }
  // books on the table, at the back left
  for (let i = 0; i < 6; i++) {
    const h = 5 + rand() * 3;
    const book = new THREE.Mesh(new RoundedBoxGeometry(1.4, h, 6, 2, 0.15), paint(toyCols[(i + 2) % 6], { grain: 0.03 }));
    book.position.set(-44 + i * 1.5, TABLE_Y + h / 2, 5);
    book.rotation.z = i === 5 ? -0.25 : 0;
    room.add(book);
  }
  // the desk lamp
  const lamp = new THREE.Group();
  lamp.position.set(-14, TABLE_Y, 8);
  room.add(lamp);
  const lampMat = plastic('#ffcf3f');
  const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.5, 0.6, 32), lampMat);
  base.position.y = 0.3;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 9, 12), lampMat);
  arm.position.set(0.8, 4.8, 0); arm.rotation.z = -0.2;
  const shade = new THREE.Mesh(new THREE.ConeGeometry(2.4, 3, 32, 1, true), plastic('#ffcf3f'));
  shade.position.set(1.8, 9.2, 0.6); shade.rotation.z = 0.5;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(1.5, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9a0').multiplyScalar(4) }));
  bulb.position.set(2.4, 8.2, 0.6);
  lamp.add(base, arm, shade, bulb);
  const lampLight = new THREE.PointLight('#ffc47a', 260, 60, 2);
  lampLight.position.set(2.4, 7.5, 1.5);
  lamp.add(lampLight);
  // fairy lights strung along the wall: they turn into big soft bokeh balls
  const bulbGeo = new THREE.SphereGeometry(0.5, 12, 8);
  const fairyCols = ['#ffd36b', '#ff9ec7', '#9ee7ff', '#c3ff9e', '#ffb56b'];
  for (let i = 0; i < 46; i++) {
    const u = i / 45;
    const x = -60 + u * 120;
    const y = 10.5 - 3.5 * Math.sin(((u * 4) % 1) * Math.PI);
    const b = new THREE.Mesh(bulbGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(fairyCols[i % fairyCols.length]).multiplyScalar(7) }));
    b.position.set(x, y, 1.5);
    room.add(b);
  }
  // a crayon lying close to the lens, at the front (big foreground blur)
  const crayon = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 9, 6), plastic('#ff8a1f', { rough: 0.6 }));
  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 6), plastic('#ff8a1f', { rough: 0.6 }));
  tip.position.y = 5.3;
  crayon.add(body, tip);
  crayon.rotation.set(Math.PI / 2, 0, 0.9);
  crayon.position.copy(new THREE.Vector3(...CAMERA.position).add(fwd.clone().multiplyScalar(22)).add(right.clone().multiplyScalar(-8)));
  crayon.position.y = TABLE_Y + 1.0;
  crayon.traverse((o) => { o.castShadow = true; });
  scene.add(crayon);
}

// ---- rendering --------------------------------------------------------------------------------
export function run({ frames = 192, budget = 40 } = {}) {
  const r = makeRenderer({ antialias: false });
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 1.0;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#3a2a20');

  // Reflections: a simple procedural bedroom (warm walls, a bright window where the sun comes
  // from, the lamp) baked into a PMREM environment map
  {
    const env = new THREE.Scene();
    const wallMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#d9c6b0').multiplyScalar(0.55), side: THREE.BackSide });
    env.add(new THREE.Mesh(new THREE.BoxGeometry(120, 60, 120), wallMat));
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ color: new THREE.Color('#8a5a32').multiplyScalar(0.5) }));
    floor.rotation.x = -Math.PI / 2; floor.position.y = -8;
    env.add(floor);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(36, 26), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0d0').multiplyScalar(7), side: THREE.DoubleSide }));
    win.position.set(52, 18, -4); win.lookAt(0, 0, 0);
    env.add(win);
    const blue = new THREE.Mesh(new THREE.PlaneGeometry(50, 30), new THREE.MeshBasicMaterial({ color: new THREE.Color('#9fc6e6').multiplyScalar(0.8), side: THREE.DoubleSide }));
    blue.position.set(-30, 12, -55); blue.lookAt(0, 0, 0);
    env.add(blue);
    const lampGlow = new THREE.Mesh(new THREE.SphereGeometry(3, 16, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc47a').multiplyScalar(10) }));
    lampGlow.position.set(-40, 10, -30);
    env.add(lampGlow);
    const pm = new THREE.PMREMGenerator(r);
    scene.environment = pm.fromScene(env, 0.02).texture;
    scene.environmentIntensity = 0.55;
  }
  const { topAt } = buildBlocks(scene);
  buildToys(scene, topAt);
  buildSea(scene);
  buildRoom(scene);

  // Lights: warm window sun (an area light: jittered each frame), a sky/bounce light from a random
  // direction each frame (with its own shadow: real ambient occlusion once averaged), a little
  // flat fill.
  const center = new THREE.Vector3(0, 2, 0);
  const keyDir = new THREE.Vector3(0.78, 0.5, -0.05).normalize();
  const key = new THREE.DirectionalLight('#ffc78a', 5.0);
  const sky = new THREE.DirectionalLight('#d6e6ff', 1.05);
  for (const l of [key, sky]) {
    l.castShadow = true;
    l.shadow.mapSize.set(2048, 2048);
    Object.assign(l.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 1, far: 160 });
    l.shadow.bias = -0.0004;
    l.shadow.normalBias = 0.04;
    l.target.position.copy(center);
    scene.add(l, l.target);
  }
  scene.add(new THREE.HemisphereLight('#ffe9d6', '#8a6a4a', 0.12));

  const cam = makeCamera();
  cam.near = 1; cam.far = 500;
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();
  const basePos = cam.position.clone();
  const camRight = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 0);
  const camUp = new THREE.Vector3().setFromMatrixColumn(cam.matrixWorld, 1);
  const focusDist = basePos.distanceTo(new THREE.Vector3(2.0, 1.3, 6.2));
  const aperture = 1.05; // lens radius in world units: a tiny world means a big lens
  const top0 = cam.near * Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
  const right0 = top0 * cam.aspect;

  const rtFrame = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { type: THREE.HalfFloatType });
  const acc = [0, 1].map(() => new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { type: THREE.FloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }));
  const addQuad = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { tPrev: { value: null }, tFrame: { value: null }, first: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform sampler2D tPrev, tFrame; uniform float first; varying vec2 vUv;
      void main() { vec4 f = texture2D(tFrame, vUv); f.rgb = min(f.rgb, vec3(14.0)); gl_FragColor = (first > 0.5 ? vec4(0.0) : texture2D(tPrev, vUv)) + vec4(f.rgb, 1.0); }`,
    depthTest: false, depthWrite: false,
  }));

  // Final look: average -> bloom -> grade (warm, vignette, slight chromatic fringe) -> ACES -> sRGB
  const composer = new EffectComposer(r);
  const avgPass = new ShaderPass({
    uniforms: { tAcc: { value: null }, scale: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform sampler2D tAcc; uniform float scale; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(tAcc, vUv).rgb * scale, 1.0); }',
  });
  composer.addPass(avgPass);
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.22, 0.5, 2.0));
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
      void main() {
        vec2 d = vUv - 0.5;
        vec3 c;
        c.r = texture2D(tDiffuse, vUv - d * 0.004).r;
        c.g = texture2D(tDiffuse, vUv).g;
        c.b = texture2D(tDiffuse, vUv + d * 0.004).b;
        c *= 1.0 - 0.55 * pow(length(d * vec2(1.3, 1.0)), 2.4) * 1.6;
        c *= vec3(1.04, 1.0, 0.93);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  composer.addPass(new OutputPass());

  let frame = 0;
  const start = performance.now();
  // Low-discrepancy (Halton) samples: even coverage of the lens, the light area and the sky
  const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  const disc = (i) => { const a = halton(i, 2) * Math.PI * 2, rr = Math.sqrt(halton(i, 3)); return [Math.cos(a) * rr, Math.sin(a) * rr]; };
  const gl = r.getContext();
  const px = new Uint8Array(4);
  const tick = () => {
    // a few frames per tick
    for (let k = 0; k < 2 && frame < frames; k++) {
      // lens sample + sub-pixel jitter, keeping the focus plane fixed
      const n = frame + 1;
      const [lx, ly] = disc(n);
      const ox = lx * aperture, oy = ly * aperture;
      cam.position.copy(basePos).addScaledVector(camRight, ox).addScaledVector(camUp, oy);
      cam.updateMatrixWorld();
      const jx = (halton(n, 5) - 0.5) * (2 * right0 / WIDTH), jy = (halton(n, 7) - 0.5) * (2 * top0 / HEIGHT);
      const sx = -ox * cam.near / focusDist + jx, sy = -oy * cam.near / focusDist + jy;
      cam.projectionMatrix.makePerspective(-right0 + sx, right0 + sx, top0 + sy, -top0 + sy, cam.near, cam.far);
      cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
      // window light: jitter over a soft area
      const kd = keyDir.clone().addScaledVector(new THREE.Vector3(halton(n, 11) - 0.5, halton(n, 13) - 0.5, halton(n, 17) - 0.5), 0.12).normalize();
      key.position.copy(center).addScaledVector(kd, 70);
      // sky light: uniform over the upper hemisphere
      const u = halton(n, 19), phi = halton(n, 23) * Math.PI * 2;
      const sd = new THREE.Vector3(Math.cos(phi) * Math.sqrt(1 - u * u), u, Math.sin(phi) * Math.sqrt(1 - u * u));
      sky.position.copy(center).addScaledVector(sd, 70);

      r.setRenderTarget(rtFrame);
      r.render(scene, cam);
      const src = acc[frame % 2], dst = acc[(frame + 1) % 2];
      addQuad.material.uniforms.tPrev.value = src.texture;
      addQuad.material.uniforms.tFrame.value = rtFrame.texture;
      addQuad.material.uniforms.first.value = frame === 0 ? 1 : 0;
      r.setRenderTarget(dst);
      addQuad.render(r);
      frame++;
    }
    const out = acc[frame % 2];
    avgPass.uniforms.tAcc.value = out.texture;
    avgPass.uniforms.scale.value = 1 / frame;
    r.setRenderTarget(null);
    composer.render();
    gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); // wait for the GPU, so the time budget is real
    const elapsed = (performance.now() - start) / 1000;
    if (frame < frames && elapsed < budget) requestAnimationFrame(tick);
    else {
      console.warn(`toybox: ${frame} frames in ${elapsed.toFixed(1)}s`);
      requestAnimationFrame(() => ready());
    }
  };
  requestAnimationFrame(tick);
}
