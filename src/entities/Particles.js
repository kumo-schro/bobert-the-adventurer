import * as THREE from 'three';
import { Entity } from '../core/Entity.js';

const MAX = 600;
const GRAVITY = 20;

const _matrix = new THREE.Matrix4();
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _color = new THREE.Color();

/**
 * Little flying voxel bits for hits, explosions, sparkles and coins. Lives at game.particles.
 *
 *   game.particles.burst(position, { count: 20, colors: ['#ff0', '#fff'], speed: 6 });
 */
export class Particles extends Entity {
  constructor() {
    super();
    const material = new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.15 });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), material, MAX);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false;
    this.mesh.visible = false;
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < MAX; i++) this.mesh.setColorAt(i, _color.set('#ffffff'));
    this.mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    this.mesh.count = 0;
    this.object3d.add(this.mesh);
    this.list = [];
    this.free = []; // reused between showers, bounded by MAX
  }

  onAdd(game) {
    game.particles = this;
    this.game = game;
  }

  burst(position, { count = 12, colors = ['#ffffff'], speed = 5, size = 0.2, life = 1, up = 1, gravity = GRAVITY } = {}) {
    // One ground query per shower, including on a hill or a cloud. Bubbles can rise freely.
    const { x, z } = position;
    const floor = gravity > 0 && this.game.isWalkable(x, z) ? this.game.heightAt(x, z) : -Infinity;
    for (let i = 0; i < count && this.list.length < MAX; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spread = speed * (0.4 + Math.random() * 0.6);
      const p = this.free.pop() ?? {
        pos: new THREE.Vector3(), vel: new THREE.Vector3(), spin: new THREE.Euler(), color: new THREE.Color(),
      };
      p.pos.copy(position);
      p.vel.set(Math.cos(angle) * spread, (0.5 + Math.random()) * speed * up, Math.sin(angle) * spread);
      p.spin.set(Math.random() * 3, Math.random() * 3, 0);
      p.size = size * (0.7 + Math.random() * 0.6);
      p.life = life * (0.7 + Math.random() * 0.6);
      p.color.set(colors[Math.floor(Math.random() * colors.length)]);
      p.gravity = gravity;
      p.floor = floor;
      this.list.push(p);
    }
  }

  update(dt) {
    if (!this.list.length) return;
    // Colors stay put until a new spark arrives or a gap needs filling.
    let colorsChanged = this.list.length !== this.mesh.count;
    let n = 0;
    for (const p of this.list) {
      if ((p.life -= dt) <= 0) {
        this.free.push(p);
        colorsChanged = true;
        continue;
      }
      this.list[n] = p;
      p.vel.y -= p.gravity * dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < p.floor + p.size / 2) {
        p.pos.y = p.floor + p.size / 2;
        p.vel.y *= -0.4;
        p.vel.x *= 0.7;
        p.vel.z *= 0.7;
      }
      p.spin.x += dt * 5;
      p.spin.y += dt * 4;

      const s = p.size * Math.min(1, p.life / 0.3); // shrink away at the end
      _matrix.compose(p.pos, _quat.setFromEuler(p.spin), _scale.set(s, s, s));
      this.mesh.setMatrixAt(n, _matrix);
      if (colorsChanged) this.mesh.setColorAt(n, p.color);
      n++;
    }
    this.list.length = this.mesh.count = n;
    this.mesh.visible = n > 0;
    if (!n) return;
    upload(this.mesh.instanceMatrix, n);
    if (colorsChanged) upload(this.mesh.instanceColor, n);
  }
}

function upload(buffer, n) {
  buffer.clearUpdateRanges();
  buffer.addUpdateRange(0, n * buffer.itemSize);
  buffer.needsUpdate = true;
}
