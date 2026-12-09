import * as THREE from 'three';
import { createRng } from '../utils/random.js';
import { GLOW, GLOW_GLSL } from './glow.js';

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
  /**
   * Glowing in the dark (all optional, see core/glow.js): `edgeGlow` a color for the glowing lines
   * along the top edges of blocks (where a terrace or wall steps down), `edgeStrength` how bright,
   * `edgeFromColor` 0..1 how much the line takes the block's own color instead, `speckles` glowing
   * moss dots on top faces, `windows` makes window glass light up warmly at night.
   */
  constructor(texture, { fadeNearCamera = false, edgeGlow = null, edgeStrength = 1, edgeFromColor = 0, speckles = 0, speckleColor = null, windows = false, edgeDay = 0 } = {}) {
    super();
    this.voxelTexture = texture;
    this.fadeNearCamera = fadeNearCamera;
    this.edgeGlow = edgeGlow ? new THREE.Color(edgeGlow) : null;
    this.edgeStrength = edgeStrength;
    this.edgeFromColor = edgeFromColor;
    this.speckles = speckles;
    this.windows = windows;
    this.speckleColor = speckleColor ? new THREE.Color(speckleColor) : null; // (one color, instead of mint and sky blue)
    this.edgeDay = edgeDay; // how much it glows in the day too (hot volcanic rock)
    this.voxelEdges = false; // set on the merged meshes' copy, which has the edge distances (see VoxelBuilder)
  }

  copy(source) {
    super.copy(source);
    this.voxelTexture = source.voxelTexture;
    this.fadeNearCamera = source.fadeNearCamera;
    this.edgeGlow = source.edgeGlow;
    this.edgeStrength = source.edgeStrength;
    this.edgeFromColor = source.edgeFromColor;
    this.speckles = source.speckles;
    this.windows = source.windows;
    this.speckleColor = source.speckleColor;
    this.edgeDay = source.edgeDay;
    this.voxelEdges = source.voxelEdges;
    return this;
  }

  onBeforeCompile(shader) {
    const edges = !!(this.edgeGlow && this.voxelEdges);
    const defines = [
      this.fadeNearCamera ? '#define FADE_NEAR_CAMERA' : '',
      edges ? '#define EDGE_GLOW' : '',
      this.speckles > 0 ? '#define SPECKLES' : '',
      this.windows ? '#define WINDOW_GLOW' : '',
    ].join('\n');
    shader.uniforms.voxelTexture = { value: this.voxelTexture };
    shader.uniforms.cameraFocus = cameraFade.focus;
    shader.uniforms.glowNight = GLOW.night;
    shader.uniforms.glowTime = GLOW.time;
    shader.uniforms.edgeColor = { value: (this.edgeGlow ?? new THREE.Color()).clone().multiplyScalar(this.edgeStrength) };
    shader.uniforms.edgeFromColor = { value: this.edgeFromColor };
    shader.uniforms.speckleAmount = { value: this.speckles };
    shader.uniforms.glassColor = { value: GLASS };
    shader.uniforms.edgeDay = { value: this.edgeDay };
    shader.uniforms.speckleColor = { value: this.speckleColor ?? new THREE.Color(0, 0, 0) };
    shader.uniforms.speckleTint = { value: this.speckleColor ? 1 : 0 };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\n${defines}\nvarying vec3 vVoxelPos;\nvarying vec3 vVoxelNormal;\n#ifdef EDGE_GLOW\nattribute vec4 edgeDist;\nvarying vec4 vEdgeDist;\n#endif`)
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 voxelWorld = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          voxelWorld = instanceMatrix * voxelWorld;
        #endif
        vVoxelPos = (modelMatrix * voxelWorld).xyz;
        vVoxelNormal = normal;
        #ifdef EDGE_GLOW
          vEdgeDist = edgeDist / 256.0;
        #endif`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>\n${defines}\nuniform sampler2D voxelTexture;\nuniform vec3 cameraFocus;\nvarying vec3 vVoxelPos;\nvarying vec3 vVoxelNormal;
        uniform float glowNight;
        uniform float glowTime;
        uniform vec3 edgeColor;
        uniform float edgeFromColor;
        uniform float speckleAmount;
        uniform vec3 glassColor;
        uniform float edgeDay;
        uniform vec3 speckleColor;
        uniform float speckleTint;
        #ifdef EDGE_GLOW
          varying vec4 vEdgeDist;
        #endif
        ${GLOW_GLSL}`,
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
        vec3 blockColor = diffuseColor.rgb;
        diffuseColor.rgb *= texture2D(voxelTexture, voxelUv).rgb;
        // A soft shadow where walls, rocks and trunks meet the ground (most ground is at y = 0), so
        // things sit on the ground instead of floating on it.
        if (voxelAxis.y < 0.5) diffuseColor.rgb *= mix(0.72, 1.0, smoothstep(-0.1, 0.85, abs(vVoxelPos.y)));`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        float glowAmount = max(glowNight, edgeDay);
        if (glowAmount > 0.001) {
          float viewDist = length(vViewPosition);
          // A slow wave of light running over the island.
          float shimmer = 0.72 + 0.28 * sin(vVoxelPos.x * 0.35 + vVoxelPos.z * 0.27 - glowTime * 0.9);
          #ifdef EDGE_GLOW
            // Glowing lines along the top edges of terraces, walls and steps.
            float d = min(min(vEdgeDist.x, vEdgeDist.y), min(vEdgeDist.z, vEdgeDist.w));
            float px = max(fwidth(d), 1e-4);
            float w = 0.035;
            float wide = max(w, px * 0.75);
            float line = (1.0 - smoothstep(wide - px * 0.5, wide + px * 0.5, d)) * (w / wide);
            float halo = exp(-d * 9.0) * 0.22;
            vec3 tint = mix(edgeColor, max(blockColor, vec3(0.02)) / max(max(blockColor.r, blockColor.g), max(blockColor.b, 0.02)) * length(edgeColor) * 0.6, edgeFromColor);
            float fade = 1.0 - smoothstep(45.0, 120.0, viewDist);
            totalEmissiveRadiance += tint * (line + halo) * shimmer * fade * glowAmount;
          #endif
          #ifdef SPECKLES
            // Glowing moss dots, twinkling slowly.
            if (vVoxelNormal.y > 0.5) {
              vec2 g = vVoxelPos.xz * 4.0;
              vec2 cell = floor(g);
              float h = glowHash(cell);
              vec2 f = fract(g) - 0.5 - (vec2(glowHash(cell + 7.1), glowHash(cell + 3.7)) - 0.5) * 0.5;
              float dotGlow = smoothstep(0.17, 0.04, length(f)) * step(1.0 - 0.05 * speckleAmount, h);
              float twinkle = 0.6 + 0.4 * sin(glowTime * (1.0 + h * 2.0) + h * 40.0);
              float near = 1.0 - smoothstep(18.0, 50.0, viewDist);
              vec3 speck = mix(mix(vec3(0.25, 1.0, 0.75), vec3(0.4, 0.8, 1.0), fract(h * 13.0)), speckleColor, speckleTint);
              totalEmissiveRadiance += speck * 1.6 * dotGlow * twinkle * near * glowAmount;
            }
          #endif
          #ifdef WINDOW_GLOW
            // Window glass lit warmly from inside.
            vec3 gd = abs(blockColor - glassColor);
            if (max(gd.r, max(gd.g, gd.b)) < 0.02) {
              diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.75, 0.4), glowNight);
              totalEmissiveRadiance += vec3(1.0, 0.62, 0.26) * 2.6 * glowNight;
            }
          #endif
        }`,
      );
  }

  customProgramCacheKey() {
    return ['textured-voxel', this.fadeNearCamera, !!(this.edgeGlow && this.voxelEdges), this.speckles > 0, this.windows].join('-');
  }
}

// Window glass in the building recipes (see models/buildings.js), which lights up at night.
const GLASS = new THREE.Color('#9fdcff');

/** Where the camera is looking (the camera rig keeps it up to date), for leaves that fade out of its way. */
export const cameraFade = { focus: { value: new THREE.Vector3() } };

/** `fadeNearCamera`: dissolve where it gets between the camera and the player (tree leaves). */
export function texturedVoxelMaterial(texture, options) {
  return new TexturedVoxelMaterial(texture, options);
}

// Shared textured materials for the world, so every voxel surface has a little pixel detail.
// At night their block edges glow (each kind in its own color, see TexturedVoxelMaterial).
export const grassMaterial = texturedVoxelMaterial(grassTexture, { edgeGlow: '#3dffb4', edgeStrength: 2.2, speckles: 1 });
export const sandMaterial = texturedVoxelMaterial(sandTexture, { edgeGlow: '#4fc8ff', edgeStrength: 2.2 });
export const dirtMaterial = texturedVoxelMaterial(dirtTexture, { edgeGlow: '#ffb45a', edgeStrength: 1.0 });
export const plankMaterial = texturedVoxelMaterial(plankTexture, { edgeGlow: '#ffc46b', edgeStrength: 1.5 });
export const blockMaterial = texturedVoxelMaterial(blockTexture, { windows: true });
export const cobbleMaterial = texturedVoxelMaterial(cobbleTexture, { edgeGlow: '#ffc46b', edgeStrength: 1.6 });
export const basaltMaterial = texturedVoxelMaterial(basaltTexture, { edgeGlow: '#ff5a1f', edgeStrength: 2.4, edgeDay: 0.3, speckles: 1.4, speckleColor: '#ff7a2a' }); // hot even in the day
export const roofMaterial = texturedVoxelMaterial(roofTexture, { edgeGlow: '#ffffff', edgeStrength: 2.2, edgeFromColor: 0.85 });
/** Plain blocks (no pixel texture) whose top edges glow in their own colors at night: flowers, grass tufts. */
export const glowingPlainMaterial = texturedVoxelMaterial(
  makeTexture(1, () => 1),
  { edgeGlow: '#7dffd0', edgeStrength: 2.6, edgeFromColor: 0.65 },
);
