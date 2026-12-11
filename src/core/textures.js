import * as THREE from 'three';
import { createRng } from '../utils/random.js';
import { KIND } from '../world/lush/surfaces.js';
import { lush } from '../world/lush/uniforms.js';

// Little pixel-art textures. Each one is a grayscale image (public/textures/*.png, 32x32, made by
// art/textures/_generate.py) that gets multiplied with each voxel's color. Until the image has
// loaded (or if it can't), a simpler 16x16 version generated in code stands in for it.

const SIZE = 16; // the stand-in made in code...
const IMAGE_SIZE = 32; // ...drawn at this size, so the real image can replace it in place

function makeTexture(seed, shade, image = null) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = IMAGE_SIZE;
  const ctx = canvas.getContext('2d');
  const rng = createRng(seed);
  const scale = IMAGE_SIZE / SIZE;
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const v = Math.round(THREE.MathUtils.clamp(shade(x, y, rng), 0, 1) * 255);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(x * scale, y * scale, scale, scale);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.NearestFilter;
  texture.minFilter = THREE.NearestMipmapLinearFilter; // crisp up close, calm (not noisy) far away
  texture.anisotropy = 4;
  if (image && typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      ctx.clearRect(0, 0, IMAGE_SIZE, IMAGE_SIZE);
      ctx.drawImage(img, 0, 0, IMAGE_SIZE, IMAGE_SIZE);
      texture.needsUpdate = true;
    };
    img.src = `${import.meta.env.BASE_URL}textures/${image}.png`;
  }
  return texture;
}

/** Bark: vertical grooves with a little speckle. */
export const barkTexture = (() => {
  const rng = createRng(11);
  const columns = Array.from({ length: SIZE }, (_, x) => (x % 5 === 0 || rng.chance(0.15) ? 0.62 : 0.85 + rng.next() * 0.12));
  return makeTexture(12, (x, y, r) => columns[x] + (r.next() - 0.5) * 0.12 - (r.chance(0.06) ? 0.15 : 0), 'bark');
})();

/** Leaves: bumpy clusters with dark gaps and bright highlights. */
export const leafTexture = makeTexture(21, (x, y, r) => {
  const roll = r.next();
  if (roll < 0.12) return 0.6; // shadowy gap between leaves
  if (roll < 0.2) return 1.0; // sunlit leaf
  return 0.78 + r.next() * 0.16;
}, 'leaves');

/** Stone: rough speckles with a few cracks. */
export const stoneTexture = (() => {
  const cracks = new Set();
  const rng = createRng(31);
  for (let i = 0; i < 3; i++) {
    let x = rng.int(0, SIZE - 1);
    let y = rng.int(0, SIZE - 1);
    for (let s = 0; s < 6; s++) {
      cracks.add(`${x},${y}`);
      x = (x + rng.int(-1, 1) + SIZE) % SIZE;
      y = (y + 1) % SIZE;
    }
  }
  return makeTexture(32, (x, y, r) => (cracks.has(`${x},${y}`) ? 0.62 : 0.8 + r.next() * 0.18), 'stone');
})();

/** Grass: soft speckle with darker blades and a few bright tips. */
export const grassTexture = (() => {
  const blades = new Set();
  const rng = createRng(41);
  for (let i = 0; i < 18; i++) {
    const x = rng.int(0, SIZE - 1);
    const y = rng.int(0, SIZE - 1);
    blades.add(`${x},${y}`);
    blades.add(`${x},${(y + 1) % SIZE}`);
  }
  return makeTexture(42, (x, y, r) => {
    if (blades.has(`${x},${y}`)) return 0.74;
    if (r.chance(0.05)) return 1.0;
    return 0.86 + r.next() * 0.1;
  }, 'grass');
})();

/** Sand: fine grain with a few darker specks. */
export const sandTexture = makeTexture(51, (x, y, r) => (r.chance(0.07) ? 0.8 : 0.9 + r.next() * 0.1), 'sand');

/** Dirt and cobbles: pebbly, with little light stones. */
export const dirtTexture = makeTexture(61, (x, y, r) => {
  const roll = r.next();
  if (roll < 0.08) return 1.0; // pebble
  if (roll < 0.16) return 0.72;
  return 0.84 + r.next() * 0.1;
}, 'dirt');

/** Wood planks: grain lines, a knot or two. */
export const plankTexture = (() => {
  const rng = createRng(71);
  const knots = new Set([`${rng.int(2, 13)},${rng.int(2, 13)}`, `${rng.int(2, 13)},${rng.int(2, 13)}`]);
  return makeTexture(72, (x, y, r) => {
    if (knots.has(`${x},${y}`)) return 0.6;
    if (y % 4 === 0) return 0.76; // grain line
    return 0.86 + r.next() * 0.08;
  }, 'planks');
})();

/** A soft bevel around every 1x1 block, so voxel buildings show their blocks. */
export const blockTexture = makeTexture(81, (x, y, r) => {
  const edge = x === 0 || y === 0 || x === SIZE - 1 || y === SIZE - 1;
  return edge ? 0.82 : 0.93 + r.next() * 0.07;
}, 'block');

/** Cobblestones, for roads and plazas. */
export const cobbleTexture = makeTexture(91, (x, y, r) => {
  const gap = (x + (Math.floor(y / 4) % 2) * 2) % 4 === 0 || y % 4 === 0;
  return gap ? 0.72 : 0.86 + r.next() * 0.1;
}, 'cobble');

/** Dark volcanic rock, for the fire island. */
export const basaltTexture = makeTexture(101, (x, y, r) => (r.chance(0.1) ? 0.66 : 0.8 + r.next() * 0.12), 'basalt');

/** Roof shingles. */
export const roofTexture = makeTexture(111, (x, y, r) => (y % 4 === 3 ? 0.74 : 0.88 + r.next() * 0.1), 'roof');

/**
 * A Lambert material that paints its texture onto every voxel face, tiled once per world unit.
 * UVs come from the world position, so stretched boxes (tall mountain columns, etc.) get
 * evenly sized pixels instead of a smeared texture. Works with VoxelBuilder's instanced meshes
 * and merged meshes. A class (rather than an onBeforeCompile set on a plain material) so that
 * clones keep the texture: VoxelBuilder and the see-through camera both clone materials.
 */
class TexturedVoxelMaterial extends THREE.MeshLambertMaterial {
  constructor(texture, { fadeNearCamera = false } = {}) {
    super();
    this.voxelTexture = texture;
    this.fadeNearCamera = fadeNearCamera;
  }

  copy(source) {
    super.copy(source);
    this.voxelTexture = source.voxelTexture;
    this.fadeNearCamera = source.fadeNearCamera;
    return this;
  }

  onBeforeCompile(shader) {
    shader.uniforms.voxelTexture = { value: this.voxelTexture };
    shader.uniforms.cameraFocus = cameraFade.focus;
    shader.uniforms.uGrassFar = lush.grassFar;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vVoxelPos;\nvarying vec3 vVoxelNormal;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 voxelWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          voxelWorld = instanceMatrix * voxelWorld;
        #endif
        vVoxelPos = (modelMatrix * voxelWorld).xyz;
        vVoxelNormal = normal;`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
${this.fadeNearCamera ? '#define FADE_NEAR_CAMERA\n' : ''}#define FOLIAGE_KIND ${this.foliage}
uniform sampler2D voxelTexture;
uniform vec3 cameraFocus;
uniform float uGrassFar;
varying vec3 vVoxelPos;
varying vec3 vVoxelNormal;
float vxHash(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vxNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(vxHash(i), vxHash(i + vec2(1, 0)), f.x), mix(vxHash(i + vec2(0, 1)), vxHash(i + vec2(1, 1)), f.x), f.y); }`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        #ifdef FADE_NEAR_CAMERA
          // Leaves between the camera and Bobert (or right in front of the lens) dissolve in a
          // fine dither, so a tree never hides him or fills the screen with green.
          vec3 toFocus = cameraFocus - cameraPosition;
          float along = clamp(dot(vVoxelPos - cameraPosition, toFocus) / max(dot(toFocus, toFocus), 0.001), 0.0, 1.0);
          float off = distance(vVoxelPos, cameraPosition + toFocus * along);
          float keep = smoothstep(1.4, 3.2, off);
          float dither = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
          if (keep < dither) discard;
        #endif
        vec3 voxelAxis = abs(vVoxelNormal);
        vec2 voxelUv = voxelAxis.x > 0.5 ? vVoxelPos.zy : (voxelAxis.y > 0.5 ? vVoxelPos.xz : vVoxelPos.xy);
        diffuseColor.rgb *= texture2D(voxelTexture, voxelUv).rgb;
        // A soft shadow where walls, rocks and trunks meet the ground (most ground is at y = 0), so
        // things sit on the ground instead of floating on it.
        if (voxelAxis.y < 0.5) diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(-0.1, 0.85, abs(vVoxelPos.y)));
        #if FOLIAGE_KIND == ${KIND.GRASS}
          if (vVoxelNormal.y > 0.5) {
            // Soft patches across the meadow (sunny here, deeper green there), and a little shade
            // between the roots near the camera, where the grass blades grow (world/lush/Foliage.js).
            float patchN = vxNoise(vVoxelPos.xz * 0.045) * 0.65 + vxNoise(vVoxelPos.xz * 0.13 + 7.0) * 0.35;
            diffuseColor.rgb *= mix(vec3(0.92, 0.96, 0.92), vec3(1.06, 1.04, 0.92), smoothstep(0.3, 0.75, patchN));
            float camDist = distance(cameraPosition, vVoxelPos);
            float nearD = uGrassFar * 0.3;
            float cover = (camDist < nearD ? 1.0 : pow(nearD / camDist, 1.6)) * clamp((uGrassFar - camDist) / (uGrassFar * 0.2), 0.0, 1.0);
            diffuseColor.rgb *= mix(1.0, 0.86, cover);
          }
        #endif`,
      );
  }

  customProgramCacheKey() {
    return `textured-voxel-${this.fadeNearCamera ? 'fade' : 'solid'}-${this.foliage}`;
  }

  /** What grows on it (see world/lush/surfaces.js). */
  get foliage() {
    return FOLIAGE.get(this.voxelTexture) ?? KIND.NONE;
  }
}

/** Where the camera is looking (the camera rig keeps it up to date), for leaves that fade out of its way. */
export const cameraFade = { focus: { value: new THREE.Vector3() } };

/** `fadeNearCamera`: dissolve where it gets between the camera and the player (tree leaves). */
export function texturedVoxelMaterial(texture, options) {
  return new TexturedVoxelMaterial(texture, options);
}

// What grows on each kind of surface (world/lush/Foliage.js): grass on grass, leaves on leaves...
const FOLIAGE = new Map([
  [grassTexture, KIND.GRASS],
  [sandTexture, KIND.SAND],
  [basaltTexture, KIND.ASH],
  [leafTexture, KIND.LEAVES],
  [stoneTexture, KIND.STONE],
  [blockTexture, KIND.WALL],
  [dirtTexture, KIND.DIRT],
  [barkTexture, KIND.BARK],
  [cobbleTexture, KIND.COBBLE],
]);

// Shared textured materials for the world, so every voxel surface has a little pixel detail.
export const grassMaterial = texturedVoxelMaterial(grassTexture);
export const sandMaterial = texturedVoxelMaterial(sandTexture);
export const dirtMaterial = texturedVoxelMaterial(dirtTexture);
export const plankMaterial = texturedVoxelMaterial(plankTexture);
export const blockMaterial = texturedVoxelMaterial(blockTexture);
export const cobbleMaterial = texturedVoxelMaterial(cobbleTexture);
export const basaltMaterial = texturedVoxelMaterial(basaltTexture);
export const roofMaterial = texturedVoxelMaterial(roofTexture);
