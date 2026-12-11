import * as THREE from 'three';
import { Quest } from './Quest.js';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { AMBERFALL } from '../story.js';
import { lines } from '../data/db.js';
import { createRng } from '../utils/random.js';
import { SEED, HEART } from '../config.js';

const COLOURS = ['#f44238', '#9c62fb', '#1cbf88'];
const BRASS = '#eab462', BEAM = '#763730';
const tmp = new THREE.Object3D();
const UP = new THREE.Vector3(0, 1, 0);

// A single instanced draw for the paper lights, including their caps and tassels.
function paperLights() {
  const b = new VoxelBuilder();
  b.box(0, 0, 0, .8, 1, .8, '#ffffff');
  for (const s of [-1, 1]) {
    b.box(0, s * .52, 0, .65, .14, .65, '#db7038');
    b.box(0, s * .36, 0, .83, .08, .83, '#ffd17a');
  }
  b.box(0, -.72, 0, .17, .32, .17, '#ffdd96');
  const model = b.build({ merge: true, register: false, material: new THREE.MeshBasicMaterial() });
  const sky = new THREE.InstancedMesh(model.geometry, model.material, 96);
  sky.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  sky.frustumCulled = false;
  sky.visible = false;
  const rng = createRng(SEED + 374);
  const colors = ['#ff724b', '#ffe871', '#ffa343', '#fffcbb', '#ffac78'];
  for (let i = 0; i < sky.count; i++) sky.setColorAt(i, new THREE.Color(rng.pick(colors)));
  return sky;
}

/** The three villages each bring a flame, and each of Ida's expeditions brings
 * a piece of sun glass. Both count even if you met Pella last. */
export class LanternFair extends Quest {
  constructor(game, expeditions) {
    super(game, { id: 'fair', ...AMBERFALL.fair, reward: 200, requires: () => !!game.player.subclass });
    this.isle = game.pathIsle;
    this.lit = new Set();
    this.spentDay = null;
    const display = new Entity();
    this.group = display.object3d;
    this.sky = paperLights();
    this.group.add(this.sky);
    this.group.visible = false;
    this.lamps = this.isle.villages.map((v, i) => this.makeLamp(v, expeditions[i], i));
    game.add(display);
    this.refresh();
  }

  makeLamp(v, expedition, i) {
    const { x: hx, z: hz } = this.isle.hall;
    const x = hx - v.toHall.x * 6.5;
    const z = hz - v.toHall.z * 6.5;
    const y = this.game.heightAt(x, z);
    const stand = new VoxelBuilder();
    const color = COLOURS[i];
    stand.box(0, .16, 0, 1.44, .32, 1.44, '#ab7752');
    stand.box(0, .62, 0, .74, .62, .74, BEAM);
    stand.box(0, 1, 0, 1.24, .18, 1.24, BRASS);
    stand.box(0, 2.2, 0, 1.65, .2, 1.65, color);
    stand.box(0, 2.43, 0, 1.13, .28, 1.13, BEAM);
    stand.box(0, 2.65, 0, .6, .18, .6, BRASS);
    for (const dx of [-.53, .53]) for (const dz of [-.53, .53]) stand.box(dx, 1.56, dz, .13, 1.17, .13, BEAM);
    const base = stand.build({ merge: true });
    base.position.set(x, y, z);
    this.group.add(base);
    this.game.colliders.push({ x, z, radius: .6, sound: 'wood' });
    const window = (height) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(.93, .44, .93), new THREE.MeshBasicMaterial());
      mesh.position.set(x, y + height, z);
      this.group.add(mesh);
      return mesh;
    };
    const fire = new THREE.Mesh(new THREE.OctahedronGeometry(.47), new THREE.MeshBasicMaterial({ color: '#ffdf67' }));
    fire.position.set(x, y + 3.36, z);
    const glow = new THREE.PointLight(color, 12, 8, 2);
    glow.position.set(x, y + 2.5, z);
    this.group.add(fire, glow);
    return { glow, village: v, expedition, color, flame: window(1.35), glass: window(1.88), fire, questPosition: new THREE.Vector3(x, y, z) };
  }

  get full() {
    return this.pieces === this.lamps.length * 2;
  }

  // Advance the fair without stealing the arrow from a job the player just accepted.
  refresh() {
    const { game } = this;
    this.pieces = 0;
    let next;
    for (const [i, lamp] of this.lamps.entries()) {
      const elder = lamp.village.elder;
      const flame = elder.quests.every(q => q.stage === 'complete');
      const glass = lamp.expedition.stage === 'complete';
      this.pieces += Number(flame) + Number(glass);
      lamp.flame.material.color.set(flame ? lamp.color : '#4c3340');
      lamp.glass.material.color.set(glass ? '#ffeb89' : '#302d49');
      lamp.fire.visible = this.lit.has(i) || this.stage === 'complete' || this.stage === 'turnIn';
      lamp.glow.intensity = lamp.fire.visible ? 19 : flame || glass ? 8 : 0;
      if (!flame) next ??= { target: elder, objective: `Help ${elder.name} in ${lamp.village.name} with the village flame` };
      if (!glass) next ??= { target: game.ida, objective: 'See Ida at the Hall about the sun glass' };
    }
    if (this.stage !== 'active') return;
    const target = this.lamps.find((_, i) => !this.lit.has(i));
    const objective = next?.objective ?? `Light the ${target.village.name} lamp at the Hall · ${this.lit.size}/3`;
    const title = this.full ? this.title : `${this.title} · ${this.pieces}/6`;
    const log = game.questLog;
    const focus = !log.entries.has(this.id) || !log.tracked || log.tracked === this.id;
    log.set(this.id, { title, objective, target: next?.target ?? target, focus });
  }

  dialogFor() {
    if (this.stage === 'active' && this.full) return { pages: lines('quest.fair.ready') };
    return super.dialogFor();
  }

  onStart() {
    this.refresh();
  }

  saveProgress() {
    return [...this.lit];
  }

  loadProgress(lit) {
    this.lit = new Set(lit);
    this.refresh();
  }

  light(i) {
    const { game } = this;
    this.lit.add(i);
    const p = this.lamps[i].fire.position;
    game.particles.burst(p, { colors: ['#ffdb51', COLOURS[i]], count: 28, speed: 4, life: 1, size: .13 });
    game.sound.play('note', { pitch: [1, 1.25, 1.5][i] });
    if (this.lit.size === this.lamps.length) {
      this.readyToTurnIn('The lanterns are taking off! Look up.');
      game.dayNight.time = .69;
      game.statusBar.fade();
      game.sound.play('quest');
    }
    this.refresh();
  }

  // A last chance after any class-specific recovery. The save remembers the day
  // it was used, so reloading or switching paths cannot refill it.
  rescue() {
    const { game } = this;
    if (this.stage !== 'complete' || this.spentDay === game.weather.day) return;
    this.spentDay = game.weather.day;
    const p = game.player.object3d.position.clone();
    p.y += 1.4;
    game.player.health = HEART;
    game.particles.burst(p, { colors: ['#ffdb51', '#ff7939'], count: 32, speed: 4, gravity: -3, life: 1, size: .15 });
    game.floatText(p, 'Lantern charm!', 'perfect');
    game.sound.play('magic');
  }

  update(dt, game) {
    const p = game.player.object3d.position;
    const { x, z } = this.isle.hall;
    const distance = (p.x - x) ** 2 + (p.z - z) ** 2;
    this.group.visible = distance < 210 ** 2;
    if (!this.group.visible) return;
    this.sky.visible = (this.stage === 'turnIn' || this.stage === 'complete') && game.dayNight.isNight;
    if (this.sky.visible) this.fly(dt, x, z);
    if (distance > 22 ** 2 || game.isUiOpen() || game.player.dead) return;
    for (const [i, lamp] of this.lamps.entries()) {
      lamp.fire.rotation.y += dt;
      const d = lamp.questPosition.distanceTo(p);
      if (d > 2.7 || this.lit.has(i) || this.stage !== 'active' || !this.full) continue;
      game.dialog.offerInteraction(`Press T to light the ${lamp.village.name} lamp`, d, () => this.light(i));
    }
  }

  fly(dt, x, z) {
    this.flight = (this.flight ?? 0) + dt;
    for (let i = 0; i < this.sky.count; i++) {
      const a = i * 2.4 + this.flight * .07;
      const age = (this.flight + i * 3.27) % 29;
      const r = 7 + age * (1.9 + i % 4);
      const scale = Math.min(1, age, 29 - age) * (.76 + age * .045);
      tmp.position.set(x + Math.cos(a) * r, 3 + age * (1.2 + i % 3 * .4), z + Math.sin(a) * r);
      tmp.scale.setScalar(scale);
      tmp.rotation.set(0, a, Math.sin(a * 2) * .16);
      tmp.updateMatrix();
      this.sky.setMatrixAt(i, tmp.matrix);
    }
    this.sky.instanceMatrix.needsUpdate = true;
  }
}

// A gold compass on the marble and small swallowtail pennants strung between the
// pillars. One shared mesh, high enough to keep the roads and camera clear.
export function dressHall(hall, pillars) {
  const b = new VoxelBuilder();
  for (let i = 0; i < 32; i++) {
    const a = i * Math.PI / 16;
    const major = i % 4 === 0;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, a);
    const r = major ? 4.25 : 3.6;
    b.box(hall.x + Math.sin(a) * r, .018, hall.z + Math.cos(a) * r, .42, .03, major ? 1.54 : .45, major ? BRASS : BEAM, q);
  }
  for (const [i, a] of pillars.entries()) {
    const c = pillars[(i + 1) % pillars.length];
    const d = Math.hypot(c.x - a.x, c.z - a.z);
    const q = new THREE.Quaternion().setFromAxisAngle(UP, Math.atan2(c.x - a.x, c.z - a.z));
    for (let j = 0; j < 11; j++) {
      const t = (j + .5) / 11;
      const x = a.x + (c.x - a.x) * t;
      const z = a.z + (c.z - a.z) * t;
      const y = 6.68 - Math.sin(t * Math.PI) * .65;
      b.box(x, y, z, .07, .14, d / 11 + .04, BEAM, q);
      if (j < 2 || j > 8 || j % 2) continue;
      for (let k = 0; k < 3; k++) {
        b.box(x, y - .18 - k * .29, z, .08, .31, d / 11 * (1 - .32 * k), k === 1 ? BRASS : COLOURS[(i + j) % 3], q);
      }
    }
  }
  return b.build({ merge: true, castShadow: false });
}
