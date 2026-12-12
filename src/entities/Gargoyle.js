import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { part } from '../models/character.js';
import { monsterStats } from '../data/db.js';

const STONE = '#8d8f96';
const DARK = '#5f6268';
const goal = new THREE.Vector3();

/**
 * A little stone gargoyle perched on the sea tower. Sits still like a statue until you come
 * close, then flaps after you, nips, and flies back. Very weak.
 * `y` is the height of its perch. `stats`: its numbers in src/data/monsters.json (Amberfall's
 * gargoyles are much tougher: amberGargoyle).
 */
export class Gargoyle extends Monster {
  constructor({ x, y, z }, stats = monsterStats('gargoyle')) {
    super({
      hitSound: 'stone',
      x,
      y,
      z,
      stats,
      radius: 0.5,
      barHeight: 1.3,
      colors: [STONE, DARK, '#ff4d4d'],
      flying: true,
    });
    this.fall = this.species === 'amberGargoyle'
      ? { shape: 'halo', hint: 'Stay in the clear center!' }
      : { shape: 'target', hint: 'Stone! Step off the mark' };
    this.awake = false;
    this.retreatTimer = 0;
    this.flap = Math.random() * 10;
    this.buildModel();
    this.batchBody();
  }

  /** (For monsterXp) a nip, then it flies off. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(this.stats.retreat), windup: 0 };
  }

  buildModel() {
    part(this.body, [0.55, 0.5, 0.5], STONE, [0, 0.35, 0]); // body
    part(this.body, [0.42, 0.38, 0.4], STONE, [0, 0.75, 0.12]); // head
    part(this.body, [0.3, 0.16, 0.18], DARK, [0, 0.66, 0.36]); // snout
    for (const side of [-1, 1]) {
      part(this.body, [0.08, 0.22, 0.08], DARK, [side * 0.15, 1.02, 0.05]).rotation.z = side * -0.4; // horns
      if (this.species === 'amberGargoyle') {
        part(this.body, [.13, .16, .14], '#ffb531', [side * .15, 1.19, .02]);
      }
      part(this.body, [0.1, 0.08, 0.04], '#3b3b3b', [side * 0.1, 0.8, 0.33]); // eyes (glow when awake)
      part(this.body, [0.12, 0.2, 0.14], DARK, [side * 0.18, 0.08, 0.12]); // feet
    }
    this.eyes = this.body.children.filter((c) => c.position.z === 0.33);
    for (const eye of this.eyes) eye.material.emissive.set('#ff3b3b');
    this.wings = [-1, 1].map((side) => {
      const wing = new THREE.Group();
      wing.position.set(side * 0.25, 0.55, -0.1);
      part(wing, [0.7, 0.06, 0.45], DARK, [side * 0.38, 0, 0]);
      part(wing, [0.4, 0.05, 0.3], STONE, [side * 0.8, 0.02, -0.05]);
      if (this.species === 'amberGargoyle') part(wing, [.2, .2, .13], '#ffb531', [side * .88, .14, 0]);
      this.body.add(wing);
      return { wing, side };
    });
    part(this.body, [0.1, 0.1, 0.4], DARK, [0, 0.25, -0.4]); // tail
  }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    const player = game.player;
    const p = player.object3d.position;
    goal.set(p.x, p.y + 1, p.z);
    this.retreatTimer -= dt;
    const dist = pos.distanceTo(goal);
    this.awake = this.chasing({ ...toPlayer, dist }, this.stats.notice);
    const attacking = this.awake && this.retreatTimer <= 0;
    if (!this.awake) goal.copy(this.home);
    else if (!attacking) goal.set(pos.x - toPlayer.x * 3, pos.y + 2, pos.z - toPlayer.z * 3);
    const detour = this.avoid?.routeFlight(pos, goal);
    if (attacking && !detour && dist <= this.stats.specialRange && this.tryMove(toPlayer, this.fall)) return;

    const to = goal.sub(pos);
    const d = to.length();
    if (d < 0.1) {
      this.velocity.set(0, 0, 0);
      return;
    }
    const speed = this.awake ? this.stats.speed : 2;
    this.velocity.lerp(to.multiplyScalar(Math.min(speed, d * 3) / d), 1 - Math.exp(-4 * dt));
  }

  bitPlayer() {
    this.retreatTimer = attackTime(this.stats.retreat);
  }

  animate(dt, game) {
    const perched = !this.awake && this.object3d.position.distanceTo(this.home) < 0.2;
    for (const eye of this.eyes) eye.material.emissiveIntensity = this.awake ? 1 : 0;
    this.flap += dt * (perched ? 0 : 14);
    for (const { wing, side } of this.wings) {
      wing.rotation.z = perched ? side * 0.9 : side * Math.sin(this.flap) * 0.7; // folded when sitting
    }
    // Face the way it's flying (or the player, when close).
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    const look = this.awake ? Math.atan2(p.x - pos.x, p.z - pos.z) : this.perchFacing ?? 0;
    const turn = look - this.body.rotation.y;
    this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-6 * dt));
  }
}
