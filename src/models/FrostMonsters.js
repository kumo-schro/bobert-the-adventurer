import { Group } from 'three';
import { mergeParts } from './character.js';
import { part } from '../entities/creaturePart.js';

const snow = '#f3ffff';
const blue = '#91d4fa';
const ink = '#17204c';
const gold = '#ffbd36';
const mint = '#57ffd4';
const pink = '#ff719e';

function pivot(parent, x, y, z) {
  const group = new Group();
  group.position.set(x, y, z);
  parent.add(group);
  return group;
}

export function rimehare(root) {
  part(root, [0.72, 0.75, 0.74], blue, [0, 0.77, -0.08]);
  part(root, [0.54, 0.57, 0.2], snow, [0, 0.75, 0.25]);
  part(root, [0.38, 0.38, 0.4], snow, [0, 0.83, -0.52]); // pompom
  part(root, [0.84, 0.19, 0.85], '#cd2356', [0, 1.06, -0.02]); // scarf
  part(root, [0.22, 0.18, 0.64], pink, [-0.26, 1.13, -0.64]).rotation.x = 0.23;
  part(root, [0.9, 0.68, 0.72], snow, [0, 1.46, 0.09]);
  part(root, [0.4, 0.18, 0.16], blue, [0, 1.27, 0.48]);
  part(root, [0.15, 0.12, 0.1], '#e84e81', [0, 1.35, 0.55]);
  const ears = pivot(root, 0, 1.71, 0.04);
  const skates = [-1, 1].map((s) => {
    part(root, [0.14, 0.21, 0.06], ink, [s * 0.25, 1.5, 0.47]);
    part(root, [0.06, 0.07, 0.03], snow, [s * 0.25 - 0.02, 1.55, 0.51]);
    part(root, [0.15, 0.08, 0.05], pink, [s * 0.33, 1.33, 0.47]);
    part(root, [0.2, 0.42, 0.25], snow, [s * 0.41, 0.79, 0.27]).rotation.x = -0.68;
    part(ears, [0.25, 0.86, 0.2], snow, [s * 0.22, 0.39, 0]).rotation.z = -s * 0.18;
    part(ears, [0.12, 0.62, 0.05], pink, [s * 0.23, 0.4, 0.1]).rotation.z = -s * 0.18;
    // Tiny forked antlers made of blue ice.
    part(root, [0.16, 0.53, 0.17], '#398fda', [s * 0.49, 1.89, 0.14]).rotation.z = -s * 0.4;
    part(root, [0.33, 0.13, 0.16], blue, [s * 0.64, 1.91, 0.14]);
    part(root, [0.13, 0.22, 0.15], mint, [s * 0.76, 2.01, 0.14]);
    const foot = pivot(root, s * 0.26, 0, 0);
    part(foot, [0.35, 0.25, 0.6], ink, [0, 0.27, 0.03]);
    part(foot, [0.36, 0.12, 0.61], '#428cdf', [0, 0.37, 0.03]);
    part(foot, [0.08, 0.15, 0.85], '#78ebff', [0, 0.075, 0.04]);
    part(foot, [0.08, 0.13, 0.18], snow, [0, 0.14, 0.46]).rotation.x = -0.62;
    return { foot, s };
  });
  mergeParts(root, { flashable: true });
  return { root, ears, skates };
}

export function frostkite(root) {
  const plum = '#632679';
  part(root, [0.8, 0.65, 1], plum, [0, 0.55, 0]);
  part(root, [0.7, 0.53, 0.7], '#ff6e58', [0, 0.48, 0.23]);
  part(root, [0.75, 0.58, 0.69], '#d63165', [0, 0.97, 0.34]);
  part(root, [0.23, 0.44, 0.26], pink, [0, 1.35, 0.22]).rotation.x = -0.63;
  part(root, [0.76, 0.31, 0.1], ink, [0, 1, 0.66]);
  part(root, [0.25, 0.19, 0.36], gold, [0, 0.88, 0.81]);
  part(root, [0.45, 0.12, 0.92], '#cb3680', [0, 0.75, -0.81]).rotation.x = 0.24;
  const tail = pivot(root, 0, 0.85, -1.2);
  // Two long, forked streamers tipped with ice.
  for (const s of [-1, 1]) {
    part(tail, [.22, .13, .95], pink, [s * .2, 0, -.39]).rotation.y = -s * .35;
    part(tail, [.26, .15, .51], mint, [s * .41, -.01, -.91]).rotation.y = -s * .35;
    part(tail, [.15, .09, .35], snow, [s * .52, .01, -1.18]).rotation.y = -s * .35;
  }
  const wings = [-1, 1].map((s) => {
    part(root, [0.18, 0.21, 0.08], snow, [s * 0.22, 1.02, 0.74]);
    part(root, [0.09, 0.14, 0.05], ink, [s * 0.19, 1, 0.8]);
    part(root, [0.19, 0.13, 0.34], gold, [s * 0.18, 0.18, 0.16]);
    const wing = pivot(root, s * 0.35, 0.67, 0.09);
    part(wing, [0.67, 0.21, 0.68], plum, [s * 0.31, 0, 0]);
    for (let i = 0; i < 4; i++) {
      const length = 1.06 - 0.16 * i;
      part(wing, [length, 0.13, 0.18], [pink, '#ff7b55', gold, snow][i], [s * (0.46 + length / 2), 0, 0.21 - 0.18 * i]);
    }
    return { wing, s };
  });
  mergeParts(root, { flashable: true });
  return { root, tail, wings };
}

export function hush(root) {
  const dusk = '#413d87';
  const aurora = [mint, '#39caf7', '#9271ff', '#ee7cfa', '#ffafde'];
  part(root, [2.4, 2.8, 1.9], ink, [0, 1.87, -0.05]);
  part(root, [1.93, 2.16, 0.5], blue, [0, 1.69, 0.88]);
  part(root, [1.52, 1.95, 0.4], snow, [0, 1.76, 1.01]);
  // The last shard of sky, cupped in the feathers under her beak.
  const chest = pivot(root, 0, 1.95, 1.31);
  for (let i = 0; i < 3; i++) {
    part(chest, [.18, 1.33, .16], dusk, [0, 0, 0]).rotation.z = i * Math.PI / 3;
    part(chest, [.09, 1.2, .08], mint, [0, 0, .1]).rotation.z = i * Math.PI / 3;
  }
  part(chest, [.56, .56, .16], '#497fff', [0, 0, .15]).rotation.z = Math.PI / 4;
  part(chest, [.38, .38, .17], snow, [0, 0, .2]).rotation.z = Math.PI / 4;
  const head = pivot(root, 0, 2.76, 0.06);
  part(head, [3.2, 1.78, 2.23], dusk, [0, 0.92, 0]);
  part(head, [2.63, 0.28, 1.9], ink, [0, 1.84, -0.09]);
  part(head, [0.43, 0.49, 0.52], gold, [0, 0.52, 1.52]).rotation.x = -0.47;
  const antlers = pivot(head, 0, 1.56, -0.1);
  const wings = [-1, 1].map((s) => {
    part(root, [0.83, 0.43, 1.1], gold, [s * 0.69, 0.25, 0.4]);
    for (let i = -1; i <= 1; i++) part(root, [0.2, 0.19, 0.46], ink, [s * 0.69 + 0.27 * i, 0.12, 0.97]);
    for (let i = 0; i < 3; i++) part(root, [0.33, 0.27, 0.1], dusk, [s * (0.66 - i * 0.21), 1.48 - i * 0.23, 1.19]);
    // Stepped facial discs around two big lantern eyes.
    for (const [w, h] of [[1.58, 0.96], [1.16, 1.43]]) part(head, [w, h, 0.4], snow, [s * 0.74, 0.81, 1.08]);
    part(head, [0.95, 1, 0.18], ink, [s * 0.72, 0.83, 1.32]);
    part(head, [0.71, 0.72, 0.12], gold, [s * 0.72, 0.83, 1.45]);
    part(head, [0.39, 0.56, 0.13], ink, [s * 0.68, 0.82, 1.53]);
    part(head, [0.21, 0.21, 0.1], snow, [s * 0.68 - 0.09, 0.97, 1.62]);
    part(head, [1.69, 0.23, 0.45], mint, [s * 0.87, 1.51, 1.25]).rotation.z = s * 0.24;
    part(head, [0.45, 0.87, 0.61], ink, [s * 1.37, 1.69, 0.32]).rotation.z = -s * 0.52;
    part(antlers, [0.33, 1.09, 0.32], blue, [s * 1.23, 0.55, 0]).rotation.z = -s * 0.49;
    part(antlers, [1.59, 0.31, 0.32], mint, [s * 1.98, 1.05, 0]);
    for (let i = 0; i < 3; i++) {
      const h = [0.79, 1.16, 0.58][i];
      part(antlers, [0.24, h, 0.24], aurora[i], [s * (1.44 + 0.59 * i), 1.07 + h / 2, 0]);
      part(antlers, [0.26, 0.26, 0.26], snow, [s * (1.44 + 0.59 * i), 1.13 + h, 0]).rotation.z = Math.PI / 4;
    }
    const wing = pivot(root, s * 1.14, 2.72, 0);
    part(wing, [1.31, 0.65, 1.83], dusk, [s * 0.59, 0, -0.08]);
    for (let i = 0; i < aurora.length; i++) {
      const x = 0.75 + 0.48 * i;
      part(wing, [0.53, 0.42, 2.08 - i * 0.23], ink, [s * x, 0, -0.14 + i * 0.08]);
      part(wing, [0.49, 0.47, 0.54], aurora[i], [s * x, 0, 0.68 - i * 0.04]);
      part(wing, [0.48, 0.45, 0.26], aurora[i], [s * x, 0, -1.13 + i * 0.19]);
    }
    return { wing, s };
  });
  mergeParts(root, { flashable: true });
  return { root, head, wings, chest, antlers };
}
