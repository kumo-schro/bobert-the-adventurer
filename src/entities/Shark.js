import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { part } from './creaturePart.js';
import { monsterStats } from '../data/db.js';

const S = monsterStats('shark'); // its numbers: src/data/monsters.json

/**
 * A shark that circles its patch of sea with its fin poking out of the water.
 * Chases swimmers, bites, then backs off for a moment.
 */
export class Shark extends Monster {
  constructor({ x, z }) {
    super({
      x,
      z,
      stats: S,
      radius: 0.9,
      barHeight: 1.5,
      colors: ['#6f8fa8', '#ffffff', '#3cc6ea'],
      aquatic: true,
    });
    this.patrolAngle = Math.random() * Math.PI * 2;
    this.patrolRadius = 6 + Math.random() * 3;
    this.retreatTimer = 0;
    this.buildModel();
    this.batchBody();
  }

  /** (For monsterXp) a bite, then it swims off. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(S.retreat), windup: 0 };
  }

  buildModel() {
    const grey = '#6f8fa8';
    const dark = '#4f6d85';
    part(this.body, [0.7, 0.6, 1.8], grey, [0, -0.32, 0]); // body
    part(this.body, [0.6, 0.18, 1.6], '#f4f7fb', [0, -0.6, 0.05]); // white belly
    part(this.body, [0.56, 0.46, 0.5], grey, [0, -0.3, 1.1]); // snout
    part(this.body, [0.46, 0.08, 0.06], '#ffffff', [0, -0.48, 1.36]); // teeth
    part(this.body, [0.12, 0.72, 0.6], dark, [0, 0.32, -0.05]).rotation.x = -0.35; // dorsal fin
    for (const side of [-1, 1]) {
      part(this.body, [0.08, 0.1, 0.04], '#1d1d1d', [side * 0.25, -0.18, 1.3]); // eyes
      const fin = part(this.body, [0.55, 0.08, 0.32], dark, [side * 0.55, -0.5, 0.3]);
      fin.rotation.z = side * -0.3;
    }
    this.tail = new THREE.Group();
    this.tail.position.set(0, -0.32, -0.9);
    this.body.add(this.tail);
    part(this.tail, [0.36, 0.4, 0.6], grey, [0, 0, -0.3]);
    part(this.tail, [0.1, 0.95, 0.32], dark, [0, 0.1, -0.68]); // tail fin
  }

  get signatureMove() { return { shape: 'line', rush: true }; }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    const player = game.player;
    this.retreatTimer -= dt;

    let dirX;
    let dirZ;
    let speed = S.patrolSpeed;
    if (this.retreatTimer > 0) {
      dirX = -toPlayer.x;
      dirZ = -toPlayer.z;
    } else if (this.chasing(toPlayer, S.notice, player.swimming)) {
      if (this.tryMove(toPlayer, this.signatureMove)) return;
      dirX = toPlayer.x;
      dirZ = toPlayer.z;
      speed = S.speed;
    } else {
      // Circle around home.
      this.patrolAngle += (S.patrolSpeed / this.patrolRadius) * dt;
      const tx = this.home.x + Math.cos(this.patrolAngle) * this.patrolRadius - pos.x;
      const tz = this.home.z + Math.sin(this.patrolAngle) * this.patrolRadius - pos.z;
      const len = Math.hypot(tx, tz) || 1;
      dirX = tx / len;
      dirZ = tz / len;
    }
    this.velocity.x += (dirX * speed - this.velocity.x) * (1 - Math.exp(-3 * dt));
    this.velocity.z += (dirZ * speed - this.velocity.z) * (1 - Math.exp(-3 * dt));
  }

  /** Chomp! Then swim off for a bit so you can get away. */
  bitPlayer() {
    this.retreatTimer = attackTime(S.retreat);
  }

  animate(dt, game) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.2) {
      const turn = Math.atan2(this.velocity.x, this.velocity.z) - this.body.rotation.y;
      this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-5 * dt));
    }
    this.tail.rotation.y = Math.sin(game.elapsed * (4 + speed * 2)) * 0.45;
    this.body.position.y = Math.sin(game.elapsed * 1.7 + this.patrolAngle) * 0.06;
  }
}
