import { Color, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial } from 'three';
import { ReliefMaterial } from '../core/relief/ReliefMaterial.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const library = new Map();
const pieces = ['Orchard', 'Cedar', 'Jelly', 'JellyFace', 'Webling', 'AmberWebling',
  'SpiderLeg', 'Outcrop', 'Waystone', 'Crystal', 'Meadow', 'Bloom'];

export async function loadWorldArt() {
  if (new URLSearchParams(location.search).get('art') === 'classic') return;
  try {
    const response = await fetch('/models/v2/world/grove.glb', { signal: AbortSignal.timeout(5000) });
    if (!response.ok) return;
    const { scene } = await new GLTFLoader().parseAsync(await response.arrayBuffer(), '');
    for (const name of pieces) {
      const { geometry } = scene.getObjectByName(name);
      if (!geometry.attributes.color || !geometry.attributes.normal) throw Error('Missing colors or normals on ' + name);
      geometry.userData.shared = true;
      library.set(name, geometry);
    }
  } catch (error) {
    library.clear();
    console.warn('Using classic scenery', error);
  }
}

export function worldPiece(parent, name, options) {
  if (!library.has(name)) return null;
  const mesh = new Mesh(library.get(name), new MeshLambertMaterial({ vertexColors: true, ...options }));
  mesh.name = name;
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

export function jellyModel(parent, color, glow) {
  if (!library.size) return false;
  worldPiece(parent, 'Jelly', { color, transparent: true, opacity: .76, emissive: glow, emissiveIntensity: .32 });
  worldPiece(parent, 'JellyFace');
  return true;
}

export function spiderModel(parent, legs, amber) {
  if (!library.size) return false;
  worldPiece(parent, amber ? 'AmberWebling' : 'Webling');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const hip = worldPiece(parent, 'SpiderLeg');
      hip.position.set(side * .24, .45, .31 - i * .22);
      hip.scale.x = side;
      hip.rotation.y = side * (i * .44 - .63);
      legs.push({ hip, side, phase: i * 1.6 });
    }
  }
  return true;
}

// Batch nearby trees, allowing the renderer to cull distant parts of the forest.
export function treeBatches() {
  if (!library.size) return null;
  const groups = new Map();
  return {
    place(pine, x, y, z) {
      const name = pine ? 'Cedar' : 'Orchard';
      const tile = name + ':' + Math.floor(x / 72) + ':' + Math.floor(z / 72);
      if (!groups.has(tile)) groups.set(tile, { name, spots: [] });
      groups.get(tile).spots.push({ x, y, z });
    },
    build(parent) {
      const material = new ReliefMaterial({ vertexColors: true, bevel: 0, fadeNearCamera: true });
      const matrix = new Matrix4(), color = new Color();
      for (const { name, spots } of groups.values()) {
        const stand = new InstancedMesh(library.get(name), material, spots.length);
        stand.name = name;
        stand.castShadow = stand.receiveShadow = true;
        spots.forEach(({ x, y, z }, i) => {
          const angle = x * 17 + z * 41;
          const scale = 1 + .125 * Math.sin(angle);
          matrix.makeRotationY(angle).scale({ x: scale, y: 1 + .16 * Math.cos(angle), z: scale });
          stand.setMatrixAt(i, matrix.setPosition(x, y, z));
          stand.setColorAt(i, color.setRGB(.93 + .18 * Math.cos(angle), .94 + .1 * Math.sin(angle), 1));
        });
        parent.add(stand);
      }
    },
  };
}

// The same two meshes cover the whole meadow. Keep small patches independently
// cullable, like the classic flower beds, without one object per petal.
export function meadowBatches() {
  if (!library.size) return null;
  const groups = new Map();
  const material = new MeshLambertMaterial({ vertexColors: true });
  return {
    place(x, y, z, flower, size, tint) {
      const kind = flower ? 'Bloom' : 'Meadow';
      const tile = kind + ':' + Math.floor(x / 36) + ':' + Math.floor(z / 36);
      if (!groups.has(tile)) groups.set(tile, { kind, spots: [] });
      groups.get(tile).spots.push({ x, y, z, size, tint });
    },
    build(parent) {
      const matrix = new Matrix4();
      for (const { kind, spots } of groups.values()) {
        const mesh = new InstancedMesh(library.get(kind), material, spots.length);
        mesh.name = kind;
        spots.forEach(({ x, y, z, size, tint }, i) => {
          matrix.makeRotationY(x + z).scale({ x: 1, y: size, z: 1 });
          mesh.setMatrixAt(i, matrix.setPosition(x, y, z));
          if (tint) mesh.setColorAt(i, tint);
        });
        mesh.computeBoundingSphere();
        parent.add(mesh);
      }
    },
  };
}
