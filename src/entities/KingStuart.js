import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { createCharacter, poseWalk } from '../models/character.js';
import { part } from './creaturePart.js';
import { LOOKS } from '../models/people.js';
import { monsterStats } from '../data/db.js';

// His numbers (and his guards'): kingStuart and tulaneGuard in src/data/monsters.json.
const S = monsterStats('kingStuart');
const GUARD = monsterStats('tulaneGuard');
const SWEEP = 0.3; // the big sideways sweep, after the wind-up
const SWEEP_ANGLE = 1.25; // how far round it reaches either side (radians)

const warningMaterial = new THREE.MeshBasicMaterial({ color: '#ff3b1f', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });

/**
 * King Stuart of Tulane, the last boss. He marches at you behind his big shield, which blocks
 * every hit from the front (swing round behind him, or use a spin attack or a Sky Strike, which
 * come from every side). When he's close he raises his sword, the ground in front of him glows
 * red, and he SWEEPS. At half health he calls his guards.
 */
export class KingStuart extends Monster {
  constructor({ x, z }) {
    super({ x, z, stats: S, radius: 0.7, barHeight: 2.9, colors: ['#ffcf3f', '#c0392b', '#ffffff'], touchDamage: false });
    this.boss = 'King Stuart';
    this.model = createCharacter(LOOKS.king.colors);
    LOOKS.king.decorate(this.model);
    part(this.model.handR, [0.14, 1.5, 0.08], '#e8edf2', [0, -0.1, 0.75]).rotation.x = Math.PI / 2; // big sword
    part(this.model.handR, [0.5, 0.1, 0.14], '#ffcf3f', [0, 0, 0.1]);
    this.shield = part(this.model.handL, [0.14, 0.9, 0.7], '#2f5fb8', [0.12, 0.1, 0.25]); // tall blue shield
    part(this.model.handL, [0.16, 0.36, 0.3], '#ffcf3f', [0.13, 0.1, 0.25]);
    this.body.add(this.model.root);
    this.facing = Math.PI;
    this.state = 'walk';
    this.timer = attackTime(S.firstSweepDelay);
    this.walkPhase = 0;
    this.calledGuards = false;
    this.warning = new THREE.Mesh(new THREE.CircleGeometry(1, 24, -SWEEP_ANGLE, SWEEP_ANGLE * 2), warningMaterial);
    this.warning.rotation.x = -Math.PI / 2;
    this.warning.position.y = 0.06;
    this.warning.visible = false;
    this.object3d.add(this.warning);
  }

  /** (For monsterXp) the sword sweep. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(S.sweepCooldown), windup: attackTime(S.sweepWindup) };
  }

  /** Is the player in front of him (inside his shield)? */
  inFront(game, angle = S.shieldAngle) {
    const pos = this.object3d.position;
    const p = game.player.object3d.position;
    const toward = Math.atan2(p.x - pos.x, p.z - pos.z);
    return Math.abs(Math.atan2(Math.sin(toward - this.facing), Math.cos(toward - this.facing))) < angle;
  }

  /** A normal sword swing from the front just bounces off his shield. */
  dodges(game) {
    return !this.opportunity && !this.special && !game.player.spinning && this.state === 'walk' && this.inFront(game);
  }

  /** CLANG! (It's a block, not a dodge, but it works the same way.) */
  dodge(game) {
    const pos = this.object3d.position;
    game.sound?.play('block');
    game.particles?.burst(new THREE.Vector3(pos.x + Math.sin(this.facing) * 0.6, pos.y + 1.2, pos.z + Math.cos(this.facing) * 0.6), { count: 12, colors: ['#ffffff', '#ffe66b'], speed: 4, size: 0.1, life: 0.3 });
  }

  /** Arrows from the front are blocked too; a Sky Strike comes down on every side at once. */
  hit(game, toPlayer, damage, how = {}) {
    if (!how.skyStrike && this.dodges(game)) {
      this.dodge(game);
      return;
    }
    super.hit(game, toPlayer, damage, how);
    this.stunTimer = 0; // a king doesn't get knocked about
    this.velocity.set(0, 0, 0);
    if (!this.calledGuards && this.health > 0 && this.enraged) this.callGuards(game);
  }

  /** The guards he called (KingQuest sends them away if the fight starts over). */
  guards = [];

  callGuards(game) {
    this.calledGuards = true;
    game.questLog?.toast('King Stuart calls his guards!');
    const pos = this.object3d.position;
    const guards = S.guards;
    for (let i = 0; i < guards; i++) {
      const a = this.facing + Math.PI + (i - (guards - 1) / 2) * 1.2;
      this.guards.push(this.summon(game, new TulaneGuard({ x: pos.x + Math.sin(a) * 5, z: pos.z + Math.cos(a) * 5 })));
    }
  }

  get opening() {
    return this.state === 'rest' && 'Shield down! Hit now!';
  }

  get canRetreat() {
    return this.state === 'walk';
  }

  get battleHint() {
    if (this.state === 'walk') return (this.knowsWeakness && 'Spin or get behind his shield');
    return 'Sweep! Dodge behind him';
  }

  interrupt() {
    this.warning.visible = false;
    this.state = 'rest';
    this.timer = attackTime(S.rest);
  }

  get signatureMove() { return { shape: 'line', rush: true, hint: 'Lead him into a guard, then dodge!' }; }

  walk(dt, game) {
    super.walk(dt, game);
    const move = this.special;
    if (!move?.released) return;
    const at = this.object3d.position;
    // A charge knocks both off their feet if the formation breaks.
    // Resolve before the rush can hit Bobert on the far side of a guard.
    for (const guard of game.monsters) {
      if (guard.species !== 'tulaneGuard' || guard.echo !== this.echo || guard.downTimer > 0) continue;
      const p = guard.object3d.position;
      if (!move.zones[0].hits(p) || at.distanceTo(p) > this.radius + guard.radius + S.clashReach) continue;
      guard.knockDown();
      this.knockDown();
      game.cameraRig?.shake(.25);
      game.sound?.play('block', { pitch: .65, volume: 1.35 });
      game.floatText?.(at.clone().setY(at.y + 2.8), 'Formation broken!', 'perfect');
      game.particles?.burst(at, { count: 30, colors: this.colors, speed: 5, size: .19, up: 4 });
      break;
    }
  }

  think(dt, game, toPlayer) {
    const want = Math.atan2(toPlayer.x, toPlayer.z);
    const turn = Math.atan2(Math.sin(want - this.facing), Math.cos(want - this.facing));
    this.timer -= dt;
    this.moving = 0;
    if (this.state === 'walk') {
      if (this.backOffTime > 0) return; // a charge can end within sweep range
      if (this.enraged && this.chargeNext && this.timer <= 0 && this.tryMove(toPlayer, this.signatureMove)) {
        this.chargeNext = false;
        return;
      }
      this.facing += turn * (1 - Math.exp(-4 * dt));
      const speed = toPlayer.dist > 2 && !toPlayer.playerDown ? S.speed : 0;
      this.velocity.x = Math.sin(this.facing) * speed;
      this.velocity.z = Math.cos(this.facing) * speed;
      this.moving = speed;
      if (this.timer <= 0 && toPlayer.dist < S.sweepRange + 0.5 && !toPlayer.playerDown) {
        this.state = 'windup';
        this.timer = attackTime(S.sweepWindup);
        this.warning.scale.setScalar(S.sweepRange);
        this.warning.visible = true;
      }
    } else if (this.state === 'windup') {
      this.velocity.x = this.velocity.z = 0;
      if (this.timer <= 0) {
        this.state = 'sweep';
        this.timer = SWEEP;
        this.hitThisSweep = false;
        game.sound?.play('swish', { volume: 1.6 });
      }
    } else if (this.state === 'sweep') {
      this.velocity.x = this.velocity.z = 0;
      const player = game.player;
      if (!this.hitThisSweep && !player.dead && toPlayer.dist < S.sweepRange && this.inFront(game, SWEEP_ANGLE)) {
        this.hitThisSweep = true;
        const pos = this.object3d.position;
        player.takeDamage(game, this.power, pos.x, pos.z);
      }
      if (this.timer <= 0) {
        this.state = 'rest';
        this.chargeNext = true;
        this.timer = attackTime(S.rest);
        this.warning.visible = false;
      }
    } else {
      this.velocity.x = this.velocity.z = 0;
      if (this.timer <= 0) {
        this.state = 'walk';
        this.timer = attackTime(S.sweepCooldown);
        this.startRetreat();
      }
    }
  }

  /** He goes down in a burst of gold. */
  defeat(game) {
    this.warning.visible = false;
    const where = this.object3d.position.clone();
    game.particles?.burst(where.clone().setY(where.y + 1.5), { count: 80, colors: ['#ffcf3f', '#c0392b', '#ffffff', '#2f5fb8'], speed: 8, size: 0.22, life: 1.6 });
    game.cameraRig?.shake(0.6);
    // His guards drop their spears and run off.
    for (const guard of this.guards) {
      if (!game.monsters.includes(guard)) continue;
      const at = guard.object3d.position;
      game.particles?.burst(at.clone().setY(at.y + 1), { count: 20, colors: ['#ffffff', '#c9d3dd'], speed: 4, size: 0.16 });
      game.remove(guard);
    }
    super.defeat(game);
  }

  animate(dt) {
    const { root, armR, armL } = this.model;
    root.rotation.y = this.facing;
    this.warning.rotation.z = this.facing - Math.PI / 2;
    this.walkPhase += dt * (this.moving ? 6 : 0);
    poseWalk(this.model, this.walkPhase, this.moving ? 0.8 : 0);
    armL.rotation.x = this.special ? -1.35 : this.opportunity ? -.15 : -.9;
    armL.rotation.z = -0.4;
    if (this.state === 'windup') {
      armR.rotation.x = -2.6; // sword high over his head
      armR.rotation.z = 0.6;
    } else if (this.state === 'sweep') {
      const t = 1 - this.timer / SWEEP;
      armR.rotation.x = -1.4;
      armR.rotation.z = 1.2 - t * 2.6; // the sweep, from his right side across to his left
    } else {
      armR.rotation.x = -0.4;
      armR.rotation.z = 0.1;
    }
  }
}

/** A Tulane guard: a soldier with a spear, called by King Stuart. */
export class TulaneGuard extends Monster {
  constructor({ x, z }) {
    super({ x, z, stats: GUARD, radius: 0.5, barHeight: 2.3, colors: ['#2f5fb8', '#b0b6bd', '#ffcf3f'] });
    this.model = createCharacter(LOOKS.soldier.colors);
    LOOKS.soldier.decorate(this.model);
    this.body.add(this.model.root);
    this.walkPhase = 0;
  }

  get signatureMove() { return { shape: 'line' }; }

  think(dt, game, toPlayer) {
    const chasing = this.chasing(toPlayer, GUARD.notice, !game.player.swimming);
    if (chasing && (this.flank(toPlayer) || this.tryMove(toPlayer, this.signatureMove))) return;
    const speed = chasing ? GUARD.speed : 0;
    this.velocity.x = chasing ? toPlayer.x * speed : 0;
    this.velocity.z = chasing ? toPlayer.z * speed : 0;
    this.moving = speed;
  }

  animate(dt, game) {
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    this.model.root.rotation.y = Math.atan2(p.x - pos.x, p.z - pos.z);
    this.walkPhase += dt * (this.moving ? 7 : 0);
    poseWalk(this.model, this.walkPhase, this.moving ? 1 : 0);
  }
}
