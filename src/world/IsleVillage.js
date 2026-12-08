import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { blockMaterial, dirtMaterial, cobbleMaterial, roofMaterial } from '../core/textures.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { stoneHouse, well } from '../models/buildings.js';
import { glowMaterial, rotate, facing } from './Village.js';

const COBBLE = ['#b9b4aa', '#a8a39a', '#c7c2b8', '#9d9a94'];
const DIRT = ['#c9a46b', '#bf9a60', '#d1ad75'];
const PLAZA = 7; // radius of the cobbled square
const RING = 15; // how far the houses are from the middle

/**
 * One of Amberfall's three villages: a little cobbled square with a well, a ring of stone houses
 * (each with a dirt path to its door) and lantern posts, with a gap in the ring where the road
 * comes in from the Hall of Paths. Built round `center`; `toHall` points along the road.
 *
 * Exposes (for PathIsle and main.js): `name`, `center`, `elderSpot` (+ `elderFacing`), `marketSpot` and
 * `smithSpot` (+ `shopFacing`), `houses`
 * ({ door } each, for going to bed), `chatterSpots`, `saveSpot`, `puzzleSpot` and `bossSpot`
 * (out in the meadow, away from the Hall), and `radius` (how much room the village takes).
 */
export class IsleVillage extends Entity {
  constructor({ name, center, toHall, roofs, seed }) {
    super();
    this.name = name;
    this.center = center;
    this.radius = RING + 7;
    this.rng = createRng(seed);
    this.colliders = [];
    this.houses = [];
    this.floor = new VoxelBuilder();
    this.paving = new VoxelBuilder();
    this.glow = new VoxelBuilder();
    this.buildings = new VoxelBuilder();
    this.roofs = new VoxelBuilder();
    this.chimneys = [];

    const road = Math.atan2(toHall.z, toHall.x); // the angle the road comes in from (x = cos, z = sin)
    const out = { x: -toHall.x, z: -toHall.z }; // away from the Hall
    const side = { x: -toHall.z, z: toHall.x };

    this.buildPlaza();
    this.place(well, 0, 0, { roof: roofs[0] });

    // Six houses round the square, leaving the road's side open.
    const count = 6;
    const gap = 1.3;
    for (let i = 0; i < count; i++) {
      const a = road + gap / 2 + ((Math.PI * 2 - gap) * (i + 0.5)) / count;
      const hw = this.rng.int(3, 4);
      const hd = this.rng.int(2, 3);
      const house = this.place(stoneHouse, Math.cos(a) * RING, Math.sin(a) * RING, { hw, hd, roof: roofs[i % roofs.length], style: i + seed });
      const doorAt = hd + 1.3;
      this.buildPath(house, doorAt);
      this.houses.push({ door: { x: house.center.x + house.front.x * doorAt, z: house.center.z + house.front.z * doorAt } });
    }

    // Lantern posts at the corners of the square.
    for (let i = 0; i < 4; i++) {
      const a = road + Math.PI / 4 + (i * Math.PI) / 2;
      const x = center.x + Math.cos(a) * (PLAZA + 0.8);
      const z = center.z + Math.sin(a) * (PLAZA + 0.8);
      this.buildings.box(x, 1.1, z, 0.25, 2.2, 0.25, '#5e3b22');
      this.glow.box(x, 2.45, z, 0.5, 0.5, 0.5, '#ffe08a');
      this.colliders.push({ x, z, radius: 0.3, sound: 'wood' });
    }

    // Where everyone stands.
    const at = (along, across, d) => ({ x: center.x + toHall.x * along + side.x * across, z: center.z + toHall.z * along + side.z * across, d });
    const elder = at(3.2, 3.2);
    this.elderSpot = { x: elder.x, z: elder.z };
    this.elderFacing = Math.atan2(toHall.x, toHall.z); // looking down the road, toward you as you arrive
    this.chatterSpots = [at(-3, -4), at(-3.5, 4)];
    // The shopkeepers, across the square from the road (so you see them as you come in).
    this.marketSpot = at(-5.2, 1.8);
    this.smithSpot = at(-5.2, -1.8);
    this.shopFacing = this.elderFacing;
    this.saveSpot = at(4.5, -3.8);
    // Out in the meadow beyond the houses: a puzzle on one side, a boss's clearing on the other.
    const beyond = (turn, d) => {
      const a = Math.atan2(out.z, out.x) + turn;
      return { x: center.x + Math.cos(a) * d, z: center.z + Math.sin(a) * d };
    };
    this.puzzleSpot = beyond(0.75, RING + 19);
    this.bossSpot = beyond(-0.75, RING + 24);
  }

  /** Places a building recipe at (dx, dz) from the middle, its front turned toward the middle. */
  place(recipe, dx, dz, options) {
    const cx = Math.floor(this.center.x + dx) + 0.5;
    const cz = Math.floor(this.center.z + dz) + 0.5;
    const k = facing(-dx, -dz);
    const into = (builder) => (x, y, z, color, sx = 1, sy = 1, sz = 1) => {
      const [rx, rz] = rotate(x, z, k);
      const [w, d] = k % 2 ? [sz, sx] : [sx, sz];
      builder.box(cx + rx, y, cz + rz, w, sy, d, color);
    };
    const put = into(this.buildings);
    put.glow = into(this.glow);
    put.roof = into(this.roofs);
    const { halfX, halfZ, smoke } = recipe(put, this.rng, options);
    if (smoke) {
      const [sx, sz] = rotate(smoke[0], smoke[2], k);
      this.chimneys.push(new THREE.Vector3(cx + sx, smoke[1], cz + sz));
    }
    const [hx, hz] = k % 2 ? [halfZ, halfX] : [halfX, halfZ];
    this.colliders.push({ x: cx, z: cz, halfX: hx, halfZ: hz });
    const [fx, fz] = rotate(0, 1, k);
    return { center: { x: cx, z: cz }, front: { x: fx, z: fz } };
  }

  buildPlaza() {
    const { x: X, z: Z } = this.center;
    for (let x = -PLAZA; x < PLAZA; x++) {
      for (let z = -PLAZA; z < PLAZA; z++) {
        const d = Math.hypot(x + 0.5, z + 0.5);
        if (d > PLAZA || (d > PLAZA - 1 && this.rng.chance(0.35))) continue;
        this.tile(Math.floor(X) + x + 0.5, Math.floor(Z) + z + 0.5, COBBLE);
      }
    }
  }

  /** A dirt path from the square to a house's door. */
  buildPath({ center, front }, doorDistance) {
    const { x: X, z: Z } = this.center;
    const doorX = center.x + front.x * doorDistance - X;
    const doorZ = center.z + front.z * doorDistance - Z;
    const length = Math.hypot(doorX, doorZ);
    const done = new Set();
    for (let t = PLAZA - 1; t <= length; t += 0.5) {
      const px = (doorX / length) * t;
      const pz = (doorZ / length) * t;
      for (const [ox, oz] of [[0, 0], [front.z, front.x], [-front.z, -front.x]]) {
        const tx = Math.floor(X + px + ox * 0.6) + 0.5;
        const tz = Math.floor(Z + pz + oz * 0.6) + 0.5;
        const key = `${tx},${tz}`;
        if (done.has(key) || Math.hypot(tx - X, tz - Z) < PLAZA - 0.5) continue;
        done.add(key);
        this.tile(tx, tz, DIRT);
      }
    }
  }

  tile(x, z, palette) {
    (palette === COBBLE ? this.paving : this.floor).box(x, 0.03, z, 1, 0.06, 1, vary(this.rng.pick(palette), this.rng, 0.04));
  }

  /** Is (x, z) inside the village (the square, the houses and their paths)? */
  contains(x, z, margin = 0) {
    return Math.hypot(x - this.center.x, z - this.center.z) < this.radius + margin;
  }

  onAdd(game) {
    const walls = this.buildings.build({ merge: true, material: blockMaterial });
    this.object3d.add(
      walls,
      this.roofs.build({ merge: true, material: roofMaterial }),
      this.floor.build({ merge: true, cullBottom: true, castShadow: false, material: dirtMaterial }),
      this.paving.build({ merge: true, cullBottom: true, castShadow: false, material: cobbleMaterial }),
      this.glow.build({ merge: true, material: glowMaterial, castShadow: false }), // (the home village's lanterns brighten it at night)
    );
    game.colliders.push(...this.colliders);
    game.cameraBlockers.push(walls);
    this.smokeTimer = Math.random();
  }

  update(dt, game) {
    // Chimney smoke, only when you're near enough to see it.
    const p = game.player.object3d.position;
    if (Math.hypot(p.x - this.center.x, p.z - this.center.z) > 120 || !this.chimneys.length) return;
    this.smokeTimer -= dt;
    if (this.smokeTimer > 0) return;
    this.smokeTimer = 0.35;
    const chimney = this.chimneys[Math.floor(Math.random() * this.chimneys.length)];
    game.particles?.burst(chimney, { count: 1, colors: ['#e6e6e6', '#d0d0d0', '#f4f4f4'], speed: 0.4, size: 0.45, life: 2.6, gravity: -0.6 });
  }
}
