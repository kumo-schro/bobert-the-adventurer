import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { Heightfield, slopeBuilders, slopeMeshes, SLOPE_COLORS } from './terrain.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { PLACES, SEED, SEA } from '../config.js';

// Both landings face the north clearing. The two arms of the trail lead to
// the outer planters or lights, with the third on the way up from the dock.
export class SeasonIsland extends Entity {
  constructor(id) {
    super();
    this.id = id;
    const spring = id === 'spring';
    this.name = spring ? 'Bloomwake' : 'Sunspire';
    this.visited = spring ? 'visitedSpring' : 'visitedSummer';
    const { x, z, radius } = PLACES[id];
    this.center = { x, z };
    this.radius = radius;
    const at = (dx, dz) => ({ x: x + dx, z: z + dz });
    this.edgeRadius = (dx, dz) => {
      const a = Math.atan2(dz, dx);
      return radius + (spring ? 5 * Math.cos(5 * a) : 6 * Math.sin(3 * a + .5)) + 2 * Math.cos(9 * a);
    };
    this.arrive = at(0, 8 - this.edgeRadius(0, -1));
    this.winstonSpot = at(3, this.arrive.z - z + 1);
    this.saveSpot = at(-4, -38);
    this.giverSpot = at(2, -32);
    this.forge = at(-11, -29);
    this.arena = at(0, 27);
    this.stations = [at(34, -5), at(0, -16), at(-34, -5)];
    const seed = SEED + (spring ? 601 : 602);
    this.rng = createRng(seed);
    const f = this.field = new Heightfield({
      center: this.center, reach: radius + 12, edge: this.edgeRadius, seed,
      hills: spring ? 5 : 7, hillScale: 15, cliffs: 5, cliffScale: 17, cliffAmount: .38,
      shore: 5, rise: 10, flatBlend: 7,
    });
    f.keepFlatAlong(this.arrive, this.arena, 6);
    f.keepFlatAlong(this.stations[0], this.stations[2], 5);
    f.keepFlat(this.arena.x, this.arena.z, 21);
    f.keepFlat(x, this.giverSpot.z, 18);
    f.compute();
  }

  contains(x, z) {
    return Math.hypot(x - this.center.x, z - this.center.z) < this.field.reach;
  }

  isInside(x, z, margin = 0) {
    const dx = x - this.center.x, dz = z - this.center.z;
    return Math.hypot(dx, dz) < this.edgeRadius(dx, dz) - margin - 2;
  }

  heightAt(x, z) {
    return this.isInside(x, z, -1.5) ? this.field.heightAt(x, z) : null;
  }

  travel(game) {
    game.player.boat = null;
    game.player[this.visited] = true;
    game.teleport(this.arrive.x, this.arrive.z, { facing: 0 });
    game.questLog.toast(this.name, { icon: this.id === 'spring' ? '🌸' : '☀️' });
    game.onStoryStep?.();
  }

  onAdd(game) {
    game[this.id] = this;
    game.lands.push(this);
    const { field: f, rng } = this;
    const spring = this.id === 'spring';
    const ground = new VoxelBuilder(), b = new VoxelBuilder();
    const slopes = { top: ground, ...slopeBuilders() };
    const grass = spring ? ['#83ca70', '#8cce65', '#94d879'] : ['#d4ba66', '#d8cb72', '#f5cf7f'];
    const palette = { top: grass, ...SLOPE_COLORS };
    const accent = spring ? '#ef6098' : '#eb5d25';
    for (let ix = 0; ix < f.size; ix++) for (let iz = 0; iz < f.size; iz++) {
      const x = f.x0 + ix + .5, z = f.z0 + iz + .5, dx = x - f.cx, dz = z - f.cz;
      const depth = this.edgeRadius(dx, dz) - Math.hypot(dx, dz);
      if (depth < 0) continue;
      if (depth < 2) {
        ground.box(x, SEA.floor / 2, z, 1, -SEA.floor, 1, vary('#f3d18a', rng));
        continue;
      }
      const ring = Math.hypot(x - this.arena.x, z - this.arena.z);
      const trail = (Math.abs(dx) < 2 && z < this.arena.z) || (Math.abs(dz + 5) < 2 && Math.abs(dx) < 35);
      const color = Math.abs(ring - 17) < .55 ? accent : depth < 4 ? '#ffe1a0' :
        trail ? (spring ? '#f4d4bc' : '#b86d42') : rng.pick(grass);
      f.build(x, z, slopes, palette, rng, vary(color, rng, .045));
      if (depth < 6 || ring < 21 || Math.abs(dx) < 6 || Math.abs(dz + 5) < 6 ||
          (Math.abs(dx) < 19 && dz < -17)) continue;
      const y = f.heightAt(x, z);
      if (rng.range(0, 1) < .016) {
        this.tree(b, x, y, z, spring);
        game.colliders.push({ x, z, radius: .51 });
      } else if (rng.range(0, 1) < .12) {
        b.box(x, y + .18, z, .1, .36, .1, '#418750');
        b.box(x, y + .39, z, .35, .2, .35, rng.pick([accent, '#fff5cf', '#ffc54e']));
      }
    }
    // Lantern gate and a striped canopy over the orchard stall or the forge.
    const wood = '#713946', gold = '#ffd866';
    const gate = this.giverSpot.z + 6;
    for (const side of [-1, 1]) {
      const x = f.cx + side * 3.5, y = f.heightAt(x, gate);
      b.box(x, y + 2.7, gate, .6, 5.4, .6, wood);
      b.box(x - side * .72, y + 4, gate, .76, 1.12, .76, gold);
      game.colliders.push({ x, z: gate, radius: .44 });
    }
    b.box(f.cx, f.heightAt(f.cx, gate) + 5, gate, 9, .55, 1, accent);
    const { x, z } = this.forge, y = f.heightAt(x, z);
    for (const side of [-1, 1]) {
      b.box(x + side * 3, y + 2, z + 2, .4, 4, .4, wood);
      game.colliders.push({ x: x + side * 3, z: z + 2, radius: .35 });
    }
    for (let i = -3; i <= 3; i++) {
      b.box(x + i, y + 4, z + 1, 1, .32, 6, i % 2 ? accent : '#fff2da');
      b.box(x + i, y + 3.65, z - 1.85, 1, .42, .28, i % 2 ? accent : '#fff2da');
    }
    b.box(x, y + .62, z + 2, 4, 1.24, 1.4, spring ? wood : '#503c50');
    for (let i = -1; i <= 1; i++) b.box(x + i, y + 1.48, z + 2, .76, .5, .76, i ? accent : gold);
    game.colliders.push({ x, z: z + 2, radius: 1.45 });
    this.object3d.add(ground.build({ merge: true, cullBottom: true, castShadow: false, chunk: 32 }),
      ...slopeMeshes(slopes), b.build({ chunk: 32 }));
  }

  tree(b, x, y, z, spring) {
    const h = this.rng.range(3, 5.5);
    b.box(x, y + h / 2, z, .76, h, .76, spring ? '#754150' : '#95532a');
    if (spring) {
      b.box(x, y + h, z, 4.4, 1.6, 4.4, '#ff8db2');
      b.box(x, y + h + 1.3, z, 3, 1, 3, '#ffc2d7');
      for (const s of [-1, 1]) b.box(x + 1.8 * s, y + h - .8, z + s, 1.8, 1.6, 2, '#f57296');
    } else {
      for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
        b.box(x + s * (i + .5), y + h - i * .42, z, 1, .54, 1.16, '#3eaa5c');
        b.box(x, y + h + .54 - i * .42, z + s * (i + .5), 1.16, .54, 1, '#64ba51');
      }
      b.box(x, y + h - .62, z + .59, .68, .69, .66, '#9c4d2a');
    }
  }
}
