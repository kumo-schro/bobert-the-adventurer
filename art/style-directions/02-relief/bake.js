// 02-relief: procedural, tileable surface bakes. Each layer is a 256x256 tile with a height map
// (0 = deepest, 1 = the block's face), albedo and roughness. From the height we derive a normal
// map (Sobel, scaled by the layer's real depth in world units) and a cavity / AO term.
//
// Two texture arrays come out:
//   A: RG = normal xy (tangent space), B = height, A = ambient occlusion
//   B: RGB = albedo (sRGB), A = roughness
import * as THREE from 'three';

export const N = 256;

// ---- tileable noise --------------------------------------------------------------------------
const mod = (a, n) => ((a % n) + n) % n;
function hash(x, y, s = 0) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s + 1, 982451653)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const frac = (x) => x - Math.floor(x);
const lerp = (a, b, t) => a + (b - a) * t;

/** Value noise, periodic in u (period Pu cells) and v (Pv cells). u, v in tile units. */
export function vnoise(u, v, Pu, Pv = Pu, s = 0) {
  const x = u * Pu, y = v * Pv;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = fade(x - ix), fy = fade(y - iy);
  const x0 = mod(ix, Pu), x1 = mod(ix + 1, Pu), y0 = mod(iy, Pv), y1 = mod(iy + 1, Pv);
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
export function fbm(u, v, P, oct = 4, s = 0, Pv = P) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(u, v, P << o, Pv << o, s + o * 17);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}
/** Tileable Worley noise on a G x G grid. Distances in cell units. Reuses one result object. */
const W = { f1: 0, f2: 0, id: 0, dx: 0, dy: 0, cx: 0, cy: 0 };
export function worley(u, v, G, s = 0, jitter = 0.9, Gv = G) {
  const x = u * G, y = v * Gv;
  const ix = Math.floor(x), iy = Math.floor(y);
  let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i, cy = iy + j, wx = mod(cx, G), wy = mod(cy, Gv);
    const px = cx + 0.5 + (hash(wx, wy, s) - 0.5) * jitter;
    const py = cy + 0.5 + (hash(wx, wy, s + 1) - 0.5) * jitter;
    const dx = px - x, dy = py - y, d = Math.hypot(dx, dy);
    if (d < f1) {
      f2 = f1; f1 = d;
      W.id = hash(wx, wy, s + 2); W.dx = dx; W.dy = dy; W.cx = wx; W.cy = wy;
    } else if (d < f2) f2 = d;
  }
  W.f1 = f1; W.f2 = f2;
  return W;
}

const hex = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
const mixc = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const mulc = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

// ---- layers ----------------------------------------------------------------------------------
// scale = tiles per world unit, depth = relief depth in world units, bevel = edge rounding width
// gen(u, v) -> [height, [r, g, b] (sRGB 0..1), roughness]

const C = {
  grassDark: hex('#2f6b22'), grass: hex('#5aa93a'), grassLight: hex('#9bd35a'), grassYellow: hex('#b8c84e'),
  dirt: hex('#7a4d2a'), dirtDark: hex('#4a2c16'), pebble: hex('#a08c76'),
  stoneA: hex('#8a8f96'), stoneB: hex('#9c9285'), stoneC: hex('#6f747b'), mortar: hex('#3f3a35'), moss: hex('#56802f'),
  sand: hex('#efd393'), sandDark: hex('#cfa966'), shell: hex('#fff1e6'),
  cobA: hex('#c9bba0'), cobB: hex('#ab9e88'), cobC: hex('#bfae92'), cobGap: hex('#5e4a36'),
  bark: hex('#6b4426'), barkLight: hex('#94673f'), barkDark: hex('#2e1c0e'),
  plankA: hex('#c08a55'), plankB: hex('#b07443'), plankC: hex('#cf9a62'), plankDark: hex('#5a3a1e'), nail: hex('#3a3a40'),
  roofA: hex('#6a4bc4'), roofB: hex('#5a3cb0'), roofC: hex('#7d5fd6'), roofDark: hex('#2c1d5e'),
  field: hex('#a8a59b'), fieldB: hex('#b8b0a0'), fieldC: hex('#8e8d88'), fieldMortar: hex('#d6d0c0'),
  brick: hex('#a24c38'), brickB: hex('#8e3f2e'), brickC: hex('#b35a42'), brickMortar: hex('#cfc4b2'),
  leafA: hex('#3f9a3a'), leafB: hex('#57b346'), leafC: hex('#2f8433'), leafD: hex('#79c757'), leafGap: hex('#173f1a'),
  pine: hex('#2f7a46'), pineLight: hex('#4f9c5e'), pineDark: hex('#123821'),
  rock: hex('#8d9096'), rockB: hex('#a09f9a'), lichen: hex('#b5b85a'),
};

function grassTop(u, v) {
  const base = fbm(u, v, 4, 3, 2);
  let tuft = 0, tid = 0;
  for (const [G, s, amp] of [[3, 10, 1], [5, 20, 0.75]]) {
    const w = worley(u, v, G, s, 0.95);
    const ang = Math.atan2(w.dy, w.dx);
    const star = 0.65 + 0.35 * Math.cos(ang * 7 + w.id * 40);
    const t = clamp(1 - w.f1 / (0.62 * star));
    const val = amp * Math.pow(t, 1.3);
    if (val > tuft) { tuft = val; tid = w.id; }
  }
  const fine = fbm(u, v, 32, 2, 3);
  let h = clamp(0.18 + 0.15 * base + 0.62 * tuft * (0.8 + 0.3 * fine) + 0.06 * fine);
  let col = mixc(C.grassDark, C.grass, smooth(0.15, 0.55, h));
  col = mixc(col, C.grassLight, smooth(0.6, 0.95, h) * 0.8);
  col = mixc(col, C.grassYellow, smooth(0.55, 0.8, fbm(u, v, 3, 2, 5)) * 0.35 + (tid > 0.8 ? 0.15 : 0));
  // little daisies
  const d = worley(u, v, 3, 44, 0.9);
  if (d.id < 0.35 && d.f1 < 0.11) {
    const petal = d.f1 < 0.045 ? hex('#ffd23f') : hex('#fff8f0');
    col = petal;
    h = Math.max(h, 0.85 + 0.1 * (1 - d.f1 / 0.11));
  }
  return [h, col, 0.85];
}

function lipEdge(u) {
  // where the grass ends on a block side (v from the bottom), with round drips
  let e = 0.66 + 0.06 * (fbm(u, 0.5, 6, 3, 31) - 0.5) * 2;
  const G = 6;
  const x = u * G, ix = Math.floor(x);
  for (let i = -1; i <= 1; i++) {
    const c = mod(ix + i, G);
    if (hash(c, 3, 77) > 0.7) continue;
    const cx = ix + i + 0.5 + (hash(c, 4, 77) - 0.5) * 0.6;
    const w = 0.28 + 0.2 * hash(c, 5, 77);
    const len = 0.1 + 0.22 * hash(c, 6, 77);
    const t = (x - cx) / w;
    if (Math.abs(t) < 1) e = Math.min(e, 0.66 - len * Math.sqrt(1 - t * t));
  }
  return e;
}
function dirtAt(u, v, s = 0) {
  const base = fbm(u, v, 5, 5, 51 + s);
  const clod = worley(u, v, 4, 60 + s, 0.95);
  const clodH = smooth(0.0, 0.35, clod.f2 - clod.f1) * 0.25;
  const w = worley(u, v, 7, 50 + s, 0.9);
  const big = w.id < 0.12;
  const r0 = big ? 0.42 : 0.3;
  const peb = w.id < 0.38 ? Math.pow(clamp(1 - w.f1 / r0), 0.6) : 0;
  const h = 0.22 + 0.28 * base + clodH + (big ? 0.4 : 0.28) * peb;
  let col = mixc(C.dirtDark, C.dirt, smooth(0.25, 0.6, h - 0.1 * peb));
  col = mulc(col, 0.85 + 0.3 * fbm(u, v, 12, 2, 52 + s));
  if (peb > 0) {
    const pc = mulc(mixc(C.pebble, hex('#6d5b4a'), hash(w.cx, w.cy, 53 + s)), 0.8 + 0.25 * peb);
    col = mixc(col, pc, smooth(0.0, 0.3, peb));
  }
  return [h, col, 0.95];
}
function grassSide(u, v) {
  const e = lipEdge(u);
  if (v < e) {
    const [h, col] = dirtAt(u, v, 0);
    // darker right under the lip
    const under = smooth(e - 0.12, e, v);
    return [h * (1 - 0.15 * under), mixc(col, C.dirtDark, under * 0.5), 0.95];
  }
  const t = (v - e) / 0.07;
  const blades = fbm(u, v, 40, 2, 33, 4);
  const lip = Math.sqrt(clamp(t)); // round underside of the overhang
  const h = 0.3 + 0.7 * lip * (0.86 + 0.14 * blades);
  let col = mixc(C.grassDark, C.grass, 0.4 + 0.6 * blades);
  col = mixc(col, C.grassLight, smooth(0.55, 0.85, blades) * 0.5);
  col = mixc(C.grassDark, col, 0.55 + 0.45 * lip);
  return [h, col, 0.85];
}
function dirt(u, v) { return dirtAt(u, v, 7); }

function cliff(u, v) {
  const wu = u + 0.025 * (fbm(u, v, 4, 2, 60) - 0.5) * 2;
  const wv = v + 0.025 * (fbm(u, v, 4, 2, 61) - 0.5) * 2;
  const rows = 3;
  const r = mod(Math.floor(wv * rows), rows);
  const sv = frac(wv * rows);
  const n = hash(r, 1, 62) > 0.5 ? 3 : 2;
  const off = hash(r, 2, 62);
  const su_ = (wu + off) * n;
  const idx = mod(Math.floor(su_), n);
  const su = frac(su_);
  const px = (su - 0.5) / n, py = (sv - 0.5) / rows;
  const gap = 0.012, rad = 0.06;
  const hx = 0.5 / n - gap, hy = 0.5 / rows - gap;
  const qx = Math.abs(px) - hx + rad, qy = Math.abs(py) - hy + rad;
  const sd = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - rad;
  const id = hash(idx, r, 63);
  const dome = Math.pow(smooth(0, 0.07, -sd), 0.7);
  const tilt = (hash(idx, r, 64) - 0.5) * 0.25 * (px * n * 2) + (hash(idx, r, 65) - 0.5) * 0.2 * (py * rows * 2);
  const surf = fbm(u, v, 8, 4, 66);
  const chip = smooth(0.62, 0.72, fbm(u, v, 12, 3, 67)) * 0.25;
  const h = clamp(0.08 + dome * (0.72 + 0.18 * surf + tilt - chip));
  let col = id < 0.33 ? C.stoneA : id < 0.66 ? C.stoneB : C.stoneC;
  col = mulc(col, 0.85 + 0.3 * surf);
  col = mixc(C.mortar, col, smooth(0.0, 0.25, dome));
  const moss = smooth(0.58, 0.7, fbm(u, v, 5, 3, 68)) * (1 - dome * 0.7);
  col = mixc(col, C.moss, moss * 0.85);
  return [h, col, 0.8 + 0.15 * (1 - dome)];
}

function sand(u, v) {
  const warp = fbm(u, v, 2, 3, 70);
  const ph = u * 2 + v * 1 + 0.8 * warp;
  const s = 0.5 + 0.5 * Math.sin(ph * Math.PI * 2);
  const rip = Math.pow(s, 2.2);
  const grain = fbm(u, v, 64, 2, 71);
  let h = 0.45 + 0.3 * rip + 0.15 * grain + 0.1 * fbm(u, v, 4, 2, 72);
  let col = mixc(C.sandDark, C.sand, 0.55 + 0.45 * smooth(0.3, 0.75, h));
  col = mulc(col, 0.9 + 0.2 * grain);
  const w = worley(u, v, 4, 73, 0.9);
  if (w.id < 0.2 && w.f1 < 0.09) {
    col = mixc(C.shell, hex('#f7c6b7'), w.id * 4);
    h = Math.max(h, 0.85);
  }
  return [h, col, 0.9];
}

function cobble(u, v) {
  const w = worley(u, v, 3, 80, 0.85);
  const edge = w.f2 - w.f1;
  const id = w.id;
  const dome = Math.pow(smooth(0.02, 0.42, edge), 0.55);
  const surf = fbm(u, v, 10, 3, 81);
  const h = clamp(0.1 + dome * (0.78 + 0.14 * surf + (id - 0.5) * 0.12));
  let col = id < 0.33 ? C.cobA : id < 0.66 ? C.cobB : C.cobC;
  col = mulc(col, 0.88 + 0.22 * surf);
  let gapCol = C.cobGap;
  if (fbm(u, v, 4, 2, 82) > 0.52) gapCol = C.grass;
  col = mixc(gapCol, col, smooth(0.0, 0.2, dome));
  return [h, col, 0.75];
}

function bark(u, v) {
  const r = fbm(u, v, 10, 4, 90, 2);
  const h = Math.pow(clamp(r * 1.25 - 0.1), 0.8);
  let col = mixc(C.barkDark, C.bark, smooth(0.15, 0.5, h));
  col = mixc(col, C.barkLight, smooth(0.6, 0.9, h) * 0.6);
  return [h, col, 0.9];
}

function plank(u, v) {
  const rows = 3;
  const r = Math.floor(v * rows);
  const sv = frac(v * rows);
  const rr = mod(r, rows);
  const off = hash(rr, 0, 100);
  const su = frac(u + off);
  const ev = smooth(0.0, 0.16, Math.min(sv, 1 - sv));
  const eu = smooth(0.0, 0.025, Math.min(su, 1 - su));
  const grain = fbm(u + off, v, 2, 4, 101, 24);
  const knot = worley(u + off, v, 3, 102, 0.8);
  const k = knot.id < 0.3 ? smooth(0.2, 0.0, knot.f1) : 0;
  const warp = (hash(rr, 1, 103) - 0.5) * 0.12;
  const h = clamp(0.1 + 0.85 * ev * eu * (0.9 + 0.1 * grain - 0.15 * k) + warp * ev);
  const id = hash(rr, 2, 104);
  let col = id < 0.33 ? C.plankA : id < 0.66 ? C.plankB : C.plankC;
  col = mulc(col, 0.82 + 0.3 * grain);
  col = mixc(col, C.plankDark, k * 0.7 + (1 - ev * eu) * 0.8);
  // two nails near each board end
  const du = Math.min(su, 1 - su);
  if (du < 0.06 && du > 0.025 && Math.abs(sv - 0.5) < 0.12) {
    const nd = Math.hypot((du - 0.043) * 3, (sv - 0.5));
    if (nd < 0.07) return [h + 0.04, C.nail, 0.4];
  }
  return [h, col, 0.75];
}

function shingle(u, v) {
  const rows = 3, cols = 3;
  const lookup = (row, uu) => {
    const su_ = uu * cols + (mod(row, 2) ? 0.5 : 0) + hash(mod(row, rows), 0, 110) * 0.1;
    return { c: mod(Math.floor(su_), cols), su: frac(su_) };
  };
  const r = Math.floor(v * rows);
  const sv = frac(v * rows);
  const a = lookup(r, u);
  const yb = 0.42 * (1 - Math.sqrt(Math.max(0, 1 - Math.pow(2 * a.su - 1, 2))));
  // texel belongs to row r if above its scalloped bottom edge, else to the row below
  let row = r, t = sv, su = a.su, c = a.c;
  if (sv < yb) {
    const b = lookup(r - 1, u);
    row = r - 1; t = sv + 1; su = b.su; c = b.c;
  }
  const id = hash(c, mod(row, rows), 111);
  const surf = fbm(u, v, 12, 3, 112);
  const sideEdge = smooth(0, 0.06, Math.min(su, 1 - su));
  let h = 1 - 0.34 * t + (id - 0.5) * 0.06 + 0.05 * surf;
  h *= 0.75 + 0.25 * sideEdge;
  // round the tab edge
  const dEdge = sv - yb;
  if (row === r) h = lerp(h - 0.25, h, smooth(0, 0.07, dEdge));
  let col = id < 0.33 ? C.roofA : id < 0.66 ? C.roofB : C.roofC;
  col = mulc(col, 0.85 + 0.25 * surf + 0.12 * (1 - Math.min(t, 1)));
  if (row !== r) col = mixc(col, C.roofDark, 0.5);
  return [clamp(h), col, 0.65];
}

function fieldstone(u, v) {
  const w = worley(u, v, 4, 120, 0.8);
  const edge = w.f2 - w.f1;
  const dome = Math.pow(smooth(0.03, 0.4, edge), 0.6);
  const surf = fbm(u, v, 10, 3, 121);
  const h = clamp(0.12 + dome * (0.78 + 0.15 * surf));
  let col = w.id < 0.33 ? C.field : w.id < 0.66 ? C.fieldB : C.fieldC;
  col = mulc(col, 0.85 + 0.25 * surf);
  col = mixc(C.fieldMortar, col, smooth(0, 0.2, dome));
  return [h, col, 0.85];
}

function brick(u, v) {
  const rows = 6, per = 3;
  const r = Math.floor(v * rows), sv = frac(v * rows);
  const su_ = u * per + (mod(r, 2) ? 0.5 : 0);
  const c = mod(Math.floor(su_), per), su = frac(su_);
  const e = Math.min(smooth(0, 0.12, Math.min(sv, 1 - sv)), smooth(0, 0.06, Math.min(su, 1 - su)));
  const surf = fbm(u, v, 16, 3, 130);
  const id = hash(c, mod(r, rows), 131);
  const h = clamp(0.15 + 0.8 * e * (0.9 + 0.1 * surf));
  let col = id < 0.33 ? C.brick : id < 0.66 ? C.brickB : C.brickC;
  col = mulc(col, 0.85 + 0.3 * surf);
  col = mixc(C.brickMortar, col, smooth(0, 0.3, e));
  return [h, col, 0.85];
}

function leaves(u, v) {
  const G = 5;
  const x = u * G, y = v * G;
  const ix = Math.floor(x), iy = Math.floor(y);
  let best = 0, bid = 0, btip = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i, cy = iy + j, wx = mod(cx, G), wy = mod(cy, G);
    for (let k = 0; k < 3; k++) {
      const s = 140 + k * 7;
      const px = cx + hash(wx, wy, s), py = cy + hash(wx, wy, s + 1);
      const ang = hash(wx, wy, s + 2) * Math.PI * 2;
      const L = 0.55 + 0.25 * hash(wx, wy, s + 3), Wd = L * 0.5;
      const base = hash(wx, wy, s + 4) * 0.45;
      const dx = x - px, dy = y - py;
      const lx = dx * Math.cos(ang) + dy * Math.sin(ang);
      const ly = -dx * Math.sin(ang) + dy * Math.cos(ang);
      const tx = lx / L;
      if (Math.abs(tx) >= 1) continue;
      const wdt = Wd * (1 - tx * tx) * (tx < 0 ? 1 : 1 - 0.35 * tx);
      if (Math.abs(ly) >= wdt) continue;
      const across = ly / wdt;
      const vein = Math.exp(-Math.pow(across * 9, 2)) * 0.08;
      const hh = base + 0.5 * Math.sqrt(1 - across * across) * (0.7 + 0.3 * (1 - Math.abs(tx))) - vein + 0.08 * tx;
      if (hh > best) { best = hh; bid = hash(wx, wy, s + 5); btip = tx; }
    }
  }
  const h = clamp(best);
  let col = bid < 0.3 ? C.leafA : bid < 0.6 ? C.leafB : bid < 0.85 ? C.leafC : C.leafD;
  col = mulc(col, 0.85 + 0.25 * (btip * 0.5 + 0.5));
  col = mixc(C.leafGap, col, smooth(0.0, 0.18, h));
  return [h, col, 0.6];
}

function pine(u, v) {
  const rows = 4;
  const r = Math.floor(v * rows), sv = frac(v * rows);
  const off = hash(mod(r, rows), 0, 150);
  const saw = Math.abs(frac((u + off) * 14) - 0.5) * 2; // spiky fringe
  const yb = 0.08 + 0.28 * saw * (0.6 + 0.4 * vnoise(u, 0, 7, 1, 151));
  let row = r, t = sv;
  if (sv < yb) { row = r - 1; t = sv + 1; }
  const needles = fbm(u, v, 48, 2, 152, 3);
  let h = 1 - 0.38 * t + 0.1 * needles;
  const dEdge = sv - yb;
  if (row === r) h = lerp(h - 0.3, h, smooth(0, 0.05, dEdge));
  let col = mixc(C.pine, C.pineLight, clamp(1 - t) * 0.8 + 0.3 * needles);
  if (row !== r) col = mixc(col, C.pineDark, 0.6);
  return [clamp(h), col, 0.75];
}

function fabric(u, v) {
  const P = 40;
  const a = Math.floor(u * P), b = Math.floor(v * P);
  const fu = frac(u * P), fv = frac(v * P);
  const over = (a + b) % 2 === 0;
  const h = over ? 0.55 + 0.45 * Math.sin(Math.PI * fu) : 0.55 + 0.45 * Math.sin(Math.PI * fv);
  const g = 0.9 + 0.1 * h;
  return [h, [g, g, g], 0.9];
}
function smoothLayer(u, v) {
  const n = fbm(u, v, 8, 3, 160);
  return [0.9 + 0.1 * n, [0.97 + 0.03 * n, 0.97 + 0.03 * n, 0.97 + 0.03 * n], 0.5];
}
function gloss(u, v) {
  return [1, [1, 1, 1], 0.1];
}
function hair(u, v) {
  const s = fbm(u, v, 30, 3, 170, 3);
  const g = 0.75 + 0.35 * s;
  return [0.4 + 0.6 * s, [g, g, g], 0.6];
}
function woodV(u, v) {
  const per = 4;
  const c = Math.floor(u * per), su = frac(u * per);
  const e = smooth(0, 0.12, Math.min(su, 1 - su));
  const grain = fbm(u, v, 24, 3, 180, 2);
  const h = clamp(0.15 + 0.8 * e * (0.9 + 0.1 * grain) + (hash(mod(c, per), 0, 181) - 0.5) * 0.08);
  const g = (0.75 + 0.35 * grain) * (0.55 + 0.45 * e);
  return [h, [g, g * 0.97, g * 0.94], 0.8];
}
function boulder(u, v) {
  const w = worley(u, v, 3, 190, 0.9);
  const crack = 1 - smooth(0.0, 0.06, w.f2 - w.f1);
  const surf = fbm(u, v, 6, 5, 191);
  const h = clamp(0.35 + 0.55 * surf - 0.35 * crack);
  let col = mixc(C.rock, C.rockB, smooth(0.3, 0.7, surf));
  col = mulc(col, 0.8 + 0.3 * surf);
  col = mixc(col, mulc(C.rock, 0.45), crack);
  const lich = smooth(0.62, 0.7, fbm(u, v, 7, 3, 192));
  col = mixc(col, C.lichen, lich * 0.8);
  return [h, col, 0.85];
}
function ripples(u, v) {
  const h = fbm(u, v, 4, 5, 200) * 0.6 + 0.4 * (0.5 + 0.5 * Math.sin((u * 2 + v * 3 + fbm(u, v, 3, 2, 201)) * Math.PI * 2));
  return [h, [1, 1, 1], 0.05];
}
function metal(u, v) {
  const w = worley(u, v, 10, 210, 0.9);
  const h = 0.7 + 0.3 * Math.pow(w.f1, 0.5);
  return [h, [0.95, 0.95, 0.95], 0.35 + 0.2 * fbm(u, v, 8, 3, 211)];
}

export const LAYERS = [
  { name: 'grassTop', gen: grassTop, scale: 1, depth: 0.12, bevel: 0.05 },
  { name: 'grassSide', gen: grassSide, scale: 1, depth: 0.16, bevel: 0.05 },
  { name: 'dirt', gen: dirt, scale: 1, depth: 0.12, bevel: 0.08 },
  { name: 'cliff', gen: cliff, scale: 1, depth: 0.22, bevel: 0.1 },
  { name: 'sand', gen: sand, scale: 1, depth: 0.07, bevel: 0.14 },
  { name: 'cobble', gen: cobble, scale: 1, depth: 0.16, bevel: 0.08 },
  { name: 'bark', gen: bark, scale: 1, depth: 0.08, bevel: 0 },
  { name: 'plank', gen: plank, scale: 1, depth: 0.07, bevel: 0.04 },
  { name: 'shingle', gen: shingle, scale: 1, depth: 0.14, bevel: 0.04 },
  { name: 'fieldstone', gen: fieldstone, scale: 1, depth: 0.12, bevel: 0.06 },
  { name: 'brick', gen: brick, scale: 1, depth: 0.05, bevel: 0.04 },
  { name: 'leaves', gen: leaves, scale: 1, depth: 0.14, bevel: 0.08 },
  { name: 'pine', gen: pine, scale: 1, depth: 0.14, bevel: 0.06 },
  { name: 'fabric', gen: fabric, scale: 1, depth: 0.012, bevel: 0.03 },
  { name: 'smooth', gen: smoothLayer, scale: 1, depth: 0, bevel: 0.03 },
  { name: 'hair', gen: hair, scale: 1, depth: 0.03, bevel: 0.03 },
  { name: 'woodV', gen: woodV, scale: 1, depth: 0.05, bevel: 0.03 },
  { name: 'boulder', gen: boulder, scale: 1, depth: 0.12, bevel: 0.12 },
  { name: 'ripples', gen: ripples, scale: 1, depth: 0.15, bevel: 0 },
  { name: 'metal', gen: metal, scale: 1, depth: 0.01, bevel: 0.02 },
  { name: 'gloss', gen: gloss, scale: 1, depth: 0, bevel: 0 },
];
export const L = Object.fromEntries(LAYERS.map((l, i) => [l.name, i]));

function blurWrap(src, r) {
  const out = new Float32Array(N * N), tmp = new Float32Array(N * N);
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += src[y * N + mod(x + i, N)];
    tmp[y * N + x] = s * k;
  }
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += tmp[mod(y + i, N) * N + x];
    out[y * N + x] = s * k;
  }
  return out;
}

/** Bakes every layer. Returns { texA, texB, info: Float32Array(4 * layers) }. */
export function bakeAll() {
  const n = LAYERS.length;
  const A = new Uint8Array(N * N * 4 * n), B = new Uint8Array(N * N * 4 * n);
  const info = new Float32Array(4 * 24);
  LAYERS.forEach((layer, li) => {
    info.set([layer.scale, layer.depth, layer.bevel, 0], li * 4);
    const H = new Float32Array(N * N);
    const off = li * N * N * 4;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const [h, col, rough] = layer.gen((x + 0.5) / N, (y + 0.5) / N);
      H[y * N + x] = h;
      const o = off + (y * N + x) * 4;
      B[o] = clamp(col[0]) * 255; B[o + 1] = clamp(col[1]) * 255; B[o + 2] = clamp(col[2]) * 255; B[o + 3] = clamp(rough) * 255;
    }
    // ambient occlusion: how far below its surroundings a texel sits (two radii)
    const b1 = blurWrap(blurWrap(H, 3), 3), b2 = blurWrap(blurWrap(H, 10), 10);
    // slope in world units: dh/du_world = dh/dtexel * N * scale; real height = h * depth
    const k = (layer.depth * N * layer.scale) / 2;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const h = (xx, yy) => H[mod(yy, N) * N + mod(xx, N)];
      const gx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x - 1, y) - h(x - 1, y + 1)) / 4;
      const gy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x, y - 1) - h(x + 1, y - 1)) / 4;
      let nx = -gx * k, ny = -gy * k, nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l;
      const i = y * N + x;
      const ao = clamp(1 - Math.max(0, b1[i] - H[i]) * 2.2 - Math.max(0, b2[i] - H[i]) * 1.2, 0.15, 1);
      const o = off + i * 4;
      A[o] = (nx * 0.5 + 0.5) * 255; A[o + 1] = (ny * 0.5 + 0.5) * 255; A[o + 2] = H[i] * 255; A[o + 3] = ao * 255;
    }
  });
  const make = (data) => {
    const t = new THREE.DataArrayTexture(data, N, N, n);
    t.format = THREE.RGBAFormat;
    t.type = THREE.UnsignedByteType;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return { texA: make(A), texB: make(B), info };
}
