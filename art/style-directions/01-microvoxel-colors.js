// Per-voxel colors for the micro-voxel pages (01-microvoxel and 04-pathtraced): every voxel a
// touch different, plus per-plank, per-shingle, per-cobble and per-stone tints.
import { M, MATERIALS, PRIMS } from './scene.js';
import { X, EXTRA_COLORS, hash3, noise3, fbm3, cobble, shingle } from './01-microvoxel-vox.js';

/** Returns colorOf(m, i, j, k, out): writes sRGB 0..255 into out, returns emissive 0..255. */
export function makeColorOf(vox) {
  const STEP = vox.step;
  const hex = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
  const BASE = {};
  for (const [id, m] of Object.entries(MATERIALS)) BASE[id] = hex(m.color);
  for (const [id, c] of Object.entries(EXTRA_COLORS)) BASE[id] = hex(c);
  const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
  const GRASS_DARK = hex('#4a9e30'), GRASS_LIGHT = hex('#8fd24c'), GRASS_SUN = hex('#c8e060');
  const LEAF_DARK = hex('#2a6e2c'), LEAF_LIGHT = hex('#62b347'), LEAF_SPARK = hex('#9ad65c');
  const PINE_DARK = hex('#1d5636'), PINE_LIGHT = hex('#3d8c52');
  const SAND_A = hex('#f2dc9c'), SAND_B = hex('#e2c07e');
  const STONE_A = hex('#a8a296'), STONE_B = hex('#7f7d78');
  const MORTAR = hex('#d6c7ae');
  const house = PRIMS.find((p) => p.mat === M.PLANK);
  const roof = PRIMS.find((p) => p.type === 'roof');
  const base = PRIMS.find((p) => p.mat === M.WALLSTONE);
  const slime = PRIMS.find((p) => p.mat === M.SLIME);
  const [ox, oy, oz] = vox.origin;

  return function colorOf(m, i, j, k, out) {
    const x = ox + (i + 0.5) * STEP, y = oy + (j + 0.5) * STEP, z = oz + (k + 0.5) * STEP;
    let c = BASE[m] ?? [255, 0, 255];
    const h = hash3(i, j, k);
    let v = 0.94 + 0.12 * h; // every voxel a touch different
    let em = 0;
    switch (m) {
      case M.GRASS: case X.BLADE: case X.BLADE_TIP: {
        const n = fbm3(x * 0.22, 0.5, z * 0.22);
        c = lerp3(GRASS_DARK, GRASS_LIGHT, Math.min(1, Math.max(0, n * 1.6 - 0.3)));
        if (m === X.BLADE) c = lerp3(c, GRASS_LIGHT, 0.35);
        if (m === X.BLADE_TIP) c = lerp3(c, GRASS_SUN, 0.4);
        v = 0.88 + 0.22 * h;
        break;
      }
      case M.SAND: c = lerp3(SAND_A, SAND_B, noise3(x * 1.3, y * 1.3, z * 1.3)); if (h > 0.96) c = [250, 246, 236]; break;
      case M.STONE: case M.WALLSTONE: {
        c = lerp3(STONE_A, STONE_B, fbm3(x * 1.1, y * 1.1, z * 1.1));
        if (m === M.WALLSTONE) {
          const ly = y - (base.c[1] - base.h[1]);
          const row = Math.floor(ly / 0.27);
          const along = Math.abs(z - base.c[2]) > base.h[2] - STEP * 1.5 ? x : z;
          v *= 0.84 + 0.3 * hash3(row, Math.floor(along / 0.55 + row * 0.5 + 10), 3);
        }
        break;
      }
      case X.MOSS: c = lerp3(hex('#5e8f34'), hex('#8fb84a'), h); break;
      case M.DIRT: v = 0.8 + 0.35 * h; break;
      case M.PATH: {
        const cb = cobble(x, z);
        v = 0.8 + 0.32 * cb.id;
        c = lerp3(c, hex('#c9b28c'), hash3(Math.floor(cb.id * 1e6), 1, 1) * 0.6);
        break;
      }
      case X.GAP: v = 0.8 + 0.2 * h; break;
      case M.PLANK: {
        const ly = y - (house.c[1] - house.h[1]);
        const board = Math.floor(ly / 0.375);
        const along = Math.abs(z - house.c[2]) > house.h[2] - STEP * 1.5 ? x : z;
        v = 0.8 + 0.3 * hash3(board, Math.floor(along / 1.7 + board * 0.37 + 20), 9);
        v *= 0.93 + 0.12 * noise3(along * 3.0, ly * 18, 0); // grain
        break;
      }
      case M.ROOF: {
        const [hx, hy, hz] = roof.h;
        const lx = x - roof.c[0], lz = z - roof.c[2];
        const s = (Math.abs(lz) / hz) * Math.hypot(hy, hz);
        const sh = shingle(lx, s);
        v = 0.8 + 0.32 * hash3(sh.row, sh.col, lz > 0 ? 1 : 2);
        if (sh.f < 0.4) v *= 0.82; // the shaded upper part of each row, tucked under the next
        if (h > 0.97) v *= 1.2;
        break;
      }
      case M.BRICK: {
        const row = Math.floor(y / 0.25);
        const u = (x + z) / 0.375 + (row % 2) * 0.5;
        if ((y / 0.25) % 1 < 0.25 || u % 1 < 0.2) c = MORTAR;
        else v = 0.85 + 0.3 * h;
        break;
      }
      case M.LEAVES: {
        const n = fbm3(x * 0.9, y * 0.9, z * 0.9);
        c = lerp3(LEAF_DARK, LEAF_LIGHT, Math.min(1, Math.max(0, n * 1.5 - 0.25 + (y - 8) * 0.06)));
        if (h > 0.93) c = LEAF_SPARK;
        v = 0.9 + 0.2 * h;
        break;
      }
      case M.PINE: {
        c = lerp3(PINE_DARK, PINE_LIGHT, noise3(x * 2.2, y * 2.2, z * 2.2));
        if (h > 0.94) c = lerp3(c, hex('#5fae63'), 0.7);
        break;
      }
      case M.BARK: v = 0.75 + 0.35 * noise3(x * 5, y * 0.7, z * 5) + 0.1 * h; break;
      case M.WINDOW: c = [255, 214, 120]; em = 150; v = 1; break;
      case M.GLOW: c = [255, 190, 90]; em = 255; v = 1; break;
      case M.SLIME: {
        const ly = (y - slime.c[1]) / slime.r[1];
        c = lerp3(hex('#1fa040'), hex('#86f070'), Math.min(1, Math.max(0, ly * 0.6 + 0.5)));
        v = 0.97 + 0.06 * h;
        em = 10;
        break;
      }
      case M.SKIN: case M.SHIRT: case M.PANTS: case M.HAIR: case M.EYEBLACK: case M.EYEWHITE:
      case M.CHEEK: case M.STEEL: case M.GOLD: case M.SHOE:
        v = 0.97 + 0.06 * h;
        break;
      case M.FLOWER_RED: case M.FLOWER_YELLOW: case X.PETAL_WHITE: v = 0.95 + 0.1 * h; em = 12; break;
    }
    out[0] = Math.min(255, c[0] * v);
    out[1] = Math.min(255, c[1] * v);
    out[2] = Math.min(255, c[2] * v);
    return em;
  };
}
