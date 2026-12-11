import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';

// Each of these is one draw, even the bird that lives under the sea.
const options = { castShadow: false, receiveShadow: false };
const gold = '#ffcf42';

export function makeNest() {
  const b = new VoxelBuilder();
  b.box(0, 0.14, 0, 0.82, 0.26, 0.82, '#80412c');
  for (const side of [-1, 1]) {
    b.box(side * 0.45, 0.28, 0, 0.17, 0.17, 0.94, '#db8b42');
    b.box(0, 0.23, side * 0.45, 1.1, 0.14, 0.16, '#f6b95a');
    b.box(side * 0.48, 0.14, side * 0.37, 0.42, 0.12, 0.24, '#76b64a');
  }
  return b.build(options);
}

export function makeNote() {
  const b = new VoxelBuilder();
  b.box(-0.08, 0, 0, 0.28, 0.2, 0.12, gold);
  b.box(0, 0.24, 0, 0.12, 0.42, 0.12, gold);
  b.box(0.1, 0.42, 0, 0.29, 0.12, 0.12, '#fff5a5');
  b.box(0.22, 0.35, 0, 0.09, 0.1, 0.12, gold);
  return b.build({ ...options, material: new THREE.MeshBasicMaterial() });
}

export function makeBird({ id, color }) {
  const b = new VoxelBuilder();
  const cream = '#fff0cd';
  b.box(0, 0.3, 0, 0.66, 0.47, 0.65, color);
  b.box(0, 0.58, 0.09, 0.71, 0.48, 0.59, color);
  b.box(0, 0.28, 0.29, 0.5, 0.32, 0.15, cream);
  b.box(0, 0.34, -0.45, 0.32, 0.13, 0.41, color);
  b.box(0, 0.5, 0.47, 0.21, 0.13, 0.22, '#ff912d');
  for (const s of [-1, 1]) {
    b.box(s * 0.16, 0.06, 0.1, 0.14, 0.1, 0.23, '#ff912d');
    b.box(s * 0.39, 0.35, -0.1, 0.21, 0.27, 0.5, color);
    b.box(s * 0.39, 0.39, -0.34, 0.22, 0.12, 0.19, cream);
    b.box(s * 0.21, 0.61, 0.39, 0.12, 0.16, 0.055, '#21233b');
    b.box(s * 0.19, 0.65, 0.42, 0.05, 0.05, 0.02, '#ffffff');
    b.box(s * 0.27, 0.47, 0.39, 0.11, 0.065, 0.03, '#ff8d8d');
  }
  // A clue to where each one came from, even in the final chorus.
  if (id === 'deep') {
    b.box(0.32, 0.84, 0.23, 0.09, 0.52, 0.09, gold); // snorkel
    b.box(0.39, 1.09, 0.23, 0.22, 0.1, 0.1, '#ff5342');
  } else if (id === 'tulane') {
    b.box(0, 0.86, 0, 0.51, 0.1, 0.3, gold);
    for (const x of [-0.2, 0, 0.2]) b.box(x, 0.95, 0, 0.1, 0.12, 0.3, gold);
  } else if (id === 'dream') {
    b.box(0, 0.95, 0, 0.34, 0.1, 0.1, gold);
    b.box(0, 0.95, 0, 0.1, 0.34, 0.1, gold);
  } else if (id === 'jungle') {
    b.box(-0.11, 0.89, 0, 0.32, 0.15, 0.15, '#236845');
    b.box(0.12, 0.97, 0, 0.27, 0.22, 0.18, '#c4ee53');
  } else if (id === 'tower') {
    for (const s of [-1, 1]) b.box(s * 0.27, 0.84, 0, 0.16, 0.25, 0.24, cream);
  } else {
    b.box(0, 0.85, 0, 0.16, 0.2, 0.32, id === 'fire' ? gold : color);
    b.box(0, 0.96, -0.11, 0.16, 0.11, 0.17, id === 'fire' ? '#ff762c' : cream);
  }
  return b.build(options);
}
