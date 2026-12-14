import * as THREE from 'three';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createRng } from '../utils/random.js';
import { SEA, SEED } from '../config.js';

const GOLD = '#ffc853', MINT = '#56ffda', IVORY = '#fff4c2', TEAL = '#12495b';
const glow = new THREE.MeshBasicMaterial();
const paint = new THREE.MeshLambertMaterial();
const stamp = new THREE.Object3D();
const tint = new THREE.Color();

function model(builder, material = paint) {
  return builder.build({ material, merge: true, register: false, castShadow: false, receiveShadow: false });
}

// Only upload the nearby reef heads, shoals and lights. Each species is one draw.
class School extends THREE.InstancedMesh {
  constructor(root, mesh, capacity) {
    super(mesh.geometry, mesh.material, capacity);
    this.frustumCulled = false;
    this.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.count = 0;
    root.add(this);
  }

  put(x, y, z, yaw, size, color = '#ffffff', pitch = 0, roll = 0) {
    stamp.position.set(x, y, z);
    stamp.rotation.set(pitch, yaw, roll, 'YXZ');
    stamp.scale.setScalar(size);
    stamp.updateMatrix();
    this.setMatrixAt(this.count, stamp.matrix);
    this.setColorAt(this.count++, tint.set(color));
  }

  upload() {
    this.visible = this.count > 0;
    if (!this.visible) return;
    this.instanceMatrix.needsUpdate = true;
    this.instanceColor.needsUpdate = true;
  }
}

function note() {
  const b = new VoxelBuilder();
  b.box(-.24, -.45, 0, .77, .56, .32, '#ffffff');
  b.box(.01, .14, 0, .27, 1.16, .3, '#ffffff');
  b.box(.3, .57, 0, .75, .31, .3, '#ffffff');
  b.box(.59, .36, 0, .23, .25, .3, '#ffffff');
  return model(b, glow);
}

// Capped sea organ pipes sprouting from a coral fan. Leave the middle wide
// enough to steer a boat through. The lowest branch stays below the swimmer.
function organ() {
  const b = new VoxelBuilder();
  for (const side of [-1, 1]) {
    const x = side * 5.45;
    b.box(x, -10.3, 0, 3.2, 3.6, 3, TEAL);
    for (let i = 0; i < 3; i++) {
      const u = x + i * side * .78, v = i % 2 * .45;
      const h = 10.9 - i * 1.06;
      b.box(u, -9 + h / 2, v, .74, h, .74, i === 0 ? '#0fa2a6' : '#1b707e');
      for (const y of [-7, -3.8, h - 9.6]) b.box(u, y, v, .8, .18, .8, GOLD);
      b.box(u, h - 9, v, .99, .42, .99, i === 0 ? '#ff9365' : '#ff677a');
      b.box(u, h - 8.74, v, .77, .12, .77, TEAL);
      for (const s of [-1, 1]) {
        for (let j = 0; j < 3; j++) {
          b.box(u, -6.4 + .64 * j + i * .44, v + s * (.62 + j * .31), .35, 1.1, .39, ['#fd636d', '#ff7848', '#ffcd68'][j]);
        }
      }
    }
  }
  return model(b);
}

function reef(style) {
  const b = new VoxelBuilder();
  const rng = createRng(SEED + style);
  for (let i = 0; i < 9; i++) {
    const x = rng.range(-5, 5), z = rng.range(-3, 3);
    const h = rng.range(.6, 2.5);
    b.box(x, h / 2, z, 2.6, h, 2.7, rng.pick(['#355877', '#1a5470', '#435981']));
    if (style === 2 && i > 4) continue;
    const plant = style === 1 ? '#199774' : style === 0 ? '#da536e' : '#855bcb';
    const tip = style === 1 ? '#a1ec60' : style === 0 ? '#ffa977' : '#efa6ff';
    for (const s of [-1, 0, 1]) {
      const length = rng.range(1.5, style === 1 ? 5.6 : 3.2);
      b.box(x + s * .36, h + length / 2, z, .3, length, .29, plant);
      b.box(x + s * .36, h + length, z, .38, .44, .42, tip);
      if (s) b.box(x + s * .55, h + length * .65, z, .55, .24, .26, tip);
    }
  }
  if (style === 2) {
    // Pieces of a sunken observatory under the purple coral.
    for (const s of [-1, 1]) {
      b.box(s * 2.3, 3.1, 0, 1.6, 6.2, 1.6, '#416580');
      for (const y of [2.5, 5.7]) b.box(s * 2.3, y, 0, 1.8, .28, 1.8, GOLD);
    }
    b.box(0, 6.5, 0, 6.8, .8, 1.8, '#637b85');
    b.box(0, 7, 0, 4.5, .3, 1.1, '#12caba');
  }
  return model(b);
}

function fish() {
  const b = new VoxelBuilder();
  b.box(0, 0, 0, .27, .44, .77, '#e7f7ff');
  b.box(0, .23, -.05, .17, .13, .38, '#7799cb');
  b.box(0, 0, -.47, .12, .22, .26, '#b9cfff');
  for (const s of [-1, 1]) {
    b.box(0, s * .14, -.63, .1, .26, .19, '#f8fcff');
    b.add(.13 * s, .06, .21, '#082f57', .076);
  }
  return model(b, glow);
}

// A gliding ray answers the next-to-last note. Its wing hinges fold down
// on the climb and flatten at the crest before the tail slips back under.
function manta() {
  const b = new VoxelBuilder();
  b.box(0, 0, 0, 1.8, .68, 3.3, '#1a517e');
  b.box(0, -.35, .21, 1.75, .2, 2.73, '#8ff6f3');
  b.box(0, .01, -2.42, .45, .38, 1.67, '#177090');
  b.box(0, -.14, -4.04, .19, .18, 1.65, MINT);
  for (const side of [-1, 1]) {
    b.box(.74 * side, -.08, 1.87, .38, .37, 1.1, MINT);
    b.add(.61 * side, .31, 1.2, IVORY, .34);
    b.add(.61 * side, .36, 1.35, TEAL, .18);
  }
  const ray = model(b, glow);
  for (const side of [-1, 1]) {
    const wing = new VoxelBuilder();
    for (let j = 0; j < 7; j++) {
      const x = side * (j + .5) * .54, z = -.11 * j;
      const length = 3.8 - .48 * j;
      wing.box(x, 0, z, .55, .47 - .04 * j, length, j < 4 ? '#14689c' : '#179dba');
      wing.box(x, .02, z + .5 * length, .54, .23, .17, MINT);
      wing.add(x, .24 - j * .02, z + .29 * Math.cos(j * 2), j % 3 ? IVORY : GOLD, .22);
    }
    const fin = model(wing, glow);
    fin.position.x = side * .84;
    ray.add(fin);
  }
  return ray;
}

// A ghostly two-masted vessel. Her torn sails bear a yellow crescent.
function schooner() {
  const b = new VoxelBuilder();
  for (let i = 0; i < 5; i++) {
    const length = 10 + i * 1.25;
    b.box(0, .44 * i - .6, 0, 2.2 + i * .75, .44, length, i % 2 ? '#449eae' : '#235586');
    for (const s of [-1, 1]) b.box(0, .44 * i - .6, s * (length / 2 + .8), .85 + i * .43, .44, 1.7, '#4eafc9');
  }
  for (const s of [-1, 1]) {
    b.box(s * 2.58, 1.43, 0, .21, .22, 15, MINT);
    for (let i = -3; i <= 3; i++) {
      b.box(s * 2.62, 1, i * 1.9, .16, .47, .64, i % 2 ? GOLD : IVORY);
      b.box(s * 2.55, 1.9, i * 1.9, .16, .87, .16, '#39b2c8');
    }
    b.box(s * 2.55, 2.39, 0, .16, .16, 13.5, MINT);
  }
  b.box(0, 2.58, -5.9, 4.4, 2.54, 3, '#2d7ea9');
  b.box(0, 3.96, -5.9, 4.82, .28, 3.45, MINT);
  for (let i = -1; i <= 1; i++) b.box(i * 1.2, 3, -7.43, .77, .96, .16, IVORY);
  for (const s of [-1, 1]) {
    const h = 10 + s * 1.2, z = s * 3.5;
    b.box(0, h / 2 + 1.3, z, .35, h, .35, '#296189');
    b.box(0, h, z, 8.8, .26, .26, MINT);
    b.box(1, h + .9, z, 2.3, .7, .13, GOLD);
    for (let i = -5; i <= 5; i++) {
      const length = 4.4 + Math.cos(i * 3.9) * .5 + s * .28;
      b.box(i * .7, h - length / 2, z + .8 - i * i * .028, .72, length, .24, Math.abs(i) === 5 ? '#49ebd6' : '#88d9ff');
    }
    for (let i = -3; i <= 3; i++) {
      const x = i * .38;
      const y = h - 2 + .12 * i ** 2;
      b.box(x, y, z + .84, .44, .86 - .19 * Math.abs(i), .47, IVORY);
    }
  }
  const ghost = model(b);
  // Give the ship its own fading material, independent of the shore's lighting.
  ghost.material = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  return ghost;
}

function mooring(dx, dz) {
  const b = new VoxelBuilder();
  const length = Math.hypot(dx, dz);
  for (let i = 0; i < 20; i++) {
    const f = i / 20;
    b.box(0, 1.3 - f * 2, length * f, .16, i % 2 ? .26 : .15, .5, MINT);
  }
  for (let y = -11.7; y < 1; y += .68) b.add(0, y, length, '#93b8d9', .34);
  const chain = model(b, glow);
  chain.rotation.y = Math.atan2(dx, dz);
  return chain;
}

const TILE = 31;
export class SeaLife {
  constructor(ways) {
    const root = ways.object3d;
    this.pipes = new School(root, organ(), ways.routes.reduce((n, r) => n + r.points.length, 0));
    this.reefs = [0, 1, 2].map(style => new School(root, reef(style), 25));
    this.fish = new School(root, fish(), 25 * 6);
    const spark = new THREE.Mesh(new THREE.OctahedronGeometry(1), new THREE.MeshBasicMaterial());
    this.lights = new School(root, spark, this.pipes.instanceMatrix.count * 12 + 18);
    this.notes = new School(root, note(), this.pipes.instanceMatrix.count * 4);
    this.knots = new School(root, new THREE.Mesh(new THREE.TorusGeometry(.84, .24, 6, 10), glow), 12);
    this.ray = manta();
    root.add(this.ray);
    this.ship = schooner();
    this.ship.rotation.y = -.52;
    const { x, z, knots } = ways.ship;
    this.chains = knots.map(p => {
      const chain = mooring(p.x - x, p.z - z);
      chain.position.set(x, SEA.level, z);
      root.add(chain);
      return chain;
    });
    root.add(this.ship);
    this.shoals = [];
  }

  // Seed by cell so a ship can double back and find the same reef, without
  // allocating models or ticking fish at every point in the world's oceans.
  survey(game, p) {
    const cx = Math.round(p.x / TILE), cz = Math.round(p.z / TILE);
    if (cx === this.cx && cz === this.cz) return;
    this.cx = cx;
    this.cz = cz;
    this.shoals.length = 0;
    for (const r of this.reefs) r.count = 0;
    for (let ix = cx - 2; ix <= cx + 2; ix++) for (let iz = cz - 2; iz <= cz + 2; iz++) {
      const rng = createRng(SEED + ix * 9871 + iz * 71341);
      const x = ix * TILE + rng.range(-7, 7), z = iz * TILE + rng.range(-7, 7);
      if (game.isWalkable(x, z, -10)) continue;
      const style = rng.int(0, 2);
      this.reefs[style].put(x, SEA.floor, z, rng.range(0, 6), rng.range(.78, 1));
      this.shoals.push({ x, z, phase: rng.range(0, 6), color: [GOLD, MINT, '#ff98d7'][style] });
    }
    for (const r of this.reefs) r.upload();
  }

  shoal(game, p, t) {
    const storm = game.weather.today !== 'clear';
    const n = game.lowPower || game.graphics.level >= 2 ? 3 : 6;
    this.fish.count = 0;
    for (const { x, z, phase, color } of this.shoals) {
      if ((x - p.x) ** 2 + (z - p.z) ** 2 > 48 ** 2) continue;
      for (let i = 0; i < n; i++) {
        const a = phase + t * .47 + i * .22, d = 6.8 + Math.cos(i * 5) * 2;
        const leap = Math.max(0, Math.sin(a * 4 + phase) - .55) / .45;
        const y = SEA.level - 1.45 + .4 * Math.cos(a * 2) + leap * (storm ? 3.7 : 2.45);
        this.fish.put(x + d * Math.cos(a), y, z + d * Math.sin(a), -a + .13 * Math.sin(12 * t + i), .84,
          color, leap ? -Math.cos(a * 4 + phase) * .9 : 0, .2 * Math.sin(a));
      }
    }
    this.fish.upload();
  }

  channel(ways, p, t, camera) {
    this.pipes.count = this.notes.count = 0;
    for (const { id, points } of ways.routes) {
      for (let i = 0; i < points.length; i++) {
        const { x, z, yaw } = points[i];
        if ((x - p.x) ** 2 + (z - p.z) ** 2 > 94 ** 2) continue;
        const active = ways.song?.id === id && ways.song.next === i;
        const color = active || ways.charted.has(id) ? GOLD : MINT;
        this.pipes.put(x, 0, z, yaw, 1);
        for (const side of [-1, 1]) {
          const u = x + side * 5.45 * Math.cos(yaw), v = z - side * 5.45 * Math.sin(yaw);
          const face = Math.atan2(camera.x - u, camera.z - v);
          this.notes.put(u, 3.14 + .15 * Math.sin(t * 3), v, face, active ? 1.37 : .92, color);
          const offset = side * 1.1;
          this.notes.put(u - Math.cos(yaw) * offset, -2.6, v + Math.sin(yaw) * offset, face, active ? 1.3 : .84, color);
        }
        if (!i) continue;
        const prev = points[i - 1];
        for (let j = 0; j < 6; j++) {
          const f = ((j + (Math.sin(t * 2) + 1) * .25) + .25) / 6;
          const dx = x + (prev.x - x) * f + Math.cos(yaw) * Math.sin(f * Math.PI * 2);
          const dz = z + (prev.z - z) * f - Math.sin(yaw) * Math.sin(f * Math.PI * 2);
          this.lights.put(dx, SEA.level + .17, dz, t, .16, color);
          this.lights.put(dx, -2.5 + Math.cos(f * 6.3 + t) * .29, dz, t, .16, color);
        }
      }
    }
    this.pipes.upload();
    this.notes.upload();
  }

  fly(game, ways) {
    const leap = ways.leap;
    const u = leap ? (game.elapsed - leap.start) / 3 : 1;
    const ray = this.ray;
    ray.visible = !game.effects.reduced && u < 1;
    if (!ray.visible) return;
    const { from, to } = leap;
    const yaw = Math.atan2(to.x - from.x, to.z - from.z);
    const across = (u - .5) * 24;
    const rise = Math.sin(u * Math.PI);
    const f = .32 + .55 * u;
    ray.position.set(from.x + (to.x - from.x) * f + across * Math.cos(yaw),
      SEA.level - 6 + 10 * rise, from.z + (to.z - from.z) * f - across * Math.sin(yaw));
    ray.rotation.set(-.92 * Math.cos(u * Math.PI), yaw + .98, .18 * Math.sin(u * 6.28), 'YXZ');
    for (const wing of ray.children) wing.rotation.z = Math.sign(wing.position.x) * .44 * Math.sin(12 * u - .2);
    if (u > .2 && !leap.breached || u > .8 && !leap.dived) {
      if (leap.breached) leap.dived = true;
      leap.breached = true;
      game.sound.play('splash', { pitch: .65, volume: .55 });
      game.particles.burst(ray.position, { colors: [IVORY, MINT, '#acddff'], count: 25, speed: 4, size: .14, life: .8, gravity: 12 });
    }
  }

  apparition(ways, t, camera) {
    this.knots.count = 0;
    const { x, z, knots } = ways.ship;
    const rise = ways.depart > 0 ? 1 - ways.depart / 5 : 0;
    this.ship.visible = ways.haunted || rise > 0;
    this.ship.position.set(x - 16 * rise, SEA.level + .17 * Math.sin(t) + rise ** 2 * 25, z + 29 * rise);
    this.ship.rotation.z = .05 * Math.sin(t * .8);
    this.ship.material.opacity = .78 * (1 - rise ** 3);
    for (const [i, chain] of this.chains.entries()) {
      chain.visible = ways.haunted && i >= ways.knots;
      if (!chain.visible) continue;
      const knot = knots[i], active = i === ways.knots;
      const color = active ? GOLD : '#8caff3';
      for (const y of [SEA.level + 1.7, SEA.level - 2.5]) {
        const face = Math.atan2(camera.x - knot.x, camera.z - knot.z);
        for (const side of [-1, 1]) {
          const offset = .36 * side;
          this.knots.put(knot.x + Math.cos(face) * offset, y + offset, knot.z - Math.sin(face) * offset,
            face + side * .48, active ? .96 : .65, color);
        }
        if (active) for (const sign of [-1, 1]) {
          this.lights.put(knot.x + sign * Math.cos(t * 2) * 1.7, y + .3 * Math.sin(t), knot.z + sign * Math.sin(t * 2) * 1.7, t, .34, IVORY);
        }
      }
    }
  }

  update(game, ways, p) {
    const t = game.effects.reduced ? 0 : game.elapsed;
    this.survey(game, p);
    this.shoal(game, p, t);
    this.lights.count = 0;
    this.channel(ways, p, t, game.camera.position);
    this.fly(game, ways);
    this.apparition(ways, t, game.camera.position);
    this.knots.upload();
    this.lights.upload();
  }
}
