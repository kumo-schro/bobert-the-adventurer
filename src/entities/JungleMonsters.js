import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { mergeParts } from '../models/character.js';
import { part } from './creaturePart.js';
import { monsterStats } from '../data/db.js';

// The jungle's monsters: giant Venus fly traps, snakes, gorillas, frogs and panthers, the Viniac,
// and Master Oak in his duel. Their numbers are in src/data/monsters.json.
const TRAP = monsterStats('flyTrap');
const SNAKE = monsterStats('snake');
const FROG = monsterStats('frog');
const VINE = monsterStats('viniac');
const OAK = monsterStats('masterOak');

/**
 * A giant Venus fly trap. It can't move, and it attacks slowly: its jaws creak open (they glow
 * red), then SNAP shut if you're still close.
 */
export class FlyTrap extends Monster {
  constructor({ x, z }) {
    super({
      hitSound: 'squish',
      x,
      z,
      stats: TRAP,
      radius: 0.9,
      barHeight: 3.6,
      colors: ['#3fae3a', '#d9293f', '#ffffff'],
      touchDamage: false,
    });
    this.isFlyTrap = true;
    this.windup = 0; // > 0 while the mouth is open, about to snap
    this.cooldown = Math.random() * attackTime(TRAP.firstBiteDelay);
    this.snap = 0; // jaw closing animation
    this.buildModel();
    this.batchBody();
  }

  /** (For monsterXp) the snap. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(TRAP.biteCooldown), windup: attackTime(TRAP.biteWindup) };
  }

  buildModel() {
    const green = '#3fae3a';
    const dark = '#2a7a28';
    // Leaves round the base and a thick stem
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      const leaf = part(this.body, [0.5, 0.12, 1.3], i % 2 ? green : dark, [Math.sin(a) * 0.8, 0.15, Math.cos(a) * 0.8]);
      leaf.rotation.y = a;
    }
    part(this.body, [0.35, 1.6, 0.35], dark, [0, 0.9, 0]);
    // Head: two jaws hinged at the back
    this.head = new THREE.Group();
    this.head.position.set(0, 1.9, 0);
    this.body.add(this.head);
    this.jaws = [1, -1].map((side) => {
      const jaw = new THREE.Group();
      this.head.add(jaw);
      part(jaw, [1.5, 0.35, 1.5], green, [0, side * 0.2, 0.7]);
      const inside = part(jaw, [1.3, 0.06, 1.3], '#d9293f', [0, side * 0.02, 0.7], { emissive: '#ff3b3b' });
      for (let i = 0; i < 6; i++) part(jaw, [0.1, 0.25, 0.1], '#ffffff', [-0.65 + i * 0.26, side * -0.05, 1.45]); // teeth
      for (const sx of [-0.78, 0.78]) part(jaw, [0.06, 0.06, 1.2], '#ffffff', [sx, side * -0.02, 0.7]);
      return { jaw, side, inside };
    });
  }

  get opening() {
    return this.windup > 0 && 'Jaws open!';
  }

  interrupt() {
    this.windup = 0;
    this.cooldown = attackTime(TRAP.biteCooldown);
  }

  think(dt, game, toPlayer) {
    this.velocity.x = this.velocity.z = 0; // rooted to the spot
    this.cooldown -= dt;
    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup <= 0) this.bite(game, toPlayer);
    } else if (this.cooldown <= 0 && !toPlayer.playerDown && toPlayer.dist < TRAP.notice && !game.player.swimming) {
      this.windup = this.windupTime = attackTime(TRAP.biteWindup);
    }
  }

  bite(game, toPlayer) {
    this.snap = 1;
    this.cooldown = attackTime(TRAP.biteCooldown);
    const player = game.player;
    if (!player.dead && toPlayer.dist < TRAP.biteRange + this.radius * 0.5) {
      player.takeDamage(game, this.power, this.object3d.position.x, this.object3d.position.z);
    }
    game.particles?.burst(this.object3d.position.clone().setY(2), { count: 10, colors: ['#3fae3a', '#ffffff'], speed: 3, size: 0.12 });
  }

  animate(dt, game) {
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    const turn = Math.atan2(p.x - pos.x, p.z - pos.z) - this.body.rotation.y;
    this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-2 * dt));
    this.snap = Math.max(0, this.snap - dt * 3);
    const open = this.windup > 0 ? Math.min(1, (this.windupTime - this.windup) / 0.6) : 0;
    for (const { jaw, side, inside } of this.jaws) {
      jaw.rotation.x = -side * (0.12 + open * 0.75);
      inside.material.emissiveIntensity = open * (0.6 + Math.sin(game.elapsed * 20) * 0.3);
    }
    this.head.rotation.x = this.snap * 0.3;
    this.head.position.y = 1.9 + Math.sin(game.elapsed * 1.5 + pos.x) * 0.05;
  }
}

/** A jungle snake: slithers after you and bites. */
export class Snake extends Monster {
  constructor({ x, z }) {
    super({ x, z, stats: SNAKE, radius: 0.5, barHeight: 1, colors: ['#e0c22e', '#2f8f3a', '#1d1d1d'] });
    this.segments = [];
    this.wanderAngle = Math.random() * Math.PI * 2;
    this.phase = Math.random() * 10;
    for (let i = 0; i < 6; i++) {
      const seg = part(this.body, [0.26, 0.2, 0.32], i % 2 ? '#e0c22e' : '#2f8f3a', [0, 0.12, 0.4 - i * 0.28]);
      this.segments.push(seg);
    }
    part(this.segments[0], [0.32, 0.22, 0.3], '#2f8f3a', [0, 0.04, 0.15]); // head
    for (const s of [-1, 1]) part(this.segments[0], [0.06, 0.06, 0.04], '#ff3b3b', [s * 0.1, 0.12, 0.3], { emissive: '#ff3b3b' });
    part(this.segments[0], [0.04, 0.02, 0.18], '#ff4d6d', [0, 0, 0.42]); // tongue
  }

  get signatureMove() { return { shape: 'line', rush: true }; }

  think(dt, game, toPlayer) {
    let dirX;
    let dirZ;
    let speed = SNAKE.speed;
    if (this.chasing(toPlayer, SNAKE.notice, !game.player.swimming)) {
      if (this.tryMove(toPlayer, this.signatureMove)) return;
      dirX = toPlayer.x;
      dirZ = toPlayer.z;
    } else {
      const pos = this.object3d.position;
      this.wanderAngle += (Math.random() - 0.5) * 3 * dt;
      dirX = Math.sin(this.wanderAngle) + (this.home.x - pos.x) * 0.15;
      dirZ = Math.cos(this.wanderAngle) + (this.home.z - pos.z) * 0.15;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;
      speed = SNAKE.wanderSpeed;
    }
    this.velocity.x = dirX * speed;
    this.velocity.z = dirZ * speed;
  }

  animate(dt, game) {
    const speed = Math.hypot(this.velocity.x, this.velocity.z);
    if (speed > 0.1) {
      const turn = Math.atan2(this.velocity.x, this.velocity.z) - this.body.rotation.y;
      this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * dt));
    }
    this.phase += dt * (2 + speed * 3);
    this.segments.forEach((seg, i) => (seg.position.x = Math.sin(this.phase - i * 0.9) * 0.12 * i * 0.4));
  }
}

/**
 * A big grumpy gorilla: lumbers after you, pounds its chest, and swats. `stats`: its numbers in
 * src/data/monsters.json (Amberfall's are much tougher: amberGorilla).
 */
export class Gorilla extends Monster {
  constructor({ x, z }, stats = monsterStats('gorilla')) {
    super({ x, z, stats, radius: 0.8, barHeight: 2.6, colors: ['#3b3b3b', '#5a4a42', '#ffffff'] });
    this.clap = this.species === 'amberGorilla'
      ? { shape: 'clap', hint: 'Clap! Stay at one shoulder' }
      : { shape: 'fan', hint: 'Slap! Get behind it' };
    this.walkPhase = 0;
    const fur = '#3b3b3b';
    part(this.body, [1.1, 1.1, 0.8], fur, [0, 1.2, 0]); // chest
    part(this.body, [0.7, 0.6, 0.12], '#5a4a42', [0, 1.2, 0.42]); // chest skin
    part(this.body, [0.7, 0.6, 0.6], fur, [0, 2.0, 0.1]); // head
    part(this.body, [0.5, 0.3, 0.12], '#5a4a42', [0, 1.9, 0.42]); // face
    for (const s of [-1, 1]) part(this.body, [0.08, 0.08, 0.04], '#1d1d1d', [s * 0.14, 2.05, 0.42]);
    // Small-block details: a heavy brow, nostrils, a crest, ears and tufts of fur on the shoulders.
    part(this.body, [0.6, 0.1, 0.14], fur, [0, 2.15, 0.42]); // brow
    for (const s of [-1, 1]) {
      part(this.body, [0.06, 0.05, 0.04], '#2a201c', [s * 0.06, 1.88, 0.49]); // nostrils
      part(this.body, [0.08, 0.16, 0.12], '#5a4a42', [s * 0.37, 2.0, 0.1]); // ears
      part(this.body, [0.3, 0.14, 0.4], '#2b2b2b', [s * 0.45, 1.78, -0.05]); // shoulder fur
    }
    part(this.body, [0.4, 0.14, 0.4], '#2b2b2b', [0, 2.35, 0.0]); // crest
    part(this.body, [0.3, 0.06, 0.04], '#2a201c', [0, 1.79, 0.49]); // mouth
    part(this.body, [0.9, 0.5, 0.1], '#4a4a4a', [0, 1.3, -0.44]); // silver-grey back
    this.arms = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 0.7, 1.6, 0);
      this.body.add(arm);
      part(arm, [0.36, 1.3, 0.36], fur, [0, -0.6, 0]);
      part(arm, [0.42, 0.2, 0.42], '#5a4a42', [0, -1.25, 0.02]); // knuckles
      if (this.species === 'amberGorilla') {
        part(arm, [.43, .18, .43], '#f7a523', [0, -1, 0]);
        part(arm, [.39, .08, .39], '#ffe287', [0, -.83, 0]);
      }
      return arm;
    });
    this.legs = [-1, 1].map((s) => {
      const leg = new THREE.Group();
      leg.position.set(s * 0.3, 0.7, 0);
      this.body.add(leg);
      part(leg, [0.36, 0.7, 0.4], fur, [0, -0.35, 0]);
      part(leg, [0.38, 0.12, 0.5], '#5a4a42', [0, -0.66, 0.04]); // feet
      return leg;
    });
    this.batchBody();
  }

  think(dt, game, toPlayer) {
    const chasing = this.chasing(toPlayer, this.stats.notice, !game.player.swimming);
    if (chasing && this.tryMove(toPlayer, this.clap)) return;
    const speed = chasing ? this.stats.speed : 0;
    this.velocity.x = chasing ? toPlayer.x * speed : 0;
    this.velocity.z = chasing ? toPlayer.z * speed : 0;
    this.moving = speed;
  }

  animate(dt, game) {
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    const aim = this.special?.dir;
    const turn = (aim ? Math.atan2(aim.x, aim.z) : Math.atan2(p.x - pos.x, p.z - pos.z)) - this.body.rotation.y;
    this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-4 * dt));
    this.walkPhase += dt * (this.moving ? 6 : 0);
    const s = Math.sin(this.walkPhase) * 0.5;
    this.legs[0].rotation.x = s;
    this.legs[1].rotation.x = -s;
    if (this.special?.shape === 'clap') {
      const wind = 1 - this.special.time / this.special.windup;
      this.arms[0].rotation.x = -1.25 - wind;
      this.arms[1].rotation.x = 1.25 + wind;
    } else if (this.moving) {
      this.arms[0].rotation.x = -s;
      this.arms[1].rotation.x = s;
    } else {
      // Chest pounding!
      const pound = Math.sin(game.elapsed * 10) * 0.4;
      this.arms[0].rotation.x = -1.2 + pound;
      this.arms[1].rotation.x = -1.2 - pound;
    }
  }
}

/** A poison dart frog: hops after you like a little slime and nips. */
export class Frog extends Monster {
  constructor({ x, z }) {
    super({ x, z, stats: FROG, radius: 0.45, barHeight: 1, colors: ['#3fd0ff', '#1d1d1d', '#ffd23f'], hitSound: 'squish' });
    this.hopTimer = Math.random();
    const color = ['#3fd0ff', '#ff3b8d', '#ffd23f'][Math.floor(Math.random() * 3)];
    part(this.body, [0.6, 0.35, 0.7], color, [0, 0.25, 0]);
    part(this.body, [0.5, 0.06, 0.5], '#1d1d1d', [0, 0.44, -0.05]); // spots
    for (const s of [-1, 1]) {
      part(this.body, [0.16, 0.16, 0.16], '#ffffff', [s * 0.2, 0.48, 0.25]); // big eyes
      part(this.body, [0.08, 0.08, 0.06], '#1d1d1d', [s * 0.2, 0.5, 0.33]);
      part(this.body, [0.18, 0.12, 0.4], color, [s * 0.35, 0.1, -0.1]); // legs
    }
    this.batchBody();
  }

  get signatureMove() { return { shape: 'line' }; }

  think(dt, game, toPlayer) {
    this.hopTimer -= dt;
    if (!this.onGround || this.hopTimer > 0) return;
    const chasing = this.chasing(toPlayer, FROG.notice, !game.player.swimming);
    if (chasing && this.tryMove(toPlayer, this.signatureMove)) return;
    const a = Math.random() * Math.PI * 2;
    const dirX = chasing ? toPlayer.x : Math.cos(a) * 0.4;
    const dirZ = chasing ? toPlayer.z : Math.sin(a) * 0.4;
    this.velocity.set(dirX * FROG.speed, 6, dirZ * FROG.speed);
    this.onGround = false;
    this.hopTimer = chasing ? FROG.hopEvery : 2.2;
  }

  animate(dt) {
    if (Math.hypot(this.velocity.x, this.velocity.z) > 0.2) {
      const turn = Math.atan2(this.velocity.x, this.velocity.z) - this.body.rotation.y;
      this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-10 * dt));
    }
    const sy = this.onGround ? 1 : 1.2;
    this.body.scale.set(1 / Math.sqrt(sy), sy, 1 / Math.sqrt(sy));
  }
}

/**
 * A sleek black panther: prowls fast and swipes. `stats`: its numbers in src/data/monsters.json
 * (Amberfall's are much tougher: amberPanther).
 */
export class Panther extends Monster {
  constructor({ x, z }, stats = monsterStats('panther'), fur = '#202028') {
    super({ x, z, stats, radius: 0.7, barHeight: 1.6, colors: ['#1d1d1d', '#3b3b3b', '#ffd23f'] });
    this.striped = this.species === 'amberPanther';
    this.walkPhase = 0;
    part(this.body, [0.6, 0.6, 1.5], fur, [0, 0.75, 0]); // body
    part(this.body, [0.5, 0.45, 0.5], fur, [0, 0.95, 0.9]); // head
    for (const s of [-1, 1]) {
      part(this.body, [0.1, 0.06, 0.04], '#ffd23f', [s * 0.12, 1.02, 1.16], { emissive: '#ffd23f' }); // glowing eyes
      part(this.body, [0.12, 0.14, 0.08], fur, [s * 0.16, 1.24, 0.85]); // ears
    }
    if (this.striped) {
      for (const z of [-.48, -.2, .08]) {
        part(this.body, [.62, .44, .115], '#df8533', [0, .84, z]);
      }
    }
    part(this.body, [0.12, 0.12, 0.9], fur, [0, 0.95, -1.1]).rotation.x = -0.5; // tail
    this.legs = [];
    for (const [x, z] of [[-0.22, 0.55], [0.22, 0.55], [-0.22, -0.55], [0.22, -0.55]]) {
      const leg = new THREE.Group();
      leg.position.set(x, 0.55, z);
      this.body.add(leg);
      part(leg, [0.18, 0.55, 0.2], fur, [0, -0.27, 0]);
      this.legs.push(leg);
    }
    this.batchBody();
  }

  get pounce() {
    return { shape: 'line', rush: true, hint: 'Pounce! Step aside' };
  }

  followUp(move) {
    if (this.striped && move.rushTime && this.stats.sweepRadius > 0) {
      return { shape: 'burst', hint: 'Tail sweep! Jump or back up', radius: this.stats.sweepRadius, windup: this.stats.sweepWindup };
    }
  }

  think(dt, game, toPlayer) {
    const chasing = this.chasing(toPlayer, this.stats.notice, !game.player.swimming);
    if (chasing && (this.flank(toPlayer) || this.tryMove(toPlayer, this.pounce))) return;
    const speed = chasing ? this.stats.speed : 0;
    this.velocity.x = chasing ? toPlayer.x * speed : 0;
    this.velocity.z = chasing ? toPlayer.z * speed : 0;
    this.moving = speed;
  }

  animate(dt) {
    const attack = this.special;
    this.body.position.y = attack?.rushTime ? (attack.released ? .23 : -.21) : 0;
    if (attack) {
      const turn = attack.shape === 'burst' ? (1 - attack.time / attack.windup) ** 3 * Math.PI * 2 : 0;
      this.body.rotation.y = Math.atan2(attack.dir.x, attack.dir.z) + turn;
    } else if (this.moving) {
      const turn = Math.atan2(this.velocity.x, this.velocity.z) - this.body.rotation.y;
      this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-8 * dt));
    }
    this.walkPhase += dt * (this.moving ? 9 : 0);
    this.legs.forEach((leg, i) => (leg.rotation.x = Math.sin(this.walkPhase + (i % 2 ? Math.PI : 0) + (i > 1 ? 0.5 : 0)) * 0.6));
  }
}

const VINE_GREEN = '#2e7d32';
const VINE_DARK = '#1b5e20';
/** One of the Viniac's huge arms: a chain of thorny segments. */
function vineArm(parent, length) {
  const root = new THREE.Group();
  parent.add(root);
  const joints = [];
  let at = root;
  for (let i = 0; i < length; i++) {
    const joint = new THREE.Group();
    joint.position.y = i === 0 ? 0 : 0.9;
    at.add(joint);
    const t = 0.7 * (1 - (i / length) * 0.6);
    part(joint, [t, 1, t], i % 2 ? VINE_GREEN : VINE_DARK, [0, 0.45, 0]);
    part(joint, [0.1, 0.25, 0.1], '#e8e0c0', [t / 2 + 0.05, 0.5, 0]).rotation.z = -0.6; // thorns
    part(joint, [0.1, 0.25, 0.1], '#e8e0c0', [-t / 2 - 0.05, 0.3, 0]).rotation.z = 0.6;
    joints.push(joint);
    at = joint;
  }
  return { root, joints };
}

/**
 * The Viniac: the boss of the jungle. A giant carnivorous plant rooted to the spot. Its huge thorny
 * arms rise up and SLAM down where you are (a red circle shows where), several at once.
 */
export class Vine extends Monster {
  constructor({ x, z }) {
    super({
      hitSound: 'wood',
      x,
      z,
      stats: VINE,
      radius: 2.6,
      barHeight: 7.5,
      colors: [VINE_GREEN, '#ff3b8d', '#ffd23f'],
      touchDamage: false,
    });
    this.boss = 'The Viniac';
    this.isVine = true;
    this.slams = [];
    this.spareArms = [];
    this.slamTimer = attackTime(VINE.firstSlamDelay);
    this.buildModel();
    this.batchBody();
  }

  get arenaRadius() {
    return VINE.slamReach;
  }

  /** (For monsterXp) an arm slamming down. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(VINE.slamEvery), windup: attackTime(VINE.slamWindup) };
  }

  buildModel() {
    part(this.body, [2.4, 4, 2.4], VINE_DARK, [0, 2, 0]); // thick trunk
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      part(this.body, [1.2, 0.4, 2.4], VINE_GREEN, [Math.sin(a) * 1.8, 0.2, Math.cos(a) * 1.8]).rotation.y = a; // roots
    }
    // A huge flower head with a toothy mouth and angry eyes
    this.head = new THREE.Group();
    this.head.position.y = 5;
    this.body.add(this.head);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const petal = part(this.head, [1.2, 0.3, 1.8], i % 2 ? '#ff3b8d' : '#ff6bb5', [Math.sin(a) * 1.5, 0, Math.cos(a) * 1.5]);
      petal.rotation.y = a;
      petal.rotation.x = 0.4;
    }
    part(this.head, [2.2, 1.6, 2.2], '#ffd23f', [0, 0.4, 0]); // middle
    part(this.head, [1.6, 0.6, 0.3], '#3b0d16', [0, 0.2, 1.15]); // mouth
    for (let i = 0; i < 5; i++) part(this.head, [0.15, 0.25, 0.1], '#ffffff', [-0.6 + i * 0.3, 0.4, 1.3]); // teeth
    for (const s of [-1, 1]) {
      part(this.head, [0.4, 0.4, 0.1], '#ffffff', [s * 0.5, 0.95, 1.12]);
      part(this.head, [0.2, 0.2, 0.06], '#d9293f', [s * 0.5, 0.95, 1.18], { emissive: '#d9293f' });
      part(this.head, [0.5, 0.12, 0.08], VINE_DARK, [s * 0.5, 1.25, 1.14]).rotation.z = s * -0.35;
    }
    // Idle arms waving round the trunk
    this.idleArms = [];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const arm = vineArm(this.body, 4);
      arm.root.position.set(Math.sin(a) * 1.6, 1, Math.cos(a) * 1.6);
      arm.root.rotation.y = a;
      arm.phase = i * 1.7;
      this.idleArms.push(arm);
    }
  }

  get opportunity() {
    return this.tangled && this.rest > 0 ? 'Tangled! Hit the flower!' : super.opportunity;
  }

  get battleHint() {
    return this.slams.length ? 'Overlap the marks, then dodge to tangle!' : (this.knowsWeakness && 'Try fire or slashes');
  }

  // Reuse one rig for each simultaneous slam. The old arms each left a
  // circle on the GPU and built another 24 materials on every attack.
  takeArm() {
    const spare = this.spareArms.pop();
    if (spare) return spare;
    const arm = vineArm(this.object3d, 8);
    mergeParts(arm.root, { flashable: true });
    const warning = new THREE.Mesh(new THREE.CircleGeometry(1, 24),
      new THREE.MeshBasicMaterial({ color: '#ff3b3b', transparent: true, opacity: 0.4, depthWrite: false }));
    warning.rotation.x = -Math.PI / 2;
    this.object3d.add(warning);
    return { arm, warning };
  }

  putAway({ arm, warning }) {
    arm.root.visible = warning.visible = false;
    this.spareArms.push({ arm, warning });
  }

  interrupt() {
    for (const s of this.slams) this.putAway(s);
    this.slams.length = 0;
    this.volley = 0;
    this.previousThorn = null;
    this.slamTimer = attackTime(VINE.slamEvery);
  }

  get signatureMove() { return { shape: 'cross', hint: 'Roots! Move diagonally' }; }

  think(dt, game, toPlayer) {
    this.velocity.x = this.velocity.z = 0; // rooted
    this.tangled = false;
    const awake = this.chasing(toPlayer, VINE.notice, !game.player.swimming);
    this.slamTimer -= dt;
    if (this.volley >= VINE.slams) {
      if (this.slams.length) return;
      this.volley = 0;
      this.previousThorn = null;
      if (this.enraged && awake && this.tryMove(toPlayer, this.signatureMove)) return;
      this.rest = attackTime(VINE.volleyRest);
      return;
    }
    if (awake && this.slamTimer <= 0 && this.slams.length < VINE.slams && toPlayer.dist <= VINE.slamReach) {
      this.slamTimer = attackTime(VINE.slamEvery);
      this.volley = (this.volley ?? 0) + 1;
      const p = game.player.object3d.position;
      const { arm, warning } = this.takeArm();
      const radius = VINE.slamRadius;
      warning.scale.setScalar(radius);
      arm.root.visible = warning.visible = true;
      this.slams.push({ x: p.x + (Math.random() - 0.5), z: p.z + (Math.random() - 0.5), timer: attackTime(VINE.slamWindup), radius, arm, warning });
    }
  }

  update(dt, game) {
    super.update(dt, game);
    if (this.health <= 0 || game.isUiOpen()) return;
    const pos = this.object3d.position;
    const player = game.player;
    if (!this.slams.length) return;
    if (player.dead || player.boat || player.swimming || this.outsideArena) {
      this.interrupt();
      return;
    }
    for (const s of [...this.slams]) {
      s.timer -= dt;
      const lx = s.x - pos.x;
      const lz = s.z - pos.z;
      const ground = game.heightAt(s.x, s.z);
      s.warning.position.set(lx, ground - pos.y + 0.05, lz);
      const side = Math.atan2(lx, lz);
      s.arm.root.position.set(lx - Math.sin(side) * 2.5, ground - pos.y, lz - Math.cos(side) * 2.5);
      s.arm.root.rotation.y = side;
      const up = s.timer > 0;
      const swing = THREE.MathUtils.smoothstep(-s.timer, -.24, 0);
      s.arm.joints.forEach((j, i) => (j.rotation.x = i === 0 ? -.2 + swing * 1.45 : -.05 + swing * .17));
      s.warning.visible = up;
      if (!up && !s.landed) {
        s.landed = true;
        game.particles?.burst(new THREE.Vector3(s.x, ground + 0.3, s.z), { count: 30, colors: ['#5a4632', '#2e7d32', '#ffffff'], speed: 6, size: 0.2 });
        const p = player.object3d.position;
        // A second thorn in the same patch knots the two vines. It only
        // works when both strikes missed, so standing still won't solve it.
        const avoided = Math.hypot(p.x - s.x, p.z - s.z) >= s.radius || player.takeDamage(game, this.power, pos.x, pos.z) === 'dodged';
        const last = this.previousThorn;
        if (avoided && last && Math.hypot(last.x - s.x, last.z - s.z) < last.radius + s.radius) {
          this.interrupt();
          this.tangled = true;
          this.rest = attackTime(VINE.tangleRest);
          game.cameraRig?.shake(.18);
          game.sound?.play('wood', { pitch: .6 });
          game.floatText?.(pos.clone().setY(pos.y + 5), 'Tangled!', 'perfect');
          return;
        }
        this.previousThorn = avoided ? s : null;
      }
      if (s.timer < -0.5) {
        this.putAway(s);
        this.slams.splice(this.slams.indexOf(s), 1);
      }
    }
  }

  animate(dt, game) {
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    const turn = Math.atan2(p.x - pos.x, p.z - pos.z) - this.head.rotation.y;
    this.head.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-2 * dt));
    const wilt = this.tangled && this.rest > 0 ? 1 : 0;
    const ease = 1 - Math.exp(-7 * dt);
    this.head.rotation.x += (1.15 * wilt - this.head.rotation.x) * ease;
    this.head.position.y += (5 - 1.5 * wilt - this.head.position.y) * ease;
    for (const arm of this.idleArms) {
      arm.joints.forEach((j, i) => (j.rotation.x = 0.35 + Math.sin(game.elapsed * 1.8 + arm.phase + i * 0.7) * 0.25));
    }
  }
}

/**
 * Master Oak in battle: very strong (one hit hurts a LOT) but slow, and not much health.
 * He has to charge up every spin, even the first one (his staff glows brighter and brighter and
 * sparkles). Once it's charged, he spins the moment you come close. Hit him
 * while he's charging, then get out of reach before the spin! He doesn't flinch when hit.
 * When beaten he doesn't vanish: he bows, and the duel is over.
 */
export class OakFighter extends Monster {
  constructor({ x, z }, model) {
    super({ x, z, stats: OAK, radius: 0.6, barHeight: 2.6, colors: ['#3fae3a', '#8a5a35', '#ffd23f'], touchDamage: false });
    this.boss = 'Master Oak';
    this.model = model;
    this.body.add(model.root);
    this.model.armR.rotation.order = 'YXZ';
    this.noCoins = true; // a master, not a monster
    this.spinTimer = 0; // the duel starts with him charging up his first spin
    this.charge = 0;
    this.walkPhase = 0;
    this.sparkTimer = 0;
  }

  /** Seconds to charge a spin. */
  get chargeTime() {
    return attackTime(OAK.chargeTime);
  }

  get charged() {
    return this.charge >= this.chargeTime;
  }

  /** (For monsterXp: masters give none, but it's his strongest.) The spin. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: this.chargeTime, windup: attackTime(OAK.spinWindup) };
  }

  get battleHint() {
    return this.charged || this.spinTimer > 0 ? 'Spin! Back away' : 'Staff charging! Attack!';
  }

  get opening() {
    return this.charge < this.chargeTime / 2 && 'Charging! Hit now!';
  }

  get canRetreat() {
    return this.spinTimer <= 0;
  }

  interrupt() {
    this.spinTimer = this.charge = 0;
  }

  get signatureMove() { return { shape: 'ring', hint: 'Staff wave! Stay close' }; }

  think(dt, game, toPlayer) {
    this.velocity.x = this.velocity.z = 0;
    if (this.spinTimer > 0) return; // busy spinning
    if (this.enraged && this.wave && this.tryMove(toPlayer, this.signatureMove)) {
      this.wave = false;
      return;
    }
    if (!toPlayer.playerDown) this.charge = Math.min(this.chargeTime, this.charge + dt);
    if (this.charged && !toPlayer.playerDown && toPlayer.dist < OAK.spinReach) {
      this.swingTime = OAK.swingTime;
      this.spinTimer = this.spinTime = attackTime(OAK.spinWindup) + this.swingTime;
      this.hitThisSpin = false;
      return;
    }
    // Walk slowly toward you (but not right on top of you).
    const speed = toPlayer.playerDown || toPlayer.dist < 1.8 ? 0 : OAK.speed;
    this.velocity.x = toPlayer.x * speed;
    this.velocity.z = toPlayer.z * speed;
    this.moving = speed;
  }

  update(dt, game) {
    super.update(dt, game);
    if (this.health <= 0 || game.isUiOpen()) return;
    if (this.spinTimer > 0) this.updateSpin(dt, game);
  }

  updateSpin(dt, game) {
    this.spinTimer = Math.max(0, this.spinTimer - dt);
    const pos = this.object3d.position;
    const player = game.player;
    const p = player.object3d.position;
    // The staff only hurts once it's swinging round (a split second to roll away, or through it).
    const swinging = this.spinTimer < this.swingTime;
    if (swinging && !this.hitThisSpin && !player.dead && Math.hypot(p.x - pos.x, p.z - pos.z) < OAK.spinReach && Math.abs(p.y - pos.y) < 2) {
      this.hitThisSpin = true;
      player.takeDamage(game, this.power, pos.x, pos.z);
    }
    if (game.elapsed % 0.08 < dt) {
      const a = Math.random() * Math.PI * 2;
      game.particles?.burst(new THREE.Vector3(pos.x + Math.cos(a) * 2.2, pos.y + 1.2, pos.z + Math.sin(a) * 2.2), {
        count: 3,
        colors: ['#7dff6b', '#3fae3a', '#ffffff'],
        speed: 2,
        size: 0.12,
        life: 0.4,
      });
    }
    if (this.spinTimer === 0) {
      this.wave = true;
      this.charge = 0;
      this.startRetreat();
    } // start charging the next one
  }

  /**
   * Master Oak doesn't flinch: hits hurt him, but don't stop him. Every second hit he leaps back
   * out of reach (and his staff charges up faster), so it's a real duel, not a button-mash.
   */
  hit(game, toPlayer, damage, how) {
    super.hit(game, toPlayer, damage, how);
    if (this.downTimer > 0) return;
    this.hitsTaken = (this.hitsTaken ?? 0) + 1;
    if (this.health > 0 && this.hitsTaken % 2 === 0 && this.spinTimer === 0) {
      this.velocity.set(-toPlayer.x * OAK.leap, 6, -toPlayer.z * OAK.leap);
      this.onGround = false;
      this.stunTimer = 0.45; // in the air
      this.charge = Math.min(this.chargeTime, this.charge + this.chargeTime * 0.4);
      game.sound?.play('dodge');
      return;
    }
    this.stunTimer = 0;
    this.velocity.set(0, 0, 0);
  }

  /** He bows instead of bursting. */
  defeat(game) {
    const where = this.object3d.position.clone();
    game.particles?.burst(where.clone().setY(where.y + 1.5), { count: 40, colors: ['#3fae3a', '#ffd23f', '#ffffff'], speed: 5, size: 0.16 });
    game.remove(this);
    this.onDefeated?.(where);
  }

  animate(dt, game) {
    const { root, armR, armL, legL, legR } = this.model;
    const p = game.player.object3d.position;
    const pos = this.object3d.position;
    const face = Math.atan2(p.x - pos.x, p.z - pos.z);
    this.walkPhase += dt * (this.moving ? 5 : 0);
    legL.rotation.x = Math.sin(this.walkPhase) * 0.5;
    legR.rotation.x = -Math.sin(this.walkPhase) * 0.5;
    const glow = this.model.staffGlow.material;
    if (this.spinTimer > 0) {
      // Spinning: staff held straight out, whirling round twice.
      const t = 1 - this.spinTimer / this.spinTime;
      root.rotation.y = face + t * Math.PI * 4;
      armR.rotation.x = -1.5;
      armR.rotation.y = -1.3;
      armL.rotation.x = -1;
      glow.emissiveIntensity = 1.5;
      return;
    }
    root.rotation.y = face;
    // Charging: staff raised, glowing brighter and brighter; fully charged it sparkles.
    const c = Math.min(1, this.charge / this.chargeTime);
    armR.rotation.x = -0.4 - c * 2.3;
    armR.rotation.y = 0;
    armL.rotation.x = -0.3;
    glow.emissiveIntensity = 0.2 + c * 1.2;
    this.sparkTimer -= dt;
    if (this.charged && this.sparkTimer <= 0) {
      this.sparkTimer = 0.1;
      game.particles?.burst(this.model.staffGlow.getWorldPosition(new THREE.Vector3()), {
        count: 2,
        colors: ['#7dff6b', '#ffffff'],
        speed: 1.5,
        size: 0.1,
        life: 0.4,
        gravity: -2,
      });
    }
  }
}
