import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';

// The same paper goes into the folds of the pinwheel and the school it releases.
const PAPER = {
  home:   ['#ff5145', '#0ecac0', '#ffd342'],
  coast:  ['#22cbf6', '#ff8570', '#e8ff87'],
  tower:  ['#9162ff', '#37e5ff', '#ffbe39'],
  jungle: ['#08c992', '#ff456b', '#faff50'],
  fire:   ['#ff691f', '#ffce28', '#e13363'],
  tulane: ['#4576f9', '#ffc832', '#d83064'],
  spring: ['#ff74af', '#ad63f8', '#50efcd'],
  summer: ['#ff962a', '#05c9da', '#ff4978'],
  isle:   ['#f24828', '#ffc830', '#118b99'],
  frost:  ['#23d9f6', '#65ffc4', '#bd76ff'],
};
const SILK = '#fff8d3', GOLD = '#ffbc33', INK = '#182145';
const TAU = Math.PI * 2;
const smooth = THREE.MathUtils.smoothstep;
const tint = new THREE.Color();

// Flat folds with a different shade on each side of a crease.
class Paper {
  positions = [];
  colors = [];

  face(a, b, c, color, shade = 1) {
    this.positions.push(...a, ...b, ...c);
    tint.set(color).multiplyScalar(shade);
    for (let i = 0; i < 3; i++) this.colors.push(tint.r, tint.g, tint.b);
  }

  mesh() {
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(this.colors, 3));
    return geometry;
  }
}

const paperMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide });
const stand = new VoxelBuilder()
  .box(0, .09, 0, .39, .18, .39, '#425779')
  .box(0, .21, 0, .29, .09, .29, GOLD)
  .box(0, .8, 0, .095, 1.2, .095, '#904532')
  .box(0, .61, 0, .13, .21, .13, '#13b8ae')
  .box(0, .76, 0, .14, .08, .14, GOLD)
  .box(0, 1.36, .08, .16, .16, .31, GOLD)
  .box(0, 1.36, .27, .11, .11, .09, SILK)
  .build({ merge: true, register: false, castShadow: false, material: new THREE.MeshLambertMaterial() });
const blades = new Map();

export function pinwheel(place) {
  if (!blades.has(place)) {
    const paper = new Paper();
    for (let i = 0; i < 4; i++) {
      const angle = i * Math.PI / 2;
      const c = Math.cos(angle), s = Math.sin(angle);
      const point = (x, y, z) => [c * x - s * y, s * x + c * y, z];
      const tip = point(.42, .42, -.03), back = point(-.06, .42, 0);
      const fold = point(.13, .26, .13), hub = [0, 0, .02];
      const color = PAPER[place][i % 2];
      paper.face(hub, tip, fold, color);
      paper.face(tip, back, fold, i % 2 ? SILK : PAPER[place][2]);
      paper.face(back, hub, fold, color, .6);
    }
    blades.set(place, paper.mesh());
  }
  const root = stand.clone();
  const rotor = new THREE.Mesh(blades.get(place), paperMaterial);
  rotor.position.set(0, 1.36, .11);
  root.add(rotor);
  return { root, rotor, position: root.position, place, gust: 0 };
}

// Painted paper carp, nose along +X. Each hoop is smaller towards the tail.
// The gold chevrons are cut into the skin so they cannot flicker against it.
function carp(base, fin) {
  const paper = new Paper();
  const ring = (x, h, i) => [x, h * Math.cos(i * TAU / 10), h * .85 * Math.sin(i * TAU / 10)];
  const hoops = [[1, .29], [.91, .32], [.65, .45], [.27, .48], [.16, .465],
    [-.17, .43], [-.5, .35], [-.83, .22], [-1.07, .14]];
  for (let i = 0; i < 10; i++) {
    for (let j = 1; j < hoops.length; j++) {
      const [x, h] = hoops[j - 1], [xx, hh] = hoops[j];
      const a = ring(x, h, i), b = ring(x, h, i + 1);
      const c = ring(xx, hh, i + 1), d = ring(xx, hh, i);
      const shade = .74 + .22 * Math.cos((i + .5) * TAU / 10);
      const belly = i === 4 || i === 5;
      const color = j === 1 ? GOLD : j === 4 || belly ? SILK : base;
      if (j === 1) paper.face(a, b, [.94, 0, 0], INK);
      if (j >= 5 && !belly) {
        const m = ring(x * .34 + xx * .66, h * .34 + hh * .66, i + .5);
        paper.face(a, b, m, j % 2 ? fin : base, shade * 1.38);
        paper.face(m, b, c, color, shade);
        paper.face(a, m, d, color, shade);
        paper.face(d, m, c, j === 8 ? fin : GOLD, shade);
      } else {
        paper.face(a, b, c, color, shade);
        paper.face(a, c, d, color, shade * 1.1);
      }
    }
  }
  // Large eyes with white glints, pleated pectoral fins and a forked tail.
  for (const s of [-1, 1]) {
    for (const [x, y, z, r, color] of [[.6, .07, .4, .17, SILK], [.63, .07, .41, .113, INK], [.66, .115, .42, .04, '#ffffff']]) {
      const edge = a => [x + Math.sin(a) * r, y + Math.cos(a) * r, s * z];
      for (let i = 0; i < 8; i++) paper.face([x, y, s * z], edge(i * TAU / 8), edge((i + 1) * TAU / 8), color);
    }
    const a = [.23, 0, .38 * s], b = [-.36, -.32, .67 * s];
    paper.face(a, b, [-.11, -.26, .32 * s], GOLD);
    paper.face(a, b, [-.13, .03, .47 * s], fin);
    const fork = [-1.72, s * .51, .05];
    paper.face([-.97, .15 * s, 0], [-1, 0, 0], fork, fin);
    paper.face([-1, 0, 0], fork, [-1.47, 0, 0], base);
    // Two tapering ribbons. Extra seams let a gust travel to the tips.
    const ribbon = (i, side) => [-1.24 - i * .22, s * (.13 + i * .025) + side * (.066 - i * .0025), 0];
    for (let i = 0; i < 10; i++) {
      const color = i % 4 === 2 ? SILK : s === 1 ? fin : GOLD;
      paper.face(ribbon(i, 1), ribbon(i, -1), ribbon(i + 1, 1), color);
      paper.face(ribbon(i, -1), ribbon(i + 1, -1), ribbon(i + 1, 1), color, .83);
    }
  }
  paper.face([.24, .43, 0], [-.63, .72, 0], [-.31, .34, 0], fin);
  paper.face([-.31, .34, 0], [-.63, .72, 0], [-.67, .24, 0], GOLD);
  return paper.mesh();
}

const forward = new THREE.Vector3();
const right = new THREE.Vector3();

export class FishKites extends THREE.Group {
  constructor() {
    super();
    this.visible = false;
    this.wind = { value: 0 };
    const material = paperMaterial.clone();
    material.onBeforeCompile = shader => {
      shader.uniforms.breeze = this.wind;
      shader.vertexShader = 'uniform float breeze;\n' + shader.vertexShader.replace('#include <begin_vertex>', `
        vec3 transformed = position;
        float bend = smoothstep(-.3, 3.5, -position.x);
        float ripple = position.x * 3.6 + breeze;
        transformed.y += bend * .53 * sin(ripple);
        transformed.z += bend * .77 * cos(ripple * .83);
      `);
    };
    for (let i = 0; i < 3; i++) {
      const kite = new THREE.Mesh(new THREE.BufferGeometry(), material);
      kite.frustumCulled = false; // only shown during flight
      this.add(kite);
    }
  }

  launch(game, wheel) {
    if (wheel.place !== this.place) {
      this.place = wheel.place;
      const colors = PAPER[this.place];
      this.children.forEach((mesh, i) => {
        mesh.geometry.dispose();
        mesh.geometry = carp(colors[i], colors[(i + 1) % 3]);
      });
    }
    // Choose an open fan in front of the camera just once. Turning or walking
    // afterwards lets Bobert see the procession from another side.
    this.position.copy(wheel.position);
    game.camera.getWorldDirection(forward).setY(0).normalize();
    this.rotation.y = Math.atan2(-forward.x, -forward.z);
    right.set(-forward.z, 0, forward.x);
    this.offset = right.dot(forward.subVectors(game.player.object3d.position, wheel.position));
    this.direction = this.offset > .5 ? 1 : -1;
    this.hub = wheel.rotor.position.y * wheel.root.scale.y;
    this.age = 0;
    this.flip = 0;
    this.visible = true;
  }

  fly(dt, weather, reduced) {
    this.age += dt;
    if (this.age > 9) {
      this.visible = false;
      return;
    }
    const speed = weather.kind === 'lightning' ? 7 : weather.kind === 'snow' ? 4 + weather.gust * 3 : 4;
    this.wind.value = reduced ? 0 : this.wind.value + dt * speed;
    this.flip = Math.max(0, this.flip - dt * .69);
    for (let i = 0; i < this.children.length; i++) {
      const kite = this.children[i];
      const t = this.age - i * .38;
      kite.visible = t > 0;
      if (!kite.visible) continue;
      const lift = smooth(t, 0, 1.42);
      const leave = smooth(t, 5.6, 8.2);
      const size = (.25 + .75 * lift) * (1 - leave) * (i ? .94 : 1.48);
      const s = this.direction;
      if (reduced) {
        kite.scale.setScalar((i ? .56 : .82) * (1 - leave));
        kite.position.set(this.offset + (i === 0 ? 0 : i === 1 ? -2.3 : 2.3), i ? 3.3 : 4.2, -2);
        kite.rotation.set(0, s < 0 ? Math.PI : 0, .09);
        continue;
      }
      // One fish leads, the others pass below and above in separate lanes.
      // Another jump sends a roll from the leader to the last ribbon.
      const bank = smooth(1 - this.flip, i * .12, .76 + i * .12) * TAU;
      const arc = t * .72 - i * .14;
      const height = i === 0 ? 5.05 : i === 1 ? 3.65 : 6.45;
      kite.scale.setScalar(size);
      kite.position.set(
        (this.offset + s * Math.sin(arc) * (6 - i * .55)) * lift,
        this.hub + lift * (height - this.hub + .52 * Math.sin(t * 1.8)) + leave * 8 + (1 - Math.cos(bank)) * .7,
        -lift * (5.9 - 3.3 * Math.cos(arc) + i * .78) - leave * 8);
      kite.rotation.set(bank + .17 * Math.sin(3 * t), (s < 0 ? Math.PI : 0) + s * arc,
        .92 * (1 - lift) + .24 * Math.cos(t * 1.8) + leave * .56, 'YZX');
    }
  }
}
