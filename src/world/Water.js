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
    const material = new THREE.MeshLambertMaterial({
      color: '#3cc6ea',
      transparent: true,
      opacity: 0.82,
    });
    // Little-voxel ripples: the sea is drawn in cells an eighth of a block wide, each a shade
    // lighter or darker as slow waves pass, with now and then a sparkle (see core/micro.js).
    material.userData.micro = { kind: 'off' };
    this.time = { value: 0 };
    material.onBeforeCompile = (shader) => {
      shader.uniforms.waterTime = this.time;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
        .replace('#include <project_vertex>', '#include <project_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float waterTime;\nvarying vec3 vWaterPos;')
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          {
            vec2 cell = floor(vWaterPos.xz * 4.0);
            vec2 p = (cell + 0.5) / 4.0;
            float t = waterTime;
            float wave = sin(p.x * 0.9 + p.y * 0.35 + t * 1.3) + sin(p.y * 1.25 - p.x * 0.4 - t * 1.05) * 0.8 + sin((p.x + p.y) * 2.7 + t * 2.1) * 0.35;
            float band = floor(wave * 1.5 + 0.5) / 1.5; // a few steps, like stacked little voxels
            float far = smoothstep(25.0, 90.0, distance(vWaterPos, cameraPosition));
            diffuseColor.rgb *= 1.0 + band * 0.045 * (1.0 - far);
            float h = fract(sin(dot(cell, vec2(12.9898, 78.233)) + floor(t * 1.5) * 0.731) * 43758.5453);
            if (wave > 1.5 && h > 0.86) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), 0.55 * (1.0 - far)); // sparkle
          }`,
        );
    };
    material.customProgramCacheKey = () => 'micro-water';
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(FOG.far + 150, 64), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.receiveShadow = true;
    this.object3d.add(this.mesh);
  }

  update(_dt, game) {
    this.time.value = game.elapsed;
    this.mesh.position.y = -0.4 + Math.sin(game.elapsed * 0.8) * 0.06;
    this.mesh.position.x = game.camera.position.x;
    this.mesh.position.z = game.camera.position.z;
  }
}
