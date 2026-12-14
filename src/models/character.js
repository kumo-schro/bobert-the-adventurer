import * as THREE from 'three';
import { makeCharacter, dressCharacter, trimGeometry } from './characterArt.js';
import { ReliefMaterial } from '../core/relief/ReliefMaterial.js';

const boxCache = new Map();
function boxGeometry(w, h, d) {
  const key = `${w},${h},${d}`;
  if (!boxCache.has(key)) {
    const geometry = new THREE.BoxGeometry(w, h, d);
    geometry.userData.shared = true; // other parts use it too: never dispose it
    boxCache.set(key, geometry);
  }
  return boxCache.get(key);
}

/**
 * Free the GPU memory of a model that's thrown away for good (a magic bolt that popped, a weapon
 * that was swapped): its materials, and its geometries unless they're shared (see boxGeometry).
 */
export function disposeModel(object) {
  object?.traverse((o) => {
    if (!o.isMesh) return;
    if (!o.geometry.userData.shared) o.geometry.dispose();
    for (const m of [o.material].flat()) if (m !== mergedMaterial) m.dispose();
  });
}

// What a character's parts are made of (see relief/layers.js): cloth, skin, hair...
const ROLE_LAYERS = { shirt: 'fabric', pants: 'fabric', skin: 'skin', hair: 'hair', shoes: 'leather' };

/** Adds a colored box to `parent`. Shared by the character and the items they hold. */
export function part(parent, [w, h, d], color, [x, y, z], { emissive } = {}) {
  const material = new ReliefMaterial({ color, layers: 'toy' });
  if (emissive) {
    material.emissive.set(emissive);
    material.emissiveIntensity = 0.25;
  }
  const mesh = new THREE.Mesh(boxGeometry(w, h, d), material);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

/** A Blender trim profile shaped to a hat, cuff or held accessory. */
export function tailoredPart(parent, size, color, pos, { emissive, profile } = {}) {
  const geometry = trimGeometry(size[0], size[2], profile);
  if (!geometry) return part(parent, size, color, pos, { emissive });
  const material = new THREE.MeshStandardMaterial({ color, roughness: .73 });
  if (emissive) {
    material.emissive.set(emissive);
    material.emissiveIntensity = .25;
  }
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.trim = true;
  mesh.scale.fromArray(size);
  mesh.position.fromArray(pos);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
}

function pivot(parent, [x, y, z]) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

/**
 * Builds a character facing +Z with its feet at y = 0.
 * Limbs are wrapped in pivot groups so they can swing from the hip/shoulder.
 * Facing +Z, the character's right side is -X.
 * handR / handL are empty groups to attach held items to.
 */
export function createCharacter({
  skin = '#ffcc99',
  shirt = '#ff4f6d',
  pants = '#3d5afe',
  shoes = '#2b2b2b',
  hair = '#6b3e1f',
  adventurer = false,
} = {}) {
  const model = makeCharacter({ skin, shirt, pants, shoes, hair }, adventurer);
  if (model) return model;

  // Classic rig for offline fallback and the art comparison switch.
  const root = new THREE.Group();
  // Each part remembers what it's made of (skin, shirt...), so applyLook() can recolor it.
  const tagged = (role, ...args) => {
    const mesh = part(...args);
    mesh.userData.role = role;
    mesh.material.setLayers(ROLE_LAYERS[role] ?? 'toy');
    return mesh;
  };

  // Legs (pivot at hip)
  const legR = pivot(root, [-0.16, 0.75, 0]);
  const legL = pivot(root, [0.16, 0.75, 0]);
  for (const leg of [legL, legR]) {
    tagged('pants', leg, [0.28, 0.62, 0.3], pants, [0, -0.31, 0]);
    tagged('shoes', leg, [0.3, 0.14, 0.36], shoes, [0, -0.68, 0.03]);
  }

  // Body
  tagged('shirt', root, [0.62, 0.72, 0.36], shirt, [0, 1.11, 0]);
  tagged('pants', root, [0.64, 0.1, 0.38], pants, [0, 0.78, 0]); // belt line

  // Arms (pivot at shoulder)
  const armR = pivot(root, [-0.43, 1.4, 0]);
  const armL = pivot(root, [0.43, 1.4, 0]);
  for (const arm of [armL, armR]) {
    tagged('shirt', arm, [0.22, 0.5, 0.26], shirt, [0, -0.22, 0]);
    tagged('skin', arm, [0.2, 0.18, 0.24], skin, [0, -0.55, 0]);
  }
  const handR = pivot(armR, [0, -0.58, 0.02]);
  const handL = pivot(armL, [0, -0.58, 0.02]);

  // Head
  const head = pivot(root, [0, 1.47, 0]);
  tagged('skin', head, [0.6, 0.6, 0.6], skin, [0, 0.3, 0]);
  const hairGroup = pivot(head, [0, 0, 0]);
  buildHair(hairGroup, 'classic', hair);
  part(head, [0.09, 0.12, 0.02], '#1d1d1d', [-0.13, 0.33, 0.305]);
  part(head, [0.09, 0.12, 0.02], '#1d1d1d', [0.13, 0.33, 0.305]);
  for (const x of [-0.11, 0.15]) part(head, [0.035, 0.035, 0.01], '#ffffff', [x, 0.36, 0.317]).castShadow = false; // a shine in each eye
  part(root, [0.14, 0.1, 0.02], '#e0b13f', [0, 0.78, 0.195]).castShadow = false; // a little gold belt buckle
  part(head, [0.1, 0.06, 0.02], '#ff8fa3', [-0.21, 0.2, 0.305]);
  part(head, [0.1, 0.06, 0.02], '#ff8fa3', [0.21, 0.2, 0.305]);
  part(head, [0.16, 0.05, 0.02], '#b5523b', [0, 0.16, 0.305]);
  // Small-block details: a nose, eyebrows, ears, a collar, cuffs, white soles and a shirt hem.
  tagged('skin', head, [0.1, 0.08, 0.06], skin, [0, 0.26, 0.32]).castShadow = false; // nose
  for (const x of [-0.13, 0.13]) tagged('hair', head, [0.13, 0.035, 0.02], hair, [x, 0.415, 0.305]).castShadow = false; // eyebrows
  for (const x of [-0.31, 0.31]) tagged('skin', head, [0.04, 0.14, 0.1], skin, [x, 0.3, 0.02]).castShadow = false; // ears
  tagged('shirt', root, [0.34, 0.06, 0.4], shirt, [0, 1.45, 0]).castShadow = false; // collar
  tagged('shirt', root, [0.64, 0.05, 0.38], shirt, [0, 0.86, 0]).castShadow = false; // hem
  for (const arm of [armL, armR]) tagged('shirt', arm, [0.24, 0.06, 0.28], shirt, [0, -0.44, 0]).castShadow = false; // cuffs
  for (const leg of [legL, legR]) part(leg, [0.31, 0.04, 0.37], '#e8e1d2', [0, -0.73, 0.03]).castShadow = false; // soles

  return { root, head, hair: hairGroup, hairColor: hair, hairStyle: 'classic', armL, armR, legL, legR, handL, handR };
}

/** Hair styles for the character customization screen. Each adds boxes to the head's hair group. */
export const HAIR_STYLES = {
  classic: { name: 'Classic' },
  spiky: { name: 'Spiky' },
  long: { name: 'Long' },
  mohawk: { name: 'Mohawk' },
  curly: { name: 'Curly' },
};

function buildHair(group, style, color) {
  disposeModel(group);
  group.clear();
  const add = (size, at) => {
    const mesh = part(group, size, color, at);
    mesh.userData.role = 'hair';
    mesh.material.setLayers('hair');
  };
  if (style === 'mohawk') {
    add([0.16, 0.22, 0.6], [0, 0.68, 0]);
    add([0.12, 0.12, 0.5], [0, 0.82, -0.02]);
    return;
  }
  add([0.64, 0.16, 0.64], [0, 0.62, 0]); // top
  if (style === 'spiky') {
    add([0.64, 0.4, 0.14], [0, 0.42, -0.26]); // back
    for (const [x, z, h] of [[-0.2, 0.15, 0.2], [0, 0.18, 0.26], [0.2, 0.12, 0.2], [-0.12, -0.12, 0.22], [0.14, -0.1, 0.24]]) {
      add([0.16, h, 0.16], [x, 0.7 + h / 2, z]);
    }
  } else if (style === 'long') {
    add([0.66, 0.72, 0.16], [0, 0.3, -0.27]); // down to the shoulders
    for (const side of [-1, 1]) add([0.1, 0.5, 0.4], [side * 0.33, 0.37, -0.08]); // over the ears
    add([0.64, 0.1, 0.12], [0, 0.52, 0.27]); // fringe
  } else if (style === 'curly') {
    add([0.64, 0.4, 0.14], [0, 0.42, -0.26]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      add([0.2, 0.18, 0.2], [Math.sin(a) * 0.28, 0.7 + (i % 2) * 0.06, Math.cos(a) * 0.28]);
    }
    add([0.24, 0.2, 0.24], [0, 0.76, 0]);
  } else {
    add([0.64, 0.4, 0.14], [0, 0.42, -0.26]); // classic: a short back
    // a ragged fringe of little locks over the forehead
    for (const [x, h] of [[-0.25, 0.09], [-0.13, 0.05], [0.0, 0.08], [0.13, 0.06], [0.25, 0.09]]) add([0.12, h, 0.06], [x, 0.54 - h / 2, 0.29]);
  }
}

/**
 * Recolor (and restyle) a character from createCharacter(): look = { skin, hair, hairStyle, shirt,
 * pants, shoes } (any of them). Parts added later, like armor or held gear, aren't touched.
 */
export function applyLook(model, look) {
  if (model.palette) return dressCharacter(model, look);
  if (look.hairStyle && look.hairStyle !== model.hairStyle && HAIR_STYLES[look.hairStyle]) {
    buildHair(model.hair, look.hairStyle, look.hair ?? model.hairColor);
    if (model.dyeable) mergeParts(model.hair, { dyeable: true });
    model.hairStyle = look.hairStyle;
  }
  model.hairColor = look.hair ?? model.hairColor;
  const dye = new THREE.Color();
  model.root.traverse((o) => {
    if (o.userData.dyes) {
      const colors = o.geometry.attributes.color;
      for (const { role, start, end } of o.userData.dyes) {
        if (!look[role]) continue;
        dye.set(look[role]);
        for (let i = start; i < end; i++) colors.setXYZ(i, dye.r, dye.g, dye.b);
        colors.needsUpdate = true;
      }
    }
    const color = o.userData.role && look[o.userData.role];
    if (color) o.material.color.set(color);
  });
}

/** Swings arms and legs for walking. `swing` 0 = standing still, ~1 = full stride. */
export function poseWalk(model, phase, swing) {
  const s = Math.sin(phase) * swing;
  model.legL.rotation.x = s;
  model.legR.rotation.x = -s;
  model.armL.rotation.x = -s;
  model.armR.rotation.x = s;
  model.head.position.y = (model.headY ?? 1.47) + Math.abs(Math.sin(phase)) * 0.04 * swing;
}

/** Turns the model to face an angle (radians around Y), smoothly and the short way round. */
export function turnToward(model, angle, dt, speed = 12) {
  let delta = angle - model.root.rotation.y;
  delta = Math.atan2(Math.sin(delta), Math.cos(delta));
  model.root.rotation.y += delta * (1 - Math.exp(-speed * dt));
}

const mergedMaterial = new ReliefMaterial({ vertexColors: true });
mergedMaterial.merged = true; // each box's layer and corners come with it (aRelief)
const corner = new THREE.Vector3();
const normal = new THREE.Vector3();
const rotation = new THREE.Matrix3();
const normalMatrix = new THREE.Matrix3();

// All boxes passed here are indexed. Bake their transforms directly into the
// final buffers. Cloning every box and merging its attributes afterwards was
// expensive when loading a whole island's worth of people and creatures.
function joinBoxes(boxes, dyes, withRelief = true) {
  let vertices = 0, faces = 0;
  for (const box of boxes) {
    vertices += box.geometry.attributes.position.count;
    faces += box.geometry.index.count;
  }
  const position = new Float32Array(vertices * 3);
  const normals = new Float32Array(vertices * 3);
  const colors = new Float32Array(vertices * 3);
  const relief = withRelief ? new Float32Array(vertices * 4) : null;
  const indices = vertices > 65535 ? new Uint32Array(faces) : new Uint16Array(faces);
  let v = 0, j = 0;
  for (const box of boxes) {
    box.updateMatrix();
    rotation.setFromMatrix4(box.matrix);
    normalMatrix.getNormalMatrix(box.matrix);
    const { geometry, material } = box;
    const data = geometry.attributes;
    const layers = material.reliefLayers;
    if (dyes && box.userData.role) dyes.push({ role: box.userData.role, start: v, end: v + data.position.count });
    for (let i = 0; i < geometry.index.count; i++) indices[j++] = v + geometry.index.getX(i);
    for (let i = 0; i < data.position.count; i++, v++) {
      material.color.toArray(colors, v * 3);
      normal.fromBufferAttribute(data.normal, i).applyNormalMatrix(normalMatrix);
      normal.toArray(normals, v * 3);
      corner.fromBufferAttribute(data.position, i).applyMatrix3(rotation);
      if (relief) {
        corner.toArray(relief, v * 4);
        relief[v * 4 + 3] = 15 + 16 * (normal.y > .5 ? layers.x : normal.y < -.5 ? layers.z : layers.y);
      }
      corner.add(box.position).toArray(position, v * 3);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(indices, 1));
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  if (relief) geometry.setAttribute('aRelief', new THREE.BufferAttribute(relief, 4));
  return geometry;
}

/**
 * Bakes the plain colored boxes in each part of a character (the body, each leg, each arm, the
 * head...) into one mesh per part, so a person takes a handful of draw calls instead of dozens.
 * The parts still move (only boxes that sit side by side in the same group are joined), and
 * glowing, see-through or hidden boxes are left as they are. Use independent materials
 * for creatures that flash on a hit. The customizer dyes just the vertex ranges
 * belonging to each piece of Bobert's outfit.
 */
export function mergeParts(root, { flashable = false, dyeable = false } = {}) {
  const groups = [root];
  root.traverse((o) => o !== root && !o.isMesh && groups.push(o));
  for (const group of groups) {
    const candidates = group.children.filter(
      (m) =>
        m.isMesh &&
        m.visible &&
        m.geometry.index &&
        m.children.length === 0 &&
        (m.material?.isReliefMaterial || m.userData.trim) &&
        !m.material.merged &&
        !m.material.transparent &&
        !m.material.map &&
        m.material.emissive.getHex() === 0,
    );
    if (candidates.length < 2) continue;
    // Keep classic boxes and smooth Blender trim in their own material batches.
    for (const trim of [false, true]) {
      const plain = candidates.filter(m => !!m.userData.trim === trim);
      if (plain.length < 2) continue;
      const dyes = dyeable ? [] : null;
      const material = trim ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .73 })
        : flashable ? mergedMaterial.clone() : mergedMaterial;
      const merged = new THREE.Mesh(joinBoxes(plain, dyes, !trim), material);
      if (dyes?.length) merged.userData.dyes = dyes;
      merged.castShadow = true;
      for (const m of plain) {
        group.remove(m);
        m.material.dispose();
      }
      group.add(merged);
    }
  }
}
