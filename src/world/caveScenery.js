import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { plankMaterial, texturedVoxelMaterial, blockTexture } from '../core/textures.js';
import { SEED } from '../config.js';
import { createRng } from '../utils/random.js';

// The last pair of lanterns on the mill road. Nothing projects over the
// open floor below the lintel, even on the inside corner of the posts.
export function caveMouth(cave, game) {
  const gate = new THREE.Group();
  const b = new VoxelBuilder(), lamps = new VoxelBuilder();
  const DARK = '#432737', OAK = '#9f5631', BRASS = '#ed9938', TEAL = '#168487';
  const { x, z } = cave.entrance;
  gate.position.set(x, game.heightAt(x, z), z - .75);
  for (const s of [-1, 1]) {
    const post = s * 1.38;
    b.box(post, 1.86, 0, .52, 3.92, .62, OAK);
    b.box(post, .31, 0, .73, .8, .9, '#6a5864');
    game.colliders.push({ x: x + post, z: gate.position.z, halfX: .365, halfZ: .45, sound: 'wood' });
    for (const y of [.76, 2.98, 3.53]) {
      b.box(post, y, 0, .61, .21, .73, DARK);
      b.box(post, y, .38, .17, .13, .07, BRASS);
    }
    b.box(post, 2.66, .45, .14, .17, .64, DARK);
    b.box(post, 2.45, .69, .08, .45, .08, BRASS);
    for (const y of [1.72, 2.28]) b.box(post, y, .69, .42, .12, .42, DARK);
    lamps.box(post, 2, .69, .31, .5, .31, '#ffbe41');
    lamps.box(post, 2, .856, .16, .34, .04, '#fff6ab');
    b.box(post, 2, .863, .33, .045, .03, BRASS);
    // Brass-capped teal streamers match the trail markers.
    b.box(s * 1.86, 3.21, .04, .34, 1.22, .21, TEAL);
    b.box(s * 1.86, 2.68, .04, .36, .17, .22, BRASS);
  }
  b.box(0, 3.91, 0, 4.35, .44, .78, OAK);
  b.box(0, 4.16, 0, 4.52, .14, .94, DARK);
  b.box(0, 4.33, 0, 3.6, .19, .65, '#466c42');
  // A jelly face above the door, with a drop running down one side.
  b.box(0, 4, .46, 1.26, .98, .26, DARK);
  b.box(0, 4, .62, 1.06, .78, .12, TEAL);
  b.box(0, 3.94, .72, .73, .37, .12, '#79dc61');
  b.box(0, 4.18, .72, .47, .13, .12, '#96eb71');
  for (const sign of [-1, 1]) b.box(.17 * sign, 3.98, .8, .09, .13, .08, DARK);
  b.box(-.83, 3.99, .41, .46, .32, .14, '#80df6c');
  b.box(-.74, 3.68, .41, .13, .45, .13, '#80df6c');
  const frame = b.build({ merge: true, material: plankMaterial, register: false });
  gate.add(frame, lamps.build({ merge: true, material: new THREE.MeshBasicMaterial(), register: false, castShadow: false }));
  game.cameraBlockers.push(gate);
  return gate;
}

// Only visible in the cutaway. Luminous mushrooms and
// amethyst grow on the wall tops, clear of attacks on the tunnel floor.
export function caveInterior(cave, wallHeight) {
  const root = new THREE.Group();
  const rng = createRng(SEED + 927);
  const b = new VoxelBuilder(), glow = new VoxelBuilder();
  for (const key of cave.solid) {
    const [ix, iz] = key.split(',').map(Number);
    if (cave.heightAt(ix, iz) <= wallHeight) continue;
    const edge = !cave.isSolid(ix - 1, iz) || !cave.isSolid(ix + 1, iz)
      || !cave.isSolid(ix, iz - 1) || !cave.isSolid(ix, iz + 1);
    if (!edge || !rng.chance(.38)) continue;
    const x = ix + .5, y = wallHeight, z = iz + .5;
    const moss = rng.pick(['#369084', '#4d8185', '#68994c', '#46756a']);
    b.box(x, y + .035, z, .95, .1, .91, moss);
    if (rng.chance(.46)) {
      const hue = rng.pick(['#5ecff2', '#9980fb', '#cc8eed']);
      for (let i = -1; i <= 1; i++) {
        const h = rng.range(.23, .42) + (i ? 0 : .33);
        b.box(x + .23 * i, y + h / 2, z + i * .14, .21, h, .21, hue);
        glow.box(x + .23 * i, y + h, z + i * .14, .14, .16, .14, hue);
      }
    } else {
      for (let i = 0; i < 2; i++) {
        const dx = x + (i - .5) * .42, dz = z + rng.range(-.2, .2);
        const h = rng.range(.15, .3) + (i ? .12 : 0);
        b.box(dx, y + h / 2, dz, .1, h, .1, '#bc9d77');
        glow.box(dx, y + h, dz, h, .11, h, i ? '#f8ac4a' : '#f77254');
        glow.box(dx, y + h + .08, dz, h * .56, .07, h * .56, '#ffdb94');
      }
    }
  }

  for (let i = 1; i < cave.trail.length; i++) {
    const a = cave.trail[i - 1], target = cave.trail[i];
    const length = Math.hypot(target.x - a.x, target.z - a.z);
    for (let d = .68; d < length; d += 1.62) {
      const x = a.x + (target.x - a.x) * d / length + rng.range(-.16, .16);
      const z = a.z + (target.z - a.z) * d / length;
      glow.box(x, .074, z, .32, .025, .23, '#66c879');
      glow.box(x + .2, .074, z + .16, .11, .026, .11, '#96e972');
    }
  }
  const material = texturedVoxelMaterial(blockTexture, { fadeNearCamera: 'wall' });
  const bright = texturedVoxelMaterial({ layers: 'toy' }, { fadeNearCamera: 'wall' });
  bright.color.setRGB(3.8, 3.8, 3.8);
  bright.emissive.set('#442314');
  root.add(b.build({ merge: true, material, register: false, castShadow: false }));
  root.add(glow.build({ merge: true, material: bright, register: false, castShadow: false }));
  // The cutaway reveals bedrock under a low wall, never the island grass.
  const bedrock = new THREE.Mesh(new THREE.CircleGeometry(cave.gridReach - 3, 48), new THREE.MeshBasicMaterial({ color: '#242139' }));
  bedrock.rotation.x = -Math.PI / 2;
  bedrock.position.set(cave.center.x, .025, cave.center.z);
  root.add(bedrock);
  root.visible = false;
  return root;
}
