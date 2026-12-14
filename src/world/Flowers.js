import { meadowBatches } from '../models/worldArt.js';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { SEED, WORLD } from '../config.js';

const PETALS = ['#ff4d6d', '#ffd23f', '#ffffff', '#c77dff', '#4cc9f0', '#ff8fab'];
const STEM = '#2f9e44';
const TUFT = '#3fa73a';

/** Little flowers and grass tufts sprinkled over the meadow. */
export class Flowers extends Entity {
  constructor({ count = WORLD.flowerCount } = {}) {
    super();
    this.count = count;
  }

  onAdd(game) {
    const rng = createRng(SEED + 2);
    // These tiny, separate stems and petals share one cube. Baking every
    // face would use more memory and hide almost no internal faces.
    const meadow = meadowBatches();
    const patches = new Map();
    const r = game.terrain.radius;

    let placed = 0;
    for (let attempt = 0; attempt < this.count * 10 && placed < this.count; attempt++) {
      const x = rng.range(-r, r);
      const z = rng.range(-r, r);
      if (!game.terrain.isGrass(x, z, 1) || game.isReserved(x, z)) continue;
      placed++;
      if (meadow) {
        const flower = rng.chance(.45);
        const tint = flower ? vary(rng.pick(PETALS), rng).multiplyScalar(.76).addScalar(.24) : null;
        meadow.place(x, game.heightAt(x, z), z, flower, rng.range(.74, 1.32), tint);
        continue;
      }
      const cx = Math.floor(x / 24), cz = Math.floor(z / 24);
      const key = cx * 100003 + cz;
      if (!patches.has(key)) patches.set(key, new VoxelBuilder());
      const b = patches.get(key);
      const y = game.heightAt(x, z);

      if (rng.chance(0.55)) {
        // Grass tuft: a few thin blades.
        for (let i = 0; i < 3; i++) {
          const h = rng.range(0.25, 0.5);
          b.box(x + rng.range(-0.15, 0.15), y + h / 2, z + rng.range(-0.15, 0.15), 0.08, h, 0.08, vary(TUFT, rng));
        }
      } else {
        // Flower: stem + petals + yellow middle.
        const h = rng.range(0.3, 0.55);
        b.box(x, y + h / 2, z, 0.07, h, 0.07, STEM);
        b.box(x, y + h + 0.06, z, 0.26, 0.12, 0.26, vary(rng.pick(PETALS), rng));
        b.box(x, y + h + 0.1, z, 0.1, 0.06, 0.1, '#ffb703');
      }
    }

    meadow?.build(this.object3d);
    for (const b of patches.values()) this.object3d.add(b.build({ castShadow: false }));
  }

  update(_dt, game) {
    const camera = game.camera.position;
    for (const patch of this.object3d.children) {
      patch.visible = camera.distanceToSquared(patch.boundingSphere.center) < (72 + patch.boundingSphere.radius) ** 2;
    }
  }
}
