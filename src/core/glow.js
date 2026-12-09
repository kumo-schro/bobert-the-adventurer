import * as THREE from 'three';

// Shared values for everything that glows in the dark (the "bioluminescent" look). DayNight keeps
// them up to date; materials read them as shader uniforms, so the whole island lights itself up
// as evening falls without anything having to be rebuilt.
//   night  0 in the day, 1 in the middle of the night (eased, so the glow comes on at dusk)
//   dusk   1 around sunset and sunrise
//   time   seconds (for shimmering and twinkling)
export const GLOW = {
  night: { value: 0 },
  dusk: { value: 0 },
  time: { value: 0 },
};

/** A color, brightened past 1 (for bloom): glowColor('#4dffc3', 2). */
export function glowColor(color, strength = 1) {
  return new THREE.Color(color).multiplyScalar(strength);
}

/** GLSL helpers shared by the glowing materials. */
export const GLOW_GLSL = /* glsl */ `
  float glowHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
`;

// Where lanterns and lamps are (VoxelBuilder adds every box of a material with
// `userData.lightSpot` set, see world/NightLights.js): at night a few real lights shine from the
// nearest ones, and every one throws a soft pool of light on the ground.
export const GLOW_SPOTS = [];
const spotCells = new Set();

/** Remembers a light at (x, y, z) (one per few blocks: a lantern's parts make one light). */
export function addGlowSpot(x, y, z, color) {
  const key = `${Math.round(x / 3)},${Math.round(z / 3)}`;
  if (spotCells.has(key)) return;
  spotCells.add(key);
  GLOW_SPOTS.push({ x, y, z, color: new THREE.Color(color) });
}

// Materials that glow brighter at night: { material, day, night } (emissiveIntensity). DayNight
// sets them.
export const GLOWING_MATERIALS = [];

/** Makes a material's emissiveIntensity go from `day` to `night` (bright enough to bloom). */
export function glowsAtNight(material, day, night) {
  GLOWING_MATERIALS.push({ material, day, night });
  return material;
}

/**
 * Gives every material in `object` (a monster) a soft glowing rim at night, so it's easy to see
 * in the dark (but friendly-looking: a pale moonlight edge, not a scary one). Materials that
 * already have their own shader tweaks keep them.
 */
export function addNightRim(object, color = '#bcd4ff', strength = 0.7) {
  const rim = new THREE.Color(color).multiplyScalar(strength);
  object.traverse((o) => {
    for (const m of [o.material].flat()) {
      if (!m || !m.isMeshLambertMaterial || m.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue;
      m.onBeforeCompile = (shader) => {
        shader.uniforms.glowNight = GLOW.night;
        shader.uniforms.rimColor = { value: rim };
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float glowNight;\nuniform vec3 rimColor;')
          .replace(
            '#include <emissivemap_fragment>',
            `#include <emissivemap_fragment>
            totalEmissiveRadiance += rimColor * pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 2.5) * glowNight;`,
          );
      };
      m.customProgramCacheKey = () => 'night-rim';
    }
  });
}
