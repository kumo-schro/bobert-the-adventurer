import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';

// Crestview's guest room, seen through the open front of the dollhouse (+Z).
const walnut = '#4a2530', oak = '#8b4331', maple = '#c26a38', honey = '#e69a4f';
const bronze = '#a95322', gold = '#ffc04b', gleam = '#fff3a1', ivory = '#fff6d7';
const ink = '#241b38', navy = '#202c56', blue = '#235da3', azure = '#398fd7', sky = '#80dfff';
const sides = [-1, 1];
const shelfY = [4.17, 1.7];
const spacing = 1.84;
const lamps = [
  new THREE.Vector3(-6.21, 5.86, 0.14),
  new THREE.Vector3(6.21, 6.92, 0.14),
  new THREE.Vector3(-4.13, 1.76, 2.2),
];
const tilt = angle => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), angle);

function merged(b, material = new THREE.MeshLambertMaterial(), isRoom = false) {
  const mesh = b.build({ material, merge: true, register: false, castShadow: false, receiveShadow: false });
  if (material.isMeshBasicMaterial) return mesh;

  // Bake a little shade under each carving and amber light around the lamps.
  // VoxelBuilder gives each face its own four corners, even at shared edges.
  const { position, normal, color } = mesh.geometry.attributes;
  const p = new THREE.Vector3(), c = new THREE.Color();
  for (let face = 0; face < position.count; face += 4) {
    const midY = (position.getY(face) + position.getY(face + 2)) * 0.5;
    for (let i = face; i < face + 4; i++) {
      p.fromBufferAttribute(position, i);
      const shade = THREE.MathUtils.clamp((p.y - midY) * (isRoom ? 1.7 : 0.28), -1, 1);
      c.fromBufferAttribute(color, i).multiplyScalar(0.88 + 0.33 * shade + 0.22 * normal.getY(i));
      if (isRoom) {
        // Recessed panels catch less light than projecting trim.
        c.multiplyScalar(THREE.MathUtils.clamp(1 + 0.22 * p.z, 0.48, 1));
        for (const lamp of lamps) {
          const warmth = 1.65 / (0.8 + p.distanceToSquared(lamp) ** 1.6);
          c.r *= 1 + warmth;
          c.g *= 1 + 0.57 * warmth;
          c.b *= 1 + 0.12 * warmth;
        }
      }
      color.setXYZ(i, Math.min(1, c.r), Math.min(1, c.g), Math.min(1, c.b));
    }
  }
  return mesh;
}

function lampLight(root) {
  // A shared, soft-edged halo keeps the paper lanterns alight after dusk.
  const size = 64, data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const d = Math.hypot(i % size + 0.5 - size / 2, Math.floor(i / size) + 0.5 - size / 2) / (size / 2);
    data.set([255, 255, 255, 255 * Math.max(0, 1 - d) ** 3], 4 * i);
  }
  const map = new THREE.DataTexture(data, size, size);
  map.magFilter = THREE.LinearFilter;
  map.needsUpdate = true;
  const material = new THREE.SpriteMaterial({ map, color: '#ff9d31', opacity: 0.74, blending: THREE.AdditiveBlending, depthWrite: false });
  for (const lamp of lamps) {
    const glow = new THREE.Sprite(material);
    glow.position.copy(lamp);
    glow.scale.setScalar(3.65);
    root.add(glow);
  }
}

// The same embroidered north star on the canopy, the cornice and the quilt.
function star(b, x, y, z, size, color = gold) {
  b.box(x, y, z, size, size * 0.18, 0.04, color);
  b.box(x, y, z, size * 0.18, size, 0.05, color);
  b.box(x, y, z, size * 0.48, size * 0.48, 0.06, color);
}

function room(b) {
  b.box(0, -0.27, 0.55, 16, 0.36, 5.3, walnut);
  b.box(0, -0.23, 3.21, 16, 0.18, 0.08, oak);
  const floor = ['#ae5834', '#bf693a', '#c27445', '#b96333', '#d1834a'];
  for (let i = 0; i < 10; i++) {
    const z = -1.81 + 0.53 * i;
    for (let start = -8; start < 8;) {
      const end = Math.min(8, start + (start === -8 ? 0.95 + i % 4 : 4));
      b.box((start + end) / 2, -0.05, z, end - start - 0.025, 0.1, 0.51, floor[(i + Math.ceil(end) + 10) % 5]);
      start = end;
    }
  }
  b.box(0, 3.93, -2.04, 16, 7.86, 0.24, walnut);
  for (let i = 0; i < 16; i++) {
    b.box(0, 0.24 + i * 0.48, -1.92, 15.9, 0.464, 0.1, [oak, '#9c533a', '#a75836'][i % 3]);
  }
  for (const s of sides) {
    const x = 7.78 * s;
    b.box(x, 3.91, -1.44, 0.44, 7.82, 1, walnut);
    b.box(x, 3.91, -0.95, 0.32, 7.82, 0.1, oak);
    for (const y of [0.36, 7.19]) {
      b.box(x, y, -1.38, 0.58, 0.7, 1.3, maple);
      b.box(x, y, -1.37, 0.6, 0.38, 1.38, walnut);
      b.box(x, y, -0.65, 0.17, 0.17, 0.08, gold, tilt(Math.PI / 4));
    }
  }
  b.box(0, 0.21, -1.74, 15.8, 0.42, 0.32, walnut);
  b.box(0, 0.42, -1.73, 15.8, 0.08, 0.42, honey);
  b.box(0, 7.68, -1.48, 16.16, 0.57, 1.25, walnut);
  b.box(0, 7.48, -1.41, 16.16, 0.09, 1.35, honey);
  for (let i = -14; i <= 14; i++) {
    b.box(i * 0.56, 7.87, -1.39, 0.55, 0.34, 1.5, i % 2 ? blue : '#2c72b6');
    b.box(i * 0.56, 8.04, -1.4, 0.55, 0.08, 1.56, azure);
  }
  // Low wool rug in front of the cabinet, with a stepped diamond border.
  b.box(0, 0.025, 1, 6.48, 0.05, 3.8, navy);
  b.box(0, 0.055, 1, 6.24, 0.04, 3.54, gold);
  b.box(0, 0.08, 1, 6.08, 0.02, 3.25, blue);
  for (const s of sides) {
    for (let k = -5; k <= 5; k++) b.box(3.33 * s, 0.03, 1 + 0.31 * k, 0.21, 0.05, 0.16, ivory);
    for (let i = -6; i <= 6; i++) b.box(0.42 * i, 0.1, 1 + 1.29 * s, 0.2, 0.03, 0.21, sky);
  }
  for (let i = -2; i <= 2; i++) {
    const x = 1.12 * i;
    for (let j = -2; j <= 2; j++) {
      b.box(x, 0.1, 1 + j * 0.34, 1.03 - Math.abs(j) * 0.37, 0.03, 0.34, i % 2 ? azure : navy);
    }
    b.box(x, 0.12, 1, 0.48, 0.03, 0.3, gold);
    b.box(x, 0.13, 1, 0.16, 0.03, 0.94, gold);
  }
}

function cabinet(b) {
  b.box(0, 4.05, -1.65, 9.8, 5.78, 0.48, walnut);
  for (const s of sides) {
    const x = s * 4.77;
    b.box(x, 4.02, -1.05, 0.38, 5.56, 1.08, oak);
    b.box(x, 4.02, -0.5, 0.21, 5.56, 0.1, maple);
    b.box(x, 4.02, -0.44, 0.065, 5.56, 0.05, honey);
    for (const y of [1.48, 4, 6.6]) {
      b.box(x, y, -0.78, 0.52, 0.37, 0.95, walnut);
      b.box(x, y, -0.77, 0.52, 0.23, 1.02, honey);
      b.box(x, y, -0.23, 0.12, 0.12, 0.06, bronze, tilt(Math.PI / 4));
    }
    // Stepped supporting brackets.
    for (let i = 0; i < 3; i++) b.box(s * 4.27, 0.79 + i * 0.19, -1.45 + i * 0.12, 0.36 + i * 0.21, 0.2, 0.62 + i * 0.36, maple);
  }
  for (const y of [...shelfY, 6.67]) {
    b.box(0, y - 0.18, -1.01, 9.56, 0.34, 1.53, walnut);
    b.box(0, y - 0.15, -0.27, 9.28, 0.18, 0.11, oak);
    b.box(0, y - 0.055, -1.03, 9.36, 0.11, 1.69, honey);
    b.box(0, y - 0.28, -0.24, 9.38, 0.04, 0.07, maple);
  }
  for (const y of shelfY) {
    for (let i = -2; i <= 2; i++) {
      const x = spacing * i;
      // Deep velvet recess, a brass dot in each corner and a sapphire pedestal.
      b.box(x, y + 1.07, -1.39, 1.79, 2.15, 0.2, ink);
      b.box(x, y + 1.04, -1.29, 1.68, 1.94, 0.06, '#343058');
      b.box(x, y + 1.04, -1.26, 1.55, 1.8, 0.06, navy);
      for (const s of sides) {
        b.box(x + 0.73 * s, y + 1.74, -1.21, 0.08, 0.08, 0.08, honey, tilt(Math.PI / 4));
        b.box(x + 0.73 * s, y + 0.21, -1.21, 0.08, 0.08, 0.08, honey, tilt(Math.PI / 4));
      }
      b.box(x, y + 0.045, -0.74, 1.43, 0.09, 0.94, bronze);
      b.box(x, y + 0.1, -0.74, 1.36, 0.08, 0.92, gold);
      b.box(x, y + 0.19, -0.74, 1.22, 0.15, 0.81, blue);
      b.box(x, y + 0.29, -0.74, 1.34, 0.08, 0.91, gold);
      b.box(x, y + 0.33, -0.74, 1.18, 0.04, 0.71, '#8b4235');
      b.box(x, y + 0.18, -0.245, 0.26, 0.26, 0.09, bronze, tilt(Math.PI / 4));
      b.box(x, y + 0.18, -0.19, 0.18, 0.18, 0.07, sky, tilt(Math.PI / 4));
    }
  }
  b.box(0, 7.03, -1.12, 9.58, 0.72, 1.23, oak);
  b.box(0, 7.05, -0.46, 8.83, 0.46, 0.16, walnut);
  for (const s of sides) {
    b.box(s * 2.34, 7.05, -0.36, 2.69, 0.05, 0.06, honey);
    for (const i of [0.85, 3.87, 4.11]) b.box(s * i, 7.05, -0.34, 0.14, 0.14, 0.09, gold, tilt(Math.PI / 4));
  }
  b.box(0, 7.05, -0.29, 0.94, 0.94, 0.28, gold, tilt(Math.PI / 4));
  b.box(0, 7.05, -0.18, 0.79, 0.79, 0.16, blue, tilt(Math.PI / 4));
  star(b, 0, 7.05, -0.08, 0.86, gleam);
}

function canopyBed(b) {
  const x = -6.28;
  b.box(x, 0.01, 0.49, 2.68, 0.03, 4.27, walnut);
  b.box(x, 1.82, -1.22, 2.32, 2.85, 0.22, walnut);
  b.box(x, 1.98, -1.09, 2.05, 2.29, 0.11, maple);
  b.box(x, 2.12, -1.02, 1.84, 1.71, 0.11, oak);
  star(b, x, 2.71, -0.95, 0.42);
  b.box(x, 0.64, 0.6, 2.41, 0.4, 3.81, oak);
  b.box(x, 1.01, 0.58, 2.28, 0.46, 3.65, ivory);
  const pillow = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -0.47);
  b.box(x, 1.59, -0.58, 1.68, 0.96, 0.52, '#f1cfa0', pillow);
  b.box(x, 1.64, -0.51, 1.5, 0.8, 0.6, ivory, pillow);
  b.box(x, 1.26, 1.19, 2.28, 0.21, 2.6, blue);
  b.box(x, 1.4, 0.11, 2.3, 0.19, 0.53, sky);
  b.box(x, 1.37, 1.97, 2.31, 0.04, 0.1, gold);
  for (let i = -2; i <= 2; i++) {
    b.box(x + 0.39 * i, 1.37, 1.11, 0.13, 0.025, 0.56, azure);
    b.box(x + 0.39 * i, 1.37, 1.11, 0.25, 0.03, 0.22, azure);
  }
  b.box(x, 0.73, 2.54, 2.28, 0.93, 0.23, walnut);
  b.box(x, 1.19, 2.54, 2.37, 0.15, 0.29, honey);
  b.box(x, 0.98, 2.58, 1.74, 0.72, 0.36, blue);
  b.box(x, 0.64, 2.6, 1.74, 0.09, 0.4, sky);
  for (let i = -1; i <= 1; i++) star(b, x + 0.54 * i, 1, 2.78, i ? 0.24 : 0.45, gleam);
  for (const s of sides) {
    const post = x + s * 1.13;
    for (const z of [-1.21, 2.56]) {
      b.box(post, 2.51, z, 0.22, 5.02, 0.24, oak);
      for (const y of [0.28, 1.21, 4.74]) {
        b.box(post, y, z, 0.31, 0.37, 0.33, maple);
        b.box(post, y + 0.09, z, 0.34, 0.08, 0.36, gold);
      }
      if (z > 0) b.box(post, 5.19, z, 0.28, 0.28, 0.28, honey, tilt(Math.PI / 4));
    }
    for (let j = 0; j < 4; j++) {
      b.box(post - s * (0.04 + j * 0.095), 3.18 + j * 0.23, 2.72, 0.12, 2.44 - j * 0.46, 0.13 + j * 0.03, [navy, blue, azure, blue][j]);
    }
    b.box(post - s * 0.07, 2.55, 2.78, 0.39, 0.13, 0.26, gold);
  }
  b.box(x, 4.85, 0.66, 2.6, 0.25, 4.1, walnut);
  for (let i = -2; i <= 2; i++) b.box(x + 0.46 * i, 4.99, 0.66, 0.45, 0.06, 3.8, oak);
  b.box(x, 4.69, 2.72, 2.63, 0.13, 0.31, honey);
  for (let i = -3; i <= 3; i++) {
    const h = 0.57 - 0.11 * Math.abs(i);
    b.box(x + i * 0.36, 4.64 - h / 2, 2.79, 0.36, h, 0.24, i % 2 ? blue : '#2469b8');
    b.box(x + i * 0.36, 4.64 - h, 2.8, 0.36, 0.08, 0.25, gold);
  }
  star(b, x, 4.37, 2.92, 0.34, gleam);
}

function vista(night) {
  const b = new VoxelBuilder();
  const x = 6.27;
  b.box(x, 4.29, -1.78, 2.33, 3.72, 0.1, night ? '#181b57' : '#5ccafc');
  if (night) {
    b.box(x + 0.46, 5.4, -1.69, 0.48, 0.51, 0.1, ivory);
    b.box(x + 0.57, 5.52, -1.61, 0.39, 0.43, 0.09, '#181b57');
    for (const [dx, y] of [[-0.47, 5.64], [-0.68, 4.69], [0.67, 4.83], [-0.35, 3.81]]) star(b, x + dx, y, -1.65, 0.18, gleam);
  } else {
    b.box(x + 0.47, 5.43, -1.67, 0.5, 0.5, 0.1, '#fff9b2');
    for (const [dx, y] of [[-0.53, 5.17], [0.75, 4.67]]) {
      b.box(x + dx, y, -1.64, 0.8, 0.18, 0.09, ivory);
      b.box(x + dx, y + 0.16, -1.65, 0.41, 0.17, 0.09, ivory);
    }
  }
  for (let i = -5; i <= 5; i++) {
    const h = 1.74 - 0.21 * Math.abs(i + 2);
    b.box(x + i * 0.21, 2.5 + h / 2, -1.62, 0.21, h, 0.11, night ? '#454887' : '#688bc8');
    if (h > 1.45) b.box(x + i * 0.21, 2.45 + h, -1.54, 0.21, 0.21, 0.09, night ? azure : ivory);
    const hill = 1.32 - 0.12 * Math.abs(i - 4);
    b.box(x + i * 0.21, 2.5 + hill / 2, -1.47, 0.21, hill, 0.09, night ? navy : '#389375');
  }
  return merged(b, new THREE.MeshBasicMaterial());
}

function windowFrame(b) {
  const x = 6.27;
  for (const s of sides) {
    b.box(x + s * 1.12, 4.28, -1.45, 0.22, 3.71, 0.56, walnut);
    b.box(x, 4.28 + s * 1.79, -1.45, 2.56, 0.25, 0.71, maple);
    for (let i = 0; i < 3; i++) {
      b.box(x + s * (1.08 - i * 0.12), 4.54 + i * 0.29, -1.04, 0.17, 3.59 - i * 0.58, 0.24 + i * 0.07, [navy, blue, azure][i]);
    }
    b.box(x + s * 1.01, 3.61, -0.99, 0.4, 0.14, 0.48, gold);
  }
  b.box(x, 4.28, -1.29, 0.1, 3.35, 0.19, oak);
  b.box(x, 4.28, -1.29, 2.15, 0.1, 0.21, oak);
  b.box(x, 6.38, -0.93, 2.54, 0.14, 0.37, honey);
  b.box(x, 2.45, -1.04, 2.5, 0.18, 1.22, honey);
}

function table(b, x, z, width, height = 1) {
  b.box(x, 0.014, z, width, 0.03, 1.25, walnut);
  b.box(x, 0.65 * height, z, width - 0.12, 1.16 * height, 1.07, walnut);
  b.box(x, 1.23 * height, z, width, 0.16, 1.17, honey);
  for (const y of [0.45, 0.91]) {
    b.box(x, y * height, z + 0.54, width - 0.26, 0.41 * height, 0.08, maple);
    b.box(x, y * height, z + 0.6, 0.2, 0.14, 0.11, bronze);
    b.box(x, y * height + 0.03, z + 0.65, 0.15, 0.11, 0.09, gold);
  }
}

function plant(b, x, y, z) {
  b.box(x, y + 0.26, z, 0.59, 0.52, 0.57, '#c75037');
  b.box(x, y + 0.49, z, 0.72, 0.16, 0.68, '#fb9855');
  b.box(x, y + 0.23, z, 0.6, 0.08, 0.59, gold);
  for (const s of sides) {
    b.box(x + s * 0.3, y + 0.81, z, 0.25, 0.72, 0.27, '#349363', tilt(-s));
    b.box(x + s * 0.19, y + 0.94, z - 0.12, 0.24, 0.88, 0.26, '#94d744', tilt(-0.51 * s));
    b.box(x + s * 0.12, y + 0.7, z + 0.18, 0.27, 0.5, 0.32, '#68bc42', tilt(-0.71 * s));
  }
  b.box(x, y + 1.11, z - 0.09, 0.24, 0.95, 0.23, '#479f47');
}

function furnishings(b) {
  table(b, -4.13, 1.73, 1.48, 0.8);
  // Reading lamp with pleated paper shade.
  b.box(-4.13, 1.12, 1.73, 0.56, 0.12, 0.54, bronze);
  b.box(-4.13, 1.34, 1.73, 0.19, 0.37, 0.18, gold);
  for (let i = 0; i < 3; i++) b.box(-4.13, 1.59 + i * 0.16, 1.73, 0.83 - i * 0.14, 0.16, 0.76 - i * 0.09, ['#ffb041', gleam, ivory][i]);
  table(b, 6.39, 0.88, 2.31);
  plant(b, 6.92, 1.31, 0.82);
  for (let i = 0; i < 4; i++) {
    const x = 5.79 + (i % 2) * 0.08, y = 1.41 + i * 0.2;
    b.box(x, y, 0.96, 0.89, 0.19, 0.7, [blue, '#d75337', '#268663', navy][i]);
    b.box(x, y, 1.32, 0.68, 0.09, 0.04, ivory);
  }
  // Leather travelling pack, buckles and a bedroll.
  b.box(4.27, 0.02, 1.84, 1.55, 0.04, 1.04, walnut);
  b.box(4.27, 0.61, 1.86, 1.29, 1.16, 0.87, '#a24a29');
  b.box(4.27, 0.99, 1.9, 1.36, 0.48, 0.94, '#e5863a');
  b.box(4.27, 1.41, 1.82, 1.58, 0.42, 0.54, '#4ab09d');
  b.box(4.27, 1.51, 2.09, 1.58, 0.09, 0.05, '#92e3ab');
  for (const s of sides) {
    b.box(4.27 + s * 0.4, 1.44, 1.82, 0.14, 0.46, 0.62, walnut);
    b.box(4.27 + s * 0.4, 0.69, 2.37, 0.15, 1.11, 0.08, walnut);
    b.box(4.27 + s * 0.4, 0.72, 2.42, 0.23, 0.17, 0.07, gold);
    // Brass lanterns hung from the beams beside the cabinet.
    const { x, y } = lamps[s < 0 ? 0 : 1];
    b.box(x, (7.53 + y) / 2, -0.28, 0.09, 7.53 - y, 0.09, walnut);
    b.box(x, y, -0.27, 0.56, 0.56, 0.51, '#ffb435');
    b.box(x, y, 0, 0.39, 0.49, 0.04, gleam);
    for (const sign of sides) {
      b.box(x, y + sign * 0.32, -0.27, 0.74, 0.11, 0.71, bronze);
      b.box(x, y + sign * 0.42, -0.27, 0.44, 0.11, 0.46, gold);
      b.box(x + sign * 0.29, y, -0.26, 0.07, 0.55, 0.61, walnut);
    }
  }
}

// Sculpt each keepsake on a ten-voxels-per-unit grid, from the feet up.
function eyes(b, dx, y, z) {
  for (const s of sides) {
    b.box(s * dx, y, z, 1.65, 2.35, 0.55, ink);
    b.box(s * dx - 0.26, y + 0.56, z + 0.29, 0.69, 0.71, 0.18, '#ffffff');
  }
}

const keepsakes = {
  slime(b) {
    b.box(0, 1, 0, 13, 2, 8, '#1aa970');
    b.box(0, 6, 0, 11.5, 9, 7, '#4fe770');
    b.box(0, 11, 0, 8.5, 2, 6, '#9cff77');
    b.box(-3.7, 9, 3.6, 2.2, 1, 0.4, ivory);
    b.box(-1.45, 9.6, 3.6, 0.9, 0.8, 0.4, ivory);
    eyes(b, 2.6, 6.6, 3.7);
    b.box(0, 4, 3.7, 2.1, 0.9, 0.5, '#244742');
    for (const s of sides) {
      b.box(1.35 * s, 4.55, 3.71, 0.86, 0.87, 0.5, '#244742');
      b.box(4 * s, 4.6, 3.7, 1.55, 0.93, 0.5, '#ff948b');
      b.box(4.3 * s, 1.12, 3.83, 2, 2.24, 1, '#81f572');
    }
  },
  tower(b) {
    b.box(0, 1, 0, 11, 2, 7, '#6e85c0');
    b.box(0, 5, 0, 7, 6, 6, '#adc9f1');
    b.box(0, 4, 3, 2, 4, 1, navy);
    b.box(0, 8, 0, 10, 2, 7, '#7091de');
    b.box(0, 9, 0, 10.2, 1, 7.2, sky);
    for (const s of sides) {
      b.box(s * 4, 10, 0, 2, 2, 6, ivory);
      b.box(s * 2.7, 5.5, 3, 0.95, 3, 1, ivory);
    }
    b.box(0, 12.25, 0, 4.9, 4.9, 4, '#169dfa', tilt(Math.PI / 4));
    b.box(-0.84, 12.8, 2.07, 2.2, 2.2, 0.36, '#83ffff', tilt(Math.PI / 4));
  },
  charibdis(b) {
    // A giant fang rising out of a curling wave.
    b.box(0, 1, 0, 13, 2, 6, blue);
    b.box(0, 2.5, 1, 11, 2, 5, '#13cacb');
    for (let i = 0; i < 5; i++) {
      b.box(0.1 + 0.17 * i * i, 3.7 + 2 * i, 0, 6 - i, 2, 4, i < 1 ? '#b4e1e6' : ivory);
    }
    b.box(-4.5, 5.6, -1, 3.5, 8, 4, '#0d85d0');
    b.box(-4.1, 10, -1, 3.9, 3, 4.1, '#2bc6eb');
    b.box(-2.3, 12, -1, 5, 2, 4.2, sky);
    b.box(-0.5, 11, -1, 2, 2, 4.3, '#76fff2');
    for (const s of sides) {
      b.box(s * 4.3, 3.7, 3.1, 4.1, 2, 1, '#69f7e9');
      b.box(s * 5.8, 5, 3.1, 1.7, 1.4, 1.1, ivory);
      b.box(s * 6.3, 12.5, 1, 1.3, 1.4, 1.5, sky);
    }
  },
  vine(b) {
    b.box(0, 3, 0, 2.1, 6, 2, '#58bd36');
    for (const s of sides) {
      b.box(s * 3.03, 2.24, 0, 5, 2, 3, '#a0f241', tilt(s * 0.48));
      b.box(s * 4.5, 9.8, -1, 3, 4, 4, '#fa5585');
      b.box(s * 3.4, 12, -1, 3, 3, 4.1, '#ff8c7c');
    }
    b.box(0, 9.3, 0, 9, 8, 5, '#cc154b');
    b.box(0, 13.2, 0, 5, 2.5, 4, '#ff7385');
    b.box(0, 8.4, 2, 8, 4, 3, '#580f38');
    for (const s of sides) {
      b.box(0, 8.4 + s * 2.55, 2.3, 10, 1.42, 3.7, '#ff542e');
      for (const x of [-2.7, 0, 2.7]) b.box(x + 0.36 * s, 8.4 + s * 1.26, 3.5, 1.33, 1.54, 1, ivory);
    }
  },
  thomage(b) {
    b.box(0, 1.1, 0, 11, 2.2, 5, '#8a65ed');
    b.box(-3, 2, 0, 4, 3.2, 5.5, '#d2acff');
    b.box(3, 1.9, 0, 4, 2.5, 5.5, '#b987f8');
    for (let j = -3; j <= 3; j++) {
      const i = Math.abs(j);
      b.box(-4 + 0.55 * i * i, 8.44 + j * 1.7, 0, i === 3 ? 4.9 : 4.1, 1.7, 4, gold);
      b.box(-3 + 0.55 * i * i, 8.44 + j * 1.7, 2.22, 1.85, 1.7, 0.44, gleam);
    }
    star(b, 3.24, 8.6, 1, 5.8, '#fb9efa');
    star(b, 5.6, 13, 1, 2.3, ivory);
  },
  velizar(b) {
    b.box(0, 2.2, 0, 7, 4.4, 5.8, '#cb2133');
    b.box(0, 2, 3, 4, 4, 1, '#ff9b37');
    b.box(0, 8, 0, 10.2, 7.5, 6, '#f12a29');
    for (const s of sides) {
      b.box(s * 4, 12.6, 0, 2.1, 4.2, 3, '#ffc052', tilt(-s * 0.32));
      b.box(s * 5.52, 4.93, -2, 3, 6.7, 2, '#ee5320', tilt(-s * 0.4));
      b.box(s * 2.73, 8.62, 3.1, 2.55, 2.69, 0.7, gleam);
    }
    eyes(b, 2.52, 8.62, 3.64);
    b.box(0, 5.77, 3.2, 7.5, 3, 4, '#ff7242');
    for (const s of sides) {
      b.box(s * 2.22, 6.01, 5.24, 1.12, 0.94, 0.44, walnut);
      b.box(s * 2.85, 3.97, 4.37, 1.07, 1.5, 1, ivory);
    }
  },
  king(b) {
    b.box(0, 1, 0, 10.9, 2, 6.9, bronze);
    b.box(0, 5.2, 0, 10, 7, 5, '#bb2162');
    b.box(0, 4, 0, 11, 5.7, 7, gold);
    b.box(0, 2.25, 0, 12, 1.1, 7.5, gleam);
    for (let i = -1; i <= 1; i++) {
      const x = i * 5;
      b.box(x, 8, 0, 2.35, i ? 5 : 8, 6, gold, tilt(-i * 0.25));
      b.box(x * 1.11, i ? 10.6 : 12.9, 0, 2.4, 2.4, 6, gleam, tilt(Math.PI / 4));
      b.box(x * 0.81, 5.2, 3.64, i ? 1.4 : 3.1, i ? 1.4 : 3.1, 1, i ? azure : '#f72a57', tilt(Math.PI / 4));
    }
    b.box(-0.55, 5.8, 4.23, 0.97, 1, 0.4, ivory);
  },
  fair(b) {
    b.box(0, 12.2, 0, 4, 4, 1, gold, tilt(Math.PI / 4));
    b.box(0, 12.2, 0.2, 2.5, 2.5, 1, navy, tilt(Math.PI / 4));
    b.box(0, 6, 0, 8, 8, 6, '#ff8524');
    b.box(0, 5.76, 3.1, 5.9, 6.85, 0.57, '#ffcf35');
    star(b, 0, 6.1, 3.6, 5.32, ivory);
    for (const s of sides) {
      b.box(0, 6 + s * 5.01, 0, 7, 1.95, 6, '#b32c3d');
      b.box(0, 6 + s * 4.23, 0, 11, 1.1, 7.5, gold);
      b.box(s * 4.04, 6, 0, 1.04, 7.5, 7, '#ca3924');
    }
  },
  hush(b) {
    b.box(0, 4.1, 0, 8, 6.5, 6, '#b6d8ef');
    b.box(0, 8.9, 0, 11, 7.2, 6.5, ivory);
    for (const s of sides) {
      b.box(s * 2, 0.72, 1, 2.3, 1.44, 3, gold);
      b.box(s * 4.2, 4.6, 0, 2.65, 5.2, 6.2, '#88b3e2', tilt(s * 0.25));
      b.box(s * 4, 12.39, 0, 2.48, 2.65, 5, ivory);
      b.box(s * 2.5, 9.27, 3.5, 3.8, 3.8, 1, '#e2a531');
      b.box(s * 1.28, 3.8, 3.05, 1.55, 1.55, 0.5, ivory, tilt(Math.PI / 4));
    }
    eyes(b, 2.45, 9.22, 4.16);
    b.box(0, 6.61, 3.28, 1.88, 1.88, 1.4, '#ff8824', tilt(Math.PI / 4));
  },
  birds(b) {
    b.box(0, 4.84, 0, 8, 7, 6, '#087f97');
    b.box(0, 9, 0, 9, 6.7, 6.6, '#12d7cb');
    b.box(0, 4.52, 2.65, 6, 5.1, 1.5, ivory);
    b.box(0, 13, 0, 2.2, 3.4, 3.1, '#46e6cb', tilt(-0.34));
    for (const s of sides) {
      b.box(s * 1.98, 0.72, 1, 2.2, 1.44, 3, gold);
      b.box(s * 4.65, 5.28, 0, 2.66, 4.63, 4.85, '#299dda', tilt(s * 0.48));
      b.box(s * 3.35, 7.51, 3.31, 1.36, 0.85, 0.64, '#ff8e86');
    }
    eyes(b, 2.3, 9.42, 3.52);
    b.box(0, 7.3, 4, 2.74, 1.7, 2.53, '#ff9e25');
  },
};

export function createInnRoom() {
  const root = new THREE.Group();
  const b = new VoxelBuilder();
  room(b);
  cabinet(b);
  canopyBed(b);
  windowFrame(b);
  furnishings(b);
  const roomMesh = merged(b, new THREE.MeshLambertMaterial(), true);
  lampLight(root);
  const day = vista(false), night = vista(true);
  root.add(roomMesh, day, night);
  const slots = Object.entries(keepsakes).map(([id, sculpt], i) => {
    const anchor = new THREE.Object3D();
    anchor.position.set((i % 5 - 2) * spacing, shelfY[Math.floor(i / 5)] + 1.05, -0.74);
    const model = new VoxelBuilder();
    sculpt(model);
    const trophy = merged(model);
    // Keep a neutral transform and independent material for the selection animation.
    trophy.geometry.translate(0, -7, 0).scale(0.1, 0.1, 0.1).rotateY(i % 2 ? -0.19 : 0.19);
    trophy.material = trophy.material.clone();
    anchor.add(trophy);
    root.add(anchor);
    return { id, anchor, trophy };
  });
  function setNight(value) {
    day.visible = !value;
    night.visible = !!value;
  }
  setNight(false);
  return { root, slots, setNight };
}
