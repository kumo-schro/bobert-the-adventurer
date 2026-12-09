import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

// How the world is drawn: into a high-dynamic-range picture first (so glowing things can be
// brighter than white), then a soft bloom spreads light around the brightest parts, and a filmic
// tone map, a gentle color grade and a vignette turn it into the final picture. Game.render() uses
// it. Costs about a millisecond and a half at 1080p on an M1 (on top of drawing the scene).
//
// It also keeps a small copy of the last frame (its colors, and how far away each pixel was) for
// the sea, which uses it for reflections (see world/Water.js).

const BLOOM_LEVELS = 6;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }
`;

// The first bloom step: half size, only what's brighter than the threshold (with a soft knee),
// and each 2x2 block weighted by how bright it is, so single bright pixels don't flicker.
const PREFILTER = /* glsl */ `
  uniform sampler2D tScene;
  uniform vec2 texel;
  uniform float threshold;
  uniform float knee;
  varying vec2 vUv;
  float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
  vec3 bright(vec3 c) {
    c = min(c, vec3(40.0));
    float l = max(c.r, max(c.g, c.b));
    float soft = clamp(l - threshold + knee, 0.0, 2.0 * knee);
    soft = soft * soft / (4.0 * knee + 1e-4);
    float w = max(soft, l - threshold) / max(l, 1e-4);
    return c * w;
  }
  void main() {
    vec3 a = bright(texture2D(tScene, vUv + texel * vec2(-1.0, -1.0)).rgb);
    vec3 b = bright(texture2D(tScene, vUv + texel * vec2(1.0, -1.0)).rgb);
    vec3 c = bright(texture2D(tScene, vUv + texel * vec2(-1.0, 1.0)).rgb);
    vec3 d = bright(texture2D(tScene, vUv + texel * vec2(1.0, 1.0)).rgb);
    float wa = 1.0 / (1.0 + luma(a)), wb = 1.0 / (1.0 + luma(b)), wc = 1.0 / (1.0 + luma(c)), wd = 1.0 / (1.0 + luma(d));
    gl_FragColor = vec4((a * wa + b * wb + c * wc + d * wd) / (wa + wb + wc + wd), 1.0);
  }
`;

// Halving the size each step (the 13 taps from Call of Duty's bloom: smooth and stable).
const DOWNSAMPLE = /* glsl */ `
  uniform sampler2D tSource;
  uniform vec2 texel;
  varying vec2 vUv;
  vec3 s(vec2 o) { return texture2D(tSource, vUv + texel * o).rgb; }
  void main() {
    vec3 c = s(vec2(0.0)) * 0.125;
    c += (s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0))) * 0.125;
    c += (s(vec2(-2.0, -2.0)) + s(vec2(2.0, -2.0)) + s(vec2(-2.0, 2.0)) + s(vec2(2.0, 2.0))) * 0.03125;
    c += (s(vec2(0.0, -2.0)) + s(vec2(0.0, 2.0)) + s(vec2(-2.0, 0.0)) + s(vec2(2.0, 0.0))) * 0.0625;
    gl_FragColor = vec4(c, 1.0);
  }
`;

// ...and back up again, adding each size to the next one up (a tent filter).
const UPSAMPLE = /* glsl */ `
  uniform sampler2D tSmall;
  uniform sampler2D tLevel;
  uniform vec2 texel;
  uniform float spread;
  varying vec2 vUv;
  vec3 s(vec2 o) { return texture2D(tSmall, vUv + texel * o).rgb; }
  void main() {
    vec3 c = s(vec2(0.0)) * 4.0;
    c += (s(vec2(-1.0, 0.0)) + s(vec2(1.0, 0.0)) + s(vec2(0.0, -1.0)) + s(vec2(0.0, 1.0))) * 2.0;
    c += s(vec2(-1.0, -1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, 1.0));
    gl_FragColor = vec4(texture2D(tLevel, vUv).rgb + c / 16.0 * spread, 1.0);
  }
`;

// The picture as the water wants it: colors, with the distance to each pixel in alpha.
const HISTORY = /* glsl */ `
  #include <packing>
  uniform sampler2D tScene;
  uniform sampler2D tDepth;
  uniform float cameraNear;
  uniform float cameraFar;
  varying vec2 vUv;
  void main() {
    float d = texture2D(tDepth, vUv).x;
    float viewZ = -perspectiveDepthToViewZ(d, cameraNear, cameraFar);
    if (d >= 0.99999) viewZ = 60000.0; // the sky
    gl_FragColor = vec4(min(texture2D(tScene, vUv).rgb, vec3(30.0)), viewZ);
  }
`;

const FINAL = /* glsl */ `
  uniform sampler2D tScene;
  uniform sampler2D tBloom;
  uniform float bloomStrength;
  uniform float exposure;
  uniform float saturation;
  uniform vec3 tint;
  uniform float vignette;
  uniform vec2 resolution;
  varying vec2 vUv;

  // The ACES filmic curve (as three.js has it): soft highlights, rich darks.
  vec3 RRTAndODTFit(vec3 v) {
    vec3 a = v * (v + 0.0245786) - 0.000090537;
    vec3 b = v * (0.983729 * v + 0.4329510) + 0.238081;
    return a / b;
  }
  vec3 acesFilmic(vec3 color) {
    const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
    const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
    color = ACESInputMat * (color / 0.6);
    color = RRTAndODTFit(color);
    return clamp(ACESOutputMat * color, 0.0, 1.0);
  }
  vec3 toSRGB(vec3 c) {
    return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c));
  }

  void main() {
    vec3 c = texture2D(tScene, vUv).rgb + texture2D(tBloom, vUv).rgb * bloomStrength;
    c *= exposure * tint;
    // ACES darkens and desaturates the middle a little: give some color back before it.
    float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
    c = max(mix(vec3(l), c, saturation), 0.0);
    c = acesFilmic(c);
    vec2 d = (vUv - 0.5) * vec2(resolution.x / resolution.y, 1.0);
    c *= 1.0 - vignette * smoothstep(0.35, 1.25, length(d));
    c = toSRGB(c);
    // A whisper of noise so the dark night sky has no bands.
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    c += (n - 0.5) / 255.0;
    gl_FragColor = vec4(c, 1.0);
  }
`;

const shader = (fragmentShader, uniforms) =>
  new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms, depthTest: false, depthWrite: false, toneMapped: false });

export class PostFX {
  constructor(renderer) {
    this.renderer = renderer;
    this.enabled = true;
    this.size = new THREE.Vector2(1, 1);
    // Tuned by DayNight through the day.
    this.settings = { bloom: 0.5, threshold: 1.0, exposure: 1.0, saturation: 1.12, tint: new THREE.Color(1, 1, 1), vignette: 0.25 };
    // The sea asks for the last frame's picture (see Water.js); costs nothing if nobody asks.
    this.wantHistory = false;
    this.history = null; // { texture, viewProjection, cameraPosition, ready }

    this.sceneTarget = new THREE.WebGLRenderTarget(1, 1, {
      type: THREE.HalfFloatType,
      samples: 4,
      depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType),
    });
    this.sceneTarget.texture.generateMipmaps = false;
    const target = () => {
      const t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
      t.texture.minFilter = t.texture.magFilter = THREE.LinearFilter;
      t.texture.generateMipmaps = false;
      return t;
    };
    this.down = Array.from({ length: BLOOM_LEVELS }, target);
    this.up = Array.from({ length: BLOOM_LEVELS - 1 }, target);
    this.historyTarget = target();
    this.history = {
      texture: this.historyTarget.texture,
      viewProjection: new THREE.Matrix4(),
      cameraPosition: new THREE.Vector3(),
      ready: false,
    };

    this.prefilter = shader(PREFILTER, { tScene: { value: null }, texel: { value: new THREE.Vector2() }, threshold: { value: 1 }, knee: { value: 0.5 } });
    this.downsample = shader(DOWNSAMPLE, { tSource: { value: null }, texel: { value: new THREE.Vector2() } });
    this.upsample = shader(UPSAMPLE, { tSmall: { value: null }, tLevel: { value: null }, texel: { value: new THREE.Vector2() }, spread: { value: 0.85 } });
    this.historyMaterial = shader(HISTORY, { tScene: { value: null }, tDepth: { value: null }, cameraNear: { value: 0.1 }, cameraFar: { value: 1000 } });
    this.final = shader(FINAL, {
      tScene: { value: null },
      tBloom: { value: null },
      bloomStrength: { value: 0.5 },
      exposure: { value: 1 },
      saturation: { value: 1.1 },
      tint: { value: new THREE.Color(1, 1, 1) },
      vignette: { value: 0.25 },
      resolution: { value: new THREE.Vector2() },
    });
    this.quad = new FullScreenQuad(null);
  }

  setSize(width, height) {
    this.size.set(width, height);
    this.sceneTarget.setSize(width, height);
    let w = Math.max(1, Math.round(width / 2));
    let h = Math.max(1, Math.round(height / 2));
    this.historyTarget.setSize(w, h);
    for (let i = 0; i < BLOOM_LEVELS; i++) {
      this.down[i].setSize(w, h);
      if (i < BLOOM_LEVELS - 1) this.up[i].setSize(w, h);
      w = Math.max(1, Math.round(w / 2));
      h = Math.max(1, Math.round(h / 2));
    }
    this.final.uniforms.resolution.value.set(width, height);
    this.history.ready = false;
  }

  pass(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.quad.render(this.renderer);
  }

  render(scene, camera) {
    const { renderer } = this;
    if (!this.enabled) {
      // (Straight to the screen, for comparing what the effects cost.)
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      return;
    }
    renderer.getDrawingBufferSize(_size);
    if (_size.x !== this.size.x || _size.y !== this.size.y) this.setSize(_size.x, _size.y);

    // 1. The scene, in high dynamic range.
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(scene, camera);
    const sceneTexture = this.sceneTarget.texture;
    const s = this.settings;

    // 2. Bloom: the bright parts, blurred over smaller and smaller copies, then added back up.
    const pre = this.prefilter.uniforms;
    pre.tScene.value = sceneTexture;
    pre.texel.value.set(1 / this.size.x, 1 / this.size.y);
    pre.threshold.value = s.threshold;
    pre.knee.value = s.threshold * 0.5;
    this.pass(this.prefilter, this.down[0]);
    for (let i = 1; i < BLOOM_LEVELS; i++) {
      const src = this.down[i - 1];
      this.downsample.uniforms.tSource.value = src.texture;
      this.downsample.uniforms.texel.value.set(1 / src.width, 1 / src.height);
      this.pass(this.downsample, this.down[i]);
    }
    let small = this.down[BLOOM_LEVELS - 1];
    for (let i = BLOOM_LEVELS - 2; i >= 0; i--) {
      const u = this.upsample.uniforms;
      u.tSmall.value = small.texture;
      u.tLevel.value = this.down[i].texture;
      u.texel.value.set(1 / small.width, 1 / small.height);
      this.pass(this.upsample, this.up[i]);
      small = this.up[i];
    }

    // 3. Keep a copy for the sea's reflections next frame.
    if (this.wantHistory) {
      const h = this.historyMaterial.uniforms;
      h.tScene.value = sceneTexture;
      h.tDepth.value = this.sceneTarget.depthTexture;
      h.cameraNear.value = camera.near;
      h.cameraFar.value = camera.far;
      this.pass(this.historyMaterial, this.historyTarget);
      this.history.viewProjection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
      this.history.cameraPosition.setFromMatrixPosition(camera.matrixWorld);
      this.history.ready = true;
    } else {
      this.history.ready = false;
    }

    // 4. Tone map, grade, and onto the screen.
    const f = this.final.uniforms;
    f.tScene.value = sceneTexture;
    f.tBloom.value = this.up[0].texture;
    f.bloomStrength.value = s.bloom;
    f.exposure.value = s.exposure;
    f.saturation.value = s.saturation;
    f.tint.value.copy(s.tint);
    f.vignette.value = s.vignette;
    this.pass(this.final, null);
  }
}

const _size = new THREE.Vector2();
