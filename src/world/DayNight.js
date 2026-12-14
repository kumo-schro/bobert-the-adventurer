import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { cloudMaterial } from './Clouds.js';
import { SKY, DAY } from '../config.js';

// Colors at noon and at midnight; dusk and dawn get a warm glow on top.
const DAYTIME = {
  top: SKY.top,
  middle: SKY.middle,
  horizon: SKY.horizon,
  sun: SKY.sun,
  sunLight: '#fff3dc',
  hemiSky: '#d8eeff',
  hemiGround: '#5f7149', // shade under things: a little deeper, for depth
};
const NIGHTTIME = {
  top: '#060b2b',
  middle: '#253e81',
  horizon: '#66588f',
  sun: '#e8eeff', // the moon
  sunLight: '#9fb4ff',
  hemiSky: '#869bda',
  hemiGround: '#505b83',
};
const DUSK = '#ff9963';
const NIGHTFALL = 0.555; // a little more day than night

const _a = new THREE.Color();
const _b = new THREE.Color();
const mix = (from, to, t, target) => target.copy(_a.set(from)).lerp(_b.set(to), t);

/**
 * Day and night: one whole cycle every DAY.length seconds (five minutes). Sun, sky, stars, fog
 * and the weather forecast. Lives at game.dayNight.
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
    this.game = game;
  }

  /** Rest at a crystal or at the inn. A new morning advances the forecast
   * and renews the Lantern Charm just as a night outdoors does. */
  rest(morning) {
    const { game } = this;
    if (morning) game.weather.newDay();
    this.time = morning ? .028 : .59;
    if (game.graphics) game.graphics.envAge = Infinity;
    game.statusBar.fade();
    game.sound.play('magic', { pitch: morning ? 1.2 : .8 });
  }

  get nightness() {
    return 1 - this.daylight;
  }

  get isNight() {
    return this.time >= NIGHTFALL;
  }

  update(dt, game) {
    if (!game.isUiOpen()) this.time += dt / DAY.length;
    if (this.time >= 1) {
      this.time %= 1;
      game.weather?.newDay();
    }
    // Fade across the same boundaries as the clock. Sunrise, the new forecast
    // and the villagers waking up all happen when the clock wraps to zero.
    const light = this.isNight
      ? Math.max(NIGHTFALL - this.time, this.time - 1)
      : Math.min(this.time, NIGHTFALL - this.time);
    this.daylight = THREE.MathUtils.smoothstep(light, -0.05, 0.05);
    const n = this.nightness;
    const dusk = 1 - THREE.MathUtils.smoothstep(Math.abs(light - .012), .012, .092);

    const { sky, lighting } = game;
    if (sky) {
      const u = sky.uniforms;
      // The eastern tower on Finn's route really does point toward sunrise.
      // Keep the two arcs continuous where day and night meet, even on rest.
      const phase = this.isNight ? 1 + (this.time - NIGHTFALL) / (1 - NIGHTFALL) : this.time / NIGHTFALL;
      const east = Math.cos(phase * Math.PI), height = Math.sin(phase * Math.PI);
      u.sunDirection.value.set(east, .86 * height, .29 + .23 * height).normalize();
      u.moonDirection.value.set(-east, -.86 * height, .29 - .23 * height).normalize();
      u.daylight.value = this.daylight;
      u.gold.value = dusk;
      const evening = this.time > .28 && this.time < .78;
      mix(DAYTIME.top, NIGHTTIME.top, n, u.topColor.value).lerp(_a.set('#332774'), dusk * .86);
      mix(DAYTIME.middle, NIGHTTIME.middle, n, u.middleColor.value).lerp(_a.set(evening ? '#965db2' : '#726eb7'), dusk * .86);
      mix(DAYTIME.horizon, NIGHTTIME.horizon, n, u.horizonColor.value).lerp(_a.set(evening ? '#ff8252' : '#ffaf79'), dusk);
      mix(DAYTIME.sun, NIGHTTIME.sun, n, u.sunColor.value);
      sky.stars.material.opacity = THREE.MathUtils.smoothstep(n, 0.5, 0.9);
      game.scene.fog?.color.copy(u.horizonColor.value);
    }
    if (lighting) {
      lighting.sun.intensity = 2.65 * this.daylight + 0.68 * n; // a strong sun and softer sky light: clearer light and shade
      mix(DAYTIME.sunLight, NIGHTTIME.sunLight, n, lighting.sun.color).lerp(_a.set(DUSK), dusk * 0.4);
      lighting.hemi.intensity = 1.35 * this.daylight + 1.02 * n;
      mix(DAYTIME.hemiSky, NIGHTTIME.hemiSky, n, lighting.hemi.color);
      mix(DAYTIME.hemiGround, NIGHTTIME.hemiGround, n, lighting.hemi.groundColor);
    }
    cloudMaterial.emissive.copy(sky.uniforms.horizonColor.value);
    cloudMaterial.emissiveIntensity = 0.08 + 0.28 * this.daylight;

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
