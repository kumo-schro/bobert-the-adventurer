import { Group } from 'three';
import { mergeParts } from '../models/character.js';
import { part } from './creaturePart.js';

// A bud lets the player pass through, but catches Thornhart's antlers.
// Keep them attached to the encounter for cleanup and arena rematches.
export class ThornBuds {
  constructor(stag) {
    this.stag = stag;
    this.root = new Group();
    stag.object3d.add(this.root);
    for (let i = 0; i < 3; i++) {
      const angle = i * 2 * Math.PI / 3;
      const x = Math.sin(angle) * stag.stats.budDistance;
      const z = Math.cos(angle) * stag.stats.budDistance;
      const bud = new Group();
      const y = stag.game.heightAt(stag.home.x + x, stag.home.z + z);
      bud.position.set(x, y - stag.home.y, z);
      this.root.add(bud);
      part(bud, [.38, 1.35, .38], '#569447', [0, .67, 0]);
      part(bud, [.62, .76, .62], '#ffe49a', [0, 1.58, 0], { emissive: '#ffb648' });
      for (let petal = 0; petal < 6; petal++) {
        const a = petal * Math.PI / 3;
        const flower = part(bud, [.42, .76, .42], '#ff83bb', [.48 * Math.sin(a), 1.39, .48 * Math.cos(a)]);
        flower.rotation.set(.6, a, 0, 'YXZ');
      }
      mergeParts(bud);
    }
  }

  update(dt) {
    const { stag, root } = this;
    const pos = stag.object3d.position;
    root.position.copy(stag.home).sub(pos);
    const move = stag.special;
    const catchRadius = stag.radius + stag.stats.budRadius;
    for (const bud of root.children) {
      const x = root.position.x + bud.position.x, z = root.position.z + bud.position.z;
      const d = Math.hypot(x, z);
      // Bloom in anticipation when the locked charge points at this bud.
      const linedUp = move?.rushTime && !move.released && d <= move.range &&
        x * move.dir.x + z * move.dir.z > 0 && Math.abs(x * move.dir.z - z * move.dir.x) < catchRadius;
      const width = linedUp ? 1 + .55 * Math.sin(move.progress * Math.PI) : 1;
      bud.scale.x = bud.scale.z = width;
      if (move?.rushTime && move.released && d < catchRadius && bud.scale.y > .95) {
        bud.scale.y = .1;
        stag.knockDown();
        stag.game.cameraRig?.shake(.2);
        stag.game.particles.burst(pos.clone().setY(pos.y + 1.6), { count: 26, speed: 5, life: .8, colors: stag.colors });
        stag.game.floatText?.(pos.clone().setY(pos.y + 3), 'Tangled!', 'perfect');
        break;
      } else if (d > catchRadius) {
        bud.scale.y += (1 - bud.scale.y) * (1 - Math.exp(-4 * dt));
      }
    }
  }
}
