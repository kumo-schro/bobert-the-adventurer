import { ActorCollider, colliderAt } from '../core/collision.js';
import { Collectible } from '../entities/Collectible.js';
import { disposeModel } from '../models/character.js';

// Keep each piece beside a landmark, clear of its scenery and on walkable ground.
// Ignore wandering monsters and NPCs so a save always leads back to the same spot.
export function fragmentNear(game, landmark, color, onCollect) {
  const moving = c => c instanceof ActorCollider;
  for (let distance = 3; distance <= 10; distance++) {
    for (let i = 0; i < 12; i++) {
      const x = landmark.x + distance * Math.sin(i * Math.PI / 6);
      const z = landmark.z + distance * Math.cos(i * Math.PI / 6);
      if (!game.isWalkable(x, z, 1)) continue;
      if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dz]) =>
        colliderAt(x + dx, z + dz, game.colliders, moving))) continue;
      const item = game.add(new Collectible({ x, z }, { color }));
      item.onCollect = onCollect;
      item.onRemove = () => disposeModel(item.object3d);
      return item;
    }
  }
  throw new Error(`No walkable spot near ${landmark.x}, ${landmark.z}`);
}
