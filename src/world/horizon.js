import * as THREE from 'three';
import { createRng, createNoise2D } from '../utils/random.js';
import { SEED } from '../config.js';

// A cylindrical pixel panorama, drawn once in four independent inks. The sky
// shader scrolls the clouds and shifts each ridge by a different amount as you
// travel. Values encode relief, so the same silhouettes can catch changing light.
export function horizonMap() {
  const w = 3072, h = 256;
  const data = new Uint8Array(w * h * 4);
  const rng = createRng(SEED + 715);
  const noise = createNoise2D(SEED + 340);
  const paint = (x, y, layer, shade) => {
    if (y < 0 || y >= h) return;
    const index = (y * w + (x + w) % w) * 4 + layer;
    data[index] = Math.max(data[index], shade);
  };
  // Folded faces, snowy ledges and a broken line of lower forested headlands.
  // The two open passes frame the rising and setting sun.
  for (const layer of [0, 1]) {
    for (let c = 0; c < w; c += rng.int(50, 130)) {
      const span = rng.int(55, 158);
      const pass = Math.abs(Math.abs(c / w - .5) - .295);
      const peak = rng.range(28, 93) * (.25 + .75 * THREE.MathUtils.smoothstep(pass, .008, .055));
      const drift = rng.range(-.48, .48);
      for (let x = -span; x <= span; x += 2) {
        const a = Math.abs(x) / span;
        const ridge = noise((x + c) * .031, c) * 10 + noise(x * .113, c) * 5;
        const top = Math.floor((peak * (1 - a) + ridge - 6) * (layer ? .49 : 1));
        const snow = peak * .71 - 9 * noise(x * .15, c) - 6 * Math.sin(x * .2);
        for (let y = 0; y < top; y++) {
          const fold = x + drift * (peak - y) + .14 * (peak - y) * Math.sin((y + x) * .145);
          const bright = fold < 0;
          const facet = Math.sin(fold * .21 + y * .28) > .3;
          const ice = !layer && peak > 53 && y > Math.max(32, snow);
          const shade = ice ? (bright ? 249 : 182) : (bright ? 106 : 47) + (facet ? 31 : 0);
          paint(c + x, y, layer, shade);
          paint(c + x + 1, y, layer, shade);
        }
        if (layer && top > 3 && rng.chance(.52)) {
          const size = rng.int(2, 7);
          for (let j = 0; j < size; j++) {
            paint(c + x, top + j, layer, 58);
            if (j < size * .6) paint(c + x + 1, top + j, layer, 58);
          }
        }
      }
    }
  }
  // Broad cloud shelves, warm scalloped rims and thin streaks between them.
  // Higher clouds move more slowly. Keep gaps for the moon and aurora.
  for (const layer of [2, 3]) {
    for (let i = 0; i < 26; i++) {
      const cx = rng.int(0, w), base = layer === 2 ? rng.int(40, 140) : rng.int(75, 204);
      const width = rng.int(22, 105), height = rng.int(5, 37);
      for (let j = 0; j < 14; j++) {
        const arc = rng.range(-1, 1), at = cx + Math.round(arc * width);
        const tall = height * (1 - Math.abs(arc) * .78) * rng.range(.5, 1.3);
        const span = rng.int(10, 34);
        const bottom = base + rng.int(-3, 4);
        for (let x = -span; x < span; x += 3) {
          const rise = Math.sqrt(1 - (x / span) ** 2);
          const top = Math.round(tall * rise / 3) * 3;
          for (let y = 0; y < top; y++) {
            const tone = y < 3 ? 58 : y >= top - 3 ? 245 : y >= tall * .45 ? 170 : 92;
            for (let k = 0; k < 3; k++) paint(at + x + k, bottom + y, layer, tone);
          }
        }
      }
      for (let j = 0; j < 5; j++) {
        const left = cx + rng.int(-140, 100), y = base - rng.int(5, 21);
        const n = rng.int(15, 70);
        for (let x = left; x < left + n; x++) {
          paint(x, y, layer, 138);
          paint(x, y + 1, layer, 210);
        }
      }
    }
  }
  const map = new THREE.DataTexture(data, w, h);
  map.wrapS = THREE.RepeatWrapping;
  map.needsUpdate = true;
  return map;
}
