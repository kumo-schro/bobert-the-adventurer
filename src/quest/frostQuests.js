import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { FROST } from '../story.js';
import { Quest } from './Quest.js';
import { IsleBossQuest } from './isleQuests.js';
import { part } from '../entities/creaturePart.js';
import { mergeParts } from '../models/character.js';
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

// One strip per run. Its lower edge traces a bright thread, the upper edge
// fades into the sky. Grow the strip toward the roost as the last arch lifts.
function northernLight(start, roost, color) {
  const position = [], tint = [], index = [];
  const light = new THREE.Color(color);
  const steps = 54;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, arc = Math.sin(u * Math.PI);
    const wave = Math.sin(u * 16 + start.x);
    const x = start.x + (roost.x - start.x) * u + wave * arc * 6;
    const z = start.z + (roost.z - start.z) * u;
    // Keep the bright hem below the skyline in the normal trailing camera.
    const y = start.y + 1.5 + 3.4 * u + arc * (2.7 + wave * 1.15);
    const height = 3.7 + Math.sin(i * 2.6) + Math.cos(i * .6) * 1.5;
    position.push(x, y, z, x, y + .48, z, x, y + height, z);
    tint.push(1, 1, 1, .85 * arc, light.r, light.g, light.b, arc, light.r, light.g, light.b, 0);
    const n = i * 3;
    if (i) index.push(n - 3, n, n + 1, n - 3, n + 1, n - 2, n - 2, n + 1, n + 2, n - 2, n + 2, n - 1);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 4));
  geometry.setIndex(index);
  return new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true,
  }));
}

function iceArch() {
  const points = [];
  for (let i = 0; i <= 12; i++) {
    const a = i * Math.PI / 12;
    points.push(new THREE.Vector3(2.65 * Math.cos(a), 4.1 * Math.sin(a), 0));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 24, .19, 6);
}

class AuroraTrail extends Entity {
  constructor(def, quest, arch) {
    super();
    const { game } = quest;
    this.quest = quest;
    this.name = def.name;
    this.color = def.color;
    this.crossed = 0;
    this.gates = def.gates.map(({ x, z }) => new THREE.Vector3(x, game.heightAt(x, z), z));
    this.arches = this.gates.map((gate, i) => {
      const from = this.gates[i - 1] ?? (this.gates.length === 3 ? game.frost.harbor : game.frost.center);
      const mesh = new THREE.Mesh(arch, new THREE.MeshBasicMaterial({ color: this.color }));
      mesh.position.copy(gate);
      mesh.rotation.y = Math.atan2(gate.x - from.x, gate.z - from.z);
      this.object3d.add(mesh);
      return mesh;
    });
    this.star = new THREE.Group();
    for (let i = 0; i < 3; i++) {
      part(this.star, [.16, 1.19, .16], '#fff89c', [0, 0, 0]).rotation.z = i * Math.PI / 3;
    }
    part(this.star, [.46, .46, .17], '#ffffff', [0, 0, .04]).rotation.z = Math.PI / 4;
    mergeParts(this.star, { flashable: true });
    this.star.children[0].material.emissive.set('#ffbb45');
    this.ribbon = northernLight(this.gates.at(-1), game.frost.roost, this.color);
    this.object3d.add(this.star, this.ribbon);
    this.object3d.visible = false;
  }

  get done() { return this.crossed === this.gates.length; }
  get questPosition() { return this.gates[this.crossed]; }

  cross(game) {
    const gate = this.questPosition;
    this.crossed++;
    this.lift = 0;
    game.sound.play(this.done ? 'spirit' : 'dash', { pitch: .85 + .16 * this.crossed });
    game.particles.burst(gate, { colors: [this.color, '#ffffff'], count: 24, size: .15, speed: 4, gravity: -4, life: .9 });
    game.floatText(gate.clone().addScaledVector(UP, 3), this.done ? this.name + ' freed!' : 'Follow the star!', 'perfect');
    this.quest.guide(this);
  }

  update(dt, game) {
    const { stage } = this.quest;
    const p = game.player.object3d.position;
    this.object3d.visible = stage !== 'offer' && this.gates.at(-1).distanceToSquared(p) < 140 ** 2;
    if (!this.object3d.visible) return;
    // Completed and ready-to-hand-in saves have no per-gate progress.
    if (stage !== 'active') this.crossed = this.gates.length;
    if (!this.done && !game.player.dead && !game.isUiOpen() && game.player.onGround &&
        game.frost.onIce(p.x, p.z) && p.distanceToSquared(this.questPosition) < 2.45 ** 2) this.cross(game);

    this.lift = Math.min(1, (this.lift ?? 1) + dt * 1.9);
    const t = game.elapsed;
    this.star.visible = !this.done;
    if (!this.done) {
      this.star.position.copy(this.questPosition);
      if (this.crossed > 0 && this.lift < 1) {
        const ease = this.lift ** 2 * (3 - 2 * this.lift);
        this.star.position.lerpVectors(this.gates[this.crossed - 1], this.questPosition, ease);
        this.star.position.y += Math.sin(ease * Math.PI) * 1.5;
      }
      this.star.position.y += 2.6 + .2 * Math.sin(t * 3);
      this.star.quaternion.copy(game.camera.quaternion);
      this.star.rotateZ(t * .85);
    }
    for (let i = 0; i < this.arches.length; i++) {
      const arch = this.arches[i];
      const releasing = i === this.crossed - 1 && this.lift < 1;
      arch.visible = i >= this.crossed || releasing;
      if (!arch.visible) continue;
      arch.material.color.set(i > this.crossed ? '#5165ab' : this.color);
      arch.scale.setScalar(releasing ? 1 - this.lift ** 2 : 1);
      arch.position.y = this.gates[i].y + (releasing ? 6 * this.lift : 0);
    }
    this.ribbon.visible = this.done;
    if (this.done) {
      const geo = this.ribbon.geometry;
      geo.setDrawRange(0, 12 * Math.floor(geo.index.count / 12 * this.lift));
      this.ribbon.position.y = .55 * Math.sin(t * 1.2 + this.gates[0].x);
    }
  }
}

export class AuroraQuest extends Quest {
  constructor(game, after) {
    // Keep the original ID and the three progress counters (1, 2 and 3
    // checkpoints) so a half-finished run resumes at the equivalent arch.
    super(game, { id: 'frostBells', ...FROST.aurora, reward: 120, requires: () => after.stage === 'complete' });
    const arch = iceArch();
    this.trails = game.frost.trails.map(def => game.add(new AuroraTrail(def, this, arch)));
  }

  onStart() {
    this.guide();
  }

  guide(current) {
    const remaining = this.trails.filter(t => !t.done);
    if (!remaining.length) return this.readyToTurnIn('The northern lights lead to the owl roost!');
    const p = this.game.player.object3d.position;
    this.setObjective(`Skate through the starred arches · ${this.trails.length - remaining.length}/3 trails`, () => {
      if (current && !current.done) return current;
      return remaining.reduce((near, t) => t.questPosition.distanceToSquared(p) < near.questPosition.distanceToSquared(p) ? t : near);
    });
  }

  saveProgress() {
    return this.trails.map(t => t.crossed);
  }

  loadProgress(progress) {
    this.trails.forEach((t, i) => t.crossed = progress[i] ?? 0);
    this.guide(this.trails.find(t => t.crossed && !t.done));
  }
}

// A tiny lookout in a nest by the roost. Her eyes close as soon as the star
// comes free, even before the player returns to Starhaven for the reward.
export class Owlet extends Entity {
  constructor(game, quest) {
    super();
    this.quest = quest;
    const roost = game.frost.roost;
    const x = roost.x - 7, z = roost.z + 13;
    const root = this.object3d;
    root.position.set(x, game.heightAt(x, z), z);
    root.rotation.y = Math.PI;
    for (let i = 0; i < 9; i++) {
      const a = i * Math.PI * 2 / 9;
      part(root, [1, .52, .43], i % 2 ? '#815271' : '#ac7251', [Math.sin(a), .21, Math.cos(a)]).rotation.y = a;
    }
    this.head = new THREE.Group();
    this.head.position.y = .94;
    root.add(this.head);
    part(root, [1.46, 1.36, 1.27], '#a3afe2', [0, .84, 0]);
    part(this.head, [1.8, 1.17, 1.42], '#d8e6ff', [0, .52, 0]);
    part(this.head, [.28, .32, .3], '#ffaf39', [0, .28, .8]).rotation.x = -.48;
    this.eyes = new THREE.Group();
    this.eyes.position.y = .56;
    this.head.add(this.eyes);
    for (const s of [-1, 1]) {
      part(this.head, [.39, .63, .4], '#949fea', [.63*s, 1.14, 0]).rotation.z = -.58*s;
      part(this.head, [.86, .88, .34], '#fffbec', [.43*s, .51, .61]);
      part(this.eyes, [.38, .49, .18], '#1c2953', [.41*s, 0, .82]);
      part(this.eyes, [.1, .13, .07], '#ffffff', [.41*s - .07, .09, .92]);
    }
    mergeParts(root);
  }

  get asleep() {
    return this.quest.stage === 'turnIn' || this.quest.stage === 'complete';
  }

  update(dt, game) {
    const root = this.object3d;
    const p = game.player.object3d.position;
    root.visible = root.position.distanceToSquared(p) < 54 ** 2;
    if (!root.visible) return;
    const t = game.elapsed, ease = 1 - Math.exp(-5 * dt);
    this.head.rotation.y += ((this.asleep ? 0 : Math.atan2(root.position.x - p.x, root.position.z - p.z) * .5) - this.head.rotation.y) * ease;
    this.head.rotation.x += ((this.asleep ? .43 : .08 * Math.sin(t * 3)) - this.head.rotation.x) * ease;
    this.head.position.y = .94 + .04 * Math.sin(t * 2);
    this.eyes.scale.y += ((this.asleep ? .14 : 1) - this.eyes.scale.y) * ease;
  }
}

export class HushQuest extends IsleBossQuest {
  constructor(game, after) {
    super(game, {
      id: 'hush', story: FROST.hush, reward: 250, after,
      make: () => new TheHush(game.frost.roost),
      objective: 'Free the last light from The Hush at the northern roost',
    });
    // The crystal just outside the roost saves the trip. Start the fight
    // with a fresh owl on Continue, even if Tavi is across the lake.
    this.restartsWhenLoaded = false;
    this.chick = game.add(new Owlet(game, this));
  }

  onFinish() {
    this.game.player.hasFeather = true;
  }
}
