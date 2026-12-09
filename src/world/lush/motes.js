// Little specks drifting in the air round the camera: pollen glinting in the sun by day,
// fireflies blinking at night, and on the fire island, embers rising from the ground.
import * as THREE from 'three';
import { lush } from './uniforms.js';

const COUNT = 700;
const BOX = new THREE.Vector3(40, 9, 40); // they fill a box this big round where you're looking

export function createMotes() {
  const base = new Float32Array(COUNT * 4);
  for (let i = 0; i < COUNT; i++) base.set([Math.random(), Math.random(), Math.random(), Math.random()], i * 4);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(COUNT * 3), 3));
  g.setAttribute('aSeed', new THREE.Float32BufferAttribute(base, 4));
  const uniforms = {
    uTime: lush.time,
    uCenter: { value: new THREE.Vector3() },
    uBox: { value: BOX },
    uNight: { value: 0 },
    uFire: { value: 0 },
    uAmount: { value: 1 },
  };
  const m = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      uniform float uTime, uNight, uFire, uAmount;
      uniform vec3 uCenter, uBox;
      attribute vec4 aSeed;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float t = uTime;
        vec3 drift = vec3(sin(t * 0.3 + aSeed.w * 20.0) * 0.6, mix(0.05, 1.4 + aSeed.w, uFire), cos(t * 0.23 + aSeed.w * 13.0) * 0.6) * t * mix(0.25, 1.0, uFire);
        vec3 p = mod(aSeed.xyz * uBox + drift - uCenter + uBox * 0.5, uBox) + uCenter - uBox * 0.5;
        p.x += sin(t * 1.3 + aSeed.y * 30.0) * 0.15;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float near = smoothstep(0.5, 3.0, -mv.z) * smoothstep(34.0, 18.0, -mv.z);
        // fade in and out at the top and bottom of the box, so nothing pops
        float edge = smoothstep(0.0, 0.15, (p.y - uCenter.y + uBox.y * 0.5) / uBox.y) * smoothstep(1.0, 0.7, (p.y - uCenter.y + uBox.y * 0.5) / uBox.y);
        float blink = mix(0.55 + 0.45 * sin(t * 2.0 + aSeed.w * 40.0), smoothstep(0.6, 1.0, sin(t * 1.7 + aSeed.w * 50.0)), uNight * (1.0 - uFire));
        vec3 pollen = vec3(1.0, 0.93, 0.7) * 0.7;
        vec3 firefly = vec3(0.75, 1.0, 0.35) * 1.6;
        vec3 ember = mix(vec3(1.0, 0.45, 0.1), vec3(1.0, 0.8, 0.3), aSeed.y) * 1.8;
        vColor = mix(mix(pollen, firefly, uNight), ember, uFire);
        // fewer by day (pollen), more embers, a good handful of fireflies
        float keep = step(aSeed.w, mix(mix(0.35, 0.6, uNight), 1.0, uFire) * uAmount);
        vAlpha = near * edge * blink * keep;
        gl_PointSize = clamp(mix(70.0, 110.0, uFire) / -mv.z, 1.5, 6.0) * keep;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;
        if (a < 0.01) discard;
        gl_FragColor = vec4(vColor * a, a);
      }`,
  });
  const points = new THREE.Points(g, m);
  points.frustumCulled = false;
  points.renderOrder = 5;
  points.userData.uniforms = uniforms;
  return points;
}
