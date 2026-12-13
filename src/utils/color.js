import * as THREE from 'three';

const palette = new Map();

// Returns a slightly varied copy of a color. Small per-voxel variation is what
// makes the voxel look feel hand-made instead of flat.
export function vary(color, rng, amount = 0.04) {
  // Parse repeated CSS palette entries once. Only vary the copy.
  let base = palette.get(color);
  if (!base) {
    base = new THREE.Color(color);
    if (typeof color === 'string' && palette.size < 512) palette.set(color, base);
  }
  return base.clone().offsetHSL(
    (rng.next() - 0.5) * amount * 0.5,
    (rng.next() - 0.5) * amount,
    (rng.next() - 0.5) * amount,
  );
}
