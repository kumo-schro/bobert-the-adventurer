import { BoxGeometry } from 'three';
import { tailoredPart } from '../models/character.js';

// The large forms reuse the Blender library. Preserve a broad front for eyes
// and markings, with round profiles for limbs, tentacles and wing membranes.
// Small teeth, stripes and similar accents only need twelve triangles. They
// share the same material type so mergeParts can still batch an entire joint.
const detail = new BoxGeometry();
detail.userData.shared = true;

export function part(parent, size, color, pos, options = {}) {
  const [w, h, d] = size;
  const round = h > Math.max(w, d) * 1.35 || h < Math.min(w, d) * .45;
  const mesh = tailoredPart(parent, size, color, pos, { profile: round ? 'Band' : 'Trim', ...options });
  if (mesh.userData.trim && !options.profile && (Math.max(w, h, d) < .3 || w * h * d < .009)) {
    mesh.geometry = detail;
  }
  return mesh;
}
