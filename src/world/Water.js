import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { FOG, SKY } from '../config.js';
import { GLOW } from '../core/glow.js';

/**
 * A calm sea that gently bobs. It follows the camera, so it reaches the horizon wherever you are,
 * even at Tulane or Amberfall far across the sea.
 *
 * It ripples and mirrors the world: the sky (with the sun's sparkle, or the aurora and the moon),
 * and the island itself, found by tracing the reflection through the last frame's picture (see
 * core/PostFX.js: a cheap trick, so what's off screen reflects only the sky). It's clear turquoise
 * where it's shallow, with a line of foam along the shore; at night it turns into a dark mirror
 * with glowing plankton sparkling in it and glowing ripples along the coast.
 */
export class Water extends Entity {
  constructor() {
    super();
    const material = new THREE.ShaderMaterial({
      uniforms: THREE.UniformsUtils.merge([
        THREE.UniformsLib.fog,
        {
          history: { value: null },
          historyViewProjection: { value: new THREE.Matrix4() },
          historyReady: { value: 0 },
          topColor: { value: new THREE.Color(SKY.top) },
          middleColor: { value: new THREE.Color(SKY.middle) },
          horizonColor: { value: new THREE.Color(SKY.horizon) },
          sunColor: { value: new THREE.Color(SKY.sun) },
          sunDirection: { value: SKY.sunDirection.clone() },
          daylight: { value: 1 },
        },
      ]),
      vertexShader: /* glsl */ `
        #include <fog_pars_vertex>
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          vec4 mvPosition = viewMatrix * world;
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }
      `,
      fragmentShader: /* glsl */ `
        #include <common>
        #include <fog_pars_fragment>
        uniform sampler2D history;
        uniform mat4 historyViewProjection;
        uniform float historyReady;
        uniform vec3 topColor;
        uniform vec3 middleColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        uniform float daylight;
        uniform float glowNight;
        uniform float glowTime;
        varying vec3 vWorld;

        float wHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

        // Where a point is in the last frame's picture: uv, and its distance from the camera.
        vec3 project(vec3 p) {
          vec4 c = historyViewProjection * vec4(p, 1.0);
          return vec3(c.xy / max(c.w, 1e-4) * 0.5 + 0.5, c.w);
        }
        float onScreen(vec2 uv) {
          vec2 e = smoothstep(vec2(0.0), vec2(0.08), uv) * (1.0 - smoothstep(vec2(0.92), vec2(1.0), uv));
          return e.x * e.y;
        }
        vec3 skyColor(vec3 r) {
          float h = max(r.y, 0.0) + 0.08 * daylight; // (a little higher: less of the pale horizon)
          vec3 c = mix(horizonColor, middleColor, smoothstep(0.0, 0.18, h));
          c = mix(c, topColor, smoothstep(0.15, 0.8, h));
          // (the aurora, roughly, for reflections of sky that's off screen)
          c += vec3(0.05, 0.4, 0.3) * glowNight * smoothstep(0.1, 0.5, h) * (0.6 + 0.4 * sin(r.x * 6.0 + glowTime * 0.1));
          return c;
        }

        void main() {
          vec3 toCamera = cameraPosition - vWorld;
          float dist = length(toCamera);
          vec3 V = toCamera / dist;
          if (!gl_FrontFacing) {
            // Seen from under the sea: the bright surface above.
            gl_FragColor = vec4(mix(vec3(0.15, 0.55, 0.7), vec3(0.02, 0.06, 0.12), 1.0 - daylight), 0.7);
            #include <fog_fragment>
            return;
          }

          // Ripples, calmer in the distance (so they don't flicker).
          float calm = 1.0 - smoothstep(25.0, 140.0, dist);
          vec2 p = vWorld.xz;
          float t = glowTime;
          vec2 n = vec2(0.0);
          n += vec2(cos(p.x * 0.55 + p.y * 0.25 + t * 0.9), cos(p.y * 0.6 - p.x * 0.2 + t * 0.8)) * 0.5;
          n += vec2(cos(p.x * 1.4 - p.y * 1.1 + t * 1.6 + 1.0), cos(p.y * 1.3 + p.x * 0.9 - t * 1.4 + 2.0)) * 0.25;
          n += vec2(cos(p.x * 3.1 + p.y * 2.3 - t * 2.3), cos(p.y * 2.9 - p.x * 2.6 + t * 2.1)) * 0.12 * calm;
          vec3 N = normalize(vec3(n.x * 0.07 * (0.35 + 0.65 * calm), 1.0, n.y * 0.07 * (0.35 + 0.65 * calm)));

          float cosV = max(dot(V, N), 0.0);
          float fresnel = 0.03 + 0.97 * pow(1.0 - cosV, 5.0);
          vec3 R = reflect(-V, N);
          R.y = abs(R.y);

          // How deep the water is here (from the last frame, which doesn't have the sea in it).
          vec3 here = project(vWorld);
          float depth = 50.0;
          if (historyReady > 0.5 && here.z > 0.0 && all(greaterThan(here.xy, vec2(0.0))) && all(lessThan(here.xy, vec2(1.0)))) {
            float behind = texture2D(history, here.xy).a;
            depth = max(behind - here.z, 0.0) * max(V.y, 0.15);
          }
          float shallow = 1.0 - smoothstep(0.0, 1.6, depth);

          // What the water mirrors: the island and things on it (traced through the last frame)...
          vec3 reflection = skyColor(R);
          float found = 0.0;
          if (historyReady > 0.5) {
            vec3 ray = vWorld + R * 0.15;
            float stepLength = 0.35 + dist * 0.01;
            vec3 hit = vec3(0.0);
            for (int i = 0; i < 18; i++) {
              ray += R * stepLength;
              vec3 s = project(ray);
              if (s.z <= 0.0 || s.x < 0.0 || s.x > 1.0 || s.y < 0.0 || s.y > 1.0) break;
              vec4 h = texture2D(history, s.xy);
              if (s.z > h.a && s.z - h.a < stepLength * 2.0 + 0.4) {
                hit = h.rgb;
                found = onScreen(s.xy);
                break;
              }
              stepLength *= 1.22;
            }
            if (found > 0.0) reflection = mix(reflection, hit, found);
            else {
              // ...or the sky, as it was drawn (stars and aurora too), if it's on screen.
              vec4 far = historyViewProjection * vec4(R, 0.0);
              if (far.w > 0.0) {
                vec2 uv = far.xy / far.w * 0.5 + 0.5;
                if (all(greaterThan(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
                  vec4 h = texture2D(history, uv);
                  if (h.a > 50000.0) reflection = mix(reflection, h.rgb, onScreen(uv));
                }
              }
            }
          }

          // The water itself: turquoise by day, deep blue at night, lighter where shallow.
          vec3 deepDay = vec3(0.02, 0.33, 0.52);
          vec3 shallowDay = vec3(0.12, 0.72, 0.8);
          vec3 deepNight = vec3(0.004, 0.012, 0.035);
          vec3 shallowNight = vec3(0.01, 0.06, 0.09);
          vec3 body = mix(mix(deepNight, deepDay, daylight), mix(shallowNight, shallowDay, daylight), shallow);
          body *= 0.86 + 0.28 * (0.5 + 0.5 * (n.x * 0.6 + n.y * 0.4)) * (0.3 + 0.7 * calm); // gentle waves of light and shade
          float mirror = mix(0.45, 1.0, glowNight) * fresnel;
          vec3 color = mix(body, reflection, clamp(mirror + 0.18 * glowNight, 0.0, 1.0));

          // The sun's (or moon's) sparkle on the ripples: bright enough to bloom. (Its own, bumpier
          // ripples, so it glitters rather than making one big blob.)
          vec2 g = vec2(cos(p.x * 2.7 + p.y * 1.9 + t * 2.4) + cos(p.x * 5.3 - p.y * 4.1 - t * 3.1) * 0.6, cos(p.y * 2.3 - p.x * 1.6 - t * 2.2) + cos(p.y * 6.1 + p.x * 3.7 + t * 2.7) * 0.6);
          vec3 Ng = normalize(N + vec3(g.x, 0.0, g.y) * 0.09 * calm);
          float spec = pow(max(dot(reflect(-V, Ng), normalize(sunDirection)), 0.0), 600.0);
          color += sunColor * spec * mix(2.0, 9.0, daylight);

          // Foam along the shore (glowing at night), and glowing plankton.
          float wave = sin(depth * 9.0 - t * 1.6 + n.x * 1.5);
          float foam = (1.0 - smoothstep(0.05, 0.35, depth)) * (0.65 + 0.35 * wave) + smoothstep(0.88, 1.0, wave) * (1.0 - smoothstep(0.3, 1.2, depth)) * 0.6;
          vec3 glowColor = mix(vec3(0.1, 0.9, 1.0), vec3(0.4, 1.0, 0.7), 0.5 + 0.5 * sin(p.x * 0.2 + t * 0.2));
          color += mix(vec3(0.85, 0.95, 1.0) * daylight * 0.8, glowColor * 1.8, glowNight) * foam;
          vec2 cell = floor(p * 2.5);
          float s = wHash(cell);
          vec2 f = fract(p * 2.5) - 0.5 + (vec2(wHash(cell + 7.0), wHash(cell + 3.0)) - 0.5) * 0.6;
          float blink = 0.5 + 0.5 * sin(t * (1.0 + s * 3.0) + s * 50.0);
          float near = 1.0 - smoothstep(20.0, 60.0, dist);
          color += vec3(0.3, 0.9, 1.0) * smoothstep(0.09, 0.0, length(f)) * step(0.975 - shallow * 0.04, s) * 2.5 * blink * near * glowNight;

          float alpha = mix(0.9, mix(0.5, 0.75, 1.0 - daylight), shallow);
          alpha = max(alpha, max(found * fresnel, foam * 0.8));
          gl_FragColor = vec4(color, alpha);
          #include <fog_fragment>
        }
      `,
      transparent: true,
      depthWrite: false, // (so the last frame's picture knows how deep the sea is: see above)
      fog: true,
    });
    material.uniforms.glowNight = GLOW.night;
    material.uniforms.glowTime = GLOW.time;
    this.material = material;
    this.mesh = new THREE.Mesh(new THREE.CircleGeometry(FOG.far + 150, 64), material);
    this.mesh.rotation.x = -Math.PI / 2;
    this.mesh.onBeforeRender = () => this.syncHistory();
    this.object3d.add(this.mesh);
  }

  onAdd(game) {
    // Share the sky's colors, so the sea always mirrors the sky as it is now.
    const sky = game.sky?.uniforms;
    if (sky) for (const k of ['topColor', 'middleColor', 'horizonColor', 'sunColor', 'sunDirection']) this.material.uniforms[k] = sky[k];
  }

  update(_dt, game) {
    this.mesh.position.y = -0.4 + Math.sin(game.elapsed * 0.8) * 0.06;
    this.mesh.position.x = game.camera.position.x;
    this.mesh.position.z = game.camera.position.z;

    this.material.uniforms.daylight.value = game.dayNight?.daylight ?? 1;
    if (game.postfx) game.postfx.wantHistory = this.object3d.visible;
    this.game = game;
  }

  /** Just before it's drawn: the last frame's picture, for the reflections. */
  syncHistory() {
    const fx = this.game?.postfx;
    const u = this.material.uniforms;
    if (!fx) return;
    u.history.value = fx.history.texture;
    u.historyViewProjection.value.copy(fx.history.viewProjection);
    u.historyReady.value = fx.history.ready ? 1 : 0;
  }
}
