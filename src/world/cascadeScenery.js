import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createRng } from '../utils/random.js';

const turn = Math.PI / 2;
const twist = (x, y, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ'));
const pool = '#19cce6', foam = '#baffff', gold = '#ffcb46', lip = '#fff0bc';
const light = new THREE.MeshBasicMaterial();
const lit = { material: light, castShadow: false, receiveShadow: false };

// Each moving disc is a separate batch, with its water riding in the channel.
function carving(root, base, stone, step, fork) {
  const { x, y, z } = stone.questPosition.clone().sub(root.position);
  const disc = new VoxelBuilder(), stream = new VoxelBuilder();
  const r = step / 2;
  base.box(x, y + .045, z, step - .065, .19, step - .065, '#395578');
  for (let i = 0; i < 4; i++) {
    const q = twist(0, i * turn / 2);
    disc.box(0, .16, 0, r * 1.85, .12, .84, fork ? '#ef9b3a' : '#689cc4', q);
    disc.box(0, .23, 0, r * 1.63, .06, .74, fork ? '#ffe193' : '#9cc7da', q);
  }
  for (const dir of stone.ports) {
    const u = Math.sin(dir * turn), v = -Math.cos(dir * turn);
    const q = twist(0, -dir * turn);
    const len = r - .29, mid = (r + .29) / 2;
    disc.box(u * mid, .272, v * mid, .58, .04, len, '#233959', q);
    stream.box(u * mid, .31, v * mid, .58, .065, len, pool, q);
    stream.box(u * .62 + v * .18, .35, v * .62 - u * .18, .06, .03, .36, foam, q);
    for (const s of [-1, 1]) {
      disc.box(u * mid + s * v * .35, .31, v * mid - s * u * .35, .12, .14, len, lip, q);
    }
  }
  disc.box(0, .272, 0, .58, .04, .58, '#233959');
  stream.box(0, .31, 0, .58, .065, .58, pool);
  const channel = disc.build({ castShadow: false });
  channel.position.set(x, y, z);
  const water = stream.build(lit);
  channel.add(water);
  const drop = new THREE.Mesh(new THREE.OctahedronGeometry(.22), new THREE.MeshBasicMaterial({ color: gold }));
  drop.scale.y = 1.5;
  drop.position.set(x, y + 1, z);
  root.add(channel, drop);
  return { channel, water, drop };
}

// Folded, two-tone petals and a ring of pollen. The stem rises as the flower
// drinks, then the blossom opens towards the player.
function lily(root, bed, x, y, z, colors) {
  const head = new VoxelBuilder(), stalk = new VoxelBuilder();
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI / 5, u = Math.sin(a), v = Math.cos(a);
    bed.box(x + u * .87, y + .1, z + v * .87, .6, .34, .24, '#577087', twist(0, a));
    bed.box(x + u * .87, y + .31, z + v * .87, .55, .1, .24, '#b2dbca', twist(0, a));
    head.box(.72 * u, .2, .72 * v, .51, .23, 1.14, colors[i % 2], twist(-.27, a));
    head.box(1.18 * u, .39, 1.18 * v, .33, .18, .58, colors[1], twist(-.52, a));
    head.box(.59 * u, .38, .59 * v, .3, .14, .65, colors[2], twist(-.45, a));
    head.box(.31 * u, .54, .31 * v, .12, .23, .12, '#ffe880');
    if (i % 2) stalk.box(u * .56, .74, v * .56, .46, .22, 1.24, '#55bb52', twist(-.47, a));
  }
  stalk.box(0, 1, 0, .29, 2, .29, '#1b9566');
  head.box(0, .39, 0, .6, .36, .6, '#ef8d24');
  head.box(0, .64, 0, .39, .16, .39, '#fff795');
  const flower = head.build(), stem = stalk.build(), pond = new VoxelBuilder();
  pond.box(0, .24, 0, 1.58, .13, 1.58, pool);
  const water = pond.build(lit);
  for (const mesh of [flower, stem, water]) mesh.position.set(x, y, z);
  root.add(flower, stem, water);
  return { flower, stem, water, y };
}

// Two shelves of basalt, tiny hanging gardens and a lip of spray at each fall.
function grotto(root, bed, height) {
  const rng = createRng(816), falls = new VoxelBuilder(), garden = new VoxelBuilder();
  const blossoms = ['#ee5780', '#fbb746', '#ff9ebc', '#fff39b', '#bd89ff'];
  for (let i = -7; i <= 7; i++) {
    const x = i * .62, z = -7.65 + .32 * Math.abs(i) + rng.range(-.12, .12);
    const h = 4.1 - .38 * Math.abs(i) + rng.range(-.15, .65);
    const floor = height(x, z);
    bed.box(x, (h + floor) / 2 - .3, z, .65, h - floor + .6, 1.56, rng.pick(['#435075', '#536789', '#50607c']));
    bed.box(x, h, z, .7, .25, 1.65, '#307858');
    bed.box(x, h + .14, z, .73, .15, 1.69, '#86bb41');
    const vine = rng.int(2, 7);
    for (let j = 0; j < vine; j++) {
      const vx = x + .09 * Math.cos(j * 2), vy = h - j * .2;
      garden.box(vx, vy, z + .88, .22, .29, .16, j % 2 ? '#48ae60' : '#90d748');
      if (j === vine - 1) garden.box(vx, vy, z + .97, .18, .21, .16, rng.pick(blossoms));
    }
    for (let k = 0; k < 3; k++) {
      const px = x + rng.range(-.32, .32), pz = z + rng.range(-.3, .56), s = rng.range(.2, .55);
      garden.box(px, h + s / 2 + .18, pz, .08, s, .08, '#5dac33');
      garden.box(px, h + s + .17, pz, .28, .19, .27, rng.pick(blossoms), twist(0, k));
    }
  }
  // Beds of broad leaves and wildflowers spill down both sides of the
  // puzzle, stopping short of the channels so their openings stay legible.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 26; i++) {
      const x = side * rng.range(3.65, 5.55), z = rng.range(-3.54, .75);
      const y = height(x, z), h = rng.range(.26, .8);
      for (const sign of [-1, 1]) {
        garden.box(x + sign * .17, y + h * .35, z, .22, h, .3,
          rng.pick(['#58b949', '#7ac746', '#0f9072']), twist(0, rng.next(), -sign * .73));
      }
      garden.box(x, y + h / 2, z, .08, h, .08, '#3ba450');
      garden.box(x, y + h, z, .28, .21, .29, rng.pick(blossoms), twist(0, i));
      garden.box(x, y + h + .12, z, .15, .08, .15, '#fff1aa');
    }
  }
  for (let i = -6; i <= 6; i++) {
    const x = i * .28, h = 4 - Math.abs(i) * .28;
    const color = ['#3296ee', '#44d5fb', '#23bce5', '#64f3f4'][Math.abs(i) % 4];
    bed.box(x, 1.01, -6.36, .28, 2.2, 1.4, '#526580');
    falls.box(x, (h + 2.1) / 2, -6.57, .282, h - 2.1, .79, color);
    falls.box(x, 2.13, -5.98, .282, .23, .99, '#6ae9ff');
    falls.box(x, 1.17, -5.46, .282, 1.92, .43, color);
    falls.box(x, .22, -5.14, .29, .25, .97, '#50ebf5');
    for (const [y, z] of [[2.25, -6.17], [.35, -5.2]]) {
      falls.box(x, y, z, .31, rng.range(.12, .39), .38, foam);
    }
  }
  // A band of rainbow mist hanging between the two blooms.
  const rainbow = new VoxelBuilder();
  for (const [j, color] of ['#ff6782', '#ffa941', '#ffea79', '#8be98f', '#55e7ff', '#b995ff'].entries()) {
    const r = 4.4 - j * .13;
    for (let i = -18; i <= 18; i++) {
      const a = i * .073;
      rainbow.box(r * Math.sin(a), r * Math.cos(a), 0, .34, .133, .12, color, twist(0, 0, -a));
    }
  }
  const arch = rainbow.build({ ...lit, material: new THREE.MeshBasicMaterial({ transparent: true, opacity: .67, depthWrite: false }) });
  arch.position.set(0, 1.45, -5.96);
  const cascade = falls.build(lit), vines = garden.build({ castShadow: false });
  root.add(arch, cascade, vines);
  return { arch, cascade, vines };
}

// A shallow runnel winds from the actual wheel to the gold fork.
function feeder(root, bed, source, step) {
  const { x, z } = source.sub(root.position);
  const water = new VoxelBuilder();
  const corner = z - step;
  for (const [u, v, w, d] of [[x, (z + corner) / 2, .6, z - corner], [x / 2, corner, x + .6, .6],
    [0, (corner + step / 2) / 2, .6, corner - step / 2]]) {
    bed.box(u, .1, v, w + .29, .22, d + .24, '#658da6');
    water.box(u, .24, v, w, .12, d, pool);
  }
  for (let i = 1; i < x; i += .9) {
    for (const s of [-1, 1]) {
      water.box(i, .32, corner + s * .08, .28, .035, .065, foam, twist(0, -s * .61));
    }
  }
  // Little rushes, buttercups and stepping stones lead away from the wheel.
  const rng = createRng(321);
  for (let i = 1.7; i < corner; i += .85) {
    const side = rng.pick([-1, 1]);
    for (const s of [-1, 1]) {
      water.box(s * .08, .32, i, .065, .035, .28, foam, twist(0, s * .61));
      bed.box(s * .52, .12, i, .26, .28, .82, rng.pick(['#71959f', '#97b6af', '#588c88']));
      if (side !== s) continue;
      const h = rng.range(.33, .7);
      bed.box(s * .75, h / 2, i, .08, h, .08, '#82c753');
      bed.box(s * .75, h, i, .19, .18, .22, rng.pick(['#ffc12c', '#ff9da3', '#fff2ca']));
      for (const d of [-1, 1]) bed.box(s * .87, .16, i + d * .16, .14, .53, .16, '#419333', twist(d * .51, 0));
    }
  }
  root.add(water.build(lit));
}

// Foam streaks, airborne splashes and fountain jets share one animated batch.
function spray(root) {
  const drops = new THREE.InstancedMesh(new THREE.BoxGeometry(), light, 96);
  drops.frustumCulled = false;
  root.add(drops);
  const stamp = new THREE.Object3D(), tint = new THREE.Color();
  for (let i = 0; i < drops.count; i++) drops.setColorAt(i, tint.set(i % 3 ? foam : '#65deff'));
  function drop(x, y, z, width, h) {
    stamp.position.set(x, y, z);
    stamp.scale.set(width, h, width);
    stamp.updateMatrix();
    drops.setMatrixAt(drops.count++, stamp.matrix);
  }
  return (t, bloom, jet) => {
    drops.visible = !!t && bloom > .6;
    if (!drops.visible) return;
    drops.count = 0;
    for (let i = 0; i < 42; i++) {
      const u = (t * 1.3 + i * .61) % 1;
      const x = (i % 13 - 6) * .28;
      if (i < 13) drop(x, 2.1 + u * (1.8 - Math.abs(x)), -6.15, .072, .35 * u);
      else if (i < 26) drop(x, .35 + u * 1.68, -5.23, .085, .38 * u);
      else drop(x + .18 * Math.sin(i), .27 + .57 * Math.sin(Math.PI * u), -5 + u * .84, .13, .14);
    }
    for (let i = 0; i < 54; i++) {
      const u = (t + i * .159) % 1, a = i * 2.4;
      const r = (.44 + jet * .85) * u;
      drop(r * Math.sin(a), .38 + (.8 + jet * 6) * 4 * u * (1 - u), r * Math.cos(a), .09, .13);
    }
    drops.instanceMatrix.needsUpdate = true;
  };
}

export function buildGarden(root, game, controls, source, step) {
  const { x, y, z } = root.position;
  const height = (u, v) => game.heightAt(x + u, z + v) - y;
  const bed = new VoxelBuilder();
  const stones = controls.map((c, i) => carving(root, bed, c, step, !i));
  feeder(root, bed, source, step);
  const flowers = [-1, 1].map(s => {
    const u = s * (step * 1.5 + .86), v = -step * 2;
    return lily(root, bed, u, height(u, v), v, s < 0 ?
      ['#f03d71', '#ff819e', '#ffcbab'] : ['#8c4bd8', '#cc93ff', '#ffd4eb']);
  });
  const cliff = new VoxelBuilder();
  const { arch, cascade, vines } = grotto(root, cliff, height);
  const rocks = cliff.build({ castShadow: false });
  root.add(rocks);
  game.cameraBlockers.push(rocks, cascade, vines);
  const splash = spray(root);
  root.add(bed.build({ castShadow: false }));
  game.colliders.push({ x, z: z - 6.8, halfX: 4.5, halfZ: 1.28, sound: 'stone' });

  let bloom;
  function animate(dt, t, state, flow, jet) {
    const snap = bloom === undefined || !t;
    for (const [i, { channel, water, drop }] of stones.entries()) {
      const diff = state.turns[i] * -turn - channel.rotation.y;
      channel.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (snap ? 1 : 1 - Math.exp(-16 * dt));
      water.visible = controls[i].wet;
      drop.visible = controls[i].hint;
      drop.position.y = channel.position.y + 2.5 + Math.sin(t * 3) * .12;
      drop.rotation.y = t * 2;
    }
    flowers.forEach((f, i) => {
      const target = flow[i] ? 1 : 0;
      f.water.visible = !!target;
      f.open = snap ? target : THREE.MathUtils.damp(f.open, target, 4, dt);
      f.stem.scale.y = .4 + .6 * f.open;
      f.flower.position.y = f.y + 2 * f.stem.scale.y;
      f.flower.scale.set(.32 + f.open * .68, 1, .32 + f.open * .68);
      f.flower.rotation.set(f.open * .78, .14 - i * .28, Math.sin(t * 2 + i) * .08, 'YXZ');
    });
    bloom = !state.bloomed ? 0 : snap ? 1 : Math.min(1, bloom + dt * .58);
    cascade.visible = vines.visible = arch.visible = bloom > 0;
    cascade.scale.y = THREE.MathUtils.smoothstep(bloom, 0, .63);
    vines.scale.y = THREE.MathUtils.smoothstep(bloom, .22, .82);
    arch.scale.y = THREE.MathUtils.smoothstep(bloom, .52, 1);
    splash(t, bloom, jet);
  }
  return { animate, flowers, cascade, arch };
}
