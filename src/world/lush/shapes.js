// Little geometries for the foliage, all made in code: a grass blade, a leaf, a fern frond, a
// flower head, a stem, a mushroom and a pebble.
import * as THREE from 'three';

/** One grass blade: a tapered strip, y = 0..1 along it, x = -0.5..0.5 across (bent in the shader). */
export function bladeGeometry(segs = 4) {
  const pos = [];
  const idx = [];
  for (let i = 0; i < segs; i++) {
    const t = i / segs;
    const w = Math.pow(1 - t, 0.75);
    pos.push(-0.5 * w, t, 0, 0.5 * w, t, 0);
  }
  pos.push(0, 1, 0);
  for (let i = 0; i < segs - 1; i++) {
    const a = i * 2;
    idx.push(a, a + 1, a + 3, a, a + 3, a + 2);
  }
  const a = (segs - 1) * 2;
  idx.push(a, a + 1, segs * 2);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3));
  g.setIndex(idx);
  return g;
}

/** A leaf: a pointed oval folded along its middle, base at the origin, pointing +y, facing +z. */
export function leafGeometry({ len = 1, width = 0.5, fold = 0.2, segs = 3 } = {}) {
  const pos = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const w = Math.sin(Math.PI * Math.pow(t, 0.8)) * width * 0.5;
    const y = t * len;
    const bend = -0.15 * t * t * len;
    pos.push(-w, y, bend - fold * w, 0, y, bend, w, y, bend - fold * w);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 3;
    const b = a + 3;
    // The two ends taper to a point. Skip the four zero-area triangles per leaf.
    if (i > 0) idx.push(a, b, a + 1, a + 1, b + 1, a + 2);
    if (i < segs - 1) idx.push(a + 1, b, b + 1, a + 2, b + 1, b + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A fern frond: a curved stalk with leaflets both sides, 1 long along +y, arching toward +z. */
export function frondGeometry(pairs = 8) {
  const pos = [];
  const idx = [];
  const at = (t) => new THREE.Vector3(0, Math.sin(t * 1.3) * 0.75, (1 - Math.cos(t * 1.3)) * 0.65);
  const push = (v) => {
    pos.push(v.x, v.y, v.z);
    return pos.length / 3 - 1;
  };
  for (let i = 0; i < pairs; i++) {
    const t = 0.12 + (i / pairs) * 0.85;
    const p = at(t);
    const dir = at(t + 0.04).sub(p).normalize();
    const len = 0.26 * Math.sin(Math.PI * (0.15 + 0.85 * (1 - i / pairs))) + 0.05;
    for (const s of [-1, 1]) {
      const side = new THREE.Vector3(s, 0, 0);
      const tip = p.clone().addScaledVector(side, len).addScaledVector(dir, len * 0.5).add(new THREE.Vector3(0, -len * 0.25, 0));
      const a = push(p);
      const b = push(p.clone().addScaledVector(dir, 0.07));
      const c = push(tip);
      const mid = push(p.clone().addScaledVector(side, len * 0.5).addScaledVector(dir, len * 0.4));
      if (s > 0) idx.push(a, b, mid, mid, b, c);
      else idx.push(a, mid, b, mid, c, b);
    }
  }
  for (let i = 0; i < 6; i++) {
    const p = at(i / 6);
    const q = at((i + 1) / 6);
    const a = push(p.clone().add(new THREE.Vector3(-0.015, 0, 0)));
    const b = push(p.clone().add(new THREE.Vector3(0.015, 0, 0)));
    const c = push(q.clone().add(new THREE.Vector3(-0.015, 0, 0)));
    const d = push(q.clone().add(new THREE.Vector3(0.015, 0, 0)));
    idx.push(a, b, d, a, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A flower: five petals round a middle (aCenter = 1 there), flat, facing +y, radius 1. */
export function flowerHeadGeometry(petals = 5) {
  const pos = [0, 0.03, 0];
  const center = [1];
  const idx = [];
  for (let p = 0; p < petals; p++) {
    const a = (p / petals) * Math.PI * 2;
    const base = pos.length / 3;
    pos.push(Math.cos(a - 0.32) * 0.42, 0.05, Math.sin(a - 0.32) * 0.42, Math.cos(a), 0.16, Math.sin(a), Math.cos(a + 0.32) * 0.42, 0.05, Math.sin(a + 0.32) * 0.42);
    center.push(0, 0, 0);
    idx.push(0, base + 1, base, 0, base + 2, base + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aCenter', new THREE.Float32BufferAttribute(center, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** A stem, 1 tall, standing on the origin. */
export function stemGeometry() {
  return new THREE.CylinderGeometry(0.012, 0.016, 1, 4, 1, true).translate(0, 0.5, 0);
}

/** A mushroom cap (a half dome, radius 1) and its stalk (0.14 tall). */
export function capGeometry() {
  return new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2);
}
export function stalkGeometry() {
  return new THREE.CylinderGeometry(0.03, 0.04, 0.14, 6).translate(0, 0.07, 0);
}

/** A pebble (squashed when placed). */
export function pebbleGeometry() {
  return new THREE.IcosahedronGeometry(1, 0);
}

/** A sprig: three leaves fanned out from one stalk (covers far more than one leaf, for the trees). */
export function sprigGeometry() {
  const parts = [
    [0, 0, 0.9],
    [0.62, -0.25, 0.7],
    [-0.62, 0.25, 0.7],
  ].map(([fan, tilt, size]) => {
    const g = leafGeometry({ width: 0.55 });
    g.scale(size, size, size);
    g.rotateX(tilt * 0.5);
    g.rotateZ(fan);
    return g;
  });
  const pos = [];
  const idx = [];
  let base = 0;
  for (const g of parts) {
    pos.push(...g.getAttribute('position').array);
    idx.push(...Array.from(g.index.array, (i) => i + base));
    base += g.getAttribute('position').count;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
