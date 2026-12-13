import * as THREE from 'three';
import { SEA } from '../config.js';

// Each convex piece is a list of world x,z points. A point's rim flag marks
// the edge from that point to the next. A cut inside a shape gets no outline.
function clip(points, axis, cut, lower) {
  const out = [];
  let a = points.at(-1);
  let wasIn = (a[axis] < cut) === lower;
  for (const b of points) {
    const inside = (b[axis] < cut) === lower;
    if (inside !== wasIn) {
      const t = (cut - a[axis]) / (b[axis] - a[axis]);
      out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, rim: inside && a.rim });
    }
    if (inside) out.push(b);
    a = b;
    wasIn = inside;
  }
  return out;
}

function buffer(xyz) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  return geometry;
}

// A straight triangle between two steps sinks into the taller block. Cut the
// warning on the same grid as the ground instead. Build it only when aiming,
// with one mesh and one outline per zone, regardless of the number of steps.
export function attackSurface(move, pieces, sweepAt) {
  const { owner, origin, swimming } = move;
  const { game } = owner;
  const fill = [], lines = [];
  const tower = game.towerIsland;
  const cell = !swimming && tower?.isInside(origin.x, origin.z, -2) ? tower.stairCell : 1;
  // For unusually large custom attacks in the editor, bound the grid size.
  let reach = 0;
  for (const piece of pieces) for (const p of piece) {
    reach = Math.max(reach, Math.abs(origin.x - p.x), Math.abs(origin.z - p.z));
  }
  const step = cell * Math.max(1, Math.ceil(reach / (32 * cell)));

  function draw(points, floor) {
    const y = floor + .115 - origin.y;
    const put = (array, p) => array.push(p.x - origin.x, y, p.z - origin.z);
    for (let i = 0; i < points.length; i++) {
      if (i > 1) {
        put(fill, points[0]);
        put(fill, points[i - 1]);
        put(fill, points[i]);
      }
      if (points[i].rim) {
        put(lines, points[i]);
        put(lines, points[(i + 1) % points.length]);
      }
    }
  }

  function bounds(points) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const { x, z } of points) {
      x0 = Math.min(x0, x); x1 = Math.max(x1, x);
      z0 = Math.min(z0, z); z1 = Math.max(z1, z);
    }
    return { x0, x1, z0, z1 };
  }

  // Most boss fights are on flat ground. Draw the original shape there
  // without allocating hundreds of little polygons on every wind-up.
  function level() {
    if (swimming) return SEA.level - SEA.swimDepth;
    const { x0, x1, z0, z1 } = bounds(pieces.flat());
    const y = game.heightAt((x0 + x1) / 2, (z0 + z1) / 2);
    for (let z = Math.floor(z0 / step) * step; z < z1; z += step) {
      for (let x = Math.floor(x0 / step) * step; x < x1; x += step) {
        if (game.heightAt(x + step / 2, z + step / 2) !== y) return null;
      }
    }
    return y;
  }

  function place(points) {
    if (points.length < 3) return;
    const { x0, x1, z0, z1 } = bounds(points);
    // Tiny slivers on the grid boundary can otherwise split forever.
    const splitX = Math.round((x0 + x1) / (2 * step)) * step;
    const splitZ = Math.round((z0 + z1) / (2 * step)) * step;
    if (x0 + 1e-6 < splitX && splitX < x1 - 1e-6) {
      place(clip(points, 'x', splitX, true));
      place(clip(points, 'x', splitX, false));
    } else if (z0 + 1e-6 < splitZ && splitZ < z1 - 1e-6) {
      place(clip(points, 'z', splitZ, true));
      place(clip(points, 'z', splitZ, false));
    } else {
      draw(points, game.heightAt((x0 + x1) / 2, (z0 + z1) / 2));
    }
  }
  const height = level();
  for (const piece of pieces) {
    if (height === null) place(piece);
    else draw(piece, height);
  }
  const geometry = buffer(fill);
  const sweep = new Float32Array(fill.length);
  for (let i = 0; i < fill.length; i += 3) {
    sweepAt(sweep, i, fill[i] + origin.x, fill[i + 2] + origin.z);
  }
  geometry.setAttribute('sweep', new THREE.BufferAttribute(sweep, 3));
  move.group.add(new THREE.Mesh(geometry, move.fill), new THREE.LineSegments(buffer(lines), move.edge));
}

// Keep the whole hazard visible from the first frame. A single advancing
// front shows time remaining, even with the sound off. The same shader
// follows rings, lines and hills without another draw or a per-frame rebuild.
export function warningFill() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
    uniforms: { progress: { value: 0 }, flash: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec3 sweep;
      varying vec3 cursor;
      void main() {
        cursor = sweep;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float progress, flash;
      varying vec3 cursor;
      void main() {
        float d = length(cursor.xy) - cursor.z;
        float front = 1. - smoothstep(.008, .043, abs(progress - d));
        float lit = 1. - smoothstep(progress, progress + .025, d);
        vec3 danger = mix(vec3(.75, .025, .04), vec3(1., .115, .015), lit);
        gl_FragColor = vec4(mix(danger, vec3(1., .86, .34), front), .38 + .26 * lit + .32 * front);
        if (flash > 0.) gl_FragColor = vec4(1., .94, .73, flash * .64);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
