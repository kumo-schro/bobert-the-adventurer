import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';

const LANE = [0, -.85, 1.18, .75, -1.18, .4, -1.18, 0];
const PRIZE = 90;
const BRASS = '#ffb948';
const TEAL = '#115864';

/** Seven small steering decisions on the long road into Amberfall. Passing any arch
 * gives a tailwind. Catch all eight in one run to keep a time and win the purse. */
export class WindRoad extends Entity {
  constructor(isle) {
    super();
    this.start = isle.arrive;
    const length = isle.hall.z - isle.arrive.z - 34;
    const flags = new VoxelBuilder();
    const arch = new VoxelBuilder();
    for (let i = 0; i < 28; i++) {
      const a = i * Math.PI / 14;
      const x = Math.round(6 * Math.sin(a)) * .2;
      const y = Math.round(6 * Math.cos(a)) * .2;
      arch.box(x, y, 0, .21, .21, .18, i % 7 === 0 ? '#fff3b7' : BRASS);
    }
    const ringModel = arch.build({ merge: true, register: false, castShadow: false, material: new THREE.MeshBasicMaterial() });
    this.rings = LANE.map((lane, i) => {
      const x = this.start.x + lane;
      const z = this.start.z + 12 + i * length / (LANE.length - 1);
      const mesh = ringModel.clone();
      mesh.position.set(x, 1.42, z);
      this.object3d.add(mesh);
      // Inlaid chevrons lead through the opening. Cloth streamers on both verges
      // mark the start and finish even when seen from the Hall.
      for (const sign of [-1, 1]) {
        const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), sign * .65);
        for (let j = 0; j < 2; j++) flags.box(x + sign * .23, .042, z - 1.4 - j * .62, .66, .035, .16, j ? TEAL : BRASS, q);
        if (i === 0 || i === LANE.length - 1) {
          const side = this.start.x + sign * 2.2;
          flags.box(side, 1.98, z, .14, 3.96, .14, '#714026');
          flags.box(side, 4.09, z, .29, .28, .29, BRASS);
          for (let j = 0; j < 5; j++) {
            const h = 1.22 - Math.abs(2 - j) * .16;
            flags.box(side + sign * (.15 + j * .17), 3.78 - h / 2, z, .17, h, .08, j === 2 ? BRASS : TEAL);
          }
        }
      }
      return { x, z, mesh };
    });
    this.object3d.add(flags.build({ merge: true, castShadow: false, chunk: 48 }));
    this.best = null;
    this.reset();
  }

  onAdd(game) {
    game.windRoad = this;
  }

  reset() {
    this.taken = 0;
    this.boost = this.time = 0;
    for (const ring of this.rings) ring.mesh.visible = true;
  }

  save() {
    return { best: this.best, taken: this.taken, time: this.time, boost: this.boost };
  }

  load(saved) {
    if (!saved) return;
    this.best = saved.best;
    this.taken = saved.taken;
    this.time = saved.time;
    this.boost = saved.boost;
    this.rings.forEach((r, i) => r.mesh.visible = !(this.taken & (1 << i)));
  }

  update(dt, game) {
    const p = game.player.object3d.position;
    if (game.player.dead || p.z < this.start.z + 4 || p.z > this.rings.at(-1).z + 10 || Math.abs(p.x - this.start.x) > 7) {
      if (this.taken) this.reset();
      const last = this.rings.at(-1);
      last.mesh.visible = p.z < last.z + 1 || game.camera.position.z > last.z;
      return;
    }
    if (game.isUiOpen()) return;
    this.boost = Math.max(0, this.boost - dt);
    if (this.taken) this.time += dt;
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      const spent = (this.taken & (1 << i)) !== 0;
      // Don't put a huge hoop between Bobert and the camera after running by.
      const behind = (p.z - r.z) * (game.camera.position.z - r.z) < 0 && Math.abs(p.z - r.z) > 1;
      r.mesh.visible = !spent && !behind;
      if (spent || Math.abs(p.z - r.z) > .8 || Math.abs(p.x - r.x) > 1.04 || p.y > 2.4) continue;
      r.mesh.visible = false;
      this.taken |= 1 << i;
      this.boost = 3.5;
      const count = this.rings.filter((_, n) => this.taken & (1 << n)).length;
      game.sound.play('pickup', { pitch: .85 * 2 ** (count / 8) });
      game.particles.burst(r.mesh.position, { colors: [BRASS, '#ffef9f', '#60d8c7'], count: 15, size: .13, speed: 4, life: .6 });
      if (count < this.rings.length) {
        game.floatText?.(p.clone().setY(p.y + 2.7), `Wind · ${count}/${this.rings.length}`, 'perfect');
        if (count === 1) game.questLog.toast(this.best ? `Wind Run · Best ${this.best.toFixed(1)} s` : `Catch all eight rings in one run for ${PRIZE} coins!`, { icon: '🍂' });
        return;
      }
      const first = !this.best;
      const record = !first && this.time < this.best;
      if (first) game.player.addCoins(PRIZE);
      if (first || record) this.best = this.time;
      const reward = first ? `+${PRIZE} coins` : record ? 'New best!' : `Best ${this.best.toFixed(1)} s`;
      game.questLog.toast(`Wind Run · ${this.time.toFixed(1)} s · ${reward}`, { seconds: 5, icon: '🏁' });
      game.sound.play('quest');
    }
  }
}
