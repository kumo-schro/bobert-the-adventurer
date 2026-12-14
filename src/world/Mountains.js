import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createRng } from '../utils/random.js';
import { SEED } from '../config.js';

// Above the distant ridges float fragments of the old landscape. A single
// batch of miniature voxels, including the falling streams and little lights.
export class Mountains extends Entity {
  onAdd(game) {
    const b = new VoxelBuilder(), rng = createRng(SEED + 7);
    const rocks = ['#504475', '#584777', '#64588e', '#706598', '#514279'];
    const leaves = ['#d04a7e', '#fa779b', '#ffabb0'];
    const moss = ['#579982', '#89bd75', '#afd977'];
    const spires = [
      // Bearing, altitude, scale, crown
      [2.08, 58, 1.1, 'tree'], [-1.94, 65, 1.32, 'tower'],
      [-.32, 57, .85, 'tree'], [.61, 77, 1.12, 'tower'], [3.03, 88, .77, 'pine'],
    ];
    for (const [a, y, s, crown] of spires) {
      const sin = Math.sin(a), cos = Math.cos(a);
      const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a);
      const box = (x, h, z, w, tall, d, color) => {
        const r = 350 + z * s;
        b.box(sin * r + cos * x * s, y + h * s, cos * r - sin * x * s, w * s, tall * s, d * s, color, rotation);
      };
      const crag = (x, h, w, size) => {
        const drop = size > 8 ? 4 : 2;
        for (let i = 0; i < size; i++) {
          const u = ((i + .5) / size - .5) * 2;
          const length = (1 - Math.abs(u)) * w * .37 + rng.range(1, drop * 2);
          const z = rng.range(-1, 1);
          const dx = x + u * w * .5, width = w / size, depth = w * (.46 - .19 * Math.abs(u));
          box(dx, h - length * .5, z, width, length, depth, rng.pick(rocks));
          box(dx, h - 1, z, width, rng.range(2, drop + 2), depth + .5, rng.pick(moss));
          if (rng.chance(.4)) box(dx, h - length - 3, z, width * .55, 2, 2, '#77648f');
        }
      };
      crag(0, 0, 39, 13);
      crag(32, -10, 11, 5);
      crag(-26, 6, 7, 4);
      // Two streams break into spray on the wind. The very tips dissolve
      // in the same haze that joins the mountains to the ocean.
      for (const [x, h, drop] of [[9, 0, 30], [32, -10, 16]]) {
        const z = x === 9 ? -10 : -4;
        box(x, h - drop / 2, z, 2.6, drop, 1.8, '#62eaff');
        for (let j = 0; j < 8; j++) box(x + rng.range(-2, 2), h - drop - rng.range(0, 9), z,
          1.2, rng.range(.8, 2.8), 1, '#62eaff');
      }
      if (crown === 'tower') {
        for (const [x, h, w] of [[-4, 18, 7], [3, 10, 5], [-10, 8, 4]]) {
          box(x, h * .5, 0, w, h, w, '#ffe8c7');
          for (let j = 0; j < 4; j++) box(x, h + j * 2, 0, w + 2 - j * 1.6, 2, w + 2 - j * 1.6, '#ab416b');
          box(x, h - 3, -w * .5, 1.6, 3, .5, '#ffc039');
          box(x, h + 9, 0, .7, 6, .7, '#46305c');
          box(x + 2, h + 11, 0, 4, 1.7, .6, '#fa5d76');
        }
      } else if (crown === 'tree') {
        box(-3, 5, 1, 4, 12, 4, '#462f56');
        for (let i = -2; i <= 2; i++) {
          const x = -3 + i * 5, h = 16 - 3 * Math.abs(i);
          box(x, h - 3, 1, 2, 6, 3, '#462f56');
          box((x - 3) * .5, h - 5, 1, Math.abs(x + 3) + 2, 2, 3, '#462f56');
          for (let j = 0; j < 3; j++)
            box(x, h + j * 2.7, rng.range(-2, 2), 9 - j * 1.5, 3.5, 12 - j * 2, leaves[j]);
        }
      }
      for (const x of [-15, 12, 15, ...(crown === 'pine' ? [-9, -5, 1, 4, 7] : [])]) {
        const h = rng.range(5, 13);
        for (let i = 0; i < 3; i++) box(x, h * (.18 + i * .31), 0, 5 - i * 1.7, h * .36, 5 - i * 1.7, '#286779');
      }
    }

    const u = game.sky.uniforms;
    const material = new THREE.ShaderMaterial({
      uniforms: { horizon: u.horizonColor, day: u.daylight, gold: u.gold, cloud: u.overcast, t: u.skyTime, sun: u.sunDirection },
      vertexShader: /* glsl */ `
        uniform float t, day;
        uniform vec3 sun;
        varying vec3 tint;
        varying float height, stream;
        void main() {
          vec3 p = (instanceMatrix * vec4(position, 1.)).xyz;
          vec3 n = normalize(mat3(instanceMatrix) * normal);
          float light = .6 + .52 * max(0.,dot(n,sun));
          tint = instanceColor * light * (.23 + day * .77);
          stream = step(.95,instanceColor.b);
          if (instanceColor.b < .1 && instanceColor.r > .99) tint = vec3(1.4,.68,.14);
          p.y += sin(t * .33) * .9;
          height = p.y;
          p -= cameraPosition * vec3(.07,.3,.07);
          gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * p, 1.);
          // Draw behind the real islands even on coasts with short view distances.
          gl_Position.z = gl_Position.w - .013 + gl_Position.w * .000018;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 horizon;
        uniform float t, day, gold, cloud;
        varying vec3 tint;
        varying float height, stream;
        void main() {
          vec3 col = tint;
          if (stream > .5) {
            float ripple = step(.76,fract(height * .13 + t * .62));
            col = vec3(.17,.78,1.) * (.45 + .4 * day + ripple * .48);
          }
          float veil = .26 + .48 * cloud + .55 * (1. - smoothstep(9.,45.,height));
          vec3 mist = mix(horizon, vec3(.65,.35,.54), gold * .46);
          gl_FragColor = vec4(mix(col, mist, min(1.,veil)), 1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    const peaks = b.build({ material, castShadow: false, receiveShadow: false });
    peaks.frustumCulled = false;
    peaks.raycast = () => {};
    this.object3d.add(peaks);
  }
}
