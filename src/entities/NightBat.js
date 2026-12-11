import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { part } from '../models/character.js';
import { monsterStats } from '../data/db.js';

const FUR = '#3b2f4a';
const WING = '#2a2236';
const EAR = '#5a4670';

/**
 * A night bat on Amberfall: like a gargoyle (it nips, then flies off for a moment), but it's never
 * a statue: it flutters around in the air from the moment it appears. Bats only come out at night
 * (see PathIsle.updateBats); at dawn they fly up and away. `y` is how high it flutters.
 * `stats`: its numbers in src/data/monsters.json (nightBat; Duskwing the Bat Queen has her own).
 */
export class NightBat extends Monster {
  constructor({ x, y = 3, z }, { stats = monsterStats('nightBat'), size = 1, colors = [FUR, WING, '#ffd23f'] } = {}) {
    super({ x, y, z, stats, radius: 0.5 * size, barHeight: 1.3 * size, colors, flying: true, hitSound: 'squish' });
    this.weakTo = ['arrow', 'fire'];
    this.size = size;
    this.awake = false;
    this.retreatTimer = 0;
    this.leaving = false; // dawn: flying up and away
    this.flap = Math.random() * 10;
    this.phase = Math.random() * 10;
    this.isNightBat = true;
    this.buildModel(colors);
    this.batchBody();
  }

  /** (For monsterXp) a nip, then it flies off. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(this.stats.retreat), windup: 0 };
  }

  buildModel([fur, wing]) {
    const g = new THREE.Group();
    g.scale.setScalar(this.size);
    this.body.add(g);
    part(g, [0.42, 0.45, 0.4], fur, [0, 0.4, 0]); // body
    part(g, [0.36, 0.32, 0.34], fur, [0, 0.75, 0.06]); // head
    part(g, [0.16, 0.1, 0.1], EAR, [0, 0.68, 0.26]); // snout
    for (const side of [-1, 1]) {
      part(g, [0.1, 0.22, 0.08], EAR, [side * 0.12, 1.0, 0.04]).rotation.z = side * -0.25; // big ears
      part(g, [0.08, 0.07, 0.04], '#ffd23f', [side * 0.09, 0.8, 0.24], { emissive: '#ffb300' }); // glowing eyes
      part(g, [0.04, 0.08, 0.04], '#ffffff', [side * 0.05, 0.6, 0.25]); // little fangs
      part(g, [0.05, 0.12, 0.04], '#ff8fa3', [side * 0.12, 1.0, 0.085]).rotation.z = side * -0.25; // pink inside the ears
      part(g, [0.12, 0.08, 0.06], EAR, [side * 0.12, 0.16, 0.06]); // little feet
    }
    this.wings = [-1, 1].map((side) => {
      const w = new THREE.Group();
      w.position.set(side * 0.2, 0.5, 0);
      part(w, [0.55, 0.05, 0.5], wing, [side * 0.3, 0, 0]);
      part(w, [0.45, 0.04, 0.35], wing, [side * 0.75, 0.02, -0.08]);
      part(w, [0.06, 0.06, 0.5], EAR, [side * 0.55, 0.03, 0]); // a wing bone
      part(w, [0.04, 0.05, 0.36], EAR, [side * 0.85, 0.04, -0.08]); // and one in the tip
      part(w, [0.08, 0.08, 0.1], EAR, [side * 0.56, 0.04, 0.28]); // a claw on the wing
      g.add(w);
      return { wing: w, side };
    });
  }

  get screech() {
    return { shape: 'fan', hint: 'Screech! Move sideways' };
  }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    if (this.leaving) {
      this.velocity.lerp(new THREE.Vector3(0, 5, 0), 1 - Math.exp(-2 * dt));
      if (pos.y > 22) game.remove(this); // gone (no coins: it just flew away)
      return;
    }
    const p = game.player.object3d.position;
    const target = new THREE.Vector3(p.x, p.y + 1, p.z);
    const dist3 = target.distanceTo(pos);
    this.retreatTimer -= dt;
    this.awake = this.chasing({ ...toPlayer, dist: dist3 }, this.stats.notice);
    if (this.awake && this.retreatTimer <= 0 && this.tryMove(toPlayer, this.screech)) return;

    let goal;
    if (!this.awake) {
      // Fluttering in loops round its home.
      const t = game.elapsed * 0.8 + this.phase;
      goal = this.home.clone().add(new THREE.Vector3(Math.sin(t) * 3, Math.sin(t * 2.3) * 0.8, Math.cos(t) * 3));
    } else if (this.retreatTimer > 0) goal = pos.clone().add(new THREE.Vector3(-toPlayer.x * 3, 2, -toPlayer.z * 3));
    else goal = target;

    const to = goal.sub(pos);
    const d = to.length() || 1;
    const speed = this.awake ? this.stats.speed : 2;
    this.velocity.lerp(to.multiplyScalar(Math.min(speed, d * 3) / d), 1 - Math.exp(-4 * dt));
  }

  /** Dawn: off it goes. */
  flyAway() {
    this.finishMove(false);
    this.leaving = true;
    this.aggro = false;
    this.touchDamage = false;
  }

  bitPlayer() {
    this.retreatTimer = attackTime(this.stats.retreat);
  }

  animate(dt, game) {
    this.flap += dt * 16;
    for (const { wing, side } of this.wings) wing.rotation.z = side * Math.sin(this.flap) * 0.8;
    this.body.position.y = Math.sin(this.flap * 0.5) * 0.06;
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    const v = this.velocity;
    const look = this.awake ? Math.atan2(p.x - pos.x, p.z - pos.z) : Math.atan2(v.x, v.z);
    const turn = look - this.body.rotation.y;
    this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-6 * dt));
  }
}
