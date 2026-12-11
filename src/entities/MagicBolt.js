import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { colliderAt } from '../core/collision.js';
import { createBolt } from '../models/gear.js';
import { disposeModel } from '../models/character.js';
import { BOLT, SEA, HEART } from '../config.js';
import { freezeMonster, burnNearby, chainLightning } from './effects.js';

const _step = new THREE.Vector3();

/**
 * A mage's magic bolt. Flies in a straight line, hits the first monster it touches (monsters that
 * dodge or block arrows dodge or block it too), and pops on a tree, a wall or the ground.
 * `big`: every third bolt, which blasts the monster back.
 * A subclass or a staff can change it (see CLASSES and STAFFS in config.js): `range` (how far it flies), `colors`, `shape` ('note': a music note),
 * `splash` (it explodes: every other monster within that radius takes `splashDamage`; `bigSplash`
 * is the same for the big bolt only), `freeze` (the monster it hits can't move or bite for that
 * many seconds; bosses shrug it off), `chain` (lightning jumps to one more monster within that
 * radius, for the same damage) and `heal` (a big bolt that hits a monster heals the player that
 * much, at most once every `healEvery` seconds).
 */
export class MagicBolt extends Entity {
  /** `velocity` is a Vector3; aim with MagicBolt.aim(). */
  constructor(position, velocity, damage = HEART, { big = false, counter = false, element, pierce = false, hit = new Set(), doubleChain = false, colors = null, shape = null, splash = 0, bigSplash = 0, splashDamage = HEART, freeze = 0, chain = 0, heal = 0, healEvery = 5, range = BOLT.range } = {}) {
    super();
    this.damage = damage;
    this.hit = hit;
    this.element = element;
    this.doubleChain = doubleChain;
    this.pierce = pierce;
    this.big = big;
    this.counter = counter; // a Perfect Dodge's counter-attack
    this.customColors = colors;
    this.shape = shape;
    this.splash = big && bigSplash ? bigSplash : splash;
    this.splashColors = bigSplash ? colors : null; // a musician's chord bursts in its own colors, not fire
    this.splashDamage = splashDamage;
    this.chain = chain;
    this.heal = big ? heal : 0;
    this.healEvery = healEvery;
    this.range = range; // how far it flies
    this.freeze = freeze * (big ? 1.5 : 1);
    this.object3d.position.copy(position);
    this.velocity = velocity.clone();
    this.model = createBolt(big, colors?.[0], shape);
    this.object3d.add(this.model);
    this.travelled = 0;
    this.sparkle = 0;
  }

  get colors() {
    if (this.customColors) return this.customColors;
    return this.big ? ['#ffe66b', '#ffffff', '#b98cff'] : ['#b98cff', '#ffffff', '#7af0ff'];
  }

  update(dt, game) {
    if (game.isUiOpen()) return; // it waits in the air, like the monsters
    const pos = this.object3d.position;
    pos.addScaledVector(this.velocity, dt);
    this.travelled += BOLT.speed * dt;
    if (this.shape === 'note') {
      // A music note stays upright, facing the camera, and bobs along to the beat.
      this.model.quaternion.copy(game.camera.quaternion);
      this.model.rotateZ(Math.sin(this.travelled * 1.6) * 0.35);
    } else {
      this.model.rotation.x += dt * 9;
      this.model.rotation.y += dt * 7;
    }
    // A trail of sparkles.
    if ((this.sparkle -= dt) <= 0) {
      this.sparkle = 0.04;
      game.particles?.burst(pos.clone(), { count: 1, colors: this.colors, speed: 0.6, size: this.big ? 0.14 : 0.1, life: 0.3, gravity: 0 });
    }

    const reach = this.big ? 0.5 : 0.35;
    for (const monster of game.monsters) {
      if (monster.health <= 0 || monster.hidden || this.hit.has(monster)) continue;
      const m = monster.object3d.position;
      if (Math.hypot(m.x - pos.x, m.z - pos.z) > monster.radius + reach) continue;
      if (pos.y > m.y + monster.radius * 2 + 1 || pos.y < m.y - 1) continue;
      const speed = Math.hypot(this.velocity.x, this.velocity.z) || 1;
      const before = monster.health;
      this.hit.add(monster);
      const knockback = this.freeze ? 0 : this.big || this.counter ? BOLT.bigKnockback : BOLT.knockback; // a frozen monster stays put
      monster.hit(game, { x: -this.velocity.x / speed, z: -this.velocity.z / speed }, this.damage, {
        knockback, bolt: true, kind: 'bolt', element: this.element, finisher: this.big, counter: this.counter,
      });
      if (monster.health < before) {
        if (this.splash) this.explode(game, monster);
        if (this.chain) this.jump(game, monster);
        if (this.heal) this.sing(game);
        if (this.freeze && monster.health > 0 && !monster.boss) this.freezeMonster(game, monster);
        game.sound?.play(monster.hitSound ?? 'thwack', { volume: 0.8 });
        if (this.big || this.counter) game.sound?.play('thump');
        game.hitStop?.(this.counter ? 0.18 : this.big ? 0.09 : 0.04);
        game.cameraRig?.shake(this.counter ? 0.5 : this.big ? 0.25 : 0.1);
        if (this.counter) {
          game.sound?.play('counter');
          game.floatText?.(m.clone().setY(m.y + monster.radius * 2 + 1.4), 'Counter!', 'perfect');
        }
      }
      // Keep flying after landing one clean hit. A block still stops the spell.
      if (this.pierce && monster.health < before) continue;
      this.pop(game);
      return;
    }

    const ground = game.isWalkable(pos.x, pos.z) ? game.heightAt(pos.x, pos.z) : SEA.floor;
    const blocked = colliderAt(pos.x, pos.z, game.colliders, (c) => c === game.player.collider || c.isMonster);
    if (pos.y <= ground || blocked || this.travelled > this.range) this.pop(game);
  }

  /** A fire mage's bolt bursts: every other monster close by gets burned too. */
  explode(game, struck) {
    burnNearby(game, this.object3d.position, struck, this.splash, this.splashDamage, this.splashColors ?? undefined, this.hit, this.shape === 'note' ? 'spirit' : 'fire');
  }

  /** A storm mage's bolt: lightning jumps from the monster it hit to the nearest other one close by. */
  jump(game, struck) {
    const next = chainLightning(game, struck, this.chain, this.damage, this.colors, BOLT.knockback, this.hit);
    if (next && this.doubleChain) chainLightning(game, next, this.chain, this.damage, this.colors, BOLT.knockback, this.hit);
  }

  /** A musician's chord: when it hits a monster, the music heals the player a little (not too often). */
  sing(game) {
    const player = game.player;
    if (player.dead || player.health >= player.maxHealth || game.elapsed < (player.nextSongHeal ?? 0)) return;
    player.nextSongHeal = game.elapsed + this.healEvery;
    player.heal(this.heal);
    game.sound?.play('heart');
  }

  /** A frost mage's bolt: the monster is stuck in ice for a moment (it can't move, and can't hurt you). */
  freezeMonster(game, monster) {
    freezeMonster(game, monster, this.freeze);
  }

  onRemove() {
    disposeModel(this.model); // every bolt has its own meshes
  }

  /** Fizzle out in a puff of sparkles. */
  pop(game) {
    _step.copy(this.velocity).normalize().multiplyScalar(-0.2); // a little back from whatever it hit
    game.particles?.burst(this.object3d.position.clone().add(_step), { count: this.big ? 16 : 9, colors: this.colors, speed: this.big ? 5 : 3.5, size: 0.12, life: 0.35 });
    game.remove(this);
  }

  /** The velocity that takes a bolt from `from` straight to `to`, or straight ahead along `heading` (radians). */
  static aim(from, to, heading) {
    if (!to) return new THREE.Vector3(Math.sin(heading), 0, Math.cos(heading)).multiplyScalar(BOLT.speed);
    return to.clone().sub(from).normalize().multiplyScalar(BOLT.speed);
  }
}
