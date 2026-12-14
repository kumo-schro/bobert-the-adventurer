import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';

const PAINT = new THREE.MeshLambertMaterial();
const LIGHT = new THREE.MeshBasicMaterial();
const GOLD = '#ffc756', BONE = '#fff1ba', BARK = '#724238';
const axis = new THREE.Vector3(0, 0, 1);
const tilt = a => new THREE.Quaternion().setFromAxisAngle(axis, a);
const batch = (b, material = PAINT) => b.build({ merge: true, material, register: false, castShadow: false, receiveShadow: false });

// A cut trunk, a pair of lateen sails, a climbing garden and the ribs of a
// ship. Leave the middle clear for landing, dashing and growing the flower.
function pillars(b, id, color) {
  for (const side of [-1, 1]) {
    const x = 2.18 * side;
    if (id === 'wood') {
      for (let i = 0; i < 5; i++) {
        const h = 1.6 + i * .49;
        b.box(x + side * (i - 2) * .27, h * .5 - .18, 0, .32, h + .36, .66, i % 2 ? '#9c5231' : '#bb7240');
        b.box(x + side * (i - 2) * .27, h, 0, .34, .14, .69, '#ffc36c');
      }
      for (const sign of [-1, 1]) {
        b.box(x, .3, sign * .62, .75, .7, 1, BARK);
        b.box(x, .72, sign * .61, .8, .19, 1, '#8cac54');
      }
      for (let i = 0; i < 3; i++) {
        b.box(x + side * (.65 + i * .3), 2.1 + i * .42, 0, .42, 1.3, .38, BARK, tilt(-side * .7));
        b.box(x + side * (1 + i * .44), 2.65 + i * .42, .1, 1.18, .72, 1.05, [color, '#e75336', '#ffe573'][i]);
      }
    } else if (id === 'tide') {
      b.box(x, 2.15, 0, .21, 5.1, .2, BARK, tilt(side * .1));
      for (let i = 0; i < 11; i++) {
        const w = (11 - i) * .19;
        b.box(x + side * (w * .5 + .3 - .04 * i), .9 + i * .32, -.2 * Math.sin(i * .31), w, .33, .12,
          i === 3 || i === 7 ? color : i === 4 ? GOLD : BONE);
      }
      b.box(x - side * .23, 4.62, 0, .38, .38, .38, GOLD, tilt(.78));
      b.box(x, .05, 0, .86, .85, .92, '#384562');
    } else if (id === 'vine') {
      for (let i = 0; i < 10; i++) {
        const dx = side * Math.sin(i * .8) * .29;
        b.box(x + dx, i * .46, 0, .51, .55, .62, i % 2 ? '#257360' : '#2f886a');
        b.box(x + dx + side * .53, .15 + i * .46, .17, 1.02, .29, .48, i % 3 ? color : '#82d74b', tilt(side * .48));
        b.add(x + dx, i * .46, -.33, GOLD, .19);
      }
      for (let i = 0; i < 6; i++) {
        const a = i * Math.PI / 3;
        b.box(x + .53 * Math.cos(a), 4.32 + .53 * Math.sin(a), -.32, .88, .42, .37, i % 2 ? '#f43678' : '#ff8d83', tilt(a));
      }
      b.add(x, 4.32, -.54, GOLD, .58);
    } else {
      for (let i = 0; i < 4; i++) {
        const h = 1.3 + i * .84;
        b.box(side * (2.06 + i * .33), h / 2 - .25, .05 * i, .28, h + .5, .32, '#493753', tilt(-side * .12));
        b.box(side * (2.14 + i * .38), h, .05 * i, .39, .75, .4, i % 2 ? BONE : color, tilt(-side * .12));
      }
      b.box(x, 1, 0, 1.7, .22, .13, GOLD, tilt(side * .45));
      for (let i = 0; i < 4; i++) b.box(x + i * side * .36, .45, -.38, .18, 1.2, .22, '#fe8d8e', tilt((i - 1.5) * .45));
    }
  }
}

export function verseArt(game, site) {
  const group = new THREE.Group();
  const { id, pos, color } = site;
  group.position.copy(pos);
  const b = new VoxelBuilder();
  pillars(b, id, color);
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    const x = Math.sin(a) * 1.85, z = Math.cos(a) * 1.85;
    const h = game.heightAt(pos.x + x, pos.z + z) - pos.y;
    b.box(x, h + .03, z, .27, .095, .27, i % 4 ? color : GOLD);
  }
  group.add(batch(b));

  const star = new VoxelBuilder();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    star.box(.21 * Math.cos(a), .21 * Math.sin(a), 0, .39, .125, .13, BONE, tilt(a));
  }
  star.box(0, 0, 0, .4, .4, .2, GOLD, tilt(.785));
  const light = batch(star, LIGHT);
  const notes = Array.from({ length: 4 }, (_, i) => {
    const n = light.clone();
    n.position.set((i - 1.5) * 1.02, 0, 0);
    group.add(n);
    return n;
  });
  const bloom = new VoxelBuilder();
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6;
    bloom.box(.68 * Math.cos(a), .09, .68 * Math.sin(a), .62, .17, .62, i % 2 ? color : BONE);
  }
  bloom.box(0, .095, 0, 1.05, .21, 1.05, GOLD);
  const flower = batch(bloom);
  group.add(flower);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(1.25, .075, 5, 32), new THREE.MeshBasicMaterial({ color }));
  group.add(halo);
  return { group, notes, halo, flower };
}

export function playVerseArt(game, site, awake, solved, playing, ready) {
  const { notes, halo, flower } = site.art;
  const t = game.effects.reduced ? 0 : game.elapsed;
  const blooming = site.id === 'vine' && game.quests.thornhart.stage === 'complete';
  flower.visible = blooming || awake;
  flower.rotation.y = t * .31;
  halo.visible = !awake || ready;
  halo.position.y = blooming && !awake ? 3.5 : 1.55;
  halo.scale.setScalar(ready ? 1.36 : .96 + Math.sin(t * 3) * .05);
  const view = game.camera.position;
  halo.rotation.y = Math.atan2(view.x - site.pos.x, view.z - site.pos.z);
  for (let i = 0; i < 4; i++) {
    const active = !solved && (i === 3 ? ready : i === playing);
    const n = notes[i];
    n.position.y = 3.12 + i * .35 + Math.sin(t * 2 + i) * .11 + (active ? .27 : 0);
    n.rotation.y = halo.rotation.y;
    n.rotation.z = .14 * Math.sin(t + i);
    n.scale.setScalar(active ? 1.34 : solved ? .88 : i === 3 ? .21 : .57);
  }
}
