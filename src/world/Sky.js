import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { SKY, FOG } from '../config.js';
import { GLOW } from '../core/glow.js';

/**
 * Gradient sky dome with a chunky square "voxel" sun (it turns into a pale moon at night) and
 * stars that come out after dark. Also sets up scene fog. Lives at game.sky; DayNight changes
 * its colors through `uniforms` and `stars`.
 */
export class Sky extends Entity {
  constructor() {
    super();
    const material = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(SKY.top) },
        middleColor: { value: new THREE.Color(SKY.middle) },
        horizonColor: { value: new THREE.Color(SKY.horizon) },
        sunColor: { value: new THREE.Color(SKY.sun) },
        sunDirection: { value: SKY.sunDirection.clone() },
        aurora: GLOW.night, // the northern lights come out at night
        time: GLOW.time,
        sunGlow: { value: new THREE.Color('#ffb070') }, // the warm glow around the sun (strong at sunset)
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          // The colors are worked out as if the sky were a dome of radius 1800 centered on the
          // middle of the world (as it used to be), so the sky looks the same everywhere it did.
          vec3 look = normalize(position);
          float b = dot(cameraPosition, look);
          float t = -b + sqrt(max(b * b - dot(cameraPosition, cameraPosition) + 1800.0 * 1800.0, 0.0));
          vDir = normalize(cameraPosition + look * t);
          // Centered on the camera and pushed to the very back (depth 1), so the sky is always
          // there behind everything, however short the camera's far plane is.
          gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0);
          gl_Position.z = gl_Position.w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 topColor;
        uniform vec3 middleColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        uniform vec3 sunGlow;
        uniform float aurora;
        uniform float time;
        varying vec3 vDir;

        // Aurora curtains (after nimitz's "Auroras", made gentler and slower).
        mat2 rot2(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }
        float tri(float x) { return clamp(abs(fract(x) - 0.5), 0.01, 0.49); }
        vec2 tri2(vec2 p) { return vec2(tri(p.x) + tri(p.y), tri(p.y + tri(p.x))); }
        float triNoise2d(vec2 p, float t) {
          float z = 1.8, z2 = 2.5, rz = 0.0;
          p *= rot2(p.x * 0.06);
          vec2 bp = p;
          for (float i = 0.0; i < 5.0; i++) {
            vec2 dg = tri2(bp * 1.85) * 0.75;
            dg *= rot2(t);
            p -= dg / z2;
            bp *= 1.3; z2 *= 0.45; z *= 0.42;
            p *= 1.21 + (rz - 1.0) * 0.02;
            rz += tri(p.x + tri(p.y)) * z;
            p *= -mat2(0.95534, 0.29552, -0.29552, 0.95534);
          }
          return clamp(1.0 / pow(rz * 29.0, 1.3), 0.0, 0.55);
        }
        float hash13(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        vec3 auroraColor(vec3 rd) {
          vec3 col = vec3(0.0), avg = vec3(0.0);
          float t = time * 0.03;
          for (float i = 0.0; i < 26.0; i++) {
            float of = 0.006 * hash13(vec3(gl_FragCoord.xy, i)) * smoothstep(0.0, 15.0, i);
            float pt = ((0.8 + pow(i * 1.5, 1.4) * 0.002)) / (rd.y * 2.0 + 0.4) - of;
            vec3 bpos = vec3(0.0, 0.0, -6.5) + pt * rd;
            float rzt = triNoise2d(bpos.zx + vec2(t * 2.0, t), 0.3 + sin(t * 3.0) * 0.05);
            vec3 c2 = (sin(1.0 - vec3(2.15, -0.5, 1.2) + i * 0.065) * 0.5 + 0.5) * rzt;
            avg = mix(avg, c2, 0.5);
            col += avg * exp2(-i * 0.1 - 2.5) * smoothstep(0.0, 5.0, i);
          }
          return col * 2.4 * clamp(rd.y * 12.0 + 0.2, 0.0, 1.0);
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;

          vec3 col = mix(horizonColor, middleColor, smoothstep(0.0, 0.18, h));
          col = mix(col, topColor, smoothstep(0.15, 0.8, h));
          // Below the horizon just keep the horizon color (hidden by water anyway).
          col = mix(horizonColor, col, step(0.0, h));

          // Square sun: project onto a plane facing the sun and use the max-norm.
          vec3 sd = normalize(sunDirection);
          vec3 right = normalize(cross(sd, vec3(0.0, 1.0, 0.0)));
          vec3 up = cross(right, sd);
          float facing = dot(dir, sd);
          vec2 p = vec2(dot(dir, right), dot(dir, up)) / max(facing, 0.0001);
          float box = max(abs(p.x), abs(p.y));
          float sun = step(0.0, facing) * (1.0 - step(0.06, box));
          float halo = step(0.0, facing) * (1.0 - step(0.09, box)) * 0.35;
          float glow = pow(max(facing, 0.0), 12.0) * 0.35;
          // A wide warm glow around the sun, and along the horizon beneath it.
          float wide = pow(max(facing, 0.0), 3.0);
          col += sunGlow * (wide * 0.35 + wide * exp(-max(h, 0.0) * 9.0) * 0.6);

          col += sunColor * glow;
          col = mix(col, sunColor * (1.0 + sun * 1.8), max(sun, halo)); // the sun itself is bright enough to bloom

          // Northern lights, mostly away from the moon.
          if (aurora > 0.01 && h > 0.0) {
            vec3 a = auroraColor(vec3(dir.x, max(h, 0.02), dir.z));
            col += a * vec3(0.7, 1.0, 0.9) * aurora * smoothstep(0.0, 0.12, h) * (1.0 - wide * 0.7);
          }

          gl_FragColor = vec4(col, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }
      `,
    });

    this.uniforms = material.uniforms;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 16), material); // (its size only matters for clicks: see Suggestions)
    dome.frustumCulled = false; // it follows the camera (in the shader)
    dome.renderOrder = -1; // drawn first, so everything else covers it
    this.object3d.add(dome);
    this.buildStars();
  }

  buildStars() {
    const count = 2400;
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    const colors = new Float32Array(count * 3);
    const tints = [new THREE.Color('#bfd4ff'), new THREE.Color('#ffffff'), new THREE.Color('#ffe2b8'), new THREE.Color('#c8b8ff')];
    for (let i = 0; i < count; i++) {
      // Random points on the upper half of a big sphere.
      const y = 0.04 + Math.random() * 0.96;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      positions.set([Math.cos(a) * r * 1700, y * 1700, Math.sin(a) * r * 1700], i * 3);
      const big = Math.pow(Math.random(), 6);
      sizes[i] = 1.4 + big * 3.2;
      const c = tints[Math.floor(Math.random() * tints.length)];
      const b = 0.5 + Math.random() * 0.8 + big * 2.5;
      colors.set([c.r * b, c.g * b, c.b * b], i * 3);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('size', new THREE.BufferAttribute(sizes, 1));
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    // Like the sky dome: around the camera, at the very back, so they only show where the sky does.
    // They twinkle, and the brightest ones are bright enough to bloom.
    const material = new THREE.ShaderMaterial({
      uniforms: { opacity: { value: 0 }, time: GLOW.time, pixelRatio: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float size;
        attribute vec3 color;
        uniform float time;
        uniform float pixelRatio;
        varying vec3 vColor;
        void main() {
          float twinkle = 0.65 + 0.35 * sin(time * (1.5 + fract(position.x * 0.13) * 3.0) + position.z);
          vColor = color * twinkle * smoothstep(0.0, 120.0, position.y);
          vec4 mvPosition = viewMatrix * vec4(cameraPosition + position, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          gl_Position.z = gl_Position.w;
          gl_PointSize = size * pixelRatio;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float opacity;
        varying vec3 vColor;
        void main() {
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.1, length(d));
          gl_FragColor = vec4(vColor * a * opacity, 1.0);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    // (DayNight sets stars.material.opacity, as it did for the old stars.)
    Object.defineProperty(material, 'opacity', {
      get: () => material.uniforms.opacity.value,
      set: (v) => (material.uniforms.opacity.value = v),
    });
    this.stars = new THREE.Points(geometry, material);
    this.stars.frustumCulled = false;
    this.stars.onBeforeRender = (renderer) => (material.uniforms.pixelRatio.value = renderer.getPixelRatio());
    this.object3d.add(this.stars);
  }

  onAdd(game) {
    game.scene.fog = new THREE.Fog(SKY.horizon, FOG.near, FOG.far);
    game.sky = this;
  }
}
