import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { GLOW } from '../core/glow.js';

const COUNT = 3000;
const TILE = 96; // the fireflies fill a square this wide around you, wrapping round as you move
const MAP = 64; // the ground's height under that square, in a MAP x MAP texture

/**
 * Thousands of fireflies drifting over the land at dusk and at night, all moved by the graphics
 * card: they live in a square that follows you (wrapping round, so there are always fireflies
 * wherever you go, on every island), and sit on a little map of the ground's height that's
 * redrawn as you move. Over the sea there are only a few.
 */
export class Fireflies extends Entity {
  constructor() {
    super();
    const base = new Float32Array(COUNT * 4); // x, z inside the tile, height above the ground, size
    const look = new Float32Array(COUNT * 4); // color, and a random phase
    const palette = ['#fff27a', '#d4ff6a', '#7affd9', '#ffd27a', '#b8ffef'].map((c) => new THREE.Color(c));
    for (let i = 0; i < COUNT; i++) {
      base.set([Math.random() * TILE, Math.random() * TILE, 0.3 + Math.pow(Math.random(), 1.8) * 5, 0.05 + Math.pow(Math.random(), 4) * 0.12], i * 4);
      const c = palette[Math.floor(Math.random() * palette.length)];
      look.set([c.r, c.g, c.b, Math.random()], i * 4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3)); // (unused: placed in the shader)
    geometry.setAttribute('base', new THREE.BufferAttribute(base, 4));
    geometry.setAttribute('look', new THREE.BufferAttribute(look, 4));

    this.heights = new Float32Array(MAP * MAP * 4);
    this.heightMap = new THREE.DataTexture(this.heights, MAP, MAP, THREE.RGBAFormat, THREE.FloatType);
    this.heightMap.magFilter = this.heightMap.minFilter = THREE.NearestFilter;
    this.mapOrigin = new THREE.Vector2(1e9, 1e9);

    this.material = new THREE.ShaderMaterial({
      uniforms: {
        night: GLOW.night,
        time: GLOW.time,
        center: { value: new THREE.Vector2() },
        mapOrigin: { value: this.mapOrigin },
        heightMap: { value: this.heightMap },
        scale: { value: 500 },
      },
      vertexShader: /* glsl */ `
        attribute vec4 base;
        attribute vec4 look;
        uniform float night;
        uniform float time;
        uniform vec2 center;
        uniform vec2 mapOrigin;
        uniform sampler2D heightMap;
        uniform float scale;
        varying vec3 vColor;
        void main() {
          float phase = look.w * 6.2831;
          // Where it is in the square around you (wrapping), and a lazy wander.
          vec2 xz = center + mod(base.xy - center + ${TILE / 2}.0, ${TILE}.0) - ${TILE / 2}.0;
          xz += vec2(sin(time * 0.31 + phase * 3.0), cos(time * 0.27 + phase * 5.0)) * 1.2;
          vec4 ground = texture2D(heightMap, (xz - mapOrigin) / ${TILE}.0);
          float y = ground.r + base.z + sin(time * 0.6 + phase * 7.0) * 0.35;
          vec4 mv = viewMatrix * vec4(xz.x, y, xz.y, 1.0);
          gl_Position = projectionMatrix * mv;
          // Each one glows on and off now and then.
          float blink = smoothstep(-0.2, 0.9, sin(time * (0.7 + look.w) + phase * 11.0));
          float overSea = mix(0.12, 1.0, ground.g);
          float near = smoothstep(0.6, 2.0, -mv.z); // none right in front of the lens
          float edge = 1.0 - smoothstep(${TILE / 2 - 10}.0, ${TILE / 2}.0, max(abs(xz.x - center.x), abs(xz.y - center.y)));
          vColor = look.rgb * (1.6 + 2.6 * blink) * night * overSea * near * edge;
          gl_PointSize = clamp(base.w * scale / -mv.z, 2.0, 22.0);
          if (vColor.r + vColor.g < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); // off: skip it
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vColor;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float r = length(d) * 2.0;
          if (r > 1.0) discard;
          float a = exp(-r * r * 7.0) + 0.7 * exp(-r * r * 40.0);
          gl_FragColor = vec4(vColor * a, 1.0);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, this.material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 2;
    this.object3d.add(this.points);
  }

  /** Redraws the map of the ground's height around (x, z). */
  mapGround(game, x, z) {
    const step = TILE / MAP;
    this.mapOrigin.set(Math.floor((x - TILE / 2) / step) * step, Math.floor((z - TILE / 2) / step) * step);
    for (let j = 0; j < MAP; j++) {
      for (let i = 0; i < MAP; i++) {
        const wx = this.mapOrigin.x + (i + 0.5) * step;
        const wz = this.mapOrigin.y + (j + 0.5) * step;
        const land = game.isWalkable(wx, wz);
        const o = (j * MAP + i) * 4;
        this.heights[o] = land ? game.heightAt(wx, wz) : -0.2;
        this.heights[o + 1] = land ? 1 : 0;
      }
    }
    this.heightMap.needsUpdate = true;
  }

  update(_dt, game) {
    const p = game.player?.object3d.position;
    const mode = game.underwater?.mode ?? 'normal';
    const show = !!p && GLOW.night.value > 0.01 && mode === 'normal' && p.y < 40;
    this.points.visible = show;
    if (!show) return;
    const u = this.material.uniforms;
    u.center.value.set(p.x, p.z);
    // Keep the height map centered on you (redrawn when you've moved a fair way).
    if (Math.abs(p.x - (this.mapOrigin.x + TILE / 2)) > 12 || Math.abs(p.z - (this.mapOrigin.y + TILE / 2)) > 12) this.mapGround(game, p.x, p.z);
    u.scale.value = game.renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(game.camera.fov / 2)));
  }
}
