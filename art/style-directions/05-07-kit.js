// Shared plumbing for the three screen-space stylisation pages (05-ink, 06-painterly,
// 07-watercolor): a smooth version of the diorama, a G-buffer (multiple render targets), a hand-
// rolled sun shadow map, an SSAO pass and a helper for full-screen shader passes.
//
// The G-buffer (4 float targets, all cleared to 0 so "sky" = zeros):
//   g0  albedo.rgb, material id (raw float, see M in scene.js)
//   g1  world normal.xyz, sun visibility (0 = in shadow, 1 = lit; soft PCF)
//   g2  world position.xyz, linear view depth (0 = sky)
//   g3  prim index + 1 (0 = ground), object group id, water depth below the surface, kind
//       (kind: 0 ground/prims, 1 water, 2 grass tuft, 3 flower)
//
// The sea is "tiny planet" curved: beyond the island it bends down (vertex shader), so a horizon
// and a strip of sky come into the shared camera's frame without moving the camera.
import * as THREE from 'three';
import { GLSL, PRIMS, FLOWERS, TUFTS, M, terrainHeight, CAMERA } from './scene.js';
import { renderer as makeRenderer, camera as makeCamera, primMeshes, rng, WIDTH, HEIGHT } from './common.js';

export const W = WIDTH, H = HEIGHT;
export { THREE };

// ---- GLSL helpers shared by the passes -------------------------------------------------------
export const NOISE_GLSL = /* glsl */ `
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
float fbm3(vec2 p) { float s = 0.0, a = 0.5; for (int i = 0; i < 3; i++) { s += a * vnoise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }
// Worley (cell) noise: distance to the nearest feature point
float worley(vec2 p) {
  vec2 i = floor(p), f = fract(p); float d = 8.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = vec2(x, y); vec2 o = hash22(i + g); d = min(d, length(g + o - f)); }
  return d;
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 hsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
`;

// ---- Geometry ---------------------------------------------------------------------------------

/** Adds the per-vertex attributes the G-buffer shader reads: mat, tint, ids (prim, group, kind). */
function tag(geo, { mat = -1, tint = [1, 1, 1], prim = 0, group = 0, kind = 0 } = {}) {
  const n = geo.attributes.position.count;
  if (!geo.attributes.mat) geo.setAttribute('mat', new THREE.Float32BufferAttribute(new Float32Array(n).fill(mat), 1));
  if (!geo.attributes.tint) {
    const t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) t.set(tint, i * 3);
    geo.setAttribute('tint', new THREE.Float32BufferAttribute(t, 3));
  }
  if (!geo.attributes.ids) {
    const t = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) t.set([prim, group, kind], i * 3);
    geo.setAttribute('ids', new THREE.Float32BufferAttribute(t, 3));
  }
  return geo;
}

/** A smooth heightfield mesh of terrainHeight (material is worked out per pixel in the shader). */
export function terrainGeometry({ step = 0.25, extent = [-27, 27, -25, 25] } = {}) {
  const [x0, x1, z0, z1] = extent;
  const nx = Math.round((x1 - x0) / step) + 1, nz = Math.round((z1 - z0) / step) + 1;
  const pos = new Float32Array(nx * nz * 3), nor = new Float32Array(nx * nz * 3);
  const e = 0.05;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = x0 + i * step, z = z0 + j * step, k = (i + j * nx) * 3;
    const h = terrainHeight(x, z);
    pos[k] = x; pos[k + 1] = h; pos[k + 2] = z;
    const dx = (terrainHeight(x + e, z) - terrainHeight(x - e, z)) / (2 * e);
    const dz = (terrainHeight(x, z + e) - terrainHeight(x, z - e)) / (2 * e);
    const l = Math.hypot(dx, 1, dz);
    nor[k] = -dx / l; nor[k + 1] = 1 / l; nor[k + 2] = -dz / l;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let p = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = i + j * nx, b = a + 1, c = a + nx, d = c + 1;
    idx.set([a, c, b, b, c, d], p); p += 6;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setIndex(new THREE.BufferAttribute(idx, 1));
  return tag(geo, { mat: -1 });
}

/** The sea: a radial grid (dense near the island so the shader's curvature stays smooth). */
export function waterGeometry({ radius = 260 } = {}) {
  const rings = [], seg = 256;
  for (let r = 0; r <= radius; r += r < 30 ? 1 : r < 80 ? 2 : 6) rings.push(r);
  const pos = [], idx = [];
  for (const r of rings) for (let s = 0; s < seg; s++) {
    const a = (s / seg) * Math.PI * 2;
    pos.push(Math.cos(a) * r, 0, Math.sin(a) * r);
  }
  for (let ri = 0; ri < rings.length - 1; ri++) for (let s = 0; s < seg; s++) {
    const a = ri * seg + s, b = ri * seg + ((s + 1) % seg), c = a + seg, d = b + seg;
    idx.push(a, b, c, b, d, c);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  geo.setIndex(idx);
  return tag(geo, { mat: M.WATER, kind: 1 });
}

function merge(geos) {
  // Minimal merge of non-indexed/indexed geometries that all have the same attributes.
  const names = Object.keys(geos[0].attributes);
  const out = new THREE.BufferGeometry();
  for (const name of names) {
    const size = geos[0].attributes[name].itemSize;
    const total = geos.reduce((s, g) => s + g.attributes[name].count, 0);
    const arr = new Float32Array(total * size);
    let o = 0;
    for (const g of geos) { arr.set(g.attributes[name].array, o); o += g.attributes[name].array.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, size));
  }
  const idx = [];
  let base = 0;
  for (const g of geos) {
    const n = g.attributes.position.count;
    if (g.index) for (const i of g.index.array) idx.push(i + base);
    else for (let i = 0; i < n; i++) idx.push(i + base);
    base += n;
  }
  out.setIndex(idx);
  return out;
}

/** Grass tufts (3 little blades each) and flowers (a stem and a round head), merged. */
export function detailGeometry({ tufts = true, flowers = true, tuftScale = 1, flowerScale = 1, tuftEvery = 1, seed = 3 } = {}) {
  const r = rng(seed);
  const geos = [];
  if (tufts) for (const [ti, t] of TUFTS.entries()) {
    if (ti % tuftEvery) continue;
    for (let b = 0; b < 3; b++) {
      const h = (0.35 + r() * 0.3) * tuftScale;
      const g = new THREE.ConeGeometry(0.06 * tuftScale, h, 4, 1);
      g.rotateZ((r() - 0.5) * 0.7); g.rotateY(r() * 6.28);
      g.translate(t.x + (r() - 0.5) * 0.3, t.y + h / 2 - 0.05, t.z + (r() - 0.5) * 0.3);
      const shade = 0.75 + r() * 0.35;
      tag(g, { mat: M.GRASS, tint: [shade * 0.9, shade, shade * 0.85], kind: 2 });
      geos.push(g.index ? g.toNonIndexed() : g);
    }
  }
  if (flowers) for (const f of FLOWERS) {
    const stem = new THREE.CylinderGeometry(0.025, 0.025, 0.4 * flowerScale, 4);
    stem.translate(f.x, f.y + 0.2 * flowerScale, f.z);
    tag(stem, { mat: M.GRASS, tint: [0.8, 0.9, 0.8], kind: 3 });
    const head = new THREE.IcosahedronGeometry(0.16 * flowerScale, 1);
    head.scale(1, 0.7, 1);
    head.translate(f.x, f.y + 0.42 * flowerScale, f.z);
    tag(head, { mat: f.mat, kind: 3 });
    geos.push(stem.index ? stem.toNonIndexed() : stem, head.index ? head.toNonIndexed() : head);
  }
  for (const g of geos) for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'mat', 'tint', 'ids'].includes(k)) g.deleteAttribute(k);
  return geos.length ? merge(geos) : null;
}

const DUMMY = new THREE.MeshBasicMaterial();

/** The objects as meshes (via common.primMeshes), each tagged with its material and ids. */
export function objectMeshes({ segments = 32 } = {}) {
  const groupNames = [...new Set(PRIMS.map((p) => p.group))];
  const group = primMeshes(PRIMS, { segments, material: () => DUMMY });
  group.children.forEach((mesh, i) => {
    const prim = PRIMS[i];
    tag(mesh.geometry, { mat: prim.mat, prim: i + 1, group: groupNames.indexOf(prim.group) + 1 });
  });
  return group;
}

// ---- G-buffer --------------------------------------------------------------------------------

const GBUF_VS = /* glsl */ `
in float mat; in vec3 tint; in vec3 ids;
uniform float bend, bendStart;
out vec3 vWorld; out vec3 vNormal; out float vMat; out vec3 vTint; out vec3 vIds; out float vViewZ; out vec3 vFlat;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vFlat = w.xyz;
  float r = length(w.xz);
  w.y -= bend * max(0.0, r - bendStart) * max(0.0, r - bendStart);
  vWorld = w.xyz;
  vNormal = transpose(inverse(mat3(modelMatrix))) * normal;
  vMat = mat; vTint = tint; vIds = ids;
  vec4 v = viewMatrix * w;
  vViewZ = -v.z;
  gl_Position = projectionMatrix * v;
}`;

const GBUF_FS = /* glsl */ `
precision highp float;
layout(location = 0) out vec4 g0;
layout(location = 1) out vec4 g1;
layout(location = 2) out vec4 g2;
layout(location = 3) out vec4 g3;
in vec3 vWorld; in vec3 vNormal; in float vMat; in vec3 vTint; in vec3 vIds; in float vViewZ; in vec3 vFlat;
uniform sampler2D shadowMap; uniform mat4 shadowMatrix; uniform vec3 sunDir; uniform float shadowSoft; uniform vec2 shadowTexel;
${GLSL}
const vec2 POISSON[16] = vec2[](vec2(-0.94201624, -0.39906216), vec2(0.94558609, -0.76890725), vec2(-0.094184101, -0.92938870), vec2(0.34495938, 0.29387760),
  vec2(-0.91588581, 0.45771432), vec2(-0.81544232, -0.87912464), vec2(-0.38277543, 0.27676845), vec2(0.97484398, 0.75648379),
  vec2(0.44323325, -0.97511554), vec2(0.53742981, -0.47373420), vec2(-0.26496911, -0.41893023), vec2(0.79197514, 0.19090188),
  vec2(-0.24188840, 0.99706507), vec2(-0.81409955, 0.91437590), vec2(0.19984126, 0.78641367), vec2(0.14383161, -0.14100790));
float shadowAt(vec3 p, vec3 n) {
  vec4 sc = shadowMatrix * vec4(p + n * 0.06 + sunDir * 0.04, 1.0);
  if (sc.x < 0.0 || sc.x > 1.0 || sc.y < 0.0 || sc.y > 1.0) return 1.0;
  float vis = 0.0;
  float a = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * 6.2831;
  mat2 rot = mat2(cos(a), sin(a), -sin(a), cos(a));
  for (int i = 0; i < 16; i++) {
    float d = texture(shadowMap, sc.xy + rot * POISSON[i] * shadowTexel * shadowSoft).r;
    vis += sc.z - 0.0008 > d ? 0.0 : 1.0;
  }
  return vis / 16.0;
}
void main() {
  vec3 n = normalize(vNormal);
  if (!gl_FrontFacing) n = -n;
  float m = vMat < 0.0 ? groundMaterial(vFlat.xz, 0.0) : vMat;
  vec3 alb = matColor(m) * vTint;
  float sh = shadowAt(vFlat, n);
  float waterDepth = vIds.z == 1.0 ? max(0.0, -terrainHeight(vFlat.xz)) : 0.0;
  g0 = vec4(alb, m);
  g1 = vec4(n, sh);
  g2 = vec4(vWorld, vViewZ);
  g3 = vec4(vIds.x, vIds.y, waterDepth, vIds.z);
}`;

/**
 * Builds the world, the shadow map and the G-buffer, and renders it.
 * Returns { renderer, camera, gbuf (RenderTarget, .textures[0..3], .depthTexture), sunDir, ... }.
 */
export function renderGBuffer({
  sunDir = [0.55, 0.8, 0.35], shadowSoft = 1.5, shadowSize = 4096, bend = 0.006, bendStart = 24,
  terrainStep = 0.2, segments = 40, tufts = true, flowers = true, tuftScale = 1, flowerScale = 1, tuftEvery = 1,
  extra = null, // (scene, THREE, tagFn) => void: add more meshes
} = {}) {
  const renderer = makeRenderer({ antialias: false });
  const camera = makeCamera();
  camera.far = 600; camera.updateProjectionMatrix();
  const scene = new THREE.Scene();
  const sun = new THREE.Vector3(...sunDir).normalize();

  const solid = new THREE.Group();
  solid.add(new THREE.Mesh(terrainGeometry({ step: terrainStep })));
  solid.add(objectMeshes({ segments }));
  const det = detailGeometry({ tufts, flowers, tuftScale, flowerScale, tuftEvery });
  if (det) solid.add(new THREE.Mesh(det));
  if (extra) extra(solid, THREE, tag);
  scene.add(solid);
  const water = new THREE.Mesh(waterGeometry());
  scene.add(water);

  // Shadow map: the solid things only, seen from the sun
  const shadowCam = new THREE.OrthographicCamera(-30, 30, 30, -30, 1, 140);
  shadowCam.position.copy(sun).multiplyScalar(70).add(new THREE.Vector3(0, 2, 0));
  shadowCam.lookAt(0, 2, 0);
  shadowCam.updateMatrixWorld(); shadowCam.updateProjectionMatrix();
  const shadowRT = new THREE.WebGLRenderTarget(shadowSize, shadowSize, { depthTexture: new THREE.DepthTexture(shadowSize, shadowSize) });
  shadowRT.depthTexture.minFilter = shadowRT.depthTexture.magFilter = THREE.NearestFilter;
  const depthMat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  water.visible = false;
  scene.overrideMaterial = depthMat;
  renderer.setRenderTarget(shadowRT);
  renderer.render(scene, shadowCam);
  scene.overrideMaterial = null;
  water.visible = true;
  const shadowMatrix = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
    .multiply(shadowCam.projectionMatrix).multiply(shadowCam.matrixWorldInverse);

  const gmat = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: GBUF_VS, fragmentShader: GBUF_FS, side: THREE.DoubleSide,
    uniforms: {
      shadowMap: { value: shadowRT.depthTexture }, shadowMatrix: { value: shadowMatrix }, sunDir: { value: sun },
      shadowSoft: { value: shadowSoft }, shadowTexel: { value: new THREE.Vector2(1 / shadowSize, 1 / shadowSize) },
      bend: { value: bend }, bendStart: { value: bendStart },
    },
  });
  scene.overrideMaterial = gmat;
  const gbuf = new THREE.WebGLRenderTarget(W, H, {
    count: 4, type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter,
    depthTexture: new THREE.DepthTexture(W, H),
  });
  renderer.setRenderTarget(gbuf);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  scene.overrideMaterial = null;
  renderer.setRenderTarget(null);
  return { renderer, camera, scene, gbuf, sunDir: sun, shadowRT };
}

/** Projects a world point to pixel coordinates (origin bottom-left, like gl_FragCoord). */
export function toPixel(camera, p) {
  const v = new THREE.Vector3(...p).project(camera);
  return new THREE.Vector2((v.x * 0.5 + 0.5) * W, (v.y * 0.5 + 0.5) * H);
}

// ---- Full-screen passes ----------------------------------------------------------------------

const TRI = new THREE.BufferGeometry();
TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const PASS_CAM = new THREE.Camera();

/** A full-screen pass. `frag` declares its uniforms and writes `fragColor`; vUv and res are given. */
export function pass(frag, uniforms = {}) {
  const material = new THREE.ShaderMaterial({
    glslVersion: THREE.GLSL3, depthTest: false, depthWrite: false,
    uniforms: { res: { value: new THREE.Vector2(W, H) }, ...Object.fromEntries(Object.entries(uniforms).map(([k, v]) => [k, { value: v }])) },
    vertexShader: 'out vec2 vUv; void main() { vUv = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `precision highp float;\nin vec2 vUv;\nout vec4 fragColor;\nuniform vec2 res;\n${NOISE_GLSL}\n${frag}`,
  });
  const mesh = new THREE.Mesh(TRI, material);
  mesh.frustumCulled = false;
  const scene = new THREE.Scene();
  scene.add(mesh);
  return {
    uniforms: material.uniforms,
    set(name, value) { if (!material.uniforms[name]) material.uniforms[name] = { value }; else material.uniforms[name].value = value; return this; },
    render(renderer, target = null) { renderer.setRenderTarget(target); renderer.render(scene, PASS_CAM); renderer.setRenderTarget(null); return target ? target.texture : null; },
  };
}

/** A color render target for intermediate passes. */
export function target({ w = W, h = H, type = THREE.HalfFloatType, filter = THREE.LinearFilter } = {}) {
  return new THREE.WebGLRenderTarget(w, h, { type, minFilter: filter, magFilter: filter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping, depthBuffer: false });
}

/** Screen-space ambient occlusion from the G-buffer (r = AO, 1 = open), then a depth-aware blur. */
export function ambientOcclusion(renderer, camera, gbuf, { radius = 1.2, strength = 1.0 } = {}) {
  const viewProj = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  const raw = target({ type: THREE.HalfFloatType });
  pass(/* glsl */ `
uniform sampler2D gNor, gPos; uniform mat4 viewProj, viewM; uniform float radius, strength;
void main() {
  vec4 P = texture(gPos, vUv);
  if (P.w <= 0.0) { fragColor = vec4(1.0); return; }
  vec3 n = normalize(texture(gNor, vUv).xyz);
  vec3 t = normalize(abs(n.y) < 0.9 ? cross(n, vec3(0, 1, 0)) : cross(n, vec3(1, 0, 0)));
  vec3 b = cross(n, t);
  float a0 = hash12(gl_FragCoord.xy) * 6.2831;
  float occ = 0.0;
  for (int i = 0; i < 16; i++) {
    float fi = float(i);
    float a = a0 + fi * 2.39996;
    float rr = sqrt((fi + 0.5) / 16.0);
    float h = sqrt(max(0.0, 1.0 - rr * rr));
    vec3 dir = (t * cos(a) * rr + b * sin(a) * rr + n * h);
    float s = radius * mix(0.15, 1.0, fract(fi * 0.618 + hash12(gl_FragCoord.xy + 7.0)));
    vec3 q = P.xyz + n * 0.03 + dir * s;
    vec4 c = viewProj * vec4(q, 1.0);
    vec2 uv = c.xy / c.w * 0.5 + 0.5;
    float qz = -(viewM * vec4(q, 1.0)).z;
    vec4 S = texture(gPos, uv);
    if (S.w <= 0.0) continue;
    float range = smoothstep(0.0, 1.0, radius / abs(P.w - S.w));
    occ += (S.w < qz - 0.02 ? 1.0 : 0.0) * range;
  }
  fragColor = vec4(clamp(1.0 - strength * occ / 16.0, 0.0, 1.0));
}`, { gNor: gbuf.textures[1], gPos: gbuf.textures[2], viewProj, viewM: camera.matrixWorldInverse, radius, strength }).render(renderer, raw);
  const out = target({ type: THREE.HalfFloatType });
  const tmp = target({ type: THREE.HalfFloatType });
  const blur = /* glsl */ `
uniform sampler2D src, gPos; uniform vec2 dir;
void main() {
  float z = texture(gPos, vUv).w; float s = 0.0, ws = 0.0;
  for (int i = -4; i <= 4; i++) {
    vec2 uv = vUv + dir * float(i) / res;
    float zi = texture(gPos, uv).w;
    float w = exp(-float(i * i) / 10.0) * exp(-abs(zi - z) * 4.0);
    s += texture(src, uv).r * w; ws += w;
  }
  fragColor = vec4(s / max(ws, 1e-4));
}`;
  pass(blur, { src: raw.texture, gPos: gbuf.textures[2], dir: new THREE.Vector2(1.5, 0) }).render(renderer, tmp);
  pass(blur, { src: tmp.texture, gPos: gbuf.textures[2], dir: new THREE.Vector2(0, 1.5) }).render(renderer, out);
  return out.texture;
}

export { CAMERA, M };
