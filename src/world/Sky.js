import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { SKY, FOG } from '../config.js';
import { inkParams, inkPlace } from '../core/ComicInk.js';

/**
 * A comic sky dome: flat bands joined by halftone dots, an inked sun with rays (a moon at night) and
 * stars that come out after dark. Also sets up scene fog. Lives at game.sky; DayNight changes
 * its colors through `uniforms` and `stars`.
 */
export class Sky extends Entity {
  constructor() {
    super();
    const material = new THREE.ShaderMaterial({
      glslVersion: THREE.GLSL3,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        topColor: { value: new THREE.Color(SKY.top) },
        middleColor: { value: new THREE.Color(SKY.middle) },
        horizonColor: { value: new THREE.Color(SKY.horizon) },
        sunColor: { value: new THREE.Color(SKY.sun) },
        sunDirection: { value: SKY.sunDirection.clone() },
        inkParams: { value: inkParams },
        inkPlace: { value: inkPlace },
        inkColor: { value: new THREE.Color('#1c1238') },
      },
      vertexShader: /* glsl */ `
        out vec3 vDir;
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
      // A comic sky: flat bands of color joined by Ben-Day dots, a round inked sun with rays
      // (a moon at night). It also writes the ink pictures of the comic renderer (core/ComicInk.js).
      fragmentShader: /* glsl */ `
        precision highp float;
        layout(location = 0) out highp vec4 fragColor;
        layout(location = 1) out highp vec4 gInk;
        layout(location = 2) out highp vec4 gFlat;
        uniform vec3 topColor;
        uniform vec3 middleColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        uniform vec4 inkParams; // x pixel scale, y night, z time, w dusk
        uniform vec4 inkPlace; // x fire island
        uniform vec3 inkColor;
        in vec3 vDir;

        // Dots on a 45 degree grid, filling a (0..1) of the cell.
        float dots(vec2 px, float cell, float a) {
          vec2 q = mat2(0.7071, 0.7071, -0.7071, 0.7071) * px / cell;
          vec2 f = fract(q) - 0.5;
          float r = sqrt(clamp(a, 0.0, 1.0)) * 0.75;
          float aa = 0.8 / cell;
          return 1.0 - smoothstep(r - aa, r + aa, length(f));
        }

        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;
          vec2 px = gl_FragCoord.xy;
          float cell = 7.0 * inkParams.x;

          // Three flat bands; where they meet, dots of the next color grow until they take over.
          // Comic palettes: a hot orange-pink-violet sunset, and a smoky warm sky over the fire island.
          float dusk = inkParams.w;
          float fire = inkPlace.x * (1.0 - inkParams.y);
          vec3 hor = mix(horizonColor, vec3(1.0, 0.45, 0.12), dusk * 0.75);
          vec3 mid = mix(middleColor, vec3(0.95, 0.28, 0.36), dusk * 0.7);
          vec3 top = mix(topColor, vec3(0.16, 0.08, 0.5), dusk * 0.6);
          hor = mix(hor, vec3(1.0, 0.55, 0.25), fire * 0.7);
          mid = mix(mid, vec3(0.85, 0.32, 0.25), fire * 0.6);
          top = mix(top, vec3(0.3, 0.12, 0.3), fire * 0.6);
          vec3 col = hor;
          col = mix(col, mid, dots(px, cell, smoothstep(0.015, 0.11, h)));
          col = mix(col, top, dots(px + 3.0, cell, smoothstep(0.2, 0.42, h)));

          // The sun (or the moon): a round disc with an ink outline, and rays by day.
          vec3 sd = normalize(sunDirection);
          vec3 right = normalize(cross(sd, vec3(0.0, 1.0, 0.0)));
          vec3 up = cross(right, sd);
          float facing = dot(dir, sd);
          float ang = acos(clamp(facing, -1.0, 1.0));
          float px1 = max(fwidth(ang), 1e-5); // one pixel, in radians
          float night = inkParams.y;
          float R = 0.075;
          vec2 sp = vec2(dot(dir, right), dot(dir, up));
          float phi = atan(sp.y, sp.x);
          // Rays: alternating light wedges, fading out away from the sun.
          float wedge = step(0.5, fract(phi * 14.0 / 6.2831 + 0.25));
          float rayK = (1.0 - smoothstep(R, 0.75, ang)) * (1.0 - night) * step(0.0, facing);
          col = mix(col, mix(col, vec3(1.0, 0.97, 0.82), 0.5), wedge * rayK);
          // A soft halo ring of light just around the disc
          col = mix(col, mix(col, sunColor, 0.55), (1.0 - smoothstep(R * 1.45 - px1, R * 1.45 + px1, ang)) * step(0.0, facing));
          float disc = 1.0 - smoothstep(R - px1, R + px1, ang);
          // Disc shading: a lighter top-left, like a painted ball; the moon gets a crescent shadow.
          vec3 sunC = mix(sunColor * vec3(1.0, 0.86, 0.55), sunColor, smoothstep(-0.02, 0.05, sp.y - sp.x * 0.3));
          vec2 m = sp - vec2(0.03, 0.025);
          float crescent = (1.0 - smoothstep(R - px1, R + px1, length(m))) * night;
          sunC = mix(sunC, sunColor * vec3(0.62, 0.66, 0.9), crescent);
          col = mix(col, sunC, disc * step(0.0, facing));
          float ring = 1.0 - smoothstep(1.2 * inkParams.x, 2.2 * inkParams.x, abs(ang - R) / px1);
          col = mix(col, inkColor, ring * step(0.0, facing));

          // Below the horizon just keep the horizon color (hidden by the sea anyway).
          col = mix(hor, col, step(0.0, h));
          fragColor = vec4(col, 1.0);
          gInk = vec4(0.0);
          gFlat = vec4(0.0);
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
    const positions = [];
    for (let i = 0; i < 700; i++) {
      // Random points on the upper half of a big sphere.
      const y = 0.08 + Math.random() * 0.92;
      const a = Math.random() * Math.PI * 2;
      const r = Math.sqrt(1 - y * y);
      positions.push(Math.cos(a) * r * 1700, y * 1700, Math.sin(a) * r * 1700);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    const material = new THREE.PointsMaterial({ color: '#ffffff', size: 3, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    // Like the sky dome: around the camera, at the very back, so they only show where the sky does.
    material.onBeforeCompile = (shader) => {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <project_vertex>',
        `vec4 mvPosition = viewMatrix * vec4(cameraPosition + transformed, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_Position.z = gl_Position.w;`,
      );
    };
    this.stars = new THREE.Points(geometry, material);
    this.stars.frustumCulled = false;
    this.object3d.add(this.stars);
  }

  onAdd(game) {
    game.scene.fog = new THREE.Fog(SKY.horizon, FOG.near, FOG.far);
    game.sky = this;
  }
}
