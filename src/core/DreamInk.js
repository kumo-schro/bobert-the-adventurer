import * as THREE from 'three';

// The dream dimension drawn a little like a comic book: ink outlines round everything (from jumps
// in depth, folds and steps, and where one color meets another), light in soft bands instead of
// smooth shading, a touch more color, and halftone dots in the shadows. Only up in the dream: the
// scene is drawn into a picture first, then this pass draws that picture to the screen. Elsewhere
// the game draws straight to the screen as usual (see Game.render).

const INK = new THREE.Vector3(0x2a, 0x1d, 0x4a).divideScalar(255); // a deep violet ink, softer than black (screen colors)

const vertexShader = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}`;

const fragmentShader = /* glsl */ `
uniform sampler2D tColor;
uniform sampler2D tDepth;
uniform vec2 texel;     // one pixel, in uv
uniform float lineScale; // line width in pixels (1 at 1080 lines tall)
uniform float near;
uniform float far;
uniform vec3 inkColor;
varying vec2 vUv;

float linearDepth(vec2 uv) {
  float d = texture2D(tDepth, uv).r;
  float z = d * 2.0 - 1.0;
  return (2.0 * near * far) / (far + near - z * (far - near));
}

// The scene is drawn in linear light; everything here works in screen colors.
vec3 screen(vec2 uv) { return linearToOutputTexel(vec4(texture2D(tColor, uv).rgb, 1.0)).rgb; }

vec3 rgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y);
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + 1e-10)), d / (q.x + 1e-10), q.x);
}
vec3 hsv2rgb(vec3 c) {
  vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0);
  return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y);
}

// How much ink this pixel needs when looking r pixels away.
float edgeAt(vec2 uv, float r, float dC) {
  vec2 dx = vec2(texel.x * r, 0.0);
  vec2 dy = vec2(0.0, texel.y * r);
  float dL = linearDepth(uv - dx), dR = linearDepth(uv + dx);
  float dD = linearDepth(uv - dy), dU = linearDepth(uv + dy);
  // Silhouettes: something much further behind a neighbor.
  float jump = max(max(abs(dL - dC), abs(dR - dC)), max(abs(dD - dC), abs(dU - dC))) / dC;
  float sil = smoothstep(0.03, 0.07, jump);
  // Folds and steps: the depth bends (a flat surface changes evenly, so this stays near 0).
  float bend = max(abs(dL + dR - 2.0 * dC), abs(dD + dU - 2.0 * dC)) / dC;
  float fold = smoothstep(0.012, 0.03, bend) * 0.8;
  // Where one color meets another (not the pixel texture's small changes).
  vec3 cL = screen(uv - dx), cR = screen(uv + dx);
  vec3 cD = screen(uv - dy), cU = screen(uv + dy);
  float dcol = max(max(length(cL - cR), length(cD - cU)), 0.0);
  float col = smoothstep(0.14, 0.3, dcol) * 0.8;
  float e = max(sil, max(fold, col));
  // Thinner and fainter far away (so far islands don't turn into scribbles), none on the sky.
  e *= 1.0 - smoothstep(60.0, 160.0, dC);
  return e;
}

void main() {
  vec3 c = screen(vUv);
  float rawDepth = texture2D(tDepth, vUv).r;
  if (rawDepth < 1.0) {
    float dC = linearDepth(vUv);
    // Cel bands: the brightness snaps part of the way to a few steps, colors a little richer.
    vec3 h = rgb2hsv(c);
    float steps = 5.0;
    float banded = (floor(h.z * steps) + smoothstep(0.35, 0.65, fract(h.z * steps))) / steps;
    h.z = mix(h.z, banded, 0.75);
    h.y = clamp(h.y * 1.15 + 0.03, 0.0, 1.0);
    c = hsv2rgb(h);
    // Halftone dots in the shade, on a 45 degree grid.
    float cell = 5.0 * lineScale;
    vec2 q = mat2(0.7071, 0.7071, -0.7071, 0.7071) * gl_FragCoord.xy / cell;
    float shade = 1.0 - smoothstep(0.18, 0.5, h.z);
    float dotR = sqrt(shade) * 0.5;
    float dots = 1.0 - smoothstep(dotR - 0.12, dotR + 0.12, length(fract(q) - 0.5));
    c = mix(c, c * vec3(0.6, 0.55, 0.85), dots * shade * 0.7);
    // Ink: a line about two pixels wide (sampling a little further out smooths its edges).
    float w = lineScale;
    float e = max(edgeAt(vUv, 1.5 * w, dC), 0.75 * edgeAt(vUv, 2.5 * w, dC));
    c = mix(c, inkColor, clamp(e, 0.0, 1.0));
  }
  gl_FragColor = vec4(c, 1.0);
}`;

export class DreamInk {
  constructor(renderer) {
    this.renderer = renderer;
    this.target = null;
    this.size = new THREE.Vector2();
    this.material = new THREE.ShaderMaterial({
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        texel: { value: new THREE.Vector2() },
        lineScale: { value: 1 },
        near: { value: 0.1 },
        far: { value: 1000 },
        inkColor: { value: INK.clone() },
      },
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.material);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /** The picture the scene is drawn into (made the first time, and again when the window changes size). */
  ensureTarget() {
    const size = this.renderer.getDrawingBufferSize(this.size);
    if (this.target && this.target.width === size.x && this.target.height === size.y) return;
    this.target?.dispose();
    this.target = new THREE.WebGLRenderTarget(size.x, size.y, {
      samples: 0, // (the depth has to be read back: the ink lines cover the jagged edges)
      type: this.renderer.extensions.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType,
      depthTexture: new THREE.DepthTexture(size.x, size.y),
    });
    this.target.texture.colorSpace = THREE.LinearSRGBColorSpace;
  }

  render(scene, camera) {
    const renderer = this.renderer;
    this.ensureTarget();
    renderer.setRenderTarget(this.target);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    const u = this.material.uniforms;
    u.tColor.value = this.target.texture;
    u.tDepth.value = this.target.depthTexture;
    u.texel.value.set(1 / this.target.width, 1 / this.target.height);
    u.lineScale.value = Math.max(1, this.target.height / 1080);
    u.near.value = camera.near;
    u.far.value = camera.far;
    renderer.render(this.quadScene, this.quadCamera);
  }

  // Keep the shader for another trip, but return the full-screen color and
  // depth buffers to WebGL as soon as the player wakes up.
  releaseTarget() {
    if (!this.target) return;
    this.target.dispose();
    this.target = null;
    this.material.uniforms.tColor.value = null;
    this.material.uniforms.tDepth.value = null;
  }

  dispose() {
    this.releaseTarget();
    this.quad.geometry.dispose();
    this.material.dispose();
  }
}
