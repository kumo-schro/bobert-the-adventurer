import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { part } from '../models/character.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';

// The puzzles down in Amberfall's dungeons (see Dungeon.js), one to a room. They sit on a grid of
// 2x2 tiles: a spot is given as [x, z] from the middle of the room (even numbers, east and north).
// The room's doors are in the middle of its south and north walls, so the tiles in front of
// them stay clear. Each puzzle has `solved`, `questPosition` (for the quest arrow) and
// `finish(game, { quiet })`, which solves it (a loaded game puts a solved puzzle back that way).
// `onSolved()` is called when it's solved.

const TILE = 2;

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

class Puzzle extends Entity {
  constructor(room) {
    super();
    this.room = room;
    this.center = room.center;
    this.half = room.half;
    this.questPosition = new THREE.Vector3(room.center.x, 0, room.center.z);
    this.solved = false;
    this.onSolved = null;
    this.colliders = [];
  }

  /** The world spot of tile [x, z]. */
  at(x, z) {
    return { x: this.center.x + x, z: this.center.z + z };
  }

  /** Is tile [x, z] on the floor (not in a wall)? */
  inRoom(x, z) {
    const edge = this.half - TILE / 2;
    return Math.abs(x) <= edge && Math.abs(z) <= edge;
  }

  /** Is tile [x, z] right in front of a door? */
  byDoor(x, z) {
    return x === 0 && Math.abs(z) === this.half - TILE / 2;
  }

  onAdd(game) {
    this.game = game;
    for (const c of this.colliders) game.colliders.push(c);
  }

  /** Point the quest arrow at the closest remaining piece, in world coordinates. */
  guideToNearest(p, pieces, skip) {
    let nearest = Infinity;
    for (const piece of pieces) {
      if (skip(piece)) continue;
      const { x, z } = piece.collider ?? piece;
      const distance = (x - p.x) ** 2 + (z - p.z) ** 2;
      if (distance >= nearest) continue;
      this.questPosition.set(x, 0, z);
      nearest = distance;
    }
  }

  solve(game, quiet, toast) {
    this.solved = true;
    if (!quiet) {
      game.questLog?.toast(toast, { icon: '🔓' });
      game.sound?.play('quest');
      game.particles?.burst(new THREE.Vector3(this.center.x, 1.5, this.center.z), { count: 50, colors: ['#ffe08a', '#ffb347', '#ffffff'], speed: 6, size: 0.18, life: 1.4 });
    }
    this.onSolved?.();
  }
}

/**
 * Push the stone blocks onto the glowing plates. Stand next to a block and press T: it slides one
 * tile away from you, if there's room (not into a wall, another block, or the tiles in front of
 * the doors). Stuck? The lever by the door puts every block back where it started.
 */
export class PushBlocks extends Puzzle {
  constructor(room, { blocks, plates }, style) {
    super(room);
    this.starts = blocks.map(([x, z]) => ({ x, z }));
    // A single arrow on top of the block previews the push from this side.
    const arrow = new VoxelBuilder();
    arrow.box(0, 0, -0.22, 0.25, 0.06, 0.82, '#fff6c9');
    for (let i = 0; i < 3; i++) arrow.box(0, 0, 0.18 + i * 0.18, 1.1 - i * 0.4, 0.06, 0.18, '#fff6c9');
    this.preview = arrow.build({ merge: true, material: new THREE.MeshBasicMaterial(), castShadow: false });
    this.preview.visible = false;
    this.object3d.add(this.preview);
    this.plates = plates.map(([x, z]) => {
      const w = this.at(x, z);
      part(this.object3d, [1.9, 0.08, 1.9], '#6f7480', [w.x, 0.04, w.z]);
      const rune = part(this.object3d, [1.2, 0.06, 1.2], '#ffcf3f', [w.x, 0.1, w.z], { emissive: '#ffb300' });
      rune.material.emissiveIntensity = 0.7;
      return { x, z, rune };
    });
    this.blocks = this.starts.map(({ x, z }) => {
      const w = this.at(x, z);
      const mesh = new THREE.Group();
      part(mesh, [1.8, 1.8, 1.8], style.block ?? '#9a9ca3', [0, 0.9, 0]);
      const band = part(mesh, [1.84, 0.2, 1.84], style.blockTrim ?? '#7d8088', [0, 1.6, 0], { emissive: '#5bffc1' });
      band.material.emissiveIntensity = 0;
      part(mesh, [0.6, 0.6, 1.86], style.blockMark ?? '#ffcf3f', [0, 0.9, 0], { emissive: '#ffb300' });
      part(mesh, [1.86, 0.6, 0.6], style.blockMark ?? '#ffcf3f', [0, 0.9, 0], { emissive: '#ffb300' });
      mesh.position.set(w.x, 0, w.z);
      this.object3d.add(mesh);
      const collider = { moving: true, x: w.x, z: w.z, halfX: 0.9, halfZ: 0.9, sound: 'stone' };
      this.colliders.push(collider);
      return { x, z, mesh, band, collider, slide: 1 };
    });
    // The lever, against the south wall to the left of the door (no block can go on its tile).
    this.leverTile = { x: -4, z: -(this.half - TILE / 2) };
    const lever = this.at(-4, -this.half + 0.4);
    this.lever = { x: lever.x, z: lever.z + 0.7 };
    part(this.object3d, [0.8, 0.6, 0.4], '#55595f', [lever.x, 0.3, lever.z]);
    this.handle = new THREE.Group();
    this.handle.position.set(lever.x, 0.6, lever.z);
    part(this.handle, [0.12, 0.9, 0.12], '#7a4a24', [0, 0.45, 0]);
    part(this.handle, [0.24, 0.24, 0.24], '#d9493f', [0, 0.95, 0]);
    this.handle.rotation.x = 0.5;
    this.object3d.add(this.handle);
    this.colliders.push({ x: lever.x, z: lever.z, radius: 0.4, sound: 'stone' });
  }

  guide(p) {
    this.guideToNearest(p, this.blocks, (b) => b.onPlate);
  }

  blockAt(x, z) {
    return this.blocks.find((b) => b.x === x && b.z === z) ?? null;
  }

  /** Can a block go on tile [x, z] (if nothing's there)? Not in a wall, nor in front of a door or the lever. */
  open(x, z) {
    return this.inRoom(x, z) && !this.byDoor(x, z) && !(x === this.leverTile.x && z === this.leverTile.z);
  }

  /** Could `block` be pushed one tile in direction (dx, dz)? */
  canPush(block, dx, dz) {
    const x = block.x + dx * TILE;
    const z = block.z + dz * TILE;
    return this.open(x, z) && !this.blockAt(x, z);
  }

  push(game, block, dx, dz) {
    if (!this.canPush(block, dx, dz)) {
      game.sound?.play('deny');
      game.questLog?.toast('Try another side, or pull the red lever by the entrance.');
      return;
    }
    block.from = { x: block.mesh.position.x, z: block.mesh.position.z };
    block.x += dx * TILE;
    block.z += dz * TILE;
    const w = this.at(block.x, block.z);
    block.collider.x = w.x;
    block.collider.z = w.z;
    block.slide = 0;
    game.sound?.play('stone', { volume: 1.4 });
    this.updatePlates();
    if (this.plates.every((p) => this.blockAt(p.x, p.z))) this.finish(game);
  }

  /** The lever: every block back where it started. */
  reset(game) {
    this.handle.rotation.x = -this.handle.rotation.x;
    game.sound?.play('click');
    this.blocks.forEach((b, i) => this.place(b, this.starts[i]));
    this.updatePlates();
    game.questLog?.toast('Clunk! The blocks slide back to where they started.');
  }

  place(block, { x, z }) {
    block.x = x;
    block.z = z;
    const w = this.at(x, z);
    block.collider.x = w.x;
    block.collider.z = w.z;
    block.mesh.position.set(w.x, 0, w.z);
    block.slide = 1;
  }

  updatePlates() {
    for (const b of this.blocks) {
      b.onPlate = this.plates.some((p) => p.x === b.x && p.z === b.z);
      b.band.material.emissiveIntensity = b.onPlate ? 1 : 0;
    }
  }

  finish(game, { quiet = false } = {}) {
    if (quiet) this.blocks.forEach((b, i) => this.plates[i] && this.place(b, this.plates[i]));
    this.updatePlates();
    this.solve(game, quiet, 'Every plate is covered! The door rumbles open!');
  }

  update(dt, game) {
    if (!this.room.dungeon.active) return;
    this.preview.visible = false;
    for (const b of this.blocks) {
      if (b.slide >= 1) continue;
      b.slide = Math.min(1, b.slide + dt / 0.3);
      const w = b.collider;
      b.mesh.position.x = b.from.x + (w.x - b.from.x) * b.slide;
      b.mesh.position.z = b.from.z + (w.z - b.from.z) * b.slide;
    }
    if (this.solved || game.isUiOpen() || game.player.dead) return;
    const p = game.player.object3d.position;
    if (!this.room.contains(p, -2)) return;
    // The nearest block: pushed away from you, along whichever way you're more lined up with it.
    let best = null;
    for (const b of this.blocks) {
      if (b.slide < 1) continue;
      const w = b.collider;
      const d = Math.hypot(p.x - w.x, p.z - w.z);
      if (d < 1.9 && (!best || d < best.d)) best = { b, d, w };
    }
    const d = Math.hypot(p.x - this.lever.x, p.z - this.lever.z);
    if (d < 1.5 && (!best || d < best.d)) {
      game.dialog?.offerInteraction('Press T to pull the lever (the blocks go back)', d, () => this.reset(game));
    } else if (best) {
      const dx = best.w.x - p.x;
      const dz = best.w.z - p.z;
      const [px, pz] = Math.abs(dx) > Math.abs(dz) ? [Math.sign(dx), 0] : [0, Math.sign(dz)];
      this.preview.visible = this.canPush(best.b, px, pz);
      this.preview.position.set(best.w.x, 2.35, best.w.z);
      this.preview.rotation.y = Math.atan2(px, pz);
      game.dialog?.offerInteraction('Press T to push the stone block', best.d, () => this.push(game, best.b, px, pz));
    }
  }
}

/**
 * Light every brazier. Press T next to one to light it, but each one only burns for `burn`
 * seconds: get them all burning at once and the fire stays, and the door opens.
 */
export class Braziers extends Puzzle {
  constructor(room, { spots, burn }) {
    super(room);
    this.burn = burn;
    this.braziers = spots.map(([x, z]) => {
      const w = this.at(x, z);
      part(this.object3d, [0.5, 1.0, 0.5], '#55595f', [w.x, 0.5, w.z]);
      part(this.object3d, [1.1, 0.35, 1.1], '#3b3b3b', [w.x, 1.15, w.z], { emissive: '#ff8b26' });
      // A bright strip drains from the post as this flame runs out.
      const fuel = part(this.object3d, [0.54, 1, 0.54], '#ffaf31', [w.x, 0.5, w.z], { emissive: '#ff8b26' });
      fuel.material.emissiveIntensity = 1;
      fuel.visible = false;
      const flame = new THREE.Group();
      flame.position.set(w.x, 1.35, w.z);
      part(flame, [0.7, 0.6, 0.7], '#ff7a1f', [0, 0.3, 0], { emissive: '#ff5a1f' }).material.emissiveIntensity = 1;
      part(flame, [0.4, 0.5, 0.4], '#ffd23f', [0, 0.7, 0], { emissive: '#ffb300' }).material.emissiveIntensity = 1;
      flame.visible = false;
      this.object3d.add(flame);
      this.colliders.push({ x: w.x, z: w.z, radius: 0.6, sound: 'stone' });
      return { x: w.x, z: w.z, flame, fuel, left: 0 };
    });
  }

  get lit() {
    return this.braziers.filter((b) => b.left > 0).length;
  }

  guide(p) {
    this.guideToNearest(p, this.braziers, (b) => b.left > 0);
  }

  light(game, b) {
    b.left = this.burn;
    b.flame.visible = true;
    b.fuel.visible = true;
    game.sound?.play('burst', { volume: 0.8 });
    game.particles?.burst(new THREE.Vector3(b.x, 1.8, b.z), { count: 14, colors: ['#ff7a1f', '#ffd23f'], speed: 3, size: 0.14 });
    if (this.braziers.every((x) => x.left > 0)) this.finish(game);
  }

  finish(game, { quiet = false } = {}) {
    for (const b of this.braziers) {
      b.left = Infinity;
      b.flame.visible = true;
      b.fuel.visible = false;
      b.flame.scale.setScalar(1);
    }
    this.solve(game, quiet, 'Every brazier is burning! The door rumbles open!');
  }

  update(dt, game) {
    if (!this.room.dungeon.active || game.isUiOpen()) return;
    const t = game.elapsed;
    this.braziers.forEach((b, i) => {
      if (b.left <= 0) return;
      const wobble = 1 + Math.sin(t * 9 + i * 2) * 0.08;
      b.flame.scale.set(wobble, (0.35 + 0.65 * Math.min(1, b.left / this.burn)) * wobble, wobble);
      if (this.solved) return;
      b.left -= dt;
      b.fuel.scale.y = Math.max(0, b.left / this.burn);
      b.fuel.position.y = b.fuel.scale.y / 2;
      if (b.left > 0) return;
      b.fuel.visible = false;
      b.flame.visible = false;
      if (this.room.contains(game.player.object3d.position)) {
        game.sound?.play('deny');
        game.questLog?.toast('A brazier went out! Light them all before the first one goes out.');
      }
    });
    if (this.solved || !this.room.contains(game.player.object3d.position, -2)) return;
    offerNearest(game, this.braziers.filter((b) => b.left <= 0), 1.9, () => 'Press T to light the brazier', (b) => this.light(game, b));
  }
}

const REFLECT = {
  '/': ([dx, dz]) => [dz, dx], // east turns north, north turns east...
  '\\': ([dx, dz]) => [-dz, -dx], // east turns south, west turns north...
};

/**
 * Bend the beam of sunlight to the sunstone. A crystal on the wall shines a beam across the floor;
 * each mirror turns it left or right. Press T next to a mirror to turn it the other way. Light
 * up the sunstone and the door opens.
 */
export class LightBeams extends Puzzle {
  constructor(room, { emitter, mirrors, target }) {
    super(room);
    const [ex, ez, edx, edz] = emitter;
    this.emitter = { x: ex, z: ez, dir: [edx, edz] };
    this.target = { x: target[0], z: target[1] };
    const e = this.at(ex, ez);
    part(this.object3d, [1.2, 1.4, 1.2], '#8d8f96', [e.x, 0.7, e.z]);
    part(this.object3d, [0.6, 0.8, 0.6], '#fff3b0', [e.x, 1.6, e.z], { emissive: '#ffe066' }).material.emissiveIntensity = 1;
    this.colliders.push({ x: e.x, z: e.z, radius: 0.6, sound: 'stone' });
    const t = this.at(this.target.x, this.target.z);
    part(this.object3d, [1, 1, 1], '#8d8f96', [t.x, 0.5, t.z]);
    this.sunstone = part(this.object3d, [0.7, 0.7, 0.7], '#ffb347', [t.x, 1.35, t.z], { emissive: '#ff9a1f' });
    this.sunstone.rotation.set(0.6, 0.6, 0);
    this.colliders.push({ x: t.x, z: t.z, radius: 0.6, sound: 'stone' });
    this.mirrors = mirrors.map(([x, z, turn]) => {
      const w = this.at(x, z);
      part(this.object3d, [0.5, 0.8, 0.5], '#6b4423', [w.x, 0.4, w.z]);
      const face = new THREE.Group();
      face.position.set(w.x, 1.3, w.z);
      part(face, [1.5, 0.9, 0.12], '#c9912a', [0, 0, 0]);
      const glass = part(face, [1.3, 0.75, 0.14], '#dff6ff', [0, 0, 0], { emissive: '#fff3ab' });
      this.object3d.add(face);
      this.colliders.push({ x: w.x, z: w.z, radius: 0.45, sound: 'wood' });
      const mirror = { x, z, wx: w.x, wz: w.z, turn, face, glass };
      this.aim(mirror);
      return mirror;
    });
    this.beam = new THREE.Group();
    this.object3d.add(this.beam);
    this.beamMaterial = new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.85 });
    this.drawBeam();
  }

  guide() {
    this.questPosition.copy(this.sunstone.position);
  }

  aim(mirror) {
    mirror.face.rotation.y = mirror.turn === '/' ? -Math.PI / 4 : Math.PI / 4;
  }

  /** Where the beam goes with the mirrors turned `turns` (their own, by default): { points, hit }. */
  trace(turns = this.mirrors.map((m) => m.turn)) {
    let { x, z } = this.emitter;
    let dir = this.emitter.dir;
    const points = [this.at(x, z)];
    for (let step = 0; step < 60; step++) {
      const nx = x + dir[0] * TILE;
      const nz = z + dir[1] * TILE;
      if (!this.inRoom(nx, nz)) {
        const w = this.at(x, z);
        points.push({ x: w.x + dir[0] * (TILE / 2), z: w.z + dir[1] * (TILE / 2) }); // to the wall
        return { points, hit: false };
      }
      x = nx;
      z = nz;
      if (x === this.target.x && z === this.target.z) {
        points.push(this.at(x, z));
        return { points, hit: true };
      }
      const i = this.mirrors.findIndex((m) => m.x === x && m.z === z);
      if (i !== -1) {
        points.push(this.at(x, z));
        dir = REFLECT[turns[i]](dir);
      }
    }
    return { points, hit: false };
  }

  drawBeam() {
    for (const m of [...this.beam.children]) {
      m.geometry.dispose();
      this.beam.remove(m);
    }
    const { points, hit } = this.trace();
    for (const m of this.mirrors) {
      const lit = points.some((p) => p.x === m.wx && p.z === m.wz);
      m.glass.material.emissiveIntensity = lit ? 1 : 0;
    }
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.16, len), this.beamMaterial);
      seg.position.set((a.x + b.x) / 2, 1.4, (a.z + b.z) / 2);
      seg.rotation.y = Math.atan2(b.x - a.x, b.z - a.z);
      this.beam.add(seg);
    }
    this.sunstone.material.emissiveIntensity = hit ? 1.4 : 0.2;
    return hit;
  }

  turn(game, mirror) {
    mirror.turn = mirror.turn === '/' ? '\\' : '/';
    this.aim(mirror);
    game.sound?.play('click');
    if (this.drawBeam()) this.finish(game);
  }

  finish(game, { quiet = false } = {}) {
    if (!this.trace().hit) {
      // (a loaded game: turn the mirrors the way that works)
      const n = this.mirrors.length;
      for (let mask = 0; mask < 1 << n; mask++) {
        const turns = this.mirrors.map((_, i) => (mask & (1 << i) ? '\\' : '/'));
        if (!this.trace(turns).hit) continue;
        this.mirrors.forEach((m, i) => {
          m.turn = turns[i];
          this.aim(m);
        });
        break;
      }
      this.drawBeam();
    }
    this.solve(game, quiet, 'The sunstone blazes with light! The door rumbles open!');
  }

  update(dt, game) {
    if (!this.room.dungeon.active) return;
    this.sunstone.rotation.y += dt * (this.solved ? 2 : 0.4);
    if (this.solved || !this.room.contains(game.player.object3d.position, -2)) return;
    offerNearest(game, this.mirrors.map((m) => ({ x: m.wx, z: m.wz, m })), 1.7, () => 'Press T to turn the mirror', (t) => this.turn(game, t.m));
  }
}
