// Shared bits for the living foliage: the uniforms every foliage shader reads (time, wind, who's
// pushing the grass aside, how far it reaches), and Lambert materials that let light shine
// through thin leaves and blades.
import * as THREE from 'three';
import { cameraFade } from '../../core/textures.js';

import { lush, PUSHERS } from './uniforms.js';

export { lush, PUSHERS };

// The light that goes through a leaf: from behind it (back) and glowing toward the eye (forward).
const TRANSLUCENT_LAMBERT = THREE.ShaderChunk.lights_lambert_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );',
  `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );
  {
    float back = saturate( - dot( geometryNormal, directLight.direction ) );
    float fwd = pow( saturate( dot( - geometryViewDir, directLight.direction ) ), 4.0 );
    reflectedLight.directDiffuse += directLight.color * material.diffuseColor * uTransl * ( back * 0.45 + fwd * 1.3 ) * RECIPROCAL_PI;
  }`,
);

export const NOISE_GLSL = /* glsl */ `
float lushHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float lushNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(lushHash(i), lushHash(i + vec2(1, 0)), f.x), mix(lushHash(i + vec2(0, 1)), lushHash(i + vec2(1, 1)), f.x), f.y); }
`;

/** Wind: rolling waves across the land (0..1), the same for grass, leaves and ferns. */
export const WIND_GLSL = /* glsl */ `
uniform float uTime;
uniform vec2 uWindDir;
uniform float uWindStrength;
float lushGust(vec2 p) {
  float w = sin(dot(p, uWindDir) * 0.22 - uTime * 1.25 + sin(dot(p, vec2(-uWindDir.y, uWindDir.x)) * 0.13) * 2.0) * 0.5 + 0.5;
  return w * w;
}
`;

/**
 * A Lambert material for leaves, ferns and flowers: per-instance colors, light through it,
 * a little flutter in the wind, and (optionally) dissolving out of the camera's way like the
 * voxel leaves do. `far`: a uniform; it shrinks away toward that distance from the camera.
 */
export function foliageMaterial({ transl = 0.8, flutter = 0.04, fade = false, far = lush.leafFar, center = false, side = THREE.DoubleSide, emissive } = {}) {
  const m = new THREE.MeshLambertMaterial({ side });
  if (emissive) m.emissive.set(emissive);
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTransl = { value: transl };
    sh.uniforms.uTime = lush.time;
    sh.uniforms.uWindDir = lush.windDir;
    sh.uniforms.uWindStrength = lush.windStrength;
    sh.uniforms.uFar = far;
    sh.uniforms.cameraFocus = cameraFade.focus;
    sh.vertexShader = sh.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
${WIND_GLSL}
uniform float uFar;
${center ? 'attribute float aCenter; varying float vCenter;' : ''}
varying vec3 vLushWorld;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
  {
    vec3 root = (modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
    float d = distance(cameraPosition, root);
    transformed *= smoothstep(uFar, uFar * 0.82, d);
    float seed = root.x * 1.7 + root.z * 2.3 + root.y;
    float g = lushGust(root.xz);
    transformed.xz += vec2(sin(uTime * 2.3 + seed), cos(uTime * 1.9 + seed * 1.3)) * ${flutter.toFixed(3)} * (0.4 + g) * uWindStrength * max(position.y, 0.0);
    ${center ? 'vCenter = aCenter;' : ''}
  }`,
      )
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n  vLushWorld = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
uniform float uTransl;
uniform vec3 cameraFocus;
varying vec3 vLushWorld;
${center ? 'varying float vCenter;' : ''}`,
      )
      .replace('#include <lights_lambert_pars_fragment>', TRANSLUCENT_LAMBERT)
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
  ${center ? 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.72, 0.12), vCenter);' : ''}
  ${
    fade
      ? `{
    vec3 toFocus = cameraFocus - cameraPosition;
    float along = clamp(dot(vLushWorld - cameraPosition, toFocus) / max(dot(toFocus, toFocus), 0.001), 0.0, 1.0);
    float off = distance(vLushWorld, cameraPosition + toFocus * along);
    float keep = smoothstep(1.4, 3.2, off);
    float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (keep < dither) discard;
  }`
      : ''
  }`,
      )
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n  normal = normalize(normal + vec3(0.0, 0.35, 0.0));');
  };
  m.customProgramCacheKey = () => `lush-foliage-${transl}-${flutter}-${fade}-${center}-${side}-${!!emissive}-${far === lush.grassFar}`;
  return m;
}

export { TRANSLUCENT_LAMBERT };
