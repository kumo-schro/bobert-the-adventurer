import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RELIEF, reliefUniforms, ensureFullRelief } from './relief/ReliefMaterial.js';
import { SKY } from '../config.js';
import { QUALITY, displayQuality, initialLevel, pixelRatio, saveDisplay } from './displaySettings.js';
import { warningFill } from '../entities/attackSurface.js';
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
const ENV_INTENSITY = { normal: 0.5, dream: 0.5, under: 0.25, deep: 0.2, dungeon: 0.06, cave: 0.12, grotto: 0.18 };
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

    this.halfFloat = !!renderer.extensions.has('EXT_color_buffer_float');
    this.noEnv = !this.halfFloat || params.get('env') === '0' || (game.lowPower && params.get('env') !== '1');
    if (!this.noEnv) this.setUpEnvironment();
    // Bloom and the color grade: only with ?post=1 (they cost more than they add, on a laptop).
    if (this.halfFloat && !this.low && params.get('post') === '1') this.setUpPost();
    this.setUpLights();
    this.allowAdapt = !params.has('test') && params.get('relief') !== 'high';
    this.qualityLabel = displayQuality();
    this.setLevel(initialLevel(this.qualityLabel, this.low));
  }

  cycleQuality() {
    this.qualityLabel = QUALITY[(QUALITY.indexOf(this.qualityLabel) + 1) % QUALITY.length];
    if (this.qualityLabel === 'Full') ensureFullRelief();
    this.setLevel(initialLevel(this.qualityLabel, this.low));
    saveDisplay('graphics', this.qualityLabel);
  }

  updateResolution() {
    const renderer = this.game.renderer;
    // Budget actual pixels. A tablet with a huge pixel ratio can be slower than a desktop.
    const ratio = pixelRatio(this.qualityLabel, this.level);
    if (Math.abs(renderer.getPixelRatio() - ratio) > 0.01) {
      renderer.setPixelRatio(ratio);
      this.composer?.setPixelRatio(ratio);
      this.game.redraw = true;
    }
    this.composer?.setSize(innerWidth, innerHeight);
  }

  setLevel(level) {
    this.level = level;
    this.watch = { wait: 0.75, elapsed: 0, frames: 0, fast: 0 };
    this.updateResolution();
    this.game.lighting?.setShadowDetail(level);
    // These are uniforms. A change mid-fight doesn't compile a fresh set of shaders.
    reliefUniforms.uPomFar.value = [RELIEF.pomFar, 15, 9, 0.1, 0.1][level];
    if (this.game.foliage) this.game.foliage.detail = [1, 0.88, 0.68, 0.5, 0.4][level];
    this.skipPost = level >= 2;
  }

  /** Respond to sustained load, never to an isolated travel hitch or a background tab. */
  watchSpeed(dt) {
    if (!this.allowAdapt || this.qualityLabel !== 'Auto' || dt <= 0 ||
        document.hidden || this.game.pauseMenu?.isOpen) return;
    const w = this.watch;
    if ((w.wait -= dt) > 0) return;
    w.frames++;
    // A single long hitch barely changes the average. Repeated very slow frames
    // still count, even when the machine can't manage four frames a second.
    w.elapsed += Math.min(dt, 0.1);
    if (w.elapsed < 1.25) return;
    const fps = w.frames / w.elapsed;
    w.frames = w.elapsed = 0;
    if ((fps < 48 && this.level < 3) || (fps < 30 && this.level === 3)) {
      this.setLevel(this.level + (fps < 24 && this.level < 2 ? 2 : 1));
      return;
    }
    w.fast = fps > 57 ? w.fast + 1 : 0;
    if (w.fast >= 11 && this.level > (this.low ? 2 : 0)) this.setLevel(this.level - 1);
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
    this.sources = new Map();
    for (const root of this.game.scene.children) this.addLights(root);
  }

  addLights(root) {
    root.traverse(o => {
      if (!o.isPointLight || o.userData.pooled) return;
      o.layers.set(HIDDEN_LAYER);
      this.sources.set(o, root);
    });
  }

  removeLights(root) {
    for (const [light, owner] of this.sources) if (root === owner) this.sources.delete(light);
  }

  updateLights() {
    const { scene } = this.game;
    const focus = reliefUniforms.cameraFocus.value;
    const near = [];
    for (const light of this.sources.keys()) {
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
    if (this.noEnv) return;
    const { sky, scene, underwater, cellar } = this.game;
    // Less of the sky's light down below (under the sea, in the cellar, down a dungeon).
    const cam = this.game.camera.position;
    const mode = cellar?.isInside(cam.x, cam.z, 4) ? 'dungeon' : underwater?.mode;
    scene.environmentIntensity = ENV_INTENSITY[mode] ?? ENV_INTENSITY.normal;
    this.envAge += dt;
    if (!sky || this.envAge < 1.5) return;
    this.envAge = 0;
    const u = this.envUniforms;
    u.topColor.value.copy(sky.uniforms.topColor.value);
    u.middleColor.value.copy(sky.uniforms.middleColor.value);
    u.horizonColor.value.copy(sky.uniforms.horizonColor.value);
    u.sunColor.value.copy(sky.uniforms.sunColor.value);
    u.sunDirection.value.copy(this.game.lighting.direction);
    u.groundColor.value.set('#4f6a45').multiplyScalar(0.25 + 0.75 * (this.game.dayNight?.daylight ?? 1));
    const key = [u.topColor.value, u.horizonColor.value].map((c) => c.getHexString()).join() +
      Math.round(u.sunDirection.value.x * 8);
    if (key === this.envKey) return;
    this.envKey = key;
    const old = this.envTarget;
    this.envTarget = this.pmrem.fromScene(this.envScene, 0, 0.1, 100, { size: 64 });
    scene.environment = this.envTarget.texture;
    old?.dispose();
  }

  /** Warm the common material variants under the loading screen. A whole island can
   * contain thousands of different colours, but they share just a handful of programs. */
  async prepare() {
    const { renderer, scene, camera, foliage } = this.game;
    if (!renderer.extensions.has('KHR_parallel_shader_compile')) return;
    // Request the attack shader before the first wind-up. Retaining a single
    // material keeps the GPU program cached between fights. The loading
    // screen never waits for it, even on the low-power path.
    this.warningSample = new THREE.Mesh(new THREE.BufferGeometry(), warningFill());
    renderer.compileAsync(this.warningSample, camera, scene);
    if (this.game.lowPower) return;
    this.updateEnvironment(0);
    this.updateLights();
    const samples = new THREE.Group();
    const seen = new Set();
    scene.traverse(o => {
      const m = o.material;
      if (!o.isMesh || !m || m.isShaderMaterial || Array.isArray(m)) return;
      const key = [m.type, m.customProgramCacheKey(), m.vertexColors, m.side, m.transparent,
        !!m.map, !!o.isInstancedMesh, !!o.instanceColor].join('|');
      if (seen.has(key)) return;
      seen.add(key);
      if (o.isInstancedMesh) {
        const mesh = new THREE.InstancedMesh(o.geometry, m, 1);
        if (o.instanceColor) mesh.setColorAt(0, m.color);
        samples.add(mesh);
      } else {
        samples.add(new THREE.Mesh(o.geometry, m));
        if (m.isReliefMaterial && m.merged && !m.fadeNearCamera && !m.transparent) {
          // The camera can see through the village buildings on the very first turn.
          const faded = m.clone();
          faded.transparent = true;
          samples.add(new THREE.Mesh(o.geometry, faded));
        }
      }
    });
    foliage?.addSamples(samples);
    await renderer.compileAsync(samples, camera, scene);
    // The dream renders in linear colour to an offscreen target, with its own programs.
    // Queue those separately during the journey, once the jungle is reachable.
    this.canWarmDream = true;
  }

  warmDream() {
    const { renderer, scene, camera, dream, player } = this.game;
    this.canWarmDream = false;
    const compile = () => {
      if (this.dreamInk || renderer.getContext().isContextLost()) return;
      this.dreamInk = new DreamInk(renderer);
      const ink = this.dreamInk;
      renderer.compileAsync(ink.quadScene, ink.quadCamera);
      // Compile for the right pixel format without allocating a full second screen.
      const target = new THREE.WebGLRenderTarget(1, 1, { type: this.halfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType });
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(target);
        renderer.compileAsync(dream.object3d, camera, scene);
        renderer.compileAsync(player.object3d, camera, scene);
        // The songbird and wisps at the portal use two more material variants.
        const wisp = this.game.monsters.find(m => dream.contains(m.home.x, m.home.y, m.home.z));
        if (wisp) renderer.compileAsync(wisp.object3d, camera, scene);
        if (this.game.trail) renderer.compileAsync(this.game.trail.object3d, camera, scene);
      } finally {
        renderer.setRenderTarget(previous);
        target.dispose();
      }
    };
    if (window.requestIdleCallback) window.requestIdleCallback(compile, { timeout: 1200 });
    else setTimeout(compile, 50);
  }

  render() {
    const game = this.game;
    const { renderer, scene, camera } = game;
    const now = performance.now();
    const dt = this.last ? (now - this.last) / 1000 : 0;
    this.last = now;
    this.watchSpeed(dt);
    reliefUniforms.uTime.value = game.elapsed;
    reliefUniforms.uSunDirW.value.copy(game.lighting.direction);
    const water = game.water;
    if (water) reliefUniforms.uWaterY.value = water.mesh.position.y;
    reliefUniforms.uUnderwater.value = game.underwater?.under ? 1 : 0;
    this.updateEnvironment(dt);
    this.updateLights();
    if (this.canWarmDream && (game.dreamPortal?.opened || game.player.visitedJungle &&
        game.jungle.isInside(game.player.object3d.position.x, game.player.object3d.position.z, -3))) this.warmDream();
    if (game.underwater?.mode === 'dream') {
      // Up in the dream, the world is drawn a little like a comic book (core/DreamInk.js).
      this.dreamInk ??= new DreamInk(renderer);
      this.dreamInk.render(scene, camera);
      return;
    }
    this.dreamInk?.releaseTarget();
    if (this.composer && !this.skipPost) this.composer.render(dt);
    else renderer.render(scene, camera);
  }
}
