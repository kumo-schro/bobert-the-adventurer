import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { dirtMaterial } from '../core/textures.js';
import { createRng } from '../utils/random.js';
import { SEED, VILLAGE } from '../config.js';

const WOOD = '#784327', DARK = '#422438', BRASS = '#ffb833', LINEN = '#fff3bf';
const RED = '#d93c39', TEAL = '#228e94';

// This lane rounds the gap between Pip's and the forge. Both the road and
// its guide use these bends, so the arrow never points through a house.
export function bends(game) {
  const v = game.village, forge = v.smithy.center, cave = game.cave.entrance;
  return [
    v.merchantSpot,
    { x: forge.x - 2.5, z: forge.z + 6 },
    { x: forge.x + 3, z: forge.z + 4.5 },
    { x: forge.x + 9.75, z: forge.z + 4.25 },
    { x: forge.x + 10.1, z: forge.z - 4 },
    { x: forge.x + 8, z: forge.z - 10 },
    { x: forge.x + 8, z: cave.z + 3 },
    { x: forge.x + 11, z: cave.z + .5 },
    { x: cave.x - 4, z: cave.z + 1 },
    cave,
  ];
}

export function lane(game, points, props) {
  const floor = new VoxelBuilder(), rng = createRng(SEED + 208);
  const done = new Set();
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    for (let t = 0; t <= d; t += .36) for (const side of [0, -.69, .69]) {
      const x = Math.floor(a.x + (dx * t + dz * side) / d) + .5;
      const z = Math.floor(a.z + (dz * t - dx * side) / d) + .5;
      const id = x + ',' + z;
      if (done.has(id) || Math.hypot(x, z) < VILLAGE.plazaRadius) continue;
      done.add(id);
      const y = game.heightAt(x, z);
      floor.box(x, y + .038, z, 1, .076, 1, rng.pick(['#c79055', '#d5a66f', '#d0a062', '#d5ab71']));
      // Little bright splats from the slime that swallowed the artifact.
      if (side || !rng.chance(.29)) continue;
      props.box(x, y + .1, z, .43, .06, .32, '#75df73');
      props.box(x + .27, y + .1, z + .25, .12, .07, .12, '#83fa7a');
    }
  }
  return floor.build({ merge: true, castShadow: false, cullBottom: true, material: dirtMaterial });
}

// Trail signs share the gold and turquoise crest of the windmill.
export function marker(b, game, x, z, turns) {
  const y = game.heightAt(x, z);
  b.box(x, y + 1.05, z, .22, 2.1, .22, WOOD);
  b.box(x, y + 2.12, z, .38, .18, .38, BRASS);
  const board = (along, up, face, w, h, d, c) =>
    b.box(x + (turns ? face : along), y + up, z + (turns ? -along : face), turns ? d : w, h, turns ? w : d, c);
  board(0, 1.54, 0, 1.54, .75, .35, DARK);
  board(0, 1.54, 0, 1.4, .6, .39, TEAL);
  for (const s of [-1, 1]) {
    board(-.08, 1.54, s * .21, .84, .14, .055, LINEN);
    for (let i = -1; i <= 1; i++) board(.4 - Math.abs(i) * .15, 1.54 + .14 * i, s * .21, .2, .14, .055, BRASS);
  }
  game.colliders.push({ x, z, radius: .2, sound: 'wood' });
}

export function mill() {
  const root = new THREE.Group(), b = new VoxelBuilder();
  for (let i = 0; i < 4; i++) {
    const w = 3.65 - .31 * i;
    b.box(0, .62 + i * 1.22, 0, w, 1.25, w, i ? LINEN : '#726573');
    b.box(0, 1.18 + i * 1.22, 0, w + .16, .21, w + .16, WOOD);
  }
  for (let i = 0; i < 5; i++) {
    const w = 3.6 - .65 * i;
    b.box(0, 5.1 + i * .41, 0, w, .48, w, i === 0 ? DARK : i % 2 ? '#9b2f41' : RED);
  }
  b.box(0, 7.18, 0, .3, 1, .3, BRASS);
  b.box(.57, 7.42, 0, 1.05, .5, .15, TEAL);
  b.box(0, 1.13, 1.8, 1.34, 2.4, .28, DARK);
  for (let i = -1; i <= 1; i++) b.box(.36 * i, 1.06, 1.93, .33, 2.08, .17, i ? TEAL : '#26abad');
  b.box(.34, 1.18, 2.1, .19, .2, .17, BRASS);
  for (const s of [-1, 1]) {
    b.box(s * 1.26, 1.59, 1.68, .52, .82, .29, WOOD);
    b.box(s * 1.26, 1.59, 1.84, .37, .62, .12, '#ffcb40');
    b.box(s * 1.26, 1.59, 1.89, .43, .07, .1, WOOD);
  }
  b.box(0, 4.22, 1.74, .54, .48, 1.6, WOOD);
  root.add(b.build({ merge: true }));
  const blades = new VoxelBuilder();
  for (const s of [-1, 1]) {
    const plank = (x, y, w, h, c, d = .16) => {
      blades.box(x * s, y * s, 0, w, h, d, c);
      blades.box(y * s, -x * s, 0, h, w, d, c);
    };
    plank(0, 1.62, .18, 3.24, WOOD);
    plank(.46, 1.98, .75, 2.4, LINEN);
    plank(.46, 3, .75, .42, RED, .2);
    plank(.46, 2.46, .75, .24, TEAL, .2);
    plank(.46, .78, .75, .19, BRASS, .2);
  }
  blades.box(0, 0, .04, .74, .74, .44, DARK);
  blades.box(0, 0, .3, .47, .47, .17, BRASS);
  const rotor = blades.build({ merge: true });
  rotor.position.set(0, 4.22, 2.34);
  root.add(rotor);
  return { root, rotor };
}
