import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { colliderAt } from '../core/collision.js';
import { createBolt } from '../models/gear.js';
import { BOLT, SEA } from '../config.js';

const _step = new THREE.Vector3();

/**
 * A mage's magic bolt. Flies in a straight line, hits the first monster it touches (monsters that
 * dodge or block arrows dodge or block it too), and pops on a tree, a wall or the ground.
 * `big`: every third bolt, which blasts the monster back.
 */
export class MagicBolt extends Entity {
  /** `velocity` is a Vector3; aim with MagicBolt.aim(). */
  constructor(position, velocity, damage = 1, { big = false, counter = false } = {}) {
    super();
    this.damage = damage;
    this.big = big;
    this.counter = counter; // a Perfect Dodge's counter-attack
    this.object3d.position.copy(position);
    this.velocity = velocity.clone();
    this.model = createBolt(big);
    this.object3d.add(this.model);
    this.travelled = 0;
    this.sparkle = 0;
  }

  get colors() {
    return this.big ? ['#ffe66b', '#ffffff', '#b98cff'] : ['#b98cff', '#ffffff', '#7af0ff'];
  }

  update(dt, game) {
    const pos = this.object3d.position;
    pos.addScaledVector(this.velocity, dt);
    this.travelled += BOLT.speed * dt;
    this.model.rotation.x += dt * 9;
    this.model.rotation.y += dt * 7;
    // A trail of sparkles.
    if ((this.sparkle -= dt) <= 0) {
      this.sparkle = 0.04;
      game.particles?.burst(pos.clone(), { count: 1, colors: this.colors, speed: 0.6, size: this.big ? 0.14 : 0.1, life: 0.3, gravity: 0 });
    }

    const reach = this.big ? 0.5 : 0.35;
    for (const monster of game.monsters) {
      if (monster.health <= 0 || monster.hidden) continue;
      const m = monster.object3d.position;
      if (Math.hypot(m.x - pos.x, m.z - pos.z) > monster.radius + reach) continue;
      if (pos.y > m.y + monster.radius * 2 + 1 || pos.y < m.y - 1) continue;
      const speed = Math.hypot(this.velocity.x, this.velocity.z) || 1;
      const before = monster.health;
      monster.hit(game, { x: -this.velocity.x / speed, z: -this.velocity.z / speed }, this.damage, { knockback: this.big || this.counter ? BOLT.bigKnockback : BOLT.knockback, bolt: true });
      if (monster.health < before) {
        game.sound?.play(monster.hitSound ?? 'thwack', { volume: 0.8 });
        if (this.big || this.counter) game.sound?.play('thump');
        game.hitStop?.(this.counter ? 0.18 : this.big ? 0.09 : 0.04);
        game.cameraRig?.shake(this.counter ? 0.5 : this.big ? 0.25 : 0.1);
        if (this.counter) {
          game.sound?.play('counter');
          game.floatText?.(m.clone().setY(m.y + monster.radius * 2 + 1.4), 'Counter!', 'perfect');
        }
      }
      this.pop(game);
      return;
    }

    const ground = game.isWalkable(pos.x, pos.z) ? game.heightAt(pos.x, pos.z) : SEA.floor;
    const blocked = colliderAt(pos.x, pos.z, game.colliders, (c) => c === game.player.collider || c.isMonster);
    if (pos.y <= ground || blocked || this.travelled > BOLT.range) this.pop(game);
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
