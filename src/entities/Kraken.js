import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { part } from './creaturePart.js';
import { SEA } from '../config.js';
import { monsterStats } from '../data/db.js';

const S = monsterStats('kraken'); // its numbers (slam range, warning time...): src/data/monsters.json

const PURPLE = '#7b3fd1';
const DARK = '#5a2a9e';
const SUCKER = '#f2a6c8';

function tentacle(parent, length, thickness) {
  const root = new THREE.Group();
  parent.add(root);
  const joints = [];
  let at = root;
  for (let i = 0; i < length; i++) {
    const joint = new THREE.Group();
    joint.position.y = i === 0 ? 0 : 0.7;
    at.add(joint);
    const t = thickness * (1 - (i / length) * 0.6);
    part(joint, [t, 0.75, t], i % 2 ? PURPLE : DARK, [0, 0.35, 0]);
    part(joint, [0.14, 0.14, 0.06], SUCKER, [0, 0.35, t / 2 + 0.02]);
    joints.push(joint);
    at = joint;
  }
  return { root, joints };
}

/**
 * The kraken: a huge purple squid that lurks far out at sea. It drifts toward swimmers and
 * slams a tentacle down where you are (watch for the red circle and swim away!).
 */
export class Kraken extends Monster {
  constructor({ x, z }) {
    super({
      x,
      z,
      stats: S,
      radius: 2.2,
      barHeight: 4.6,
      colors: [PURPLE, DARK, SUCKER],
      aquatic: true,
      touchDamage: false,
    });
    this.boss = 'The Kraken';
    this.slam = null; // { x, z, timer } while a slam is coming
    this.slamCooldown = attackTime(S.firstSlamDelay);
    this.buildModel();
    this.batchBody();
  }

  /** (For monsterXp) the tentacle slam. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(S.slamCooldown), windup: attackTime(S.slamWindup) };
  }

  buildModel() {
    const head = new THREE.Group();
    this.head = head;
    this.body.add(head);
    part(head, [2.6, 2.2, 2.4], PURPLE, [0, 1.0, 0]);
    part(head, [2.0, 1.2, 1.9], DARK, [0, 2.6, -0.2]); // tall mantle
    part(head, [1.2, 0.8, 1.2], PURPLE, [0, 3.5, -0.4]);
    for (const side of [-1, 1]) {
      part(head, [0.7, 0.7, 0.1], '#ffe94a', [side * 0.65, 1.3, 1.22], { emissive: '#ffe94a' }).material.emissiveIntensity = 0.6;
      part(head, [0.25, 0.5, 0.06], '#1d1d1d', [side * 0.65, 1.3, 1.28]);
      part(head, [0.7, 0.14, 0.08], DARK, [side * 0.65, 1.8, 1.22]).rotation.z = side * -0.3; // grumpy brows
    }
    // Tentacles waving around it.
    this.arms = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const arm = tentacle(this.body, 4, 0.45);
      arm.root.position.set(Math.cos(a) * 2.1, -0.3, Math.sin(a) * 2.1);
      arm.root.rotation.y = -a + Math.PI / 2;
      arm.phase = i * 1.3;
      this.arms.push(arm);
    }
    // The slamming tentacle and its warning circle live in world space (not turned with the head).
    this.slammer = tentacle(this.object3d, 7, 0.6);
    this.slammer.root.visible = false;
    const warningMaterial = color => new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.warning = new THREE.Mesh(new THREE.CircleGeometry(1, 40), warningMaterial('#ff3b26'));
    this.warning.add(new THREE.Mesh(new THREE.RingGeometry(.94, 1, 40), warningMaterial('#fff6a6')));
    this.warning.rotation.x = -Math.PI / 2;
    this.warning.visible = false;
    this.object3d.add(this.warning);
  }

  get battleHint() {
    return this.slam ? 'Tentacle! Leave the circle' : (this.knowsWeakness && 'Try slashes or lightning');
  }

  get opening() {
    return this.slam?.landed && 'Arm down! Attack!';
  }

  get canRetreat() {
    return !this.slam;
  }

  interrupt() {
    this.slam = null;
    this.slamCooldown = attackTime(S.slamCooldown);
  }

  get signatureMove() { return { shape: 'cross', hint: 'Tentacles! Swim diagonally' }; }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    const player = game.player;
    const fromHome = Math.hypot(pos.x - this.home.x, pos.z - this.home.z);
    const hunting = this.chasing(toPlayer, S.notice, player.swimming);

    let dirX = 0;
    let dirZ = 0;
    if (hunting && toPlayer.dist > 3.5) {
      dirX = toPlayer.x;
      dirZ = toPlayer.z;
    } else if (!hunting && fromHome > 2) {
      dirX = (this.home.x - pos.x) / fromHome;
      dirZ = (this.home.z - pos.z) / fromHome;
    }
    this.velocity.x = dirX * S.speed;
    this.velocity.z = dirZ * S.speed;

    this.slamCooldown -= dt;
    if (this.enraged && hunting && !this.slam && this.slamCooldown <= 0 && this.crossNext && this.tryMove(toPlayer, this.signatureMove)) {
      this.crossNext = false;
      return;
    }
    if (hunting && !this.slam && this.slamCooldown <= 0 && toPlayer.dist < S.slamRange) {
      const p = player.object3d.position;
      const warning = attackTime(S.slamWindup);
      this.slam = { x: p.x, z: p.z, timer: warning, warning };
      this.crossNext = true;
    }
  }

  update(dt, game) {
    super.update(dt, game);
    if (this.health <= 0 || game.isUiOpen()) return;
    this.updateSlam(dt, game);
  }

  updateSlam(dt, game) {
    const { slammer, warning } = this;
    const pos = this.object3d.position;
    if (!this.slam) {
      slammer.root.visible = warning.visible = false;
      return;
    }
    const s = this.slam;
    s.timer -= dt;
    const lx = s.x - pos.x;
    const lz = s.z - pos.z;
    // Aim at Bobert’s feet. A fixed bright rim marks the full reach from the
    // start, while the fill gets stronger as the tentacle comes down.
    warning.position.set(lx, SEA.level - SEA.swimDepth + .09 - pos.y, lz);
    warning.material.opacity = .32 + .36 * (1 - Math.max(0, s.timer) / Math.max(s.warning, Number.EPSILON));
    warning.scale.setScalar(S.slamRadius);
    warning.visible = true;
    slammer.root.visible = true;
    // Rise up out of the water beside the target, curled back, then whip down onto it.
    const side = Math.atan2(lx, lz);
    slammer.root.position.set(lx - Math.sin(side) * 2, -0.5, lz - Math.cos(side) * 2);
    slammer.root.rotation.y = side;
    const rising = Math.max(0, s.timer / s.warning);
    const curl = s.timer > 0 ? -0.15 - (1 - rising) * 0.25 : 1.35;
    slammer.joints.forEach((j, i) => (j.rotation.x = i === 0 ? (s.timer > 0 ? -0.2 : 1.2) : curl * 0.35));

    if (s.timer <= 0 && !s.landed) {
      s.landed = true;
      const player = game.player;
      const p = player.object3d.position;
      game.particles?.burst(new THREE.Vector3(s.x, pos.y + 0.3, s.z), {
        count: 40,
        colors: ['#ffffff', '#bfe6ff', '#3cc6ea'],
        speed: 7,
        size: 0.22,
      });
      if (player.swimming && Math.hypot(p.x - s.x, p.z - s.z) < S.slamRadius) {
        player.takeDamage(game, this.power, pos.x, pos.z);
      }
    }
    if (s.timer < -0.5) {
      this.slam = null;
      this.slamCooldown = attackTime(S.slamCooldown);
      this.startRetreat();
    }
  }

  animate(dt, game) {
    const pos = this.object3d.position;
    const p = game.player.object3d.position;
    const turn = Math.atan2(p.x - pos.x, p.z - pos.z) - this.head.rotation.y;
    this.head.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-2 * dt));
    this.head.position.y = Math.sin(game.elapsed * 1.3) * 0.15 - 0.4;
    for (const arm of this.arms) {
      arm.joints.forEach((j, i) => {
        j.rotation.x = (i === 0 ? 0.5 : 0.35) + Math.sin(game.elapsed * 2 + arm.phase + i * 0.8) * 0.25;
      });
    }
  }
}
