import * as THREE from 'three';
import { part, mergeParts } from './character.js';

// A clinker-built skiff. Each band of the sail bows out a little farther at
// the belly. The offset mast keeps the helmsman visible from behind.
export function sailboat() {
  const hull = new THREE.Group();
  const blue = '#124767', oak = '#9d4926', brass = '#ffb333', cream = '#fff1cc';
  const box = (w, h, d, color, x, y, z) => part(hull, [w, h, d], color, [x, y, z]);
  box(2, .54, 4.2, oak, 0, 0, 0);
  for (let i = -2; i <= 2; i++) box(.38, .06, 4.12, i % 2 ? '#c67b4b' : '#d68a4c', i * .4, .26, 0);
  for (const s of [-1, 1]) {
    box(.22, .64, 4.2, blue, s, .36, 0);
    box(.24, .12, 4.2, '#1bb7b0', s, .32, 0);
    box(.26, .1, 4.25, brass, s, .65, 0);
    box(.28, .1, 4.3, cream, s, .74, 0);
    for (const z of [-1.91, -.45, 1.88]) box(.32, .52, .18, oak, s, .56, z);
    box(.24, .24, .24, brass, s, .93, -1.91);
    box(.21, .38, .21, '#ffe99a', s, 1.22, -1.91).material.emissive.set('#ffa12d');
    box(.3, .09, .3, blue, s, 1.45, -1.91);
  }
  box(2.15, .6, .2, blue, 0, .37, -2.08);
  box(2.15, .1, .24, brass, 0, .68, -2.08);
  box(1.85, .14, .53, oak, 0, .49, -.4);
  box(.4, .4, .08, brass, 0, .42, -2.2).rotation.z = Math.PI / 4;
  box(.22, .22, .09, '#2dede3', 0, .42, -2.21).rotation.z = Math.PI / 4;
  for (let i = 0; i < 3; i++) {
    const z = 2.2 + i * .29;
    box(1.72 - i * .64, .85, .3, blue, 0, .32 + i * .1, z);
    box(1.76 - i * .64, .12, .33, brass, 0, .8 + i * .1, z);
  }
  box(.15, 4.25, .15, oak, .68, 2.4, 1.18);
  for (const y of [.92, 1.78, 4.1, 4.51]) box(.2, .1, .2, brass, .68, y, 1.18);
  const sail = new THREE.Group();
  hull.add(sail);
  sail.position.set(.68, 1.84, 1.18);
  part(sail, [2.72, .09, .11], oak, [.65, -.08, 0]);
  for (let row = 0; row < 11; row++) {
    const width = 2.5 - row * .17;
    const z = .29 * Math.sin(Math.PI * (row + .5) / 11);
    const color = row === 0 || row === 10 ? '#19a899' : row === 1 ? '#075482' : cream;
    part(sail, [width, .208, .102], color, [width / 2 - .54, row * .205 + .1, z]);
    // A four-pointed sun woven into the canvas, visible on both sides.
    if (row >= 3 && row <= 7) {
      const star = [.11, .32, .88, .32, .11][row - 3];
      part(sail, [star, .21, .128], '#f68127', [.53, row * .205 + .1, z]);
    }
  }
  part(sail, [1, .26, .06], '#da3343', [-.56, 2.45, 0]);
  part(sail, [.4, .15, .06], '#ff702f', [-1.22, 2.5, 0]);
  mergeParts(hull);
  return { hull, sail };
}
