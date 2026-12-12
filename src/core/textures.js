import { ReliefMaterial, reliefUniforms, blockLayer } from './relief/ReliefMaterial.js';
import { KIND } from '../world/lush/surfaces.js';

// The surfaces of the world. Each "texture" names the relief layers its blocks use (see
// relief/layers.js: baked height maps, so cobbles, shingles and bark really stick out), and
// texturedVoxelMaterial() makes a material from it. The block's own color still sets its color.

/** Bark: rough vertical grooves. */
export const barkTexture = { layers: 'bark' };
/** Leaves: overlapping leaves with dark gaps. */
export const leafTexture = { layers: 'leaves' };
/** Stone: big round-shouldered stones with cracks and lichen. */
export const stoneTexture = { layers: 'boulder' };
/** Grass: tufts on top, and on the sides the turf curls over the earth. */
export const grassTexture = { layers: { top: 'grassTop', side: 'grassSide', bottom: 'dirt' } };
/** Sand: ripples, with the odd shell. */
export const sandTexture = { layers: 'sand' };
/** Dirt and roads: packed earth on top, clods and pebbles on the sides. */
export const dirtTexture = { layers: { top: 'path', side: 'dirt' } };
/** Wood planks, with nails. */
export const plankTexture = { layers: 'plank' };
/** Building blocks: what each one is made of comes from its color (stone, wood, glass...). */
export const blockTexture = { layers: 'fieldstone', pick: (color) => blockLayer(color) };
/** Cobblestones, for roads and plazas. */
export const cobbleTexture = { layers: { top: 'cobble', side: 'ashlar' } };
/** Dark volcanic rock, for the fire island. */
export const basaltTexture = { layers: 'basalt' };
/** Roof shingles. */
export const roofTexture = { layers: 'shingle' };
/** Stacked cliff stones (hillsides). */
export const cliffTexture = { layers: 'cliff' };
/** Cut stone blocks (castles, towers, cellars), cobbles on top. */
export const ashlarTexture = { layers: { top: 'cobble', side: 'ashlar' } };

/** A relief material for one of the textures above. `fadeNearCamera`: dissolve where it gets between the camera and the player (tree leaves). */
export function texturedVoxelMaterial(texture, { fadeNearCamera = false } = {}) {
  return new ReliefMaterial({ layers: texture.layers, pick: texture.pick, fadeNearCamera, foliage: FOLIAGE.get(texture) ?? KIND.NONE });
}

/** Where the camera is looking (the camera rig keeps it up to date), for leaves that fade out of its way. */
export const cameraFade = { focus: reliefUniforms.cameraFocus };

// What grows on each kind of surface (world/lush/Foliage.js): grass on grass, leaves on leaves...
const FOLIAGE = new Map([
  [grassTexture, KIND.GRASS],
  [sandTexture, KIND.SAND],
  [basaltTexture, KIND.ASH],
  [leafTexture, KIND.LEAVES],
  [stoneTexture, KIND.STONE],
  [cliffTexture, KIND.STONE],
  [blockTexture, KIND.WALL],
  [ashlarTexture, KIND.STONE],
  [dirtTexture, KIND.DIRT],
  [barkTexture, KIND.BARK],
  [cobbleTexture, KIND.COBBLE],
]);

// Shared materials for the world. Tree trunks and leaves use a per-pixel
// cutaway so branches never hide Bobert or fade an entire stand of trees.
export const barkMaterial = texturedVoxelMaterial(barkTexture, { fadeNearCamera: true });
export const leafMaterial = texturedVoxelMaterial(leafTexture, { fadeNearCamera: true });
export const grassMaterial = texturedVoxelMaterial(grassTexture);
export const sandMaterial = texturedVoxelMaterial(sandTexture);
export const dirtMaterial = texturedVoxelMaterial(dirtTexture);
export const plankMaterial = texturedVoxelMaterial(plankTexture);
export const blockMaterial = texturedVoxelMaterial(blockTexture);
export const cobbleMaterial = texturedVoxelMaterial(cobbleTexture);
export const basaltMaterial = texturedVoxelMaterial(basaltTexture);
export const roofMaterial = texturedVoxelMaterial(roofTexture);
