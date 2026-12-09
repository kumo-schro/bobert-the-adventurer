import { Entity } from '../core/Entity.js';
import { createRng } from '../utils/random.js';
import { vary } from '../utils/color.js';
import { SEED, WORLD } from '../config.js';
import { surfaces, KIND } from './lush/surfaces.js';

const PETALS = ['#ff4d6d', '#ffd23f', '#ffffff', '#c77dff', '#4cc9f0', '#ff8fab'];

/**
 * Flowers sprinkled over the meadow. They're drawn by the foliage (lush/Foliage.js) as real
 * flowers with petals near the camera; the grass tufts are part of its grass now.
 */
export class Flowers extends Entity {
  constructor({ count = WORLD.flowerCount } = {}) {
    super();
    this.count = count;
  }

  onAdd(game) {
    const rng = createRng(SEED + 2);
    const r = game.terrain.radius;

    let placed = 0;
    for (let attempt = 0; attempt < this.count * 10 && placed < this.count; attempt++) {
      const x = rng.range(-r, r);
      const z = rng.range(-r, r);
      if (!game.terrain.isGrass(x, z, 1) || game.isReserved(x, z)) continue;
      placed++;
      const y = game.heightAt(x, z);

      if (rng.chance(0.55)) continue; // (a grass tuft: the grass has those now)
      surfaces.addPoint(KIND.GRASS, x, y, z, vary(rng.pick(PETALS), rng));
    }
  }
}
