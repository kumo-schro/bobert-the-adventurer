import * as THREE from 'three';
import { LAYERS, L, N } from './layers.js';
import { displayQuality, initialLevel } from '../displaySettings.js';
import { lush } from '../../world/lush/uniforms.js';

// "Relief blocks": every block keeps its size and its color, but its faces become real surfaces.
// Each material (grass, sand, roof...) uses baked layers (layers.js, bake.js): height maps turned
// into normal maps and ambient occlusion. The shader does parallax occlusion mapping (the cobbles
// and shingles really stick out, and hide what's behind them) with a little self-shadowing toward
// the sun, and rounds off each block's outside edges (in the height, so the bevel catches the
// light). It's a MeshStandardMaterial underneath, so three.js still does the lighting, the shadow
// maps, the sky's reflections and the fog.
//
// It works on three kinds of meshes:
//   - VoxelBuilder's merged meshes (RELIEF_MERGED): each vertex carries aRelief = (its corner
//     relative to the middle of its box, packed: which layer, which edges are round, ambient occlusion),
//     worked out per face by VoxelBuilder (see reliefFace()).
//   - VoxelBuilder's instanced meshes: unit boxes, layer by face (top / side / bottom).
//   - Plain box meshes (characters, gear: models/character.js part()), the same way.

export const RELIEF = {
  // Off on software renderers (the tests) and with ?relief=low: just the normal maps, no parallax.
  low: false,
  // How far the parallax reaches (world units): past it, flat normal-mapped faces (cheaper, and no shimmering).
  pomFar: 22,
};

const LAYER_COUNT = LAYERS.length;

// Shared uniforms (every relief material points at these same objects).
const placeholder = (() => {
  const a = new THREE.DataArrayTexture(new Uint8Array(4 * LAYER_COUNT).fill(255), 1, 1, LAYER_COUNT);
  for (let i = 0; i < LAYER_COUNT; i++) a.image.data.set([128, 128, 255, 255], i * 4);
  a.needsUpdate = true;
  const b = new THREE.DataArrayTexture(new Uint8Array(4 * LAYER_COUNT).fill(255), 1, 1, LAYER_COUNT);
  b.image.data.fill(255);
  b.needsUpdate = true;
  return { a, b };
})();

export const reliefUniforms = {
  tReliefA: { value: placeholder.a },
  tReliefB: { value: placeholder.b },
  uReliefLayer: { value: LAYERS.map((l) => new THREE.Vector4(l.scale ?? 1, l.depth, l.bevel, l.rough)) },
  uReliefRef: { value: LAYERS.map((l) => new THREE.Vector4(1, 1, 1, l.metal ?? 0)) },
  uSunDirW: { value: new THREE.Vector3(0.5, 0.6, 0.4).normalize() },
  uWaterY: { value: -0.4 },
  uUnderwater: { value: 0 },
  uTime: { value: 0 },
  uPomFar: { value: RELIEF.pomFar },
  cameraFocus: { value: new THREE.Vector3() },
  uGrassFar: lush.grassFar,
  uReliefDebug: { value: 0 }, // 1: color only, 2: normals, 3: ambient occlusion (from the console: game.relief.uReliefDebug.value = 2)
};

// ---- the bake (in a worker, while the world is built) ----------------------------------------
let readyResolve;
const reliefReady = new Promise((r) => (readyResolve = r));

let requestedSize = 0;
function useBake({ A, B, ref, size }) {
  if (size !== requestedSize) return;
  const make = (data, srgb) => {
    const t = new THREE.DataArrayTexture(data, size, size, LAYER_COUNT);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = size < N ? 2 : 8;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.needsUpdate = true;
    return t;
  };
  reliefUniforms.tReliefA.value.dispose();
  reliefUniforms.tReliefB.value.dispose();
  reliefUniforms.tReliefA.value = make(A, false);
  reliefUniforms.tReliefB.value = make(B, true);
  reliefUniforms.uReliefRef.value.forEach((v, i) => v.set(ref[i * 4], ref[i * 4 + 1], ref[i * 4 + 2], ref[i * 4 + 3]));
  readyResolve();
}

function startBake(size) {
  requestedSize = size;
  const fallback = () => import('./bake.js').then(({ bakeLayers }) => useBake(bakeLayers(size)));
  if (typeof Worker !== 'undefined') {
    try {
      const worker = new Worker(new URL('./bakeWorker.js', import.meta.url), { type: 'module' });
      worker.onmessage = (e) => {
        useBake(e.data);
        worker.terminate();
      };
      worker.onerror = () => {
        worker.terminate();
        fallback();
      };
      worker.postMessage(size);
      return;
    } catch {
      // no module workers: bake here instead
    }
  }
  fallback();
}

// Wait until the renderer knows whether WebGL is running in software. Importing
// the model library alone (for instance, in the editor) needn't start a worker.
export function initializeRelief(lowPower = false) {
  if (!requestedSize) startBake(initialLevel(displayQuality(), lowPower) >= 2 ? N / 2 : N);
  return reliefReady;
}

// Full can be selected mid-adventure. Keep drawing the smaller textures while the
// worker prepares the larger ones, then swap without a shader recompile.
export function ensureFullRelief() {
  if (requestedSize < N) startBake(N);
}

// ---- shader ----------------------------------------------------------------------------------

const VERTEX_PARS = /* glsl */ `
#ifdef RELIEF_MERGED
  attribute vec4 aRelief;
#endif
uniform vec3 uReliefLayers;
varying vec3 vRWP;
varying vec3 vRNW;
varying vec3 vRTW;
varying vec2 vRUv;
varying vec2 vRFace;
varying vec2 vRHalf;
varying float vRPacked;
varying float vRAO;
`;

const VERTEX_MAIN = /* glsl */ `
  {
    vec3 rN = normal;
    vec3 rLc;
    vec3 rUvP;
    float rPacked;
    mat4 rM = modelMatrix;
    #ifdef RELIEF_MERGED
      rLc = aRelief.xyz;
      rUvP = position;
      rPacked = aRelief.w;
    #else
      #ifdef USE_INSTANCING
        vec3 rS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
        rLc = position * rS;
        rUvP = rLc + instanceMatrix[3].xyz;
        rM = modelMatrix * instanceMatrix;
      #else
        rLc = position;
        rUvP = position;
      #endif
      float rLayer = rN.y > 0.5 ? uReliefLayers.x : (rN.y < -0.5 ? uReliefLayers.z : uReliefLayers.y);
      rPacked = 15.0 + 16.0 * rLayer;
    #endif
    // The face's frame: B points up the wall (or "north" on floors and ceilings), T across.
    vec3 rB = abs(rN.y) > 0.9 ? vec3(0.0, 0.0, -sign(rN.y)) : vec3(0.0, 1.0, 0.0);
    rB = normalize(rB - rN * dot(rB, rN));
    vec3 rT = normalize(cross(rB, rN));
    vRUv = vec2(dot(rUvP, rT), dot(rUvP, rB));
    vRFace = vec2(dot(rLc, rT), dot(rLc, rB));
    vRHalf = abs(vRFace);
    vRTW = normalize(mat3(rM) * rT);
    vRNW = normalize(mat3(rM) * rN);
    vRWP = (rM * vec4(transformed, 1.0)).xyz;
    // (the corner's ambient occlusion is interpolated across the face; the layer and edges aren't)
    float rAOLevel = floor(rPacked / 512.0 + 0.001);
    vRAO = 1.0 - rAOLevel * 0.17;
    vRPacked = rPacked - rAOLevel * 512.0;
  }
`;

const FRAGMENT_PARS = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray tReliefA;
uniform sampler2DArray tReliefB;
uniform vec4 uReliefLayer[${LAYER_COUNT}];
uniform vec4 uReliefRef[${LAYER_COUNT}];
uniform vec3 uSunDirW;
uniform float uWaterY;
uniform float uUnderwater;
uniform float uTime;
uniform float uPomFar;
uniform vec3 cameraFocus;
uniform float uCutawayWall;
uniform float uBevelScale;
uniform float uReliefDebug;
uniform float uGrassFar;
varying vec3 vRWP;
varying vec3 vRNW;
varying vec3 vRTW;
varying vec2 vRUv;
varying vec2 vRFace;
varying vec2 vRHalf;
varying float vRPacked;
varying float vRAO;

float rL; vec4 rLI; float rEdge; float rLod; float rBevelW;

// How far in from the block's rounded edges we are: 0 right on a round edge, 1 on the flat.
float reliefBevel(vec2 f) {
  if (rBevelW <= 0.0 || rEdge < 0.5) return 1.0;
  vec2 lo = f + vRHalf, hi = vRHalf - f;
  float du = 1e3, dv = 1e3;
  if (mod(rEdge, 2.0) >= 1.0) du = min(du, lo.x);
  if (mod(floor(rEdge / 2.0), 2.0) >= 1.0) du = min(du, hi.x);
  if (mod(floor(rEdge / 4.0), 2.0) >= 1.0) dv = min(dv, lo.y);
  if (mod(floor(rEdge / 8.0), 2.0) >= 1.0) dv = min(dv, hi.y);
  vec2 q = max(vec2(rBevelW) - vec2(du, dv), 0.0);
  float d = rBevelW - length(q);
  if (min(du, dv) < 0.0) d = min(du, dv);
  float t = clamp(d / rBevelW, 0.0, 1.0);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}

vec2 rUv0; // texture coordinates at the face point (before parallax)
float reliefHeight(vec2 uv) {
  float h = textureLod(tReliefA, vec3(uv * rLI.x, rL), rLod).b;
  return h * reliefBevel(vRFace + (uv - rUv0));
}

float rHash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float rNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(rHash12(i), rHash12(i + vec2(1, 0)), f.x), mix(rHash12(i + vec2(0, 1)), rHash12(i + vec2(1, 1)), f.x), f.y);
}
float reliefCaustic(vec2 xz) {
  vec2 p = mod(xz * 0.9, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float t = uTime * 0.6 * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(t - i.x) + sin(t + i.y), sin(t - i.y) + cos(t + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + t) / inten), p.y / (cos(i.y + t) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 2.0);
}
`;

const FRAGMENT_MAIN = /* glsl */ `
  float rPk = floor(vRPacked + 0.5);
  rEdge = mod(rPk, 16.0);
  rL = mod(floor(rPk / 16.0), 32.0);
  #ifdef RELIEF_FADE
    // A small dithered window through foreground scenery. Keep the far
    // side of a tree solid when Bobert is standing right next to it.
    {
      vec3 toFocus = cameraFocus - cameraPosition;
      float along = dot(vRWP - cameraPosition, toFocus) / max(dot(toFocus, toFocus), 0.001);
      float off = distance(vRWP, cameraPosition + toFocus * clamp(along, 0.0, 1.0));
      float keep = smoothstep(1.4, 3.2, off);
      if (uCutawayWall > 1.5) {
        // Look into the flooded arena from above its front rim. The far
        // wall stays intact while there's room to see a whole whirlpool.
        vec2 axis = toFocus.xz / max(length(toFocus.xz), 0.001);
        vec2 delta = cameraFocus.xz - vRWP.xz;
        float side = abs(dot(delta, vec2(-axis.y, axis.x)));
        keep = max(smoothstep(7.0, 12.0, side), 1.0 - smoothstep(.0, 1.5, dot(delta, axis)));
      } else if (uCutawayWall > .5) {
        float ahead = (1.0 - along) * length(toFocus);
        keep = max(smoothstep(.85, 1.55, off), 1.0 - smoothstep(.0, .55, ahead));
      } else if (rL == ${L.bark}.0) {
        // Fade up the length of a trunk, leaving a faint silhouette of
        // the obstacle instead of a floating top and bottom section.
        vec2 axis = toFocus.xz / max(length(toFocus.xz), 0.001);
        vec2 delta = cameraFocus.xz - vRWP.xz;
        float ahead = dot(delta, axis);
        float side = abs(dot(delta, vec2(-axis.y, axis.x)));
        float edge = max(smoothstep(0.7, 2.1, side), 1.0 - smoothstep(0.0, 0.7, ahead));
        keep = max(edge, mix(0.055, 0.48, smoothstep(0.8, 4.5, off)));
      }
      float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (keep < dither) discard;
    }
  #endif
  float rVAO = vRAO;
  rLI = uReliefLayer[int(rL)];
  vec4 rRef = uReliefRef[int(rL)];
  rBevelW = min(rLI.z * uBevelScale, 0.42 * min(vRHalf.x, vRHalf.y));
  // Round edges thinner than a couple of pixels would only flicker as dashed lines: they fade out.
  float rFoot = max(length(dFdx(vRFace)), length(dFdy(vRFace)));
  float rBevelK = clamp(rBevelW / max(rFoot * 3.0, 1e-5) - 0.4, 0.0, 1.0);
  if (uUnderwater < 0.5) rBevelK *= smoothstep(-0.35, -0.05, vRWP.y - uWaterY); // (under the waves they'd only draw wiggly lines)

  vec3 rNw = normalize(vRNW);
  vec3 rTw = normalize(vRTW - rNw * dot(vRTW, rNw));
  vec3 rBw = cross(rNw, rTw);
  vec3 rV = normalize(cameraPosition - vRWP);
  vec3 rVt = vec3(dot(rV, rTw), dot(rV, rBw), dot(rV, rNw));
  float rDist = length(cameraPosition - vRWP);

  // Texture coordinates (one tile per world unit). The grass's overhanging lip hangs from the
  // top edge of each block, whatever its height.
  vec2 rUv = vRUv;
  if (abs(rL - ${L.grassSide}.0) < 0.5) rUv.y = min(vRFace.y - vRHalf.y, -0.004) + 1.0;
  rUv0 = rUv;
  vec2 rDx = dFdx(rUv * rLI.x), rDy = dFdy(rUv * rLI.x);
  float rSize = float(textureSize(tReliefA, 0).x);
  rLod = 0.5 * log2(max(max(dot(rDx, rDx), dot(rDy, rDy)) * rSize * rSize, 1e-8));

  float rDepth = rLI.y;
  vec2 rP = rUv;
  float rHit = 1.0;
  float rSelfSh = 1.0;
  #ifndef RELIEF_LOW
    rDepth *= (1.0 - smoothstep(uPomFar * 0.35, uPomFar, rDist)) * smoothstep(0.08, 0.4, rVt.z); // (and not at a glancing angle: it smears)
    if (rDepth > 0.002) {
      float vz = max(rVt.z, 0.3);
      float nS = floor(mix(20.0, 8.0, vz));
      float layerD = 1.0 / nS;
      vec2 delta = -rVt.xy / vz * rDepth * layerD;
      vec2 cuv = rUv; float curD = 0.0; float mapD = 1.0 - reliefHeight(cuv);
      vec2 prevUv = cuv; float prevMap = mapD; float prevD = 0.0;
      for (int i = 0; i < 20; i++) {
        if (curD >= mapD || float(i) >= nS) break;
        prevUv = cuv; prevMap = mapD; prevD = curD;
        cuv += delta; curD += layerD; mapD = 1.0 - reliefHeight(cuv);
      }
      float after = mapD - curD, before = prevMap - prevD;
      float w = clamp(after / (after - before - 1e-5), 0.0, 1.0);
      rP = mix(cuv, prevUv, w);
      rHit = 1.0 - mix(curD, prevD, w);
      // soft self-shadow: from the hit point toward the sun, through the height field
      vec3 rLw = normalize(uSunDirW);
      vec3 rLt = vec3(dot(rLw, rTw), dot(rLw, rBw), dot(rLw, rNw));
      if (rLt.z > 0.0 && rHit < 0.97 && rDist < uPomFar * 0.7) {
        vec2 sdir = rLt.xy / max(rLt.z, 0.1) * rDepth * (1.0 - rHit);
        for (int i = 1; i <= 5; i++) {
          float t = float(i) / 5.0;
          float rayH = rHit + (1.0 - rHit) * t;
          float hs = reliefHeight(rP + sdir * t);
          rSelfSh = min(rSelfSh, clamp(1.0 - (hs - rayH) * 8.0 / (0.3 + t), 0.0, 1.0));
        }
        rSelfSh = mix(1.0, rSelfSh, 1.0 - smoothstep(uPomFar * 0.45, uPomFar * 0.7, rDist));
      }
    }
  #endif
  vec4 rTa = textureGrad(tReliefA, vec3(rP * rLI.x, rL), rDx, rDy);
  vec4 rTb = textureGrad(tReliefB, vec3(rP * rLI.x, rL), rDx, rDy);
  vec2 rNxy = rTa.rg * 2.0 - 1.0;
  float rNz = sqrt(max(1.0 - dot(rNxy, rNxy), 0.02));
  vec2 rF = vRFace + (rP - rUv0);
  float rBv = mix(1.0, reliefBevel(rF), rBevelK);
  vec2 rGrad = -rNxy / rNz * rBv;
  if (rBevelK > 0.0 && rEdge > 0.5) {
    float e = 0.004;
    float bx = (reliefBevel(rF + vec2(e, 0.0)) - reliefBevel(rF - vec2(e, 0.0))) / (2.0 * e);
    float by = (reliefBevel(rF + vec2(0.0, e)) - reliefBevel(rF - vec2(0.0, e))) / (2.0 * e);
    rGrad += max(rLI.y, 0.05) * max(rTa.b, 0.6) * vec2(bx, by) * rBevelK;
  }
  vec3 rNt = normalize(vec3(-rGrad, 1.0));
  vec3 reliefN = normalize(rTw * rNt.x + rBw * rNt.y + rNw * rNt.z);

  // Color: the baked texel, tinted by the block's own color where the layer says so.
  vec3 rTint = diffuseColor.rgb / max(rRef.rgb, vec3(0.01));
  vec3 rAlb = rTb.rgb * mix(vec3(1.0), rTint, rTb.a);
  if (rL < ${L.sand}.5) {
    // big soft patches on the ground, so the tiles don't repeat so plainly
    float m1 = rNoise(vRWP.xz * 0.11 + 3.0), m2 = rNoise(vRWP.xz * 0.37 - 7.0);
    rAlb *= 0.9 + 0.16 * m1 + 0.06 * m2;
  }
  if (uUnderwater < 0.5 && rDist < 120.0 && abs(vRWP.y - uWaterY) < 0.2) {
    // a lacy line of foam where the sea laps against the blocks
    float fn = rNoise(vRWP.xz * 2.7 + vec2(uTime * 0.35, 0.0)) * 0.6 + rNoise(vRWP.xz * 7.0 - vec2(0.0, uTime * 0.25)) * 0.4;
    float foam = (1.0 - smoothstep(0.02, 0.07 + 0.08 * fn, abs(vRWP.y - uWaterY))) * smoothstep(0.3, 0.55, fn + 0.15);
    rAlb = mix(rAlb, vec3(0.92, 0.95, 0.96), foam * 0.85);
  }
  if (rL == ${L.grassTop}.0 && rNw.y > 0.5) {
      // Soft patches across the meadow (sunny here, deeper green there), and a little shade
      // between the roots near the camera, where the grass blades grow (world/lush/Foliage.js).
      float patchN = rNoise(vRWP.xz * 0.045) * 0.65 + rNoise(vRWP.xz * 0.13 + 7.0) * 0.35;
      rAlb *= mix(vec3(0.92, 0.96, 0.92), vec3(1.06, 1.04, 0.92), smoothstep(0.3, 0.75, patchN));
      float nearD = uGrassFar * 0.3;
      float cover = (rDist < nearD ? 1.0 : pow(nearD / rDist, 1.6)) * clamp((uGrassFar - rDist) / max(0.001, uGrassFar * 0.2), 0.0, 1.0);
      rAlb *= mix(1.0, 0.86, cover);
  }
  diffuseColor.rgb = rAlb;
  float rRough = clamp(rLI.w + (1.0 - rTa.a) * 0.15, 0.1, 1.0);
  float rAO = rTa.a * rVAO * mix(0.75, 1.0, rBv);
  // A soft shadow where walls, rocks and trunks meet the ground (most ground is at y = 0), so
  // things sit on the ground instead of floating on it.
  if (abs(rNw.y) < 0.5) rAO *= mix(0.78, 1.0, smoothstep(-0.1, 0.85, abs(vRWP.y)));
`;

const AO_MAIN = /* glsl */ `
  reflectedLight.indirectDiffuse *= rAO;
  reflectedLight.indirectSpecular *= rAO;
  reflectedLight.directDiffuse *= mix(1.0, rAO, 0.5) * rSelfSh;
  reflectedLight.directSpecular *= rAO * rSelfSh;
  if (vRWP.y < uWaterY) {
    // under the sea: rippling light, and the water's color the deeper it is
    float wd = uWaterY - vRWP.y;
    float c = reliefCaustic(vRWP.xz);
    reflectedLight.directDiffuse *= (0.5 + 1.8 * c * exp(-wd * 0.25)) * exp(-wd * vec3(0.4, 0.1, 0.07));
    if (uUnderwater < 0.5) {
      float k = 1.0 - exp(-wd * 0.55);
      // From above the waves, keep the blue depth cue on distant rocks
      // but spare Bobert's gear and nearby creatures when swimming.
      float swimming = smoothstep(0.0, 1.25, uWaterY - cameraFocus.y);
      k *= mix(1.0, smoothstep(12.0, 24.0, distance(vRWP.xz, cameraFocus.xz)), swimming);
      reflectedLight.indirectDiffuse = mix(reflectedLight.indirectDiffuse, vec3(0.02, 0.16, 0.24), k);
      reflectedLight.directDiffuse *= 1.0 - k * 0.8;
    }
  }
`;

/**
 * A relief material. layers: { top, side, bottom } layer names (or one name for every face).
 * fadeNearCamera: dissolve where it gets between the camera and the player. 'wall' keeps a narrower opening.
 * pick(color, normal): for merged meshes, the layer of each face from the voxel's color (THREE.Color,
 * linear) and its normal (by default: top / side / bottom).
 */
export class ReliefMaterial extends THREE.MeshStandardMaterial {
  constructor({ layers = 'toy', fadeNearCamera = false, pick = null, bevel = 1, foliage = 0, ...params } = {}) {
    super({ roughness: 0.8, metalness: 0, ...params });
    this.isReliefMaterial = true;
    const l = typeof layers === 'string' ? { top: layers, side: layers, bottom: layers } : layers;
    this.reliefLayers = new THREE.Vector3(L[l.top ?? 'toy'], L[l.side ?? l.top ?? 'toy'], L[l.bottom ?? l.side ?? l.top ?? 'toy']);
    this.fadeNearCamera = fadeNearCamera;
    this.pick = pick;
    this.bevelScale = bevel;
    this.foliage = foliage; // what grows on it (world/lush/surfaces.js KIND)
    this.merged = false;
  }

  /** The layer for one face of a merged mesh. */
  layerFor(color, ny) {
    if (this.pick) {
      const name = this.pick(color, ny);
      if (name !== undefined) return L[name];
    }
    return ny > 0.5 ? this.reliefLayers.x : ny < -0.5 ? this.reliefLayers.z : this.reliefLayers.y;
  }

  setLayers(name) {
    this.reliefLayers.setScalar(L[name]);
    return this;
  }

  copy(source) {
    super.copy(source);
    this.isReliefMaterial = true;
    this.reliefLayers = source.reliefLayers.clone();
    this.fadeNearCamera = source.fadeNearCamera;
    this.pick = source.pick;
    this.bevelScale = source.bevelScale;
    this.foliage = source.foliage;
    this.merged = source.merged;
    return this;
  }

  onBeforeCompile(shader) {
    Object.assign(shader.uniforms, reliefUniforms);
    shader.uniforms.uReliefLayers = { value: this.reliefLayers };
    shader.uniforms.uBevelScale = { value: this.bevelScale };
    shader.uniforms.uCutawayWall = { value: this.fadeNearCamera === 'pool' ? 2 : this.fadeNearCamera === 'wall' ? 1 : 0 };
    const defines = [this.merged && 'RELIEF_MERGED', this.fadeNearCamera && 'RELIEF_FADE', RELIEF.low && 'RELIEF_LOW'].filter(Boolean);
    const head = defines.map((d) => `#define ${d}\n`).join('');
    shader.vertexShader = head + shader.vertexShader
      .replace('#include <common>', `#include <common>\n${VERTEX_PARS}`)
      .replace('#include <worldpos_vertex>', `#include <worldpos_vertex>\n${VERTEX_MAIN}`);
    shader.fragmentShader = head + shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${FRAGMENT_PARS}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${FRAGMENT_MAIN}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = max(metalness, rRef.w);')
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix * vec4(reliefN, 0.0)).xyz);')
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\n${AO_MAIN}`)
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight = min(outgoingLight, vec3(4.0)); // no fireflies in the bloom
        if (uReliefDebug > 0.5) outgoingLight = uReliefDebug < 1.5 ? diffuseColor.rgb : uReliefDebug < 2.5 ? reliefN * 0.5 + 0.5 : vec3(rAO);
        #include <opaque_fragment>`,
      );
  }

  customProgramCacheKey() {
    return `relief-${this.merged ? 1 : 0}${this.fadeNearCamera ? 1 : 0}${RELIEF.low ? 1 : 0}`;
  }
}

// ---- which layer for a building block, from its color ------------------------------------------
const _hsl = { h: 0, s: 0, l: 0 };
const _c = new THREE.Color();
/**
 * Village walls, carts, fences and the like are all one material: the color says what each
 * block is (grey = stone, brown = wood, pale blue = glass...).
 */
export function blockLayer(color) {
  _c.copy(color).convertLinearToSRGB().getHSL(_hsl);
  const { h, s, l } = _hsl;
  const hue = h * 360;
  if (hue > 175 && hue < 215 && s > 0.5 && l > 0.65) return 'glass';
  if (s < 0.16) {
    if (l > 0.8) return 'plaster';
    if (l < 0.18) return 'toy';
    return l < 0.47 ? 'ashlar' : 'fieldstone';
  }
  if (hue >= 15 && hue <= 50) {
    if (l < 0.55 && s < 0.75) return 'plank';
    if (s < 0.45) return l > 0.75 ? 'plaster' : 'fieldstone'; // sandstone, whitewash
  }
  if (s < 0.3 && l < 0.7) return 'fieldstone';
  return 'woodV'; // painted wood: shutters, awnings, signs
}
