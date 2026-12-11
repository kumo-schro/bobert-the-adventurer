import * as THREE from 'three';
import { reliefUniforms } from '../core/relief/ReliefMaterial.js';
import { lush, WIND_GLSL } from './lush/materials.js';

const BRASS = '#ffb53c';
const INK = '#253455';

/** High enough to keep the sightline from the pier to the captain clear. */
export function pierFlag(b, flags, x, y, z) {
  b.box(x, (y + 5.4) / 2, z, 0.16, 5.4 - y, 0.16, '#5e3b22');
  b.add(x, 5.4, z, BRASS, 0.3);
  flags.push({ x, y: 4.6, z, scale: 1.1 });
}

// One draw per visible group of flags. The cloth bends on the GPU, so flags outside the
// camera don't need updates. Even the light renderer has the game's shared animation clock.
const cloth = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
cloth.onBeforeCompile = (shader) => {
  shader.uniforms.uTime = reliefUniforms.uTime;
  shader.uniforms.uWindDir = lush.windDir;
  shader.uniforms.uWindStrength = lush.windStrength;
  shader.uniforms.cameraFocus = reliefUniforms.cameraFocus;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCloth;\n' + WIND_GLSL)
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      vec2 pole = instanceMatrix[3].xz;
      float gust = lushGust(pole);
      float wave = position.x * 4.0 - uTime * 5.0 + dot(pole, uWindDir) + gust;
      float bend = position.x * (0.05 + gust * 0.06) * uWindStrength;
      transformed.z += sin(wave) * bend;
      transformed.y += cos(wave) * bend * 0.4;
      vCloth = (instanceMatrix * vec4(transformed, 1.0)).xyz;
    `);
  // Leave Bobert visible when the camera passes through a flag on the way inland.
  shader.fragmentShader = shader.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vCloth; uniform vec3 cameraFocus;')
    .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 viewLine = cameraFocus - cameraPosition;
      float along = clamp(dot(vCloth - cameraPosition, viewLine) / max(dot(viewLine, viewLine), 0.001), 0.0, 1.0);
      float gap = distance(vCloth, cameraPosition + along * viewLine);
      float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      if (dither > smoothstep(0.6, 1.2, gap)) discard;
    `);
};

/** A swallowtail with a little four-point star, in each port's own colours. */
export function pennants(spots, color, star) {
  // Thin strips share the same creases so the star stays woven in as the flag bends.
  const positions = [], colors = [], indices = [];
  const ink = new THREE.Color();
  const strip = (x, bottom, top, tint) => {
    const base = positions.length / 3;
    positions.push(x, bottom, 0, x + 0.2, bottom, 0, x + 0.2, top, 0, x, top, 0);
    indices.push(base, base + 1, base + 2, base + 2, base + 3, base);
    ink.set(tint);
    for (let j = 0; j < 4; j++) colors.push(ink.r, ink.g, ink.b);
  };
  for (let i = 0; i < 9; i++) {
    const x = i * 0.2;
    if (i >= 6) {
      const gap = 0.1 + (i - 6) * 0.12;
      strip(x, -0.5, -gap, color);
      strip(x, gap, 0.5, color);
    } else if (i >= 2 && i <= 4) {
      const h = i === 3 ? 0.3 : 0.1;
      strip(x, -0.5, -h, color);
      strip(x, -h, h, star);
      strip(x, h, 0.5, color);
    } else strip(x, -0.5, 0.5, i === 0 ? star : color);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const flags = new THREE.InstancedMesh(geometry, cloth, spots.length);
  const m = new THREE.Matrix4();
  spots.forEach(({ x, y, z, scale }, i) => {
    m.makeRotationY(-0.55).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z);
    flags.setMatrixAt(i, m);
  });
  flags.computeBoundingSphere();
  flags.boundingSphere.radius += 1; // room for the tails in a squall
  return flags;
}

/** A brass-capped lamp on a piling or a stair post. */
export function lantern(frame, glass, x, y, z) {
  frame.box(x, y + 0.06, z, 0.44, 0.12, 0.44, INK);
  glass.box(x, y + 0.35, z, 0.34, 0.46, 0.34, '#ffe074');
  frame.box(x, y + 0.65, z, 0.54, 0.14, 0.54, INK);
  frame.box(x, y + 0.78, z, 0.32, 0.12, 0.32, BRASS);
  frame.box(x, y + 0.9, z, 0.12, 0.12, 0.12, INK);
}
