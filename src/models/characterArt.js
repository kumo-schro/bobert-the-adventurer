import * as THREE from 'three';

// One Blender library for everyone. Only the palette and the joint transforms
// belong to a specific actor. The 3D artist can rebuild it with art/v2/characters/build.py.
const ROLES = ['skin', 'shirt', 'pants', 'shoes', 'hair'];
const STYLES = { classic: 'Classic', long: 'Long', spiky: 'Spiky', curly: 'Curly', mohawk: 'Mohawk' };
const PIECES = ['Head', 'Tunic', 'ArmL', 'ArmR', 'LegL', 'LegR', 'Pack', 'Band', 'Trim', 'Beard', ...Object.values(STYLES)];
let library;

export async function loadCharacterArt() {
  if (new URLSearchParams(location.search).get('art') === 'classic') return false;
  try {
    const [{ GLTFLoader }, bytes] = await Promise.all([
      import('three/addons/loaders/GLTFLoader.js'),
      fetch(import.meta.env.BASE_URL + 'models/v2/characters/bobert.glb', { signal: AbortSignal.timeout(3500) })
        .then(response => {
          if (!response.ok) throw Error('Missing character file');
          return response.arrayBuffer();
        }),
    ]);
    const { scene } = await new GLTFLoader().parseAsync(bytes, '');
    const pieces = {};
    for (const name of PIECES) {
      const mesh = scene.getObjectByName(name);
      const g = mesh?.geometry;
      if (!g?.index || !g.attributes.color || !g.attributes._dye || !g.attributes.normal) {
        throw Error('Invalid character piece ' + name);
      }
      g.userData.shared = true;
      pieces[name] = { geometry: g, position: mesh.position };
    }
    library = pieces;
    return true;
  } catch (error) {
    // Do not strand players at the loading screen on a poor connection.
    console.warn('Using classic character art.', error);
    return false;
  }
}

// _DYE stores the palette slot (1..5) in the tens and a light multiplier
// in the units. A zero keeps the artist's fixed colours, e.g. eyes and buckles.
function outfitMaterial(palette) {
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .84 });
  material.onBeforeCompile = shader => {
    shader.uniforms.outfit = { value: palette };
    shader.vertexShader = 'attribute float _dye;\nuniform vec3 outfit[5];\n' + shader.vertexShader.replace(
      '#include <color_vertex>',
      `#include <color_vertex>
      if (_dye >= 10.0) {
        int slot = int(_dye * 0.1) - 1;
        vColor.rgb = outfit[slot] * mod(_dye, 10.0);
      }`,
    );
  };
  return material;
}

export function dressCharacter(model, look) {
  ROLES.forEach((key, i) => {
    if (look[key]) model.palette[i].set(look[key]);
  });
  if (Object.hasOwn(STYLES, look.hairStyle)) {
    model.hairStyle = look.hairStyle;
    model.hair.geometry = library[STYLES[look.hairStyle]].geometry;
  }
  model.hairColor = look.hair ?? model.hairColor;
}

export function makeCharacter(look, adventurer) {
  if (!library) return null;
  const palette = ROLES.map(key => new THREE.Color(look[key]));
  const material = outfitMaterial(palette);
  const root = new THREE.Group();
  function attach(parent, name) {
    const mesh = new THREE.Mesh(library[name].geometry, material);
    mesh.name = name;
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }
  function joint(name) {
    const pivot = new THREE.Group();
    pivot.position.copy(library[name].position);
    root.add(pivot);
    attach(pivot, name);
    return pivot;
  }
  function hand(arm) {
    const socket = new THREE.Group();
    socket.position.set(0, -.58, .02);
    arm.add(socket);
    return socket;
  }
  attach(root, 'Tunic');
  if (adventurer) attach(root, 'Pack');
  const armR = joint('ArmR'), armL = joint('ArmL');
  const head = joint('Head');
  const hair = attach(head, 'Classic');
  hair.name = 'Hair';
  // Keep even the tallest hairstyle under a class hat. Switching equipment or
  // changing the hairstyle in the customizer leaves the original mesh intact.
  head.addEventListener('childadded', ({ child }) => {
    if (!child.userData.coversHair) return;
    hair.scale.set(1, .85, 1);
    hair.position.y = .02;
    child.scale.set(1.14, 1, 1.14);
    if (child.userData.brim) child.position.y = -.16;
  });
  head.addEventListener('childremoved', ({ child }) => {
    if (!child.userData.coversHair) return;
    hair.scale.setScalar(1);
    hair.position.y = 0;
  });
  return {
    root, head, hair, palette, hairColor: look.hair, hairStyle: 'classic',
    legR: joint('LegR'), legL: joint('LegL'), armR, armL,
    handR: hand(armR), handL: hand(armL),
  };
}

// The outfits and equipment still use their authored recipes. A circular
// profile wraps the head and limbs, a chamfered one fits flat accessories.
export function trimGeometry(w, d, profile) {
  return library?.[profile ?? (Math.abs(w - d) < Math.max(w, d) * .24 ? 'Band' : 'Trim')].geometry;
}
