import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { cloudMaterial } from './Clouds.js';
import { SKY, DAY } from '../config.js';
import { GLOW, GLOWING_MATERIALS } from '../core/glow.js';

// Colors at noon and at midnight; dusk and dawn get a warm glow on top.
const DAYTIME = {
  top: SKY.top,
  middle: SKY.middle,
  horizon: SKY.horizon,
  sun: SKY.sun,
  sunLight: '#ffeccb', // warm sun...
  hemiSky: '#c6dcff', // ...and cool sky light in the shade
  hemiGround: '#5f7149', // shade under things: a little deeper, for depth
};
const NIGHTTIME = {
  top: '#04081f',
  middle: '#121a52',
  horizon: '#3a2f78', // a violet glow low in the sky
  sun: '#e8eeff', // the moon
  sunLight: '#9fb4ff',
  hemiSky: '#5a6fb0',
  hemiGround: '#2b3550',
};
const DUSK = '#ff9a6b';
const SUN_GLOW = { day: '#fff2c4', dusk: '#ff6a3d', night: '#2a3a8a' };

const _a = new THREE.Color();
const _b = new THREE.Color();
const mix = (from, to, t, target) => target.copy(_a.set(from)).lerp(_b.set(to), t);

/**
 * Day and night: one whole cycle every DAY.length seconds (five minutes). Only the lighting
 * changes: sun and sky colors, stars, fog. Lives at game.dayNight.
 *   daylight  1 at noon, 0 at night
 *   nightness 1 - daylight
 *   isNight   true when it's dark enough for villagers to go to bed
 */
export class DayNight extends Entity {
  constructor() {
    super();
    this.time = DAY.startAt; // 0..1 through the day (0 = sunrise)
    this.daylight = 1;
  }

  onAdd(game) {
    game.dayNight = this;
  }

  get nightness() {
    return 1 - this.daylight;
  }

  get isNight() {
    return this.daylight < 0.4;
  }

  update(dt, game) {
    this.time = (this.time + dt / DAY.length) % 1;
    const f = Math.sin(this.time * Math.PI * 2) + 0.35; // a bit more day than night
    this.daylight = THREE.MathUtils.smoothstep(f, -0.25, 0.35);
    const n = this.nightness;
    const dusk = Math.max(0, 1 - Math.abs(this.daylight - 0.5) * 2.5); // peaks halfway between day and night

    const { sky, lighting } = game;
    if (sky) {
      const u = sky.uniforms;
      mix(DAYTIME.top, NIGHTTIME.top, n, u.topColor.value);
      mix(DAYTIME.middle, NIGHTTIME.middle, n, u.middleColor.value).lerp(_a.set(DUSK), dusk * 0.25);
      mix(DAYTIME.horizon, NIGHTTIME.horizon, n, u.horizonColor.value).lerp(_a.set(DUSK), dusk * 0.6);
      mix(DAYTIME.sun, NIGHTTIME.sun, n, u.sunColor.value);
      mix(SUN_GLOW.day, SUN_GLOW.night, n, u.sunGlow.value).lerp(_a.set(SUN_GLOW.dusk), Math.min(1, dusk * 1.6));
      u.sunGlow.value.multiplyScalar(0.35 + dusk * 1.2);
      sky.stars.material.opacity = THREE.MathUtils.smoothstep(n, 0.5, 0.9);
      game.scene.fog?.color.copy(u.horizonColor.value);
    }
    if (lighting) {
      lighting.sun.intensity = 2.65 * this.daylight + 0.45 * n; // a strong sun and softer sky light: clearer light and shade
      mix(DAYTIME.sunLight, NIGHTTIME.sunLight, n, lighting.sun.color).lerp(_a.set('#ff8a4a'), dusk * 0.8); // golden hour
      lighting.hemi.intensity = 1.35 * this.daylight + 0.75 * n;
      mix(DAYTIME.hemiSky, NIGHTTIME.hemiSky, n, lighting.hemi.color).lerp(_a.set('#b49cff'), dusk * 0.45); // violet shade at dusk
      mix(DAYTIME.hemiGround, NIGHTTIME.hemiGround, n, lighting.hemi.groundColor);
    }
    cloudMaterial.emissiveIntensity = 0.05 + 0.3 * this.daylight;

    // The island's own glow comes on as the light goes (see core/glow.js), and the picture's
    // exposure and grade follow the time of day (see core/PostFX.js).
    GLOW.night.value = THREE.MathUtils.smoothstep(n, 0.2, 0.85);
    GLOW.dusk.value = dusk;
    GLOW.time.value = game.elapsed;
    for (const g of GLOWING_MATERIALS) g.material.emissiveIntensity = THREE.MathUtils.lerp(g.day, g.night, GLOW.night.value);
    const fx = game.postfx?.settings;
    if (fx) {
      const g = GLOW.night.value;
      fx.exposure = THREE.MathUtils.lerp(0.93, 1.25, g);
      fx.bloom = THREE.MathUtils.lerp(0.28, 0.75, g) + dusk * 0.15;
      fx.threshold = THREE.MathUtils.lerp(1.0, 0.75, g);
      fx.saturation = THREE.MathUtils.lerp(1.05, 1.15, g) + dusk * 0.12;
      fx.vignette = THREE.MathUtils.lerp(0.2, 0.35, g);
      mix('#ffffff', '#e8ecff', g, fx.tint).lerp(_a.set('#ffe2cc'), dusk * 0.7);
    }

    if (this.isNight !== this.wasNight) {
      if (this.wasNight !== undefined) {
        game.questLog?.toast(
          this.isNight
            ? 'Night falls... the townsfolk go home, and monsters get stronger!'
            : 'Good morning! The sun is up and the village wakes up.',
        );
      }
      this.wasNight = this.isNight;
    }
  }
}
