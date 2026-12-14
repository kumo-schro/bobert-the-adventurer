import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { part } from './creaturePart.js';
import { monsterStats } from '../data/db.js';
import { HEART } from '../config.js';

const S = monsterStats('velizar'); // his numbers (flames, bite, wake-up range...): src/data/monsters.json

const RED = '#a3201c';
const DARK = '#5c1310';
const BELLY = '#ff9a3d';
const HORN = '#2b2422';
const warningMaterial = new THREE.MeshBasicMaterial({ color: '#ff3b1f', transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
const flameMaterial = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });

/** A cone of fire with its tip at the origin, pointing along +Z. */
function flameCone(length, radius, material) {
  const geometry = new THREE.ConeGeometry(radius, length, 16, 1, true);
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, 0, length / 2);
  return new THREE.Mesh(geometry, material);
}

/**
 * Velizar, the dragon of the fire island. He sleeps in his lair beside the volcano until you
 * come close, then wakes with a roar. He stomps after you (never far from his lair) and breathes
 * fire: first he rears up and the ground in front of him glows red, then flames pour out in a
 * cone. Get out of the way, then hit him while he catches his breath! Get too close in front of
 * him and he bites.
 */
export class Velizar extends Monster {
  constructor({ x, z }) {
    super({ x, z, stats: S, radius: 2, barHeight: 5.2, colors: ['#ff5a1f', '#a3201c', '#ffd23f'] });
    this.boss = 'Velizar the Dragon';
    this.isVelizar = true;
    this.awake = false;
    this.state = 'walk';
    this.timer = 0;
    this.biteCooldown = 0;
    this.fireballs = true;
    this.facing = Math.PI;
    this.walkPhase = 0;
    this.buildModel();
    this.batchBody();
    this.buildFlames();
  }

  /** (For monsterXp) the fire breath. */
  get strongestAttack() {
    return { damage: S.flameDamage, cooldown: attackTime(S.flameCooldown), windup: attackTime(S.flameWindup) };
  }

  /** The red warning cone on the ground, and the fire itself (they're as big as his flames reach). */
  buildFlames() {
    const old = { warning: this.warning?.visible ?? false, flames: this.flames?.visible ?? false };
    if (this.warning) this.object3d.remove(this.warning);
    if (this.flames) this.body.remove(this.flames);
    this.flameSize = { range: S.flameRange, width: S.flameWidth };
    this.warning = new THREE.Mesh(new THREE.CircleGeometry(S.flameRange, 24, -S.flameWidth, S.flameWidth * 2), warningMaterial);
    this.warning.rotation.x = -Math.PI / 2;
    this.warning.rotation.z = this.facing - Math.PI / 2;
    this.warning.position.y = 0.06;
    this.warning.visible = old.warning;
    this.object3d.add(this.warning);
    // The fire itself: glowing cones pouring from his mouth down to the ground.
    const length = S.flameRange - 2.5;
    const radius = length * Math.tan(S.flameWidth);
    this.flames = new THREE.Group();
    this.flames.add(flameCone(length, radius, flameMaterial('#ff4a12', 0.55)), flameCone(length * 0.85, radius * 0.55, flameMaterial('#ffd23f', 0.6)));
    this.flames.position.set(0, 3.2, 3.4);
    this.flames.rotation.x = 0.38; // aimed down at the ground in front of him
    this.flames.visible = old.flames;
    this.body.add(this.flames);
  }

  refreshStats() {
    super.refreshStats();
    if (this.flameSize.range !== S.flameRange || this.flameSize.width !== S.flameWidth) this.buildFlames();
  }

  buildModel() {
    const b = this.body;
    // Body, belly and back spikes
    part(b, [2.4, 1.8, 3.6], RED, [0, 2.0, 0]);
    part(b, [1.8, 0.4, 3.0], BELLY, [0, 1.15, 0.1]);
    for (let i = 0; i < 5; i++) part(b, [0.3, 0.5 - i * 0.05, 0.4], HORN, [0, 3.1, 1.2 - i * 0.65]);
    // Legs
    this.legs = [];
    for (const [x, z] of [[-1, 1.1], [1, 1.1], [-1, -1.1], [1, -1.1]]) {
      const leg = new THREE.Group();
      leg.position.set(x, 1.5, z);
      b.add(leg);
      part(leg, [0.7, 1.5, 0.8], DARK, [0, -0.75, 0]);
      part(leg, [0.8, 0.25, 1.0], HORN, [0, -1.45, 0.15]); // claws
      this.legs.push(leg);
    }
    // Neck and head (the head pivots to rear up and breathe)
    this.neck = new THREE.Group();
    this.neck.position.set(0, 2.6, 1.6);
    b.add(this.neck);
    part(this.neck, [1.0, 1.0, 1.6], RED, [0, 0.4, 0.6]).rotation.x = -0.5;
    this.head = new THREE.Group();
    this.head.position.set(0, 1.2, 1.4);
    this.neck.add(this.head);
    part(this.head, [1.3, 1.0, 1.6], RED, [0, 0, 0.3]);
    part(this.head, [1.0, 0.5, 1.0], DARK, [0, -0.25, 1.2]); // snout
    this.jaw = new THREE.Group();
    this.jaw.position.set(0, -0.45, 0.6);
    this.head.add(this.jaw);
    part(this.jaw, [1.0, 0.25, 1.4], DARK, [0, 0, 0.5]);
    this.mouthGlow = part(this.head, [0.8, 0.2, 0.9], '#ff7a1f', [0, -0.42, 1.0], { emissive: '#ff5a1f' });
    for (const s of [-1, 1]) {
      part(this.head, [0.25, 0.2, 0.1], '#ffd23f', [s * 0.4, 0.2, 1.11], { emissive: '#ffd23f' }).material.emissiveIntensity = 1.4; // eyes
      part(this.head, [0.2, 0.9, 0.25], HORN, [s * 0.45, 0.7, -0.2]).rotation.x = -0.6; // horns
      part(this.head, [0.15, 0.4, 0.15], HORN, [s * 0.5, -0.1, 1.6]); // fangs
    }
    // Wings
    this.wings = [-1, 1].map((s) => {
      const wing = new THREE.Group();
      wing.position.set(s * 1.1, 2.9, 0.4);
      b.add(wing);
      part(wing, [2.8, 0.12, 2.2], DARK, [s * 1.5, 0, -0.4]);
      part(wing, [2.8, 0.08, 0.15], HORN, [s * 1.5, 0.08, 0.7]); // the wing's bone
      part(wing, [1.6, 0.1, 1.4], '#c4402a', [s * 2.6, 0, -1.2]);
      return wing;
    });
    // Tail
    this.tail = new THREE.Group();
    this.tail.position.set(0, 1.9, -1.8);
    b.add(this.tail);
    for (let i = 0; i < 4; i++) part(this.tail, [0.9 - i * 0.18, 0.8 - i * 0.15, 1.2], i % 2 ? DARK : RED, [0, -i * 0.25, -0.6 - i * 1.1]);
    part(this.tail, [0.8, 0.6, 0.15], HORN, [0, -1.0, -5.0]); // the spade at the end
  }

  wake(game) {
    this.awake = true;
    this.timer = attackTime(S.firstFlameDelay);
    game.questLog?.toast('Velizar wakes up with a ROAR!');
    game.cameraRig?.shake(0.5);
    game.sound?.play('thump', { volume: 2 });
  }

  /** No sneak attacks from afar: asleep, he shrugs off the first hit and wakes up. */
  hit(game, toPlayer, damage = HEART, how = {}) {
    if (!this.awake) {
      this.wake(game);
      game.sound?.play('block');
      return false;
    }
    return super.hit(game, toPlayer, damage, how);
  }

  get opening() {
    return this.state === 'rest' && 'Out of breath! Hit now!';
  }

  get canRetreat() {
    return this.awake && this.state === 'walk';
  }

  get battleHint() {
    if (this.state === 'windup' || this.state === 'breathe') return 'Fire! Run to his side';
    if (this.state === 'bite') return 'Bite! Dodge!';
    return (this.knowsWeakness && 'Try ice or a thrust');
  }

  interrupt() {
    this.state = 'rest';
    this.timer = attackTime(S.rest);
    this.warning.visible = false;
    this.flames.visible = false;
  }

  get signatureMove() { return { shape: 'twins', chain: 'flight', hint: 'Fireballs! Stay in the gap' }; }

  // Leave the safe lane open through the first impact. Mark a new landing
  // site only after the player has had a chance to duck between the embers.
  followUp(move) {
    if (move.chain !== 'flight' || this.stats.diveRadius <= 0) return;
    const p = this.game.player.object3d.position;
    const aim = p.clone().sub(this.home).setY(0);
    const reach = this.echo ? this.game.arena.center.radius - this.radius - 1 : this.stats.stayNear;
    aim.clampLength(0, reach).add(this.home);
    if (this.game.isWalkable && !this.game.isWalkable(aim.x, aim.z, this.radius)) return;
    const dir = aim.clone().sub(this.object3d.position).setY(0).normalize();
    this.facing = Math.atan2(dir.x, dir.z);
    this.game.sound?.play('sweep', { pitch: .5 });
    return { shape: 'target', aim, dir, hint: 'Dive! Clear the shadow or jump', radius: this.stats.diveRadius, windup: this.stats.diveWindup };
  }

  get cameraLift() {
    return this.special?.shape === 'target' ? this.object3d.position.y - this.special.origin.y : 0;
  }

  // The editor, ranged attacks and the camera follow the same flight arc.
  dive(move) {
    const flight = THREE.MathUtils.clamp(1 - move.time / move.windup, 0, 1);
    const pos = this.object3d.position;
    const target = move.zones[0].center;
    pos.lerpVectors(move.origin, target, THREE.MathUtils.smoothstep(flight, 0, 1));
    pos.y += 4 * flight * (1 - flight) * this.stats.diveHeight;
    this.velocity.set(0, 0, 0);
  }

  walk(dt, game) {
    if (this.special?.shape !== 'target') return super.walk(dt, game);
    this.dive(this.special);
    const p = this.object3d.position;
    if (this.special.released) {
      game.cameraRig?.shake(.36);
      game.sound?.play('thump', { pitch: .6 });
      game.particles?.burst(p, { count: 44, colors: this.colors, size: .27, speed: 9, life: .6 });
    } else if (game.elapsed % .05 < dt) {
      game.particles?.burst(p, { count: 4, colors: this.colors, size: .22, speed: 4, life: .43 });
    }
  }

  recover(move, completed) {
    super.recover(move, completed);
    if (move.shape === 'target' && completed) this.rest = attackTime(this.stats.diveRest);
  }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    if (!this.awake) {
      this.velocity.x = this.velocity.z = 0;
      if (toPlayer.dist < S.notice && !toPlayer.playerDown) this.wake(game);
      return;
    }
    const wantFacing = Math.atan2(toPlayer.x, toPlayer.z);
    const turn = Math.atan2(Math.sin(wantFacing - this.facing), Math.cos(wantFacing - this.facing));
    this.timer -= dt;
    this.biteCooldown -= dt;
    this.moving = 0;
    const inFront = Math.abs(turn) < 0.8 && toPlayer.dist < S.biteRange && !toPlayer.playerDown;
    if (this.state === 'walk' && this.enraged && this.fireballs && this.tryMove(toPlayer, this.signatureMove)) {
      this.fireballs = false;
      return;
    }
    if (this.state === 'walk' && inFront && !this.bit && this.biteCooldown <= 0) {
      this.state = 'bite';
      this.bit = true;
      this.timer = attackTime(S.biteWindup);
    }
    if (this.state === 'bite') {
      this.velocity.x = this.velocity.z = 0;
      if (this.timer <= 0) {
        // SNAP!
        if (inFront && !game.player.dead) game.player.takeDamage(game, S.biteDamage + (this.power - this.damage), pos.x, pos.z);
        game.sound?.play('thwack', { volume: 1.5 });
        this.biteCooldown = attackTime(S.biteCooldown);
        this.state = 'walk';
        this.timer = attackTime(S.afterBite);
        this.startRetreat();
      }
      return;
    }
    if (this.state === 'walk') {
      this.facing += turn * (1 - Math.exp(-3 * dt));
      const fromHome = Math.hypot(pos.x - this.home.x, pos.z - this.home.z);
      const tooFarOut = fromHome > S.stayNear && toPlayer.x * (pos.x - this.home.x) + toPlayer.z * (pos.z - this.home.z) > 0;
      const speed = toPlayer.dist > 6 && !tooFarOut && !toPlayer.playerDown ? S.speed : 0;
      this.velocity.x = Math.sin(this.facing) * speed;
      this.velocity.z = Math.cos(this.facing) * speed;
      this.moving = speed;
      if (this.timer <= 0 && toPlayer.dist < S.flameRange + 3 && !toPlayer.playerDown) {
        this.state = 'windup';
        this.timer = attackTime(S.flameWindup);
        this.warning.visible = true;
      }
    } else if (this.state === 'windup') {
      // Rearing up: still turning (slowly) to follow you, so step sideways out of the red.
      this.velocity.x = this.velocity.z = 0;
      this.facing += turn * (1 - Math.exp(-1.5 * dt));
      if (this.timer <= 0) {
        this.state = 'breathe';
        this.timer = S.flameTime;
        this.burned = false;
        game.sound?.play('splash', { volume: 1.5 }); // a big WHOOSH of fire
        game.cameraRig?.shake(0.25);
      }
    } else if (this.state === 'breathe') {
      this.velocity.x = this.velocity.z = 0;
      this.breathe(dt, game);
      if (this.timer <= 0) {
        this.state = 'rest';
        this.fireballs = true;
        this.bit = false;
        this.timer = attackTime(S.rest);
        this.warning.visible = false;
      }
    } else {
      // Catching his breath: now's your chance!
      this.velocity.x = this.velocity.z = 0;
      if (this.timer <= 0) {
        this.state = 'walk';
        this.timer = attackTime(S.flameCooldown);
        this.startRetreat();
      }
    }
  }

  /** Flames pour out in a cone in front of him; anyone in it gets burned (once per breath). */
  breathe(dt, game) {
    const pos = this.object3d.position;
    const mouth = this.mouthGlow.getWorldPosition(new THREE.Vector3());
    for (let i = 0; i < 3; i++) {
      const a = this.facing + (Math.random() - 0.5) * S.flameWidth * 1.6;
      const d = 1 + Math.random() * S.flameRange;
      game.particles?.burst(new THREE.Vector3(pos.x + Math.sin(a) * d, pos.y + 0.4 + Math.random() * 1.2, pos.z + Math.cos(a) * d), {
        count: 2,
        colors: ['#ff5a1f', '#ffb02e', '#ffd23f'],
        speed: 2,
        size: 0.28,
        gravity: -3,
        life: 0.45,
      });
    }
    game.particles?.burst(mouth, { count: 2, colors: ['#ffd23f', '#ff7a1f'], speed: 3, size: 0.2, life: 0.3 });
    // Flickering flames
    const flicker = 0.9 + Math.random() * 0.2;
    this.flames.scale.set(flicker, flicker, 0.95 + Math.random() * 0.1);
    const player = game.player;
    if (this.burned || player.dead) return;
    const p = player.object3d.position;
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const off = Math.atan2(Math.sin(Math.atan2(dx, dz) - this.facing), Math.cos(Math.atan2(dx, dz) - this.facing));
    if (dist < S.flameRange + 0.5 && Math.abs(off) < S.flameWidth && p.y - pos.y < 3) {
      this.burned = true;
      player.takeDamage(game, S.flameDamage + (this.power - this.damage), pos.x, pos.z);
    }
  }

  /** He goes down in a huge burst of embers. */
  defeat(game) {
    const where = this.object3d.position.clone();
    this.warning.visible = false;
    game.particles?.burst(where.clone().setY(2.5), { count: 120, colors: ['#ff5a1f', '#ffd23f', '#a3201c', '#ffffff'], speed: 10, size: 0.3, life: 1.6 });
    game.cameraRig?.shake(0.8);
    game.sound?.play('thump', { volume: 2 });
    super.defeat(game);
  }

  animate(dt, game) {
    this.body.rotation.y = this.facing;
    this.warning.rotation.z = this.facing - Math.PI / 2; // the red cone points where he is facing
    this.walkPhase += dt * (this.moving ? 4 : 0);
    this.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(this.walkPhase + (i % 3 ? Math.PI : 0)) * 0.4));
    const dive = this.special?.shape === 'target' ? this.special.progress : null;
    const flap = dive != null ? Math.sin(dive * Math.PI * 5) * .8 - .15
      : this.awake ? Math.sin(game.elapsed * (this.state === 'windup' ? 9 : 2.5)) * 0.35 : 0.5;
    const pitch = dive != null ? -.4 * Math.sin(dive * Math.PI * 2) : 0;
    this.body.rotation.x += (pitch - this.body.rotation.x) * (1 - Math.exp(-16 * dt));
    this.wings[0].rotation.z = flap;
    this.wings[1].rotation.z = -flap;
    this.tail.rotation.y = Math.sin(game.elapsed * 1.5) * 0.3;
    // Rear up before the flames; head down and mouth open while breathing.
    const rear = this.state === 'windup' ? 0.6 : 0;
    const open = this.state === 'breathe' ? 0.6 : this.state === 'bite' ? 0.9 : this.state === 'windup' ? 0.25 : 0.05;
    this.neck.rotation.x += (-rear + (this.state === 'breathe' ? 0.25 : 0) - this.neck.rotation.x) * (1 - Math.exp(-8 * dt));
    this.jaw.rotation.x += (open - this.jaw.rotation.x) * (1 - Math.exp(-10 * dt));
    this.flames.visible = this.state === 'breathe';
    this.mouthGlow.material.emissiveIntensity = this.state === 'windup' ? 1 + Math.sin(game.elapsed * 20) * 0.5 : this.state === 'breathe' ? 2 : 0.2;
    this.head.rotation.x = this.awake ? 0 : 0.4; // asleep: head down
  }
}
