// Bakes the relief layers (layers.js) into texture data. Plain JS, so it runs in a worker
// (bakeWorker.js) while the world is being built.
//
// Two arrays of N x N tiles come out, one tile per layer:
//   A: RG = normal xy (tangent space, from the height map), B = height, A = ambient occlusion
//   B: RGB = color (sRGB), A = tint (how much the voxel's own color applies)
// and per layer: info (scale, depth, bevel, roughness) and ref (the average tinted color, linear,
// and metalness): the shader multiplies tinted texels by voxelColor / ref.
import { LAYERS, N as FULL_SIZE } from './layers.js';

const mod = (a, n) => ((a % n) + n) % n;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));

function blurWrap(src, r, tmp, out, N) {
  const k = 1 / (2 * r + 1);
  for (let y = 0; y < N; y++) {
    const row = y * N;
    let s = 0;
    for (let i = -r; i <= r; i++) s += src[row + mod(i, N)];
    for (let x = 0; x < N; x++) {
      tmp[row + x] = s * k;
      s += src[row + mod(x + r + 1, N)] - src[row + mod(x - r, N)];
    }
  }
  for (let x = 0; x < N; x++) {
    let s = 0;
    for (let i = -r; i <= r; i++) s += tmp[mod(i, N) * N + x];
    for (let y = 0; y < N; y++) {
      out[y * N + x] = s * k;
      s += tmp[mod(y + r + 1, N) * N + x] - tmp[mod(y - r, N) * N + x];
    }
  }
  return out;
}

export function bakeLayers(N = FULL_SIZE) {
  const n = LAYERS.length;
  const A = new Uint8Array(N * N * 4 * n);
  const B = new Uint8Array(N * N * 4 * n);
  const info = new Float32Array(4 * n);
  const ref = new Float32Array(4 * n);
  const H = new Float32Array(N * N);
  const tmp = new Float32Array(N * N), b1 = new Float32Array(N * N), b2 = new Float32Array(N * N), t2 = new Float32Array(N * N);
  // Keep the occlusion width in world units when baking smaller tiles.
  const short = Math.max(1, Math.round(3 * N / FULL_SIZE));
  const long = Math.max(1, Math.round(10 * N / FULL_SIZE));
  LAYERS.forEach((layer, li) => {
    info.set([layer.scale ?? 1, layer.depth, layer.bevel, layer.rough], li * 4);
    const off = li * N * N * 4;
    let sr = 0, sg = 0, sb = 0, sw = 0;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const [h, col, tint] = layer.gen((x + 0.5) / N, (y + 0.5) / N);
        H[y * N + x] = h;
        const o = off + (y * N + x) * 4;
        B[o] = clamp(col[0]) * 255 + 0.5;
        B[o + 1] = clamp(col[1]) * 255 + 0.5;
        B[o + 2] = clamp(col[2]) * 255 + 0.5;
        B[o + 3] = clamp(tint) * 255 + 0.5;
        if (tint > 0.5) {
          sr += toLinear(clamp(col[0]));
          sg += toLinear(clamp(col[1]));
          sb += toLinear(clamp(col[2]));
          sw++;
        }
      }
    }
    sw = Math.max(sw, 1);
    ref.set([Math.max(sr / sw, 0.01), Math.max(sg / sw, 0.01), Math.max(sb / sw, 0.01), layer.metal ?? 0], li * 4);
    // Ambient occlusion: how far a texel sits below its surroundings (at two sizes).
    blurWrap(blurWrap(H, short, tmp, t2, N), short, tmp, b1, N);
    blurWrap(blurWrap(H, long, tmp, t2, N), long, tmp, b2, N);
    // The slope in world units: dh/du = dh/dtexel * N * scale (heights are 0..1 of `depth`).
    const k = (layer.depth * N * (layer.scale ?? 1)) / 2;
    const h = (xx, yy) => H[mod(yy, N) * N + mod(xx, N)];
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        const gx = (h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x - 1, y) - h(x - 1, y + 1)) / 4;
        const gy = (h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x, y - 1) - h(x + 1, y - 1)) / 4;
        let nx = -gx * k, ny = -gy * k;
        const l = Math.hypot(nx, ny, 1);
        nx /= l;
        ny /= l;
        const i = y * N + x;
        const ao = layer.depth > 0 ? clamp(1 - Math.max(0, b1[i] - H[i]) * 2.2 - Math.max(0, b2[i] - H[i]) * 1.2, 0.2, 1) : 1;
        const o = off + i * 4;
        A[o] = (nx * 0.5 + 0.5) * 255 + 0.5;
        A[o + 1] = (ny * 0.5 + 0.5) * 255 + 0.5;
        A[o + 2] = clamp(H[i]) * 255 + 0.5;
        A[o + 3] = ao * 255 + 0.5;
      }
    }
  });
  return { A, B, info, ref, size: N, layers: n };
}
