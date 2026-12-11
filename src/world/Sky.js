import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { SKY, FOG } from '../config.js';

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
        skyTime: { value: 0 },
        aurora: { value: 0 },
        overcast: { value: 0 },
        topColor: { value: new THREE.Color(SKY.top) },
        middleColor: { value: new THREE.Color(SKY.middle) },
        horizonColor: { value: new THREE.Color(SKY.horizon) },
        sunColor: { value: new THREE.Color(SKY.sun) },
        sunDirection: { value: SKY.sunDirection.clone() },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          // Centered on the camera and pushed to the very back (depth 1), so the sky is always
          // there behind everything, however short the camera's far plane is.
          gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position, 1.0);
          gl_Position.z = gl_Position.w;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float skyTime, aurora, overcast;
        uniform vec3 topColor;
        uniform vec3 middleColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        varying vec3 vDir;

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

          col += sunColor * glow * (1. - overcast);
          col = mix(col, sunColor, max(sun, halo) * (1. - overcast));
          if (aurora > 0. && h > 0.) {
            // Two moving bands with vertical rays. Integer frequencies meet at the seam.
            float a = atan(dir.x, dir.z);
            float edge = .095 + .04 * sin(a * 6. + skyTime * .32) + .025 * sin(a * 13. - skyTime * .24);
            float rays = .76 + .12 * sin(75. * a + skyTime) + .12 * sin(121. * a - skyTime);
            float veil = smoothstep(edge - .025, edge, h) * (1. - smoothstep(edge, edge + .27, h));
            float high = smoothstep(edge + .04, edge + .08, h) * (1. - smoothstep(edge + .08, edge + .45, h));
            col += aurora * rays * (vec3(.04, .88, .49) * veil + vec3(.29, .11, .53) * high);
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
