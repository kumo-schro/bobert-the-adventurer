import * as THREE from 'three';

// Micro-voxels: every surface in the game looks built from blocks an eighth of the size of the
// game's own (8 per block), each a touch different in color, laid out as what the surface is made
// of: grass blades, cobbles, planks, stone courses with mortar, shingles, bark grooves, leaf clumps.
//
// This file is the far-away half of it, done in the shader of every MeshLambertMaterial (so it
// costs no geometry): it works out which little voxel a pixel belongs to, gives it its own color
// and a slightly tilted normal (so cobbles look domed and mortar sunken), and fades all of that
// out where a little voxel is smaller than a pixel, so nothing shimmers in the distance.
// world/MicroDetail.js adds the real 3D bits (blades, flowers, shingles...) close to the camera.
//
// What a surface is made of (its "kind") comes from, in order:
//   - a `microKind` vertex attribute (VoxelBuilder sets one per box, see kindForBox), or
//     `microKindI` per instance on instanced meshes,
//   - else the material's material.userData.micro.kind (textured materials set theirs),
//   - else 'generic' (a little color jitter; characters' parts say skin / cloth / hair).
// Characters and the things they hold set `microPos` on their boxes (positions measured from the
// box's corner), so their little voxels line up with their edges and move with them.

export const KIND = {
  off: 0, // no micro detail (glowing things, see-through things)
  generic: 1,
  grass: 2,
  sand: 3,
  dirt: 4,
  wood: 5,
  brick: 6,
  cobble: 7,
  rock: 8,
  basalt: 9,
  roofX: 10, // shingle rows running along x
  leaf: 11,
  bark: 12,
  cloth: 13,
  skin: 14,
  hair: 15,
  glass: 16,
  roofZ: 17, // shingle rows running along z
  block: 18, // a material that holds all sorts (walls, crates, awnings): decided by each box's color
  part: 19, // generic, on a character's part (no block edges)
  detail: 20, // a little voxel of near detail (core/MicroDetail.js): already has its own color
};

export const CELLS = 8; // little voxels per block

const _hsl = { h: 0, s: 0, l: 0 };
const _c = new THREE.Color();

/**
 * The kind of one box, from its material's kind and (for walls and other mixed builders) its
 * color: brown is wood, pale blue is glass, grey and beige are stone, the rest painted.
 */
export function kindForBox(materialKind, color) {
  if (materialKind !== KIND.block && materialKind !== KIND.generic) return materialKind;
  _c.set(color).getHSL(_hsl, THREE.SRGBColorSpace);
  const { h, s, l } = _hsl;
  if (h > 0.5 && h < 0.6 && s > 0.45 && l > 0.65) return KIND.glass;
  if (h > 0.025 && h < 0.13 && s > 0.22 && l > 0.1 && l < 0.5) return KIND.wood;
  if (materialKind === KIND.block && ((s < 0.45 && l > 0.42) || (s < 0.2 && l > 0.2))) return KIND.brick;
  return KIND.generic;
}

/** The kind a material stands for (KIND.off for see-through and glowing ones). */
export function materialKind(material) {
  const named = material.userData?.micro?.kind;
  if (named !== undefined) return typeof named === 'string' ? KIND[named] : named;
  if (material.transparent && material.opacity < 0.98) return KIND.off;
  return KIND.generic;
}

const GLSL_COMMON = /* glsl */ `
varying vec3 vMicroP;
varying vec3 vMicroN;
varying vec3 vMicroTu;
varying vec3 vMicroTv;
flat varying int vMicroKind;
varying vec3 vMicroSize;
`;

const GLSL_VERTEX_PARS = /* glsl */ `
attribute float microKind;
attribute float microKindI;
attribute vec4 microPos;
attribute vec3 microSize;
${GLSL_COMMON}
`;

// After <project_vertex>: `transformed` and `objectNormal` are the vertex in the mesh's own space.
const GLSL_VERTEX = /* glsl */ `
{
  vec3 mp = transformed;
  vec3 mn = objectNormal;
  #ifdef USE_INSTANCING
    mp = (instanceMatrix * vec4(transformed, 1.0)).xyz;
    mn = mat3(instanceMatrix) * objectNormal;
  #endif
  vMicroSize = vec3(0.0);
  if (microPos.w > 1.5) { mp = microPos.xyz; mn = objectNormal; vMicroSize = microSize; }
  vMicroP = mp;
  vMicroN = normalize(mn);
  vec3 an = abs(vMicroN);
  vec3 tu, tv;
  if (an.x > an.y && an.x > an.z) { tu = vec3(0.0, 0.0, 1.0); tv = vec3(0.0, 1.0, 0.0); }
  else if (an.y > an.z) { tu = vec3(1.0, 0.0, 0.0); tv = vec3(0.0, 0.0, 1.0); }
  else { tu = vec3(1.0, 0.0, 0.0); tv = vec3(0.0, 1.0, 0.0); }
  #ifdef USE_INSTANCING
    if (microPos.w < 1.5) { tu = mat3(instanceMatrix) * tu; tv = mat3(instanceMatrix) * tv; }
  #endif
  vMicroTu = normalize(normalMatrix * tu);
  vMicroTv = normalize(normalMatrix * tv);
  int k = int(microKind + 0.5);
  #ifdef USE_INSTANCING
    k = max(k, int(microKindI + 0.5));
  #endif
  vMicroKind = k > 0 ? k : MICRO_DEFAULT;
  if (microPos.w > 1.5 && vMicroKind == ${KIND.generic}) vMicroKind = ${KIND.part};
}
`;

const GLSL_FRAGMENT_PARS = /* glsl */ `
${GLSL_COMMON}
uvec3 microPcg(uvec3 v) {
  v = v * 1664525u + 1013904223u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  v ^= v >> 16u;
  v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y;
  return v;
}
float microH(ivec3 c) { return float(microPcg(uvec3(c + 4096)).x & 0xffffffu) / 16777216.0; }
vec2 microH2(ivec3 c) { uvec3 h = microPcg(uvec3(c + 4096)); return vec2(h.xy & 0xffffu) / 65536.0; }
int imod(int a, int b) { int m = a - b * (a / b); return m < 0 ? m + b : m; }
int idiv(int a, int b) { return (a - imod(a, b)) / b; }

// A tile pattern: courses rowH cells tall, tiles w cells wide (shifted every other course),
// with a one-cell joint at the start of each. Gives which tile, where in it, and if on a joint.
struct MicroTile { ivec2 id; ivec2 at; bool joint; };
MicroTile microTiles(int u, int v, int w, int rowH, int shift) {
  MicroTile t;
  int row = idiv(v, rowH);
  int uu = u + imod(row, 2) * shift;
  t.id = ivec2(idiv(uu, w), row);
  t.at = ivec2(imod(uu, w), imod(v, rowH));
  t.joint = t.at.x == 0 || t.at.y == 0;
  return t;
}
bool cobbleJoint(int x, int row) {
  float hx = microH(ivec3(x, row, 91));
  for (int d = -2; d <= 2; d++) if (d != 0 && microH(ivec3(x + d, row, 91)) <= hx) return false;
  return true;
}
// A domed tile: tilt toward its edges (in tile cells; size w x h; the joint is cell 0).
vec2 microDome(ivec2 at, int w, int h) {
  return vec2(float(at.x == 1 ? -1 : (at.x == w - 1 ? 1 : 0)), float(at.y == 1 ? -1 : (at.y == h - 1 ? 1 : 0))) * 0.55;
}

// The little voxel at P (in blocks) on a face with normal N: its color tint, normal tilt (along
// the face's u and v) and ambient occlusion.
void microSurface(int kind, vec3 P, vec3 N, inout vec3 col, out vec2 tilt, out float ao) {
  tilt = vec2(0.0);
  ao = 1.0;
  vec3 an = abs(N);
  if (vMicroSize.x > 0.0) {
    // a character's part: its little voxels along the edges are bevelled (rounded and a bit darker)
    int ax = (an.x > an.y && an.x > an.z) ? 0 : (an.y > an.z ? 1 : 2);
    float pu = ax == 0 ? P.z : P.x;
    float pw = ax == 1 ? P.z : P.y;
    int nu = max(1, int(floor((ax == 0 ? vMicroSize.z : vMicroSize.x) * 8.0 + 0.5)));
    int nw = max(1, int(floor((ax == 1 ? vMicroSize.z : vMicroSize.y) * 8.0 + 0.5)));
    int cu = clamp(int(floor(pu / max(ax == 0 ? vMicroSize.z : vMicroSize.x, 1e-3) * float(nu))), 0, nu - 1);
    int cw = clamp(int(floor(pw / max(ax == 1 ? vMicroSize.z : vMicroSize.y, 1e-3) * float(nw))), 0, nw - 1);
    if (nu >= 3) tilt.x = cu == 0 ? -0.45 : (cu == nu - 1 ? 0.45 : 0.0);
    if (nw >= 3) tilt.y = cw == 0 ? -0.45 : (cw == nw - 1 ? 0.45 : 0.0);
    float edges = abs(sign(tilt.x)) + abs(sign(tilt.y));
    if (kind == ${KIND.skin}) tilt *= 0.25; // faces stay clean (a strong bevel reads as a beard)
    else {
      col *= 1.0 - 0.05 * edges;
      ao = 1.0 - 0.06 * edges;
    }
  }
  int axis = (an.x > an.y && an.x > an.z) ? 0 : (an.y > an.z ? 1 : 2);
  vec3 sn = axis == 0 ? vec3(sign(N.x), 0.0, 0.0) : (axis == 1 ? vec3(0.0, sign(N.y), 0.0) : vec3(0.0, 0.0, sign(N.z)));
  ivec3 v = ivec3(floor(P * 8.0 - sn * 0.5)); // the little voxel just under the surface
  int u = axis == 0 ? v.z : v.x; // across the face
  int w = axis == 1 ? v.z : v.y; // up the face (or across, on top)
  bool top = axis == 1 && sn.y > 0.0;
  float h = microH(v);
  float h2 = microH(v + ivec3(17, 31, 7));
  float t = 1.0;

  if (kind == ${KIND.grass}) {
    if (top) {
      float clump = microH(ivec3(idiv(v.x, 2), 3, idiv(v.z, 2)));
      t = (0.84 + 0.22 * h) * (0.9 + 0.18 * clump);
      col *= t;
      if (h2 > 0.9) col *= vec3(1.1, 1.16, 0.8);
      else if (h2 < 0.14) { col *= 0.8; ao = 0.78; }
      tilt = (microH2(v) - 0.5) * 0.7;
      return;
    }
    // the side of a grass block: a ragged fringe of grass over earth
    int fromTop = 3 - imod(v.y, 4);
    int drip = 1 + int(microH(ivec3(u, 0, axis * 7 + int(sn[axis]))) * 3.0);
    if (fromTop < drip) { col *= 0.86 + 0.2 * h; if (fromTop == drip - 1) ao = 0.85; return; }
    col = vec3(0.25, 0.145, 0.06) * (0.82 + 0.3 * h);
    ao = 0.9;
    return;
  }
  if (kind == ${KIND.sand}) {
    float ripple = sin(float(v.x) * 0.5 + float(v.z) * 0.21 + microH(ivec3(idiv(v.x, 8), 0, idiv(v.z, 8))) * 6.0);
    t = (0.95 + 0.08 * h) * (1.0 + 0.035 * sign(ripple) * step(0.55, abs(ripple)));
    col *= t;
    if (h2 > 0.975) col *= vec3(0.78, 0.76, 0.74);
    else if (h2 < 0.012) col = mix(col, vec3(1.0), 0.6);
    return;
  }
  if (kind == ${KIND.dirt}) {
    col *= 0.84 + 0.24 * h;
    if (h2 > 0.9) { col *= 1.2; tilt = (microH2(v) - 0.5); }
    else if (h2 < 0.08) { col *= 0.8; ao = 0.85; }
    return;
  }
  if (kind == ${KIND.wood}) {
    int across = top ? v.x : u;
    int along = top ? v.z : w;
    MicroTile b = microTiles(across, along, 11, 3, 5);
    float board = microH(ivec3(b.id, 41));
    col *= (0.84 + 0.26 * board) * (0.95 + 0.08 * microH(ivec3(idiv(across, 3), along, 5)));
    if (b.at.y == 0) { col *= 0.78; ao = 0.72; tilt.y = top ? 0.0 : -0.5; }
    else if (b.at.x == 0) { col *= 0.88; ao = 0.86; }
    if (h2 > 0.985) col *= 0.7; // a knot
    return;
  }
  if (kind == ${KIND.cobble} && top) {
    // rows of cobbles 4 little voxels deep (and a joint), of uneven lengths: a joint wherever the
    // hash is the lowest of its five neighbours along the row (MicroDetail.js does the same)
    int row = idiv(v.z, 5);
    int ay = imod(v.z, 5);
    int x0 = v.x;
    while (x0 > v.x - 7 && !cobbleJoint(x0, row)) x0--;
    int x1 = v.x + 1;
    while (x1 < v.x + 8 && !cobbleJoint(x1, row)) x1++;
    if (x0 == v.x || ay == 0) { col *= 0.6; ao = 0.66; return; }
    float stone = microH(ivec3(x0, row, 92));
    col *= (0.8 + 0.32 * stone) * (0.95 + 0.08 * h);
    col *= mix(vec3(1.0), vec3(1.05, 1.0, 0.92), step(0.5, microH(ivec3(x0, row, 93))));
    tilt = vec2(v.x == x0 + 1 ? -0.5 : (v.x == x1 - 1 ? 0.5 : 0.0), ay == 1 ? -0.5 : (ay == 4 ? 0.5 : 0.0));
    return;
  }
  if (kind == ${KIND.brick} || kind == ${KIND.cobble}) {
    int across = top ? v.x : u;
    int along = top ? v.z : w;
    MicroTile b = microTiles(across, along, 4, 4, 2);
    float stone = microH(ivec3(b.id, kind));
    if (b.joint) {
      col *= kind == ${KIND.cobble} ? 0.62 : 0.86;
      if (kind == ${KIND.brick}) col = mix(col, vec3(dot(col, vec3(0.33))) * 1.05, 0.5);
      ao = 0.68;
      return;
    }
    col *= (0.82 + 0.3 * stone) * (0.95 + 0.08 * h);
    col *= mix(vec3(1.0), vec3(1.04, 1.0, 0.93), step(0.5, microH(ivec3(b.id, 77))));
    tilt = microDome(b.at, 4, 4);
    return;
  }
  if (kind == ${KIND.rock} || kind == ${KIND.basalt}) {
    int across = top ? v.x : u;
    int along = top ? v.z : w;
    int blk = idiv(along, 8);
    int split = 3 + int(microH(ivec3(blk, idiv(across, 8), 9)) * 3.0);
    int ly = imod(along, 8);
    int row = blk * 2 + (ly < split ? 0 : 1);
    int rh = ly < split ? split : 8 - split;
    int rowStart = ly < split ? 0 : split;
    int len = 3 + int(microH(ivec3(row, 0, 13)) * 4.0);
    int off = int(microH(ivec3(row, 0, 14)) * 7.0);
    int sx = idiv(across + off, len);
    int ax = imod(across + off, len);
    int ay = ly - rowStart;
    float stone = microH(ivec3(sx, row, 15));
    bool joint = ax == 0 || ay == 0;
    col *= (0.8 + 0.3 * stone) * (0.92 + 0.14 * h);
    if (joint) { col *= kind == ${KIND.basalt} ? 0.62 : 0.72; ao = 0.7; return; }
    tilt = vec2(ax == 1 ? -0.45 : (ax == len - 1 ? 0.45 : 0.0), ay == 1 ? -0.45 : (ay == rh - 1 ? 0.45 : 0.0));
    if (kind == ${KIND.rock} && top && microH(ivec3(idiv(v.x, 3), 5, idiv(v.z, 3))) > 0.62) col = mix(col, vec3(0.12, 0.25, 0.05) * (0.8 + 0.4 * h), 0.75); // moss
    return;
  }
  if (kind == ${KIND.roofX} || kind == ${KIND.roofZ}) {
    bool alongX = kind == ${KIND.roofX};
    int across = top ? (alongX ? v.x : v.z) : u; // along the rows
    int down = top ? (alongX ? v.z : v.x) : w; // from row to row
    MicroTile s = microTiles(across, down, 3, 2, 1);
    float sh = microH(ivec3(s.id, 23));
    col *= (0.82 + 0.3 * sh) * (0.95 + 0.07 * h);
    if (s.at.y == 0) { col *= 0.78; ao = 0.7; tilt.y = -0.55; }
    else if (s.at.x == 0) { col *= 0.9; ao = 0.85; }
    else tilt.y = 0.3;
    return;
  }
  if (kind == ${KIND.leaf}) {
    ivec3 cl = ivec3(floor(P * 4.0 - sn * 0.5));
    float clump = microH(cl + ivec3(3, 5, 7));
    col *= (0.82 + 0.28 * clump) * (0.94 + 0.1 * h);
    if (h2 < 0.08) { col *= 0.72; ao = 0.7; }
    else if (h2 > 0.93) col *= vec3(1.14, 1.22, 0.86);
    tilt = (microH2(cl) - 0.5) * 1.1;
    return;
  }
  if (kind == ${KIND.bark}) {
    int across = top ? v.x : u;
    bool groove = microH(ivec3(across, 0, axis * 3 + 1)) < 0.34;
    float ridge = microH(ivec3(across, idiv(v.y, 3), 2));
    col *= (0.86 + 0.22 * ridge) * (0.93 + 0.12 * h);
    if (groove && !top) { col *= 0.68; ao = 0.7; }
    else tilt.x = (microH(ivec3(across - 1, 0, axis * 3 + 1)) < 0.34 ? 0.4 : 0.0) - (microH(ivec3(across + 1, 0, axis * 3 + 1)) < 0.34 ? 0.4 : 0.0);
    if (top) { // rings on a cut log
      float r = length(fract(P.xz) - 0.5);
      col *= 0.9 + 0.12 * step(0.5, fract(r * 6.0));
    }
    return;
  }
  if (kind == ${KIND.cloth}) {
    col *= (0.94 + 0.09 * h) * (1.0 - 0.035 * float(imod(w, 2)));
    return;
  }
  if (kind == ${KIND.skin}) {
    col *= 0.98 + 0.035 * h;
    return;
  }
  if (kind == ${KIND.hair}) {
    float strand = microH(ivec3(u, 0, axis));
    col *= (0.82 + 0.28 * strand) * (0.95 + 0.08 * h);
    return;
  }
  if (kind == ${KIND.glass}) {
    float sheen = imod(u + w, 9) <= 1 ? 0.25 : 0.0;
    col *= 0.95 + sheen + 0.05 * h;
    return;
  }
  if (kind == ${KIND.detail}) {
    col *= 0.95 + 0.08 * h;
    return;
  }
  // generic: painted wood, cloth, metal, monsters...
  col *= 0.93 + 0.11 * h;
  if (kind != ${KIND.part} && (imod(u, 8) == 0 || imod(w, 8) == 0)) { col *= 0.93; ao = 0.9; } // the edge of each block
}
`;

const GLSL_FRAGMENT_COLOR = /* glsl */ `
vec2 microTilt = vec2(0.0);
float microAo = 1.0;
if (vMicroKind > 0) {
  // how big a little voxel is on screen: fade the detail out below about a pixel
  vec3 dp = fwidth(vMicroP) * 8.0;
  float px = max(max(dp.x, dp.y), dp.z);
  float detail = 1.0 - smoothstep(0.45, 1.1, px);
  if (detail > 0.0) {
    vec3 before = diffuseColor.rgb;
    microSurface(vMicroKind, vMicroP, vMicroN, diffuseColor.rgb, microTilt, microAo);
    // far away: the average look of the surface (a little darker than flat, like the real thing)
    vec3 avg = before * 0.96;
    diffuseColor.rgb = mix(avg, diffuseColor.rgb, detail);
    microTilt *= detail;
    microAo = mix(0.93, microAo, detail);
  } else {
    diffuseColor.rgb *= 0.96;
    microAo = 0.93;
  }
}
`;

const GLSL_FRAGMENT_NORMAL = /* glsl */ `
if (vMicroKind > 0) normal = normalize(normal + (microTilt.x * vMicroTu + microTilt.y * vMicroTv) * (gl_FrontFacing ? 1.0 : -1.0));
`;

const GLSL_FRAGMENT_LIGHT = /* glsl */ `
reflectedLight.indirectDiffuse *= microAo * microAo;
reflectedLight.directDiffuse *= mix(0.6, 1.0, microAo);
`;

/** Adds the micro-voxel surface to a Lambert shader (called from onBeforeCompile). */
export function patchLambert(shader, material) {
  const kind = materialKind(material);
  const defines = `#define MICRO_DEFAULT ${kind}\n`;
  shader.vertexShader = defines + shader.vertexShader
    .replace('#include <common>', `#include <common>\n${GLSL_VERTEX_PARS}`)
    .replace('#include <project_vertex>', `#include <project_vertex>\n${GLSL_VERTEX}`);
  shader.fragmentShader = defines + shader.fragmentShader
    .replace('#include <common>', `#include <common>\n${GLSL_FRAGMENT_PARS}`)
    .replace('#include <color_fragment>', `#include <color_fragment>\n${GLSL_FRAGMENT_COLOR}`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${GLSL_FRAGMENT_NORMAL}`)
    .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${GLSL_FRAGMENT_LIGHT}`);
}

export function microCacheKey(material) {
  return `micro-${materialKind(material)}`;
}

// Every plain MeshLambertMaterial in the game gets the micro surface (textured world materials
// call patchLambert themselves, see core/textures.js).
const lambert = THREE.MeshLambertMaterial.prototype;
lambert.onBeforeCompile = function (shader) {
  patchLambert(shader, this);
};
lambert.customProgramCacheKey = function () {
  return microCacheKey(this);
};

/**
 * Box positions measured from the box's corner, so a character's little voxels line up with the
 * edges of each part (see models/character.js). w = 2 marks it as set.
 */
export function addMicroPos(geometry) {
  geometry.computeBoundingBox();
  const { min } = geometry.boundingBox;
  const pos = geometry.attributes.position;
  const out = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    out[i * 4] = pos.getX(i) - min.x;
    out[i * 4 + 1] = pos.getY(i) - min.y;
    out[i * 4 + 2] = pos.getZ(i) - min.z;
    out[i * 4 + 3] = 2;
  }
  geometry.setAttribute('microPos', new THREE.BufferAttribute(out, 4));
  const size = geometry.boundingBox.getSize(new THREE.Vector3());
  const sizes = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) size.toArray(sizes, i * 3);
  geometry.setAttribute('microSize', new THREE.BufferAttribute(sizes, 3));
  return geometry;
}
