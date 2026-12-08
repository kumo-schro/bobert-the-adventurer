// 12-lush: instanced foliage. Grass blades (custom instanced geometry, bent in the vertex shader),
// leaves / needles / ivy / vines (one InstancedMesh of leaf-shaped geometry), ferns, wildflowers,
// pebbles, moss and mushrooms. Everything is placed from the shared voxel scene.
import * as THREE from 'three';

/** Patches three's physical lighting so thin foliage lets light through (with the real shadow). */
export const TRANSLUCENT_LIGHTS = THREE.ShaderChunk.lights_physical_pars_fragment.replace(
  'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );',
  `reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseContribution ) * ( 1.0 - F );
  {
    float back = saturate( - dot( geometryNormal, directLight.direction ) );
    float fwd = pow( saturate( dot( - geometryViewDir, directLight.direction ) ), 4.0 );
    reflectedLight.directDiffuse += directLight.color * material.diffuseContribution * uTransl * ( back * 0.35 + fwd * 1.6 ) * RECIPROCAL_PI;
  }`,
);

/** One grass blade: a tapered strip, y = 0..1 along the blade, x = -0.5..0.5 across. */
function bladeGeometry(segs = 5) {
  const pos = [], idx = [];
  for (let i = 0; i < segs; i++) {
    const t = i / segs, w = Math.pow(1 - t, 0.7);
    pos.push(-0.5 * w, t, 0, 0.5 * w, t, 0);
  }
  pos.push(0, 1, 0);
  for (let i = 0; i < segs - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const a = (segs - 1) * 2;
  idx.push(a, a + 1, segs * 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

/**
 * The grass field. blades: { pos: Float32Array(3n), yaw, height, width, lean: (2n), color: (3n) }.
 */
export function grassMesh(blades, { sunDir }) {
  const g = bladeGeometry();
  const n = blades.yaw.length;
  g.instanceCount = n;
  g.setAttribute('iPos', new THREE.InstancedBufferAttribute(blades.pos, 3));
  g.setAttribute('iYaw', new THREE.InstancedBufferAttribute(blades.yaw, 1));
  g.setAttribute('iHW', new THREE.InstancedBufferAttribute(blades.hw, 2));
  g.setAttribute('iLean', new THREE.InstancedBufferAttribute(blades.lean, 2));
  g.setAttribute('iColor', new THREE.InstancedBufferAttribute(blades.color, 3));
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, 0), 60);
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTransl = { value: 0.9 };
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 iPos; attribute float iYaw; attribute vec2 iHW; attribute vec2 iLean; attribute vec3 iColor;
varying float vT; varying vec3 vBladeCol;`)
      .replace('#include <beginnormal_vertex>', `
  float t = position.y;
  float h = iHW.x;
  vec2 fy = vec2(cos(iYaw), sin(iYaw));
  vec3 across = vec3(-fy.y, 0.0, fy.x);
  vec3 lean = vec3(iLean.x, 0.0, iLean.y);
  float l2 = dot(iLean, iLean);
  vec3 bladeP = iPos + across * position.x * iHW.y * (1.0 + 0.3 * t) + vec3(0.0, t * h * (1.0 - 0.45 * l2 * t), 0.0) + lean * h * t * t;
  vec3 tang = normalize(vec3(0.0, h * (1.0 - 0.9 * l2 * t), 0.0) + lean * h * 2.0 * t);
  vec3 objectNormal = normalize(cross(across, tang));
  objectNormal = normalize(objectNormal + across * sign(position.x) * 0.45 + vec3(0.0, 0.25, 0.0));
  vT = t; vBladeCol = iColor;`)
      .replace('#include <begin_vertex>', 'vec3 transformed = bladeP;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTransl; varying float vT; varying vec3 vBladeCol;')
      .replace('#include <lights_physical_pars_fragment>', TRANSLUCENT_LIGHTS)
      .replace('#include <color_fragment>', `
  diffuseColor.rgb = vBladeCol * mix(vec3(0.55, 0.62, 0.45), vec3(1.15, 1.12, 0.85), smoothstep(0.0, 1.0, vT));`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  float gAO = mix(0.25, 1.0, smoothstep(0.0, 0.75, vT));
  reflectedLight.indirectDiffuse *= gAO; reflectedLight.indirectSpecular *= gAO; reflectedLight.directDiffuse *= mix(0.6, 1.0, gAO);`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.frustumCulled = false;
  mesh.receiveShadow = true;
  mesh.castShadow = false;
  return mesh;
}

/** A leaf: pointed oval with a fold along the midrib, base at the origin, pointing +y, facing +z. */
export function leafGeometry({ len = 1, width = 0.45, fold = 0.18, segs = 5 } = {}) {
  const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, w = Math.sin(Math.PI * Math.pow(t, 0.8)) * width * 0.5;
    const y = t * len, bend = -0.15 * t * t * len;
    pos.push(-w, y, bend - fold * w, 0, y, bend, w, y, bend - fold * w);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 3, b = a + 3;
    idx.push(a, b, a + 1, a + 1, b, b + 1, a + 1, b + 1, a + 2, a + 2, b + 1, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A needle tuft for the pines: a narrow fan of three spikes. */
export function needleGeometry() {
  const pos = [], idx = [];
  const spikes = 5;
  for (let s = 0; s < spikes; s++) {
    const a = (s / (spikes - 1) - 0.5) * 1.1;
    const tip = [Math.sin(a) * 1.0, Math.cos(a) * 1.0, -0.1];
    const base = pos.length / 3;
    pos.push(-0.04, 0, 0, 0.04, 0, 0, ...tip);
    idx.push(base, base + 1, base + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A fern frond: a curved rachis with alternating leaflets, length 1 along +y, arching toward +z. */
export function frondGeometry(pairs = 11) {
  const pos = [], idx = [];
  const at = (t) => new THREE.Vector3(0, Math.sin(t * 1.3) * 0.75, (1 - Math.cos(t * 1.3)) * 0.65);
  const push = (v) => { pos.push(v.x, v.y, v.z); return pos.length / 3 - 1; };
  for (let i = 0; i < pairs; i++) {
    const t = 0.12 + (i / pairs) * 0.85;
    const p = at(t), p2 = at(t + 0.04);
    const dir = p2.clone().sub(p).normalize();
    const len = 0.26 * Math.sin(Math.PI * (0.15 + 0.85 * (1 - i / pairs))) + 0.04;
    for (const s of [-1, 1]) {
      const side = new THREE.Vector3(s, 0, 0);
      const tip = p.clone().addScaledVector(side, len).addScaledVector(dir, len * 0.5).add(new THREE.Vector3(0, -len * 0.25, 0));
      const a = push(p), b = push(p.clone().addScaledVector(dir, 0.05)), c = push(tip);
      const mid = push(p.clone().addScaledVector(side, len * 0.5).addScaledVector(dir, len * 0.35));
      if (s > 0) idx.push(a, b, mid, mid, b, c); else idx.push(a, mid, b, mid, c, b);
    }
  }
  // rachis
  for (let i = 0; i < 12; i++) {
    const p = at(i / 12), q = at((i + 1) / 12);
    const a = push(p.clone().add(new THREE.Vector3(-0.012, 0, 0))), b = push(p.clone().add(new THREE.Vector3(0.012, 0, 0)));
    const c = push(q.clone().add(new THREE.Vector3(-0.012, 0, 0))), d = push(q.clone().add(new THREE.Vector3(0.012, 0, 0)));
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A small flower head: n petals around a centre, flat in XZ, facing +y. */
export function flowerHeadGeometry(petals = 5) {
  const pos = [], idx = [];
  pos.push(0, 0.02, 0);
  for (let p = 0; p < petals; p++) {
    const a = (p / petals) * Math.PI * 2;
    const base = pos.length / 3;
    const c = Math.cos(a), s = Math.sin(a);
    const c1 = Math.cos(a - 0.3), s1 = Math.sin(a - 0.3), c2 = Math.cos(a + 0.3), s2 = Math.sin(a + 0.3);
    pos.push(c1 * 0.45, 0.04, s1 * 0.45, c * 1.0, 0.1, s * 1.0, c2 * 0.45, 0.04, s2 * 0.45);
    idx.push(0, base + 1, base, 0, base + 2, base + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Foliage material: standard PBR + light shining through + per-instance colours. */
export function foliageMaterial({ transl = 0.8, rough = 0.55, color = '#ffffff', side = THREE.DoubleSide } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0, side });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTransl = { value: transl };
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTransl;')
      .replace('#include <lights_physical_pars_fragment>', TRANSLUCENT_LIGHTS);
  };
  m.customProgramCacheKey = () => `foliage-${transl}`;
  return m;
}

/** InstancedMesh from a list of { p: Vector3, q: Quaternion, s: Vector3 | number, c: Color }. */
export function instanced(geo, mat, items, { cast = true } = {}) {
  const mesh = new THREE.InstancedMesh(geo, mat, items.length);
  const m = new THREE.Matrix4();
  items.forEach((it, i) => {
    const s = typeof it.s === 'number' ? new THREE.Vector3(it.s, it.s, it.s) : it.s;
    m.compose(it.p, it.q, s);
    mesh.setMatrixAt(i, m);
    if (it.c) mesh.setColorAt(i, it.c);
  });
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}
