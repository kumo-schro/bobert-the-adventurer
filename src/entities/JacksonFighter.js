import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { monsterStats } from '../data/db.js';

// He circles you (closer, or out of reach of a charged spin), draws back his practice sword, darts
// in and jabs, then rests. His numbers: masterJackson in src/data/monsters.json.
const S = monsterStats('masterJackson');
const JAB_TIME = 0.2; // the shortest dart in

/**
 * Master Jackson in his duel. He's the master of dodging: every sword swing, arrow and Sky Strike
 * misses as he leaps aside. Only a spin attack (it comes from every side at once) can catch him.
 * He circles you, then darts in with quick jabs of his wooden practice sword. He's no fool: when
 * your sword sparkles with a charged spin he keeps out of reach, so let it go as he darts in.
 * When beaten he bows.
 */
export class JacksonFighter extends Monster {
  constructor({ x, z }, model) {
    super({
      x,
      z,
      stats: S,
      radius: 0.6,
      barHeight: 2.6,
      colors: ['#ff8a1f', '#d9293f', '#ffffff'],
      touchDamage: false,
    });
    this.boss = 'Master Jackson';
    this.model = model;
    this.body.add(model.root);
    this.noCoins = true; // a master, not a monster
    this.state = 'circle';
    this.timer = attackTime(S.firstJabDelay);
    this.circleDir = 1;
    this.walkPhase = 0;
    this.dodged = 0;
  }

  /** (For monsterXp: masters give none, but it's his strongest.) A jab. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(S.recover), windup: attackTime(S.jabWindup) };
  }

  /** Anything but a spin attack misses. */
  dodges(game) {
    return !game.player.spinning;
  }

  /** Leap sideways out of the way. */
  dodge(game, toPlayer) {
    this.finishMove(false);
    const side = Math.random() < 0.5 ? 1 : -1;
    this.velocity.set(-toPlayer.z * side * S.dodgeSpeed, 4, toPlayer.x * side * S.dodgeSpeed);
    this.onGround = false;
    this.stunTimer = 0.25; // keeps the leap going
    this.state = 'circle';
    this.timer = attackTime(S.afterDodge);
    const pos = this.object3d.position;
    game.particles?.burst(new THREE.Vector3(pos.x, pos.y + 0.3, pos.z), { count: 10, colors: ['#ffffff', '#c9a46b'], speed: 2.5, size: 0.14, life: 0.35 });
    game.sound?.play('dodge');
    this.dodged++;
    if (this.dodged === 1 || this.dodged % 6 === 0) game.questLog?.toast(this.knowsWeakness ? 'Master Jackson dodged it! Try a spin.' : 'Master Jackson dodged it! Check the Field Guide.');
  }

  /** Arrows and Sky Strikes are dodged too. Spins land, but he doesn't flinch. */
  hit(game, toPlayer, damage, how) {
    if (this.dodges(game)) {
      this.dodge(game, toPlayer);
      return;
    }
    super.hit(game, toPlayer, damage, how);
    this.finishMove(false);
    this.runNext = true;
    this.stunTimer = 0;
    this.velocity.set(0, 0, 0);
    this.state = 'circle';
    this.timer = attackTime(S.afterHit);
  }

  get battleHint() {
    if (this.state === 'windup' || this.state === 'jab') return this.knowsWeakness ? 'Jab! Release your spin' : 'Jab! Dodge!';
    return (this.knowsWeakness && 'Hold attack for a spin');
  }

  get opening() {
    return this.state === 'recover' && (this.knowsWeakness ? 'Spin now!' : 'He’s resting!');
  }

  get canRetreat() {
    return this.state === 'circle';
  }

  think(dt, game, toPlayer) {
    if (this.stunTimer > 0) return; // mid-leap
    this.timer -= dt;
    this.moving = 0;
    if (toPlayer.playerDown) {
      this.velocity.x = this.velocity.z = 0;
      return;
    }
    if (this.state === 'circle') {
      if (this.backOffTime > 0) return; // finish stepping back before the next jab
      if (this.enraged && this.runNext && this.timer <= 0 && this.tryMove(toPlayer, { shape: 'line', rush: true, hint: this.knowsWeakness ? 'Running thrust! Spin!' : 'Running thrust! Step aside!' })) {
        this.runNext = false;
        return;
      }
      // Circle round you, keeping his distance (more of it if your spin is charged).
      // He can tell when you're holding back a spin (and he won't walk into one).
      const wary = (game.player.spinCharge ?? 0) > 0.15 || game.player.spinning;
      const away = toPlayer.dist - (wary ? S.waryDistance : S.circleDistance);
      const pull = wary ? 3 : 1.5;
      const vx = toPlayer.x * away * pull - toPlayer.z * this.circleDir * S.speed;
      const vz = toPlayer.z * away * pull + toPlayer.x * this.circleDir * S.speed;
      const len = Math.hypot(vx, vz) || 1;
      const speed = Math.min(wary && away < 0 ? S.speed * 2.8 : S.speed * 1.4, len);
      this.velocity.x = (vx / len) * speed;
      this.velocity.z = (vz / len) * speed;
      this.moving = speed;
      if (this.timer <= 0 && toPlayer.dist < S.waryDistance + 1.5) {
        this.state = 'windup';
        this.timer = attackTime(S.jabWindup);
      }
    } else if (this.state === 'windup') {
      this.velocity.x = this.velocity.z = 0;
      if (this.timer <= 0) {
        this.state = 'jab';
        this.timer = Math.max(JAB_TIME, (toPlayer.dist - 1) / S.jabSpeed); // all the way in
        this.jabHit = false;
        this.jabDir = { x: toPlayer.x, z: toPlayer.z };
        game.sound?.play('swish');
      }
    } else if (this.state === 'jab') {
      this.velocity.x = this.jabDir.x * S.jabSpeed;
      this.velocity.z = this.jabDir.z * S.jabSpeed;
      this.moving = S.jabSpeed;
      const player = game.player;
      if (!this.jabHit && !player.dead && toPlayer.dist < S.jabReach) {
        this.jabHit = true;
        const pos = this.object3d.position;
        player.takeDamage(game, this.power, pos.x, pos.z);
      }
      if (this.timer <= 0) {
        this.state = 'recover';
        this.runNext = true;
        this.timer = attackTime(S.recover);
      }
    } else {
      this.velocity.x = this.velocity.z = 0;
      if (this.timer <= 0) {
        this.state = 'circle';
        this.timer = attackTime(S.circleMin + Math.random() * (S.circleMax - S.circleMin));
        this.startRetreat();
        if (Math.random() < 0.4) this.circleDir = -this.circleDir;
      }
    }
  }

  /** He bows instead of bursting. */
  defeat(game) {
    const where = this.object3d.position.clone();
    game.particles?.burst(where.clone().setY(where.y + 1.5), { count: 40, colors: ['#ff8a1f', '#ffd23f', '#ffffff'], speed: 5, size: 0.16 });
    game.remove(this);
    this.onDefeated?.(where);
  }

  animate(dt, game) {
    const { root, armR, armL, legL, legR } = this.model;
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    root.rotation.y = Math.atan2(p.x - pos.x, p.z - pos.z);
    this.walkPhase += dt * (this.moving ? 4 + this.moving : 0);
    legL.rotation.x = Math.sin(this.walkPhase) * 0.6;
    legR.rotation.x = -Math.sin(this.walkPhase) * 0.6;
    armL.rotation.x = -0.5; // guard up
    if (this.state === 'windup') armR.rotation.x = 0.9; // sword drawn back
    else if (this.state === 'jab') armR.rotation.x = -1.6; // thrust forward
    else armR.rotation.x = -0.5 + Math.sin(game.elapsed * 6) * 0.1; // ready, bouncing on his toes
  }
}
