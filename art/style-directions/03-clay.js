// 03 · Claymation: builds a plasticine version of the shared scene as one big GLSL SDF, then
// ray-marches it progressively (jittered pixels + lens + light) into a float accumulation buffer.
import { GLSL, PRIMS, CAMERA, M, FLOWERS, TUFTS, BOBERT, SLIME } from './scene.js';
import { canvas, ready, WIDTH, HEIGHT } from './common.js';

const f = (n) => (Number.isInteger(n) ? `${n}.0` : `${+n.toFixed(5)}`);
const v3 = ([a, b, c]) => `vec3(${f(a)}, ${f(b)}, ${f(c)})`;

// Extra material ids for this page
const PAPER = 40, FOAM = 41, STEM = 42, SEA = 6;

// How each group of shapes is "sculpted": k = how much its parts melt together, round = box
// rounding, lump = hand-made wobble, groundK = how much it melts into the ground.
const GROUPS = {
  house: { k: 0.1, round: 0.09, lump: 0.025, groundK: 0.45 },
  tree: { k: 0.7, round: 0.06, lump: 0.09, groundK: 0.7 },
  pine: { k: 0.35, round: 0.06, lump: 0.045, groundK: 0.5 },
  rock: { k: 0.4, round: 0, lump: 0.07, groundK: 0.55 },
  lantern: { k: 0.06, round: 0.05, lump: 0.01, groundK: 0.3 },
  bobert: { k: 0.09, round: 0.075, lump: 0.012, groundK: 0.12 },
  sword: { k: 0.03, round: 0.025, lump: 0.0, groundK: 0 },
  slime: { k: 0.1, round: 0, lump: 0.02, groundK: 0.38 },
};
// Small pieces pressed onto the surface (they keep their crisp shape and colour)
const DETAIL = new Set([M.EYEBLACK, M.EYEWHITE, M.CHEEK, M.GOLD, M.WINDOW, M.DOOR]);

function primBounds(prim) {
  const [cx, cy, cz] = prim.c;
  let rx, ry, rz;
  if (prim.type === 'box') {
    const ext = prim.rotY ? Math.hypot(prim.h[0], prim.h[2]) : null;
    [rx, ry, rz] = ext ? [ext, prim.h[1], ext] : prim.h;
  } else if (prim.type === 'ellipsoid') [rx, ry, rz] = prim.r;
  else if (prim.type === 'roof') [rx, ry, rz] = [prim.h[0], prim.h[1] * 2, prim.h[2]];
  else return [cx - prim.r, cy, cz - prim.r, cx + prim.r, cy + prim.height, cz + prim.r];
  return [cx - rx, cy - ry, cz - rz, cx + rx, cy + ry, cz + rz];
}

function primGLSL(prim, g) {
  const q = `p - ${v3(prim.c)}`;
  switch (prim.type) {
    case 'box': {
      if (prim.mat === M.EYEBLACK && prim.group === 'bobert') {
        // eyes and the smile: little balls / a worm of black clay pressed into the face
        const [hx, hy] = prim.h;
        return `sdEllipsoid(${q} - vec3(0.0, 0.0, -0.01), ${v3([hx * 1.05, hy * 1.05, 0.045])})`;
      }
      if (prim.mat === M.CHEEK) return `sdEllipsoid(${q} - vec3(0.0, 0.0, -0.015), ${v3([prim.h[0] * 1.1, prim.h[1] * 1.3, 0.035])})`;
      const r = prim.group === 'bobert' ? Math.min(...prim.h) * 0.8 : Math.min(g.round, Math.min(...prim.h) * 0.85);
      const h = prim.h.map((x) => x - r);
      const pp = prim.rotY ? `rotY(${q}, ${f(prim.rotY)})` : `(${q})`;
      return `(sdBox(${pp}, ${v3(h)}) - ${f(r)})`;
    }
    case 'ellipsoid': return `sdEllipsoid(${q}, ${v3(prim.r)})`;
    case 'cylinder': return `(sdCylinderY(${q}, ${f(prim.r * 0.85)}, ${f(prim.height)}) - ${f(prim.r * 0.15)})`;
    case 'cone': return `(sdConeY(${q} + vec3(0.0, 0.06, 0.0), ${f(prim.r - 0.06)}, ${f(prim.height)}) - 0.06)`;
    case 'roof': return `(sdRoof(${q} - vec3(0.0, 0.08, 0.0), ${v3([prim.h[0] - 0.08, prim.h[1], prim.h[2] - 0.08])}) - 0.08)`;
  }
  throw new Error(prim.type);
}

function buildObjects() {
  const groups = new Map();
  for (const prim of PRIMS) {
    if (!groups.has(prim.group)) groups.set(prim.group, []);
    groups.get(prim.group).push(prim);
  }
  let body = '';
  for (const [name, list] of groups) {
    const g = GROUPS[name];
    const pad = g.groundK + g.lump + 0.15;
    const b = list.map(primBounds).reduce((a, c) => [
      Math.min(a[0], c[0]), Math.min(a[1], c[1]), Math.min(a[2], c[2]), Math.max(a[3], c[3]), Math.max(a[4], c[4]), Math.max(a[5], c[5])]);
    const center = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
    const half = [(b[3] - b[0]) / 2 + pad, (b[4] - b[1]) / 2 + pad, (b[5] - b[2]) / 2 + pad];
    body += `  // ${name}\n  { float bd = sdBox(p - ${v3(center)}, ${v3(half)});\n`;
    body += `    if (bd > 0.6) { res.x = min(res.x, bd); } else {\n`;
    body += `      vec2 bo = vec2(1e9, 0.0); vec2 de = vec2(1e9, 0.0);\n`;
    for (const prim of list) {
      const d = primGLSL(prim, g);
      if (DETAIL.has(prim.mat) || (name === 'house' && prim.mat === M.BARK && prim.h?.[2] === 0.03)) {
        body += `      { float d = ${d}; if (d < de.x) de = vec2(d, ${f(prim.mat)}); }\n`;
      } else {
        body += `      bo = sminM(bo, vec2(${d}, ${f(prim.mat)}), ${f(g.k)});\n`;
      }
    }
    if (g.lump) body += `      bo.x += ${f(g.lump)} * lump(p * ${name === 'tree' || name === 'rock' ? '1.6' : '3.0'});\n`;
    body += `      bo = sminM(bo, de, 0.02);\n`;
    body += g.groundK ? `      res = sminM(res, bo, ${f(g.groundK)});\n` : `      if (bo.x < res.x) res = bo;\n`;
    body += `  } }\n`;
  }
  return body;
}

// Flowers (and a few grass sprigs) in bins, so the marcher only tests the ones nearby.
function buildFlowers() {
  const bins = new Map();
  const items = [
    ...FLOWERS.map((fl) => ({ ...fl, kind: 'flower' })),
    ...TUFTS.filter((_, i) => i % 3 === 0).map((t) => ({ ...t, kind: 'tuft' })),
  ];
  for (const it of items) {
    const key = `${Math.floor((it.x + 20) / 6)},${Math.floor((it.z + 20) / 6)}`;
    if (!bins.has(key)) bins.set(key, []);
    bins.get(key).push(it);
  }
  let s = '';
  let seed = 3;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const list of bins.values()) {
    const b = [1e9, 1e9, 1e9, -1e9, -1e9, -1e9];
    for (const it of list) {
      b[0] = Math.min(b[0], it.x - 0.4); b[1] = Math.min(b[1], it.y - 0.3); b[2] = Math.min(b[2], it.z - 0.4);
      b[3] = Math.max(b[3], it.x + 0.4); b[4] = Math.max(b[4], it.y + 0.8); b[5] = Math.max(b[5], it.z + 0.4);
    }
    const center = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2];
    const half = [(b[3] - b[0]) / 2, (b[4] - b[1]) / 2, (b[5] - b[2]) / 2];
    s += `  { float bd = sdBox(p - ${v3(center)}, ${v3(half)}); if (bd > 0.4) { res.x = min(res.x, bd); } else {\n`;
    for (const it of list) {
      if (it.kind === 'flower') {
        const y = it.y + 0.42;
        s += `    { vec3 q = p - ${v3([it.x, y, it.z])};\n`;
        s += `      float st = sdCylinderY(q + vec3(0.0, 0.55, 0.0), 0.045, 0.5); if (st < res.x) res = vec2(st, ${f(STEM)});\n`;
        s += `      float fl = sdEllipsoid(q, vec3(0.2, 0.11, 0.2)) - 0.03 * sin(atan(q.z, q.x) * 5.0 + ${f(rand() * 6)}); if (fl < res.x) res = vec2(fl, ${f(it.mat)});\n`;
        s += `      float ce = length(q - vec3(0.0, 0.1, 0.0)) - 0.075; if (ce < res.x) res = vec2(ce, ${f(it.mat === M.FLOWER_RED ? M.FLOWER_YELLOW : M.SKIN)}); }\n`;
      } else {
        // a sprig: three little clay spikes
        for (let n = 0; n < 3; n++) {
          const a = rand() * 6.28, r = 0.12;
          const x = it.x + Math.cos(a) * r, z = it.z + Math.sin(a) * r;
          s += `    { float d = sdConeY(p - ${v3([x, it.y - 0.1, z])}, 0.09, ${f(0.45 + rand() * 0.25)}); res = sminM(res, vec2(d, ${f(STEM)}), 0.08); }\n`;
        }
      }
    }
    s += `  } }\n`;
  }
  return s;
}

const cam = CAMERA;

// Props hung in front of the paper sweep: placed by where they should land on screen.
function screenToWorld(sx, sy, dist) {
  const ro = cam.position, ta = cam.target;
  const sub = (a, b) => a.map((v, i) => v - b[i]);
  const norm = (a) => { const l = Math.hypot(...a); return a.map((v) => v / l); };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const fw = norm(sub(ta, ro)), rt = norm(cross(fw, [0, 1, 0])), up = cross(rt, fw);
  const th = Math.tan((cam.fov / 2) * Math.PI / 180);
  const u = (sx - 0.5) * (WIDTH / HEIGHT), v = sy - 0.5;
  const rd = norm(fw.map((f, i) => f + (u * rt[i] + v * up[i]) * 2 * th));
  return { p: ro.map((o, i) => o + rd[i] * dist), rt, up, fw };
}
const CLOUD = 43, SUN = 44, WIRE = 28;
function buildProps() {
  let s = '';
  const cloud = (sx, sy, dist, size) => {
    const { p, rt, up } = screenToWorld(sx, sy, dist);
    const blobs = [[0, 0, 1.0], [-1.1, -0.25, 0.75], [1.1, -0.2, 0.8], [-0.45, 0.45, 0.8], [0.55, 0.4, 0.7], [1.9, -0.4, 0.5], [-1.9, -0.45, 0.45]];
    s += `  { float bd = length(p - ${v3(p)}) - ${f(size * 3.4)}; if (bd > 0.6) { res.x = min(res.x, bd); } else {
    vec2 c = vec2(1e9, ${f(CLOUD)});
`;
    for (const [a, b, r] of blobs) {
      const c = p.map((v, i) => v + (rt[i] * a + up[i] * b) * size);
      s += `    c.x = smin(c.x, sdEllipsoid(p - ${v3(c)}, ${v3([r * size, r * size * 0.85, r * size * 0.7])}), ${f(size * 0.5)});
`;
    }
    s += `    c.x += ${f(size * 0.04)} * lump(p * 2.0);
    if (c.x < res.x) res = c; } }
`;
    // its wire
    for (const a of [-0.9, 0.9]) {
      const w = p.map((v, i) => v + (rt[i] * a + up[i] * 0.4) * size);
      s += `  { float d = sdCylinderY(p - ${v3(w)}, 0.035, 40.0); if (d < res.x) res = vec2(d, ${f(WIRE)}); }
`;
    }
  };
  cloud(0.11, 0.82, 66, 2.0);
  cloud(0.3, 0.93, 78, 1.4);
  {
    const { p, rt, up, fw } = screenToWorld(0.885, 0.83, 74);
    const R = 2.6;
    s += `  { float bd = length(p - ${v3(p)}) - ${f(R * 2.0)}; if (bd > 0.6) { res.x = min(res.x, bd); } else {
`;
    s += `    vec3 q = p - ${v3(p)}; vec3 lq = vec3(dot(q, ${v3(rt)}), dot(q, ${v3(up)}), dot(q, ${v3(fw)}));
`;
    s += `    float d = sdEllipsoid(lq, vec3(${f(R)}, ${f(R)}, ${f(R * 0.45)}));
`;
    s += `    float a = atan(lq.y, lq.x); float sec = 6.2832 / 10.0; float aa = mod(a + sec * 0.5, sec) - sec * 0.5;
`;
    s += `    vec2 rq = length(lq.xy) * vec2(cos(aa), sin(aa)) - vec2(${f(R * 1.32)}, 0.0);
`;
    s += `    float ray = sdEllipsoid(vec3(rq, lq.z), vec3(${f(R * 0.36)}, ${f(R * 0.16)}, ${f(R * 0.14)}));
`;
    s += `    d = smin(d, ray, 0.5) + 0.03 * lump(p * 3.0);
    if (d < res.x) res = vec2(d, ${f(SUN)}); } }
`;
    const w = p.map((v, i) => v + up[i] * R * 0.8);
    s += `  { float d = sdCylinderY(p - ${v3(w)}, 0.035, 40.0); if (d < res.x) res = vec2(d, ${f(WIRE)}); }
`;
  }
  return s;
}
const fwd = [cam.target[0] - cam.position[0], 0, cam.target[2] - cam.position[2]];
const fl = Math.hypot(fwd[0], fwd[2]);
const FWD = [fwd[0] / fl, fwd[2] / fl];
const focusPoint = [(BOBERT.x + SLIME.x) / 2, BOBERT.y + 0.8, (BOBERT.z + SLIME.z) / 2];
const FOCUS = Math.hypot(...focusPoint.map((v, i) => v - cam.position[i]));

const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;
uniform vec2 uRes;
uniform int uFrame;
uniform sampler2D uPrev;

${GLSL}

float smin(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float smax(float a, float b, float k) { return -smin(-a, -b, k); }
vec2 sminM(vec2 a, vec2 b, float k) { float h = max(k - abs(a.x - b.x), 0.0) / k; return vec2(min(a.x, b.x) - h * h * k * 0.25, a.x < b.x ? a.y : b.y); }
float lump(vec3 p) {
  return sin(p.x * 1.3 + sin(p.y * 1.1 + 0.3)) * sin(p.y * 1.2 + sin(p.z * 0.9 + 1.0)) * sin(p.z * 1.4 + sin(p.x * 1.0 + 2.0));
}

// ---- hashes & noise ----
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), f.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), f.x), f.y); }
float vnoise3(vec3 p) { return vnoise(p.xy + p.z * 1.7) * 0.5 + vnoise(p.zx * 1.1 - p.y * 1.3) * 0.5; }

// ---- the plasticine landscape: one heightfield for land + sculpted sea ----
float shoreR(vec2 xz) {
  float a = atan(xz.y, xz.x);
  return length(vec2(xz.x, xz.y * 1.15)) / (19.0 + 1.6 * sin(3.0 * a + 0.5) + 1.0 * sin(5.0 * a + 2.0));
}
float seaRipple(vec2 xz) {
  float r = shoreR(xz);
  float w = 0.5 + 0.5 * sin(r * 46.0 + 1.6 * sin(xz.x * 0.35) + 1.4 * sin(xz.y * 0.4 + 1.0) + 2.0 * vnoise(xz * 0.3));
  float broken = smoothstep(0.3, 0.6, vnoise(xz * 0.22 + vec2(r * 9.0, 0.0)));
  return pow(w, 4.0) * broken * smoothstep(0.9, 0.98, r);
}
float seaH(vec2 xz) {
  float a = sin(xz.x * 0.55 + 1.6 * sin(xz.y * 0.23)) * sin(xz.y * 0.47 + xz.x * 0.21 + 1.3 * sin(xz.x * 0.17));
  return -0.16 + 0.05 * a + 0.2 * seaRipple(xz);
}
float landH(vec2 xz) {
  float h = terrainHeight(xz);
  h += 0.07 * sin(xz.x * 1.7 + 1.3 * sin(xz.y * 1.3)) * sin(xz.y * 1.5 + 1.1 * sin(xz.x * 1.1));
  float pd = pathDistance(xz);
  h -= 0.1 * (1.0 - smoothstep(0.6, 0.95, pd)); // the path is pressed into the clay
  return h;
}
const vec2 FWD = vec2(${f(FWD[0])}, ${f(FWD[1])});
const float FLOOR_Y = -1.4;
float paper(vec3 p) {
  float s = dot(p.xz, FWD);
  const float D = 46.0, R = 30.0;
  vec2 q = vec2(s - D, p.y - (FLOOR_Y + R));
  if (q.x < 0.0) return (p.y - FLOOR_Y) * 0.9;
  if (q.y > 0.0) return D + R - s;
  return R - length(q);
}
const float RS = 27.0;
vec2 mapGroundClay(vec3 p) {
  float h = smax(landH(p.xz), seaH(p.xz), 0.7);
  float d = (p.y - h) * 0.55;
  // a round slab of clay, lumpy at the rim
  float a = atan(p.z, p.x);
  float rim = length(p.xz) - RS - 0.6 * sin(a * 7.0 + 1.0) - 0.4 * sin(a * 3.0);
  d = smax(d, rim * 0.9, 1.2);
  return vec2(d, -1.0);
}

vec2 mapClay(vec3 p) {
  vec2 res = mapGroundClay(p);
${buildFlowers()}
${buildObjects()}
${buildProps()}
  float pp = paper(p);
  res = sminM(res, vec2(pp, ${f(PAPER)}), 0.5);
  return res;
}

vec3 calcNormal(vec3 p, float e) {
  const vec2 k = vec2(1, -1);
  return normalize(k.xyy * mapClay(p + k.xyy * e).x + k.yyx * mapClay(p + k.yyx * e).x +
                   k.yxy * mapClay(p + k.yxy * e).x + k.xxx * mapClay(p + k.xxx * e).x);
}

// ---- material: which clay, and its surface marks ----
float matAt(vec3 p, float m, out float foam) {
  foam = 0.0;
  if (m > -0.5) return m;
  if (paper(p) < 0.05) return ${f(PAPER)};
  float land = landH(p.xz), sea = seaH(p.xz);
  if (land < sea + 0.12) { float x = land - sea + 0.06 * sin(p.x * 3.0 + sin(p.z * 2.0)); foam = smoothstep(-0.34, -0.22, x); return ${f(SEA)}; }
  return groundMaterial(p.xz, 0.0);
}

vec3 clayColor(float m) {
  if (m > ${f(PAPER - 0.5)} && m < ${f(PAPER + 0.5)}) return vec3(0.98, 0.58, 0.42);
  if (m > ${f(STEM - 0.5)} && m < ${f(STEM + 0.5)}) return vec3(0.18, 0.55, 0.14);
  if (m > ${f(CLOUD - 0.5)} && m < ${f(CLOUD + 0.5)}) return vec3(0.93, 0.95, 1.0);
  if (m > ${f(SUN - 0.5)} && m < ${f(SUN + 0.5)}) return vec3(1.0, 0.72, 0.12);
  if (m < 1.5) return vec3(0.22, 0.58, 0.10);   // grass
  if (m < 3.5 && m > 2.5) return vec3(0.96, 0.72, 0.38); // sand
  if (m < 4.5 && m > 3.5) return vec3(0.36, 0.38, 0.45); // stone
  if (m < 5.5 && m > 4.5) return vec3(0.80, 0.62, 0.44); // path
  if (m < 6.5 && m > 5.5) return vec3(0.04, 0.36, 0.80); // sea
  if (m < 7.5 && m > 6.5) return vec3(0.50, 0.30, 0.16); // bark
  if (m < 8.5 && m > 7.5) return vec3(0.12, 0.52, 0.16); // leaves
  if (m < 9.5 && m > 8.5) return vec3(0.05, 0.40, 0.28); // pine
  if (m < 10.5 && m > 9.5) return vec3(0.82, 0.48, 0.22); // plank
  if (m < 11.5 && m > 10.5) return vec3(0.42, 0.20, 0.80); // roof
  if (m < 12.5 && m > 11.5) return vec3(0.72, 0.71, 0.68); // wall stone
  if (m < 13.5 && m > 12.5) return vec3(1.0, 0.82, 0.38); // window
  if (m < 14.5 && m > 13.5) return vec3(0.45, 0.25, 0.14); // door
  if (m < 15.5 && m > 14.5) return vec3(1.0, 0.78, 0.60); // skin
  if (m < 16.5 && m > 15.5) return vec3(0.98, 0.22, 0.30); // shirt
  if (m < 17.5 && m > 16.5) return vec3(0.18, 0.32, 0.95); // pants
  if (m < 18.5 && m > 17.5) return vec3(0.45, 0.24, 0.10); // hair
  if (m < 19.5 && m > 18.5) return vec3(0.16, 0.15, 0.17); // shoe
  if (m < 20.5 && m > 19.5) return vec3(0.82, 0.86, 0.92); // steel
  if (m < 21.5 && m > 20.5) return vec3(1.0, 0.75, 0.15); // gold
  if (m < 22.5 && m > 21.5) return vec3(0.30, 0.85, 0.25); // slime
  if (m < 23.5 && m > 22.5) return vec3(1.0, 1.0, 0.98); // eye white
  if (m < 24.5 && m > 23.5) return vec3(0.05, 0.05, 0.06); // eye black
  if (m < 25.5 && m > 24.5) return vec3(1.0, 0.72, 0.30); // lantern glow
  if (m < 26.5 && m > 25.5) return vec3(0.98, 0.22, 0.35); // red flower
  if (m < 27.5 && m > 26.5) return vec3(1.0, 0.84, 0.20); // yellow flower
  if (m < 28.5 && m > 27.5) return vec3(0.20, 0.20, 0.24); // iron
  if (m < 29.5 && m > 28.5) return vec3(0.70, 0.30, 0.22); // brick
  if (m < 30.5 && m > 29.5) return vec3(1.0, 0.55, 0.58); // cheek
  return vec3(1.0, 0.0, 1.0);
}

// Thumbprints: dished presses with fine concentric ridges, scattered in cells on a 2D plane.
float thumbprints(vec2 x, float scale) {
  x /= scale;
  vec2 i = floor(x);
  float h = 0.0;
  for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
    vec2 c = i + vec2(dx, dy);
    vec2 r = hash22(c);
    if (r.x < 0.35) continue;
    vec2 o = c + 0.5 + (r - 0.5) * 0.8;
    vec2 d = x - o;
    float ang = r.y * 6.283;
    d = mat2(cos(ang), -sin(ang), sin(ang), cos(ang)) * d;
    d.x *= 0.75; // oval prints
    float l = length(d);
    float env = 1.0 - smoothstep(0.35, 0.75, l);
    h += env * (-0.6 * (1.0 - l * l) + 0.12 * sin(l * 42.0 + d.x * 6.0));
  }
  return h;
}

// Surface relief (in world units, small) used for bump mapping
float relief(vec3 p, vec3 n, float m) {
  vec3 an = abs(n);
  vec2 uv = an.y > max(an.x, an.z) ? p.xz : (an.x > an.z ? p.zy : p.xy);
  float h = 0.0;
  bool big = m < 1.5 || (m > 2.5 && m < 6.5) || m > 39.5;
  float s = big ? 1.4 : 0.45;
  h += 0.06 * thumbprints(uv + 13.7 * floor(n * 1.5).xy, s);
  // sculpting-tool strokes
  h += 0.012 * sin(dot(uv, vec2(7.0, 3.0)) + 4.0 * vnoise(uv * 1.3)) * vnoise(uv * 2.0 + 5.0);
  h += 0.008 * (vnoise3(p * 9.0) - 0.5);
  if (m > 5.5 && m < 6.5) h = 0.025 * thumbprints(uv, 1.6) + 0.01 * sin(dot(uv, vec2(5.0, 2.0)) + 4.0 * vnoise(uv)); // sea: smoothed by hand
  if (m > 9.5 && m < 10.5) h -= 0.05 * smoothstep(0.85, 1.0, abs(sin(p.y * 7.85))); // planks
  if (m > 10.5 && m < 11.5) h += 0.05 * fract(-p.y * 2.6 + 0.3 * sin(p.x * 2.0)); // roof shingles
  if (m > 8.5 && m < 9.5) h += 0.06 * fract(-p.y * 3.2 + 0.4 * sin(atan(p.z + 10.0, p.x + 11.0) * 9.0)); // pine: carved layers
  if (m > 7.5 && m < 8.5) h += 0.05 * thumbprints(uv * 1.0 + 3.0, 0.35); // leaves: lots of little presses
  if (m > 6.5 && m < 7.5) h += 0.03 * sin(p.y * 12.0 + 3.0 * sin(atan(p.z, p.x) * 3.0)); // bark grooves
  if (m < 1.5) h += 0.02 * sin(dot(p.xz, vec2(9.0, 4.0)) + 6.0 * vnoise(p.xz * 2.0)); // grass: scraped with a tool
  if (m > 3.5 && m < 4.5) h += 0.05 * sin(p.y * 9.0 + 2.0 * vnoise(p.xz * 0.8));
  if (m > 39.5) h = 0.004 * vnoise(p.xz * 30.0); // paper: almost smooth
  return h;
}

float softShadow(vec3 ro, vec3 rd, float k) {
  float res = 1.0, t = 0.04;
  for (int i = 0; i < 80; i++) {
    float h = mapClay(ro + rd * t).x;
    res = min(res, k * h / t);
    t += clamp(h, 0.03, 1.2);
    if (res < 0.002 || t > 45.0) break;
  }
  return clamp(res, 0.0, 1.0);
}

float calcAO(vec3 p, vec3 n) {
  float occ = 0.0, sca = 1.0;
  for (int i = 0; i < 6; i++) {
    float h = 0.04 + 0.22 * float(i);
    float d = mapClay(p + n * h).x;
    occ += (h - d) * sca;
    sca *= 0.8;
  }
  return clamp(1.0 - 0.9 * occ, 0.0, 1.0);
}

uint seed;
float rnd() { seed = seed * 747796405u + 2891336453u; uint w = ((seed >> ((seed >> 28u) + 4u)) ^ seed) * 277803737u; return float((w >> 22u) ^ w) / 4294967295.0; }

vec3 shade(vec3 ro, vec3 rd) {
  float t = 0.0; vec2 h = vec2(0.0);
  bool hit = false;
  for (int i = 0; i < 320; i++) {
    vec3 p = ro + rd * t;
    h = mapClay(p);
    if (h.x < 0.0005 * t) { hit = true; break; }
    t += h.x;
    if (t > 300.0) break;
  }
  vec3 bg = vec3(0.93, 0.78, 0.62);
  if (!hit) return bg;
  vec3 p = ro + rd * t;
  vec3 n = calcNormal(p, 0.0008 * t);
  float foam;
  float m = matAt(p, h.y, foam);
  vec3 col = clayColor(m);
  if (m > 5.5 && m < 6.5) {
    col = mix(col, vec3(0.03, 0.22, 0.62), smoothstep(16.0, 26.0, length(p.xz)));
    col = mix(col, vec3(0.35, 0.75, 1.0), 0.45 * smoothstep(0.3, 0.95, seaRipple(p.xz)));
    col = mix(col, vec3(0.98, 0.98, 1.0), smoothstep(0.35, 0.6, foam) * (0.75 + 0.25 * vnoise(p.xz * 3.0)));
  }
  if (m < 1.5) col *= 0.9 + 0.22 * vnoise(p.xz * 0.35) + 0.1 * vnoise(p.xz * 2.2);
  // marbled colour: clay never mixes perfectly
  col *= 0.94 + 0.1 * vnoise3(p * 2.3);
  // bump: perturb the normal with the gradient of the relief
  float e = 0.012;
  float r0 = relief(p, n, m);
  vec3 g = vec3(relief(p + vec3(e, 0, 0), n, m) - r0, relief(p + vec3(0, e, 0), n, m) - r0, relief(p + vec3(0, 0, e), n, m) - r0) / e;
  g -= n * dot(g, n);
  vec3 nb = normalize(n - g * 0.9);

  float ao = calcAO(p, n);
  // studio lights: warm key (jittered over an area light), cool fill, back rim
  // the key is a big soft spotlight above the front right, aimed at the island
  vec3 keyPos = vec3(24.0, 34.0, 20.0) + (vec3(rnd(), rnd(), rnd()) - 0.5) * 4.0;
  vec3 keyDir = normalize(keyPos - p);
  float cone = dot(-keyDir, normalize(vec3(0.0, 1.5, 0.0) - vec3(24.0, 34.0, 20.0)));
  float spot = 0.15 + 0.85 * smoothstep(0.72, 0.94, cone);
  vec3 keyCol = vec3(1.0, 0.84, 0.64) * 1.9 * spot;
  vec3 fillDir = normalize(vec3(-0.7, 0.45, 0.55));
  vec3 fillCol = vec3(0.50, 0.62, 0.95) * 0.35;
  vec3 rimDir = normalize(vec3(-0.45, 0.55, -0.75));
  vec3 rimCol = vec3(1.0, 0.95, 0.9) * 1.1;

  float sh = softShadow(p + n * 0.01, keyDir, 14.0);
  float w = 0.35;
  float ndl = dot(nb, keyDir);
  float wrap = max(0.0, (ndl + w) / (1.0 + w));
  float lam = max(ndl, 0.0);
  // subsurface: the light that wraps around the terminator comes back richer and warmer
  vec3 sss = col * col * 1.1;
  vec3 diff = keyCol * (col * lam * sh + sss * (wrap - lam) * mix(0.4, 1.0, sh));
  diff += fillCol * col * max(0.0, (dot(nb, fillDir) + 0.5) / 1.5) * ao;
  float sky = 0.5 + 0.5 * nb.y;
  diff += col * mix(vec3(0.45, 0.32, 0.25), vec3(0.75, 0.78, 0.85), sky) * 0.22 * ao;
  float rim = pow(1.0 - max(dot(nb, -rd), 0.0), 3.0) * max(dot(nb, rimDir) * 0.5 + 0.5, 0.0);
  diff += rimCol * rim * 0.35 * ao * mix(col, vec3(1.0), 0.4);
  // glossy clay: a soft, slightly greasy highlight
  vec3 hv = normalize(keyDir - rd);
  float fres = 0.04 + 0.96 * pow(1.0 - max(dot(nb, -rd), 0.0), 5.0);
  float gloss = (m > 21.5 && m < 22.5) ? 140.0 : (m > 39.5 ? 8.0 : 38.0);
  float specAmt = (m > 21.5 && m < 22.5) ? 1.6 : (m > 39.5 ? 0.04 : 0.32);
  if ((m > 19.5 && m < 21.5) || (m > 23.5 && m < 24.5)) { gloss = 90.0; specAmt = 0.9; }
  if (m > 5.5 && m < 6.5) { gloss = 70.0; specAmt = 0.7; }
  vec3 spec = keyCol * sh * specAmt * pow(max(dot(nb, hv), 0.0), gloss) * (gloss + 8.0) / 25.0 * mix(0.3, 1.0, fres);
  vec3 c = diff * mix(0.55, 1.0, ao) + spec;
  // glowing bits (windows, lantern) still read as lit
  if ((m > 12.5 && m < 13.5) || (m > 24.5 && m < 25.5)) c += col * 0.9;
  // slime: a little light bleeds through
  if (m > 21.5 && m < 22.5) c += vec3(0.15, 0.55, 0.12) * pow(1.0 - max(dot(nb, -rd), 0.0), 2.0) * 0.6;
  return c;
}

void main() {
  seed = uint(gl_FragCoord.x) * 1973u + uint(gl_FragCoord.y) * 9277u + uint(uFrame) * 26699u + 1u;
  rnd(); rnd();
  vec2 jitter = vec2(rnd(), rnd()) - 0.5;
  vec2 uv = (gl_FragCoord.xy + jitter - 0.5 * uRes) / uRes.y;
  vec3 ro = vec3(${cam.position.map(f).join(', ')}), ta = vec3(${cam.target.map(f).join(', ')});
  vec3 fw = normalize(ta - ro), rt = normalize(cross(fw, vec3(0, 1, 0))), up = cross(rt, fw);
  float th = tan(radians(${f(cam.fov / 2)}));
  vec3 rd = normalize(fw + (uv.x * rt + uv.y * up) * 2.0 * th);
  // thin lens: a small aperture, focused on Bobert
  float fd = ${f(FOCUS)} / dot(rd, fw);
  vec3 fp = ro + rd * fd;
  float la = rnd() * 6.2832, lr = sqrt(rnd()) * 0.5;
  ro += (rt * cos(la) + up * sin(la)) * lr;
  rd = normalize(fp - ro);
  vec3 c = shade(ro, rd);
  vec4 prev = uFrame == 0 ? vec4(0.0) : texelFetch(uPrev, ivec2(gl_FragCoord.xy), 0);
  outColor = prev + vec4(c, 1.0);
}`;

const FINAL = `#version 300 es
precision highp float;
out vec4 outColor;
uniform sampler2D uAcc;
uniform vec2 uRes;
vec3 aces(vec3 x) { return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0); }
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec4 a = texelFetch(uAcc, ivec2(gl_FragCoord.xy), 0);
  vec3 c = a.rgb / max(a.a, 1.0);
  vec2 uv = gl_FragCoord.xy / uRes;
  c *= 1.0 - 0.32 * pow(length((uv - 0.5) * vec2(1.25, 1.0)), 2.2); // vignette
  c = aces(c * 0.78);
  c = pow(c, vec3(1.0 / 2.2));
  c = mix(vec3(dot(c, vec3(0.299, 0.587, 0.114))), c, 1.18); // a touch more saturation
  c += (hash(gl_FragCoord.xy) - 0.5) * 0.018; // film grain
  outColor = vec4(c, 1.0);
}`;

const VERT = `#version 300 es
in vec2 pos; void main() { gl_Position = vec4(pos, 0.0, 1.0); }`;

export function run({ frames = 24 } = {}) {
  const c = canvas();
  const gl = c.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  gl.getExtension('EXT_color_buffer_float');
  const compile = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(s);
      console.error(log);
      const line = +(/ERROR: 0:(\d+)/.exec(log)?.[1] ?? 0);
      if (line) console.error(src.split('\n').slice(line - 3, line + 2).join('\n'));
    }
    return s;
  };
  const program = (fs) => {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.bindAttribLocation(p, 0, 'pos');
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) console.error(gl.getProgramInfoLog(p));
    return p;
  };
  const trace = program(FRAG);
  const final = program(FINAL);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

  const targets = [0, 1].map(() => {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA32F, WIDTH, HEIGHT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const fb = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  });

  let frame = 0;
  const start = performance.now();
  const step = () => {
    const src = targets[frame % 2], dst = targets[(frame + 1) % 2];
    gl.useProgram(trace);
    gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb);
    gl.viewport(0, 0, WIDTH, HEIGHT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src.tex);
    gl.uniform1i(gl.getUniformLocation(trace, 'uPrev'), 0);
    gl.uniform2f(gl.getUniformLocation(trace, 'uRes'), WIDTH, HEIGHT);
    gl.uniform1i(gl.getUniformLocation(trace, 'uFrame'), frame);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    frame++;
    // show progress
    gl.useProgram(final);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.bindTexture(gl.TEXTURE_2D, dst.tex);
    gl.uniform1i(gl.getUniformLocation(final, 'uAcc'), 0);
    gl.uniform2f(gl.getUniformLocation(final, 'uRes'), WIDTH, HEIGHT);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const elapsed = (performance.now() - start) / 1000;
    if (frame < frames && elapsed < 40) requestAnimationFrame(step);
    else {
      gl.finish();
      console.warn(`clay: ${frame} frames in ${elapsed.toFixed(1)}s`);
      requestAnimationFrame(() => ready());
    }
  };
  requestAnimationFrame(step);
}
