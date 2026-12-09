import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { FOG } from '../config.js';

/**
 * A calm sea that gently bobs. It follows the camera (it's one flat color), so it reaches the
 * horizon wherever you are, even at Tulane or Amberfall far across the sea.
 */
export class Water extends Entity {
  constructor() {
    super();
    // Mostly see-through (so you can see Bobert when he swims), without writing depth: what's
    // under it stays in the depth buffer for the comic look's flat bands by depth and the shore
    // line (see core/ComicInk.js), and it leaves the ink info of what's under it alone
    // (INK_UNDER), so swimmers keep their outlines.
    const material = new THREE.MeshLambertMaterial({ color: '#2aa7e6', transparent: true, opacity: 0.86 });
    material.depthWrite = false;
    material.defines = { INK_WEIGHT: '0.0', INK_UNDER: '' };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(FOG.far + 150, 64), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.receiveShadow = true;
    this.mesh.renderOrder = -1; // first of the see-through things, so splashes and glows show on top of it
    this.object3d.add(this.mesh);
  }

  onAdd(game) {
    game.water = this;
  }

  update(_dt, game) {
    this.mesh.position.y = -0.4 + Math.sin(game.elapsed * 0.8) * 0.06;
    this.mesh.position.x = game.camera.position.x;
    this.mesh.position.z = game.camera.position.z;
  }
}
