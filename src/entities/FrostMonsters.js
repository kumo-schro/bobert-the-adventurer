import { Monster, attackTime } from './Monster.js';
import { monsterStats } from '../data/db.js';
import { disposeModel, turnToward } from '../models/character.js';
import { rimehare, bellwing, hush } from '../models/FrostMonsters.js';

// All three use the same marked ground and interruption rules as the rest of
// the islands. Only the marked attack hurts, so running past them is safe.
class FrostMonster extends Monster {
  constructor(spot, options) {
    super({ x: spot.x, z: spot.z, touchDamage: false, ...options });
  }

  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(this.stats.specialCooldown), windup: attackTime(this.stats.specialWindup) };
  }

  onRemove(game) {
    super.onRemove(game);
    disposeModel(this.object3d);
  }

  // While aiming, face the locked direction even if Bobert runs behind us.
  face(dt, to) {
    turnToward(this.model, Math.atan2(to.x, to.z), dt);
  }

  approach(dt, target) {
    const p = this.object3d.position;
    const x = target.x - p.x;
    const z = target.z - p.z;
    const distance = Math.hypot(x, z);
    const scale = distance ? Math.min(this.stats.speed / distance, 1 / (dt * this.speedScale)) : 0;
    this.velocity.x = x * scale;
    this.velocity.z = z * scale;
    if (distance) this.face(dt, this.velocity);
    this.moving = distance > 0.1;
  }

  // A well-timed hit interrupts a normal foe, even before a combo finisher.
  hit(game, toPlayer, damage, how = {}) {
    if (this.interruptWith && this.special && !this.special.released && how.kind === this.interruptWith) {
      how = { ...how, finisher: true };
    }
    super.hit(game, toPlayer, damage, how);
  }
}

export class Rimehare extends FrostMonster {
  constructor(spot) {
    super(spot, { stats: monsterStats('rimehare'), radius: 0.62, barHeight: 2.76, colors: ['#97eaff', '#ff668a', '#ffffff'] });
    this.model = rimehare(this.body);
    this.weakTo = ['thrust', 'fire'];
    this.interruptWith = 'thrust';
  }

  think(dt, game, to) {
    const hunting = this.chasing(to, this.stats.notice, !game.player.boat && !game.player.swimming);
    if (hunting && this.tryMove(to, { shape: 'line', rush: true, hint: 'Ice track! Step aside' })) return;
    this.approach(dt, hunting ? game.player.object3d.position : this.home);
  }

  animate(dt, game) {
    const move = this.special;
    const stride = this.moving && !move && !this.opportunity ? Math.sin(game.elapsed * 12) : 0;
    if (move) this.face(dt, move.dir);
    const lean = move ? (move.released ? 1 : 1 - move.time / move.windup) : 0;
    this.model.ears.rotation.x = -1.36 * lean - 0.12 + Math.sin(game.elapsed * 4) * 0.09;
    this.body.rotation.z = 0.1 * stride;
    for (const { foot, s } of this.model.skates) {
      foot.position.z = s * (stride * 0.18 + lean * 0.25);
      foot.rotation.y = s * (this.rest > 0 ? 0.62 : 0.15 - stride * 0.15);
    }
    if (move?.released) game.particles?.burst(this.object3d.position, { count: 2, colors: this.colors, size: 0.1, speed: 2, life: 0.32 });
  }
}

export class Bellwing extends FrostMonster {
  constructor(spot) {
    const stats = monsterStats('bellwing');
    super(spot, { stats, y: stats.hover, radius: 0.63, barHeight: 1.9, flying: true, colors: ['#ff6792', '#ffe767', '#fff6d6'] });
    this.overGround = true;
    this.model = bellwing(this.body);
    this.weakTo = ['arrow', 'spirit'];
    this.interruptWith = 'arrow';
  }

  think(dt, game, to) {
    const hunting = this.chasing(to, this.stats.notice, !game.player.boat && !game.player.swimming);
    if (hunting && this.tryMove(to, { shape: 'target', hint: 'Chime! Leave the circle' })) {
      game.sound?.play('note', { pitch: 2 });
      return;
    }
    this.approach(dt, hunting ? game.player.object3d.position : this.home);
  }

  // Remain in sword reach throughout the rest, even after a hit. Use the
  // actual altitude for collision and aiming, not just a visual dip.
  fly(dt) {
    if (this.stunTimer <= 0 || this.downTimer > 0 || this.rest > 0) this.velocity.y = 0;
    super.fly(dt);
    if (this.stunTimer > 0 && !this.opportunity) return;
    const p = this.object3d.position;
    const height = this.game.heightAt(p.x, p.z) + (this.opportunity ? 0 : this.stats.hover);
    const step = dt * (this.opportunity ? this.stats.landingSpeed : this.stats.speed);
    p.y += Math.max(-step, Math.min(step, height - p.y));
  }

  animate(dt, game) {
    const t = game.elapsed;
    const aiming = this.special;
    if (aiming) this.face(dt, aiming.dir);
    this.model.tail.rotation.x = 0.2 + Math.sin(t * (aiming ? 19 : 5)) * (aiming ? 1.05 : 0.24);
    this.body.position.y = this.opportunity ? 0 : Math.sin(t * 6) * 0.12;
    const flap = this.opportunity ? -0.34 : aiming ? 0.95 : Math.sin(t * 12) * 0.75;
    for (const { wing, s } of this.model.wings) wing.rotation.z = s * flap;
  }
}

const songs = [
  [{ shape: 'ring', hint: 'Bell ring! Get close' }, { shape: 'target', hint: 'Snowfall! Leave the spot' }],
  [{ shape: 'cross', hint: 'Ice paths! Go diagonally' }, { shape: 'twins', hint: 'Two bells! Stay between' }],
  [{ shape: 'cross', hint: 'Jump as the marks fill' }, { shape: 'twins', hint: 'Move in between bells' }],
];

export class TheHush extends FrostMonster {
  constructor(spot) {
    super(spot, { stats: monsterStats('theHush'), radius: 1.65, barHeight: 7, colors: ['#60ffdf', '#779bff', '#ff9af7', '#ffffff'] });
    this.boss = 'The Hush';
    this.model = hush(this.body);
    this.weakTo = ['fire', 'spirit'];
    this.songStage = 0;
    this.beat = 0;
  }

  get stageThresholds() {
    return [this.stats.stageTwoAt, this.stats.stageThreeAt];
  }

  get stage() {
    const fraction = this.health / this.maxHealth;
    return fraction <= this.stats.stageThreeAt ? 3 : fraction <= this.stats.stageTwoAt ? 2 : 1;
  }

  get enraged() {
    return this.stage > 1;
  }

  get battleHint() {
    return 'Hit when the owl bows';
  }

  get opening() {
    if (this.special?.shape === 'twins') return 'Hit between the bells!';
  }

  think(dt, game, to) {
    const p = game.player.object3d.position;
    const inArena = Math.hypot(p.x - this.home.x, p.z - this.home.z) <= this.stats.guardRadius + this.stats.specialRange;
    if (!this.chasing(to, this.stats.notice, inArena && !game.player.boat && !game.player.swimming)) {
      this.approach(dt, this.home);
      return;
    }
    const stage = this.stage;
    const song = songs[stage - 1];
    const beat = stage === this.songStage ? this.beat : 0;
    if (this.tryMove(to, song[beat])) {
      this.songStage = stage;
      this.beat = (beat + 1) % song.length;
      // One warning and one hit, even where two markings overlap.
      if (stage === 3) {
        const { origin, range, contactReach } = this.special;
        this.special.circle(origin, range, Math.max(0, range - contactReach));
      }
      game.sound?.play('note', { pitch: [0.5, 0.75, 1][stage - 1] });
    } else if (to.dist > this.stats.specialRange) {
      const target = p.clone().sub(this.home);
      target.y = 0;
      target.clampLength(0, this.stats.guardRadius);
      this.approach(dt, target.add(this.home));
    } else this.face(dt, to);
  }

  finishMove(completed = true) {
    const finale = this.special && completed && this.songStage === 3;
    super.finishMove(completed);
    if (finale) this.rest = attackTime(this.stats.finalRest);
  }

  animate(dt, game) {
    const t = game.elapsed;
    const { head, wings, chest, antlers } = this.model;
    const move = this.special;
    if (move) this.face(dt, move.dir);
    const bow = this.rest > 0 || this.downTimer > 0;
    const spread = move ? 1 - move.time / move.windup : 0;
    const tilt = bow ? 0.55 : -0.15 * spread + 0.05 * Math.sin(t * 2);
    head.rotation.x += (tilt - head.rotation.x) * (1 - Math.exp(-9 * dt));
    head.rotation.z = bow ? 0.18 : Math.sin(t * 1.8) * 0.07;
    chest.rotation.z = Math.sin(t * 10) * spread * 0.62;
    const wingAngle = bow ? -1 : -0.69 + 1.7 * spread + Math.sin(t * 3) * 0.11;
    for (const { wing, s } of wings) wing.rotation.z += (s * wingAngle - wing.rotation.z) * (1 - Math.exp(-11 * dt));
    // The crown changes color with the melody. Flashing after a hit takes priority.
    if (!this.flashing) {
      const light = antlers.children[0].material;
      light.emissive.set(['#22ffe2', '#ac60ff', '#ff4d9b'][this.stage - 1]);
      light.emissiveIntensity = 0.2 + spread;
    }
  }
}
