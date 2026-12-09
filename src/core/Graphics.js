import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RELIEF, reliefUniforms } from './relief/ReliefMaterial.js';
import { SKY } from '../config.js';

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

export class Graphics {
  constructor(game) {
    this.game = game;
    const { renderer } = game;
    const params = new URLSearchParams(location.search);
    const gl = renderer.getContext();
    const info = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '';
    this.software = /swiftshader|llvmpipe|software/i.test(gpu);
    this.low = this.software || params.get('relief') === 'low';
    RELIEF.low = this.low;
    renderer.toneMapping = THREE.NeutralToneMapping; // (used when drawing straight to the screen)
    renderer.toneMappingExposure = 1.0;
    reliefUniforms.uSunDirW.value.copy(SKY.sunDirection);

    this.setUpEnvironment();
    if (!this.low) this.setUpPost();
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
    const { sky, scene, underwater } = this.game;
    this.envAge += dt;
    if (!sky || this.envAge < 1.5) return;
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
    reliefUniforms.uTime.value = game.elapsed;
    const water = game.water;
    if (water) reliefUniforms.uWaterY.value = water.mesh.position.y;
    reliefUniforms.uUnderwater.value = game.underwater?.under ? 1 : 0;
    this.updateEnvironment(dt);
    if (this.composer) this.composer.render(dt);
    else renderer.render(scene, camera);
  }
}
