import * as THREE from 'three';
import { SEA } from '../config.js';
import { CUPS } from './echoCups.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { ReliefMaterial } from '../core/relief/ReliefMaterial.js';

const GOLD = '#ffbf38', LIGHT = '#ffe88e', TEAL = '#008888', JADE = '#4cf1d7';
const RED = '#ed522c', INK = '#233957', WOOD = '#69383a', IVORY = '#fff0c4';
const UP = new THREE.Vector3(0, 1, 0);
const DIAMOND = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 4);
const cloth = new ReliefMaterial({ fadeNearCamera: true });

// A compass in cut stone. Keep most of the floor quiet so the monsters' warning circles stand out.
function tile(x, z, radius) {
  const r = Math.hypot(x, z);
  const a = Math.max(Math.abs(x), Math.abs(z)), b = Math.min(Math.abs(x), Math.abs(z));
  if (r > radius + 0.75) return null;
  if (r > radius + 0.25) return INK;
  if (r > radius - 0.35) return GOLD;
  if (r > radius - 1.55) {
    const tick = Math.round(Math.atan2(x, z) * 32 / Math.PI);
    if (tick % 8 === 0) return LIGHT;
    if (tick % 4 === 0) return RED;
    return TEAL;
  }
  if (r > radius - 2) return INK;

  // Split each point along its spine, with shorter points on the diagonals.
  if (a + b <= 1.5) return a + b <= 1 ? JADE : INK;
  const sun = a + 2.5 * b;
  if (sun < 7) return (x * z > 0) === (Math.abs(x) > Math.abs(z)) ? GOLD : LIGHT;
  if (sun < 7.75) return INK;
  if (a + b + 3 * (a - b) < 8.5) return RED;
  if (r < 5.5) return TEAL;
  if (r < 6) return INK;
  if (r < 6.5) return GOLD;
  if (r < 7) return INK;

  // A pair of square-cut gems leads in from each of the eight gateways.
  const spoke = Math.min(b, (a - b) * Math.SQRT1_2);
  const gem = spoke + Math.abs(r - (radius - 3.5));
  if (gem <= 1.55) return gem <= 0.65 ? GOLD : TEAL;
  if (spoke + Math.abs(r - (radius - 6)) <= 0.8) return TEAL;
  return null; // let the stone laid by PathIsle show through
}

function mosaic(radius) {
  const b = new VoxelBuilder();
  const reach = Math.ceil(radius + 1);
  for (let x = -reach + 0.25; x < reach; x += 0.5) {
    for (let z = -reach + 0.25; z < reach; z += 0.5) {
      const color = tile(x, z, radius);
      if (color) b.add(x, -0.25, z, color, 0.5);
    }
  }
  const floor = b.build({ merge: true, cullBottom: true, castShadow: false, register: false });
  floor.position.y = 0.036; // above the paving, below hit warnings
  return floor;
}

function banner(b, angle, distance, color) {
  const turn = new THREE.Quaternion().setFromAxisAngle(UP, angle);
  const box = (x, y, w, h, d, c) => b.box(
    Math.sin(angle) * distance + Math.cos(angle) * x, y,
    Math.cos(angle) * distance - Math.sin(angle) * x, w, h, d, c, turn,
  );
  box(0, 0.22, 1.15, 0.44, 1.15, INK);
  box(0, 0.5, 0.9, 0.12, 0.9, GOLD);
  box(0, 0.8, 0.65, 0.48, 0.65, INK);
  box(0, 2.06, 0.24, 2.1, 0.24, WOOD);
  box(0, 6.28, 0.24, 0.4, 0.24, WOOD);
  box(0, 6.1, 2.85, 0.18, 0.18, GOLD);
  for (const side of [-1, 1]) box(side * 1.42, 6.1, 0.28, 0.28, 0.28, LIGHT);
  box(0, 6.65, 0.5, 0.5, 0.5, GOLD);
  box(0, 7.05, 0.25, 0.3, 0.25, JADE);
  // Gold hems, a stepped point and the same four-pointed star as the paving.
  box(0, 4.75, 2.25, 2.7, 0.16, GOLD);
  box(0, 4.75, 1.95, 2.45, 0.2, color);
  for (let i = 0; i < 3; i++) box(0, 3.25 - 0.3 * i, 1.65 - 0.55 * i, 0.3, 0.28, i === 2 ? GOLD : color);
  box(0, 4.8, 0.36, 1.85, 0.24, LIGHT);
  box(0, 4.8, 1.45, 0.36, 0.26, LIGHT);
  box(0, 4.8, 0.75, 0.75, 0.28, LIGHT);
  box(0, 4.8, 0.36, 0.36, 0.32, INK);
}

// The challenge drum rests on a timber cradle. Tilt its face up toward the approach.
function challengeDrum(z) {
  const b = new VoxelBuilder();
  for (const side of [-1, 1]) {
    b.box(side * 1.05, 0.12, z, 0.56, 0.24, 1.65, INK);
    b.box(side * 1.05, 0.28, z, 0.5, 0.12, 1.55, GOLD);
    b.box(side * 1.05, 0.81, z, 0.38, 0.94, 1.3, WOOD);
    // Paired mallets in the rack behind the drum.
    const lean = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), -side * 0.52);
    b.box(side * 1.15, 1.96, z + 0.42, 0.16, 3.6, 0.16, GOLD, lean);
    b.box(side * 2.05, 3.52, z + 0.42, 0.44, 0.7, 0.44, RED, lean);
    b.box(side * 2.05, 3.52, z + 0.42, 0.48, 0.36, 0.48, IVORY, lean);
  }
  b.box(0, 0.64, z, 2.85, 0.42, 1.35, WOOD);
  const tilt = 0.28;
  const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), tilt);
  const box = (x, y, depth, w, h, d, c, rot = turn) => b.box(
    x, 2.26 + y * Math.cos(tilt) - depth * Math.sin(tilt),
    z + y * Math.sin(tilt) + depth * Math.cos(tilt), w, h, d, c, rot,
  );
  // Horizontal slices make a round, stepped silhouette.
  const disk = (radius, depth, thickness, color) => {
    const u = radius * 2 / 9;
    box(0, 0, depth, 9 * u, 5 * u, thickness, color);
    for (const side of [-1, 1]) {
      box(0, side * 3 * u, depth, 7 * u, u, thickness, color);
      box(0, side * 4 * u, depth, 5 * u, u, thickness, color);
    }
  };
  disk(1.46, 0, 1.18, RED);
  disk(1.48, 0, 0.14, '#a82e27');
  const jewel = turn.clone().multiply(DIAMOND);
  for (const side of [-1, 1]) {
    disk(1.53, side * 0.65, 0.22, GOLD);
    disk(1.4, side * 0.8, 0.08, WOOD);
    disk(1.15, side * 0.85, 0.06, IVORY);
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8;
      box(1.25 * Math.sin(angle), 1.25 * Math.cos(angle), side * 0.86, 0.14, 0.14, 0.12, GOLD);
    }
    box(0, 0, side * 0.89, 0.94, 0.94, 0.06, INK, jewel);
    box(0, 0, side * 0.93, 0.76, 0.76, 0.06, GOLD, jewel);
    box(0, 0, side * 0.98, 0.56, 0.56, 0.1, TEAL, jewel);
    box(0, 0, side * 1.05, 0.36, 0.36, 0.08, JADE, jewel);
  }
  return b.build({ merge: true, register: false });
}

function buoys(radius) {
  const b = new VoxelBuilder();
  const count = 24, step = 2 * Math.PI / count;
  for (let i = 0; i < count; i++) {
    const angle = (i + 0.5) * step; // leave the initial camera view between two buoys
    const x = radius * Math.sin(angle), z = radius * Math.cos(angle);
    b.box(x, 0.08, z, 0.78, 0.38, 0.78, RED);
    b.box(x, 0.36, z, 0.62, 0.18, 0.62, IVORY);
    b.box(x, 0.55, z, 0.54, 0.2, 0.54, RED);
    b.box(x, 0.75, z, 0.34, 0.2, 0.34, GOLD);
    const mid = angle + step / 2;
    const d = radius * Math.cos(step / 2);
    b.box(d * Math.sin(mid), 0.09, d * Math.cos(mid), 2 * radius * Math.sin(step / 2), 0.09, 0.09, LIGHT,
      new THREE.Quaternion().setFromAxisAngle(UP, mid));
  }
  return b.build({ merge: true, castShadow: false, register: false });
}

// The reef sits below and just beyond the ropes. Its fans mark the edge
// when the camera goes underwater and the buoys are out of view.
function reef(radius) {
  const b = new VoxelBuilder();
  const corals = ['#ff6966', '#ffb345', '#ac71e3', '#2cdcad'];
  for (let i = 0; i < 24; i++) {
    const a = (i + .5) * Math.PI / 12;
    const d = radius + 1.8 + Math.sin(i * 5);
    const x = Math.sin(a) * d, z = Math.cos(a) * d;
    const h = 1.8 + (i * 5 % 4) * .72;
    b.box(x, h / 2, z, 3.5, h, 3.5, i % 2 ? '#28678a' : '#34808e');
    b.box(x, h + .2, z, 2.8, .4, 2.8, '#50b5a1');
    const color = corals[i % 4];
    for (let t = -2; t <= 2; t++) {
      const u = x + Math.cos(a) * t * .55, v = z - Math.sin(a) * t * .55;
      const tall = 1.2 + (i + t + 4) % 3 * .45;
      b.box(u, h + tall / 2 + .35, v, .34, tall, .34, color);
      b.box(u, h + tall + .4, v, .46, .24, .46, '#ffdda0');
    }
  }
  const material = new THREE.MeshLambertMaterial({ color: '#91cddd' });
  const mesh = b.build({ material, merge: true, castShadow: false, register: false });
  mesh.position.y = SEA.floor;
  return mesh;
}

// Three stepped plinths beside the drum. Skipping both gifts adds wings to
// the handles. A clean run sets a four-pointed star above the rim.
function trophyStand(isle, land) {
  const stand = new THREE.Group();
  const counter = { x: isle.arenaGate.x + 4.8, z: isle.arenaGate.z + 1.9, halfX: 2.2, halfZ: .72, sound: 'wood' };
  const y = isle.field.heightAt(counter.x, counter.z);
  stand.position.set(counter.x - land.position.x, y - land.position.y, counter.z - land.position.z);
  stand.visible = false;
  land.add(stand);
  const shine = new THREE.MeshBasicMaterial();
  const base = new VoxelBuilder();
  base.box(0, .14, 0, 4.5, .28, 1.48, INK);
  base.box(0, .32, 0, 4.36, .08, 1.37, GOLD);
  const trophies = CUPS.map(({ color }, i) => {
    const x = (1 - i) * 1.47, h = i === 1 ? 1.54 : 1.22;
    base.box(x, (h + .15) / 2, 0, 1.32, h - .55, 1.18, WOOD);
    base.box(x, (h + .15) / 2, 0, .94, h - .55, 1.23, INK);
    base.box(x, (h + .15) / 2, 0, .29, .29, 1.31, color, DIAMOND);
    base.box(x, h - .13, 0, 1.44, .14, 1.43, TEAL);
    base.box(x, h - .03, 0, 1.44, .06, 1.43, GOLD);
    const bowl = new VoxelBuilder(), handles = new VoxelBuilder(), sparkle = new VoxelBuilder();
    bowl.box(0, .07, 0, .74, .14, .74, INK);
    bowl.box(0, .17, 0, .59, .08, .59, GOLD);
    bowl.box(0, .33, 0, .23, .24, .23, LIGHT);
    bowl.box(0, .5, 0, .5, .14, .5, '#e58221');
    bowl.box(0, .64, 0, .72, .14, .72, GOLD);
    bowl.box(0, .9, 0, .86, .38, .86, GOLD);
    bowl.box(0, .9, 0, .27, .27, .92, INK, DIAMOND);
    bowl.box(0, .9, 0, .17, .17, .96, color, DIAMOND);
    bowl.box(0, 1.15, 0, .96, .12, .96, LIGHT);
    bowl.box(0, 1.22, 0, .71, .02, .71, '#b66024');
    for (const s of [-1, 1]) {
      bowl.box(s * .51, 1.04, 0, .22, .1, .2, GOLD);
      bowl.box(s * .59, .89, 0, .1, .26, .2, LIGHT);
      bowl.box(s * .45, .73, 0, .3, .1, .2, GOLD);
      for (let j = 0; j < 3; j++) {
        handles.box(s * (.43 + j * .1), 1.04 + j * .15, .24, .23, .52 - j * .07, .14, j % 2 ? LIGHT : color);
      }
    }
    sparkle.box(0, 1.68, 0, .15, .79, .15, LIGHT);
    sparkle.box(0, 1.68, 0, .72, .15, .15, LIGHT);
    sparkle.box(0, 1.68, 0, .36, .36, .2, GOLD, DIAMOND);
    sparkle.box(0, 1.68, 0, .18, .18, .24, IVORY, DIAMOND);
    const attach = (builder, material) => {
      const mesh = builder.build({ merge: true, register: false, material });
      mesh.position.set(x, h, 0);
      mesh.visible = false;
      stand.add(mesh);
      return mesh;
    };
    return { cup: attach(bowl), wings: attach(handles), star: attach(sparkle, shine) };
  });
  stand.add(base.build({ merge: true, register: false }));
  return { stand, counter, trophies };
}

export function echoScenery(isle) {
  const { x, z, radius } = isle.arena;
  const land = new THREE.Group();
  land.position.set(x, isle.field.heightAt(x, z), z);
  const b = new VoxelBuilder();
  const posts = [];
  for (let i = 0; i < 8; i++) {
    const angle = (i + 0.5) * Math.PI / 4;
    const d = radius + 2;
    banner(b, angle, d, i % 2 ? RED : TEAL);
    posts.push({ x: x + Math.sin(angle) * d, z: z + Math.cos(angle) * d, radius: 0.55, sound: 'wood' });
  }
  const drum = challengeDrum(-radius - 3);
  land.add(mosaic(radius), b.build({ merge: true, material: cloth, register: false }), drum);

  const sea = new THREE.Group();
  const floats = buoys(radius);
  sea.add(floats, reef(radius));
  function update(_dt, elapsed) {
    floats.position.y = SEA.level + Math.sin(elapsed * 0.8) * 0.06; // match Water.update
  }
  update(0, 0);
  return { land, sea, posts, drum, update, ...trophyStand(isle, land) };
}
