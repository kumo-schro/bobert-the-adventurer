import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { FROST } from '../story.js';
import { Quest } from './Quest.js';
import { IsleBossQuest } from './isleQuests.js';
import { TheHush } from '../entities/FrostMonsters.js';

const SCARVES = ['#ff5151', '#ffce29', '#19dec6'];
const NAMES = ['Pea', 'Bean', 'Sprout'];
const UP = new THREE.Vector3(0, 1, 0);

function puffin(color) {
  const b = new VoxelBuilder();
  const dark = '#1a2940', light = '#fff8ec';
  b.box(0, .5, 0, .68, .72, .62, dark);
  b.box(0, .5, .2, .54, .59, .28, light);
  b.box(0, .96, .08, .67, .53, .64, dark);
  for (const s of [-1, 1]) {
    b.box(.17 * s, .93, .34, .32, .36, .18, light);
    b.box(.19 * s, .99, .446, .088, .108, .06, dark);
    b.box(.396 * s, .48, -.04, .15, .41, .47, dark);
    b.box(.18 * s, .09, .12, .24, .16, .49, '#ff972f');
  }
  b.box(0, .87, .48, .22, .24, .24, '#ef6222');
  b.box(0, .87, .62, .14, .14, .14, '#ffbf45');
  b.box(0, .71, .03, .76, .16, .71, color);
  b.box(.26, .52, .36, .14, .34, .12, color);
  b.box(-.12, 1.24, .02, .17, .13, .24, dark);
  return b.build({ merge: true });
}

/** The flock follows Bobert's actual tracks instead of trying to cross the lake
 * in a straight line through trees. The order they joined is kept in the save. */
export class PuffinQuest extends Quest {
  constructor(game) {
    super(game, { id: 'puffins', ...FROST.puffins, reward: 90 });
    this.order = [];
    this.tracks = [];
    const flock = new Entity();
    this.group = flock.object3d;
    this.birds = game.frost.floes.map(({ x, z }, i) => {
      const model = puffin(SCARVES[i]);
      const home = new THREE.Vector3(x, game.heightAt(x, z), z);
      model.position.copy(home);
      model.rotation.y = Math.PI;
      const note = new VoxelBuilder();
      note.box(-.13, 0, 0, .37, .26, .14, '#ffcf50');
      note.box(0, .33, 0, .12, .7, .14, '#ffe172');
      note.box(.17, .57, 0, .31, .18, .14, '#ffcf50');
      const call = note.build({ merge: true });
      this.group.add(model, call);
      return { name: NAMES[i], model, call, questPosition: home };
    });
    this.group.visible = false;
    game.add(flock);
  }

  onStart() {
    this.guide();
  }

  saveProgress() {
    return this.order;
  }

  loadProgress(order) {
    this.order = [...order];
    this.guide();
  }

  guide() {
    const p = this.game.player.object3d.position;
    this.setObjective(`Whistle to the puffins on the lake · ${this.order.length}/${this.birds.length}`, () => {
      let closest = null;
      for (const [i, b] of this.birds.entries()) {
        if (this.order.includes(i)) continue;
        if (!closest || b.questPosition.distanceToSquared(p) < closest.questPosition.distanceToSquared(p)) closest = b;
      }
      return closest;
    });
  }

  whistle(i) {
    const { game } = this;
    this.order.push(i);
    const b = this.birds[i];
    game.sound.play('note', { pitch: 1.26 + this.order.length * .23 });
    game.particles.burst(b.model.position, { colors: [SCARVES[i], '#ffffff'], count: 18, speed: 3, size: .1, gravity: -2, life: .8 });
    game.floatText(b.model.position.clone().add(UP), b.name + '!', 'perfect');
    if (this.order.length === this.birds.length) this.readyToTurnIn('The whole flock is following you!');
    else this.guide();
  }

  update(dt, game) {
    const p = game.player.object3d.position;
    const f = game.frost;
    if (!f.contains(p.x, p.z)) {
      this.group.visible = false;
      this.tracks.length = 0;
      return;
    }
    this.group.visible = true;
    const path = this.tracks;
    const step = path[0]?.distanceToSquared(p) ?? Infinity;
    if (step > 100 || game.player.dead) path.length = 0;
    if (step > .22) path.unshift((path.length >= 14 ? path.pop() : new THREE.Vector3()).copy(p));
    for (let i = 0; i < this.birds.length; i++) {
      const b = this.birds[i], mesh = b.model;
      const rank = this.order.indexOf(i);
      const found = rank >= 0 || this.stage === 'turnIn';
      if (this.stage === 'complete') {
        const x = f.nest.x + (i - 1) * 1.27, z = f.nest.z - 2.35;
        mesh.position.set(x, game.heightAt(x, z), z);
        mesh.rotation.y = Math.PI + .36 * Math.sin(i + game.elapsed);
      } else if (found) {
        const target = path[Math.min(path.length - 1, 3 + 3 * (rank < 0 ? i : rank))] ?? p;
        const dx = target.x - mesh.position.x, dz = target.z - mesh.position.z;
        const d = Math.hypot(dx, dz);
        const speed = d > 18 ? 1 : 1 - Math.exp(-dt * 9);
        mesh.position.x += dx * speed;
        mesh.position.z += dz * speed;
        if (d > .08) mesh.rotation.y = Math.atan2(dx, dz);
        mesh.position.y = game.heightAt(mesh.position.x, mesh.position.z) + Math.min(d, 1) * Math.abs(.21 * Math.sin(i + game.elapsed * 9));
      } else {
        const d = p.distanceTo(b.questPosition);
        mesh.rotation.y = Math.atan2(p.x - mesh.position.x, p.z - mesh.position.z);
        mesh.position.y = b.questPosition.y + .18 * Math.max(0, Math.sin(i + game.elapsed * 4));
        if (d < 3 && !game.isUiOpen() && !game.player.dead && this.stage === 'active') {
          game.dialog.offerInteraction(`Press T to whistle to ${b.name}`, d, () => this.whistle(i));
        }
      }
      b.call.visible = !found && this.stage === 'active';
      if (b.call.visible) {
        b.call.position.copy(mesh.position);
        b.call.position.y += 2.42 + Math.sin(game.elapsed * 2 + i) * .15;
        b.call.quaternion.copy(game.camera.quaternion);
      }
      mesh.rotation.z = Math.sin(game.elapsed * (found ? 6 : 2) + i) * .08;
      mesh.visible = mesh.position.distanceToSquared(game.camera.position) < 76 ** 2;
    }
  }
}

const MELODIES = [[0], [-.62, .62], [.64, 0, -.64]];

/** Each tower has a physical clapper and target. The windows get more forgiving
 * with missed attempts. There is no time limit and a miss never loses a note. */
class Bell extends Entity {
  constructor(def, i, quest) {
    super();
    const { x, z, color } = def;
    this.name = def.name;
    this.index = i;
    this.quest = quest;
    this.score = MELODIES[i];
    this.pitch = def.pitch;
    this.strikes = this.misses = this.wait = this.phase = 0;
    const f = this.object3d;
    this.questPosition = f.position.set(x, quest.game.heightAt(x, z), z);
    f.rotation.y = Math.atan2(quest.game.frost.center.x - x, quest.game.frost.center.z - z);
    const b = new VoxelBuilder();
    for (const side of [-1, 1]) {
      b.box(2.45 * side, 2.6, 0, .48, 5.2, .58, '#653642');
      b.box(2.45 * side, .31, 0, 1, .62, 1.12, '#385073');
      b.box(2.45 * side, 4.45, 0, .62, .95, .69, color);
      b.box(2.45 * side, 4.81, 0, .7, .14, .76, '#ffc563');
    }
    for (let j = 0; j < 4; j++) {
      const span = 6.55 - j * 1.25;
      b.box(0, 5.3 + j * .45, 0, span, .51, 1.73, j ? color : '#382b48');
      b.box(0, 5.6 + j * .45, 0, span, .23, 1.9, '#e4f4ff');
    }
    b.box(0, 4.1, 0, .24, 2.24, .22, '#3c3143');
    b.box(0, 4, 0, 1.25, 1.45, 1.25, '#e49c3b');
    b.box(0, 3.39, 0, 1.71, .67, 1.71, '#daa44d');
    b.box(0, 3.05, 0, 2.08, .36, 2.08, '#ffe070');
    b.box(0, 1.12, -.29, 4.48, .23, .4, '#27354f');
    f.add(b.build({ merge: true }));
    this.pointer = new THREE.Group();
    this.pointer.position.y = 3.25;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.13, 1.95, .13), new THREE.MeshLambertMaterial({ color: '#372b48' }));
    arm.position.y = -.97;
    this.pointer.add(arm);
    this.weight = new THREE.Mesh(new THREE.BoxGeometry(.45, .45, .45), new THREE.MeshBasicMaterial({ color }));
    this.weight.position.y = -1.92;
    this.pointer.add(this.weight);
    f.add(this.pointer);
    this.mark = new THREE.Mesh(new THREE.BoxGeometry(.86, .16, .75), new THREE.MeshBasicMaterial({ color: '#ffce54' }));
    f.add(this.mark);
    this.crown = new THREE.Mesh(new THREE.OctahedronGeometry(.61), new THREE.MeshBasicMaterial({ color }));
    this.crown.position.y = 7.73;
    f.add(this.crown);
    this.nightLight = new THREE.PointLight(color, 0, 9, 2);
    this.nightLight.position.y = 3.6;
    f.add(this.nightLight);
  }

  onAdd(game) {
    for (const side of [-1, 1]) {
      const v = new THREE.Vector3(side * 2.45, 0, 0).applyQuaternion(this.object3d.quaternion).add(this.questPosition);
      game.colliders.push({ x: v.x, z: v.z, radius: .39, sound: 'wood' });
    }
    game.cameraBlockers.push(this.object3d);
  }

  get done() {
    return this.strikes >= this.score.length;
  }

  ring(game, ready) {
    if (this.wait > 0) return;
    this.wait = .36;
    if (!this.done && !ready) {
      this.misses++;
      game.sound.play('wood');
      game.floatText(this.questPosition.clone().addScaledVector(UP, 3), 'Wait for gold', 'alert');
      return;
    }
    game.sound.play('note', { pitch: this.pitch, volume: 1 });
    game.particles.burst(this.questPosition.clone().addScaledVector(UP, 3), { count: 24, colors: ['#ffe459', '#fffbdb'], gravity: -1, size: .12, speed: 4, life: 1 });
    if (this.done) return;
    this.misses = 0;
    this.strikes++;
    this.quest.guide();
  }

  update(dt, game) {
    const d = this.questPosition.distanceToSquared(game.player.object3d.position);
    this.object3d.visible = d < 132 ** 2;
    if (!this.object3d.visible) return;
    const active = this.quest.stage === 'active';
    const solved = this.done || ['turnIn', 'complete'].includes(this.quest.stage);
    if (solved) this.strikes = this.score.length;
    this.crown.visible = solved;
    this.nightLight.intensity = solved ? 22 : 0;
    this.pointer.visible = active || solved;
    this.mark.visible = active && !solved;
    if (d > 35 ** 2 || game.isUiOpen() || game.player.dead) return;
    this.wait = Math.max(0, this.wait - dt);
    this.phase += dt * (1.72 + .13 * this.index);
    const a = Math.sin(this.phase) * .95;
    const goal = this.score[this.strikes] ?? 0;
    const tolerance = .34 + Math.min(.32, this.misses * .085);
    const ready = Math.abs(a - goal) < tolerance;
    this.mark.position.set(Math.sin(goal) * 1.92, .91, .06);
    this.pointer.rotation.z = solved ? .13 * Math.sin(this.phase * 2) : a;
    this.weight.material.color.set(solved ? '#76ffe3' : ready ? '#ffe235' : '#9bb8ea');
    this.crown.rotation.y += dt;
    if (d > 3.2 ** 2 || (!active && !solved)) return;
    const action = solved ? `play the ${this.name}` : this.wait > 0 ? 'listen…' : ready ? 'Ring now!' : 'wait for gold';
    const count = solved ? '' : ` · ${this.strikes}/${this.score.length}`;
    // Mirror the clapper on the prompt. You can come from either side of
    // the tower, and the character sometimes blocks the view of the weight.
    const meter = solved ? null : {
      value: (a + .95) / 1.9, start: Math.max(0, (goal - tolerance + .95) / 1.9),
      end: Math.min(1, (goal + tolerance + .95) / 1.9), ready: ready && this.wait <= 0,
    };
    game.dialog.offerInteraction(`Press T to ${action}${count}`, Math.sqrt(d), () => this.ring(game, ready), meter);
  }
}

export class BellQuest extends Quest {
  constructor(game, after) {
    super(game, { id: 'frostBells', ...FROST.frostBells, reward: 120, requires: () => after.stage === 'complete' });
    this.bells = game.frost.bells.map((def, i) => game.add(new Bell(def, i, this)));
  }

  onStart() {
    this.guide();
  }

  guide() {
    const remaining = this.bells.filter(b => !b.done);
    if (!remaining.length) return this.readyToTurnIn('Three notes answer from the owl roost.');
    const p = this.game.player.object3d.position;
    this.setObjective(`Ring when the weight turns gold · ${this.bells.length - remaining.length}/3 bells`,
      () => remaining.reduce((near, b) => b.questPosition.distanceToSquared(p) < near.questPosition.distanceToSquared(p) ? b : near));
  }

  saveProgress() {
    return this.bells.map(b => b.strikes);
  }

  loadProgress(progress) {
    this.bells.forEach((b, i) => b.strikes = progress[i] ?? 0);
    this.guide();
  }
}

export class HushQuest extends IsleBossQuest {
  constructor(game, after) {
    super(game, {
      id: 'hush', story: FROST.hush, reward: 250, after,
      make: () => new TheHush(game.frost.roost),
      objective: 'Free the notes from The Hush in the northern roost',
    });
    // The crystal just outside the roost saves the trip. Start the fight
    // with a fresh owl on Continue, even if Tavi is across the lake.
    this.restartsWhenLoaded = false;
  }

  onFinish() {
    this.game.player.hasFeather = true;
  }
}
