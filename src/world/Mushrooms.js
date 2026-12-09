import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { GLOW } from '../core/glow.js';
import { createRng } from '../utils/random.js';
import { SEED } from '../config.js';

const CAPS = ['#3fd8ff', '#a66bff', '#3dffaa', '#ff5ac8', '#6b8cff'];

/**
 * Little voxel mushrooms in clusters at the feet of trees, on every island. In the day they're
 * pale pastel caps; at night they glow (bright enough to bloom), each cluster throwing a soft pool
 * of its color on the ground. Add once every island and its trees are built: they find the trees
 * by their colliders.
 */
export class Mushrooms extends Entity {
  onAdd(game) {
    const rng = createRng(SEED + 909);
    const spots = [];
    for (const c of game.colliders) {
      if (c.sound !== 'wood' || c.radius > 1.5 || !rng.chance(0.4)) continue;
      const color = new THREE.Color(rng.pick(CAPS));
      const count = rng.int(2, 4);
      const a0 = rng.range(0, Math.PI * 2);
      const cluster = [];
      for (let i = 0; i < count; i++) {
        const a = a0 + rng.range(-0.8, 0.8);
        const d = c.radius + rng.range(0.45, 1.3);
        const x = c.x + Math.cos(a) * d;
        const z = c.z + Math.sin(a) * d;
        if (!game.isWalkable(x, z, 0.5) || game.isReserved(x, z)) continue;
        cluster.push({ x, z, y: game.heightAt(x, z), size: rng.range(0.7, 1.35), turn: rng.range(0, Math.PI / 2) });
      }
      if (cluster.length) spots.push({ color, cluster });
    }
    const total = spots.reduce((n, s) => n + s.cluster.length, 0);
    if (!total) return;

    const stem = new THREE.BoxGeometry(0.12, 0.26, 0.12).translate(0, 0.13, 0);
    const cap = new THREE.BoxGeometry(0.38, 0.13, 0.38).translate(0, 0.3, 0);
    const top = new THREE.BoxGeometry(0.22, 0.08, 0.22).translate(0, 0.4, 0);
    const capGeometry = mergeBoxes(cap, top);
    const stems = new THREE.InstancedMesh(stem, glowingLambert('#efe6d6', 0.12), total);
    const caps = new THREE.InstancedMesh(capGeometry, glowingLambert('#ffffff', 2.6), total);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const s = new THREE.Vector3();
    const p = new THREE.Vector3();
    const pastel = new THREE.Color();
    let k = 0;
    for (const spot of spots) {
      for (const mush of spot.cluster) {
        q.setFromAxisAngle(_up, mush.turn);
        m.compose(p.set(mush.x, mush.y, mush.z), q, s.setScalar(mush.size));
        stems.setMatrixAt(k, m);
        caps.setMatrixAt(k, m);
        stems.setColorAt(k, spot.color);
        caps.setColorAt(k, pastel.copy(spot.color));
        k++;
      }
    }
    for (const mesh of [stems, caps]) {
      mesh.castShadow = false;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      this.object3d.add(mesh);
    }

    // A pool of colored light on the ground around each cluster.
    const pool = new THREE.PlaneGeometry(4, 4).rotateX(-Math.PI / 2);
    const pools = new THREE.InstancedMesh(pool, poolMaterial(), spots.length);
    spots.forEach((spot, i) => {
      const c = spot.cluster[0];
      pools.setMatrixAt(i, m.makeTranslation(c.x, c.y + 0.03, c.z));
      pools.setColorAt(i, spot.color);
    });
    pools.computeBoundingSphere();
    pools.renderOrder = 1;
    this.pools = pools;
    this.object3d.add(pools);
  }

  update() {
    if (this.pools) this.pools.visible = GLOW.night.value > 0.01;
  }
}

const _up = new THREE.Vector3(0, 1, 0);

function mergeBoxes(...geometries) {
  const positions = [];
  const normals = [];
  const indices = [];
  let offset = 0;
  for (const g of geometries) {
    positions.push(...g.attributes.position.array);
    normals.push(...g.attributes.normal.array);
    for (const i of g.index.array) indices.push(i + offset);
    offset += g.attributes.position.count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setIndex(indices);
  return geometry;
}

/**
 * Lambert, lit as usual, plus a glow in the instance's color that comes on at night: `strength`
 * at full night (the stems glow a little, the caps a lot). In the day the caps are pale pastels.
 */
function glowingLambert(color, strength) {
  const material = new THREE.MeshLambertMaterial({ color });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.glowNight = GLOW.night;
    shader.uniforms.glowTime = GLOW.time;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float glowNight;\nuniform float glowTime;')
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0), ${strength > 1 ? '0.45' : '0.75'}); // pastel in the day`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        totalEmissiveRadiance += vColor.rgb * ${strength.toFixed(2)} * glowNight * (0.85 + 0.15 * sin(glowTime * 1.3 + vViewPosition.x));`,
      );
  };
  material.customProgramCacheKey = () => `mushroom-${strength}`;
  return material;
}

function poolMaterial() {
  return new THREE.ShaderMaterial({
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
        float a = exp(-r * r * 4.0) * (1.0 - smoothstep(0.75, 1.0, r));
        gl_FragColor = vec4(vColor * a * night * 0.5, 1.0);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}
