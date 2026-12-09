import * as THREE from 'three';

// The look's finishing touches, after the scene is drawn (Game.render calls Post.render):
//   - the scene goes into an HDR picture (with 4x MSAA) and its depth,
//   - ambient occlusion at half size from the depth (soft shade wherever things meet: grass
//     blades at their roots, walls on the ground, stones in their joints, under a character),
//     blurred without smearing across edges,
//   - a small glow around bright things (lanterns, lava, the sun on white walls),
//   - then filmic tone mapping, a warm grade, a gentle vignette and a touch of dither (no banding).
// Costs about two cheap full-screen passes plus half-size ones; no second drawing of the scene.

const fullscreenVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = position.xy * 0.5 + 0.5;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

const AO_FRAGMENT = /* glsl */ `
#include <packing>
uniform sampler2D tDepth;
uniform vec2 resolution; // of the depth
uniform float cameraNear;
uniform float cameraFar;
uniform mat4 projection;
uniform mat4 projectionInverse;
uniform float radius;
varying vec2 vUv;

float depthAt(vec2 uv) { return texture2D(tDepth, uv).x; }
vec3 viewPos(vec2 uv, float depth) {
  vec4 clip = vec4(uv * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
  vec4 v = projectionInverse * clip;
  return v.xyz / v.w;
}

void main() {
  float d = depthAt(vUv);
  if (d >= 0.99999) { gl_FragColor = vec4(1.0); return; }
  vec3 P = viewPos(vUv, d);
  // the normal from the nearer of the neighbours on each side (so edges stay sharp)
  vec2 px = 1.0 / resolution;
  vec3 r = viewPos(vUv + vec2(px.x, 0.0), depthAt(vUv + vec2(px.x, 0.0)));
  vec3 l = viewPos(vUv - vec2(px.x, 0.0), depthAt(vUv - vec2(px.x, 0.0)));
  vec3 t = viewPos(vUv + vec2(0.0, px.y), depthAt(vUv + vec2(0.0, px.y)));
  vec3 b = viewPos(vUv - vec2(0.0, px.y), depthAt(vUv - vec2(0.0, px.y)));
  vec3 dx = abs(r.z - P.z) < abs(P.z - l.z) ? r - P : P - l;
  vec3 dy = abs(t.z - P.z) < abs(P.z - b.z) ? t - P : P - b;
  vec3 N = normalize(cross(dx, dy));

  // a spiral of samples in a disc of radius (world units) around the pixel, turned per pixel
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  float angle0 = ign * 6.2831853;
  float discPx = radius * projection[1][1] * 0.5 * resolution.y / -P.z;
  discPx = min(discPx, 60.0);
  float sum = 0.0;
  const int N_SAMPLES = 10;
  for (int i = 0; i < N_SAMPLES; i++) {
    float a = (float(i) + 0.5) / float(N_SAMPLES);
    float ang = angle0 + a * 7.0 * 6.2831853 / float(N_SAMPLES) * 1.37;
    vec2 off = vec2(cos(ang), sin(ang)) * a * discPx;
    vec2 suv = vUv + off * px;
    vec3 Q = viewPos(suv, depthAt(suv));
    vec3 v = Q - P;
    float vv = dot(v, v);
    float vn = dot(v, N);
    float f = max(radius * radius - vv, 0.0);
    sum += f * f * f * max((vn - 0.012 * -P.z) / (vv + 0.01), 0.0);
  }
  float ao = max(0.0, 1.0 - sum * 5.0 / (pow(radius, 6.0) * float(N_SAMPLES)));
  // far away it would only add noise (and the haze softens everything there anyway)
  ao = mix(ao, 1.0, smoothstep(45.0, 90.0, -P.z));
  gl_FragColor = vec4(ao, P.z, 0.0, 1.0);
}
`;

// Depth-aware blur of the occlusion (separable, direction in dir).
const BLUR_FRAGMENT = /* glsl */ `
uniform sampler2D tAo;
uniform vec2 dir;
varying vec2 vUv;
void main() {
  vec2 c = texture2D(tAo, vUv).xy;
  float sum = c.x;
  float wsum = 1.0;
  for (int i = -3; i <= 3; i++) {
    if (i == 0) continue;
    vec2 s = texture2D(tAo, vUv + dir * float(i)).xy;
    float w = exp(-abs(s.y - c.y) * 4.0 / max(1.0, -c.y * 0.08)) * (1.0 - abs(float(i)) / 4.5);
    sum += s.x * w;
    wsum += w;
  }
  gl_FragColor = vec4(sum / wsum, c.y, 0.0, 1.0);
}
`;

// Bright parts, shrunk (first step of the glow).
const BRIGHT_FRAGMENT = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 texel;
uniform float threshold;
varying vec2 vUv;
vec3 bright(vec2 uv) {
  vec3 c = texture2D(tColor, uv).rgb;
  float l = max(c.r, max(c.g, c.b));
  return c * smoothstep(threshold, threshold * 1.6, l);
}
void main() {
  vec3 c = bright(vUv + texel * vec2(-1.0, -1.0)) + bright(vUv + texel * vec2(1.0, -1.0)) +
    bright(vUv + texel * vec2(-1.0, 1.0)) + bright(vUv + texel * vec2(1.0, 1.0));
  gl_FragColor = vec4(c * 0.25, 1.0);
}
`;

const DOWN_FRAGMENT = /* glsl */ `
uniform sampler2D tColor;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv + texel * vec2(-1.0, -1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, -1.0)).rgb +
    texture2D(tColor, vUv + texel * vec2(-1.0, 1.0)).rgb + texture2D(tColor, vUv + texel * vec2(1.0, 1.0)).rgb;
  gl_FragColor = vec4(c * 0.25, 1.0);
}
`;

const UP_FRAGMENT = /* glsl */ `
uniform sampler2D tColor; // the smaller one
uniform sampler2D tBase;
uniform vec2 texel;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(tColor, vUv + texel * vec2(-0.5, -0.5)).rgb + texture2D(tColor, vUv + texel * vec2(0.5, -0.5)).rgb +
    texture2D(tColor, vUv + texel * vec2(-0.5, 0.5)).rgb + texture2D(tColor, vUv + texel * vec2(0.5, 0.5)).rgb;
  gl_FragColor = vec4(texture2D(tBase, vUv).rgb + c * 0.25, 1.0);
}
`;

const COMPOSITE_FRAGMENT = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tAo;
uniform sampler2D tBloom;
uniform float aoStrength;
uniform float bloomStrength;
uniform float exposure;
uniform float vignette;
uniform vec3 shadowTint;
varying vec2 vUv;

vec3 acesFitted(vec3 color) {
  // Stephen Hill's fit of the ACES RRT+ODT, as in three.js
  const mat3 ACESInputMat = mat3(vec3(0.59719, 0.07600, 0.02840), vec3(0.35458, 0.90834, 0.13383), vec3(0.04823, 0.01566, 0.83777));
  const mat3 ACESOutputMat = mat3(vec3(1.60475, -0.10208, -0.00327), vec3(-0.53108, 1.10813, -0.07276), vec3(-0.07367, -0.00605, 1.07602));
  color = ACESInputMat * color;
  vec3 a = color * (color + 0.0245786) - 0.000090537;
  vec3 b = color * (0.983729 * color + 0.4329510) + 0.238081;
  color = ACESOutputMat * (a / b);
  return clamp(color, 0.0, 1.0);
}

void main() {
  vec3 c = texture2D(tColor, vUv).rgb;
  float ao = texture2D(tAo, vUv).x;
  ao = mix(1.0, ao, aoStrength);
  // occlusion darkens, and cools the deepest shade a little (like sky light that can't get in)
  c *= ao * mix(shadowTint, vec3(1.0), ao);
  c += texture2D(tBloom, vUv).rgb * bloomStrength;
  // filmic, but keep the saturation of a kids' game: tone map the brightness and keep the hue
  c *= exposure;
  vec3 mapped = acesFitted(c);
  float lumIn = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float lumOut = dot(mapped, vec3(0.2126, 0.7152, 0.0722));
  vec3 keep = c * (lumOut / max(lumIn, 1e-4));
  c = mix(mapped, min(keep, vec3(1.0)), 0.45);
  vec2 q = vUv - 0.5;
  c *= 1.0 - vignette * dot(q, q) * 1.6;
  c = sRGBTransferOETF(vec4(c, 1.0)).rgb;
  // a touch of noise so smooth skies don't band
  float ign = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  c += (ign - 0.5) / 255.0;
  gl_FragColor = vec4(c, 1.0);
}
`;

function pass(fragmentShader, uniforms) {
  return new THREE.ShaderMaterial({
    vertexShader: fullscreenVertex,
    fragmentShader,
    uniforms,
    depthTest: false,
    depthWrite: false,
  });
}

export class Post {
  constructor(renderer) {
    this.renderer = renderer;
    this.enabled = true;
    this.light = false; // just tone mapping (no occlusion or glow), for slow graphics
    this.size = new THREE.Vector2();
    const rt = (options = {}) =>
      new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false, ...options });
    this.sceneTarget = rt({ samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
    this.aoTarget = rt({ minFilter: THREE.NearestFilter, magFilter: THREE.LinearFilter });
    this.aoBlur = rt();
    this.aoBlur2 = rt();
    this.bloom = [rt(), rt(), rt(), rt()];
    this.bloomUp = [rt(), rt(), rt()];

    this.aoMaterial = pass(AO_FRAGMENT, {
      tDepth: { value: this.sceneTarget.depthTexture },
      resolution: { value: new THREE.Vector2() },
      cameraNear: { value: 0.1 },
      cameraFar: { value: 1000 },
      projection: { value: new THREE.Matrix4() },
      projectionInverse: { value: new THREE.Matrix4() },
      radius: { value: 0.55 },
    });
    this.blurMaterial = pass(BLUR_FRAGMENT, { tAo: { value: null }, dir: { value: new THREE.Vector2() } });
    this.brightMaterial = pass(BRIGHT_FRAGMENT, { tColor: { value: this.sceneTarget.texture }, texel: { value: new THREE.Vector2() }, threshold: { value: 1.15 } });
    this.downMaterial = pass(DOWN_FRAGMENT, { tColor: { value: null }, texel: { value: new THREE.Vector2() } });
    this.upMaterial = pass(UP_FRAGMENT, { tColor: { value: null }, tBase: { value: null }, texel: { value: new THREE.Vector2() } });
    this.compositeMaterial = pass(COMPOSITE_FRAGMENT, {
      tColor: { value: this.sceneTarget.texture },
      tAo: { value: this.aoBlur2.texture },
      tBloom: { value: this.bloomUp[0].texture },
      aoStrength: { value: 0.85 },
      bloomStrength: { value: 0.35 },
      exposure: { value: 1.08 },
      vignette: { value: 0.32 },
      shadowTint: { value: new THREE.Color(0.86, 0.9, 1.06) },
    });
    this.quad = new THREE.Mesh(new THREE.BufferGeometry(), this.compositeMaterial);
    this.quad.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  resize() {
    const r = this.renderer;
    r.getDrawingBufferSize(this.size);
    const w = Math.max(1, this.size.x);
    const h = Math.max(1, this.size.y);
    if (this.sceneTarget.width === w && this.sceneTarget.height === h) return;
    this.sceneTarget.setSize(w, h);
    const hw = Math.max(1, Math.round(w / 2));
    const hh = Math.max(1, Math.round(h / 2));
    this.aoTarget.setSize(hw, hh);
    this.aoBlur.setSize(hw, hh);
    this.aoBlur2.setSize(hw, hh);
    let bw = hw;
    let bh = hh;
    for (let i = 0; i < this.bloom.length; i++) {
      this.bloom[i].setSize(bw, bh);
      if (i < this.bloomUp.length) this.bloomUp[i].setSize(bw, bh);
      bw = Math.max(1, Math.round(bw / 2));
      bh = Math.max(1, Math.round(bh / 2));
    }
  }

  draw(material, target) {
    this.quad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.quadScene, this.quadCamera);
  }

  render(scene, camera) {
    const r = this.renderer;
    if (!this.enabled) {
      r.setRenderTarget(null);
      r.render(scene, camera);
      return;
    }
    this.resize();
    r.setRenderTarget(this.sceneTarget);
    r.render(scene, camera);

    const c = this.compositeMaterial.uniforms;
    c.aoStrength.value = this.light ? 0 : 0.85;
    c.bloomStrength.value = this.light ? 0 : 0.35;
    if (this.light) {
      this.draw(this.compositeMaterial, null);
      return;
    }
    // ambient occlusion (half size), then blurred across and down
    const u = this.aoMaterial.uniforms;
    u.resolution.value.set(this.aoTarget.width, this.aoTarget.height);
    u.cameraNear.value = camera.near;
    u.cameraFar.value = camera.far;
    u.projection.value.copy(camera.projectionMatrix);
    u.projectionInverse.value.copy(camera.projectionMatrixInverse);
    this.draw(this.aoMaterial, this.aoTarget);
    const b = this.blurMaterial.uniforms;
    b.tAo.value = this.aoTarget.texture;
    b.dir.value.set(1 / this.aoTarget.width, 0);
    this.draw(this.blurMaterial, this.aoBlur);
    b.tAo.value = this.aoBlur.texture;
    b.dir.value.set(0, 1 / this.aoTarget.height);
    this.draw(this.blurMaterial, this.aoBlur2);

    // glow: bright parts, shrunk a few times, then grown back adding up
    const br = this.brightMaterial.uniforms;
    br.texel.value.set(0.5 / this.sceneTarget.width, 0.5 / this.sceneTarget.height);
    this.draw(this.brightMaterial, this.bloom[0]);
    const d = this.downMaterial.uniforms;
    for (let i = 1; i < this.bloom.length; i++) {
      d.tColor.value = this.bloom[i - 1].texture;
      d.texel.value.set(0.5 / this.bloom[i - 1].width, 0.5 / this.bloom[i - 1].height);
      this.draw(this.downMaterial, this.bloom[i]);
    }
    const up = this.upMaterial.uniforms;
    let small = this.bloom[this.bloom.length - 1];
    for (let i = this.bloomUp.length - 1; i >= 0; i--) {
      up.tColor.value = small.texture;
      up.tBase.value = this.bloom[i].texture;
      up.texel.value.set(1 / small.width, 1 / small.height);
      this.draw(this.upMaterial, this.bloomUp[i]);
      small = this.bloomUp[i];
    }

    this.draw(this.compositeMaterial, null);
  }
}
