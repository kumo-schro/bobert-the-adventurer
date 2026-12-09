// Everything drawn after the scene (Game.render calls this): soft beams of sunlight through the
// morning haze (a ray march through the sun's own shadow map, so the trees and houses cast real
// shafts), a gentle glow round bright things, and a warm summer-morning grade with a soft
// vignette. On a slow (software) renderer it steps aside and the scene is drawn as it is.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/examples/jsm/postprocessing/Pass.js';

const STEPS = 20;

const quadVertex = /* glsl */ `
  varying vec2 vUv;
  void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;

export class PostFX {
  constructor(game) {
    this.game = game;
    const r = game.renderer;
    this.size = r.getDrawingBufferSize(new THREE.Vector2());
    const { x: w, y: h } = this.size;
    this.sceneRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
    this.sceneRT.depthTexture = new THREE.DepthTexture(w, h);
    this.volRT = new THREE.WebGLRenderTarget(Math.ceil(w / 2), Math.ceil(h / 2), { type: THREE.HalfFloatType });
    this.compRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });

    this.vol = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: {
          tDepth: { value: this.sceneRT.depthTexture },
          tShadow: { value: null },
          uShadowMatrix: { value: new THREE.Matrix4() },
          uInvProj: { value: new THREE.Matrix4() },
          uCamWorld: { value: new THREE.Matrix4() },
          uCamPos: { value: new THREE.Vector3() },
          uSunDir: { value: new THREE.Vector3(0, 1, 0) },
          uSunColor: { value: new THREE.Color() },
          uAmbient: { value: new THREE.Color() },
          uGroundY: { value: 0 },
          uDensity: { value: 1 },
          uFrame: { value: 0 },
        },
        vertexShader: quadVertex,
        fragmentShader: /* glsl */ `
          uniform sampler2D tDepth;
          uniform sampler2DShadow tShadow;
          uniform mat4 uShadowMatrix, uInvProj, uCamWorld;
          uniform vec3 uCamPos, uSunDir, uSunColor, uAmbient;
          uniform float uGroundY, uDensity, uFrame;
          varying vec2 vUv;
          float lit(vec3 p) {
            vec4 s = uShadowMatrix * vec4(p, 1.0);
            vec3 c = s.xyz / s.w;
            if (c.x < 0.0 || c.y < 0.0 || c.x > 1.0 || c.y > 1.0 || c.z > 1.0) return 1.0;
            return texture(tShadow, vec3(c.xy, c.z - 0.002));
          }
          void main() {
            float z = texture2D(tDepth, vUv).r;
            vec4 vp = uInvProj * vec4(vUv * 2.0 - 1.0, z * 2.0 - 1.0, 1.0);
            vp /= vp.w;
            vec3 wp = (uCamWorld * vp).xyz;
            vec3 rd = normalize(wp - uCamPos);
            float tMax = min(length(wp - uCamPos), 80.0);
            float dt = tMax / float(${STEPS});
            float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy + uFrame * vec2(5.588, 7.31), vec2(0.06711056, 0.00583715))));
            float t = dt * jitter;
            float cosT = dot(rd, uSunDir);
            float g = 0.5;
            float phase = (1.0 - g * g) / (4.0 * 3.14159 * pow(1.0 + g * g - 2.0 * g * cosT, 1.5));
            vec3 scat = vec3(0.0);
            float trans = 1.0;
            for (int i = 0; i < ${STEPS}; i++) {
              vec3 p = uCamPos + rd * t;
              // A morning haze that hugs the ground (thicker low down), a breath of it everywhere.
              float d = uDensity * (0.0007 + 0.0055 * exp(-max(p.y - uGroundY, 0.0) / 2.5));
              scat += trans * d * dt * (uSunColor * lit(p) * phase * 14.0 + uAmbient * 0.12);
              trans *= exp(-d * dt * 0.8);
              t += dt;
            }
            gl_FragColor = vec4(scat, trans);
          }`,
      }),
    );

    this.comp = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: { tScene: { value: this.sceneRT.texture }, tVol: { value: this.volRT.texture }, uTexel: { value: new THREE.Vector2() }, uOn: { value: 1 } },
        vertexShader: quadVertex,
        fragmentShader: /* glsl */ `
          uniform sampler2D tScene, tVol;
          uniform vec2 uTexel;
          uniform float uOn;
          varying vec2 vUv;
          void main() {
            vec3 col = texture2D(tScene, vUv).rgb;
            // (a little blur hides the ray march's dither)
            vec4 v = texture2D(tVol, vUv) * 0.4
              + texture2D(tVol, vUv + vec2(uTexel.x, uTexel.y)) * 0.15 + texture2D(tVol, vUv + vec2(-uTexel.x, uTexel.y)) * 0.15
              + texture2D(tVol, vUv + vec2(uTexel.x, -uTexel.y)) * 0.15 + texture2D(tVol, vUv - uTexel) * 0.15;
            v = mix(vec4(0.0, 0.0, 0.0, 1.0), v, uOn);
            gl_FragColor = vec4(col * v.a + v.rgb, 1.0);
          }`,
      }),
    );

    // A soft glow round bright things (lanterns, embers, sun on the water), at a quarter size.
    this.brightRT = new THREE.WebGLRenderTarget(Math.ceil(w / 4), Math.ceil(h / 4), { type: THREE.HalfFloatType });
    this.blurRT = this.brightRT.clone();
    this.bright = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: { tColor: { value: this.compRT.texture }, uTexel: { value: new THREE.Vector2() } },
        vertexShader: quadVertex,
        fragmentShader: /* glsl */ `
          uniform sampler2D tColor;
          uniform vec2 uTexel;
          varying vec2 vUv;
          vec3 bright(vec2 uv) { vec3 c = texture2D(tColor, uv).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(0.85, 1.4, l); }
          void main() {
            gl_FragColor = vec4((bright(vUv + uTexel * vec2(-1.0, -1.0)) + bright(vUv + uTexel * vec2(1.0, -1.0)) + bright(vUv + uTexel * vec2(-1.0, 1.0)) + bright(vUv + uTexel)) * 0.25, 1.0);
          }`,
      }),
    );
    this.blur = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: { tColor: { value: null }, uDir: { value: new THREE.Vector2() } },
        vertexShader: quadVertex,
        fragmentShader: /* glsl */ `
          uniform sampler2D tColor;
          uniform vec2 uDir;
          varying vec2 vUv;
          void main() {
            vec3 c = texture2D(tColor, vUv).rgb * 0.227;
            c += (texture2D(tColor, vUv + uDir * 1.385).rgb + texture2D(tColor, vUv - uDir * 1.385).rgb) * 0.316;
            c += (texture2D(tColor, vUv + uDir * 3.231).rgb + texture2D(tColor, vUv - uDir * 3.231).rgb) * 0.07;
            gl_FragColor = vec4(c, 1.0);
          }`,
      }),
    );

    this.grade = new FullScreenQuad(
      new THREE.ShaderMaterial({
        uniforms: { tColor: { value: this.compRT.texture }, tBloom: { value: this.brightRT.texture }, uWarm: { value: 1 } },
        vertexShader: quadVertex,
        fragmentShader: /* glsl */ `
          #include <common>
          uniform sampler2D tColor, tBloom;
          uniform float uWarm;
          varying vec2 vUv;
          void main() {
            vec3 c = texture2D(tColor, vUv).rgb + texture2D(tBloom, vUv).rgb * 0.35;
            float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
            c = max(mix(vec3(l), c, 1.08), 0.0); // a touch more color
            c = pow(c / 0.22, vec3(1.07)) * 0.22; // ...and contrast
            // Warm in the light, a little cool in the shade (a summer morning).
            c *= mix(vec3(1.0), mix(vec3(0.95, 0.98, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.0, 0.8, l)), uWarm);
            // Bright things roll off softly instead of clipping.
            c = c / (1.0 + max(c - 0.82, 0.0) * 0.9);
            vec2 q = vUv - 0.5;
            c *= 1.0 - dot(q, q) * 0.45;
            gl_FragColor = vec4(c, 1.0);
            #include <colorspace_fragment>
          }`,
      }),
    );
    this.frame = 0;
  }

  setSize() {
    const r = this.game.renderer;
    r.getDrawingBufferSize(this.size);
    const { x: w, y: h } = this.size;
    this.sceneRT.setSize(w, h);
    this.volRT.setSize(Math.ceil(w / 2), Math.ceil(h / 2));
    this.compRT.setSize(w, h);
    this.brightRT.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
    this.blurRT.setSize(Math.ceil(w / 4), Math.ceil(h / 4));
  }

  render() {
    const { game } = this;
    const r = game.renderer;
    const cam = game.camera;
    const now = r.getDrawingBufferSize(new THREE.Vector2());
    if (!now.equals(this.size)) this.setSize();

    r.setRenderTarget(this.sceneRT);
    r.render(game.scene, cam);

    // Sunbeams (only in the open air, where there's a sun with a shadow map).
    const sun = game.lighting?.sun;
    const mode = game.underwater?.mode ?? 'normal';
    const shadow = sun?.shadow?.map?.depthTexture;
    const on = mode === 'normal' && shadow;
    const comp = this.comp.material.uniforms;
    comp.uOn.value = on ? 1 : 0;
    if (on) {
      const u = this.vol.material.uniforms;
      u.tShadow.value = shadow;
      u.uShadowMatrix.value.copy(sun.shadow.matrix);
      u.uInvProj.value.copy(cam.projectionMatrixInverse);
      u.uCamWorld.value.copy(cam.matrixWorld);
      u.uCamPos.value.copy(cam.position);
      u.uSunDir.value.copy(sun.position).sub(sun.target.position).normalize();
      u.uSunColor.value.copy(sun.color).multiplyScalar(sun.intensity * 0.36);
      u.uAmbient.value.copy(game.lighting.hemi.color).multiplyScalar(game.lighting.hemi.intensity * 0.5);
      u.uGroundY.value = game.player ? game.player.object3d.position.y : 0;
      const daylight = game.dayNight?.daylight ?? 1;
      u.uDensity.value = (0.55 + 0.45 * daylight) * (game.foliage?.onFire ? 0.5 : 1);
      u.uFrame.value = this.frame++ % 64;
      r.setRenderTarget(this.volRT);
      this.vol.render(r);
      comp.uTexel.value.set(1 / this.volRT.width, 1 / this.volRT.height);
    }
    r.setRenderTarget(this.compRT);
    this.comp.render(r);
    this.bright.material.uniforms.uTexel.value.set(1 / this.compRT.width, 1 / this.compRT.height);
    r.setRenderTarget(this.brightRT);
    this.bright.render(r);
    const blur = this.blur.material.uniforms;
    for (const [from, to, dx, dy] of [[this.brightRT, this.blurRT, 1, 0], [this.blurRT, this.brightRT, 0, 1]]) {
      blur.tColor.value = from.texture;
      blur.uDir.value.set(dx / from.width, dy / from.height);
      r.setRenderTarget(to);
      this.blur.render(r);
    }
    this.grade.material.uniforms.uWarm.value = mode === 'normal' ? game.dayNight?.daylight ?? 1 : 0;
    r.setRenderTarget(null);
    this.grade.render(r);
  }
}
