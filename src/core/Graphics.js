import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RELIEF, reliefUniforms } from './relief/ReliefMaterial.js';
import { SKY } from '../config.js';
import { DreamInk } from './DreamInk.js';

// How the world is drawn: the relief blocks' shared uniforms, the sky's light (an environment map
// made from the sky, for reflections and soft light on the PBR materials), and the post effects:
// the scene is drawn into a floating-point, multisampled picture, then a soft bloom (glowing
// windows, lava, the sun), then tone mapping and a gentle grade (a touch warmer in the light,
// cooler in the shade) with a vignette.
//
// On a software renderer (the tests) or with ?relief=low it draws straight to the screen, with
// flat normal-mapped faces instead of parallax.

const FINAL = {
  uniforms: {
    tDiffuse: { value: null },
    uExposure: { value: 1.0 },
    uVignette: { value: 0.32 },
    uSaturation: { value: 1.08 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uExposure;
    uniform float uVignette;
    uniform float uSaturation;
    varying vec2 vUv;
    // Khronos PBR Neutral: keeps the game's bright colors (hue and saturation) as they are, and
    // only rolls off the highlights.
    vec3 neutral(vec3 color) {
      const float start = 0.8 - 0.04;
      const float desat = 0.15;
      float x = min(color.r, min(color.g, color.b));
      float offset = x < 0.08 ? x - 6.25 * x * x : 0.04;
      color -= offset;
      float peak = max(color.r, max(color.g, color.b));
      if (peak < start) return color;
      float d = 1.0 - start;
      float newPeak = 1.0 - d * d / (peak + d - start);
      color *= newPeak / peak;
      float g = 1.0 - 1.0 / (desat * (peak - newPeak) + 1.0);
      return mix(color, vec3(newPeak), g);
    }
    vec3 toSRGB(vec3 c) {
      return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
    }
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb * uExposure;
      c = neutral(max(c, 0.0));
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, uSaturation);
      c *= mix(vec3(0.95, 0.98, 1.05), vec3(1.03, 1.0, 0.96), smoothstep(0.02, 0.6, l)); // cool shade, warm light
      vec2 q = vUv - 0.5;
      c *= 1.0 - dot(q, q) * uVignette;
      c = toSRGB(clamp(c, 0.0, 1.0));
      // a whisper of noise against banding in the sky
      float n = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
      gl_FragColor = vec4(c + (n - 0.5) / 255.0, 1.0);
    }`,
};

// How much the sky's light (its reflections and soft light from every side) shows, by place.
const ENV_INTENSITY = { normal: 0.5, dream: 0.5, under: 0.25, deep: 0.2, dungeon: 0.06 };
const LIGHT_POOL = 3; // how many of the world's little lights are on at once (the nearest)
const HIDDEN_LAYER = 7; // where the world's own lights go (the camera only sees layer 0)
const _p = new THREE.Vector3();

/** True when `object` and everything it's in are visible, all the way up to the scene. */
function shown(object, scene) {
  for (let o = object; o; o = o.parent) {
    if (!o.visible) return false;
    if (o === scene) return true;
  }
  return false;
}

export class Graphics {
  constructor(game) {
    this.game = game;
    const { renderer } = game;
    const params = new URLSearchParams(location.search);
    this.low = game.lowPower || params.get('relief') === 'low';
    RELIEF.low = this.low;
    renderer.toneMapping = THREE.NeutralToneMapping; // (used when drawing straight to the screen)
    renderer.toneMappingExposure = 1.0;
    reliefUniforms.uSunDirW.value.copy(SKY.sunDirection);

    this.noEnv = params.get('env') === '0';
    this.setUpEnvironment();
    // Bloom and the color grade: only with ?post=1 (they cost more than they add, on a laptop).
    if (!this.low && params.get('post') === '1') this.setUpPost();
    this.setUpLights();
    // Watch how fast the game runs, and draw less if it's struggling (not in the tests, where time stands still).
    this.level = this.low ? 2 : 0;
    this.watch = { time: 0, frames: 0, total: 0 };
    this.adapt = !params.has('test') && params.get('relief') !== 'high';
  }

  /**
   * A slow computer or tablet (under about 30 frames a second, for a few seconds) gets less to
   * draw: first fewer pixels, then the plain version of the blocks (their bumps without the depth).
   */
  watchSpeed(dt) {
    if (!this.adapt || this.level >= 2 || dt <= 0 || dt > 0.25) return; // (a hiccup: loading, a hidden tab)
    const w = this.watch;
    w.time += dt;
    if (w.time < 5) return; // (the world is still settling in)
    w.frames++;
    w.total += dt;
    if (w.total < 4) return;
    const slow = w.total / w.frames > 1 / 30;
    w.frames = w.total = 0;
    if (!slow) return;
    w.time = 2; // give the new level a moment before judging it
    const { renderer } = this.game;
    if (this.level === 0 && renderer.getPixelRatio() > 1) {
      this.level = 1;
      renderer.setPixelRatio(1);
      this.game.resize();
      this.composer?.setPixelRatio(1);
      return;
    }
    this.level = 2;
    RELIEF.low = true;
    this.game.scene.traverse((o) => {
      for (const m of [o.material].flat()) if (m?.isReliefMaterial) m.needsUpdate = true;
    });
  }

  /**
   * Torches, crystals and campfires: the world has lots of little lights, and every surface on
   * screen adds up every light in the scene, however far away it is. So the lights the world
   * made are hidden from the camera (a layer it doesn't see), and the few nearest the player are
   * copied into a small, fixed set of lights each frame (always the same number of lights, so
   * the shaders never have to be rebuilt).
   */
  setUpLights() {
    this.pool = [];
    for (let i = 0; i < LIGHT_POOL; i++) {
      const light = new THREE.PointLight('#ffffff', 0, 1, 2);
      light.userData.pooled = true;
      this.game.scene.add(light);
      this.pool.push(light);
    }
    this.sources = [];
    this.scanAge = Infinity;
  }

  updateLights(dt) {
    const { scene } = this.game;
    this.scanAge += dt;
    if (this.scanAge > 1) {
      // (new lights turn up now and then: a cave, the cellar, the fire island's glow)
      this.scanAge = 0;
      this.sources.length = 0;
      scene.traverse((o) => {
        if (!o.isPointLight || o.userData.pooled) return;
        o.layers.set(HIDDEN_LAYER);
        this.sources.push(o);
      });
    }
    const focus = reliefUniforms.cameraFocus.value;
    const near = [];
    for (const light of this.sources) {
      if (light.intensity <= 0 || !shown(light, scene)) continue;
      light.getWorldPosition(_p);
      const reach = light.distance > 0 ? light.distance : 30;
      const gap = _p.distanceTo(focus) - reach; // how far from the player its light stops
      if (gap < 12) near.push({ light, gap, x: _p.x, y: _p.y, z: _p.z });
    }
    near.sort((a, b) => a.gap - b.gap);
    this.pool.forEach((p, i) => {
      const n = near[i];
      if (!n) {
        p.intensity = 0;
        return;
      }
      p.position.set(n.x, n.y, n.z);
      p.color.copy(n.light.color);
      p.intensity = n.light.intensity;
      p.distance = n.light.distance;
      p.decay = n.light.decay;
    });
  }

  setUpPost() {
    const { renderer, scene, camera } = this.game;
    const size = renderer.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, target);
    this.composer.setPixelRatio(renderer.getPixelRatio());
    this.composer.setSize(window.innerWidth, window.innerHeight);
    this.composer.addPass(new RenderPass(scene, camera));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.2, 0.45, 1.25);
    this.composer.addPass(this.bloom);
    this.final = new ShaderPass(FINAL);
    this.composer.addPass(this.final);
    window.addEventListener('resize', () => this.composer.setSize(window.innerWidth, window.innerHeight));
  }

  /**
   * The sky as an environment map, for reflections (water, metal, glossy things) and a little soft
   * light from every side. Remade now and then as the sky changes color through the day.
   */
  setUpEnvironment() {
    const { renderer, scene } = this.game;
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.envScene = new THREE.Scene();
    this.envUniforms = {
      topColor: { value: new THREE.Color(SKY.top) },
      middleColor: { value: new THREE.Color(SKY.middle) },
      horizonColor: { value: new THREE.Color(SKY.horizon) },
      sunColor: { value: new THREE.Color(SKY.sun) },
      groundColor: { value: new THREE.Color('#4f6a45') },
      sunDirection: { value: SKY.sunDirection.clone() },
    };
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.envUniforms,
      vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: /* glsl */ `
        uniform vec3 topColor; uniform vec3 middleColor; uniform vec3 horizonColor; uniform vec3 sunColor; uniform vec3 groundColor; uniform vec3 sunDirection;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          vec3 col = mix(horizonColor, middleColor, smoothstep(0.0, 0.18, d.y));
          col = mix(col, topColor, smoothstep(0.15, 0.8, d.y));
          col = mix(col, groundColor, smoothstep(0.0, -0.25, d.y));
          float s = max(dot(d, normalize(sunDirection)), 0.0);
          col += sunColor * (pow(s, 12.0) * 0.4 + pow(s, 200.0) * 1.2); // (the sun itself shines from the light: here just a glow, or ripples sparkle too much)
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), material));
    scene.environmentIntensity = 0.5;
    this.envKey = '';
    this.envAge = Infinity;
  }

  updateEnvironment(dt) {
    const { sky, scene, underwater, cellar } = this.game;
    // Less of the sky's light down below (under the sea, in the cellar, down a dungeon).
    const cam = this.game.camera.position;
    const mode = cellar?.isInside(cam.x, cam.z, 4) ? 'dungeon' : underwater?.mode;
    scene.environmentIntensity = ENV_INTENSITY[mode] ?? ENV_INTENSITY.normal;
    this.envAge += dt;
    if (!sky || this.envAge < 1.5 || this.noEnv) return;
    const u = this.envUniforms;
    u.topColor.value.copy(sky.uniforms.topColor.value);
    u.middleColor.value.copy(sky.uniforms.middleColor.value);
    u.horizonColor.value.copy(sky.uniforms.horizonColor.value);
    u.sunColor.value.copy(sky.uniforms.sunColor.value);
    u.groundColor.value.set('#4f6a45').multiplyScalar(0.25 + 0.75 * (this.game.dayNight?.daylight ?? 1));
    const key = [u.topColor.value, u.horizonColor.value].map((c) => c.getHexString()).join() + (underwater?.mode ?? '');
    if (key === this.envKey) return;
    this.envKey = key;
    this.envAge = 0;
    const old = this.envTarget;
    this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 100, { size: 128 });
    scene.environment = this.envTarget.texture;
    old?.dispose();
  }

  render() {
    const game = this.game;
    const { renderer, scene, camera } = game;
    const now = performance.now();
    const dt = this.last ? Math.min((now - this.last) / 1000, 0.1) : 0;
    this.last = now;
    this.watchSpeed(dt);
    reliefUniforms.uTime.value = game.elapsed;
    const water = game.water;
    if (water) reliefUniforms.uWaterY.value = water.mesh.position.y;
    reliefUniforms.uUnderwater.value = game.underwater?.under ? 1 : 0;
    this.updateEnvironment(dt);
    this.updateLights(dt);
    if (game.underwater?.mode === 'dream') {
      // Up in the dream, the world is drawn a little like a comic book (core/DreamInk.js).
      this.dreamInk ??= new DreamInk(renderer);
      this.dreamInk.render(scene, camera);
    } else if (this.composer && !this.skipPost) this.composer.render(dt);
    else renderer.render(scene, camera);
  }
}
