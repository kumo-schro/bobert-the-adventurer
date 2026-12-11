// 11-yarnfelt: procedural fabric textures (height -> normal map + a grey "shade" map that darkens
// the grooves). Everything tiles. Made in JS typed arrays, no image files.
import * as THREE from 'three';
import { fbm, vnoise, worley } from '../02-relief/bake.js';

const S = 256;
const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const frac = (x) => x - Math.floor(x);

function bake(gen, { strength = 3, size = S, gray = false } = {}) {
  const H = new Float32Array(size * size), shade = new Float32Array(size * size);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const [h, s] = gen((x + 0.5) / size, (y + 0.5) / size);
    H[y * size + x] = h;
    shade[y * size + x] = s;
  }
  const nrm = new Uint8Array(size * size * 4), alb = new Uint8Array(size * size * 4);
  const h = (x, y) => H[mod(y, size) * size + mod(x, size)];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const gx = (h(x + 1, y) - h(x - 1, y)) * strength * (size / 256);
    const gy = (h(x, y + 1) - h(x, y - 1)) * strength * (size / 256);
    let nx = -gx, ny = -gy, nz = 1;
    const l = Math.hypot(nx, ny, nz);
    const o = (y * size + x) * 4;
    nrm[o] = (nx / l * 0.5 + 0.5) * 255; nrm[o + 1] = (ny / l * 0.5 + 0.5) * 255; nrm[o + 2] = (nz / l * 0.5 + 0.5) * 255; nrm[o + 3] = 255;
    // R = shade (darker in the grooves), G = thread mask (contrasting stitches)
    const sv = shade[y * size + x];
    alb[o] = clamp(sv > 1.2 ? 1 : sv) * 255; alb[o + 1] = sv > 1.2 ? 255 : 0; alb[o + 2] = 0; alb[o + 3] = 255;
    if (gray) alb[o + 1] = alb[o + 2] = alb[o];
  }
  const tex = (data) => {
    const t = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.magFilter = THREE.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
    return t;
  };
  return { normal: tex(nrm), shade: tex(alb) };
}

/** Stocking stitch: columns of V's. 6 columns x 7 rows per tile. */
function knit(u, v) {
  const cols = 6, rows = 7;
  const x = u * cols, y = v * rows;
  const ix = Math.floor(x), iy = Math.floor(y);
  let best = 0, ply = 0;
  for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
    const cx = ix + i + 0.5, cy = iy + j + 0.5;
    for (const s of [-1, 1]) {
      // each leg: an oval tilted out from the bottom of the V
      const lx = cx + s * 0.24, ly = cy + 0.05;
      const ang = s * 0.55;
      const dx = x - lx, dy = y - ly;
      const ax = dx * Math.cos(ang) - dy * Math.sin(ang);
      const ay = dx * Math.sin(ang) + dy * Math.cos(ang);
      const e = (ax / 0.26) ** 2 + (ay / 0.62) ** 2;
      if (e < 1) {
        const hh = Math.sqrt(1 - e) * (0.85 + 0.15 * vnoise(u, v, 24, 24, mod(ix + i, cols) + 7));
        if (hh > best) { best = hh; ply = Math.sin((ay * 6 + ax * 3 * s) * Math.PI * 2); }
      }
    }
  }
  const fuzz = fbm(u, v, 32, 3, 5);
  const h = best * (0.9 + 0.06 * ply) + 0.05 * fuzz;
  const shade = 0.45 + 0.55 * Math.pow(best, 0.6) + 0.05 * ply - 0.08 * (1 - fuzz);
  return [h, shade];
}

/** Felt: matted fibres, soft mottling. */
function felt(u, v) {
  const f = fbm(u, v, 16, 4, 20);
  const fib = fbm(u, v, 64, 2, 21);
  return [0.5 * f + 0.25 * fib, 0.86 + 0.14 * f - 0.06 * fib];
}

/** Yarn wrapped round and round (u = around, v = along). */
function yarnWrap(u, v) {
  const turns = 10;
  const t = frac(v * turns + u * 1); // helix
  const prof = Math.sin(Math.PI * t);
  const ply = Math.sin((v * turns * 3 + u * 3 - t) * Math.PI * 2) * 0.5 + 0.5;
  const fuzz = fbm(u, v, 32, 2, 30);
  return [Math.sqrt(prof) * (0.85 + 0.1 * ply) + 0.05 * fuzz, 0.5 + 0.5 * Math.sqrt(prof) - 0.08 * ply];
}

/** Quilted pillows with a running stitch along each seam: 1 pillow per tile. */
function quilt(u, v) {
  const du = Math.min(u, 1 - u), dv = Math.min(v, 1 - v);
  const pillow = Math.sin(Math.PI * u) ** 0.6 * Math.sin(Math.PI * v) ** 0.6;
  const fz = fbm(u, v, 16, 3, 40);
  let h = pillow * 0.9 + 0.05 * fz, shade = 0.55 + 0.45 * pillow;
  // running stitch just inside the seam
  for (const [d, along] of [[du, v], [dv, u]]) {
    if (Math.abs(d - 0.07) < 0.014 && frac(along * 7) < 0.55) { h += 0.12; shade = 1.6; }
  }
  return [h, shade];
}

/** Felt with horizontal running-stitch rows (the cottage walls): 3 rows per tile. */
function plankStitch(u, v) {
  const [fh, fs] = felt(u, v);
  const rv = frac(v * 3);
  const seam = smooth(0.06, 0.0, Math.min(rv, 1 - rv));
  let h = fh * 0.6 - seam * 0.4, shade = fs - seam * 0.25;
  if (Math.min(rv, 1 - rv) > 0.08 && Math.min(rv, 1 - rv) < 0.14 && frac(u * 8) < 0.55 && rv > 0.5) { h += 0.25; shade = 1.5; }
  return [h, shade];
}

/** Felt with a running stitch around the edge of the uv square (doors, windows, blades). */
function border(u, v) {
  const [fh, fs] = felt(u, v);
  const du = Math.min(u, 1 - u), dv = Math.min(v, 1 - v);
  const d = Math.min(du, dv);
  let h = fh * 0.6 + smooth(0.0, 0.06, d) * 0.3, shade = fs;
  const along = du < dv ? v : u;
  if (Math.abs(d - 0.09) < 0.018 && frac(along * 7) < 0.55) { h += 0.3; shade = 1.6; }
  return [h, shade];
}

/** A round felt disc with a blanket stitch around the rim (cylinder caps use polar uvs). */
function disc(u, v) {
  const [fh, fs] = felt(u, v);
  const x = u - 0.5, y = v - 0.5;
  const r = Math.hypot(x, y) * 2, a = Math.atan2(y, x);
  let h = fh * 0.5 + 0.3 * smooth(1.0, 0.85, r), shade = fs;
  if (Math.abs(r - 0.8) < 0.035 && frac((a / (Math.PI * 2)) * 22) < 0.55) { h += 0.3; shade = 1.55; }
  // the blanket stitch spokes over the edge
  if (r > 0.8 && r < 0.98 && frac((a / (Math.PI * 2)) * 22 + 0.25) < 0.12) { h += 0.25; shade = 1.5; }
  return [h, shade];
}

/** Button: rim, dished middle and four holes (polar uvs on a cylinder cap). */
function button(u, v) {
  const x = u - 0.5, y = v - 0.5;
  const r = Math.hypot(x, y) * 2;
  let h = r > 0.78 ? 1 - (r - 0.78) * 2 : 0.7 + 0.3 * (r / 0.78) ** 2;
  let shade = 1;
  for (const [hx, hy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const d = Math.hypot(x - hx * 0.11, y - hy * 0.11);
    if (d < 0.06) { h -= 0.6 * smooth(0.06, 0.03, d); shade = 0.15 + 0.85 * smooth(0.035, 0.06, d); }
  }
  return [h, shade];
}

export function makeTextures() {
  return {
    knit: bake(knit, { strength: 4 }),
    felt: bake(felt, { strength: 2.5 }),
    yarn: bake(yarnWrap, { strength: 5 }),
    quilt: bake(quilt, { strength: 4 }),
    plank: bake(plankStitch, { strength: 5 }),
    border: bake(border, { strength: 5 }),
    disc: bake(disc, { strength: 5 }),
    button: bake(button, { strength: 8, size: 128, gray: true }),
  };
}
