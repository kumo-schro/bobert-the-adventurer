import * as THREE from 'three';
import { part } from '../entities/creaturePart.js';
import { part as block } from '../models/character.js';

// Parts sharing a pivot are batched by CampPuzzle.onAdd. Keep just the
// moving pieces, luminous inlays and individual switches separate.
const oak = '#8b4936', honey = '#e9a656', cream = '#fff2c3', gold = '#ffc345';
const slate = '#435473', stone = '#8ca6bc', pool = '#2bc7db', foam = '#b1ffff';

function joint(root, x, y, z) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  root.add(group);
  return group;
}

function light(root, size, color, pos) {
  return part(root, size, color, pos, { emissive: color });
}

export function glassGarden(root, order) {
  const colors = ['#31ebd9', '#ff86ac', '#9c84ff'];
  const cut = new THREE.LatheGeometry([[0, 0], [.28, .1], [.46, .5], [.34, .79], [0, 1]]
    .map(([r, y]) => new THREE.Vector2(r, y)), 6);
  const crystals = colors.map((color, i) => {
    const x = (i - 1) * 3, z = i === 1 ? -1.35 : 0;
    const h = 1.3 + .57 * i;
    part(root, [1.76, .32, 1.52], slate, [x, .1, z]);
    part(root, [1.54, .14, 1.3], gold, [x, .3, z]);
    const group = joint(root, x, .35, z);
    const gem = new THREE.Mesh(cut, new THREE.MeshStandardMaterial({
      color, emissive: color, flatShading: true, roughness: .32,
    }));
    gem.scale.y = h;
    gem.castShadow = true;
    group.add(gem);
    for (const side of [-1, 1]) {
      const shard = gem.clone();
      shard.scale.set(.51, h * .56, .51);
      shard.position.x = side * .32;
      shard.rotation.z = -side * .39;
      group.add(shard);
    }
    // One, two or three ivory keys on the front of the plinth.
    for (let j = 0; j <= i; j++) part(root, [.19, .14, .38], cream, [x + (j - i / 2) * .29, .21, z + .77]);
    return { color, gem, group, pulse: 0 };
  });
  // A little music staff that fills in from left to right as you play.
  const staff = joint(root, 0, 2.53, -2.48);
  part(staff, [3.4, .73, .27], slate, [0, .64, 0]);
  for (const s of [-1, 1]) {
    part(root, [.23, 3.83, .36], oak, [s * 1.7, 1.89, -2.48]);
    part(staff, [.34, .18, .4], gold, [s * 1.7, 1.3, 0]);
    part(staff, [3.4, .08, .3], honey, [0, .64 + s * .34, 0]);
  }
  const beats = order.map((i, j) => {
    const beat = light(staff, [.36, .36, .4], colors[i], [(j - 1.5) * .76, .65, 0]);
    beat.rotation.z = Math.PI / 4;
    return beat;
  });
  return { crystals, beats };
}

export function tidePools(root) {
  // A shallow model canal. The gates slide up their striped guide posts,
  // high enough for the mast to pass. The end has a plank landing and cleat.
  block(root, [2.52, .1, 8.16], '#246c91', [0, 0, 0]);
  for (const side of [-1, 1]) {
    for (let n = 0; n < 10; n++) {
      part(root, [.27, .24, .8], n % 2 ? stone : slate, [1.26 * side, .08, -3.6 + n * .8]);
    }
    for (let n = 0; n < 3; n++) {
      const h = .5 + n * .23;
      part(root, [.13, h, .14], '#2f9e72', [side * (1.54 + .18 * n), h / 2, -3.6]).rotation.z = -side * n * .16;
    }
  }
  const gates = [-2, 0, 2].map((z, i) => {
    const x = i === 1 ? 2.15 : -2.15;
    for (const side of [-1, 1]) {
      part(root, [.22, 2.05, .22], oak, [1.15 * side, 1, z]);
      part(root, [.3, .25, .29], cream, [1.15 * side, 1.75, z]);
      part(root, [.31, .2, .31], '#fa614f', [1.15 * side, 2, z]);
    }
    const gate = joint(root, 0, .18, z);
    part(gate, [2.2, .27, .16], honey, [0, .14, 0]);
    for (let j = -1; j <= 1; j++) part(gate, [.26, .29, .18], cream, [j * .72, .14, 0]);
    const pad = joint(root, x, .16, z);
    part(pad, [1.5, .19, 1.5], '#623d67', [0, -.1, 0]);
    for (let n = -2; n <= 2; n++) {
      const shell = part(pad, [.25, .1, .96], n % 2 ? '#ffc589' : '#ff8e86', [n * .2, .02, 0]);
      shell.rotation.y = -.34 * n;
    }
    const shell = light(pad, [.57, .23, .38], cream, [0, .12, .36]);
    const water = joint(root, 0, .04, z + 1);
    block(water, [2.24, .08, 2], pool, [0, 0, 0]);
    for (const side of [-1, 1]) part(water, [.31, .036, .09], foam, [side * .71, .053, side * .44]);
    return { gate, pad, shell, water };
  });
  block(root, [2.24, .08, 2], pool, [0, .14, -3]);
  for (let i = -3; i <= 3; i++) part(root, [.36, .21, 1], i % 2 ? oak : honey, [.38 * i, .09, 4.16]);
  part(root, [.23, .57, .23], oak, [.81, .37, 3.83]);
  part(root, [.46, .16, .26], cream, [.81, .68, 3.83]);
  const rope = joint(root, .42, .53, 3.58);
  part(rope, [.065, .065, 1], cream, [0, 0, 0]).rotation.y = .99;
  const boat = joint(root, 0, .23, -3);
  part(boat, [.76, .26, 1.34], '#e2424c', [0, .09, 0]);
  part(boat, [.86, .13, 1.44], cream, [0, .25, 0]);
  part(boat, [.1, 1.14, .1], oak, [0, .86, 0]);
  const sail = joint(boat, 0, 0, 0);
  sail.rotation.y = -.48;
  for (let i = 0; i < 5; i++) {
    const w = .18 * (5 - i);
    block(sail, [w, .16, .12], i === 1 ? '#ffae48' : cream, [w * .5 - .05, .46 + i * .15, .06 * Math.sin(i)]);
  }
  block(sail, [.5, .22, .11], '#ff4c47', [-.18, 1.35, 0]);
  return { boat, gates, rope };
}

export function cabbagePatch(root) {
  for (const x of [-3.9, -1.3, 1.3, 3.9]) {
    part(root, [.3, 1.5, .32], oak, [x, .72, 0]);
    part(root, [.39, .18, .38], honey, [x, 1.45, 0]);
    part(root, [.32, .25, .34], cream, [x, 1.18, 0]);
    for (let n = 0; n < 3; n++) {
      const z = 1.02 + n * .79;
      part(root, [.9, .12, .8], '#a3623f', [x, .035, z]);
      part(root, [.57, .52, .52], '#b5df56', [x, .39, z]);
      for (const side of [-1, 1]) {
        part(root, [.25, .44, .57], '#55ac55', [x + side * .24, .25, z]).rotation.z = -.55 * side;
      }
    }
  }
  const boards = [-2.6, 0, 2.6].map(x => {
    const pivot = joint(root, x, .13, 0);
    pivot.rotation.x = -Math.PI / 2;
    for (const h of [.2, .7]) {
      part(pivot, [2.4, .38, .18], '#d94838', [0, h, 0]);
      part(pivot, [2.4, .06, .19], '#ff9654', [0, h + .18, 0]);
      for (const side of [-1, 1]) part(pivot, [.12, .12, .22], cream, [side, h, 0]);
    }
    return pivot;
  });
  const slime = joint(root, 0, 0, -3.5);
  part(slime, [1.22, .52, 1.03], '#3157b4', [0, .3, 0]);
  part(slime, [1.07, .7, .93], '#329fed', [0, .57, 0]);
  part(slime, [.72, .23, .69], '#46d9fb', [0, .93, 0]);
  for (const side of [-1, 1]) {
    part(slime, [.2, .25, .1], '#1f234b', [.23 * side, .6, .49]);
    part(slime, [.08, .09, .1], '#ffffff', [.23 * side, .65, .52]);
    part(slime, [.18, .08, .09], '#ff91a9', [.37 * side, .4, .51]);
  }
  return { slime, boards };
}

export function spring(root) {
  // West to south, north to east, west to north. Rotate the whole elbow
  // about its hub, with a dry channel cut between two pale stone lips.
  const bends = [[-1, -1.2, -1, 1], [-1, 1.2, 1, -1], [1.4, 1.2, -1, -1]].map(([x, z, sx, sz]) => {
    const channel = joint(root, x, 0, z);
    part(root, [2.28, .18, 2.28], '#52719d', [x, .07, z]);
    part(channel, [1.94, .075, 1.94], '#91b9da', [0, .17, 0]);
    const water = joint(channel, 0, .3, 0);
    for (const axis of ['x', 'z']) {
      const run = axis === 'x';
      const size = run ? [1.4, .065, .45] : [.45, .065, 1.4];
      const u = run ? sx * .5 : 0, v = run ? 0 : sz * .5;
      block(channel, size, slate, [u, .24, v]);
      block(water, size, pool, [u, run ? 0 : .01, v]);
      for (const side of [-1, 1]) {
        part(channel, run ? [.95, .18, .12] : [.12, .18, .95], cream,
          [run ? sx * .72 : side * .29, .29, run ? side * .29 : sz * .72]);
      }
    }
    return { channel, water };
  });
  // The spring and its receiving pool.
  for (let i = 0; i < 3; i++) {
    const h = i === 1 ? 1.39 : .91;
    part(root, [.85, h, .57], i === 1 ? slate : stone, [-3.05, h / 2, -1.2 + (i - 1) * .57]);
  }
  part(root, [.7, .2, .51], stone, [-2.59, 1.1, -1.2]);
  light(root, [.43, .97, .42], pool, [-2.38, .67, -1.2]);
  part(root, [2.28, .18, 2.28], slate, [1.4, .065, -1.2]);
  const stream = joint(root, 1.4, .21, -1.2);
  part(stream, [2, .2, 2.25], pool, [0, 0, .05]);
  for (const s of [-1, 1]) {
    part(root, [.28, 1.18, .32], oak, [1.4, .59, -1.2 + s * .45]);
    part(root, [.53, .28, .48], honey, [1.4, 1.1, -1.2 + s * .45]);
    part(stream, [.36, .13, .16], foam, [s * .73, .1, .35]);
  }
  const wheel = joint(root, 1.4, 1.1, -1.2);
  part(wheel, [.34, .34, 1.44], gold, [0, 0, 0]);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4;
    const x = Math.cos(a), y = Math.sin(a);
    part(wheel, [.89, .11, .16], oak, [x * .44, y * .44, 0]).rotation.z = a;
    part(wheel, [.28, .19, .65], i % 2 ? honey : '#cc6834', [x * .82, y * .82, 0]).rotation.z = a;
    part(wheel, [.14, .57, .15], oak, [x * .65, y * .65, .17]).rotation.z = a;
  }
  const drops = Array.from({ length: 5 }, () => light(stream, [.09, .09, .09], foam, [0, 0, 0]));
  return { bends, wheel, stream, drops };
}
