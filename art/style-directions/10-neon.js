// 10 · Bioluminescent night: the island lit by its own glow, an aurora mirrored in a still sea.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { renderer as makeRenderer, camera as makeCamera, primMeshes, ready, rng, WIDTH, HEIGHT } from './common.js';
import { voxelize, PRIMS, M, MATERIALS, FLOWERS, TUFTS, GLSL, terrainHeight, groundMaterial, BOBERT, SLIME } from './scene.js';

const rand = rng(10);

// ---- voxel mesher with per-face "convex edge" flags, so block outlines can glow --------------
const FACES = [
  { n: [1, 0, 0], corners: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
  { n: [-1, 0, 0], corners: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]] },
  { n: [0, 1, 0], corners: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
  { n: [0, -1, 0], corners: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [0, 0, 1], corners: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]] },
  { n: [0, 0, -1], corners: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
];
const UV = [[0, 0], [0, 1], [1, 1], [1, 0]];
// the four edges of a face, in uv order: u = 0 (c0-c1), v = 1 (c1-c2), u = 1 (c2-c3), v = 0 (c3-c0)
const EDGE_PAIRS = [[0, 1], [1, 2], [2, 3], [3, 0]];

function neonGeometry(vox) {
  const { data, nx, ny, nz, origin, step } = vox;
  const at = (x, y, z) => (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz ? 0 : data[x + nx * (y + ny * z)]);
  const solid = (x, y, z) => { const m = at(x, y, z); return m !== 0 && m !== M.WATER; };
  const pos = [], nor = [], col = [], uvs = [], edges = [], mats = [], idx = [];
  let v = 0;
  const c = new THREE.Color();
  // pre-compute each face's edge directions
  const faceEdges = FACES.map((face) => EDGE_PAIRS.map(([a, b]) => {
    const mid = [0, 1, 2].map((k) => (face.corners[a][k] + face.corners[b][k]) / 2 - 0.5);
    return mid.map((m, k) => (face.n[k] ? 0 : Math.sign(m)));
  }));
  for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) {
    const m = at(x, y, z);
    if (!m || m === M.WATER) continue;
    FACES.forEach((face, fi) => {
      const [fx, fy, fz] = face.n;
      if (solid(x + fx, y + fy, z + fz)) return;
      const ex = faceEdges[fi].map(([dx, dy, dz]) => (solid(x + dx, y + dy, z + dz) ? 0 : 1));
      const occl = [];
      for (const [cx, cy, cz] of face.corners) {
        const sx = cx * 2 - 1, sy = cy * 2 - 1, sz = cz * 2 - 1;
        const ox = x + fx, oy = y + fy, oz = z + fz;
        const a1 = fx ? [0, sy, 0] : [sx, 0, 0];
        const a2 = fz ? [0, sy, 0] : [0, 0, sz];
        const s1 = solid(ox + a1[0], oy + a1[1], oz + a1[2]);
        const s2 = solid(ox + a2[0], oy + a2[1], oz + a2[2]);
        const s3 = solid(ox + a1[0] + a2[0], oy + a1[1] + a2[1], oz + a1[2] + a2[2]);
        const level = s1 && s2 ? 3 : (s1 ? 1 : 0) + (s2 ? 1 : 0) + (s3 ? 1 : 0);
        occl.push(1 - (level / 3) * 0.6);
        pos.push(origin[0] + (x + cx) * step, origin[1] + (y + cy) * step, origin[2] + (z + cz) * step);
        nor.push(fx, fy, fz);
        mats.push(m);
        edges.push(...ex);
      }
      const base = new THREE.Color(MATERIALS[m].color);
      occl.forEach((o, i) => { c.copy(base).multiplyScalar(o); col.push(c.r, c.g, c.b); uvs.push(...UV[i]); });
      if (occl[0] + occl[2] > occl[1] + occl[3]) idx.push(v, v + 1, v + 2, v, v + 2, v + 3);
      else idx.push(v + 1, v + 2, v + 3, v + 1, v + 3, v);
      v += 4;
    });
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('edge', new THREE.Float32BufferAttribute(edges, 4));
  geo.setAttribute('mat', new THREE.Float32BufferAttribute(mats, 1));
  geo.setIndex(new THREE.Uint32BufferAttribute(idx, 1));
  return geo;
}

// Terrain material: standard lighting + glowing convex edges + glowing moss speckles
function terrainMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 });
  mat.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 edge; attribute float mat; varying vec4 vEdge; varying vec2 vFaceUv; varying float vMat; varying vec3 vWPos; varying vec3 vNormalW;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvEdge = edge; vFaceUv = uv; vMat = mat; vWPos = (modelMatrix * vec4(position, 1.0)).xyz; vNormalW = normal;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec4 vEdge; varying vec2 vFaceUv; varying float vMat; varying vec3 vWPos; varying vec3 vNormalW;
        float nHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        vec3 edgeColor(float m) {
          if (m < 1.5) return vec3(0.15, 1.0, 0.65);   // grass: mint
          if (m < 2.5) return vec3(0.95, 0.35, 0.85);  // dirt: magenta
          if (m < 3.5) return vec3(0.25, 0.75, 1.0);   // sand: sky blue
          if (m < 4.5) return vec3(0.55, 0.40, 1.0);   // stone: violet
          return vec3(1.0, 0.72, 0.35);                // path: warm gold
        }`)
      .replace('#include <color_fragment>', '#include <color_fragment>\n diffuseColor.rgb *= vec3(0.55, 0.78, 1.05);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        {
          vec4 d = vec4(vFaceUv.x, 1.0 - vFaceUv.y, 1.0 - vFaceUv.x, vFaceUv.y);
          vec3 nn = normalize(vNormalW);
          vec4 mask = nn.y > 0.5 ? vec4(1.0) : (abs(nn.y) < 0.5 ? vec4(0.0, 1.0, 0.0, 0.0) : vec4(0.0));
          vec4 g = vEdge * mask * (smoothstep(0.1, 0.0, d) * 1.0 + exp(-d * 9.0) * 0.15);
          float glow = max(max(g.x, g.y), max(g.z, g.w));
          // brighter near the water, fading up the hill, with a slow shimmer
          float lvl = 0.55 + 0.9 * exp(-max(vWPos.y, 0.0) * 0.35);
          lvl *= 0.75 + 0.25 * sin(vWPos.x * 0.7 + vWPos.z * 0.5);
          totalEmissiveRadiance += edgeColor(vMat) * glow * 1.7 * lvl;
          totalEmissiveRadiance += edgeColor(vMat) * 0.025; // faint bioluminescent base
          // glowing moss dots on the grass
          if (vMat < 1.5) {
            vec2 cell = floor(vWPos.xz * 6.0);
            float h = nHash(cell);
            vec2 f = fract(vWPos.xz * 6.0) - 0.5;
            float dot_ = smoothstep(0.22, 0.0, length(f)) * step(0.93, h) * step(0.5, nn.y);
            totalEmissiveRadiance += vec3(0.3, 1.0, 0.75) * dot_ * 1.8;
          }
        }`);
  };
  return mat;
}

// Objects: dark standard material plus a coloured fresnel rim that glows
function rimMaterial(color, { rim = '#000000', rimStrength = 0, rimPower = 2.5, emissive = '#000000', emissiveIntensity = 0, roughness = 0.7, metalness = 0 } = {}) {
  const mat = new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity });
  if (rimStrength > 0) {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.rimColor = { value: new THREE.Color(rim).multiplyScalar(rimStrength) };
      sh.uniforms.rimPower = { value: rimPower };
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform vec3 rimColor; uniform float rimPower;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += rimColor * pow(clamp(1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), rimPower);`);
    };
    mat.customProgramCacheKey = () => `rim${rimPower}`;
  }
  return mat;
}

// The slime: a jelly lantern with a light inside it
function slimeMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: {},
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = -mv.xyz; vP = position; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
      void main() {
        vec3 n = normalize(vN), v = normalize(vV);
        float facing = clamp(abs(dot(n, v)), 0.0, 1.0);
        vec3 core = vec3(0.04, 0.55, 0.08) * 1.4 * pow(facing, 1.2);   // bright inside
        vec3 rim = vec3(0.3, 1.0, 0.25) * 2.4 * pow(1.0 - facing, 2.2); // glowing skin
        float bubbles = smoothstep(0.92, 1.0, sin(vP.x * 9.0) * sin(vP.y * 11.0 + 1.0) * sin(vP.z * 8.0));
        vec3 c = core + rim + vec3(0.8, 1.0, 0.7) * bubbles * 1.5;
        vec3 h = normalize(v + normalize(vec3(-0.3, 0.8, 0.4)));
        c += vec3(1.0) * pow(max(dot(n, h), 0.0), 120.0) * 1.5;
        gl_FragColor = vec4(c * 0.9, 1.0);
      }`,
  });
}

// ---- the sky (seen in the mirror sea): deep blue-violet, stars, aurora curtains --------------
const SKY_GLSL = /* glsl */ `
float sHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
float tri(float x) { return clamp(abs(fract(x) - 0.5), 0.01, 0.49); }
vec2 tri2(vec2 p) { return vec2(tri(p.x) + tri(p.y), tri(p.y + tri(p.x))); }
float triNoise2d(vec2 p, float spd) {
  float z = 1.8, z2 = 2.5, rz = 0.0;
  p *= rot2(p.x * 0.06);
  vec2 bp = p;
  for (float i = 0.0; i < 5.0; i++) {
    vec2 dg = tri2(bp * 1.85) * 0.75;
    dg *= rot2(0.3);
    p -= dg / z2;
    bp *= 1.3; z2 *= 0.45; z *= 0.42;
    p *= 1.21 + (rz - 1.0) * 0.02;
    rz += tri(p.x + tri(p.y)) * z;
    p *= -mat2(0.95534, 0.29552, -0.29552, 0.95534);
  }
  return clamp(1.0 / pow(rz * 29.0, 1.3), 0.0, 0.55);
}
vec3 aurora(vec3 rd) {
  vec3 col = vec3(0.0); vec3 avg = vec3(0.0);
  for (float i = 0.0; i < 40.0; i++) {
    float of = 0.006 * sHash(vec3(gl_FragCoord.xy, i)) * smoothstep(0.0, 15.0, i);
    float pt = ((0.8 + pow(i, 1.4) * 0.002) - 0.0) / (rd.y * 2.0 + 0.4);
    pt -= of;
    vec3 bpos = vec3(0.0, 0.0, -6.5) + pt * rd;
    vec2 p = bpos.zx;
    float rzt = triNoise2d(p, 0.06);
    vec3 c2 = (sin(1.0 - vec3(2.15, -0.5, 1.2) + i * 0.043) * 0.5 + 0.5) * rzt;
    avg = mix(avg, c2, 0.5);
    col += avg * exp2(-i * 0.065 - 2.5) * smoothstep(0.0, 5.0, i);
  }
  col *= clamp(rd.y * 15.0 + 0.4, 0.0, 1.0);
  return col * 1.3;
}
vec3 stars(vec3 rd) {
  vec3 c = vec3(0.0);
  for (float k = 0.0; k < 3.0; k++) {
    vec3 q = rd * (180.0 + k * 140.0);
    vec3 id = floor(q), f = fract(q) - 0.5;
    float h = sHash(id + k * 17.0);
    float s = smoothstep(0.12, 0.0, length(f)) * step(0.965, h);
    c += s * mix(vec3(0.7, 0.8, 1.0), vec3(1.0, 0.85, 0.7), sHash(id + 3.0)) * (1.5 + 3.0 * (h - 0.965) / 0.035);
  }
  return c;
}
vec3 skyColor(vec3 rd) {
  float y = max(rd.y, 0.0);
  vec3 c = mix(vec3(0.06, 0.04, 0.20), vec3(0.01, 0.012, 0.06), pow(y, 0.5));
  c += vec3(0.25, 0.10, 0.45) * exp(-y * 10.0) * 0.3; // violet glow at the horizon
  c += stars(rd) * smoothstep(0.0, 0.15, y);
  vec3 a = aurora(vec3(rd.x, max(rd.y, 0.02), rd.z));
  c += a * vec3(0.7, 1.0, 0.9) * smoothstep(0.0, 0.1, y);
  return c;
}
`;

function skyDome() {
  return new THREE.Mesh(new THREE.SphereGeometry(300, 64, 32), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    vertexShader: `varying vec3 vDir; void main() { vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying vec3 vDir;\n${SKY_GLSL}\nvoid main() { gl_FragColor = vec4(skyColor(normalize(vDir)), 1.0); }`,
  }));
}

// ---- the sea: a dark rippled mirror with glowing plankton waves at the shore -------------------
function waterShader() {
  return {
    name: 'NeonWater',
    uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null } },
    vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vW;
      void main() { vUv = textureMatrix * vec4(position, 1.0); vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vW;
      ${GLSL.split('// Objects only')[0]}
      float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      vec2 ripples(vec2 p) {
        vec2 n = vec2(0.0);
        n += vec2(cos(p.x * 0.9 + p.y * 0.3), cos(p.y * 1.1 - p.x * 0.2)) * 0.5;
        n += vec2(cos(p.x * 2.3 - p.y * 1.7 + 1.0), cos(p.y * 2.1 + p.x * 1.3 + 2.0)) * 0.25;
        n += vec2(cos(p.x * 5.1 + p.y * 3.7), cos(p.y * 4.7 - p.x * 4.1)) * 0.1;
        return n;
      }
      void main() {
        vec3 V = normalize(cameraPosition - vW);
        float h = terrainHeight(vW.xz);           // sea floor depth here (negative)
        vec2 rn = ripples(vW.xz);
        vec3 n = normalize(vec3(rn.x * 0.06, 1.0, rn.y * 0.06));
        vec4 uv = vUv; uv.xy += n.xz * 1.6 * uv.w * 0.02;
        vec3 refl = texture2DProj(tDiffuse, uv).rgb;
        float fres = 0.12 + 0.88 * pow(clamp(1.0 - dot(V, n), 0.0, 1.0), 4.0);
        vec3 deep = vec3(0.005, 0.01, 0.04);
        vec3 c = mix(deep, refl, fres * 0.95);
        // glowing plankton waves rolling in towards the shore
        float shore = clamp(1.0 + h / 3.0, 0.0, 1.0);    // 1 at the shore, 0 three units deep
        float band = sin(h * 5.5 + 1.8 * sin(vW.x * 0.4) + 1.3 * sin(vW.z * 0.5));
        float lines = smoothstep(0.86, 1.0, band) * shore * shore;
        float foam = smoothstep(-0.55, -0.05, h) * (0.6 + 0.4 * sin(vW.x * 3.0 + vW.z * 2.0));
        vec3 glowCol = mix(vec3(0.1, 0.9, 1.0), vec3(0.4, 1.0, 0.7), 0.5 + 0.5 * sin(vW.x * 0.2));
        c += glowCol * (lines * 1.3 + foam * 1.6);
        // scattered sparks of plankton in the water
        vec2 cell = floor(vW.xz * 3.0);
        float s = wHash(cell);
        vec2 f = fract(vW.xz * 3.0) - 0.5 + (vec2(wHash(cell + 7.0), wHash(cell + 3.0)) - 0.5) * 0.6;
        c += vec3(0.3, 0.9, 1.0) * smoothstep(0.08, 0.0, length(f)) * step(0.985 - shore * 0.05, s) * 2.0;
        // shallow water is a little see-through
        float alpha = mix(0.97, 0.75, smoothstep(-1.2, 0.0, h));
        gl_FragColor = vec4(c, alpha);
      }`,
  };
}

// ---- small glowing things ---------------------------------------------------------------------
function addGrassAndFlowers(scene) {
  // grass tufts: blades dark at the root, glowing at the tip
  const blade = new THREE.ConeGeometry(0.045, 0.55, 4, 1);
  blade.translate(0, 0.275, 0);
  const bladeMat = new THREE.ShaderMaterial({
    vertexShader: `varying float vH; varying vec3 vC; attribute vec3 tint;
      void main() { vH = position.y / 0.55; vC = tint; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`,
    fragmentShader: `varying float vH; varying vec3 vC;
      void main() { vec3 base = vec3(0.02, 0.06, 0.05); gl_FragColor = vec4(mix(base, vC * 3.0, pow(clamp(vH, 0.0, 1.0), 2.2)), 1.0); }`,
  });
  const n = TUFTS.length * 4;
  const blades = new THREE.InstancedMesh(blade, bladeMat, n);
  const tint = new Float32Array(n * 3);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
  let k = 0;
  for (const t of TUFTS) {
    const y = Math.ceil(terrainHeight(t.x, t.z) * 2) / 2 - 0.02; // on the 0.5 voxel tops
    const hue = rand();
    for (let j = 0; j < 4; j++) {
      const a = rand() * 6.28, r = rand() * 0.18;
      e.set((rand() - 0.5) * 0.6, rand() * 6.28, (rand() - 0.5) * 0.6);
      q.setFromEuler(e);
      s.setScalar(0.7 + rand() * 0.6);
      m4.compose(new THREE.Vector3(t.x + Math.cos(a) * r, y, t.z + Math.sin(a) * r), q, s);
      blades.setMatrixAt(k, m4);
      const c = new THREE.Color().setHSL(0.42 + hue * 0.12, 0.9, 0.55);
      tint.set([c.r, c.g, c.b], k * 3);
      k++;
    }
  }
  blade.setAttribute('tint', new THREE.InstancedBufferAttribute(tint, 3));
  scene.add(blades);

  // flowers: glowing petals on dark stems
  const head = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.16, 1), new THREE.MeshBasicMaterial({ color: '#ffffff' }), FLOWERS.length);
  FLOWERS.forEach((fl, i) => {
    const y = Math.ceil(terrainHeight(fl.x, fl.z) * 2) / 2;
    head.setMatrixAt(i, m4.makeTranslation(fl.x, y + 0.45, fl.z));
    head.setColorAt(i, new THREE.Color(fl.mat === M.FLOWER_RED ? '#ff4fa8' : '#ffd95a').multiplyScalar(3.5));
  });
  scene.add(head);

  // glowing mushroom clusters near the trees and rocks
  const spots = [[-5.2, -0.6], [-7.8, -1.0], [-11.2, 5.6], [-9.4, 8.6], [-13.0, 2.4], [10.6, 5.6], [-2.6, 9.6], [-4.4, 11.2], [12.0, 3.4], [-12.8, -0.6], [2.2, -3.6], [-1.5, 1.0]];
  const capGeo = new THREE.SphereGeometry(0.26, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2);
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.4, 8);
  const count = spots.length * 4;
  const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshBasicMaterial({ color: '#ffffff' }), count);
  const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color('#6a8cff').multiplyScalar(0.5) }), count);
  const capCols = ['#1fb8ff', '#9a4bff', '#1fff9a', '#ff3fc0'];
  k = 0;
  const lights = [];
  spots.forEach(([x, z], si) => {
    const col = capCols[si % capCols.length];
    for (let j = 0; j < 4; j++) {
      const px = x + (rand() - 0.5) * 1.1, pz = z + (rand() - 0.5) * 1.1;
      const y = Math.ceil(terrainHeight(px, pz) * 2) / 2;
      const sc = 0.6 + rand() * 0.9;
      m4.compose(new THREE.Vector3(px, y + 0.2 * sc, pz), q.identity(), s.setScalar(sc));
      stems.setMatrixAt(k, m4);
      m4.compose(new THREE.Vector3(px, y + 0.38 * sc, pz), q.identity(), s.set(sc, sc * 0.8, sc));
      caps.setMatrixAt(k, m4);
      caps.setColorAt(k, new THREE.Color(col).multiplyScalar(1.5));
      k++;
    }
    const l = new THREE.PointLight(col, 2.5, 4, 2);
    l.position.set(x, Math.ceil(terrainHeight(x, z) * 2) / 2 + 0.6, z);
    lights.push(l);
  });
  scene.add(caps, stems, ...lights);
}

function fireflies(scene) {
  const N = 2200;
  const pos = new Float32Array(N * 3), size = new Float32Array(N), col = new Float32Array(N * 3);
  const palette = [new THREE.Color('#fff27a'), new THREE.Color('#c8ff6a'), new THREE.Color('#7affd9'), new THREE.Color('#ffd27a')];
  let i = 0;
  while (i < N) {
    // denser around the trees, the path and Bobert
    let x, z;
    const pick = rand();
    if (pick < 0.25) { x = -6.5 + (rand() - 0.5) * 9; z = -2.5 + (rand() - 0.5) * 9; }
    else if (pick < 0.4) { x = BOBERT.x + 2 + (rand() - 0.5) * 9; z = BOBERT.z + (rand() - 0.5) * 7; }
    else if (pick < 0.5) { x = -11 + (rand() - 0.5) * 7; z = 5.5 + (rand() - 0.5) * 7; }
    else { x = (rand() - 0.5) * 46; z = (rand() - 0.5) * 42; }
    const h = terrainHeight(x, z);
    if (h < -2.5 && rand() < 0.85) continue;
    const ground = Math.max(h, 0);
    const y = ground + 0.3 + Math.pow(rand(), 1.8) * 6.5;
    pos.set([x, y, z], i * 3);
    size[i] = 0.05 + Math.pow(rand(), 4) * 0.14;
    const c = palette[Math.floor(rand() * palette.length)];
    const b = 1.2 + rand() * 2.5;
    col.set([c.r * b, c.g * b, c.b * b], i * 3);
    i++;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('size', new THREE.BufferAttribute(size, 1));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: HEIGHT / (2 * Math.tan(THREE.MathUtils.degToRad(19))) } },
    vertexShader: `attribute float size; attribute vec3 color; uniform float scale; varying vec3 vC;
      void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vC = color;
        gl_PointSize = max(2.5, size * scale / -mv.z * 1.6); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying vec3 vC;
      void main() { vec2 d = gl_PointCoord - 0.5; float r = length(d) * 2.0;
        float a = exp(-r * r * 9.0) + 0.6 * exp(-r * r * 60.0);
        if (r > 1.0) discard; gl_FragColor = vec4(vC * a, 1.0); }`,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true,
  });
  const pts = new THREE.Points(geo, mat);
  scene.add(pts);
}

// ---- assemble ------------------------------------------------------------------------------
export function run() {
  const skip = new URLSearchParams(location.search).get('skip') ?? '';
  const r = makeRenderer();
  r.shadowMap.enabled = true;
  r.shadowMap.type = THREE.PCFShadowMap;
  r.toneMapping = THREE.ACESFilmicToneMapping;
  r.toneMappingExposure = 0.95;
  const scene = new THREE.Scene();
  if (!skip.includes('sky')) scene.add(skyDome());
  scene.fog = new THREE.FogExp2('#0b0828', 0.004);

  // the island (0.5 voxels): night-tinted blocks with glowing outlines
  const vox = voxelize(0.5, { water: false, objects: false });
  const terrain = new THREE.Mesh(neonGeometry(vox), terrainMaterial());
  terrain.castShadow = terrain.receiveShadow = true;
  if (!skip.includes('terrain')) scene.add(terrain);

  // objects
  const mats = {
    [M.LEAVES]: rimMaterial('#1f5a4a', { rim: '#4dffc3', rimStrength: 1.4, rimPower: 2.2 }),
    [M.PINE]: rimMaterial('#164a44', { rim: '#46d6ff', rimStrength: 1.3, rimPower: 2.0 }),
    [M.BARK]: rimMaterial('#4a3226', { rim: '#ff9a6a', rimStrength: 0.25 }),
    [M.PLANK]: rimMaterial('#8a6040', { rim: '#ffb070', rimStrength: 0.25 }),
    [M.WALLSTONE]: rimMaterial('#6a6a80', { rim: '#9a8cff', rimStrength: 0.3 }),
    [M.ROOF]: rimMaterial('#5a3ab8', { rim: '#c07bff', rimStrength: 1.1, rimPower: 3.0 }),
    [M.BRICK]: rimMaterial('#7a3a3a', { rim: '#ff8a7a', rimStrength: 0.3 }),
    [M.WINDOW]: rimMaterial('#ffd774', { emissive: '#ffc35a', emissiveIntensity: 3 }),
    [M.GLOW]: rimMaterial('#ffb347', { emissive: '#ffb347', emissiveIntensity: 9 }),
    [M.STONE]: rimMaterial('#4a4f66', { rim: '#7d8bff', rimStrength: 0.8, rimPower: 3.0 }),
    [M.IRON]: rimMaterial('#2a2a35', { roughness: 0.4, metalness: 0.6 }),
    [M.STEEL]: rimMaterial('#cfe8ff', { emissive: '#4fc8ff', emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.5 }), // a glowing sword
    [M.SLIME]: slimeMaterial(),
    [M.EYEWHITE]: rimMaterial('#ffffff', { emissive: '#e8fff0', emissiveIntensity: 0.7 }),
  };
  const objects = primMeshes(PRIMS, {
    segments: 32,
    material: (m) => mats[m] ?? rimMaterial(MATERIALS[m].color, { rim: '#9fc0ff', rimStrength: 0.7, rimPower: 2.5, roughness: 0.55 }),
  });
  objects.traverse((o) => {
    if (!o.isMesh) return;
    if (o.userData.mat === M.SLIME) o.castShadow = false;
    // the slime's eyes sit on the outside of its glowing body
    const nearSlime = Math.hypot(o.position.x - SLIME.x, o.position.z - SLIME.z) < 1.2;
    if (nearSlime && (o.userData.mat === M.EYEWHITE || o.userData.mat === M.EYEBLACK)) o.position.z += 0.12;
  });
  if (!skip.includes('obj')) scene.add(objects);

  if (!skip.includes('grass')) addGrassAndFlowers(scene);
  if (!skip.includes('fly')) fireflies(scene);

  // lights: dim moon, warm lantern & windows, the slime's green, a cool ambient
  const moon = new THREE.DirectionalLight('#7f8cff', 0.45);
  moon.position.set(-25, 35, -20);
  moon.castShadow = true;
  moon.shadow.mapSize.set(2048, 2048);
  Object.assign(moon.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
  moon.shadow.bias = -0.0005;
  scene.add(moon);
  scene.add(new THREE.HemisphereLight('#3b3a9a', '#0b0a20', 0.22));
  const lanternPos = [3.2, terrainHeight(3.2, 2.0) + 2.75, 2.0];
  const lantern = new THREE.PointLight('#ffae4a', 22, 16, 1.7);
  lantern.position.set(...lanternPos);
  lantern.castShadow = true;
  lantern.shadow.mapSize.set(1024, 1024);
  lantern.shadow.bias = -0.002;
  scene.add(lantern);
  for (const p of [[8.4, 5.65, -0.9], [10.8, 5.65, -4]]) {
    const w = new THREE.PointLight('#ffb85a', 10, 10, 1.8);
    w.position.set(...p);
    scene.add(w);
  }
  const slimeLight = new THREE.PointLight('#5dff6a', 5, 6, 1.8);
  slimeLight.position.set(SLIME.x, SLIME.y + 0.6, SLIME.z + 0.2);
  scene.add(slimeLight);
  // a friendly firefly lights Bobert's face
  const buddy = new THREE.PointLight('#ffdf8a', 6, 5, 1.6);
  buddy.position.set(BOBERT.x - 1.1, BOBERT.y + 2.2, BOBERT.z + 1.0);
  scene.add(buddy);
  const buddyBall = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#fff0a0').multiplyScalar(8) }));
  buddyBall.position.copy(buddy.position);
  scene.add(buddyBall);
  const swordLight = new THREE.PointLight('#6fd8ff', 3, 3, 2);
  swordLight.position.set(BOBERT.x + 0.6, BOBERT.y + 1.5, BOBERT.z + 0.4);
  scene.add(swordLight);

  // the mirror sea
  const water = new Reflector(new THREE.PlaneGeometry(500, 500), {
    textureWidth: WIDTH, textureHeight: HEIGHT, clipBias: 0.003, shader: waterShader(), multisample: 4,
  });
  water.material.transparent = true;
  water.rotation.x = -Math.PI / 2;
  water.position.y = -0.02;
  if (!skip.includes('water')) scene.add(water);

  const cam = makeCamera();
  const rt = new THREE.WebGLRenderTarget(WIDTH, HEIGHT, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(r, rt);
  composer.addPass(new RenderPass(scene, cam));
  if (!skip.includes('bloom')) composer.addPass(new UnrealBloomPass(new THREE.Vector2(WIDTH, HEIGHT), 0.6, 0.35, 1.1));
  composer.addPass(new ShaderPass({
    uniforms: { tDiffuse: { value: null } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
      void main() { vec3 c = texture2D(tDiffuse, vUv).rgb; vec2 d = vUv - 0.5;
        c *= 1.0 - 0.6 * pow(length(d * vec2(1.4, 1.0)), 2.0);
        c = mix(c, c * vec3(0.9, 0.95, 1.12), 0.5);
        gl_FragColor = vec4(c, 1.0); }`,
  }));
  composer.addPass(new OutputPass());
  composer.render();
  requestAnimationFrame(() => { composer.render(); requestAnimationFrame(() => ready()); });
}
