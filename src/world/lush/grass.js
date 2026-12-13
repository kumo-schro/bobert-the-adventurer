// The grass: thousands of blades per patch in one instanced draw. Each blade has its own spot,
// turn, height, width, lean and color; the vertex shader bends it into a curve, sways it in the
// wind (waves rolling across the field), pushes it aside round anyone standing in it, and thins
// the field out with distance (fewer, wider blades) until it melts into the ground's own color.
import * as THREE from 'three';
import { bladeGeometry } from './shapes.js';
import { lush, PUSHERS, TRANSLUCENT_LAMBERT, WIND_GLSL } from './materials.js';

const blade = bladeGeometry(3);

/** How much of the grass is drawn at a distance d from the camera (the shader has the same). */
export function grassFraction(d, far) {
  const near = far * 0.3;
  const f = d < near ? 1 : Math.pow(near / d, 1.6);
  const edge = Math.min(1, Math.max(0, (far - d) / (far * 0.2)));
  return f * edge;
}

export const grassMaterial = (() => {
  const m = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTransl = { value: 0.75 };
    sh.uniforms.uTime = lush.time;
    sh.uniforms.uWindDir = lush.windDir;
    sh.uniforms.uWindStrength = lush.windStrength;
    sh.uniforms.uPush = lush.push;
    sh.uniforms.uFar = lush.grassFar;
    sh.uniforms.uDensity = lush.grassDensity;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${WIND_GLSL}
uniform vec4 uPush[${PUSHERS}];
uniform float uFar;
uniform float uDensity;
attribute vec3 iPos;
attribute vec4 iShape; // yaw, height, width, rank
attribute vec3 iLean;  // lean x, z, and how much it can bend (1 grass, 0.3 stiff tufts)
attribute vec3 iColor;
varying float vT;
varying vec3 vBladeColor;`,
      )
      .replace(
        '#include <beginnormal_vertex>',
        `
  float t = position.y;
  vec3 root = iPos;
  float h = iShape.y * 2.0;
  float w = iShape.z;
  // Fewer (but wider) blades further away, then none.
  float dist = distance(cameraPosition, root);
  float nearD = uFar * 0.3;
  float frac = dist < nearD ? 1.0 : pow(nearD / dist, 1.6);
  frac *= uDensity * clamp((uFar - dist) / (uFar * 0.2), 0.0, 1.0);
  float show = clamp((frac - iShape.w) / 0.12, 0.0, 1.0);
  h *= show;
  w *= mix(1.0, 2.4, 1.0 - frac) * step(0.001, show);
  // Lean: its own, plus the wind, plus anyone standing nearby pushing it aside.
  vec2 lean = iLean.xy * 2.0;
  float gust = lushGust(root.xz);
  float flick = sin(uTime * 3.3 + iShape.w * 61.0 + root.x * 1.3) * 0.5 + 0.5;
  lean += uWindDir * (0.12 + 0.42 * gust + 0.1 * flick * gust) * uWindStrength * iLean.z;
  for (int i = 0; i < ${PUSHERS}; i++) {
    vec4 p = uPush[i];
    if (p.w <= 0.0) break;
    vec2 d = root.xz - p.xz;
    if (dot(d, d) > 1.5625 * p.w * p.w) continue;
    float l = length(d);
    float k = (1.0 - smoothstep(p.w * 0.5, p.w * 1.25, l)) * step(abs(root.y - p.y), 1.2);
    lean += d / max(l, 0.05) * k * 1.4;
    h *= 1.0 - 0.55 * k;
  }
  float l2 = min(dot(lean, lean), 1.6);
  float yaw = iShape.x * 6.2831853;
  vec2 fy = vec2(cos(yaw), sin(yaw));
  vec3 across = vec3(-fy.y, 0.0, fy.x);
  vec3 leanV = vec3(lean.x, 0.0, lean.y);
  vec3 bladeP = root + across * position.x * w + vec3(0.0, t * h * (1.0 - 0.42 * l2 * t), 0.0) + leanV * h * t * t;
  vec3 tang = normalize(vec3(0.0, h * (1.0 - 0.84 * l2 * t), 0.0) + leanV * h * 2.0 * t + vec3(0.0, 0.0001, 0.0));
  vec3 objectNormal = normalize(cross(across, tang));
  if (dot(objectNormal, cameraPosition - bladeP) < 0.0) objectNormal = -objectNormal;
  objectNormal = normalize(objectNormal + across * position.x * 0.8 + vec3(0.0, 0.9, 0.0));
  vT = t;
  vBladeColor = iColor;`,
      )
      .replace('#include <begin_vertex>', 'vec3 transformed = bladeP;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTransl;\nvarying float vT;\nvarying vec3 vBladeColor;')
      .replace('#include <lights_lambert_pars_fragment>', TRANSLUCENT_LAMBERT)
      // (the normal already faces the camera: don't flip it for the back of the blade)
      .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;')
      .replace(
        '#include <color_fragment>',
        `diffuseColor.rgb = vBladeColor * mix(vec3(0.42, 0.5, 0.36), vec3(1.12, 1.1, 0.86), smoothstep(0.0, 1.0, vT));`,
      )
      .replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
  float gAO = mix(0.35, 1.0, smoothstep(0.0, 0.8, vT));
  reflectedLight.indirectDiffuse *= gAO;
  reflectedLight.directDiffuse *= mix(0.65, 1.0, gAO);`,
      );
  };
  m.customProgramCacheKey = () => 'lush-grass';
  return m;
})();

/**
 * A patch of grass from flat arrays (one entry per blade): pos (3), shape (4: yaw, height,
 * width, rank), lean (3), color (3). Blades should be in rising rank order, so drawing only the
 * first n of them (far away) draws the right ones.
 */
export function grassMesh({ pos, shape, lean, color }, bounds) {
  const g = new THREE.InstancedBufferGeometry();
  // These tiny base buffers must outlive any other patch that scrolls out of view.
  g.index = blade.index.clone();
  g.setAttribute('position', blade.getAttribute('position').clone());
  g.setAttribute('normal', blade.getAttribute('normal').clone());
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(pos, 3));
  g.setAttribute('iShape', new THREE.InstancedBufferAttribute(shape, 4, true));
  g.setAttribute('iLean', new THREE.InstancedBufferAttribute(lean, 3, true));
  g.setAttribute('iColor', new THREE.InstancedBufferAttribute(color, 3, true));
  g.instanceCount = pos.length / 3;
  g.boundingBox = bounds.clone();
  g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
  const mesh = new THREE.Mesh(g, grassMaterial);
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  mesh.userData.total = g.instanceCount;
  return mesh;
}
