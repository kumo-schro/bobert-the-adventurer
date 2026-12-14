import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createRng } from '../utils/random.js';
import { SEED } from '../config.js';

export const cloudMaterial = new THREE.MeshLambertMaterial({ emissive: '#ffffff', emissiveIntensity: 0.35 });
const WRAP = 380;

// A wheeling flock over the channel between Finn and the tower. One draw for
// the whole flock. Articulate the wings at both the shoulder and wrist.
function gulls() {
  const b = new VoxelBuilder();
  for (let i = 0; i < 7; i++) {
    b.box(0, 0, 0, .5, .4, 1.6, '#fef6e5');
    b.box(0, .17, .85, .35, .32, .5, '#ffbf55');
    for (const side of [-1, 1]) {
      b.box(.72 * side, 0, 0, 1.35, .21, .65, '#fff9e8');
      b.box(1.85 * side, 0, 0, 1.1, .18, .44, '#373c59');
    }
  }
  const mesh = b.build({ material: new THREE.MeshLambertMaterial(), castShadow: false, receiveShadow: false });
  mesh.userData.shapes = b.items.slice(0, 6);
  mesh.frustumCulled = false;
  mesh.raycast = () => {};
  return mesh;
}

const pose = new THREE.Object3D();
const body = new THREE.Matrix4();
function fly(mesh, t, scale) {
  const part = (i, x, y, z, angle = 0) => {
    const { sx, sy, sz } = shapes[i % 6];
    pose.position.set(x, y, z);
    pose.rotation.set(0, 0, angle);
    pose.scale.set(sx, sy, sz);
    pose.updateMatrix();
    mesh.setMatrixAt(i, pose.matrix.premultiply(body));
  };
  const shapes = mesh.userData.shapes;
  for (let i = 0; i < mesh.count / 6; i++) {
    const a = .118 * t - .117 * i, r = 31 + (i % 2 ? i : -i) * 2;
    pose.position.set(Math.cos(a) * r, 14 + 2.4 * Math.sin(t * .8 + i * 4), Math.sin(a) * 56);
    pose.rotation.set(0, Math.atan2(-r * Math.sin(a), 56 * Math.cos(a)), .32, 'YXZ');
    pose.scale.setScalar(scale * (.78 + .18 * (i % 2)));
    pose.updateMatrix();
    body.copy(pose.matrix);
    const k = i * 6, beat = Math.sin(t * 5 + i * 4) * Math.max(0, Math.cos(t * .8 + i));
    part(k, 0, 0, 0);
    part(k + 1, 0, .17, .85);
    const angle = .22 + .59 * beat, tip = -.36 + .54 * beat;
    for (const side of [-1, 1]) {
      const p = k + (side < 0 ? 2 : 4);
      part(p, side * .68 * Math.cos(angle), .68 * Math.sin(angle), 0, side * angle);
      part(p + 1, side * (1.35 * Math.cos(angle) + .54 * Math.cos(tip)),
        1.35 * Math.sin(angle) + .54 * Math.sin(tip), -.08, side * tip);
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
}

/** Lofted clouds above the painted banks. The low horizon stays open. */
export class Clouds extends Entity {
  constructor() {
    super();
    const rng = createRng(SEED + 3);
    this.clouds = [];
    for (let i = 0; i < 11; i++) {
      const b = new VoxelBuilder();
      for (let j = -5; j <= 5; j++) {
        const h = (6 - Math.abs(j)) * rng.int(2, 4);
        b.box(j * 6, h / 2, rng.int(-4, 4), 6, h, 13 + h, '#f3f7ff');
        b.box(j * 6, 0, rng.int(-2, 4), 6, 2, 22 + h, '#d3ddf9');
      }
      const mesh = b.build({ merge: true, castShadow: false, receiveShadow: false, material: cloudMaterial, register: false });
      mesh.position.set(rng.range(-WRAP, WRAP), rng.range(115, 160), rng.range(-310, 310));
      this.object3d.add(mesh);
      this.clouds.push({ mesh, speed: rng.range(1.5, 4) });
    }
    this.flock = gulls();
    this.object3d.add(this.flock);
  }

  update(dt, game) {
    const { x, z } = game.camera.position;
    const wind = game.weather?.kind === 'lightning' ? 2.5 : 1;
    for (const cloud of this.clouds) {
      const p = cloud.mesh.position;
      if (!game.effects.reduced) p.x += cloud.speed * wind * dt;
      p.x -= 2 * WRAP * Math.round((p.x - x) / (2 * WRAP));
      p.z -= 2 * WRAP * Math.round((p.z - z) / (2 * WRAP));
      // Taper away before wrapping to the other side of the camera.
      cloud.mesh.scale.setScalar(1 - THREE.MathUtils.smoothstep(Math.max(Math.abs(p.x - x), Math.abs(p.z - z)), 260, WRAP));
    }
    const { dock, towerIsland, dayNight } = game;
    const at = this.flock.position;
    at.set((dock.end + towerIsland.center.x) / 2, 0, dock.z);
    this.flock.visible = dayNight.daylight > 0 && Math.hypot(at.x - x, at.z - z) < 450;
    if (!this.flock.visible) return;
    fly(this.flock, game.effects.reduced ? 0 : game.elapsed, THREE.MathUtils.smoothstep(dayNight.daylight, 0, .55));
  }
}
