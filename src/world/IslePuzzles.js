import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { part } from '../models/character.js';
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

const BELLS = [
  { size: 1.1, pitch: 0.5 },
  { size: 0.85, pitch: 0.67 },
  { size: 0.65, pitch: 0.84 },
  { size: 0.48, pitch: 1.12 },
];

/**
 * The Bell Frame (by Hollowmere): four bells of different sizes hang from a wooden frame, all
 * mixed up. Ring them from the biggest (the deepest) to the smallest (the highest). Wrong? They
 * all stop, and you start again.
 */
export class BellFrame extends Entity {
  constructor({ x, z }) {
    super();
    this.center = { x, z };
    this.questPosition = new THREE.Vector3(x, 0, z);
    this.active = false;
    this.solved = false;
    this.next = 0;
    const order = [2, 0, 3, 1]; // which bell hangs where (left to right)
    const wood = '#6b4423';
    part(this.object3d, [0.4, 4.2, 0.4], wood, [x - 4.4, 2.1, z]);
    part(this.object3d, [0.4, 4.2, 0.4], wood, [x + 4.4, 2.1, z]);
    part(this.object3d, [9.4, 0.4, 0.5], wood, [x, 4.3, z]);
    this.bells = order.map((b, slot) => {
      const def = BELLS[b];
      const bx = x - 3.3 + slot * 2.2;
      const bell = new THREE.Group();
      bell.position.set(bx, 4.1, z);
      part(bell, [0.06, 0.4, 0.06], '#3b3b3b', [0, -0.2, 0]);
      const s = def.size;
      part(bell, [s * 0.6, s * 0.35, s * 0.6], '#d9a63a', [0, -0.4 - s * 0.17, 0]);
      part(bell, [s, s * 0.6, s], '#e0b44a', [0, -0.4 - s * 0.6, 0]);
      part(bell, [s * 1.15, s * 0.15, s * 1.15], '#c9912a', [0, -0.4 - s * 0.95, 0]);
      this.object3d.add(bell);
      return { rank: b, ...def, x: bx, z: z + 1.4, group: bell, swing: 0 };
    });
  }

  onAdd(game) {
    game.colliders.push({ x: this.center.x - 4.4, z: this.center.z, radius: 0.35, sound: 'wood' }, { x: this.center.x + 4.4, z: this.center.z, radius: 0.35, sound: 'wood' });
  }

  activate() {
    this.active = true;
    this.solved = false;
    this.next = 0;
  }

  ring(game, bell) {
    bell.swing = 1;
    game.sound?.play('note', { pitch: bell.pitch, volume: 1.6 });
    game.sound?.play('note', { pitch: bell.pitch * 2, volume: 0.6 });
    if (bell.rank !== this.next) {
      this.next = 0;
      game.sound?.play('deny');
      game.questLog?.toast('Clang! That was the wrong bell. Start again!');
      return;
    }
    this.next++;
    game.particles?.burst(new THREE.Vector3(bell.x, 3.4, this.center.z), { count: 12, colors: ['#ffe08a', '#ffffff'], speed: 3, size: 0.12 });
    if (this.next === this.bells.length) this.finish(game);
  }

  finish(game, { quiet = false } = {}) {
    this.solved = true;
    if (!quiet) game.questLog?.toast('The bells ring out together! A treasure chest appeared!');
    this.onSolved?.(treasure(game, { x: this.center.x, z: this.center.z + 3.5 }, ['#ffe08a', '#e0b44a', '#ffffff'], quiet));
  }

  update(dt, game) {
    for (const b of this.bells) {
      b.swing *= Math.exp(-2 * dt);
      b.group.rotation.x = Math.sin(game.elapsed * 9) * 0.35 * b.swing;
    }
    if (!this.active || this.solved) return;
    offerNearest(game, this.bells, 1.3, () => 'Press T to ring the bell', (b) => this.ring(game, b));
  }
}

const CHIMES = [
  { name: 'red', color: '#ff4d4d', pitch: 0.75 },
  { name: 'yellow', color: '#ffd23f', pitch: 0.89 },
  { name: 'green', color: '#5fd35a', pitch: 1 },
  { name: 'blue', color: '#3f8cff', pitch: 1.19 },
];
const CHIME_LENGTH = 5; // how many steps in the tune
const PLATE_HALF = 0.85;

/**
 * The Chime Stones (by Emberbrook): four colored stones round a pillar. Touch the pillar and the
 * stones light up in a tune, one after another. Then step on them in the same order. A mistake?
 * Touch the pillar to watch again.
 */
export class ChimeStones extends Entity {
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
    this.plates = CHIMES.map((c, i) => {
      const a = (i / CHIMES.length) * Math.PI * 2 + Math.PI / 4;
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
    this.tune = Array.from({ length: CHIME_LENGTH }, () => this.rng.int(0, CHIMES.length - 1));
    for (let i = 1; i < this.tune.length; i++) if (this.tune[i] === this.tune[i - 1]) this.tune[i] = (this.tune[i] + 1) % CHIMES.length; // (no stone twice in a row)
    this.next = 0;
    this.playing = null;
    this.standingOn = null;
  }

  light(game, plate) {
    plate.glow = 1;
    game.sound?.play('note', { pitch: plate.pitch, volume: 1.3 });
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

    // Playing the tune: one stone every 0.7 s.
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
      game.questLog?.toast('Wrong stone! Touch the pillar to watch the tune again.');
      return;
    }
    this.next++;
    if (this.next === this.tune.length) this.finish(game);
  }

  finish(game, { quiet = false } = {}) {
    this.solved = true;
    if (!quiet) game.questLog?.toast('You played the whole tune! A treasure chest appeared!');
    this.onSolved?.(treasure(game, { x: this.center.x, z: this.center.z - 5 }, CHIMES.map((c) => c.color), quiet));
  }
}
