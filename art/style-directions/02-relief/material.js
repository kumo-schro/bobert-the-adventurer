// 02-relief: the relief material. A MeshStandardMaterial (so three.js still does the PBR lighting,
// shadow maps and image-based light) with parallax occlusion mapping, self-shadowing toward the
// sun, fake rounded block edges and caustics on anything under the water line.
import * as THREE from 'three';

export const RELIEF_PARS = /* glsl */ `
uniform sampler2DArray tA;
uniform sampler2DArray tB;
uniform vec4 uLayer[24];
uniform vec3 uSunDirW;
uniform float uWaterY;
uniform float uTime;
varying vec3 vWP;
varying vec3 vNW;
varying vec3 vTW;
varying vec3 vBW;
varying vec2 vUvW;
varying vec4 vFace;
varying vec4 vMat;
varying float vEdge;
float gL; vec4 gLI; vec2 gDx; vec2 gDy;

float bevelAt(vec2 f) {
  float w = gLI.z;
  if (w <= 0.0 || vEdge < 0.5) return 1.0;
  vec2 lo = f * vFace.zw, hi = (1.0 - f) * vFace.zw;
  float m = vEdge + 0.5;
  // rounded corners: combine the two nearest exposed edges with a circle
  float du = 1e3, dv = 1e3;
  if (mod(m, 2.0) >= 1.0) du = min(du, lo.x);
  if (mod(floor(m / 2.0), 2.0) >= 1.0) du = min(du, hi.x);
  if (mod(floor(m / 4.0), 2.0) >= 1.0) dv = min(dv, lo.y);
  if (mod(floor(m / 8.0), 2.0) >= 1.0) dv = min(dv, hi.y);
  vec2 q = max(vec2(w) - vec2(du, dv), 0.0);
  float d = w - length(q);
  if (min(du, dv) < 0.0) d = min(du, dv);
  float t = clamp(d / w, 0.0, 1.0);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}

float Hs(vec2 uvw) {
  vec2 f = vFace.xy + (uvw - vUvW) / vFace.zw;
  float h = textureGrad(tA, vec3(uvw * gLI.x, gL), gDx, gDy).b;
  return h * bevelAt(f);
}

float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y);
}
float caustic(vec2 xz) {
  vec2 p = mod(xz * 0.9, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 5; n++) {
    float t = uTime * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
  }
  c /= 5.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 2.0);
}
`;

export const RELIEF_MAIN = /* glsl */ `
  gL = floor(vMat.x + 0.5);
  gLI = uLayer[int(gL)];
  gDx = dFdx(vUvW * gLI.x);
  gDy = dFdy(vUvW * gLI.x);
  vec3 Nw = normalize(vNW);
  vec3 Tw = normalize(vTW - Nw * dot(vTW, Nw));
  vec3 Bw = cross(Nw, Tw);
  vec3 Vw = normalize(cameraPosition - vWP);
  vec3 Vt = vec3(dot(Vw, Tw), dot(Vw, Bw), dot(Vw, Nw));
  float depthW = gLI.y;
  vec2 puv = vUvW;
  float hitH = 1.0;
  if (depthW > 0.0) {
    float vz = max(Vt.z, 0.12);
    float nS = floor(mix(56.0, 16.0, vz));
    float layerD = 1.0 / nS;
    vec2 delta = -Vt.xy / vz * depthW * layerD;
    vec2 cuv = vUvW; float curD = 0.0; float mapD = 1.0 - Hs(cuv);
    vec2 prevUv = cuv; float prevMap = mapD; float prevD = 0.0;
    for (int i = 0; i < 56; i++) {
      if (curD >= mapD || float(i) >= nS) break;
      prevUv = cuv; prevMap = mapD; prevD = curD;
      cuv += delta; curD += layerD; mapD = 1.0 - Hs(cuv);
    }
    float after = mapD - curD, before = prevMap - prevD;
    float w = clamp(after / (after - before - 1e-5), 0.0, 1.0);
    puv = mix(cuv, prevUv, w);
    hitH = 1.0 - mix(curD, prevD, w);
  }
  // soft self-shadow: march from the hit point toward the sun through the height field
  vec3 Lw = normalize(uSunDirW);
  vec3 Lt = vec3(dot(Lw, Tw), dot(Lw, Bw), dot(Lw, Nw));
  float selfSh = 1.0;
  if (depthW > 0.0 && Lt.z > 0.0 && hitH < 0.98) {
    vec2 sdir = Lt.xy / max(Lt.z, 0.08) * depthW * (1.0 - hitH);
    for (int i = 1; i <= 16; i++) {
      float t = float(i) / 16.0;
      float rayH = hitH + (1.0 - hitH) * t;
      float hs = Hs(puv + sdir * t);
      selfSh = min(selfSh, clamp(1.0 - (hs - rayH) * 10.0 / (0.3 + t), 0.0, 1.0));
    }
  }
  vec4 ta = textureGrad(tA, vec3(puv * gLI.x, gL), gDx, gDy);
  vec4 tb = textureGrad(tB, vec3(puv * gLI.x, gL), gDx, gDy);
  vec2 nxy = ta.rg * 2.0 - 1.0;
  float nz = sqrt(max(1.0 - dot(nxy, nxy), 0.02));
  vec2 f = vFace.xy + (puv - vUvW) / vFace.zw;
  float bv = bevelAt(f);
  vec2 grad = -nxy / nz * bv;
  if (gLI.z > 0.0 && vEdge > 0.5) {
    float e = 0.004;
    vec2 ef = vec2(e) / vFace.zw;
    float bx = (bevelAt(f + vec2(ef.x, 0.0)) - bevelAt(f - vec2(ef.x, 0.0))) / (2.0 * e);
    float by = (bevelAt(f + vec2(0.0, ef.y)) - bevelAt(f - vec2(0.0, ef.y))) / (2.0 * e);
    grad += max(depthW, 0.05) * max(ta.b, 0.6) * vec2(bx, by);
  }
  vec3 nT = normalize(vec3(-grad, 1.0));
  vec3 reliefN = normalize(Tw * nT.x + Bw * nT.y + Nw * nT.z);
  vec3 alb = pow(tb.rgb, vec3(2.2)) * vColor.rgb;
  if (gL < 5.5) {
    // break up tiling on the ground with big soft patches
    float m1 = vnoise(vWP.xz * 0.13 + 3.0), m2 = vnoise(vWP.xz * 0.37 - 7.0);
    alb *= 0.82 + 0.3 * m1 + 0.1 * m2;
    if (gL < 1.5) alb = mix(alb, alb * vec3(1.25, 1.12, 0.6), smoothstep(0.55, 0.85, m1) * 0.5);
  }
  diffuseColor.rgb = alb;
  float myRough = tb.a;
  float myAO = ta.a * vMat.w * mix(0.8, 1.0, bv);
`;

export function reliefMaterial({ texA, texB, info, sunDir, waterY }) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0 });
  const uniforms = {
    tA: { value: texA },
    tB: { value: texB },
    uLayer: { value: Array.from({ length: 24 }, (_, i) => new THREE.Vector4(info[i * 4], info[i * 4 + 1], info[i * 4 + 2], info[i * 4 + 3])) },
    uSunDirW: { value: sunDir.clone() },
    uWaterY: { value: waterY },
    uTime: { value: 3.0 },
  };
  mat.userData.uniforms = uniforms;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
attribute vec3 aT; attribute vec3 aB; attribute vec2 aUv; attribute vec4 aFace; attribute vec4 aMat; attribute float aEdge;
varying vec3 vWP; varying vec3 vNW; varying vec3 vTW; varying vec3 vBW; varying vec2 vUvW; varying vec4 vFace; varying vec4 vMat; varying float vEdge;`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
  vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;
  vNW = normalize(mat3(modelMatrix) * objectNormal);
  vTW = mat3(modelMatrix) * aT; vBW = mat3(modelMatrix) * aB;
  vUvW = aUv; vFace = aFace; vMat = aMat; vEdge = aEdge;`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\n${RELIEF_PARS}`)
      .replace('#include <map_fragment>', RELIEF_MAIN)
      .replace('#include <color_fragment>', '')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = myRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vMat.y;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(reliefN, 0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = alb * vMat.z;')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
  reflectedLight.indirectDiffuse *= myAO;
  reflectedLight.indirectSpecular *= myAO;
  reflectedLight.directDiffuse *= mix(1.0, myAO, 0.4) * selfSh;
  reflectedLight.directSpecular *= myAO * selfSh;
  if (vWP.y < uWaterY) {
    float wd = uWaterY - vWP.y;
    float c = caustic(vWP.xz);
    reflectedLight.directDiffuse *= (0.45 + 2.2 * c) * exp(-wd * vec3(0.45, 0.12, 0.08));
    reflectedLight.indirectDiffuse *= exp(-wd * vec3(0.35, 0.1, 0.06));
  }`);
  };
  return mat;
}
