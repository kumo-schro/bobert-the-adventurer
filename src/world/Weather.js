import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { createRng } from '../utils/random.js';
import { FOG, SEED } from '../config.js';
import { lush } from './lush/uniforms.js';
import { cloudMaterial } from './Clouds.js';

const FORECAST = ['lightning', 'rain', 'rain', 'clear', 'clear', 'clear', 'clear', 'clear'];
const ICON = { lightning: '⚡', rain: '🌧', clear: '☀', snow: '❄' };
const WET = 0, LEAF = 1, SNOW = 2, EMBER = 3, FIREFLY = 4;
const shade = new THREE.Color();

// Billboards that wrap in world space. Walking through a shower, turning the camera
// or sailing won't drag it along. All the motion happens on the GPU in one draw.
function flurry(seed, count) {
  const rng = createRng(seed);
  const geo = new THREE.InstancedBufferGeometry();
  const plane = new THREE.PlaneGeometry(1, 1);
  geo.index = plane.index;
  geo.setAttribute('position', plane.attributes.position);
  const drops = new Float32Array(count * 4);
  for (let i = 0; i < drops.length; i++) drops[i] = rng.next();
  geo.setAttribute('offset', new THREE.InstancedBufferAttribute(drops, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { clock: { value: 0 }, style: { value: 0 }, light: { value: 1 }, gust: { value: 0 } },
    vertexShader: /* glsl */ `
      attribute vec4 offset;
      uniform float clock, light, gust;
      uniform int style;
      varying vec4 tint;
      varying vec2 local;
      void main() {
        bool rain = style == 0, leaf = style == 1, snow = style == 2, firefly = style == 4;
        float s = offset.w;
        float t = clock * (.8 + s * .35);
        float phase = s * 100. + t * 2.;
        float wind = rain ? 3.8 : snow ? 1.6 + gust * 5. : leaf ? 3.0 : .5;
        float fall = rain ? -19. : leaf ? -1.4 : snow ? -2.2 : firefly ? .08 : 1.2;
        vec3 span = vec3(36., 16., 36.);
        vec3 stepBy = vec3(t * wind, t * fall, t * wind * .44);
        if (!rain) stepBy += vec3(sin(phase), .3*cos(phase), cos(phase*.75));
        vec3 rel = mod(offset.xyz * span + stepBy - cameraPosition, span) - span * .5;
        vec4 view = viewMatrix * vec4(cameraPosition + rel, 1.);
        float dist = length(rel);
        float fade = smoothstep(1.2, 3.5, dist) * (1. - smoothstep(12., 18., dist));
        fade *= 1. - smoothstep(5.5, 8., abs(rel.y));
        vec2 p = position.xy;
        local = p;
        if (rain) {
          p *= vec2(.024, .49);
          p.x -= p.y * (viewMatrix[0].x * .2 + viewMatrix[2].x * .09);
          tint = vec4(.64, .84, 1., .38);
        } else {
          float a = leaf ? phase : s * 6.28;
          p = mat2(cos(a), sin(a), -sin(a), cos(a)) * p;
          if (leaf) {
            p *= vec2(.18, .09 + .1 * abs(sin(phase * .76)));
            tint = vec4(1., .09 + s * .52, .018, .92);
          } else if (snow) {
            p *= .036 + s * .062;
            tint = vec4(.89, .97, 1., .85);
          } else {
            p *= .045 + s * .08;
            tint = firefly ? vec4(.86, 1., .19, .52 + .48*sin(phase)) : vec4(1., .18 + s *.4, .03, .95);
          }
        }
        if (style < 3) tint.rgb *= light;
        tint.a *= fade;
        if (leaf) tint.a *= smoothstep(2.7, 5., dist);
        view.xy += p;
        gl_Position = projectionMatrix * view;
      }`,
    fragmentShader: /* glsl */ `
      uniform int style;
      varying vec4 tint;
      varying vec2 local;
      void main() {
        gl_FragColor = tint;
        if (style == 1) {
          // A tiny pixel maple leaf with three points and a folded centre.
          vec2 cell = floor(local * 9. + .5);
          float x = abs(cell.x);
          bool tip = cell.y >= 2. && x <= 4. - cell.y;
          bool blade = cell.y >= -2. && cell.y < 2. && x <= min(4., cell.y + 5.) && !(x == 3. && cell.y == 1.);
          if (!tip && !blade && x > 0.) discard;
          if (cell.x < 0. || cell.y <= -3.) gl_FragColor.rgb *= .54;
        }
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.visible = false;
  mesh.raycast = () => {}; // a raindrop can't be clicked in Suggestions
  return mesh;
}

/** Daily weather follows the save across the sea. Local climates can change how it
 * falls. The weapon bonus uses Bobert's location, never the camera's position. */
export class Weather extends Entity {
  constructor({ seed = Date.now(), today } = {}) {
    super();
    this.seed = seed >>> 0;
    this.day = 1;
    this.set(FORECAST.includes(today) ? today : this.forecast());
    this.clock = 0;
    this.precipitation = flurry(SEED + 260, 1400);
    this.motes = flurry(SEED + 261, 300);
    this.object3d.add(this.precipitation, this.motes);
  }

  onAdd(game) {
    this.game = game;
    game.weather = this;
    this.hud = document.createElement('span');
    this.hud.className = 'pill small weather';
    game.statusBar.el.querySelector('.hud-row').append(this.hud);
  }

  forecast(day = this.day) {
    return createRng(this.seed + day).pick(FORECAST);
  }

  set(kind) {
    this.today = kind;
    this.kind = kind;
    this.thunderIn = 6;
  }

  get bloodMoon() {
    return this.outside && this.game.dayNight.isNight && (this.day - 1) % 10 >= 7;
  }

  newDay() {
    if (this.game?.player) this.game.player.bookUse = {};
    // Real supplies are banked during an arena round, even for a mid-fight save.
    const round = this.game?.arena?.round;
    if (round) round.supplies.bookUse = {};
    this.day++;
    this.set(this.forecast());
  }

  save() {
    return { seed: this.seed, day: this.day, today: this.today };
  }

  load(saved) {
    if (!saved) return;
    this.seed = saved.seed;
    this.day = saved.day;
    this.set(saved.today);
  }

  field(mesh, style, count, light) {
    mesh.visible = count > 0;
    if (!count) return;
    mesh.geometry.instanceCount = Math.ceil(count * this.density);
    const u = mesh.material.uniforms;
    u.style.value = style;
    u.clock.value = this.clock;
    u.light.value = 0.35 + light * 0.65;
    u.gust.value = this.gust;
  }

  update(dt, game) {
    const { dayNight, scene, camera, lighting, sky, player } = game;
    const { x, z } = player.object3d.position;
    const region = game.areaOf(x, z);
    this.region = region;
    const outside = !game.cave.inside && !game.charibdisCave.inside && !game.cellar.inside &&
      region !== 'deep' && region !== 'dream' && !game.dungeons.some(d => d.id === region);
    const surface = game.underwater.mode === 'normal';
    const amber = region === 'isle', frost = region === 'frost', jungle = region === 'jungle', fire = region === 'fire';
    this.kind = !outside || player.swimming ? 'clear' : frost ? 'snow' : this.today;
    this.outside = outside && surface;
    const night = dayNight.isNight;
    const label = !outside || player.swimming ? '' : this.bloodMoon ? `🔴 Blood Moon ${this.day}` :
      `${this.kind === 'clear' && night ? '☾' : ICON[this.kind]} ${night ? 'Night' : 'Day'} ${this.day}`;
    if (label !== this.label) {
      this.hud.textContent = this.label = label;
      this.hud.classList.toggle('hidden', !label);
      this.hud.title = `${this.kind === 'lightning' ? 'Thunderstorm' : this.kind} · Tomorrow at sea — ${this.forecast(this.day + 1)}`;
    }
    this.object3d.visible = outside && surface;
    this.clock += dt;
    // Swimming puts Bobert underwater. A camera above the surface should
    // still see the storm driving the currents and revealing the ghost ship.
    const skyWeather = outside && surface && player.swimming ? this.today : this.kind;
    const storm = skyWeather === 'lightning';
    const rain = skyWeather === 'rain' || storm;
    const day = dayNight.daylight;
    // The snow comes in waves with time to explore between squalls.
    this.gust = frost ? THREE.MathUtils.smoothstep(Math.sin(dayNight.time * Math.PI * 12), .36, .95) : 0;
    const u = sky.uniforms;
    u.skyTime.value = game.effects.reduced ? 0 : this.clock;
    u.aurora.value = frost ? .32 + .68 * (1 - day) : 0;
    u.overcast.value = storm ? .88 : rain ? .68 : frost ? .34 + .48 * this.gust : 0;
    cloudMaterial.color.set(rain ? '#94a4c3' : '#ffffff');
    lush.windStrength.value = game.effects.reduced ? .5 : storm ? 1.8 : rain ? 1.35 : amber ? 1.25 + .4 * Math.sin(this.clock) : 1;
    if (!surface) return; // Underwater sets the fog and view distance in enclosed areas.
    const far = amber ? 270 : frost ? 160 : jungle || fire ? 220 : FOG.far;
    scene.fog.near = amber || jungle || frost ? 12 : FOG.near;
    scene.fog.far = Math.min(far, storm ? 160 : rain ? 230 : FOG.far);
    if (camera.far !== scene.fog.far + 20) {
      camera.far = scene.fog.far + 20;
      camera.updateProjectionMatrix();
    }
    if (!outside) return;
    this.density = (game.effects.reduced ? .33 : 1) * (game.graphics?.level >= 2 ? .55 : 1);
    this.field(this.precipitation, frost ? SNOW : WET, frost ? 720 + this.gust * 680 : storm ? 1400 : rain ? 1000 : 0, day);
    this.field(this.motes, amber ? LEAF : fire ? EMBER : FIREFLY, amber ? 186 : fire ? 170 : !rain && night ? (jungle ? 280 : 95) : 0, day);

    if (amber) {
      u.horizonColor.value.lerp(shade.set('#ffbf78'), .78 * day);
      u.middleColor.value.lerp(shade.set('#ffd089'), .35 * day);
      lighting.sun.color.lerp(shade.set('#ffce96'), .62 * day);
      lighting.hemi.groundColor.lerp(shade.set('#c06b3b'), .5 * day);
    } else if (frost) {
      u.topColor.value.lerp(shade.set('#184681'), .8 * day);
      u.middleColor.value.lerp(shade.set('#4a90ac'), .7 * day);
      u.horizonColor.value.lerp(shade.set('#91eae5'), .54 * day);
      lighting.sun.intensity *= .78;
      lighting.hemi.groundColor.lerp(shade.set('#7cb6ef'), .55);
    } else if (jungle || fire) {
      u.horizonColor.value.lerp(shade.set(fire ? '#f89d67' : '#a4edd6'), .58 * day);
    }
    if (u.overcast.value) {
      const grey = shade.set(frost ? '#c5e4f9' : '#8193ae').multiplyScalar(.18 + day * .82);
      const weight = u.overcast.value;
      u.topColor.value.lerp(grey, weight * .82);
      u.middleColor.value.lerp(grey, weight);
      u.horizonColor.value.lerp(grey, weight * .82);
      sky.stars.material.opacity *= 1 - weight;
      lighting.sun.intensity *= 1 - weight * .56;
    }
    if (storm) {
      this.thunderIn -= dt;
      if (this.thunderIn <= 0) {
        this.thunderIn = 11 + 5 * Math.sin(this.clock);
        game.sound.play('thunder');
      }
      // One slow swell, no strobe. Skip the effect for reduced motion.
      if (this.thunderIn < 1.3 && !game.effects.reduced) {
        const pulse = Math.sin(Math.PI * this.thunderIn / 1.3);
        lighting.hemi.intensity += .38 * pulse;
        u.horizonColor.value.lerp(shade.set('#c3dbff'), .21 * pulse);
      }
    }
    if (this.bloodMoon) {
      u.sunColor.value.set('#ff3825');
      u.horizonColor.value.lerp(shade.set('#902b49'), .55);
      u.middleColor.value.lerp(shade.set('#66164b'), .45);
      lighting.sun.color.lerp(shade.set('#ff4835'), .72);
      lighting.hemi.groundColor.lerp(shade.set('#ad3346'), .42);
    }
    scene.fog.color.copy(u.horizonColor.value);
  }
}
