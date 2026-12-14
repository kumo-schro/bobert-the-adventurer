import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { SKY } from '../config.js';

const SUN_DISTANCE = 150;

// The shadow camera's sideways and up directions (it looks along the sunlight). Moving the
// shadow square only in whole texels along these keeps shadow edges from shimmering.
const SUN_RIGHT = new THREE.Vector3();
const SUN_UP = new THREE.Vector3();
const _center = new THREE.Vector3();
const _forward = new THREE.Vector3();
const _tint = new THREE.Color();
// Light bouncing off the orchard blossoms, ochre trails, obsidian, ice…
const BOUNCE = {
  home: '#abb56b', jungle: '#41bc87', fire: '#ff6e43', tulane: '#d1ac89',
  spring: '#ff9cbd', summer: '#ffbc59', isle: '#ed8b50', frost: '#73ddff',
};

/**
 * Soft sky/ground ambient light plus a sun that casts shadows. The shadow area follows the
 * player, so things far out at sea (like the tower island) get shadows too.
 */
export class Lighting extends Entity {
  constructor() {
    super();

    const hemi = new THREE.HemisphereLight('#d8eeff', '#5f7149', 1.35);
    this.hemi = hemi;
    this.object3d.add(hemi);

    const sun = new THREE.DirectionalLight('#fff3dc', 2.65);
    sun.position.copy(SKY.sunDirection).multiplyScalar(SUN_DISTANCE);
    this.sun = sun;
    this.direction = SKY.sunDirection.clone();
    sun.castShadow = true;
    this.setShadowDetail(0);
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.03;
    this.object3d.add(sun, sun.target);
  }

  onAdd(game) {
    game.lighting = this;
  }

  // LivingLand calls this after DayNight sets the lights and Weather applies
  // the forecast. No new lamps, shadow passes or changes to the sun's bearing.
  lightLand({ dayNight, weather }, clock) {
    const { time, daylight } = dayNight;
    const { kind, region } = weather;
    const { sun, hemi } = this;
    const wet = kind === 'rain' || kind === 'lightning';
    const frost = kind === 'snow';
    const fire = region === 'fire';
    const clear = wet ? .22 : frost ? .36 : 1;
    const evening = time > .27 && time < .8;
    const low = Math.abs(evening ? time - .555 : Math.min(time, 1 - time));
    const gold = (1 - THREE.MathUtils.smoothstep(low, .018, .14)) * clear * daylight;
    // Peach at dawn, apricot at sunset. Keep a cooler fill in the shadows
    // so the shaded side of a face still reads against a warm hillside.
    sun.color.lerp(_tint.set(evening ? '#ff9a56' : '#ffb587'), .66 * gold);
    hemi.color.lerp(_tint.set('#9fbdff'), .46 * gold);
    if (wet) {
      sun.color.lerp(_tint.set('#bad6ff'), .46 * daylight);
      hemi.color.lerp(_tint.set('#acd3f2'), .38 * daylight);
      hemi.intensity += .15 * daylight;
    }
    if (weather.bloodMoon) return;
    const bounce = BOUNCE[region];
    if (bounce) hemi.groundColor.lerp(_tint.set(bounce), fire ? .3 : .19 * daylight);
    // Blue-green light under the aurora, and a slow coal glow in the lava fields.
    if (frost || fire) {
      const glow = .5 + .5 * Math.sin(clock * (fire ? .87 : .31));
      hemi.groundColor.lerp(_tint.set(fire ? '#ff672f' : '#53fbc1'), (.15 + .13 * glow) * (1 - daylight));
    }
  }

  // Shrink the casting area too, so nearby edges stay sharp and faraway trees
  // don't need a second draw. Three allocates a new target only when map is null.
  setShadowDetail(level) {
    const size = level < 2 ? 2048 : level < 4 ? 1024 : 512;
    const reach = level < 2 ? 72 : level < 4 ? 48 : 32;
    if (this.reach === reach) return;
    this.reach = reach;
    this.texel = 2 * reach / size;
    const shadow = this.sun.shadow;
    shadow.map?.dispose();
    shadow.map = null;
    shadow.mapSize.set(size, size);
    Object.assign(shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 400 });
    shadow.camera.updateProjectionMatrix();
    shadow.needsUpdate = true;
  }

  update(_dt, game) {
    const p = game.player?.object3d.position;
    if (!p) return;
    // Blend the shadow caster through twilight instead of flipping a shadow
    // across Bobert when the moon takes over. Low light still clears the hills.
    const { sunDirection, moonDirection, daylight } = game.sky.uniforms;
    const dir = this.direction.lerpVectors(moonDirection.value, sunDirection.value, daylight.value);
    dir.y = .42 + .62 * dir.y;
    dir.normalize();
    SUN_RIGHT.set(dir.z, 0, -dir.x).normalize();
    SUN_UP.crossVectors(dir, SUN_RIGHT);
    // Centered a little ahead of the player, in the direction the camera faces.
    game.camera.getWorldDirection(_forward).setY(0);
    if (_forward.lengthSq() > 1e-6) _forward.normalize().multiplyScalar(this.reach * 0.45);
    _center.set(p.x + _forward.x, p.y > 50 ? p.y : 0, p.z + _forward.z); // up in the dream dimension, the shadows come with you
    // Snap to whole shadow-map texels (seen from the sun), so the shadows don't shimmer as it moves.
    const r = Math.round(_center.dot(SUN_RIGHT) / this.texel) * this.texel;
    const u = Math.round(_center.dot(SUN_UP) / this.texel) * this.texel;
    const f = _center.dot(dir);
    _center.copy(SUN_RIGHT).multiplyScalar(r).addScaledVector(SUN_UP, u).addScaledVector(dir, f);
    this.sun.target.position.copy(_center);
    this.sun.position.copy(dir).multiplyScalar(SUN_DISTANCE).add(_center);
  }
}
