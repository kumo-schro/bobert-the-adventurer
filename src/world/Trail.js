import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { Pickup } from '../entities/Pickup.js';
import { COINS } from '../config.js';
import { makeBird, makeNest, makeNote } from './TrailBird.js';

const BEAT = 0.26;
const GIFT = 4;
const FINALE = 30;

/**
 * One nest per stop. Whistle to add a bird's note to the tune, in the order you found them.
 * Only one nest is ever nearby, so the whole flock can share it when they sing together.
 */
export class Trail extends Entity {
  onAdd(game) {
    game.trail = this;
    const p = game.player;
    const q = game.quests;
    this.birds = [];
    const perch = (id, from, dx, dz, color, semitones, clue, available) => {
      const x = from.x + dx;
      const z = from.z + dz;
      const pos = new THREE.Vector3(x, game.heightAt(x, z), z);
      const bird = { id, pos, color, pitch: 2 ** (semitones / 12), clue, available };
      bird.model = makeBird(bird);
      this.birds.push(bird);
      this.object3d.add(bird.model);
    };
    perch('home', p.spawn, -4.5, -0.4, '#ffbf25', 0, 'By the well in Crestview', () => true);
    perch('tower', game.towerIsland.center, game.towerIsland.radius - 4, -6, '#53acff', 4, 'East of the sea tower', () => q.crystal.stage !== 'offer');
    perch('jungle', game.jungle.arrive, -5, -4, '#3bdf82', 7, 'West of the jungle landing', () => p.visitedJungle);
    perch('dream', game.dream.arrive, 0, -13, '#d986ff', 14, 'On the south rainbow bridge', () => q.vine.stage === 'complete');
    perch('fire', game.fireIsland.arrive, 6.8, 1, '#ff503a', 9, 'East of the fire island landing', () => p.visitedFire);
    perch('deep', game.deep.liftSpot, 1, 4, '#25e5ec', 2, 'North of the bubble lift', () => q.deep.stage !== 'offer');
    perch('tulane', game.tulane.towns[0].lane[0], 5, 3, '#fb729e', 12, 'Between Westgate and Eastgate', () => p.visitedTulane || q.king.stage === 'complete');
    this.nest = makeNest();
    this.note = makeNote();
    this.object3d.add(this.nest, this.note);
    this.object3d.visible = false;
    this.flock = [];
  }

  save() {
    return this.flock.map((b) => b.id);
  }

  load(ids = []) {
    this.flock = [...new Set(ids)].map((id) => this.birds.find((b) => b.id === id)).filter(Boolean);
  }

  get complete() {
    return this.flock.length === this.birds.length;
  }

  /** A clue on the map, preferring local and familiar places. Keep the quest arrow free. */
  hint(region) {
    if (!region) return '';
    const missing = this.birds.filter((b) => !this.flock.includes(b) && b.available());
    const local = missing.includes(this.near) ? this.near : missing.find((b) => b.id === region || (region === 'home' && b.id === 'tower'));
    const clue = this.complete ? 'Whistle for the whole flock!' : (local ?? missing[0])?.clue ?? 'Look for golden notes!';
    return `♫ Songbirds ${this.flock.length}/${this.birds.length} · ${clue}`;
  }

  whistle(game, bird) {
    if (!this.flock.includes(bird)) {
      this.flock.push(bird);
      const coins = Math.round((this.complete ? FINALE : GIFT) * COINS.earn);
      const top = bird.pos.clone();
      top.y += 1;
      Pickup.coins(game, top, coins);
      const message = this.complete ? 'The whole flock sings!' : `Songbird ${this.flock.length}/${this.birds.length} · Check the map for clues.`;
      game.questLog.toast(`${message} +${coins} coins`, { icon: '🐦' });
    }
    this.song = { time: 0, next: 0 };
  }

  /** Notes come from the birds themselves. You can see who's singing even with the sound off. */
  chorus(game, dt, host) {
    const song = this.song;
    song.time += dt;
    if (song.next < this.flock.length && song.time >= song.next * BEAT) {
      const singer = this.flock[song.next++];
      game.sound.play('note', { pitch: singer.pitch, volume: 0.8 });
      if (song.next === this.flock.length && this.complete) {
        game.sound.play('magic');
        const top = host.pos.clone();
        top.y += 2;
        game.particles.burst(top, { count: 40, colors: this.flock.map((b) => b.color), speed: 4, size: 0.16, life: 1.4, gravity: -1 });
      }
    }
    const left = (this.flock.length - 1) * BEAT + 1.1 - song.time;
    for (let i = 0; i < this.flock.length; i++) {
      const b = this.flock[i];
      const age = song.time - i * BEAT;
      const jump = Math.max(0, 1 - Math.abs(age - 0.15) / 0.15);
      if (b === host) {
        b.model.position.y += jump * 0.45;
        continue;
      }
      // Little echoes of all the other birds fan out in a rainbow above the nest.
      const x = (i - (this.flock.length - 1) / 2) * 0.87;
      b.model.visible = left > 0 && age >= 0;
      b.model.position.set(x, 2.6 - x * x * 0.12 + jump * 0.45, 0);
      b.model.rotation.set(0, -x * 0.24, Math.sin(age * 9) * 0.15);
      b.model.scale.setScalar(0.72 * THREE.MathUtils.clamp(Math.min(age * 8, left * 3), 0, 1));
    }
    if (left <= 0) this.song = null;
  }

  update(dt, game) {
    const p = game.player;
    const pos = p.object3d.position;
    const bird = this.birds.find((b) => b.pos.distanceToSquared(pos) < 32 ** 2 && b.available());
    this.object3d.visible = !!bird;
    if (bird !== this.near) {
      this.near = bird;
      this.song = null;
      for (const b of this.birds) b.model.visible = b === bird;
    }
    if (!bird) return;
    const at = bird.pos;
    const camera = game.camera.position;
    this.object3d.position.copy(at);
    this.object3d.rotation.y = Math.atan2(camera.x - at.x, camera.z - at.z);
    this.nest.rotation.y = -this.object3d.rotation.y; // only the bird turns to face the camera
    const distance = pos.distanceTo(at);
    const fly = 1 - THREE.MathUtils.smoothstep(distance, 1.3, 3.4);
    const t = game.elapsed;
    const body = bird.model;
    const bob = Math.sin(t * 3);
    const hop = Math.max(0, Math.sin(t * 4)) ** 3;
    body.scale.setScalar(1);
    body.position.set(0, 0.27 + hop * 0.3, 0);
    body.rotation.set(0, 0.3 * bob, 0.12 * bob);
    if (bird.id === 'tower') body.rotation.y += t * 2;
    if (bird.id === 'jungle') body.position.x = 0.32 * bob;
    if (bird.id === 'dream') body.position.y = 0.73 + 0.35 * Math.sin(t * 1.6);
    if (bird.id === 'fire') body.position.y += hop * 0.55;
    if (bird.id === 'deep') body.rotation.x = 0.35 * bob;
    if (bird.id === 'tulane') body.rotation.x = hop * 0.75; // a courtly bow
    // Hop up beside Bobert when he comes close, so he doesn't hide the little bird.
    body.position.x += fly * 1.12;
    body.position.y += fly * 0.85;
    const known = this.flock.includes(bird);
    this.note.visible = !known;
    this.note.position.set(body.position.x, body.position.y + 1.35, 0);
    this.note.rotation.z = bob * 0.15;
    if (this.song) this.chorus(game, dt, bird);
    if (this.song || p.dead || !p.onGround || p.swimming || p.boat || p.rolling || p.stunTimer > 0 || game.isUiOpen()) return;
    // Favour other interactions in a tie, but let Bobert get closer if a villager wanders by.
    if (distance < 2.3) {
      const prompt = known ? 'Press T to replay the song' : 'Press T to whistle to the songbird';
      game.dialog.offerInteraction(prompt, distance + 0.4, () => this.whistle(game, bird));
    }
  }
}
