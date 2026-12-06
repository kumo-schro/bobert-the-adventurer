import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { FOG } from '../config.js';

/**
 * A calm sea that gently bobs. It follows the camera (it's one flat color), so it reaches the
 * horizon wherever you are, even at Tulane or the Isle of Paths far across the sea.
 */
export class Water extends Entity {
  constructor() {
    super();
    const material = new THREE.MeshLambertMaterial({
      color: '#3cc6ea',
      transparent: true,
      opacity: 0.82,
    });
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(FOG.far + 150, 64), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.receiveShadow = true;
    this.object3d.add(this.mesh);
  }

  update(_dt, game) {
    this.mesh.position.y = -0.4 + Math.sin(game.elapsed * 0.8) * 0.06;
    this.mesh.position.x = game.camera.position.x;
    this.mesh.position.z = game.camera.position.z;
  }
}
