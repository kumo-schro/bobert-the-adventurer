import * as THREE from 'three';

// Three still visits every descendant of a hidden group during the matrix pass.
// A visible group recomputes its world matrix (and its children) on the next draw.
// Explicit position queries use updateWorldMatrix and still work while hidden.
class EntityRoot extends THREE.Group {
  updateMatrixWorld(force) {
    if (this.visible) super.updateMatrixWorld(force);
  }
}

/**
 * Base class for everything in the game world.
 *
 * Subclasses put their visuals inside `this.object3d` and can override:
 *   onAdd(game)       - called once when added via game.add()
 *   update(dt, game)  - called every frame (dt is seconds since last frame)
 *   onRemove(game)    - called when removed via game.remove()
 */
export class Entity {
  constructor() {
    this.object3d = new EntityRoot();
  }

  onAdd(_game) {}

  update(_dt, _game) {}

  onRemove(_game) {}
}
