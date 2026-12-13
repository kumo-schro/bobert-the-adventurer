// The uniforms every foliage shader shares (lush/Foliage.js updates them before each frame).
import * as THREE from 'three';

export const PUSHERS = 8;

export const lush = {
  time: { value: 0 },
  windDir: { value: new THREE.Vector2(0.8, 0.6).normalize() },
  windStrength: { value: 1 },
  // xyz + radius of everyone standing in the grass (Bobert, monsters, people, chests, pickups)
  push: { value: Array.from({ length: PUSHERS }, () => new THREE.Vector4(0, -9999, 0, 0)) },
  grassFar: { value: 42 }, // grass fades out by this distance from the camera
  grassDensity: { value: 1 }, // fraction of the ranked blades to keep up close
  leafFar: { value: 70 }, // ...and leaves by this one
  daylight: { value: 1 },
  waterLevel: { value: -0.4 },
  moss: { value: 1 }, // (none on the fire island)
};
