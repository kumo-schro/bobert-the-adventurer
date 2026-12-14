import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { FOG, SEA } from '../config.js';
import { reliefUniforms } from '../core/relief/ReliefMaterial.js';
import { L } from '../core/relief/layers.js';

/**
 * A calm sea that gently bobs. It follows the camera, so it reaches the horizon wherever you are,
 * even at Tulane or Amberfall far across the sea.
 * Its surface ripples (three layers of baked ripples drifting different ways), and reflects the
 * sky and the sun (more at a glancing angle, like real water), so up close you see down into it
 * and further off it turns into a mirror of the sky.
 */
export class Water extends Entity {
  constructor() {
    super();
    this.swimmer = { value: new THREE.Vector3() };
    this.sunlit = { value: true };
    const material = new THREE.MeshStandardMaterial({
      color: '#12729c',
      transparent: true,
      opacity: 0.6,
      roughness: 0.3,
      metalness: 0,
    });
    material.onBeforeCompile = (shader) => {
      shader.uniforms.tReliefA = reliefUniforms.tReliefA;
      shader.uniforms.uTime = reliefUniforms.uTime;
      shader.uniforms.uSwimmer = this.swimmer;
      const sky = this.sky;
      Object.assign(shader.uniforms, {
        uSunlit: this.sunlit, uSun: sky.sunDirection, uMoon: sky.moonDirection, uDisc: sky.sunColor,
        uGold: sky.gold, uOvercast: sky.overcast, uDaylight: sky.daylight, uSkyTime: sky.skyTime,
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vWaterPos;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWaterPos = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
          precision highp sampler2DArray;
          uniform sampler2DArray tReliefA;
          uniform float uTime;
          uniform vec3 uSwimmer;
          uniform bool uSunlit;
          uniform vec3 uSun, uMoon, uDisc;
          uniform float uGold, uOvercast, uDaylight, uSkyTime;
          varying vec3 vWaterPos;
          vec2 ripple(vec2 p) { return texture(tReliefA, vec3(p, ${L.ripples}.0)).rg * 2.0 - 1.0; }`,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `{
            vec2 p = vWaterPos.xz;
            float dist = length(cameraPosition - vWaterPos);
            vec2 g = ripple(p * 0.11 + vec2(0.021, 0.013) * uTime) * 0.55
                   + ripple(mat2(0.8, -0.6, 0.6, 0.8) * p * 0.29 - vec2(0.017, 0.03) * uTime) * 0.35
                   + ripple(mat2(0.6, 0.8, -0.8, 0.6) * p * 0.83 + vec2(0.05, -0.02) * uTime) * 0.2;
            g *= mix(0.4, 0.08, smoothstep(20.0, 140.0, dist));
            vec3 nW = normalize(vec3(g.x, 1.0, g.y));
            vec3 V = normalize(cameraPosition - vWaterPos);
            float below = step(cameraPosition.y, vWaterPos.y);
            if (below > 0.5) nW = -nW;
            normal = normalize((viewMatrix * vec4(nW, 0.0)).xyz);
            // See into the water looking down, and a mirror at a glancing angle.
            float fres = pow(1.0 - clamp(dot(nW, V), 0.0, 1.0), 4.0);
            diffuseColor.a = mix(diffuseColor.a, 1.0, max(fres, smoothstep(30.0, 200.0, dist) * 0.6));
            // Keep Bobert, submerged enemies and attack marks readable from above.
            if (uSwimmer.z > 0.0 && below < 0.5) {
              float away = distance(vWaterPos.xz, uSwimmer.xy);
              diffuseColor.a *= mix(1., mix(.26, 1., smoothstep(10., 26., away)), uSwimmer.z);
            }
            diffuseColor.rgb *= 1.0 - 0.25 * fres;
          }`,
        )
        // A broken path of sunlight. Stretch the ripples across the bearing
        // of the disc and let them spread out toward the near shore.
        .replace('#include <opaque_fragment>', `
          vec3 ray = vWaterPos - cameraPosition;
          if (uSunlit && ray.y < 0.) {
            vec3 disc = uSun.y >= 0. ? uSun : uMoon;
            vec2 bearing = normalize(disc.xz);
            vec2 across = vec2(bearing.y, -bearing.x);
            vec2 look = ray.xz / max(length(ray.xz), .001);
            float facing = max(0., dot(look, bearing));
            float grazing = pow(1. - abs(normalize(ray).y), 3.);
            float clear = 1. - uOvercast;
            float gold = uGold * clear;
            float low = 1. - smoothstep(.16, .65, disc.y);
            vec3 reflected = mix(vec3(.075,.13,.3), vec3(.09,.54,.73), uDaylight);
            reflected = mix(reflected, vec3(.66,.19,.19), gold);
            outgoingLight = mix(outgoingLight, reflected, grazing * .43);
            if (facing > .84 && low > 0.) {
              vec2 p = vec2(dot(vWaterPos.xz, across), dot(vWaterPos.xz, bearing));
              vec2 wave = ripple(p * vec2(.026,.14) + vec2(.014,.047) * uSkyTime);
              float offset = abs(dot(look, across) + .1 * wave.x);
              float path = 1. - smoothstep(.008,.075 + .125 * (1. - grazing),offset);
              float broken = smoothstep(-.11,.31, wave.y + .11 * sin(p.y * 4. + uSkyTime));
              vec3 tint = mix(uDisc * .52, vec3(1.55,.68,.17), uDaylight);
              float amount = low * clear * smoothstep(.0,.5,grazing) * smoothstep(.0,.075,disc.y);
              outgoingLight += amount * tint * (path * (.22 + 1.5 * broken) + .3 * pow(facing, 34.));
            }
          }
          #include <opaque_fragment>`)
        // the sun's glitter: there, but not a blinding field of sparkles
        .replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directSpecular = min(reflectedLight.directSpecular * 0.25, vec3(0.8));');
    };
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(FOG.far + 150, 64), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.receiveShadow = true;
    this.object3d.add(this.mesh);
  }

  onAdd(game) {
    this.sky = game.sky.uniforms;
    game.water = this;
  }

  update(_dt, game) {
    const p = game.player;
    const { x, y, z } = p.object3d.position;
    this.swimmer.value.set(x, z, p.boat ? 0 : THREE.MathUtils.smoothstep(SEA.level - y, 0, 2));
    this.mesh.position.y = SEA.level + Math.sin(game.elapsed * 0.8) * 0.06;
    this.mesh.position.x = game.camera.position.x;
    this.mesh.position.z = game.camera.position.z;
  }
}
