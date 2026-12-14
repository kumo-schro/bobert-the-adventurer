import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { mergeParts, part } from '../models/character.js';
import { part as sculpt } from '../entities/creaturePart.js';
import { Chest } from '../entities/Chest.js';
import { createRng } from '../utils/random.js';

// Amberfall's three puzzles, one by each village. Each one sleeps until `activate()` (when its
// quest starts), then calls `onSolved(chest)` when it's solved: a treasure chest pops up beside it.
// They all expose `questPosition` (where the quest arrow points), and `finish(game, { quiet })`, which
// solves it (a saved game puts a solved puzzle's unopened chest back that way, quietly).

/** The chest a solved puzzle leaves, with a sparkle (unless `quiet`). */
function treasure(game, at, colors, quiet = false) {
  const chest = game.add(new Chest({ x: at.x, z: at.z }, { coins: 60, facing: 0 }));
  if (quiet) return chest;
  game.particles?.burst(new THREE.Vector3(at.x, (game.heightAt?.(at.x, at.z) ?? 0) + 1, at.z), { count: 60, colors, speed: 7, size: 0.2, life: 1.5 });
  game.sound?.play('quest');
  return chest;
}

/** Offer "press T" for the nearest of `things` (each { x, z }) within `reach`, if any. */
function offerNearest(game, things, reach, prompt, use) {
  if (game.isUiOpen() || game.player.dead) return;
  const p = game.player.object3d.position;
  let best = null;
  for (const t of things) {
    const d = Math.hypot(p.x - t.x, p.z - t.z);
    if (d < reach && (!best || d < best.d)) best = { t, d };
  }
  if (best) game.dialog?.offerInteraction(prompt(best.t), best.d, () => use(best.t));
}

/**
 * The Lantern Ring (by Maplewood): five lanterns in a ring. Touching one flips it AND the two
 * next to it (lit goes out, out lights up). Light all five. (With five in a ring, there's always a way.)
 */
export class LanternRing extends Entity {
  constructor({ x, z }) {
    super();
    this.center = { x, z };
    this.questPosition = new THREE.Vector3(x, 0, z);
    this.active = false;
    this.solved = false;
    this.lanterns = [];
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const lx = x + Math.sin(a) * 4.2;
      const lz = z + Math.cos(a) * 4.2;
      const post = new THREE.Group();
      post.position.set(lx, 0, lz);
      part(post, [0.7, 0.2, 0.7], '#7d8088', [0, 0.1, 0]);
      part(post, [0.25, 2, 0.25], '#5e3b22', [0, 1.1, 0]);
      part(post, [0.7, 0.12, 0.7], '#3b2a1a', [0, 2.15, 0]);
      const glass = part(post, [0.55, 0.6, 0.55], '#5a5048', [0, 2.5, 0], { emissive: '#ffb300' });
      part(post, [0.7, 0.12, 0.7], '#3b2a1a', [0, 2.85, 0]);
      glass.material.emissiveIntensity = 0;
      this.object3d.add(post);
      this.lanterns.push({ i, x: lx, z: lz, glass, lit: false });
    }
    // The old stone in the middle with the rule carved on it.
    part(this.object3d, [1.2, 0.9, 1.2], '#a8a39a', [x, 0.45, z]);
    part(this.object3d, [0.6, 0.1, 0.6], '#ffcf3f', [x, 0.95, z], { emissive: '#ffb300' });
  }

  onAdd(game) {
    for (const l of this.lanterns) game.colliders.push({ x: l.x, z: l.z, radius: 0.4, sound: 'wood' });
    game.colliders.push({ x: this.center.x, z: this.center.z, radius: 0.8, sound: 'stone' });
  }

  activate() {
    this.active = true;
    this.solved = false;
    // Two out, three lit... but not in an easy order.
    [true, false, true, true, false].forEach((lit, i) => this.set(i, lit));
  }

  set(i, lit) {
    const l = this.lanterns[(i + 5) % 5];
    l.lit = lit;
    l.glass.material.color.set(lit ? '#ffe08a' : '#5a5048');
    l.glass.material.emissiveIntensity = lit ? 1 : 0;
  }

  touch(game, l) {
    for (const k of [l.i - 1, l.i, l.i + 1]) this.set(k, !this.lanterns[(k + 5) % 5].lit);
    game.sound?.play('click');
    game.particles?.burst(new THREE.Vector3(l.x, 2.5, l.z), { count: 10, colors: ['#ffe08a', '#ffb300'], speed: 3, size: 0.12 });
    if (this.lanterns.every((x) => x.lit)) this.finish(game);
  }

  finish(game, { quiet = false } = {}) {
    this.solved = true;
    for (let i = 0; i < 5; i++) this.set(i, true);
    if (!quiet) game.questLog?.toast('All five lanterns are lit! A treasure chest appeared!');
    this.onSolved?.(treasure(game, { x: this.center.x, z: this.center.z + 1.6 }, ['#ffe08a', '#ffb300', '#ffffff'], quiet));
  }

  update(dt, game) {
    if (!this.active || this.solved) return;
    offerNearest(game, this.lanterns, 1.8, (l) => `Press T to touch the lantern (${l.lit ? 'lit' : 'out'})`, (l) => this.touch(game, l));
  }
}

// The old save key stays "bells". A moon moth carries a spark from one
// flower to the next. The whole trail works in daylight and without sound.
export class MoonGrove extends Entity {
  constructor({ x, z }) {
    super();
    this.center = { x, z };
    this.questPosition = new THREE.Vector3(x, 0, z);
    this.flowers = [[-3, 2], [2, -3], [-3, -2], [3, 2]].map(([dx, dz], i) => {
      const stem = new THREE.Group();
      this.object3d.add(stem);
      stem.position.set(x + dx, 0, z + dz);
      // Build a layered rosette on a bed of indigo leaves. The leaves
      // merge into the static base. Only the corolla and light move.
      sculpt(stem, [1.76, .16, 1.76], '#344264', [0, .06, 0]);
      sculpt(stem, [1.48, .18, 1.48], '#80b3ae', [0, .14, 0]);
      sculpt(stem, [.16, 1.04, .16], '#389888', [0, .6, 0]);
      const bloom = new THREE.Group();
      stem.add(bloom);
      bloom.position.y = 1.12;
      for (let n = 0; n < 8; n++) {
        const a = n * Math.PI / 4;
        const leaf = sculpt(stem, [.4, .16, 1.16], n % 2 ? '#367880' : '#235073',
          [.57 * Math.sin(a), .39, .57 * Math.cos(a)]);
        leaf.rotation.set(-.46, a, 0, 'YXZ');
        const lobe = sculpt(bloom, [.46, .2, .86], n % 2 ? '#d49aff' : '#8adfff',
          [.48 * Math.sin(a), .06, .48 * Math.cos(a)]);
        lobe.rotation.set(-.52, a, 0, 'YXZ');
        const inner = sculpt(bloom, [.25, .14, .55], '#fff6cf',
          [.31 * Math.sin(a), .21, .31 * Math.cos(a)]);
        inner.rotation.set(-.85, a, 0, 'YXZ');
      }
      const core = sculpt(stem, [.41, .46, .41], '#ffeec4', [0, 1.36, 0], { emissive: '#ffcf6d' });
      core.material.emissiveIntensity = 0;
      mergeParts(stem);
      return { x: x + dx, z: z + dz, i, bloom, core };
    });
    // A broken ring of moon phases is visible from the village road.
    const border = new THREE.Group();
    border.position.set(x, 0, z);
    this.object3d.add(border);
    for (let i = 0; i < 32; i++) {
      if (i % 8 === 0) continue;
      const a = i * Math.PI / 16;
      const stone = sculpt(border, [1, .12, .64], '#39436d', [5.75 * Math.sin(a), .04, 5.75 * Math.cos(a)]);
      stone.rotation.y = a;
      const disc = sculpt(border, [.45, .07, .45], '#ffda91', [stone.position.x, .125, stone.position.z]);
      if (i % 8 !== 4) {
        const offset = (4 - i % 8) * .115;
        sculpt(border, [.44, .045, .44], '#39436d',
          [disc.position.x + Math.cos(a) * offset, .155, disc.position.z - Math.sin(a) * offset]);
      }
    }
    mergeParts(border);
    this.moth = new THREE.Group();
    this.moth.scale.setScalar(1.55);
    this.object3d.add(this.moth);
    part(this.moth, [.11, .14, .5], '#ffcd75', [0, 0, 0], { emissive: '#fff5ab' });
    this.wings = [-1, 1].map(side => {
      const wing = new THREE.Group();
      this.moth.add(wing);
      part(wing, [.43, .07, .3], '#fff7aa', [side * .21, 0, .09], { emissive: '#ffbb44' });
      part(wing, [.29, .06, .23], '#b8feff', [side * .17, 0, -.16], { emissive: '#84eaff' });
      return wing;
    });
    this.next = 0;
  }

  activate() {
    this.active = true;
    this.solved = false;
    this.next = 0;
    const { x, z } = this.center;
    this.moth.position.set(x, 2, z);
  }

  saveProgress() {
    return { moonflowers: this.next };
  }

  loadProgress(saved) {
    this.next = THREE.MathUtils.clamp(saved?.moonflowers ?? 0, 0, this.flowers.length - 1);
    const { x, z } = this.flowers[this.next];
    this.moth.position.set(x, 2, z);
  }

  wake(game, flower) {
    if (flower.i !== this.next) {
      game.questLog.toast('Watch where the golden moth lands.');
      return;
    }
    this.next++;
    game.sound.play('swish', { pitch: .85 + .15 * this.next });
    game.particles.burst(new THREE.Vector3(flower.x, 1, flower.z), {
      count: 16, colors: ['#ffe08a', '#a3ffff'], speed: 2.4, gravity: -1, life: .6,
    });
    if (this.next === this.flowers.length) this.finish(game);
  }

  finish(game, { quiet = false } = {}) {
    this.solved = true;
    this.next = this.flowers.length;
    if (!quiet) game.questLog.toast('All four moonflowers opened! Look beneath the moth.');
    this.onSolved?.(treasure(game, this.center, ['#ffe08a', '#9ae9ff', '#ffffff'], quiet));
  }

  update(dt, game) {
    const p = game.player.object3d.position;
    this.object3d.visible = p.distanceToSquared(this.questPosition) < 75 ** 2;
    if (!this.object3d.visible) return;
    const target = this.flowers[this.next] ?? this.center;
    this.moth.visible = !!this.active;
    const t = game.effects.reduced ? 0 : game.elapsed;
    const m = this.moth.position;
    const dx = target.x - m.x, dz = target.z - m.z;
    const k = 1 - Math.exp(-4 * dt);
    m.x += dx * k;
    m.z += dz * k;
    m.y = 2.55 + .16 * Math.sin(t * 4) + Math.min(1, Math.hypot(dx, dz) * .24);
    if (dx * dx + dz * dz > .01) this.moth.rotation.y = Math.atan2(dx, dz);
    this.wings[0].rotation.z = -.38 - .65 * Math.sin(t * 21);
    this.wings[1].rotation.z = -this.wings[0].rotation.z;
    for (const f of this.flowers) {
      const open = f.i < this.next;
      const scale = open ? 1.32 : f === target && this.active ? .94 : .64;
      const width = f.bloom.scale.x + (scale - f.bloom.scale.x) * (1 - Math.exp(-9 * dt));
      f.bloom.scale.set(width, 2 - width, width);
      f.core.material.emissiveIntensity = open ? .8 : this.active && f === target ? .65 + .4 * Math.sin(t * 5) : 0;
    }
    if (!this.active || this.solved) return;
    offerNearest(game, this.flowers, 1.9, () => 'Press T to wake a moonflower', f => this.wake(game, f));
  }
}

const EMBERS = [
  { name: 'red', color: '#ff4d4d', pitch: 0.75 },
  { name: 'yellow', color: '#ffd23f', pitch: 0.89 },
  { name: 'green', color: '#5fd35a', pitch: 1 },
  { name: 'blue', color: '#3f8cff', pitch: 1.19 },
];
const EMBER_LENGTH = 5; // how many steps in the sequence
const PLATE_HALF = 0.85;

/**
 * The Ember Stones (by Emberbrook): four colored stones round a pillar. Touch the pillar and the
 * stones light up in a sequence, one after another. Then step on them in the same order. A mistake?
 * Touch the pillar to watch again.
 */
export class EmberStones extends Entity {
  constructor({ x, z }, seed) {
    super();
    this.center = { x, z };
    this.questPosition = new THREE.Vector3(x, 0, z);
    this.active = false;
    this.solved = false;
    this.rng = createRng(seed);
    part(this.object3d, [0.9, 1.8, 0.9], '#a8a39a', [x, 0.9, z]);
    this.gem = part(this.object3d, [0.5, 0.5, 0.5], '#ffffff', [x, 2.1, z], { emissive: '#ffffff' });
    this.gem.material.emissiveIntensity = 0.4;
    this.plates = EMBERS.map((c, i) => {
      const a = (i / EMBERS.length) * Math.PI * 2 + Math.PI / 4;
      const px = x + Math.sin(a) * 3.2;
      const pz = z + Math.cos(a) * 3.2;
      part(this.object3d, [2, 0.1, 2], '#7d8088', [px, 0.05, pz]);
      const top = part(this.object3d, [1.5, 0.18, 1.5], c.color, [px, 0.16, pz], { emissive: c.color });
      top.material.emissiveIntensity = 0.05;
      return { ...c, i, x: px, z: pz, top, glow: 0 };
    });
  }

  onAdd(game) {
    game.colliders.push({ x: this.center.x, z: this.center.z, radius: 0.6, sound: 'stone' });
  }

  activate() {
    this.active = true;
    this.solved = false;
    this.tune = Array.from({ length: EMBER_LENGTH }, () => this.rng.int(0, EMBERS.length - 1));
    for (let i = 1; i < this.tune.length; i++) if (this.tune[i] === this.tune[i - 1]) this.tune[i] = (this.tune[i] + 1) % EMBERS.length; // (no stone twice in a row)
    this.next = 0;
    this.playing = null;
    this.standingOn = null;
  }

  light(game, plate) {
    plate.glow = 1;
    game.sound?.play('fire', { pitch: plate.pitch, volume: .7 });
  }

  plateUnder(p) {
    if (p.y > 0.6) return null;
    return this.plates.find((pl) => Math.abs(pl.x - p.x) < PLATE_HALF && Math.abs(pl.z - p.z) < PLATE_HALF) ?? null;
  }

  update(dt, game) {
    for (const plate of this.plates) {
      plate.glow *= Math.exp(-3 * dt);
      plate.top.material.emissiveIntensity = 0.05 + plate.glow * 0.9;
      plate.top.position.y = 0.16 - plate.glow * 0.06;
    }
    this.gem.material.emissiveIntensity = this.active && !this.solved ? 0.4 + Math.sin(game.elapsed * 3) * 0.3 : 0.1;
    if (!this.active || this.solved) return;

    // Playing the sequence: one stone every 0.7 s.
    if (this.playing) {
      this.playing.timer -= dt;
      if (this.playing.timer <= 0) {
        if (this.playing.step >= this.tune.length) this.playing = null;
        else {
          this.light(game, this.plates[this.tune[this.playing.step]]);
          this.playing.step++;
          this.playing.timer = 0.7;
        }
      }
      return;
    }

    const p = game.player.object3d.position;
    const dist = Math.hypot(p.x - this.center.x, p.z - this.center.z);
    if (dist < 2 && !game.isUiOpen() && !game.player.dead) {
      game.dialog?.offerInteraction('Press T to touch the pillar and watch the stones', dist, () => {
        this.next = 0;
        this.playing = { step: 0, timer: 0.4 };
      });
    }

    const plate = this.plateUnder(p);
    if (plate === this.standingOn) return;
    this.standingOn = plate;
    if (!plate) return;
    this.light(game, plate);
    if (plate.i !== this.tune[this.next]) {
      this.next = 0;
      game.sound?.play('deny');
      game.questLog?.toast('Wrong stone! Touch the pillar to watch the sequence again.');
      return;
    }
    this.next++;
    if (this.next === this.tune.length) this.finish(game);
  }

  finish(game, { quiet = false } = {}) {
    this.solved = true;
    if (!quiet) game.questLog?.toast('You woke the fire! A treasure chest appeared!');
    this.onSolved?.(treasure(game, { x: this.center.x, z: this.center.z - 5 }, EMBERS.map((c) => c.color), quiet));
  }
}
