// The surfaces of the world, as procedural, tileable "relief" layers: each one is a little height
// map (0 = deepest, 1 = the block's face) with a color and a tint mask, one tile per world unit.
// bake.js turns them into textures (normals, ambient occlusion...). No three.js in here: it also
// runs in a worker.
//
// Each layer's gen(u, v) returns [height, [r, g, b] (sRGB 0..1), tint]. tint 1 = this texel takes
// the voxel's own color (the color the game gave the block, so a pink roof stays pink); tint 0 =
// it keeps the baked color as it is (moss, mortar, little daisies, nail heads...).
// scale = tiles per world unit, depth = relief depth in world units, bevel = how round the block's
// edges are, rough = roughness, metal = metalness.

export const N = 256; // texels per tile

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

/** Value noise, periodic in u (Pu cells) and v (Pv cells). u, v in tile units. */
function vnoise(u, v, Pu, Pv = Pu, s = 0) {
  const x = u * Pu, y = v * Pv;
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = fade(x - ix), fy = fade(y - iy);
  const x0 = mod(ix, Pu), x1 = mod(ix + 1, Pu), y0 = mod(iy, Pv), y1 = mod(iy + 1, Pv);
  const a = hash(x0, y0, s), b = hash(x1, y0, s), c = hash(x0, y1, s), d = hash(x1, y1, s);
  return lerp(lerp(a, b, fx), lerp(c, d, fx), fy);
}
function fbm(u, v, P, oct = 4, s = 0, Pv = P) {
  let sum = 0, amp = 0.5, norm = 0;
  for (let o = 0; o < oct; o++) {
    sum += amp * vnoise(u, v, P << o, Pv << o, s + o * 17);
    norm += amp;
    amp *= 0.5;
  }
  return sum / norm;
}
/** Tileable Worley noise on a G x Gv grid (distances in cells). Reuses one result object. */
const W = { f1: 0, f2: 0, id: 0, dx: 0, dy: 0, cx: 0, cy: 0 };
function worley(u, v, G, s = 0, jitter = 0.9, Gv = G) {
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
const grey = (g) => [g, g, g];

// The palette. Tinted texels only use these for their *variation* (the voxel's color is the base),
// so they're kept close to the game's own colors.
const C = {
  grassDark: hex('#2f6b22'), grass: hex('#55aa3b'), grassLight: hex('#93cf58'), grassYellow: hex('#b8c84e'),
  dirt: hex('#8a6a45'), dirtDark: hex('#4f3720'), pebble: hex('#a8957e'),
  mortar: hex('#4a443d'), moss: hex('#5a8a32'),
  shell: hex('#fff3ea'),
  cobGap: hex('#5e4c3a'),
  plankDark: hex('#4a3019'), nail: hex('#3a3a40'),
  fieldMortar: hex('#cfc8b8'),
  brickMortar: hex('#d4cab8'),
  leafGap: hex('#173f1a'),
  lichen: hex('#b5b85a'),
  ember: hex('#ff6a1f'),
};

// ---- surfaces --------------------------------------------------------------------------------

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
  let h = clamp(0.22 + 0.15 * base + 0.58 * tuft * (0.85 + 0.2 * fine) + 0.04 * fine);
  let col = mixc(mulc(C.grassDark, 1.25), C.grass, smooth(0.1, 0.5, h));
  col = mixc(col, C.grassLight, smooth(0.6, 0.95, h) * 0.55);
  col = mixc(col, C.grassYellow, smooth(0.55, 0.8, fbm(u, v, 3, 2, 5)) * 0.25 + (tid > 0.85 ? 0.12 : 0));
  // a few little daisies (they keep their own colors)
  const d = worley(u, v, 3, 44, 0.9);
  if (d.id < 0.08 && d.f1 < 0.09) {
    h = Math.max(h, 0.85 + 0.1 * (1 - d.f1 / 0.1));
    return [h, d.f1 < 0.04 ? hex('#ffd23f') : hex('#fff8f0'), 0];
  }
  return [h, col, 1];
}

/** Where the grass ends on a block's side (v from the bottom of the tile), with round drips. */
function lipEdge(u) {
  let e = 0.7 + 0.05 * (fbm(u, 0.5, 6, 3, 31) - 0.5) * 2;
  const G = 6;
  const x = u * G, ix = Math.floor(x);
  for (let i = -1; i <= 1; i++) {
    const c = mod(ix + i, G);
    if (hash(c, 3, 77) > 0.7) continue;
    const cx = ix + i + 0.5 + (hash(c, 4, 77) - 0.5) * 0.6;
    const w = 0.28 + 0.2 * hash(c, 5, 77);
    const len = 0.06 + 0.14 * hash(c, 6, 77);
    const t = (x - cx) / w;
    if (Math.abs(t) < 1) e = Math.min(e, 0.7 - len * Math.sqrt(1 - t * t));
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
  if (peb > 0.05) {
    const pc = mulc(mixc(C.pebble, hex('#6d5b4a'), hash(w.cx, w.cy, 53 + s)), 0.8 + 0.25 * peb);
    return [h, mixc(col, pc, smooth(0.0, 0.3, peb)), 1 - smooth(0.05, 0.3, peb)];
  }
  return [h, col, 1];
}
/** The side of a grass block: earth, with the turf curling over the top edge. Grass texels are tinted, earth isn't. */
function grassSide(u, v) {
  const e = lipEdge(u);
  if (v < e) {
    const [h, col] = dirtAt(u, v, 0);
    const under = smooth(e - 0.12, e, v); // darker right under the lip
    return [h * (1 - 0.2 * under), mixc(col, C.dirtDark, under * 0.6), 0];
  }
  const t = (v - e) / 0.07;
  const blades = fbm(u, v, 40, 2, 33, 4);
  const lip = Math.sqrt(clamp(t)); // the round underside of the overhang
  const h = 0.3 + 0.7 * lip * (0.86 + 0.14 * blades);
  let col = mixc(C.grassDark, C.grass, 0.4 + 0.6 * blades);
  col = mixc(col, C.grassLight, smooth(0.55, 0.85, blades) * 0.5);
  col = mixc(C.grassDark, col, 0.55 + 0.45 * lip);
  return [h, col, 1];
}
function dirt(u, v) {
  return dirtAt(u, v, 7);
}
/** Packed earth for roads and yards: flatter, with little stones pressed in. */
function path(u, v) {
  const base = fbm(u, v, 6, 4, 300);
  const w = worley(u, v, 9, 301, 0.9);
  const peb = w.id < 0.45 ? Math.pow(clamp(1 - w.f1 / 0.32), 0.5) : 0;
  const rut = fbm(u, v, 2, 3, 302);
  const h = clamp(0.45 + 0.2 * base + 0.25 * peb - 0.1 * smooth(0.6, 0.8, rut));
  let col = mulc(grey(1), 0.88 + 0.22 * base);
  if (peb > 0.05) {
    const pc = grey((0.8 + 0.35 * hash(w.cx, w.cy, 303)) * (0.9 + 0.15 * peb));
    return [h, mixc(col, pc, smooth(0, 0.25, peb)), 1];
  }
  return [h, col, 1];
}

/** Stacked cliff stones, with mortar and moss. */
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
  let col = mulc(grey(1), (0.85 + 0.3 * surf) * (0.88 + 0.24 * id));
  const moss = smooth(0.6, 0.72, fbm(u, v, 5, 3, 68)) * (1 - dome * 0.7);
  if (dome < 0.3) return [h, mixc(C.mortar, col, dome * 0.5), 0.3];
  return [h, mixc(col, C.moss, moss * 0.8), 1 - moss * 0.8];
}

/** Big round-shouldered stones with cracks and lichen (rocks, cave walls, ruins). */
function boulder(u, v) {
  const w = worley(u, v, 3, 190, 0.9);
  const crack = 1 - smooth(0.0, 0.06, w.f2 - w.f1);
  const surf = fbm(u, v, 6, 5, 191);
  const h = clamp(0.4 + 0.55 * surf - 0.35 * crack);
  let col = mulc(grey(1), (0.8 + 0.35 * surf) * (1 - 0.5 * crack) * (0.9 + 0.2 * w.id));
  const lich = smooth(0.64, 0.72, fbm(u, v, 7, 3, 192));
  if (lich > 0.01) return [h, mixc(col, C.lichen, lich * 0.75), 1 - lich * 0.75];
  return [h, col, 1];
}

/** Dark volcanic rock: cracked plates with bubbly pits, and a few embers in the cracks. */
function basalt(u, v) {
  const w = worley(u, v, 3, 220, 0.85);
  const edge = w.f2 - w.f1;
  const plate = smooth(0.0, 0.08, edge);
  const surf = fbm(u, v, 6, 4, 221);
  const pit = worley(u, v, 10, 222, 0.9);
  const hole = pit.id < 0.2 ? smooth(0.22, 0.08, pit.f1) * 0.3 : 0;
  const h = clamp(0.15 + plate * (0.72 + 0.12 * surf + 0.1 * (w.id - 0.5)) - hole);
  const col = mulc(grey(1), (0.88 + 0.2 * surf) * (0.9 + 0.2 * w.id) * (1 - hole * 0.5));
  if (plate < 0.25 && hash(w.cx, w.cy, 223) < 0.25) return [h, mixc(C.ember, hex('#2a1a12'), plate * 3), 0];
  return [h, col, 1];
}

function sand(u, v) {
  const warp = fbm(u, v, 2, 3, 70);
  const ph = u * 2 + v * 1 + 0.8 * warp;
  const s = 0.5 + 0.5 * Math.sin(ph * Math.PI * 2);
  const rip = Math.pow(s, 2.2);
  const grain = fbm(u, v, 64, 2, 71);
  let h = 0.45 + 0.28 * rip + 0.17 * grain + 0.1 * fbm(u, v, 4, 2, 72);
  let col = mulc(grey(1), (0.86 + 0.16 * smooth(0.3, 0.75, h)) * (0.92 + 0.16 * grain));
  const w = worley(u, v, 4, 73, 0.9);
  if (w.id < 0.05 && w.f1 < 0.07) return [Math.max(h, 0.85), mixc(C.shell, hex('#f7c6b7'), w.id * 20), 0];
  return [h, col, 1];
}

function cobble(u, v) {
  const w = worley(u, v, 3, 80, 0.85);
  const edge = w.f2 - w.f1;
  const id = w.id;
  const t = smooth(0.0, 0.38, edge);
  const dome = Math.sqrt(1 - (1 - t) * (1 - t)); // round shoulders, a flattish top
  const surf = fbm(u, v, 10, 3, 81);
  const h = clamp(0.12 + dome * (0.8 + 0.08 * surf + (id - 0.5) * 0.1));
  const col = mulc(grey(1), (0.88 + 0.22 * surf) * (0.88 + 0.24 * id));
  if (dome < 0.25) {
    const gap = fbm(u, v, 4, 2, 82) > 0.55 ? mulc(C.grass, 0.8) : C.cobGap;
    return [h, mixc(gap, col, dome * 2), 0];
  }
  return [h, col, 1];
}

function bark(u, v) {
  const r = fbm(u, v, 10, 4, 90, 2);
  const h = Math.pow(clamp(r * 1.25 - 0.1), 0.8);
  let col = mulc(grey(1), 0.55 + 0.6 * smooth(0.1, 0.7, h));
  return [h, col, 1];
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
  let col = mulc(grey(1), (0.82 + 0.3 * grain) * (0.9 + 0.2 * id) * (1 - 0.35 * k));
  const seam = 1 - ev * eu;
  // two nails near each board's ends
  const du = Math.min(su, 1 - su);
  if (du < 0.06 && du > 0.025 && Math.abs(sv - 0.5) < 0.12) {
    const nd = Math.hypot((du - 0.043) * 3, sv - 0.5);
    if (nd < 0.07) return [h + 0.04, C.nail, 0];
  }
  if (seam > 0.3) return [h, mixc(col, C.plankDark, seam), 1 - seam * 0.8];
  return [h, col, 1];
}

/** Vertical boards (doors, carts, crates). */
function woodV(u, v) {
  const per = 4;
  const c = Math.floor(u * per), su = frac(u * per);
  const e = smooth(0, 0.12, Math.min(su, 1 - su));
  const grain = fbm(u, v, 24, 3, 180, 2);
  const h = clamp(0.15 + 0.8 * e * (0.9 + 0.1 * grain) + (hash(mod(c, per), 0, 181) - 0.5) * 0.08);
  const g = (0.78 + 0.3 * grain) * (0.6 + 0.4 * e);
  return [h, [g, g * 0.98, g * 0.95], 1];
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
  const dEdge = sv - yb;
  if (row === r) h = lerp(h - 0.25, h, smooth(0, 0.07, dEdge));
  let col = mulc(grey(1), (0.85 + 0.22 * surf + 0.12 * (1 - Math.min(t, 1))) * (0.9 + 0.2 * id));
  if (row !== r) col = mulc(col, 0.55);
  return [clamp(h), col, 1];
}

function fieldstone(u, v) {
  const w = worley(u, v, 4, 120, 0.8);
  const edge = w.f2 - w.f1;
  const dome = Math.pow(smooth(0.03, 0.4, edge), 0.6);
  const surf = fbm(u, v, 10, 3, 121);
  const h = clamp(0.12 + dome * (0.78 + 0.15 * surf));
  const col = mulc(grey(1), (0.85 + 0.25 * surf) * (0.88 + 0.24 * w.id));
  if (dome < 0.3) return [h, mixc(C.fieldMortar, col, dome * 1.5), 0.25];
  return [h, col, 1];
}

/** Squared, cut stone blocks (castle walls, towers, foundations). */
function ashlar(u, v) {
  const rows = 2;
  const r = Math.floor(v * rows), sv = frac(v * rows);
  const su_ = u * 2 + (mod(r, 2) ? 0.5 : 0);
  const c = mod(Math.floor(su_), 2), su = frac(su_);
  const e = Math.min(smooth(0, 0.06, Math.min(sv, 1 - sv)), smooth(0, 0.035, Math.min(su, 1 - su)));
  const surf = fbm(u, v, 10, 4, 230);
  const pock = smooth(0.66, 0.74, fbm(u, v, 20, 2, 231)) * 0.12;
  const id = hash(c, mod(r, rows), 232);
  const h = clamp(0.12 + 0.84 * e * (0.9 + 0.1 * surf - pock));
  const col = mulc(grey(1), (0.86 + 0.24 * surf) * (0.9 + 0.2 * id));
  if (e < 0.4) return [h, mixc(mulc(col, 0.55), col, e * 2.5), 1];
  return [h, col, 1];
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
  const col = mulc(grey(1), (0.85 + 0.3 * surf) * (0.88 + 0.24 * id));
  if (e < 0.4) return [h, mixc(C.brickMortar, col, e * 2.5), 0.2];
  return [h, col, 1];
}

/** Lime plaster on stone: smooth, with a few patches where the stones show through. */
function plaster(u, v) {
  const n = fbm(u, v, 6, 5, 240);
  const patch = smooth(0.62, 0.68, fbm(u, v, 3, 3, 241));
  const st = worley(u, v, 5, 242, 0.8);
  const stone = smooth(0.02, 0.2, st.f2 - st.f1);
  const h = clamp(0.85 + 0.1 * n - patch * (0.35 - 0.25 * stone));
  const col = mulc(grey(1), 0.94 + 0.1 * n);
  if (patch > 0.05) return [h, mixc(col, mulc(hex('#a49c8e'), 0.6 + 0.5 * stone), patch), 1 - patch];
  return [h, col, 1];
}

function leaves(u, v) {
  const G = 3;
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
  const col = mulc(grey(1), (0.82 + 0.3 * (btip * 0.5 + 0.5)) * (0.85 + 0.3 * bid));
  if (h < 0.18) return [h, mixc(C.leafGap, col, h / 0.18 * 0.6), 1 - h / 0.18];
  return [h, col, 1];
}

function fabric(u, v) {
  const P = 40;
  const a = Math.floor(u * P), b = Math.floor(v * P);
  const fu = frac(u * P), fv = frac(v * P);
  const over = (a + b) % 2 === 0;
  const h = over ? 0.55 + 0.45 * Math.sin(Math.PI * fu) : 0.55 + 0.45 * Math.sin(Math.PI * fv);
  const g = (0.94 + 0.06 * h) * (0.96 + 0.08 * fbm(u, v, 8, 2, 250));
  return [h, grey(g), 1];
}
/** Painted toys: a smooth face with the faintest brush texture. */
function toy(u, v) {
  const n = fbm(u, v, 8, 3, 160);
  return [0.92 + 0.08 * n, grey(0.97 + 0.05 * n), 1];
}
function skin(u, v) {
  const n = fbm(u, v, 16, 3, 260);
  return [0.9 + 0.1 * n, grey(0.97 + 0.04 * n), 1];
}
function gloss() {
  return [1, [1, 1, 1], 1];
}
function hair(u, v) {
  const s = fbm(u, v, 30, 3, 170, 3);
  const g = 0.75 + 0.35 * s;
  return [0.4 + 0.6 * s, grey(g), 1];
}
function leather(u, v) {
  const w = worley(u, v, 18, 270, 0.9);
  const n = fbm(u, v, 6, 3, 271);
  const h = clamp(0.75 + 0.2 * smooth(0, 0.3, w.f2 - w.f1) + 0.05 * n);
  return [h, grey(0.9 + 0.12 * n), 1];
}
function metal(u, v) {
  const w = worley(u, v, 10, 210, 0.9);
  const h = 0.7 + 0.3 * Math.pow(w.f1, 0.5);
  const brushed = fbm(u, v, 2, 3, 211, 64);
  return [h, grey(0.92 + 0.1 * brushed), 1];
}
function glass(u, v) {
  const n = fbm(u, v, 3, 3, 280);
  return [0.96 + 0.04 * n, grey(0.95 + 0.08 * n), 1];
}
function ripples(u, v) {
  const h = fbm(u, v, 4, 5, 200) * 0.6 + 0.4 * (0.5 + 0.5 * Math.sin((u * 2 + v * 3 + fbm(u, v, 3, 2, 201)) * Math.PI * 2));
  return [h, [1, 1, 1], 1];
}

// Wind-packed powder and deep blue glacial ice. Hairline cracks catch the light
// below a slick surface. Both tile across the half-block relief on Frostreach.
function powder(u, v) {
  const drift = vnoise(u, v, 3, 7, 300);
  const flakes = vnoise(u, v, 58, 58, 301);
  const h = .67 + .24 * drift + .09 * flakes;
  return [h, grey(.88 + .08 * drift + .06 * flakes), 1];
}
function glacier(u, v) {
  const sheet = worley(u, v, 3, 302);
  const vein = 1 - smooth(.003, .025, sheet.f2 - sheet.f1);
  const depth = vnoise(u, v, 6, 6, 303);
  const l = .72 + .23 * depth + .18 * vein;
  return [.96 - vein * .2 + depth * .04, [l, l, 1], 1 - vein * .5];
}

export const LAYERS = [
  { name: 'grassTop', gen: grassTop, depth: 0.12, bevel: 0.05, rough: 0.85 },
  { name: 'grassSide', gen: grassSide, depth: 0.16, bevel: 0.05, rough: 0.9 },
  { name: 'dirt', gen: dirt, depth: 0.12, bevel: 0.07, rough: 0.95 },
  { name: 'path', gen: path, depth: 0.06, bevel: 0.06, rough: 0.92 },
  { name: 'cliff', gen: cliff, depth: 0.2, bevel: 0.08, rough: 0.85 },
  { name: 'boulder', gen: boulder, depth: 0.12, bevel: 0.12, rough: 0.85 },
  { name: 'basalt', gen: basalt, depth: 0.12, bevel: 0.07, rough: 0.8 },
  { name: 'sand', gen: sand, depth: 0.06, bevel: 0.12, rough: 0.95 },
  { name: 'cobble', gen: cobble, depth: 0.08, bevel: 0.06, rough: 0.7 },
  { name: 'bark', gen: bark, depth: 0.08, bevel: 0.03, rough: 0.9 },
  { name: 'plank', gen: plank, depth: 0.06, bevel: 0.04, rough: 0.75 },
  { name: 'woodV', gen: woodV, depth: 0.05, bevel: 0.03, rough: 0.75 },
  { name: 'shingle', gen: shingle, depth: 0.13, bevel: 0.04, rough: 0.7 },
  { name: 'fieldstone', gen: fieldstone, depth: 0.11, bevel: 0.06, rough: 0.85 },
  { name: 'ashlar', gen: ashlar, depth: 0.06, bevel: 0.05, rough: 0.85 },
  { name: 'brick', gen: brick, depth: 0.05, bevel: 0.04, rough: 0.85 },
  { name: 'plaster', gen: plaster, depth: 0.05, bevel: 0.05, rough: 0.9 },
  { name: 'leaves', gen: leaves, depth: 0.14, bevel: 0.08, rough: 0.6 },
  { name: 'fabric', gen: fabric, depth: 0.006, bevel: 0.025, rough: 0.9 },
  { name: 'toy', gen: toy, depth: 0.0, bevel: 0.035, rough: 0.55 },
  { name: 'skin', gen: skin, depth: 0.0, bevel: 0.04, rough: 0.6 },
  { name: 'hair', gen: hair, depth: 0.02, bevel: 0.03, rough: 0.6 },
  { name: 'leather', gen: leather, depth: 0.01, bevel: 0.03, rough: 0.6 },
  { name: 'metal', gen: metal, depth: 0.0, bevel: 0.015, rough: 0.35, metal: 1 },
  { name: 'gloss', gen: gloss, depth: 0, bevel: 0.04, rough: 0.15 },
  { name: 'glass', gen: glass, depth: 0, bevel: 0.03, rough: 0.08 },
  { name: 'powder', gen: powder, depth: .042, bevel: .04, rough: .82, scale: .55 },
  { name: 'glacier', gen: glacier, depth: .022, bevel: .014, rough: .23, scale: .18 },
  { name: 'ripples', gen: ripples, depth: 0.15, bevel: 0, rough: 0.05 },
];
export const L = Object.fromEntries(LAYERS.map((l, i) => [l.name, i]));
