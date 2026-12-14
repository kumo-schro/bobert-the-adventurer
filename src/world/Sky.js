import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { SKY, FOG } from '../config.js';
import { horizonMap } from './horizon.js';

/**
 * Panorama with separate paths for the sun and moon, drifting clouds and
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
        panorama: { value: horizonMap() },
        skyTime: { value: 0 },
        aurora: { value: 0 },
        overcast: { value: 0 },
        topColor: { value: new THREE.Color(SKY.top) },
        middleColor: { value: new THREE.Color(SKY.middle) },
        horizonColor: { value: new THREE.Color(SKY.horizon) },
        sunColor: { value: new THREE.Color(SKY.sun) },
        sunDirection: { value: SKY.sunDirection.clone() },
        moonDirection: { value: SKY.sunDirection.clone().negate() },
        daylight: { value: 1 },
        gold: { value: 0 },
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
        uniform float skyTime, aurora, overcast, daylight, gold;
        uniform sampler2D panorama;
        uniform vec3 moonDirection;
        uniform vec3 topColor;
        uniform vec3 middleColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDirection;
        varying vec3 vDir;

        void main() {
          vec3 dir = normalize(vDir);
          float h = dir.y;

          float a = atan(dir.x, dir.z);
          float longitude = a * .159155;
          float bright = 1. - overcast;
          float warmth = gold * bright;
          float face = max(dot(dir, sunDirection), 0.);
          float low = pow(face, 5.);
          vec3 glow = mix(vec3(1.,.31,.11), vec3(1.,.58,.19), low);
          vec3 band = mix(horizonColor, glow, warmth * (.3 + .7 * low));
          vec3 mid = mix(middleColor, vec3(.83,.19,.29), warmth * (.35 + .45 * low));
          vec3 col = mix(band, mid, smoothstep(.0,.26,h));
          col = mix(col, topColor, smoothstep(.15,.74,h));
          if (h < 0.) col = horizonColor;

          // A hot core, a peach aureole and the much cooler, pitted lunar disc.
          float solar = distance(dir, sunDirection);
          float lunar = distance(dir, moonDirection);
          float day = smoothstep(-.065,.08,sunDirection.y);
          col += bright * day * mix(vec3(.5,.52,.4), glow, gold) * (.24 * low + .62 * exp(-9. * solar));
          col = mix(col, vec3(1.7,1.46,.96), (1. - smoothstep(.058,.061,solar)) * bright);
          if (lunar < .48) {
            vec3 right = normalize(cross(moonDirection, vec3(0.,1.,0.)));
            vec2 pos = vec2(dot(dir, right), dot(dir, cross(right, moonDirection)));
            pos = floor(pos * 220.) / 220.;
            float crater = min(length(pos - vec2(.02,.01)), length(pos + vec2(.014,.026)));
            float rock = crater < .009 || length(pos - vec2(-.014,.012)) < .015 ? .74 : 1.;
            col += sunColor * bright * (.52 * exp(-11. * lunar));
            col = mix(col, sunColor * rock, (1. - smoothstep(.048,.051,lunar)) * bright);
          }
          if (aurora > 0. && h > 0.) {
            // Two moving bands with vertical rays. Integer frequencies meet at the seam.
            float edge = .095 + .04 * sin(a * 6. + skyTime * .32) + .025 * sin(a * 13. - skyTime * .24);
            float rays = .76 + .12 * sin(75. * a + skyTime) + .12 * sin(121. * a - skyTime);
            float veil = smoothstep(edge - .025, edge, h) * (1. - smoothstep(edge, edge + .27, h));
            float high = smoothstep(edge + .04, edge + .08, h) * (1. - smoothstep(edge + .08, edge + .45, h));
            col += aurora * rays * (vec3(.04, .88, .49) * veil + vec3(.29, .11, .53) * high);
          }

          if (h > 0. && h < .53) {
            float v = h * 1.91;
            float back = texture2D(panorama, vec2(longitude + skyTime * .00039, v)).a;
            float front = texture2D(panorama, vec2(longitude + skyTime * .00082, v)).b;
            float ink = front > 0. ? front : back;
            vec3 shade = mix(middleColor * .6, vec3(.37,.35,.64), warmth);
            vec3 rim = mix(vec3(.21,.31,.57), vec3(1.), daylight);
            rim = mix(rim, mix(vec3(1.,.46,.25), vec3(1.35,.9,.36), low), warmth);
            vec3 cloud = mix(shade, rim, ink) + vec3(.3,.22,.13) * low * bright;
            float cover = (front > 0. ? .81 : .5) * smoothstep(.06,.16,h) * (1. - smoothstep(.44,.53,h));
            col = mix(col, cloud, step(.01,ink) * cover * (1. - .62 * overcast));
            // The distant range and the pine headlands sit behind every
            // navigable coast. Horizontal parallax is continuous at the seam.
            float side = dot(cameraPosition.xz, vec2(dir.z, -dir.x));
            float rock = texture2D(panorama, vec2(longitude + side * .000028, v)).r;
            float pine = texture2D(panorama, vec2(longitude + side * .000059, v)).g;
            vec3 violet = mix(vec3(.036,.038,.13), vec3(.14,.31,.56), daylight);
            violet = mix(violet, vec3(.206,.085,.255), warmth);
            vec3 mist = mix(horizonColor, middleColor, .3);
            vec3 stone = mix(violet, mist, .32 + rock * .59);
            vec3 snow = mix(vec3(.2,.3,.51), vec3(.92,.98,1.), daylight);
            snow = mix(snow, vec3(1.,.65,.47), warmth);
            stone = mix(stone, snow, smoothstep(.54,.99,rock));
            vec3 trees = mix(violet * vec3(.46,.76,.65), mist, .08 + .21 * pine);
            vec3 land = mix(stone, trees, step(.01,pine));
            float veil = .65 * (1. - smoothstep(.0,.073,h)) + .57 * overcast;
            land = mix(land, mist, min(1., veil)) + glow * low * .16 * warmth;
            col = mix(col, land, step(.01,max(rock,pine)) * smoothstep(.0,.008,h));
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
    dome.renderOrder = 1000; // skip pixels already covered by opaque terrain
    this.object3d.add(dome);
    this.buildStars();
  }

  buildStars() {
    const positions = [];
    for (let i = 0; i < 700; i++) {
      // Random points on the upper half of a big sphere.
      const y = 0.19 + Math.random() * 0.81;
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
