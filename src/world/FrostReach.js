import * as THREE from 'three';
import { keyName } from '../controls.js';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { texturedVoxelMaterial } from '../core/textures.js';
import { Heightfield, withLobes } from './terrain.js';
import { frostHarbor, iceForest, iceArch } from './frostScenery.js';
import { createRng, createNoise2D } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { PLACES, SEED, SEA } from '../config.js';
import { monsterStats } from '../data/db.js';
import { addWild } from '../entities/Monster.js';
import { Rimehare, Bellwing } from '../entities/FrostMonsters.js';
import { Chest } from '../entities/Chest.js';

const POWDER = texturedVoxelMaterial({ layers: 'powder' });
const GLACIER = texturedVoxelMaterial({ layers: 'glacier' });
const DRIFTS = {
  top: ['#daebff', '#e0f2fc', '#d8e9fa', '#e6f1fc'],
  side: ['#97ccec', '#8dbae3', '#a3ddf3'],
  cliff: ['#416485', '#487694', '#5e94b8'],
};

/** Frostreach. A sheltered harbour in the south and an owl's roost in the north,
 * separated by a skating lake that branches out towards the two headlands. */
export class FrostReach extends Entity {
  constructor({ x, z, radius } = PLACES.frost) {
    super();
    this.center = { x, z };
    this.radius = radius;
    const noise = createNoise2D(SEED + 403);
    this.edgeRadius = withLobes((dx, dz) => {
      const a = Math.atan2(dz, dx);
      return radius + (noise(Math.cos(a) * 3 + 19, Math.sin(a) * 3 + 41) - .5) * 18;
    }, [
      { angle: .18, width: .39, length: 22 },
      { angle: 2.88, width: .43, length: 24 },
      { angle: 1.45, width: .34, length: 13 },
      { angle: -2.2, width: .28, length: 18 },
      { angle: -.87, width: .24, length: 15 },
    ]);
    const at = (dx, dz) => ({ x: x + dx, z: z + dz });
    const shore = -this.edgeRadius(0, -1);
    this.arrive = { ...at(0, shore + 8), facing: 0 };
    this.winstonSpot = at(3, shore + 8.5);
    this.saveSpot = at(-4, shore + 11.5);
    this.harbor = at(0, -54);
    this.miraSpot = at(3.25, -62);
    this.fennSpot = at(6, -28);
    this.taviSpot = at(-5, -48);
    this.shopSpot = at(7, -49);
    this.nest = at(6, -58);
    this.roost = at(0, 59);
    this.roostSave = at(8, 41);
    this.bells = [
      { ...at(-48, 3), name: 'Pine Bell', color: '#31e3ae', pitch: 1 },
      { ...at(48, 7), name: 'Tide Bell', color: '#5fbdff', pitch: 2 ** (4 / 12) },
      { ...at(-7, 34), name: 'Crown Bell', color: '#ed94ef', pitch: 2 ** (7 / 12) },
    ];
    this.floes = [at(-18, -12), at(21, -6), at(5, 16)];
    this.caches = [at(55, -33), at(-54, 35), at(32, 60), at(-42, -33)];
    this.cabins = [
      { ...at(-10, -59), front: 1, paint: '#2e7284' },
      { ...at(12, -53), front: -1, paint: '#b44a39' },
      { ...at(-12, -45), front: 1, paint: '#513e70' },
      { ...at(15, -41), front: -1, paint: '#427761' },
    ];
    const f = this.field = new Heightfield({
      center: this.center, reach: radius + 36, edge: this.edgeRadius, seed: SEED + 408,
      hills: 6, hillScale: 21, cliffs: 7, cliffScale: 25, cliffAmount: .42, shore: 4, rise: 11, flatBlend: 9,
    });
    // Sample the ice once, including the little snowbanks the birds wait on.
    // Walking physics, the colour of a tile and the overhead map use the same mask.
    this.ice = new Uint8Array(f.size * f.size);
    f.keepFlatWhere((wx, wz) => {
      const dx = wx - x, dz = wz - z;
      const ripple = (noise(wx / 11, wz / 11) - .5) * .24;
      const lake = (dx / 32) ** 2 + (dz / 29) ** 2;
      const channel = (dx / 44) ** 2 + ((dz - 4 - Math.sin(dx * .14) * 4) / 8) ** 2;
      const d = Math.min(lake, channel) + ripple;
      if (d < 1 && !this.floes.some(s => Math.hypot(s.x - wx, s.z - wz) < 2.8 + ripple * 5)) this.ice[f.index(wx, wz)] = 1;
      return d < 1.23;
    }, { x0: x - 51, x1: x + 51, z0: z - 37, z1: z + 37 });
    f.keepFlatAlong(this.arrive, this.roost, 6);
    f.keepFlatAlong(this.bells[0], this.bells[1], 7);
    for (const h of this.cabins) f.keepFlat(h.x, h.z, 9);
    f.keepFlat(this.arrive.x, this.arrive.z, 14);
    f.keepFlat(this.harbor.x, this.harbor.z, 18);
    for (const b of this.bells) f.keepFlat(b.x, b.z, 9);
    for (const c of this.caches) f.keepFlat(c.x, c.z, 3);
    f.keepFlat(this.roost.x, this.roost.z, 20);
    f.keepFlat(this.roostSave.x, this.roostSave.z, 5);
    f.compute();
  }

  contains(x, z) {
    return Math.abs(x - this.center.x) < this.field.reach && Math.abs(z - this.center.z) < this.field.reach;
  }

  isInside(x, z, margin = 0) {
    const dx = x - this.center.x, dz = z - this.center.z;
    const pier = this.arrive.z - 8;
    if (Math.abs(dx) < 2.65 - margin && z > pier - 5.4 + margin && z < pier + 6 - margin) return true;
    return Math.hypot(dx, dz) < this.edgeRadius(dx, dz) - margin - 2;
  }

  heightAt(x, z) {
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }

  onIce(x, z) {
    return this.ice[this.field.index(x, z)] === 1;
  }

  // Keep the view across the lake clear and leave room for the bell towers.
  reserved(x, z, margin = 0) {
    const dx = x - this.center.x, dz = z - this.center.z;
    return Math.abs(dx) < 5 + margin || (dz < -28 && Math.abs(dx) < 20 + margin) ||
      Math.hypot(dx, dz - 59) < 21 + margin || this.onIce(x, z) ||
      this.bells.some(b => Math.hypot(b.x - x, b.z - z) < 9 + margin) ||
      this.caches.some(c => Math.hypot(c.x - x, c.z - z) < 3 + margin) ||
      this.floes.some(c => Math.hypot(c.x - x, c.z - z) < 4 + margin) ||
      (Math.abs(dx) < 52 + margin && Math.abs(dz - 5) < 9 + margin);
  }

  onAdd(game) {
    game.frost = this;
    game.lands.push(this);
    game.terrainStream.add(this, SEED + 404,
      (x, z) => this.onIce(x, z) ? '#70bfe5' : DRIFTS.top[0]);
    frostHarbor(this, game);
    iceArch(this, game);
    iceForest(this, game);
    this.stockWilds(game);
  }

  buildGround(group, tile, rng) {
    const { x: x0, z: z0, size } = tile;
    const f = this.field;
    const top = new VoxelBuilder(), ice = new VoxelBuilder();
    const slopes = { top, side: ice, cliff: ice };
    for (let ix = x0 - 1; ix <= x0 + size; ix++) for (let iz = z0 - 1; iz <= z0 + size; iz++) {
      const x = ix + .5, z = iz + .5;
      const dx = x - f.cx, dz = z - f.cz;
      const depth = this.edgeRadius(dx, dz) - Math.hypot(dx, dz);
      if (depth < 0) continue;
      if (depth < 1.5) {
        ice.box(x, SEA.floor / 2, z, 1, -SEA.floor, 1, vary('#89c8ed', rng, .055));
      } else if (this.onIce(x, z)) {
        const shade = Math.sin(dx * .18 + dz * .14) + Math.cos(dz * .155 - dx * .31);
        ice.add(x, -.5, z, vary(shade > .95 ? '#81cbe9' : shade < -.95 ? '#63afdc' : '#70bfe5', rng, .024));
      } else {
        const trail = Math.abs(dx) < 2.2 && dz < -24;
        const color = trail ? '#9dabc1' : rng.pick(DRIFTS.top);
        f.build(x, z, slopes, DRIFTS, rng, vary(color, rng, .027));
      }
    }
    const ground = { merge: true, cullBottom: true, castShadow: false, tile, chunk: size };
    group.add(top.build({ ...ground, material: POWDER }), ice.build({ ...ground, material: GLACIER }));
  }

  // Called after all older treasure has registered. Old saves keep the same chest indices.
  placeTreasure(game) {
    for (const c of this.caches) game.add(new Chest(c, { coins: 55, facing: Math.atan2(this.center.x - c.x, this.center.z - c.z) }));
  }

  stockWilds(game) {
    const rng = createRng(SEED + 412);
    const taken = [];
    for (const [id, Kind] of [['rimehare', Rimehare], ['bellwing', Bellwing]]) {
      const count = monsterStats(id).count;
      for (let i = 0, tries = 0; i < count && tries < 600; tries++) {
        const x = this.center.x + rng.range(-59, 59);
        const z = this.center.z + rng.range(-35, 35);
        const d = Math.hypot(x - this.center.x, z - this.center.z);
        if (d < 17 || d > 64 || Math.abs(x - this.center.x) < 7) continue;
        if (this.bells.some(b => Math.hypot(b.x - x, b.z - z) < 9)) continue;
        if (this.floes.some(p => Math.hypot(p.x - x, p.z - z) < 8)) continue;
        if (game.colliders.some(c => c.radius && Math.hypot(c.x - x, c.z - z) < c.radius + 1.5)) continue;
        if (taken.some(p => Math.hypot(p.x - x, p.z - z) < 12)) continue;
        const spot = { x, z };
        taken.push(spot);
        addWild(game, () => new Kind(spot));
        i++;
      }
    }
  }

  update(dt, game) {
    const p = game.player.object3d.position;
    if (!this.contains(p.x, p.z)) return;
    this.smoke = (this.smoke ?? 0) - dt;
    if (this.smoke <= 0 && p.z < this.center.z) {
      this.smoke = .58;
      for (const chimney of this.chimneys) game.particles.burst(chimney, {
        count: 2, speed: .55, colors: ['#d0d9ed', '#afb8d7'], life: 2.4, gravity: -1, size: .35,
      });
    }
    if (!this.told && this.onIce(p.x, p.z)) {
      this.told = true;
      const run = game.touchControls ? 'the roll button' : keyName(game.input.bindings.dodge[0]);
      game.questLog.toast(`Hold ${run} to skate. Let go to slow down or turn.`, { icon: '⛸️', seconds: 5 });
    }
  }

  travel(game) {
    game.player.boat = null;
    game.player.visitedFrost = true;
    game.teleport(this.arrive.x, this.arrive.z, { facing: this.arrive.facing });
    game.questLog.toast(game.quests.puffins.stage === 'offer' ? 'Bellhaven · Look for Mira in the orange coat.' : 'Bellhaven · Frostreach', { icon: '❄️', seconds: 6 });
    game.onStoryStep?.();
  }
}
