// 11-yarnfelt: fabric materials. MeshPhysicalMaterial (Charlie sheen for the velvet rim) with
// wrap diffuse, a shade map + contrasting thread, and shell-textured fuzz.
import * as THREE from 'three';

// Wrap diffuse only (sheen and specular keep the real N.L, or the sheen blows up at grazing angles).
const WRAPPED_LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );',
  'reflectedLight.directDiffuse += saturate( ( dot( geometryNormal, directLight.direction ) + uWrap ) / ( 1.0 + uWrap ) ) * directLight.color * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );',
);
if (WRAPPED_LIGHTS === THREE.ShaderChunk.lights_physical_pars_fragment) console.error('wrap diffuse patch failed');

export const NOISE = /* glsl */ `
float h31(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1, 0, 0)), f.x), mix(h31(i + vec3(0, 1, 0)), h31(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(h31(i + vec3(0, 0, 1)), h31(i + vec3(1, 0, 1)), f.x), mix(h31(i + vec3(0, 1, 1)), h31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
`;

function clone(tex, repeat) {
  const t = tex.clone();
  t.repeat.set(...repeat);
  t.needsUpdate = true;
  return t;
}

/**
 * A fabric material. tex = { normal, shade } from textures.js (or null for plain felt-less cloth).
 * extra = { pars, map, normal } GLSL snippets to customise (see the terrain and sea).
 */
export function fabric({ color, tex = null, repeat = [1, 1], sheen = 1, sheenColor = null, sheenRoughness = 0.45, rough = 0.92,
  normalScale = 1, emissive = null, emissiveIntensity = 1, thread = '#fff6e0', wrap = 0.35, shadeAmt = 1, clearcoat = 0, side = THREE.FrontSide, extra = null } = {}) {
  const c = new THREE.Color(color);
  const m = new THREE.MeshPhysicalMaterial({
    color: c, roughness: rough, metalness: 0, side,
    sheen, sheenRoughness, sheenColor: sheenColor ? new THREE.Color(sheenColor) : c.clone().lerp(new THREE.Color(1, 1, 1), 0.35),
    clearcoat, clearcoatRoughness: 0.25,
  });
  if (tex) {
    m.normalMap = clone(tex.normal, repeat);
    m.normalScale = new THREE.Vector2(normalScale, normalScale);
    m.map = clone(tex.shade, repeat);
  }
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emissiveIntensity; }
  const uniforms = { uWrap: { value: wrap }, uThread: { value: new THREE.Color(thread) }, uShadeAmt: { value: shadeAmt }, ...(extra?.uniforms ?? {}) };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    if (extra?.vertex) {
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', `#include <common>\n${extra.vertexPars ?? ''}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n${extra.vertex}`);
    }
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uWrap; uniform vec3 uThread; uniform float uShadeAmt;\n${NOISE}\n${extra?.pars ?? ''}`)
      .replace('#include <lights_physical_pars_fragment>', WRAPPED_LIGHTS)
      .replace('#include <map_fragment>', extra?.map ?? `
#ifdef USE_MAP
  vec4 sm = texture2D(map, vMapUv);
  diffuseColor.rgb *= mix(1.0, sm.r, uShadeAmt);
  diffuseColor.rgb = mix(diffuseColor.rgb, uThread, sm.g);
#endif`);
    if (extra?.normal) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_maps>', extra.normal);
  };
  m.customProgramCacheKey = () => `fabric-${extra?.key ?? 'plain'}`;
  return m;
}

/**
 * Shell-textured fuzz over a mesh: `shells` copies of its geometry pushed out along the normal,
 * each keeping fewer fibres (a 3D noise mask), darker at the roots.
 * albedo: optional GLSL `vec3 shellAlbedo(vec3 wp)` (for patterned surfaces).
 */
export function addFuzz(mesh, { color, len = 0.05, shells = 16, density = 110, keep0 = 0.42, keep1 = 0.9, root = 0.55, droop = 0.4, sheenColor = null, albedo = null, key = 'f' } = {}) {
  const g = new THREE.InstancedBufferGeometry();
  g.index = mesh.geometry.index;
  for (const [k, a] of Object.entries(mesh.geometry.attributes)) g.setAttribute(k, a);
  g.instanceCount = shells;
  g.setAttribute('aShell', new THREE.InstancedBufferAttribute(Float32Array.from({ length: shells }, (_, i) => (i + 1) / shells), 1));
  const c = new THREE.Color(color ?? mesh.material.color);
  const m = new THREE.MeshPhysicalMaterial({
    color: c, roughness: 1, metalness: 0, sheen: 0.7, sheenRoughness: 0.5,
    sheenColor: sheenColor ? new THREE.Color(sheenColor) : c.clone().lerp(new THREE.Color(1, 1, 1), 0.3),
    side: THREE.DoubleSide,
  });
  const uniforms = { uFurLen: { value: len }, uDensity: { value: density }, uKeep0: { value: keep0 }, uKeep1: { value: keep1 }, uRoot: { value: root }, uDroop: { value: droop }, uWrap: { value: 0.5 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms, mesh.material.userData.shellUniforms ?? {});
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aShell; uniform float uFurLen; uniform float uDroop; varying float vShell; varying vec3 vBaseW;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  vBaseW = (modelMatrix * vec4(position, 1.0)).xyz;
  transformed += normalize(objectNormal) * aShell * uFurLen;
  transformed.y -= aShell * aShell * uFurLen * uDroop;
  vShell = aShell;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nuniform float uDensity; uniform float uKeep0; uniform float uKeep1; uniform float uRoot; uniform float uWrap; varying float vShell; varying vec3 vBaseW;\n${NOISE}\n${albedo ?? ''}`)
      .replace('#include <lights_physical_pars_fragment>', WRAPPED_LIGHTS)
      .replace('#include <map_fragment>', `
  vec3 fp = vBaseW * uDensity;
  float fib = n3(fp) * 0.6 + n3(fp * 2.7 + 17.0) * 0.4;
  if (fib < mix(uKeep0, uKeep1, vShell)) discard;
  ${albedo ? 'diffuseColor.rgb = shellAlbedo(vBaseW);' : ''}
  diffuseColor.rgb *= mix(uRoot, 1.08, vShell) * (0.9 + 0.2 * n3(fp * 0.15));`);
  };
  m.customProgramCacheKey = () => `fuzz-${key}`;
  const s = new THREE.Mesh(g, m);
  s.frustumCulled = false;
  s.castShadow = false;
  s.receiveShadow = true;
  mesh.add(s);
  return s;
}
