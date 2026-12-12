import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { plankMaterial, texturedVoxelMaterial } from '../core/textures.js';
import { vary } from '../utils/color.js';
import { SEED } from '../config.js';
import { createRng } from '../utils/random.js';

const TIMBER = '#714333', DARK = '#482d36', SNOW = '#dfedff', GOLD = '#f8ba44';
const powder = texturedVoxelMaterial({ layers: 'powder' });
const rime = texturedVoxelMaterial({ layers: 'glacier' });
const fir = texturedVoxelMaterial({ layers: 'leaves' }, { fadeNearCamera: true });
const luminous = new THREE.MeshBasicMaterial();
const UP = new THREE.Vector3(0, 1, 0);
const merged = { merge: true, chunk: 36 };

export function frostHarbor(isle, game) {
  const wood = new VoxelBuilder(), trim = new VoxelBuilder(), snow = new VoxelBuilder(), glow = new VoxelBuilder();
  const rng = createRng(SEED + 563);
  isle.chimneys = [];
  for (const { x, z, front, paint } of isle.cabins) {
    const y = game.heightAt(x, z);
    const wall = (b, dx, dy, dz, w, h, d, color) => b.box(x + dx, y + dy, z + dz, w, h, d, color);
    // A bright timber gable, a deep drift on each roof and a row of icicles.
    wall(wood, 0, 2, 0, 8, 4, 6, paint);
    for (const side of [-1, 1]) {
      wall(wood, 3.85 * side, 2, 0, .38, 4, 6.4, TIMBER);
      wall(wood, 0, 3.73, 3.1 * side, 8.3, .4, .34, DARK);
      for (const a of [-1, 1]) {
        wall(wood, 2.22 * a, 2.1, 3.07 * side, 1.88, 1.86, .18, DARK);
        for (const i of [-1, 1]) for (const j of [-1, 1]) {
          wall(glow, 2.22 * a + .39 * i, 2.1 + j * .39, 3.2 * side, .68, .68, .12, i === j ? '#ffcf72' : '#ffe7a1');
        }
        wall(snow, 2.22 * a, 1.23, 3.26 * side, 2.12, .18, .47, SNOW);
      }
    }
    for (let i = 0; i <= 6; i++) {
      const w = 4.5 - .65 * i;
      wall(wood, 0, 4.29 + i * .55, 0, w * 2, .56, 6.3, paint);
      for (const s of [-1, 1]) {
        wall(trim, w * s, 4.12 + .55 * i, 0, .79, .52, 7.7, DARK);
        wall(snow, w * s, 4.61 + .55 * i, 0, .84, .51, 7.78, SNOW);
        wall(snow, w * s, 3.97 + .55 * i, -3.8, .13, rng.range(.44, 1.36), .15, '#abdbf5');
      }
    }
    wall(snow, 0, 7.83, 0, .9, .66, 7.8, SNOW);
    wall(wood, 0, 1.52, -3.1, 1.8, 3, .34, TIMBER);
    wall(trim, .57, 1.5, -3.32, .17, .17, .12, GOLD);
    wall(trim, 0, 5.3, -3.22, 1.35, 1.35, .22, DARK);
    wall(glow, 0, 5.3, -3.35, 1.04, 1.04, .16, '#ffe486');
    wall(wood, front * 4.05, 1.45, 0, .22, 2.9, 1.9, TIMBER);
    wall(trim, front * 4.18, 1.42, .58, .15, .16, .16, GOLD);
    wall(trim, -front * 2.5, 6.58, 1.36, .86, 3.35, .92, '#884538');
    wall(snow, -front * 2.5, 8.17, 1.36, 1.15, .21, 1.15, SNOW);
    isle.chimneys.push(new THREE.Vector3(x - front * 2.5, y + 8.41, z + 1.36));
    game.colliders.push({ x, z, halfX: 4.12, halfZ: 3.32, sound: 'wood' });
  }

  const { x: X, z: Z } = isle.center;
  const dockZ = isle.arrive.z - 8;
  for (let i = -5; i <= 7; i++) {
    wood.box(X, -.06, dockZ + i, 5.5, .2, .96, vary('#92684e', rng));
    if (i % 4 !== 0) continue;
    for (const s of [-1, 1]) {
      wood.box(X + 2.6 * s, -.24, dockZ + i, .38, 2.4, .4, DARK);
      snow.box(X + 2.6 * s, 1.06, dockZ + i, .49, .25, .51, SNOW);
    }
  }
  // Wood-and-brass lights trace the way to the ice.
  for (const dz of [isle.arrive.z + 4, Z - 57, Z - 40, Z - 31, Z + 37]) {
    for (const s of [-1, 1]) {
      const x = X + 3.1 * s, y = game.heightAt(x, dz);
      wood.box(x, y + 1.8, dz, .23, 3.6, .23, TIMBER);
      wood.box(x - s * .5, y + 3.45, dz, 1.5, .21, .25, DARK);
      snow.box(x - s * .5, y + 3.62, dz, 1.52, .17, .34, SNOW);
      glow.box(x - s * .95, y + 2.94, dz, .5, .61, .5, '#ffcf5c');
      for (const a of [-1, 1]) trim.box(x - s * .95, y + 2.94 + a * .35, dz, .6, .1, .6, DARK);
      game.colliders.push({ x, z: dz, radius: .15, sound: 'wood' });
    }
  }
  // A red sled with a load of fish crates. The puffins gather by the runners.
  const sled = isle.nest;
  for (const s of [-1, 1]) {
    trim.box(sled.x + .55 * s, .18, sled.z, .12, .36, 3.1, '#9e3a2a');
    trim.box(sled.x + .55 * s, .44, sled.z - 1.47, .13, .4, .29, '#d44439');
  }
  wood.box(sled.x, .47, sled.z, 1.6, .24, 2.5, '#b2693a');
  for (const d of [-.44, .5]) {
    wood.box(sled.x, .91, sled.z + d, 1.28, .74, .83, '#c88a4e');
    for (const s of [-1, 1]) trim.box(sled.x + .46 * s, .91, sled.z + d, .12, .8, .86, DARK);
  }
  game.colliders.push({ ...sled, halfX: .8, halfZ: 1.38, sound: 'wood' });
  const village = new THREE.Group();
  village.add(wood.build({ ...merged, material: plankMaterial }), trim.build(merged),
    snow.build({ ...merged, material: powder }), glow.build({ ...merged, material: luminous, castShadow: false }));
  isle.object3d.add(village);
  game.cameraBlockers.push(village);
  for (const spot of [isle.miraSpot, isle.taviSpot]) {
    const light = new THREE.PointLight('#ffbb65', 10, 8, 2);
    light.position.set(spot.x, game.heightAt(spot.x, spot.z) + 3.5, spot.z);
    isle.object3d.add(light);
  }
}

/** A halo of fractured, tilted blue ice. The little gold eyes in the arch lead
 * the way north from the far shore even on a snowy night. */
export function iceArch(isle, game) {
  const ice = new VoxelBuilder(), snow = new VoxelBuilder(), eyes = new VoxelBuilder();
  const { x: X, z: Z } = isle.roost;
  const rng = createRng(SEED + 569);
  for (let i = 0; i < 15; i++) {
    const a = (i - 7) * .28;
    const x = X + Math.sin(a) * 18.6;
    const z = Z + Math.cos(a) * 18.6;
    const h = 4.4 + rng.range(0, 4.6) + Math.max(0, 7 - Math.abs(i - 7)) * .8;
    const y = game.heightAt(x, z);
    const q = new THREE.Quaternion().setFromAxisAngle(UP, a);
    for (let n = 0; n < 4; n++) {
      const w = 3.5 - n * .73;
      ice.box(x, y + h * (.125 + .25 * n), z, w, h * .25 + .02, w, n < 2 ? '#3967a4' : '#60c5df', q);
      snow.box(x, y + h * .25 * (n + 1), z, w + .12, .25, w + .12, SNOW, q);
    }
    game.colliders.push({ x, z, radius: 1.9, sound: 'stone' });
  }
  // The owl crest above the sanctuary. The two dark wings carry the arch
  // across the gap and stand just outside the flat fighting ring.
  for (const side of [-1, 1]) {
    const x = X + side * 5.3;
    const z = Z + 17.9;
    const level = game.heightAt(x, z);
    ice.box(x, level + 6, z, 2.2, 12, 2.3, '#39669c');
    game.colliders.push({ x, z, radius: 1.2, sound: 'stone' });
  }
  ice.box(X, 11.7, Z + 17.7, 11.8, 4.9, 2.7, '#527fb6');
  snow.box(X, 14.26, Z + 17.7, 12, .24, 2.8, SNOW);
  for (const sign of [-1, 1]) {
    for (let n = 0; n < 5; n++) {
      const x = X + sign * (1.5 + n);
      ice.box(x, 11 + n * .69, Z + 17, 1.16, 3.3, 1.6, '#336099');
      snow.box(x, 12.7 + n * .69, Z + 17, 1.21, .3, 1.72, SNOW);
    }
    eyes.box(X + sign * 2.2, 10.85, Z + 16.1, 1.6, 1.25, .45, '#ffe05f');
    ice.box(X + sign * 2, 10.8, Z + 15.8, .5, 1.05, .17, '#1b314e');
  }
  eyes.box(X, 9.8, Z + 15.95, .87, 1.5, .47, GOLD);
  for (let i = 0; i < 64; i++) {
    const a = i * Math.PI / 32;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, a);
    ice.box(X + Math.sin(a) * 14, .014, Z + Math.cos(a) * 14, .86, .026, i % 4 ? .27 : 1.3, '#6aabcf', q);
  }
  const spires = ice.build({ ...merged, material: rime });
  isle.object3d.add(spires, snow.build({ ...merged, material: powder }), eyes.build({ ...merged, material: luminous, castShadow: false }));
  game.cameraBlockers.push(spires);
}

export function iceForest(isle, game) {
  const rng = createRng(SEED + 564);
  const { x: X, z: Z } = isle.center;
  const trees = new VoxelBuilder(), drifts = new VoxelBuilder(), wood = new VoxelBuilder(), ice = new VoxelBuilder();
  const reach = isle.radius + 13;
  for (let ix = -reach; ix < reach; ix += 6) for (let iz = -reach; iz < reach; iz += 6) {
    const x = X + ix + rng.range(0, 3), z = Z + iz + rng.range(0, 3);
    if (isle.reserved(x, z, 1.5) || !isle.isInside(x, z, 5) || rng.chance(.27)) continue;
    const y = game.heightAt(x, z);
    const size = rng.range(.65, 1.4);
    if (rng.chance(.25)) {
      for (let i = -1; i <= 1; i++) {
        const h = i === 0 ? 3.2 * size : rng.range(1.2, 2.8) * size;
        ice.box(x + i * .61, y + h * .5 - .35, z, .55, h + .7, .66, i === 0 ? '#539edb' : '#7ddce9');
        drifts.box(x + i * .61, y + h, z, .62, .19, .71, SNOW);
      }
      game.colliders.push({ x, z, radius: .81, sound: 'stone' });
      continue;
    }
    const needles = rng.pick(['#144451', '#1a5152', '#1b595b', '#244960']);
    wood.box(x, y + size * 2, z, .55 * size, 5.4 * size, .55 * size, DARK);
    for (let h = 0; h < 4; h++) {
      const w = (3.7 - h * .81) * size;
      const bottom = y + (1.68 + h * 1.25) * size;
      trees.box(x, bottom, z, w, .92 * size, w, needles);
      drifts.box(x, bottom + .56 * size, z, w * .96, .3 * size, w * .96, SNOW);
      if (h === 3) drifts.box(x, bottom + size * .98, z, .51 * size, .58 * size, .51 * size, SNOW);
    }
    game.colliders.push({ x, z, radius: .31 * size, sound: 'wood' });
  }
  // Offshore floes break up the horizon. They're beyond the walkable blue shelf.
  for (let i = 0; i < 65; i++) {
    const a = i * 2.4;
    const r = isle.edgeRadius(Math.cos(a), Math.sin(a)) + rng.range(8, 45);
    const x = X + r * Math.cos(a), z = Z + r * Math.sin(a);
    const w = rng.range(3, 11);
    const h = rng.chance(.2) ? rng.range(4, 12) : rng.range(.1, 1.4);
    ice.box(x, h / 2 - 1, z, w, h + 2, w * .87, '#71c4ee');
    drifts.box(x, h, z, w, .44, w * .87, SNOW);
  }
  const canopy = trees.build({ ...merged, material: fir });
  const caps = drifts.build({ ...merged, material: texturedVoxelMaterial({ layers: 'powder' }, { fadeNearCamera: true }) });
  const trunks = wood.build({ ...merged, material: texturedVoxelMaterial({ layers: 'bark' }, { fadeNearCamera: true }) });
  const ridges = ice.build({ ...merged, material: rime });
  isle.object3d.add(canopy, caps, trunks, ridges);
  game.cameraBlockers.push(ridges);
}
