import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { GLOW, GLOW_SPOTS } from '../core/glow.js';

// How many lanterns near you shine real light at night (real lights cost on every pixel, so only a
// few: the rest of the lanterns make do with a pool of light painted on the ground).
const REAL_LIGHTS = 4;
const POOL_RADIUS = 3.2;

const _v = new THREE.Vector3();

/**
 * The lights of the night:
 *  - a little wisp of light that floats by Bobert after dark, so he and whatever he's fighting are
 *    always easy to see (a real light),
 *  - real light from the few lanterns and lamps nearest to you, falling on the blocks around them,
 *  - a soft pool of warm light on the ground under every lantern (cheap: one instanced mesh).
 * The lights are always there (just off in the day): changing how many lights there are would make
 * every material rebuild its shaders.
 */
export class NightLights extends Entity {
  constructor() {
    super();
    this.lights = [];
    for (let i = 0; i < REAL_LIGHTS; i++) {
      const light = new THREE.PointLight('#ffb347', 0, 11, 1.6);
      this.lights.push(light);
      this.object3d.add(light);
    }
    // Bobert's wisp: a soft light and a tiny glowing ball.
    this.wisp = new THREE.PointLight('#cfe6ff', 0, 12, 1.4);
    this.wispBall = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.09, 1),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff4c8').multiplyScalar(6), toneMapped: false }),
    );
    this.object3d.add(this.wisp, this.wispBall);
    this.nearest = [];
    this.sortTimer = 0;
    this.pools = null;
  }

  onAdd(game) {
    game.nightLights = this;
  }

  /** The pools of light under the lanterns (made once the world, and so its lanterns, is built). */
  buildPools(game) {
    const geometry = new THREE.PlaneGeometry(POOL_RADIUS * 2, POOL_RADIUS * 2);
    geometry.rotateX(-Math.PI / 2);
    const material = new THREE.ShaderMaterial({
      uniforms: { night: GLOW.night },
      vertexShader: /* glsl */ `
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          vUv = uv * 2.0 - 1.0;
          vColor = instanceColor;
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float night;
        varying vec2 vUv;
        varying vec3 vColor;
        void main() {
          float r = length(vUv);
          float a = exp(-r * r * 3.5) * (1.0 - smoothstep(0.8, 1.0, r));
          gl_FragColor = vec4(vColor * a * night * 0.55, 1.0);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const pools = new THREE.InstancedMesh(geometry, material, Math.max(1, GLOW_SPOTS.length));
    const m = new THREE.Matrix4();
    GLOW_SPOTS.forEach((s, i) => {
      s.ground = game.heightAt(s.x, s.z);
      m.makeTranslation(s.x, s.ground + 0.04, s.z);
      pools.setMatrixAt(i, m);
      pools.setColorAt(i, s.color);
    });
    pools.count = GLOW_SPOTS.length;
    pools.computeBoundingSphere();
    pools.renderOrder = 1;
    this.pools = pools;
    this.object3d.add(pools);
  }

  update(dt, game) {
    if (!this.pools && GLOW_SPOTS.length && game.player) this.buildPools(game);
    const night = GLOW.night.value;
    const player = game.player?.object3d.position;
    if (this.pools) this.pools.visible = night > 0.01;
    if (!player) return;

    // The nearest lanterns get the real lights (sorted now and then, not every frame).
    this.sortTimer -= dt;
    if (this.sortTimer <= 0 && night > 0.01) {
      this.sortTimer = 0.5;
      this.nearest = GLOW_SPOTS.map((s) => ({ s, d: (s.x - player.x) ** 2 + (s.z - player.z) ** 2 }))
        .filter((e) => e.d < 45 * 45)
        .sort((a, b) => a.d - b.d)
        .slice(0, REAL_LIGHTS)
        .map((e) => e.s);
    }
    this.lights.forEach((light, i) => {
      const s = night > 0.01 ? this.nearest[i] : null;
      light.intensity = s ? 9 * night : 0;
      if (s) {
        light.position.set(s.x, s.y + 0.3, s.z);
        light.color.copy(s.color);
      }
    });

    // The wisp bobs about above Bobert's shoulder.
    const t = game.elapsed;
    _v.set(Math.sin(t * 0.9) * 0.9, 2.6 + Math.sin(t * 1.7) * 0.25, Math.cos(t * 0.7) * 0.9);
    this.wisp.position.copy(player).add(_v);
    this.wispBall.position.copy(this.wisp.position);
    this.wisp.intensity = 7 * night;
    const shown = night > 0.05 && !game.player.dead;
    this.wispBall.visible = shown;
    this.wispBall.scale.setScalar(0.8 + Math.sin(t * 5) * 0.15);
  }
}
