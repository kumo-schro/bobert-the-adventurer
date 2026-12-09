import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { FOG, SEA, SKY } from '../config.js';
import { surfaces } from './lush/surfaces.js';

// The water knows how deep it is from a map of the ground under it (SIZE x SIZE blocks round the
// camera, made from what the blocks told lush/surfaces.js), redrawn when the camera has moved on.
const SIZE = 256;
const STEP = 32; // the map moves in steps this big

/**
 * A calm sea that gently bobs. It follows the camera, so it reaches the horizon wherever you are,
 * even at Tulane or Amberfall far across the sea. Clear turquoise in the shallows over the sand,
 * deep blue further out, with lacy foam round every block on the shore, little waves that catch
 * the sky and glints of sun.
 */
export class Water extends Entity {
  constructor() {
    super();
    const data = new Uint16Array(SIZE * SIZE * 2);
    this.map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGFormat, THREE.HalfFloatType);
    this.map.magFilter = this.map.minFilter = THREE.LinearFilter;
    this.origin = new THREE.Vector2(1e9, 1e9);
    this.mapVersion = -1;
    const material = new THREE.ShaderMaterial({
      transparent: true,
      fog: true,
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          uSeabed: { value: null },
          uOrigin: { value: new THREE.Vector2() },
          uTime: { value: 0 },
          uSunDir: { value: SKY.sunDirection.clone() },
          uSunColor: { value: new THREE.Color('#fff3dc') },
          uSkyTop: { value: new THREE.Color(SKY.top) },
          uSkyHorizon: { value: new THREE.Color(SKY.horizon) },
          uDaylight: { value: 1 },
        },
      ]),
      vertexShader: /* glsl */ `
        #include <common>
        #include <fog_pars_vertex>
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          vec4 mvPosition = viewMatrix * world;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <fog_pars_fragment>
        uniform sampler2D uSeabed;
        uniform vec2 uOrigin;
        uniform float uTime;
        uniform vec3 uSunDir;
        uniform vec3 uSunColor;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyHorizon;
        uniform float uDaylight;
        varying vec3 vWorld;
        float wHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
        float wNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(wHash(i), wHash(i + vec2(1, 0)), f.x), mix(wHash(i + vec2(0, 1)), wHash(i + vec2(1, 1)), f.x), f.y); }
        float waves(vec2 p) {
          return wNoise(p * 0.45 + vec2(uTime * 0.18, uTime * 0.11)) * 0.5
               + wNoise(p * 1.1 - vec2(uTime * 0.21, -uTime * 0.16)) * 0.3
               + wNoise(p * 2.6 + vec2(-uTime * 0.35, uTime * 0.27)) * 0.2;
        }
        void main() {
          vec2 p = vWorld.xz;
          vec3 toCam = cameraPosition - vWorld;
          float dist = length(toCam);
          vec3 V = toCam / dist;
          // Little waves (calmer far away, so the sea doesn't shimmer).
          float e = 0.08;
          float h0 = waves(p);
          vec2 g = vec2(waves(p + vec2(e, 0.0)) - h0, waves(p + vec2(0.0, e)) - h0) / e;
          g *= mix(0.26, 0.03, smoothstep(12.0, 90.0, dist));
          vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
          if (!gl_FrontFacing) n = -n; // (seen from under the waves)

          // How deep it is here, and how far to the nearest block of land.
          vec2 uv = (p - uOrigin) / ${SIZE}.0;
          vec2 sea = texture2D(uSeabed, uv).rg;
          float inside = step(0.0, uv.x) * step(uv.x, 1.0) * step(0.0, uv.y) * step(uv.y, 1.0);
          float floorY = mix(${SEA.floor.toFixed(1)}, sea.r, inside);
          float depth = max(vWorld.y - floorY, 0.0);
          float shore = mix(9.0, sea.g, inside);
          // Exact distance to the blocks of land next door (for a crisp ring of foam round each).
          vec2 cell = floor(p);
          float dBlock = 9.0;
          if (shore < 2.5 && inside > 0.5) {
            for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
              vec2 c = cell + vec2(float(i), float(j));
              float top = texelFetch(uSeabed, ivec2(c - uOrigin), 0).r;
              if (top > vWorld.y - 0.02) { vec2 q = abs(p - (c + 0.5)) - 0.5; dBlock = min(dBlock, length(max(q, 0.0))); }
            }
          }

          float fres = 0.03 + 0.97 * pow(1.0 - max(dot(n, V), 0.0), 5.0);
          vec3 R = reflect(-V, n);
          vec3 sky = mix(uSkyHorizon, uSkyTop, pow(clamp(R.y, 0.0, 1.0), 0.6));
          float sd = max(dot(R, normalize(uSunDir)), 0.0);
          vec3 spec = uSunColor * (pow(sd, 600.0) * 1.3 + pow(sd, 60.0) * 0.12) * uDaylight * mix(1.0, 0.35, smoothstep(15.0, 80.0, dist));
          vec3 shallow = vec3(0.24, 0.80, 0.78);
          vec3 mid = vec3(0.05, 0.50, 0.70);
          vec3 deep = vec3(0.02, 0.24, 0.50);
          vec3 body = mix(shallow, mid, smoothstep(0.0, 1.6, depth));
          body = mix(body, deep, smoothstep(1.5, 7.0, depth));
          body *= mix(0.28, 1.0, uDaylight);
          vec3 col = mix(body, sky, fres * 0.75) + spec;
          float alpha = mix(0.38, 0.86, smoothstep(0.0, 1.2, depth));
          alpha = mix(alpha, 0.97, smoothstep(2.0, 8.0, depth));
          alpha = max(alpha, clamp(fres * 0.8 + length(spec) * 0.3, 0.0, 1.0));

          // Foam: a lacy ring round the shore blocks that pulses in and out.
          float wob = wNoise(p * 2.3 + uTime * 0.15) * 0.6 + wNoise(p * 6.0 - uTime * 0.2) * 0.4;
          float ring = smoothstep(0.26, 0.0, dBlock + (wob - 0.5) * 0.22) * 0.85;
          float lace = smoothstep(0.48, 0.78, wob) * smoothstep(1.6, 0.15, shore) * (0.55 + 0.45 * sin(shore * 9.0 - uTime * 1.6));
          float foam = clamp(ring * smoothstep(0.2, 0.5, wob + ring * 0.4) + lace * 0.5, 0.0, 1.0) * step(dist, 140.0);
          col = mix(col, vec3(1.0, 0.99, 0.95) * mix(0.35, 1.0, uDaylight), foam);
          alpha = max(alpha, foam);
          gl_FragColor = vec4(col, alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
          #include <fog_fragment>
        }`,
    });
    material.uniforms.uSeabed.value = this.map;
    this.uniforms = material.uniforms;
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(FOG.far + 150, 64), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.receiveShadow = true;
    this.mesh.onBeforeRender = (renderer, scene, camera) => this.refresh(camera);
    this.object3d.add(this.mesh);
  }

  onAdd(game) {
    this.game = game;
    game.water = this;
  }

  update(_dt, game) {
    this.mesh.position.y = -0.4 + Math.sin(game.elapsed * 0.8) * 0.06;
    this.mesh.position.x = game.camera.position.x;
    this.mesh.position.z = game.camera.position.z;
  }

  /** Before drawing: the sky's and sun's colors, and the depth map if the camera has moved on. */
  refresh(camera) {
    const game = this.game;
    const u = this.uniforms;
    u.uTime.value = game.elapsed;
    if (game.sky) {
      u.uSkyTop.value.copy(game.sky.uniforms.middleColor.value).lerp(game.sky.uniforms.topColor.value, 0.4);
      u.uSkyHorizon.value.copy(game.sky.uniforms.horizonColor.value);
    }
    if (game.lighting) {
      u.uSunColor.value.copy(game.lighting.sun.color).multiplyScalar(Math.min(1.4, game.lighting.sun.intensity / 2));
      u.uSunDir.value.copy(game.lighting.sun.position).sub(game.lighting.sun.target.position).normalize();
    }
    u.uDaylight.value = game.dayNight?.daylight ?? 1;
    const ox = Math.floor((camera.position.x - SIZE / 2) / STEP) * STEP;
    const oz = Math.floor((camera.position.z - SIZE / 2) / STEP) * STEP;
    if (ox !== this.origin.x || oz !== this.origin.y || this.mapVersion !== surfaces.version) {
      this.origin.set(ox, oz);
      this.mapVersion = surfaces.version;
      this.drawMap(ox, oz);
    }
    u.uOrigin.value.copy(this.origin);
  }

  /** Ground height under each block of sea (R), and how far it is to dry land (G). */
  drawMap(ox, oz) {
    const n = SIZE * SIZE;
    const height = new Float32Array(n);
    const dist = new Float32Array(n);
    const level = SEA.level - 0.1;
    for (let iz = 0; iz < SIZE; iz++) {
      for (let ix = 0; ix < SIZE; ix++) {
        const h = surfaces.surfAt(ox + ix + 0.5, oz + iz + 0.5);
        const i = ix + iz * SIZE;
        height[i] = h === -Infinity ? SEA.floor : Math.max(h, SEA.floor);
        dist[i] = height[i] > level ? 0 : 1e4;
      }
    }
    // How far to land (a two-pass chamfer distance), minus half a block (to the block's edge).
    const D = Math.SQRT2;
    for (let iz = 0; iz < SIZE; iz++) {
      for (let ix = 0; ix < SIZE; ix++) {
        const i = ix + iz * SIZE;
        let d = dist[i];
        if (ix > 0) d = Math.min(d, dist[i - 1] + 1);
        if (iz > 0) {
          d = Math.min(d, dist[i - SIZE] + 1);
          if (ix > 0) d = Math.min(d, dist[i - SIZE - 1] + D);
          if (ix < SIZE - 1) d = Math.min(d, dist[i - SIZE + 1] + D);
        }
        dist[i] = d;
      }
    }
    for (let iz = SIZE - 1; iz >= 0; iz--) {
      for (let ix = SIZE - 1; ix >= 0; ix--) {
        const i = ix + iz * SIZE;
        let d = dist[i];
        if (ix < SIZE - 1) d = Math.min(d, dist[i + 1] + 1);
        if (iz < SIZE - 1) {
          d = Math.min(d, dist[i + SIZE] + 1);
          if (ix < SIZE - 1) d = Math.min(d, dist[i + SIZE + 1] + D);
          if (ix > 0) d = Math.min(d, dist[i + SIZE - 1] + D);
        }
        dist[i] = d;
      }
    }
    const data = this.map.image.data;
    for (let i = 0; i < n; i++) {
      data[i * 2] = THREE.DataUtils.toHalfFloat(height[i]);
      data[i * 2 + 1] = THREE.DataUtils.toHalfFloat(Math.min(9, Math.max(0, dist[i] - 0.5)));
    }
    this.map.needsUpdate = true;
  }
}

