import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { part } from './creaturePart.js';
import { monsterStats } from '../data/db.js';

// The regular eel and its huge cousin, the sea serpent. Their numbers are in src/data/monsters.json
// ("eel" and "seaSerpent"); here's only how they look.
const KINDS = {
  eel: { stats: 'eel', segments: 7, green: '#2f8f5b' },
  serpent: { stats: 'seaSerpent', segments: 11, green: '#2b6f8f' },
};

/**
 * A zappy electric eel guarding the rocks around the tower island. It rears up out of the
 * water, crackling, then lunges at swimmers and zaps them.
 * new Eel(spot, { kind: 'serpent' }) is the sea serpent: a big fast eel.
 */
export class Eel extends Monster {
  constructor({ x, z }, { kind = 'eel' } = {}) {
    const k = KINDS[kind];
    const stats = monsterStats(k.stats);
    const scale = stats.size;
    super({
      x,
      z,
      stats,
      radius: 0.75 * scale,
      barHeight: 2.6 * scale,
      colors: [k.green, '#ffe94a', '#ffffff'],
      aquatic: true,
    });
    this.kind = k;
    this.scale = scale;
    if (kind === 'serpent') this.boss = 'The Sea Serpent';
    this.body.scale.setScalar(scale);
    this.lungeTimer = 0;
    this.windTimer = 0;
    this.touchDamage = false; // (only while it lunges: see think())
    this.lungeCooldown = attackTime(stats.firstLungeDelay);
    this.retreatTimer = 0;
    this.sparkTimer = 0;
    this.wave = 0;
    this.rear = 1.5;
    this.wanderAngle = Math.random() * Math.PI * 2;
    this.buildModel();
    this.batchBody();
  }

  /** (For monsterXp) the lunge. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(this.stats.lungeCooldown), windup: attackTime(this.stats.lungeWindup) };
  }

  buildModel() {
    const green = this.kind.green;
    const light = new THREE.Color(green).offsetHSL(0, 0, 0.08).getStyle();
    const stripe = { emissive: '#ffe94a' };
    this.segments = [];
    for (let i = 0; i < this.kind.segments; i++) {
      const seg = new THREE.Group();
      const size = 0.42 - (i / this.kind.segments) * 0.2;
      part(seg, [size, size, 0.5], i % 2 ? light : green, [0, 0, 0]);
      part(seg, [size + 0.02, 0.08, 0.2], '#ffe94a', [0, size / 2, 0], stripe).material.emissiveIntensity = 0.6;
      this.body.add(seg);
      this.segments.push(seg);
    }
    // Head on the first segment
    const head = this.segments[0];
    part(head, [0.5, 0.44, 0.55], green, [0, 0.05, 0.4]);
    part(head, [0.4, 0.12, 0.3], '#d9293f', [0, -0.12, 0.62]); // open mouth
    for (const side of [-1, 1]) {
      part(head, [0.1, 0.1, 0.06], '#ffe94a', [side * 0.17, 0.18, 0.66], { emissive: '#ffe94a' }).material.emissiveIntensity = 1;
      part(head, [0.06, 0.2, 0.18], '#ffe94a', [side * 0.27, 0.22, 0.25], stripe); // frills
    }
  }

  get battleHint() {
    return this.windTimer > 0 || this.lungeTimer > 0 ? 'Zap! Swim sideways' : (this.knowsWeakness && 'Try a thrust or ice');
  }

  get opening() {
    return this.retreatTimer > 0 && 'Hit its tail!';
  }

  get canRetreat() {
    return this.windTimer <= 0 && this.lungeTimer <= 0;
  }

  interrupt() {
    this.touchDamage = false;
    this.lungeTimer = this.windTimer = 0;
    this.lungeCooldown = attackTime(this.stats.lungeCooldown);
  }

  canSwimAt(game, x, z) {
    // The coast extends beyond the walking edge, and the tail swings out
    // behind the head when turning. The Echo Arena has its own boundary.
    return super.canSwimAt(game, x, z) && (this.echo ||
      !game.isWalkable(x, z, -(2.5 + this.segments.length * .42 * this.scale)));
  }

  get signatureMove() { return { shape: 'ring', hint: 'Spark ring! Swim close' }; }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    const hx = this.home.x - pos.x;
    const hz = this.home.z - pos.z;
    const fromHome = Math.hypot(hx, hz);
    const player = game.player;
    // Start to swim away even if the player dodged the zap.
    if (this.lungeTimer > 0 && (this.lungeTimer -= dt) <= 0 && player.swimming) this.startRetreat();
    this.lungeCooldown -= dt;
    this.retreatTimer -= dt;

    let dirX;
    let dirZ;
    const S = this.stats;
    let speed = S.speed;
    const prey = player.object3d.position;
    const hunting = this.chasing(toPlayer, S.notice, player.swimming &&
      (this.echo || !game.isWalkable(prey.x, prey.z, -3)));
    if (!hunting && (this.windTimer > 0 || this.lungeTimer > 0)) this.interrupt();
    if (hunting && this.enraged && this.windTimer <= 0 && this.lungeTimer <= 0 && this.retreatTimer <= 0 && this.tryMove(toPlayer, this.signatureMove)) return;
    if (this.retreatTimer > 0 || (!hunting && fromHome > 4)) {
      dirX = hx / (fromHome || 1);
      dirZ = hz / (fromHome || 1);
    } else if (hunting) {
      const aim = this.lungeTimer > 0 ? this.aim : toPlayer;
      dirX = aim.x;
      dirZ = aim.z;
      if (this.windTimer > 0) {
        // Rearing up, crackling: the lunge is coming!
        this.windTimer -= dt;
        speed = 0;
        if (this.windTimer <= 0) this.lungeTimer = S.lungeTime;
      } else {
        if (this.lungeTimer <= 0 && this.lungeCooldown <= 0 && toPlayer.dist < S.lungeRange) {
          this.windTimer = attackTime(S.lungeWindup);
          this.aim = toPlayer;
          this.lungeCooldown = attackTime(S.lungeCooldown);
          this.sparkTimer = 0;
        }
        speed = this.lungeTimer > 0 ? S.lungeSpeed : S.speed;
      }
    } else {
      this.wanderAngle += (Math.random() - 0.5) * 3 * dt;
      dirX = Math.sin(this.wanderAngle);
      dirZ = Math.cos(this.wanderAngle);
      speed = 1;
    }
    // Turn away before getting pinned against a curved shore.
    if (!this.canSwimAt(game, pos.x + dirX * this.radius, pos.z + dirZ * this.radius)) {
      this.interrupt();
      this.retreatTimer = attackTime(S.retreat);
      this.wanderAngle = Math.atan2(-dirX, -dirZ);
      dirX = fromHome > this.radius ? hx / fromHome : -dirX;
      dirZ = fromHome > this.radius ? hz / fromHome : -dirZ;
      speed = S.speed;
    }
    this.velocity.x += (dirX * speed - this.velocity.x) * (1 - Math.exp(-6 * dt));
    this.velocity.z += (dirZ * speed - this.velocity.z) * (1 - Math.exp(-6 * dt));
    this.touchDamage = this.lungeTimer > 0; // it only zaps when it lunges (not just by bumping into you)
  }

  /** Zap! Then slither back to the rocks. */
  bitPlayer() {
    this.retreatTimer = attackTime(this.stats.retreat);
    this.sparkTimer = 0;
  }

  animate(dt, game) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.2) {
      const turn = Math.atan2(this.velocity.x, this.velocity.z) - this.body.rotation.y;
      this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-6 * dt));
    }
    // Head reared up out of the water, body curving down behind it and wiggling side to side.
    const t = this.wave += dt * (3 + speed);
    const target = this.windTimer > 0 ? 2.3 : this.lungeTimer > 0 ? 1.9 : 1.5;
    const rear = this.rear += (target - this.rear) * (1 - Math.exp(-10 * dt));
    this.segments.forEach((seg, i) => {
      const k = i / (this.kind.segments - 1);
      seg.position.set(Math.sin(t - i * 0.9) * 0.22 * k, rear * (1 - k) ** 1.6 - 0.1, -i * 0.42 + 0.4);
      seg.rotation.x = -0.6 * (1 - k) ** 2;
    });

    // Crackling sparks (lots while it winds up a lunge).
    this.sparkTimer -= dt;
    if (this.sparkTimer <= 0) {
      const winding = this.windTimer > 0;
      this.sparkTimer = winding ? 0.06 : 0.3 + Math.random() * 0.4;
      const p = this.object3d.position.clone();
      p.y += rear * this.scale;
      game.particles?.burst(p, { count: winding ? 6 : 3, colors: ['#ffe94a', '#ffffff'], speed: winding ? 4 : 2.5, size: winding ? 0.12 : 0.08, life: 0.3 });
      if (winding && !this.buzzed) game.sound?.play('bolt', { volume: 0.6 });
      this.buzzed = winding;
    }
  }
}
