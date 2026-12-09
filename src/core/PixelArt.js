import * as THREE from 'three';

/**
 * The pixel-art look: the world is drawn small (about 440 pixels across, a whole number of screen
 * pixels per game pixel) and blown up with hard square pixels, in a 32-colour palette.
 *
 *   1. The scene is drawn into a small render target (with its depth). The sea is left out: it's
 *      worked out in step 3 from where each pixel's ray meets the water, so it knows how deep
 *      the water is there (foam at the shore and round anything standing in it).
 *   2. The characters (Bobert, people, monsters, familiars) are drawn again into the alpha
 *      channel only, to mark their pixels: they're never dithered, a touch brighter, and always
 *      outlined, so they read at this size.
 *   3. A palette pass at the small size: each colour picks a ramp of palette colours (by its hue,
 *      from a lookup table) and a step on it (by its lightness); between two steps an ordered
 *      (Bayer) dither mixes them, only in the middle of each step so most areas stay flat. Dark
 *      1-pixel outlines (a darker step of the same ramp) go where the depth jumps.
 *   4. Blown up to the screen with square pixels.
 *
 * The camera moves in whole game pixels (the leftover part of a pixel slides the finished picture
 * instead), so thin things and dither patterns don't shimmer as it follows Bobert. Night, sunset,
 * and the fire island shift the palette's colours (glowing things keep theirs).
 */

const TARGET_WIDTH = 440; // the long side of the small picture, roughly

// ---- The palette (sRGB) and its ramps -------------------------------------------------------
const PALETTE = [
  '#120c1a', // 0 ink
  '#2a2832', // 1 shadow
  '#4c4b57', // 2 slate
  '#7d7e8a', // 3 stone
  '#b6b7c1', // 4 light stone
  '#f2f0ea', // 5 white
  '#3e2419', // 6 dark brown
  '#6f4129', // 7 brown
  '#a8693b', // 8 tan
  '#d9a066', // 9 light tan
  '#f5dba0', // 10 sand
  '#5e1a36', // 11 wine
  '#b02e3c', // 12 red
  '#ee5a4a', // 13 bright red
  '#ffa08a', // 14 salmon
  '#d8681e', // 15 orange
  '#ffa531', // 16 amber
  '#ffe15a', // 17 yellow
  '#fff6c4', // 18 cream
  '#16392c', // 19 deep green
  '#22653a', // 20 dark green
  '#3c9a40', // 21 green
  '#7cc94a', // 22 light green
  '#c6ea72', // 23 lime
  '#172453', // 24 navy
  '#2257a8', // 25 blue
  '#3d9be0', // 26 sky
  '#93def5', // 27 pale cyan
  '#258c86', // 28 teal
  '#45288a', // 29 indigo
  '#8a5ad6', // 30 purple
  '#e05a9e', // 31 pink
];
// Ramps: palette indices from dark to light (each must get lighter step by step).
const RAMPS = [
  [0, 1, 2, 3, 4, 5], // grey: stone, iron, clouds
  [0, 6, 7, 8, 9, 10], // brown: wood, dirt, bark, skin
  [0, 11, 12, 13, 14], // red
  [6, 15, 16, 17, 18], // orange to yellow: fire, lava, lanterns, gold
  [0, 19, 20, 21, 22, 23], // green: grass, leaves, slimes
  [19, 28, 27, 5], // teal
  [0, 24, 25, 26, 27, 5], // blue: sea, sky, trousers
  [0, 29, 30, 4], // purple
  [11, 31, 14, 18], // pink
  [7, 8, 9, 10, 18], // sand and pale skin
];
const MAX_RAMP = 8;
// Colours that glow (fire, lanterns): night and the fire island leave them alone.
const GLOWS = new Set([13, 15, 16, 17, 18]);

// ---- Colour maths (OKLab) ---------------------------------------------------------------------
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toSrgb = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);
const hexToSrgb = (h) => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};
function oklab([r, g, b]) {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function fromOklab([L, a, b]) {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
const LAB = PALETTE.map((h) => oklab(hexToSrgb(h).map(toLinear)));

// The palette's moods: each nudges a colour (in OKLab) for night, sunset or the fire island.
const MOODS = {
  night: ([L, a, b], i) => (GLOWS.has(i) ? [L, a, b] : [L * 0.88, a * 0.7 + 0.004, b * 0.7 - 0.04]),
  dusk: ([L, a, b], i) => [L * 0.97, a * 0.9 + 0.045 * L + 0.01, b * 0.9 + 0.07 * L - 0.06 * (1 - L)],
  fire: ([L, a, b], i) => (GLOWS.has(i) ? [L, a, b] : [L * 0.92, a * 0.85 + 0.025, b * 0.85 + 0.008]),
};

/** Which ramp each colour belongs to: a 32x32x32 table over sRGB (by hue mostly, not lightness). */
function buildLut() {
  const N = 32;
  // (The ink every ramp starts from doesn't count, except for the grey one.)
  const ramps = RAMPS.map((r, k) => (k > 0 && r[0] === 0 ? r.slice(1) : r).map((i) => LAB[i]));
  const data = new Uint8Array(N * N * N);
  const wL = 0.35; // lightness counts for less than hue and colourfulness
  const d2 = (p, q) => (wL * (p[0] - q[0])) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2;
  for (let bi = 0; bi < N; bi++) {
    for (let gi = 0; gi < N; gi++) {
      for (let ri = 0; ri < N; ri++) {
        const c = oklab([ri, gi, bi].map((v) => toLinear(v / (N - 1))));
        let best = 0;
        let bestD = Infinity;
        ramps.forEach((ramp, k) => {
          for (let s = 0; s + 1 < ramp.length; s++) {
            // Closest point on this step of the ramp (in the weighted space)
            const p = ramp[s];
            const q = ramp[s + 1];
            const w = [wL, 1, 1];
            let num = 0;
            let den = 0;
            for (let j = 0; j < 3; j++) {
              num += (c[j] - p[j]) * (q[j] - p[j]) * w[j] * w[j];
              den += (q[j] - p[j]) ** 2 * w[j] * w[j];
            }
            const t = Math.min(1, Math.max(0, den > 0 ? num / den : 0));
            const d = d2(c, [0, 1, 2].map((j) => p[j] + (q[j] - p[j]) * t));
            if (d < bestD) {
              bestD = d;
              best = k;
            }
          }
        });
        data[ri + gi * N + bi * N * N] = best;
      }
    }
  }
  const tex = new THREE.Data3DTexture(data, N, N, N);
  tex.format = THREE.RedFormat;
  tex.type = THREE.UnsignedByteType;
  tex.minFilter = tex.magFilter = THREE.NearestFilter;
  tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}

// ---- Shaders ------------------------------------------------------------------------------------
const FULLSCREEN_VERT = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;

const PALETTE_FRAG = /* glsl */ `
  uniform sampler2D tColor;
  uniform sampler2D tDepth;
  uniform highp sampler3D tLut;
  uniform sampler2D tRampColor; // 8 x ramps: the colours of each ramp, as they look now
  uniform sampler2D tRampInfo;  // 8 x ramps: r = lightness of each step; a of texel 7 = length
  uniform vec2 uSize;
  uniform ivec2 uGrid;          // the camera's whole-pixel position: patterns stay on the world
  uniform mat4 uInvProj;
  uniform mat4 uCamWorld;
  uniform vec3 uCamPos;
  uniform vec3 uCamForward;
  uniform float uNear;
  uniform float uFar;
  uniform vec3 uBalance;        // the light's colour, taken out before picking a ramp
  uniform float uExposure;      // dim light is brightened (the palette's night colours make it dark)
  uniform float uWaterOn;
  uniform float uWaterY;
  uniform float uTime;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uFogColor;
  uniform float uFogNear;
  uniform float uFogFar;
  uniform float uSparkle;

  // 2x2 ordered dither: 25%, 50% (a checkerboard) and 75%, the patterns pixel artists use
  float bayer(ivec2 p) {
    int m[4] = int[4](0, 2, 3, 1);
    return (float(m[(p.y & 1) * 2 + (p.x & 1)]) + 0.5) / 4.0;
  }
  float lin(float d) { float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float vn(vec2 p) {
    vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y);
  }
  vec3 srgb(vec3 c) { return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c)); }
  float okL(vec3 c) {
    float l = 0.4122214708 * c.r + 0.5363325363 * c.g + 0.0514459929 * c.b;
    float m = 0.2119034982 * c.r + 0.6806995451 * c.g + 0.1073969566 * c.b;
    float s = 0.0883024619 * c.r + 0.2817188376 * c.g + 0.6299787005 * c.b;
    return 0.2104542553 * pow(l, 1.0 / 3.0) + 0.7936177850 * pow(m, 1.0 / 3.0) - 0.0040720468 * pow(s, 1.0 / 3.0);
  }
  ivec2 clampP(ivec2 q) { return clamp(q, ivec2(0), ivec2(uSize) - 1); }
  bool isChar(float a) { return a > 0.25 && a < 0.75; }
  bool sparkleAt(ivec2 q) { return h2(vec2(q) + floor(uTime * 1.3) * vec2(17.0, 31.0)) > 0.9965; }

  void main() {
    ivec2 p = ivec2(gl_FragCoord.xy);
    vec4 g = texelFetch(tColor, p, 0);
    float d = texelFetch(tDepth, p, 0).r;
    bool sky = d >= 0.99999;
    float z = lin(d);
    bool chr = isChar(g.a);
    vec3 col = max(g.rgb, vec3(0.0));

    // Where this pixel's ray goes, and where it meets the sea
    vec2 ndc = (vec2(p) + 0.5) / uSize * 2.0 - 1.0;
    vec4 v = uInvProj * vec4(ndc, d * 2.0 - 1.0, 1.0);
    vec3 world = (uCamWorld * vec4(v.xyz / v.w, 1.0)).xyz;
    vec3 ray = normalize(world - uCamPos);
    bool water = false;
    int foam = 0; // 1 = foam, 2 = pale shallows
    float fog = 0.0;
    if (uWaterOn > 0.5 && ray.y < -1e-4) {
      float tw = (uWaterY - uCamPos.y) / ray.y;
      float ts = sky ? 1e9 : length(world - uCamPos);
      if (tw > 0.0 && tw < ts) {
        water = true;
        chr = false;
        vec3 wp = uCamPos + ray * tw;
        float below = sky ? 50.0 : uWaterY - world.y;
        float wob = vn(wp.xz * 0.8 + vec2(uTime * 0.35, -uTime * 0.25)) - 0.5;
        float deep = smoothstep(0.15, 3.5, below);
        vec3 wc = mix(uShallow, uDeep, deep);
        wc = mix(col, wc, mix(0.72, 1.0, deep)); // the shallows show a little of what's under them
        // Long wave streaks drifting along
        float streak = vn(vec2(wp.x * 0.22 + uTime * 0.12, wp.z * 1.6 + sin(wp.x * 0.15) * 2.0));
        if (streak > 0.76) wc *= 1.35;
        fog = smoothstep(uFogNear, uFogFar, tw * dot(ray, uCamForward));
        col = mix(wc, uFogColor, fog);
        if (fog < 0.45 && !sky) {
          if (below < 0.07 + 0.06 * wob) foam = 1;
          else if (abs(below - 0.7 - 0.3 * wob) < 0.06 && vn(wp.xz * 1.6 + uTime * 0.2) > 0.5) foam = 1;
          else if (below < 0.3 + 0.08 * wob) foam = 2;
        }
      }
    }
    if (!water && !sky) fog = smoothstep(uFogNear, uFogFar, z);

    // Pick the ramp (by hue) and the step on it (by lightness)
    vec3 cb = col * uExposure / uBalance;
    vec3 s = clamp(srgb(cb), 0.0, 1.0);
    int ramp = int(texture(tLut, s * (31.0 / 32.0) + 0.5 / 32.0).r * 255.0 + 0.5);
    int len = int(texelFetch(tRampInfo, ivec2(7, ramp), 0).a * 255.0 + 0.5);
    float L = okL(max(cb, vec3(0.0)));
    // Calm busy texture (cobbles, shingles) a little: lightness half-way to its neighbours' on
    // the same surface, so speckle doesn't flicker between steps. Also: dither only where the
    // light changes smoothly (gradients, fog, the sky), not on texture.
    float busy = 0.0;
    if (!chr && !water && !sky) {
      float sum = 0.0, n = 0.0;
      for (int k = 0; k < 4; k++) {
        ivec2 q = clampP(p + ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1))[k]);
        if (abs(lin(texelFetch(tDepth, q, 0).r) - z) > 0.03 * z + 0.05) continue;
        float Lq = okL(max(texelFetch(tColor, q, 0).rgb * uExposure / uBalance, vec3(0.0)));
        busy = max(busy, abs(Lq - L));
        sum += Lq;
        n += 1.0;
      }
      if (n > 0.0) L = mix(L, sum / n, 0.5);
    }
    float prev = texelFetch(tRampInfo, ivec2(0, ramp), 0).r;
    float t = 0.0;
    if (L > prev) {
      t = float(len - 1);
      for (int k = 1; k < 8; k++) {
        if (k >= len) break;
        float cur = texelFetch(tRampInfo, ivec2(k, ramp), 0).r;
        if (L <= cur) { t = float(k - 1) + (L - prev) / max(cur - prev, 1e-4); break; }
        prev = cur;
      }
    }
    if (chr) t += 0.3; // characters: a touch brighter...
    ivec2 dp = p + uGrid;
    float f = fract(t);
    int i = int(floor(t));
    float band = chr || busy > 0.035 ? 0.0 : 0.13; // ...and never dithered
    if (f > 0.5 + band * (2.0 * bayer(dp) - 1.0)) i++;
    i = clamp(i, 0, len - 1);

    if (water) {
      if (foam == 1) i = len - 1;
      else if (foam == 2) i = bayer(dp) > 0.5 ? len - 1 : max(i, len - 2);
      else if (uSparkle > 0.0 && fog < 0.35) {
        // Four-pointed sparkles that come and go
        if (sparkleAt(dp)) i = len - 1;
        else if (sparkleAt(dp + ivec2(1, 0)) || sparkleAt(dp - ivec2(1, 0)) || sparkleAt(dp + ivec2(0, 1)) || sparkleAt(dp - ivec2(0, 1))) i = max(i, len - 2);
      }
    }
    if (!sky && !water) {
      // Outlines: this pixel is the edge of something in front of its neighbour (but a thing one
      // pixel thin, like a flower or a lantern post, keeps its colour)
      float w = 1.0 / z;
      ivec2 nb[4] = ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
      bool e[4];
      for (int k = 0; k < 4; k++) {
        float zq = lin(texelFetch(tDepth, clampP(p + nb[k]), 0).r);
        float zo = lin(texelFetch(tDepth, clampP(p - nb[k]), 0).r);
        // further away, and not just the same surface carrying on
        e[k] = zq > z * 1.04 + 0.12 && 1.0 / zq < (2.0 * w - 1.0 / zo) - w * 0.05;
      }
      bool edge = (e[0] != e[1]) || (e[2] != e[3]);
      if (edge) i = max(i - (fog > 0.5 ? 1 : 2), 0);
    }
    if (!chr) {
      // Characters get a dark line all round, on the pixels next to them
      for (int k = 0; k < 4; k++) {
        ivec2 q = clampP(p + ivec2[4](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1))[k]);
        if (isChar(texelFetch(tColor, q, 0).a) && (sky || lin(texelFetch(tDepth, q, 0).r) < z - 0.25)) i = 0;
      }
    }
    gl_FragColor = vec4(texelFetch(tRampColor, ivec2(i, ramp), 0).rgb, 1.0);
  }
`;

const BLIT_FRAG = /* glsl */ `
  uniform sampler2D tPixels;
  uniform float uScale;
  uniform vec2 uOffset;
  void main() {
    gl_FragColor = texelFetch(tPixels, ivec2(floor(gl_FragCoord.xy / uScale + uOffset)), 0);
  }
`;

// ---- The pipeline -------------------------------------------------------------------------------
const CHARACTER_CLASSES = new Set(['Player', 'Npc', 'Monster', 'Familiar']);
const _size = new THREE.Vector2();
const _right = new THREE.Vector3();
const _up = new THREE.Vector3();
const _saved = new THREE.Vector3();
const _color = new THREE.Color();
const SUN_UP = 0.684; // how square-on the sun shines on flat ground (SKY.sunDirection.y)

export class PixelArt {
  constructor(game) {
    this.game = game;
    this.lut = buildLut();
    this.rampColor = new THREE.DataTexture(new Uint8Array(8 * RAMPS.length * 4), 8, RAMPS.length);
    const info = new Uint8Array(8 * RAMPS.length * 4);
    RAMPS.forEach((ramp, k) => {
      ramp.forEach((pi, i) => (info[(k * 8 + i) * 4] = Math.round(LAB[pi][0] * 255)));
      info[(k * 8 + 7) * 4 + 3] = ramp.length;
    });
    this.rampInfo = new THREE.DataTexture(info, 8, RAMPS.length);
    this.rampInfo.needsUpdate = true;
    this.moodKey = '';

    this.palette = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: PALETTE_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        tColor: { value: null },
        tDepth: { value: null },
        tLut: { value: this.lut },
        tRampColor: { value: this.rampColor },
        tRampInfo: { value: this.rampInfo },
        uSize: { value: new THREE.Vector2() },
        uGrid: { value: [0, 0] },
        uInvProj: { value: new THREE.Matrix4() },
        uCamWorld: { value: new THREE.Matrix4() },
        uCamPos: { value: new THREE.Vector3() },
        uCamForward: { value: new THREE.Vector3() },
        uNear: { value: 0.1 },
        uFar: { value: 100 },
        uBalance: { value: new THREE.Vector3(1, 1, 1) },
        uExposure: { value: 1 },
        uWaterOn: { value: 0 },
        uWaterY: { value: 0 },
        uTime: { value: 0 },
        uShallow: { value: new THREE.Color() },
        uDeep: { value: new THREE.Color() },
        uFogColor: { value: new THREE.Color() },
        uFogNear: { value: 1e5 },
        uFogFar: { value: 2e5 },
        uSparkle: { value: 1 },
      },
    });
    this.blit = new THREE.ShaderMaterial({
      vertexShader: FULLSCREEN_VERT,
      fragmentShader: BLIT_FRAG,
      depthTest: false,
      depthWrite: false,
      uniforms: { tPixels: { value: null }, uScale: { value: 4 }, uOffset: { value: new THREE.Vector2() } },
    });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.palette);
    this.quad.frustumCulled = false;
    this.quadScene = new THREE.Scene();
    this.quadScene.add(this.quad);
    this.quadCamera = new THREE.Camera();

    // Marks characters' pixels: writes 0.5 into alpha only, where they're in front.
    this.tagScene = new THREE.Scene();
    this.tagScene.matrixWorldAutoUpdate = false;
    this.tagScene.overrideMaterial = new THREE.MeshBasicMaterial({
      opacity: 0.5,
      fog: false,
      depthWrite: false,
      depthFunc: THREE.LessEqualDepth,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
      blending: THREE.CustomBlending,
      blendSrc: THREE.ZeroFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.ZeroFactor,
    });
    this.isCharacterClass = new Map();
    this.sceneTarget = null;
    this.pixelTarget = null;
  }

  ensureTargets(w, h) {
    if (this.sceneTarget?.width === w && this.sceneTarget?.height === h) return;
    this.sceneTarget?.dispose();
    this.pixelTarget?.dispose();
    this.sceneTarget = new THREE.WebGLRenderTarget(w, h, {
      type: THREE.HalfFloatType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(w, h),
    });
    this.pixelTarget = new THREE.WebGLRenderTarget(w, h, {
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthBuffer: false,
    });
  }

  isCharacter(entity) {
    const cls = entity.constructor;
    let yes = this.isCharacterClass.get(cls);
    if (yes === undefined) {
      yes = false;
      for (let c = cls; c && c !== Object; c = Object.getPrototypeOf(c)) if (CHARACTER_CLASSES.has(c.name)) yes = true;
      this.isCharacterClass.set(cls, yes);
    }
    return yes;
  }

  /** The palette for the time of day and place: day, blended toward night, dusk and the fire island. */
  updateMood(game) {
    const dayNight = game.dayNight;
    const night = dayNight ? dayNight.nightness : 0;
    const dusk = dayNight ? Math.max(0, 1 - Math.abs(dayNight.daylight - 0.5) * 2.5) : 0;
    let fire = 0;
    this.fireIsland ??= game.entities.find((e) => e.constructor.name === 'FireIsland') ?? null;
    if (this.fireIsland) {
      const c = this.fireIsland.center;
      const cam = game.camera.position;
      const d = Math.hypot(cam.x - c.x, cam.z - c.z) - this.fireIsland.radius;
      fire = THREE.MathUtils.clamp(1 - (d - 10) / 40, 0, 1);
    }
    const weights = { night: Math.min(1, night * 1.15), dusk, fire };
    const key = Object.values(weights).map((w) => w.toFixed(3)).join();
    if (key === this.moodKey) return;
    this.moodKey = key;
    const colors = LAB.map((lab, i) => {
      const out = lab.slice();
      for (const [mood, w] of Object.entries(weights)) {
        if (w <= 0) continue;
        const m = MOODS[mood](lab, i);
        for (let j = 0; j < 3; j++) out[j] += (m[j] - lab[j]) * w;
      }
      return fromOklab(out).map((c) => Math.round(THREE.MathUtils.clamp(toSrgb(Math.max(0, c)), 0, 1) * 255));
    });
    const data = this.rampColor.image.data;
    RAMPS.forEach((ramp, k) => ramp.forEach((pi, i) => data.set([...colors[pi], 255], (k * 8 + i) * 4)));
    this.rampColor.needsUpdate = true;
  }

  render() {
    const game = this.game;
    const { renderer, scene, camera } = game;
    renderer.getDrawingBufferSize(_size);
    const W = _size.x;
    const H = _size.y;
    const k = Math.max(1, Math.round(Math.max(W, H) / TARGET_WIDTH));
    const vw = W / k;
    const vh = H / k;
    const LW = Math.ceil(vw) + 2; // a pixel to spare all round, for sliding the picture
    const LH = Math.ceil(vh) + 2;
    this.ensureTargets(LW, LH);

    // Move the camera to whole pixels (as seen at the distance of what it looks at).
    camera.updateMatrixWorld();
    const rig = game.cameraRig;
    const distance = rig ? Math.max(1, camera.position.distanceTo(rig.focus)) : 13;
    const pixel = (2 * distance * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)) / vh;
    _right.setFromMatrixColumn(camera.matrixWorld, 0);
    _up.setFromMatrixColumn(camera.matrixWorld, 1);
    const a = camera.position.dot(_right) / pixel;
    const b = camera.position.dot(_up) / pixel;
    const ia = Math.round(a);
    const ib = Math.round(b);
    _saved.copy(camera.position);
    camera.position.addScaledVector(_right, (ia - a) * pixel).addScaledVector(_up, (ib - b) * pixel);
    camera.updateMatrixWorld();
    camera.setViewOffset(vw, vh, -1, -1, LW, LH);

    // 1. The scene, without the sea when we're above it (the palette pass draws it)
    this.water ??= game.entities.find((e) => e.constructor.name === 'Water') ?? null;
    const sea = this.water?.mesh;
    const seaOn = !!sea && this.water.object3d.visible && sea.visible && camera.position.y > sea.position.y + 0.02;
    if (seaOn) sea.visible = false;
    renderer.setRenderTarget(this.sceneTarget);
    renderer.render(scene, camera);
    if (seaOn) sea.visible = true;

    // 2. Mark the characters
    const characters = [];
    for (const e of game.entities) if (e.object3d.visible && this.isCharacter(e)) characters.push(e.object3d);
    if (characters.length) {
      this.tagScene.children = characters;
      const autoClear = renderer.autoClear;
      renderer.autoClear = false;
      renderer.render(this.tagScene, camera);
      renderer.autoClear = autoClear;
      this.tagScene.children = [];
    }

    // 3. The palette
    this.updateMood(game);
    const u = this.palette.uniforms;
    u.tColor.value = this.sceneTarget.texture;
    u.tDepth.value = this.sceneTarget.depthTexture;
    u.uSize.value.set(LW, LH);
    const wrap = (n) => ((n % 65536) + 65536) % 65536;
    u.uGrid.value = [wrap(ia), wrap(ib)];
    u.uInvProj.value.copy(camera.projectionMatrixInverse);
    u.uCamWorld.value.copy(camera.matrixWorld);
    u.uCamPos.value.copy(camera.position);
    camera.getWorldDirection(u.uCamForward.value);
    u.uNear.value = camera.near;
    u.uFar.value = camera.far;
    u.uTime.value = game.elapsed;
    const fog = scene.fog;
    u.uFogColor.value.copy(fog ? fog.color : _color.set(0, 0, 0));
    u.uFogNear.value = fog ? fog.near : 1e5;
    u.uFogFar.value = fog ? fog.far : 2e5;
    u.uWaterOn.value = seaOn ? 1 : 0;
    if (seaOn) u.uWaterY.value = sea.position.y;
    this.lightUp(game, u);
    renderer.setRenderTarget(this.pixelTarget);
    this.quad.material = this.palette;
    renderer.render(this.quadScene, this.quadCamera);

    camera.clearViewOffset();
    camera.position.copy(_saved);
    camera.updateMatrixWorld();

    // 4. Onto the screen, slid by the part of a pixel the camera was moved
    this.blit.uniforms.tPixels.value = this.pixelTarget.texture;
    this.blit.uniforms.uScale.value = k;
    this.blit.uniforms.uOffset.value.set(1 - (ia - a), LH - 1 - vh - (ib - b));
    renderer.setRenderTarget(null);
    this.quad.material = this.blit;
    renderer.render(this.quadScene, this.quadCamera);
  }

  /** The sea's colours under the light there is now, and the light's tint (taken out of colours before picking ramps). */
  lightUp(game, u) {
    const lighting = game.lighting;
    const light = _color.setRGB(1, 1, 1);
    if (lighting) {
      const { sun, hemi } = lighting;
      light.copy(sun.color).multiplyScalar(sun.intensity * SUN_UP).add(_tmp.copy(hemi.color).multiplyScalar(hemi.intensity)).multiplyScalar(1 / Math.PI);
    }
    u.uShallow.value.set('#55d3f0').multiply(light);
    u.uDeep.value.set('#2a7fd4').multiply(light);
    // The light's tint compared with midday's, so a blue night doesn't turn the grass blue
    const tint = _tmp.copy(light).multiply(DAY_TINT_INVERSE);
    const max = Math.max(tint.r, tint.g, tint.b, 1e-4);
    const under = game.underwater?.mode && game.underwater.mode !== 'normal';
    const night = game.dayNight?.nightness ?? 0;
    const amount = under ? 0 : 0.35 + 0.45 * night; // (a sunset's glow mostly stays)
    u.uBalance.value.set(1 + (tint.r / max - 1) * amount, 1 + (tint.g / max - 1) * amount, 1 + (tint.b / max - 1) * amount);
    const level = 0.2126 * light.r + 0.7152 * light.g + 0.0722 * light.b;
    u.uExposure.value = under ? 1 : THREE.MathUtils.clamp(1 / Math.sqrt(Math.max(level, 0.05)), 1, 2.2);
    u.uSparkle.value = game.dayNight ? THREE.MathUtils.smoothstep(game.dayNight.daylight, 0.3, 0.7) : 1;
  }
}

const _tmp = new THREE.Color();
// Midday light (sun 2.65 at #fff3dc, sky 1.35 at #d8eeff): its tint is "white"
const DAY_TINT_INVERSE = (() => {
  const c = new THREE.Color('#fff3dc').multiplyScalar(2.65 * SUN_UP).add(new THREE.Color('#d8eeff').multiplyScalar(1.35));
  const max = Math.max(c.r, c.g, c.b);
  return new THREE.Color(max / c.r, max / c.g, max / c.b);
})();
