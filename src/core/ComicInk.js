import * as THREE from 'three';

// "Comic-book ink": the game drawn like a Saturday-morning comic.
//
// 1. Every material (they're nearly all MeshLambert/MeshBasic) is cel shaded by patching three's
//    shared shader chunks: the sun lights in hard bands (top faces / sunny sides / shadow), shadows
//    turn violet-blue with halftone dots, point lights (lava, lanterns, torches) make flat pools of
//    light. While drawing, every material also writes two extra pictures (multiple render targets):
//    its normal and how much ink it wants, and its flat color (without the pixel textures).
// 2. Edges: from the depth, normals and flat colors, each pixel works out how wide an ink line it
//    needs (0 = none): silhouettes (thick, thicker the bigger the jump behind), real folds and steps
//    (convex thinner, inside corners thinner still) and color changes. Flat ground made of many
//    blocks stays clean: blocks side by side are the same plane with the same color, so no lines.
//    Lines get thinner and fainter with distance, so far-off forest doesn't turn into ink mush.
// 3. Ink: the widths are spread into round, anti-aliased lines with a two-pass (separable) max.
// 4. Comic: the sea gets flat color bands by depth, a foam line, inked shore and wave squiggles;
//    then a paper tint, a little print grain, and the ink on top.
//
// Everything is drawn by ComicInk.render(scene, camera), called from game.render().

/** Uniforms every material shares (its clone() returns itself, so three's per-material copies are this one). */
class SharedVector4 extends THREE.Vector4 {
  clone() {
    return this;
  }
}
// x: pixel scale (1 at 1080 lines tall), y: night (0 day .. 1 night), z: time (seconds), w: dusk
export const inkParams = new SharedVector4(1, 0, 0, 0);
// x: fire island (0 away .. 1 there)
export const inkPlace = new SharedVector4(0, 0, 0, 0);

// Line widths, in pixels at 1080p.
export const INK = {
  silhouette: [1.3, 2.7], // from a small step behind to a big drop (a character against far ground)
  crease: 1.0, // folds you see from outside (the top edge of a step, a box's corner)
  insideCrease: 0.55, // inside corners (where a wall meets the ground)
  color: 0.9, // where one color meets another
  maxRadius: 4, // widest line (px at 1080p), also how far the ink pass looks
};

// ---- Shader chunk patches ---------------------------------------------------------------------

const GLSL_HELPERS = /* glsl */ `
uniform vec4 inkParams;
uniform vec4 inkPlace;
vec3 inkRgb2hsv(vec3 c) {
  vec4 K = vec4(0.0, -1.0 / 3.0, 2.0 / 3.0, -1.0);
  vec4 p = mix(vec4(c.bg, K.wz), vec4(c.gb, K.xy), step(c.b, c.g));
  vec4 q = mix(vec4(p.xyw, c.r), vec4(c.r, p.yzx), step(p.x, c.r));
  float d = q.x - min(q.w, q.y); float e = 1.0e-10;
  return vec3(abs(q.z + (q.w - q.y) / (6.0 * d + e)), d / (q.x + e), q.x);
}
vec3 inkHsv2rgb(vec3 c) { vec3 p = abs(fract(c.xxx + vec3(1.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return c.z * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), c.y); }
// Comic colors: a bit more saturated.
vec3 inkPunch(vec3 c) {
  vec3 h = inkRgb2hsv(c);
  h.y = clamp(h.y * 1.06 + 0.02, 0.0, 1.0);
  // Near-blacks come up to a readable charcoal (more on the fire island, where the rock is black).
  h.z += (0.05 + 0.1 * inkPlace.x) * pow(1.0 - h.z, 4.0);
  return inkHsv2rgb(h);
}
// Shadows lean toward violet-blue (not grey) and get richer.
vec3 inkShadowTint(vec3 c) {
  // Cool light (blue-violet) instead of grey, and a nudge of the hue toward blue for greens.
  vec3 h = inkRgb2hsv(c * vec3(0.78, 0.8, 1.25));
  float dh = 0.66 - h.x; dh -= floor(dh + 0.5);
  h.x = fract(h.x + dh * 0.12 * step(0.18, h.x) * step(h.x, 0.6));
  h.y = clamp(h.y * 0.95 + 0.06, 0.0, 1.0);
  vec3 violet = mix(vec3(0.36, 0.3, 0.8), vec3(0.6, 0.25, 0.7), max(inkParams.w, inkPlace.x));
  return mix(inkHsv2rgb(h), violet * h.z, 0.25);
}
// Ben-Day dots on a 45 degree grid; amount 0..1 is how much of the cell they fill.
float inkDots(vec2 px, float cell, float amount) {
  vec2 q = mat2(0.7071, 0.7071, -0.7071, 0.7071) * px / cell;
  vec2 f = fract(q) - 0.5;
  float r = sqrt(clamp(amount, 0.0, 1.0)) * 0.62;
  float aa = 0.8 / cell;
  return 1.0 - smoothstep(r - aa, r + aa, length(f));
}
`;

const LAMBERT_PARS = /* glsl */ `
varying vec3 vViewPosition;
struct LambertMaterial {
  vec3 diffuseColor;
  float specularStrength;
};
${GLSL_HELPERS}
vec3 inkRef = vec3(1.0); // the current light's full color (before shadow and falloff)
float inkKind = 0.0; // 0 the sun (directional), 1 a point or spot light
float inkSun = 0.0; // 0 in shadow .. 1 in sunlight
vec3 inkPoint = vec3(0.0); // light from lamps and lava, in flat pools
float inkMax3(vec3 c) { return max(max(c.r, c.g), c.b); }

void RE_Direct_Lambert(const in IncidentLight directLight, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  float dotNL = saturate(dot(geometryNormal, directLight.direction));
  float s = inkMax3(directLight.color) / max(inkMax3(inkRef), 1e-4); // shadow (and falloff) 0..1
  float I = dotNL * s;
  if (inkKind < 0.5) {
    // Three bands: shadow, sunny sides, tops (the sun is high, so tops are the brightest).
    float lit = smoothstep(0.1, 0.16, I);
    float band = mix(0.5, 0.62, smoothstep(0.5, 0.53, dotNL));
    band = mix(band, 0.76, smoothstep(0.62, 0.65, dotNL));
    inkSun = max(inkSun, lit);
    reflectedLight.directDiffuse += inkRef * band * lit * BRDF_Lambert(material.diffuseColor);
  } else {
    // A flat pool of light with a brighter middle, like a glow painted on.
    float b = smoothstep(0.05, 0.07, I) * 0.45 + smoothstep(0.3, 0.33, I) * 0.6;
    inkPoint += inkRef * b * BRDF_Lambert(material.diffuseColor);
  }
}
void RE_IndirectDiffuse_Lambert(const in vec3 irradiance, const in vec3 geometryPosition, const in vec3 geometryNormal, const in vec3 geometryViewDir, const in vec3 geometryClearcoatNormal, const in LambertMaterial material, inout ReflectedLight reflectedLight) {
  reflectedLight.indirectDiffuse += irradiance * BRDF_Lambert(material.diffuseColor);
}
#define RE_Direct RE_Direct_Lambert
#define RE_IndirectDiffuse RE_IndirectDiffuse_Lambert
`;

const COMPOSE = /* glsl */ `
#ifdef LAMBERT
{
  vec3 inkLit = reflectedLight.indirectDiffuse + reflectedLight.directDiffuse;
  // (lifted a little: comic shadows are a clear mid-tone, not murk)
  vec3 inkShade = inkShadowTint(reflectedLight.indirectDiffuse) * mix(1.3, 1.1, inkParams.y);
  // Halftone dots in the shadow band (screen space, like print).
  float inkCell = 5.5 * inkParams.x;
  float inkD = inkDots(gl_FragCoord.xy, inkCell, 0.3);
  inkShade = mix(inkShade, inkShade * vec3(0.7, 0.66, 0.9), inkD * (1.0 - 0.6 * inkParams.y));
  // Sunset and the fire island light things warm; the moon lights a clear band at night.
  vec3 inkWarm = mix(vec3(1.0), vec3(1.2, 0.9, 0.68), inkParams.w * 0.85);
  inkWarm = mix(inkWarm, vec3(1.15, 0.92, 0.8), inkPlace.x * (1.0 - inkParams.y));
  inkLit = reflectedLight.indirectDiffuse * (1.0 + 0.25 * inkParams.y) + reflectedLight.directDiffuse * inkWarm * (1.0 + 1.6 * inkParams.y);
  inkShade *= 1.0 + 0.2 * inkParams.y;
  outgoingLight = mix(inkShade, inkLit, inkSun) + inkPoint + totalEmissiveRadiance;
}
#endif
`;

const MRT_PARS = /* glsl */ `
layout(location = 1) out highp vec4 gInk;
layout(location = 2) out highp vec4 gFlat;
#ifndef INK_WEIGHT
#define INK_WEIGHT 1.0
#endif
vec3 inkAlbedo = vec3(0.0);
`;

const MRT_WRITE = /* glsl */ `
{
  // Extra pictures for the ink pass: normal (view space) + how much ink, and the flat color.
  // See-through things blend in (alpha) and ask for no ink.
  float inkA = 1.0;
  float inkW = INK_WEIGHT;
  #ifndef OPAQUE
    inkA = clamp(gl_FragColor.a, 0.0, 1.0);
    inkW *= step(0.5, inkA); // see-through glows ask for no ink; a jelly slime still does
  #endif
  #ifdef INK_UNDER
    inkA = 0.0; // (the sea: keep the ink info of what's under it)
  #endif
  #ifdef LAMBERT
    vec2 inkN = normal.xy * 0.5 + 0.5;
  #else
    vec2 inkN = vec2(0.0); // no normal: only silhouettes and color changes
  #endif
  gInk = vec4(inkN, inkW * 0.5, inkA);
  gFlat = vec4(sqrt(clamp(inkAlbedo, 0.0, 1.0)), inkA);
}
`;

function patch(name, from, to) {
  const src = THREE.ShaderChunk[name];
  if (!src.includes(from)) throw new Error(`ComicInk: can't patch ${name}`);
  THREE.ShaderChunk[name] = src.replace(from, to);
}

let patched = false;
function patchShaders() {
  if (patched) return;
  patched = true;
  const C = THREE.ShaderChunk;
  C.lights_lambert_pars_fragment = LAMBERT_PARS;
  C.lights_lambert_fragment = /* glsl */ `
LambertMaterial material;
material.diffuseColor = inkPunch(diffuseColor.rgb);
material.specularStrength = specularStrength;
`;
  patch('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight ); inkRef = directionalLight.color; inkKind = 0.0;');
  patch('lights_fragment_begin', 'getPointLightInfo( pointLight, geometryPosition, directLight );', 'getPointLightInfo( pointLight, geometryPosition, directLight ); inkRef = pointLight.color; inkKind = 1.0;');
  patch('lights_fragment_begin', 'getSpotLightInfo( spotLight, geometryPosition, directLight );', 'getSpotLightInfo( spotLight, geometryPosition, directLight ); inkRef = spotLight.color; inkKind = 1.0;');
  C.opaque_fragment = COMPOSE + C.opaque_fragment;
  C.color_fragment = C.color_fragment + '\ninkAlbedo = diffuseColor.rgb;\n';
  C.fog_pars_fragment = MRT_PARS + C.fog_pars_fragment;
  C.fog_fragment = C.fog_fragment + MRT_WRITE;
  THREE.ShaderLib.lambert.uniforms.inkParams = { value: inkParams };
  THREE.ShaderLib.lambert.uniforms.inkPlace = { value: inkPlace };
}
patchShaders();

// ---- Full-screen passes -----------------------------------------------------------------------

const TRI = new THREE.BufferGeometry();
TRI.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
const PASS_CAMERA = new THREE.Camera();

class Pass {
  constructor(fragmentShader, uniforms, defines = {}) {
    this.material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      depthTest: false,
      depthWrite: false,
      defines,
      uniforms,
      vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `precision highp float;\nlayout(location = 0) out highp vec4 fragColor;\n${fragmentShader}`,
    });
    this.mesh = new THREE.Mesh(TRI, this.material);
    this.mesh.frustumCulled = false;
    this.uniforms = this.material.uniforms;
  }

  render(renderer, target) {
    renderer.setRenderTarget(target);
    renderer.render(this.mesh, PASS_CAMERA);
  }
}

// Reconstructs view-space positions from the depth buffer, and finds the sea (the water doesn't
// write depth, so what's under it stays in the depth buffer and the surface is worked out here).
const VIEW_GLSL = /* glsl */ `
uniform sampler2D tDepth;
uniform vec2 cameraNearFar;
uniform vec4 projScale; // 1/P00, 1/P11, P20, P21 (for off-center projections)
uniform mat3 viewToWorld;
uniform vec3 cameraWorld;
uniform float waterLevel; // world height of the sea surface
uniform float waterOn; // 1 when the sea is there and the camera is above it
uniform vec2 resolution;
float viewDepthAt(ivec2 p) {
  float d = texelFetch(tDepth, p, 0).r;
  if (d >= 1.0) return 1e6;
  float n = cameraNearFar.x, f = cameraNearFar.y;
  return (n * f) / (f - d * (f - n)); // linear distance in front of the camera
}
// The view-space ray through a pixel (a point at depth 1).
vec3 viewRay(vec2 px) {
  vec2 ndc = px / resolution * 2.0 - 1.0;
  return vec3((ndc.x + projScale.z) * projScale.x, (ndc.y + projScale.w) * projScale.y, -1.0);
}
// Depth of the sea surface along the pixel's ray (huge if it doesn't hit it).
float waterDepthAt(vec2 px) {
  if (waterOn < 0.5) return 1e6;
  vec3 dw = viewToWorld * viewRay(px);
  if (dw.y > -1e-5) return 1e6;
  return (waterLevel - cameraWorld.y) / dw.y;
}
`;

const EDGE_FRAG = /* glsl */ `
${VIEW_GLSL}
uniform sampler2D tInk, tFlat;
uniform vec3 viewUp; // world up, in view space
uniform vec4 widths; // silhouette min, silhouette max, crease, inside crease (px)
uniform vec3 widths2; // color edge, pixel scale, max width
uniform vec2 fade; // lines fade between these distances
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
struct S { float z; vec3 P; vec3 N; bool hasN; vec3 col; float w; bool sky; float fade; };
S fetchS(ivec2 p) {
  S s;
  vec2 px = vec2(p) + 0.5;
  float z = viewDepthAt(p);
  float wz = waterDepthAt(px);
  vec4 I = texelFetch(tInk, p, 0);
  s.col = texelFetch(tFlat, p, 0).rgb;
  s.w = I.b * 2.0;
  s.N = vec3(I.rg * 2.0 - 1.0, 0.0);
  s.hasN = (I.r + I.g) > 0.01;
  s.N.z = sqrt(max(0.0, 1.0 - dot(s.N.xy, s.N.xy)));
  s.fade = 1.0;
  // Under the sea: the sea's surface, except a character swimming just below it (seen through
  // the water, with lighter ink).
  bool swimmer = s.w > 1.2 && z - wz < 6.0;
  if (wz < z && swimmer) s.fade = 0.6;
  if (wz < z && !swimmer) { z = wz; s.N = viewUp; s.hasN = true; s.w = 0.0; s.col = vec3(0.2, 0.5, 0.9); }
  s.sky = z > 1e5;
  s.z = z;
  s.P = viewRay(px) * z;
  return s;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  S c = fetchS(p);
  if (c.sky || c.w <= 0.0) { fragColor = vec4(0.0); return; }
  float sil = 0.0, gap = 0.0, cre = 0.0, col = 0.0;
  float thr = 0.035 + 0.012 * c.z; // how far off the plane counts as a step (bigger far away)
  // The four direct neighbors are enough: the ink pass makes the lines wide afterwards.
  ivec2 O[4] = ivec2[](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1));
  for (int i = 0; i < 4; i++) {
    S q = fetchS(p + O[i]);
    if (q.sky) { sil = 1.0; gap = 10.0; continue; }
    vec3 d = q.P - c.P;
    float off = dot(d, c.N); // > 0: q is in front of my plane, < 0: behind it (away from the camera)
    float pd = c.hasN ? abs(off) : abs(d.z);
    if (q.z > c.z && pd > thr) {
      sil = 1.0;
      gap = max(gap, (q.z - c.z) / c.z);
    }
    if (c.hasN && q.hasN && dot(c.N, q.N) < 0.7 && q.z >= c.z - 0.002 * c.z) {
      cre = max(cre, off < 0.0 ? 1.0 : widths.w / widths.z);
    }
    // Color change: hue/chroma counts much more than lightness (shades of one material stay clean).
    vec3 dc = q.col - c.col;
    float dl = dot(dc, vec3(0.3, 0.59, 0.11));
    vec3 dch = dc - dl;
    if (dl * dl * 0.6 + dot(dch, dch) * 3.0 > 0.04 && (q.w <= 0.0 || q.z > c.z || (q.z == c.z && dot(q.col, vec3(1.0)) > dot(c.col, vec3(1.0))))) col = 1.0;
  }
  float silW = mix(widths.x, widths.y, smoothstep(0.02, 0.4, gap));
  float w = max(sil * silW, max(cre * widths.z, col * widths2.x));
  if (w <= 0.0) { fragColor = vec4(0.0); return; }
  // Nearer is bolder; a touch of brush pressure (fixed to the world, so it doesn't crawl).
  vec3 world = viewToWorld * c.P + cameraWorld;
  float pressure = 0.85 + 0.3 * vnoise(world.xz * 0.7 + world.y * 0.31);
  float near = clamp(14.0 / c.z, 0.55, 1.35);
  w *= c.w * near * pressure * widths2.y;
  float alpha = (1.0 - 0.8 * smoothstep(fade.x, fade.y, c.z)) * c.fade;
  w = min(w, widths2.z);
  fragColor = vec4(w / widths2.z, alpha, 0.0, 1.0);
}
`;

// Horizontal half of the ink spread: H = max over dx of (w^2 - dx^2), so after the vertical half
// F = max over the neighborhood of (w^2 - distance^2) (> 0 inside some edge pixel's disc).
const SPREAD_FRAG = /* glsl */ `
uniform sampler2D tEdges;
uniform float maxWidth;
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float best = -1e4, bw = 0.0, ba = 0.0;
  for (int dx = -R; dx <= R; dx++) {
    vec2 e = texelFetch(tEdges, p + ivec2(dx, 0), 0).rg;
    float w = e.r * maxWidth;
    if (w <= 0.0) continue;
    float v = w * w - float(dx * dx);
    if (v > best) { best = v; bw = w; ba = e.g; }
  }
  fragColor = vec4(best, bw, ba, 1.0);
}
`;

const COMPOSITE_FRAG = /* glsl */ `
${VIEW_GLSL}
uniform sampler2D tColor, tSpread, tFlat, tInk;
uniform mat3 worldToView;
uniform float pxScale;
uniform float time;
uniform vec3 inkColor;
uniform vec3 paper;
uniform vec4 waterBands; // shallow depth, mid depth, foam depth, 1 = style the sea
uniform vec3 fogColor;
uniform vec2 fogRange;
uniform float night;
float hash12(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }
vec2 hash22(vec2 p) { vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.xx + p3.yz) * p3.zy); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1, 0)), u.x), mix(hash12(i + vec2(0, 1)), hash12(i + vec2(1, 1)), u.x), u.y);
}
vec3 toSRGB(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}
void main() {
  vec2 px = gl_FragCoord.xy;
  ivec2 p = ivec2(px);
  vec3 col = texelFetch(tColor, p, 0).rgb;

  // ---- Ink lines (vertical half of the spread) ----
  float best = -1e4, bw = 1.0, ba = 0.0;
  for (int dy = -R; dy <= R; dy++) {
    vec3 h = texelFetch(tSpread, p + ivec2(0, dy), 0).rgb;
    float v = h.r - float(dy * dy);
    if (v > best) { best = v; bw = h.g; ba = h.b; }
  }
  float ink = clamp(best / (2.0 * max(bw, 0.6)) + 0.5, 0.0, 1.0) * ba;

  // ---- The sea: flat bands by depth, foam, inked shore and wave squiggles ----
  float extra = 0.0;
  float sceneZ = viewDepthAt(p);
  float wz = waterDepthAt(px);
  float isW = wz < sceneZ ? 1.0 : 0.0;
  // Only where there's sea in this 2x2 block of pixels (so the derivatives inside still work).
  float anyW = isW + abs(dFdx(isW)) + abs(dFdy(isW));
  if (waterBands.w > 0.5 && anyW > 0.0) {
    vec3 ray = viewToWorld * viewRay(px);
    float wzc = min(wz, 2000.0);
    vec3 W = cameraWorld + ray * wzc; // the surface
    float depth = sceneZ > 1e5 ? 100.0 : waterLevel - (cameraWorld + ray * sceneZ).y; // how deep below it
    depth = isW > 0.5 ? depth : 100.0;
    // Contours from depth, worked out the same for every pixel (smooth across the picture).
    // (capped: across the steps of the blocky seabed and at the shore the depth jumps, and a
    // wide fwidth there would smear the bands and foam into stripes)
    float fw = clamp(fwidth(depth), 1e-4, 0.08);
    float shallow = 1.0 - smoothstep(waterBands.x - fw, waterBands.x + fw, depth);
    float mid = 1.0 - smoothstep(waterBands.y - fw, waterBands.y + fw, depth);
    float wob = 0.06 * sin(W.x * 1.7 + time * 1.3) + 0.05 * sin(W.z * 2.3 - time * 1.1);
    float foamAt = waterBands.z + wob;
    float foam = 1.0 - smoothstep(foamAt - fw, foamAt + fw, depth);
    float dist = wzc;
    float far = smoothstep(40.0, 140.0, dist);
    vec3 lift = mix(vec3(1.0), vec3(1.25, 1.22, 1.12), mid * (1.0 - far));
    lift = mix(lift, vec3(1.65, 1.55, 1.3), shallow * (1.0 - far));
    // A swimmer under the surface shows through: no bands on him, a little more of his color.
    vec4 under = texelFetch(tFlat, p, 0);
    float swimmer = step(1.2, texelFetch(tInk, p, 0).b * 2.0);
    lift = mix(lift, vec3(1.0), swimmer);
    vec3 wcol = col * lift;
    wcol = mix(wcol, under.rgb * under.rgb * vec3(0.55, 0.8, 1.0) * (1.0 - 0.6 * night), swimmer * 0.5);
    float fogK = smoothstep(fogRange.x, fogRange.y, dist);
    vec3 foamC = mix(vec3(0.95, 0.97, 1.0), vec3(0.3, 0.38, 0.6), night);
    wcol = mix(wcol, mix(foamC, fogColor, fogK), foam * (1.0 - far));
    float lineK = (1.0 - smoothstep(30.0, 90.0, dist)) * isW;
    extra = max(extra, (1.0 - smoothstep(0.6, 1.6, abs(depth - foamAt) / fw)) * lineK * 0.9);
    // Wave squiggles: little sine strokes in world space, drifting slowly.
    vec2 uv = W.xz + vec2(time * 0.25, 0.0);
    vec2 cs = vec2(3.2, 2.1);
    vec2 cid = floor(uv / cs);
    vec2 f = uv - cid * cs;
    vec2 h = hash22(cid);
    vec2 c = cs * (0.3 + 0.4 * h);
    float x = f.x - c.x;
    float len = 0.5 + 0.25 * h.x;
    float k = 3.14159 / 0.3;
    float y = 0.08 * sin(x * k + time * 2.0 * (h.y - 0.5));
    float dd = abs(f.y - c.y - y) / sqrt(1.0 + pow(0.08 * k * cos(x * k), 2.0));
    float pxs = max(fwidth(uv.y), 1e-4);
    float on = isW * step(abs(x), len) * step(0.35, h.y) * step(waterBands.y, depth) * (1.0 - smoothstep(35.0, 80.0, dist));
    float wave = (1.0 - smoothstep(0.55 * pxScale, 1.3 * pxScale, dd / pxs)) * on * (1.0 - smoothstep(0.05, 0.11, pxs));
    extra = max(extra, wave * 0.75);
    float hi = (1.0 - smoothstep(0.6, 1.4, abs(f.y - c.y - 0.15) / pxs)) * step(abs(x - 0.08), len * 0.35) * on * (1.0 - smoothstep(0.05, 0.11, pxs));
    wcol = mix(wcol, mix(vec3(1.0), foamC, night), hi * 0.85);
    col = mix(col, wcol, isW);
  }

  // ---- Paper, grain and ink ----
  float grain = vnoise(px * 0.45 / pxScale);
  col *= paper * (0.975 + 0.035 * grain);
  float inkAll = max(ink, extra);
  vec3 inkC = mix(inkColor, inkColor * 0.6, night);
  col = mix(col, inkC, inkAll * (0.92 + 0.08 * grain));
  fragColor = vec4(toSRGB(col), 1.0);
}
`;

const _size = new THREE.Vector2();
const _up = new THREE.Vector3();

/**
 * The comic renderer: draws the scene into a G-buffer (color + ink info) and then the ink and
 * comic passes onto the screen. Lives at game.comic.
 */
export class ComicInk {
  constructor(renderer) {
    this.renderer = renderer;
    this.width = 0;
    this.height = 0;
    this.waterLevel = -0.4;
    this.waterVisible = true;
    this.night = 0;
    this.time = 0;

    const common = () => ({
      tDepth: { value: null },
      cameraNearFar: { value: new THREE.Vector2() },
      projScale: { value: new THREE.Vector4() },
      viewToWorld: { value: new THREE.Matrix3() },
      cameraWorld: { value: new THREE.Vector3() },
      waterLevel: { value: 0 },
      waterOn: { value: 0 },
      resolution: { value: new THREE.Vector2() },
    });
    this.edgePass = new Pass(EDGE_FRAG, {
      ...common(),
      tInk: { value: null },
      tFlat: { value: null },
      viewUp: { value: new THREE.Vector3() },
      widths: { value: new THREE.Vector4() },
      widths2: { value: new THREE.Vector3() },
      fade: { value: new THREE.Vector2() },
    });
    this.spreadPass = new Pass(SPREAD_FRAG, { tEdges: { value: null }, maxWidth: { value: 4 } }, { R: 4 });
    this.compositePass = new Pass(
      COMPOSITE_FRAG,
      {
        ...common(),
        tColor: { value: null },
        tSpread: { value: null },
        tFlat: { value: null },
        tInk: { value: null },
        worldToView: { value: new THREE.Matrix3() },
        pxScale: { value: 1 },
        time: { value: 0 },
        inkColor: { value: new THREE.Color('#1c1238') },
        paper: { value: new THREE.Color('#fff7e6') },
        waterBands: { value: new THREE.Vector4(0.9, 2.2, 0.28, 1) },
        fogColor: { value: new THREE.Color() },
        fogRange: { value: new THREE.Vector2(45, 720) },
        night: { value: 0 },
      },
      { R: 4 },
    );
  }

  makeTargets(w, h) {
    for (const t of [this.gbuffer, this.edges, this.spread]) t?.dispose();
    this.gbuffer = new THREE.WebGLRenderTarget(w, h, {
      count: 3,
      type: THREE.UnsignedByteType,
      minFilter: THREE.NearestFilter,
      magFilter: THREE.NearestFilter,
      depthTexture: new THREE.DepthTexture(w, h),
      stencilBuffer: false,
    });
    this.gbuffer.textures[0].colorSpace = THREE.SRGBColorSpace; // 8 bits per color without banding in the darks
    this.edges = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
    this.spread = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false });
  }

  render(scene, camera) {
    const renderer = this.renderer;
    renderer.getDrawingBufferSize(_size);
    const w = _size.x;
    const h = _size.y;
    if (w !== this.width || h !== this.height) {
      this.width = w;
      this.height = h;
      this.makeTargets(w, h);
    }
    const pxScale = Math.max(0.75, h / 1080);
    inkParams.x = pxScale;
    inkParams.y = this.night;
    inkParams.z = this.time;
    inkParams.w = this.dusk ?? 0;
    inkPlace.x = this.fire ?? 0;
    const R = Math.ceil(INK.maxRadius * pxScale) + 1;
    for (const pass of [this.spreadPass, this.compositePass]) {
      if (pass.material.defines.R !== R) {
        pass.material.defines.R = R;
        pass.material.needsUpdate = true;
      }
    }

    // 1. The scene, into color + ink info + flat color, with depth.
    renderer.setRenderTarget(this.gbuffer);
    renderer.render(scene, camera);

    // Camera facts the passes share.
    camera.updateMatrixWorld();
    const P = camera.projectionMatrix.elements;
    const aboveWater = camera.position.y > this.waterLevel + 0.02;
    const waterOn = this.waterVisible && aboveWater ? 1 : 0;
    _up.set(0, 1, 0).transformDirection(camera.matrixWorldInverse);
    for (const pass of [this.edgePass, this.compositePass]) {
      const u = pass.uniforms;
      u.tDepth.value = this.gbuffer.depthTexture;
      u.cameraNearFar.value.set(camera.near, camera.far);
      u.projScale.value.set(1 / P[0], 1 / P[5], P[8], P[9]);
      u.viewToWorld.value.setFromMatrix4(camera.matrixWorld);
      u.cameraWorld.value.setFromMatrixPosition(camera.matrixWorld);
      u.waterLevel.value = this.waterLevel;
      u.waterOn.value = waterOn;
      u.resolution.value.set(w, h);
    }

    // 2. Where the ink goes, and how wide.
    const e = this.edgePass.uniforms;
    e.tInk.value = this.gbuffer.textures[1];
    e.tFlat.value = this.gbuffer.textures[2];
    e.viewUp.value.copy(_up);
    e.widths.value.set(INK.silhouette[0], INK.silhouette[1], INK.crease, INK.insideCrease);
    e.widths2.value.set(INK.color, pxScale, INK.maxRadius * pxScale);
    const fogFar = scene.fog?.far ?? 720;
    e.fade.value.set(Math.min(55, fogFar * 0.35), Math.min(200, fogFar * 0.95));
    this.edgePass.render(renderer, this.edges);

    // 3. Spread the ink sideways...
    this.spreadPass.uniforms.tEdges.value = this.edges.texture;
    this.spreadPass.uniforms.maxWidth.value = INK.maxRadius * pxScale;
    this.spreadPass.render(renderer, this.spread);

    // 4. ...then up and down, and put the page together on the screen.
    const c = this.compositePass.uniforms;
    c.tColor.value = this.gbuffer.textures[0];
    c.tSpread.value = this.spread.texture;
    c.tFlat.value = this.gbuffer.textures[2];
    c.tInk.value = this.gbuffer.textures[1];
    c.pxScale.value = pxScale;
    c.time.value = this.time;
    c.night.value = this.night;
    c.waterBands.value.w = waterOn;
    if (scene.fog) {
      c.fogColor.value.copy(scene.fog.color);
      c.fogRange.value.set(scene.fog.near, scene.fog.far);
    }
    this.compositePass.render(renderer, null);
  }

  dispose() {
    for (const t of [this.gbuffer, this.edges, this.spread]) t?.dispose();
  }
}
