import * as THREE from 'three';
import { Monster, attackTime } from './Monster.js';
import { part } from './creaturePart.js';
import { monsterStats } from '../data/db.js';
import { HEART } from '../config.js';

// The Deep's monsters. Their numbers are in src/data/monsters.json.
const CRAB = monsterStats('sandCrab');
const ANGLER = monsterStats('anglerfish');
const CLAWDIA = monsterStats('clawdia');

const shine = (mesh, intensity) => {
  mesh.material.emissiveIntensity = intensity;
  return mesh;
};
const turnTo = (body, angle, dt, speed = 10) => {
  const turn = angle - body.rotation.y;
  body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-speed * dt));
};

/**
 * A sand crab on the floor of the Deep: it scuttles sideways (as crabs do) toward you when you come
 * close, and pinches.
 */
export class SandCrab extends Monster {
  constructor({ x, z }) {
    super({ x, z, stats: CRAB, radius: 0.6, barHeight: 1.3, colors: ['#e0663a', '#ffb38a', '#5b2a1a'], hitSound: 'stone' });
    this.walkPhase = Math.random() * 10;
    this.wanderAngle = Math.random() * Math.PI * 2;
    const shell = '#e0663a';
    const dark = '#a8422a';
    part(this.body, [1.0, 0.38, 0.75], shell, [0, 0.45, 0]);
    part(this.body, [0.8, 0.12, 0.6], '#f28a5a', [0, 0.68, 0]); // the top of the shell
    part(this.body, [0.16, 0.12, 0.16], '#ffd9c2', [0.22, 0.75, -0.1]); // a barnacle
    for (const s of [-1, 1]) {
      part(this.body, [0.06, 0.28, 0.06], dark, [s * 0.18, 0.78, 0.3]); // eye stalks
      part(this.body, [0.12, 0.12, 0.12], '#1d1d1d', [s * 0.18, 0.95, 0.3]);
      part(this.body, [0.3, 0.22, 0.3], dark, [s * 0.55, 0.45, 0.42]); // claws
      part(this.body, [0.12, 0.14, 0.22], shell, [s * 0.62, 0.5, 0.62]);
    }
    this.legs = [];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const hip = new THREE.Group();
        hip.position.set(s * 0.45, 0.4, 0.2 - i * 0.25);
        part(hip, [0.4, 0.08, 0.08], dark, [s * 0.2, 0, 0]);
        part(hip, [0.08, 0.35, 0.08], dark, [s * 0.4, -0.17, 0]);
        this.body.add(hip);
        this.legs.push({ hip, side: s, phase: i * 2 });
      }
    }
    this.batchBody();
  }

  get signatureMove() { return { shape: 'twins' }; }

  think(dt, game, toPlayer) {
    let dirX;
    let dirZ;
    let speed = CRAB.speed;
    if (this.chasing(toPlayer, CRAB.notice, !game.player.swimming)) {
      if (this.tryMove(toPlayer, this.signatureMove)) return;
      dirX = toPlayer.x;
      dirZ = toPlayer.z;
      this.faceAngle = Math.atan2(dirX, dirZ);
    } else {
      const pos = this.object3d.position;
      this.wanderAngle += (Math.random() - 0.5) * 4 * dt;
      dirX = Math.sin(this.wanderAngle) + (this.home.x - pos.x) * 0.2;
      dirZ = Math.cos(this.wanderAngle) + (this.home.z - pos.z) * 0.2;
      const len = Math.hypot(dirX, dirZ) || 1;
      dirX /= len;
      dirZ /= len;
      speed = CRAB.wanderSpeed;
      this.faceAngle = Math.atan2(dirX, dirZ) + Math.PI / 2; // walking sideways
    }
    this.velocity.x = dirX * speed;
    this.velocity.z = dirZ * speed;
    this.moving = speed;
  }

  animate(dt) {
    turnTo(this.body, this.faceAngle ?? 0, dt);
    this.walkPhase += dt * (this.moving ?? 0) * 6;
    for (const leg of this.legs) leg.hip.rotation.z = Math.sin(this.walkPhase + leg.phase) * 0.4 * leg.side;
  }
}

/**
 * An anglerfish: a round, dark fish with a big toothy mouth and a glowing lure, floating in the
 * dark of the Deep. It drifts near home, and when you come close it swims up and lunges to bite
 * then backs off.
 */
export class Anglerfish extends Monster {
  constructor({ x, z }, area) {
    super({ x, z, y: 1.7, stats: ANGLER, radius: 0.65, barHeight: 1.4, colors: ['#3a3f5c', '#d9ff6b', '#1d2033'], flying: true, hitSound: 'squish' });
    this.area = area; // the Deep: it never swims out of it
    this.phase = Math.random() * 10;
    this.lungeTimer = 0;
    this.lureTimer = 0;
    this.touchDamage = false;
    this.restTimer = Math.random() * attackTime(ANGLER.firstLureDelay);
    const skin = '#3a3f5c';
    const belly = '#59607f';
    part(this.body, [1.0, 0.9, 1.0], skin, [0, 0, 0]);
    part(this.body, [0.9, 0.3, 0.8], belly, [0, -0.35, 0.05]);
    part(this.body, [0.8, 0.12, 0.1], '#1d2033', [0, -0.12, 0.51]); // the mouth
    for (let i = -3; i <= 3; i++) part(this.body, [0.06, 0.12, 0.06], '#f4f4e8', [i * 0.1, -0.02, 0.53]); // teeth
    for (const s of [-1, 1]) {
      shine(part(this.body, [0.16, 0.16, 0.06], '#f4f4e8', [s * 0.28, 0.2, 0.5], { emissive: '#bfefff' }), 0.6); // eyes
      part(this.body, [0.08, 0.08, 0.04], '#1d1d1d', [s * 0.28, 0.2, 0.54]);
      part(this.body, [0.05, 0.35, 0.3], belly, [s * 0.53, -0.05, -0.1]); // side fins
    }
    this.tail = new THREE.Group();
    this.tail.position.set(0, 0, -0.5);
    this.body.add(this.tail);
    part(this.tail, [0.08, 0.6, 0.45], belly, [0, 0, -0.22]);
    // The lure: a bent stalk with a glowing bulb out in front.
    part(this.body, [0.06, 0.45, 0.06], skin, [0, 0.65, 0.2]);
    part(this.body, [0.06, 0.06, 0.4], skin, [0, 0.86, 0.4]);
    this.lure = shine(part(this.body, [0.2, 0.2, 0.2], '#e6ff8a', [0, 0.75, 0.62], { emissive: '#d9ff6b' }), 1.6);
    this.lure.castShadow = false;
    this.batchBody(); // The glowing eyes and pulsing lure stay separate.
  }

  /** (For monsterXp) a lunge, then it backs off. */
  get strongestAttack() {
    return { damage: this.damage, cooldown: attackTime(ANGLER.retreat), windup: attackTime(ANGLER.lureTime) };
  }

  get opening() {
    return this.lureTimer > 0 && 'Lure exposed!';
  }

  interrupt() {
    this.lureTimer = 0;
    this.bitPlayer();
  }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    const p = game.player.object3d.position;
    const target = new THREE.Vector3(p.x, p.y + 1.1, p.z);
    const dist = pos.distanceTo(target);
    const chasing = this.chasing({ ...toPlayer, dist }, ANGLER.notice);
    if (this.lungeTimer > 0 && (this.lungeTimer -= dt) <= 0) this.bitPlayer();
    this.touchDamage = this.lungeTimer > 0;
    this.restTimer -= dt;
    let goal;
    let speed = ANGLER.speed;
    if (!chasing || !this.area.isInside(p.x, p.z, 1)) {
      const a = game.elapsed * 0.5 + this.phase;
      goal = this.home.clone().add(new THREE.Vector3(Math.sin(a) * 2.5, Math.sin(a * 1.7) * 0.4, Math.cos(a) * 2.5));
      speed = 1.4;
    } else if (this.lureTimer > 0) {
      this.velocity.set(0, 0, 0);
      this.lureTimer -= dt;
      if (this.lureTimer <= 0) {
        this.lungeTimer = ANGLER.lungeTime;
        game.sound?.play('swish', { volume: 0.5 });
      }
      return;
    } else if (this.lungeTimer > 0) {
      goal = pos.clone().add(this.lungeDir);
      speed = ANGLER.lungeSpeed;
    } else if (this.restTimer > 0) {
      goal = pos.clone().add(new THREE.Vector3(-toPlayer.x * 3, 0, -toPlayer.z * 3)).setY(1.8); // back off
      speed = 2.2;
    } else if (dist < ANGLER.lungeRange) {
      this.lureTimer = attackTime(ANGLER.lureTime);
      this.lungeDir = target.sub(pos).normalize().multiplyScalar(ANGLER.lungeSpeed);
      this.velocity.set(0, 0, 0);
      return;
    } else {
      goal = target.clone().setY(1.8);
    }
    // Never out of the Deep (flyers don't check for walls on their own).
    if (!this.area.isInside(goal.x, goal.z, 2)) goal.set(this.home.x, 1.7, this.home.z);
    goal.y = THREE.MathUtils.clamp(goal.y, 0.9, 3);
    const to = goal.sub(pos);
    const d = to.length() || 1;
    this.velocity.lerp(to.multiplyScalar(Math.min(speed, d * 2) / d), 1 - Math.exp(-4 * dt));
  }

  bitPlayer() {
    this.lungeTimer = 0;
    this.restTimer = attackTime(ANGLER.retreat);
  }

  animate(dt, game) {
    const t = game.elapsed + this.phase;
    this.tail.rotation.y = Math.sin(t * 7) * 0.5;
    this.body.position.y = Math.sin(t * 1.8) * 0.08;
    this.lure.material.emissiveIntensity = this.lureTimer > 0 ? 3 + Math.sin(t * 14) : 1.3 + Math.sin(t * 3) * 0.4;
    if (Math.hypot(this.velocity.x, this.velocity.z) > 0.3) turnTo(this.body, Math.atan2(this.velocity.x, this.velocity.z), dt, 6);
  }
}

const SHELL = '#c9452f';
const SHELL_DARK = '#8f2d1f';
const SHELL_LIGHT = '#e8704a';

/**
 * Clawdia, the giant crab who guards the sunken Tulane ship in the Deep: the boss of the Deep
 * (clawdia in src/data/monsters.json). She sleeps half-buried until you come close. She scuttles
 * after you sideways and lifts her huge claws: a red circle shows where they'll come down, then
 * they're stuck in the sand for a moment. Get too close to her face and she snaps. At half health
 * she gets faster.
 */
export class GiantCrab extends Monster {
  constructor({ x, z }) {
    super({ x, z, stats: CLAWDIA, radius: 1.9, barHeight: 3.6, colors: [SHELL, SHELL_LIGHT, '#ffd9c2'], hitSound: 'stone' });
    this.boss = 'Clawdia the Giant Crab';
    this.awake = false;
    this.state = 'walk';
    this.timer = 0;
    this.cooldown = attackTime(CLAWDIA.firstAttackDelay);
    this.facing = 0;
    this.walkPhase = 0;
    this.slamAt = new THREE.Vector3();
    this.buildModel();
    this.batchBody();
    const warningMaterial = new THREE.MeshBasicMaterial({ color: '#ff3b1f', transparent: true, opacity: 0.35, depthWrite: false });
    this.warning = new THREE.Mesh(new THREE.CircleGeometry(1, 28), warningMaterial); // (scaled to the slam's size)
    this.warning.rotation.x = -Math.PI / 2;
    this.warning.visible = false;
    this.object3d.add(this.warning);
  }

  buildModel() {
    const b = this.body;
    part(b, [3.2, 1.2, 2.6], SHELL, [0, 1.3, 0]);
    part(b, [2.8, 0.4, 2.2], SHELL_LIGHT, [0, 2.05, 0]); // the domed top
    part(b, [1.8, 0.3, 1.4], SHELL_LIGHT, [0, 2.35, -0.1]);
    part(b, [3.0, 0.3, 2.4], SHELL_DARK, [0, 0.65, 0]); // underside
    for (const [x, z, s] of [[0.8, -0.5, 0.3], [-0.6, 0.3, 0.25], [0.1, -0.8, 0.2], [-1.1, -0.6, 0.22]]) {
      part(b, [s, s * 0.8, s], '#efe6d2', [x, 2.45, z]); // barnacles
    }
    part(b, [1.4, 0.15, 0.1], '#3a1a12', [0, 1.05, 1.31]); // the mouth
    this.eyes = [-1, 1].map((s) => {
      const stalk = new THREE.Group();
      stalk.position.set(s * 0.5, 1.9, 1.1);
      b.add(stalk);
      part(stalk, [0.16, 0.9, 0.16], SHELL_DARK, [0, 0.45, 0]);
      part(stalk, [0.36, 0.36, 0.36], '#1d1d1d', [0, 1.0, 0]);
      shine(part(stalk, [0.12, 0.12, 0.06], '#ffffff', [0.06, 1.06, 0.18], { emissive: '#ffffff' }), 0.6);
      return stalk;
    });
    // Two huge claws on arms that lift up for the slam.
    this.claws = [-1, 1].map((s) => {
      const arm = new THREE.Group();
      arm.position.set(s * 1.5, 1.4, 0.9);
      b.add(arm);
      // The claw moves with the arm. Only its lower pincer needs a separate pivot.
      const reach = 1.3;
      part(arm, [0.45, 0.45, reach], SHELL_DARK, [0, 0, 0.6]);
      part(arm, [1.0, 0.8, 1.2], SHELL, [0, 0, reach + 0.5]);
      part(arm, [0.8, 0.2, 0.2], SHELL_LIGHT, [0, 0.42, reach + 0.4]);
      const pincer = new THREE.Group();
      pincer.position.set(0, -0.25, reach + 1.05);
      arm.add(pincer);
      part(pincer, [0.8, 0.25, 0.8], SHELL_DARK, [0, 0, 0.35]);
      return { arm, pincer };
    });
    this.legs = [];
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const hip = new THREE.Group();
        hip.position.set(s * 1.55, 1.0, 0.5 - i * 0.7);
        b.add(hip);
        part(hip, [1.0, 0.22, 0.22], SHELL_DARK, [s * 0.5, 0.15, 0]);
        part(hip, [0.22, 1.0, 0.22], SHELL, [s * 1.0, -0.35, 0]);
        this.legs.push({ hip, side: s, phase: i * 2.1 });
      }
    }
  }

  get angry() {
    return this.enraged;
  }

  /** (For monsterXp) the claw slam. */
  get strongestAttack() {
    return { damage: CLAWDIA.slamDamage, cooldown: attackTime(CLAWDIA.slamCooldown), windup: attackTime(CLAWDIA.slamWindup) };
  }

  get opening() {
    return this.state === 'stuck' && 'Claws stuck! Hit now!';
  }

  get canRetreat() {
    return this.awake && this.state === 'walk';
  }

  get battleHint() {
    if (this.state === 'slamWind') return 'Claws up! Roll away';
    if (this.state === 'snapWind') return 'Snap! Get behind her';
    return (this.knowsWeakness && 'Smash her shell');
  }

  interrupt() {
    this.warning.visible = false;
    this.state = 'walk';
    this.cooldown = attackTime(CLAWDIA.slamCooldown);
  }

  get signatureMove() { return { shape: 'ring', hint: 'Sand wave! Get close' }; }

  think(dt, game, toPlayer) {
    const pos = this.object3d.position;
    const speedUp = this.angry ? CLAWDIA.angryWindup : 1;
    this.cooldown -= dt;
    this.moving = 0;
    this.velocity.x = this.velocity.z = 0;
    if (!this.awake) {
      if (toPlayer.dist < CLAWDIA.notice && !toPlayer.playerDown) this.wake(game);
      return;
    }
    if (toPlayer.playerDown) {
      if (this.state !== 'walk') this.interrupt();
      return;
    }
    this.timer -= dt;
    switch (this.state) {
      case 'slamWind':
        if (this.timer <= 0) this.slam(game);
        return;
      case 'stuck':
      case 'snapWind':
        if (this.state === 'snapWind' && this.timer <= 0) this.snap(game, toPlayer);
        else if (this.timer <= 0) {
          this.state = 'walk';
          this.startRetreat();
        }
        return;
      default:
        break;
    }
    this.facing = Math.atan2(toPlayer.x, toPlayer.z);
    if (this.enraged && this.cooldown <= 0 && this.sand && this.tryMove(toPlayer, this.signatureMove)) {
      this.sand = false;
      return;
    }
    if (!this.snapped && this.cooldown <= 0 && toPlayer.dist < CLAWDIA.snapRange + this.radius * 0.5 && !game.player.swimming) {
      this.state = 'snapWind';
      this.snapped = true;
      this.timer = attackTime(CLAWDIA.snapWindup) * speedUp;
      return;
    }
    if (this.cooldown <= 0 && toPlayer.dist < CLAWDIA.slamReach) {
      const p = game.player.object3d.position;
      this.slamAt.set(p.x, game.heightAt(p.x, p.z), p.z);
      this.state = 'slamWind';
      this.timer = attackTime(CLAWDIA.slamWindup) * speedUp;
      this.warning.scale.setScalar(CLAWDIA.slamRadius);
      this.warning.visible = true;
      return;
    }
    // Scuttle sideways toward you, but never far from the wreck.
    const homeDist = Math.hypot(pos.x - this.home.x, pos.z - this.home.z);
    let dx = toPlayer.x;
    let dz = toPlayer.z;
    const stayNear = CLAWDIA.stayNear;
    if (homeDist > stayNear) {
      dx = (this.home.x - pos.x) / homeDist;
      dz = (this.home.z - pos.z) / homeDist;
    }
    if (toPlayer.dist > 2.5 || homeDist > stayNear) {
      const speed = (this.angry ? CLAWDIA.angrySpeed : CLAWDIA.speed) * (homeDist > stayNear && toPlayer.dist > stayNear ? 1.2 : 1);
      this.velocity.x = dx * speed;
      this.velocity.z = dz * speed;
      this.moving = speed;
    }
  }

  wake(game) {
    this.awake = true;
    game.cameraRig?.shake(0.4);
    game.sound?.play('thump', { volume: 1.5 });
    game.particles?.burst(this.object3d.position.clone().setY(1), { count: 40, colors: ['#8a8a78', '#c9b77a', '#ffffff'], speed: 6, size: 0.25, up: 0.6 });
    game.questLog?.toast('The sand shakes... CLAWDIA THE GIANT CRAB wakes up!', 4);
  }

  /** Asleep, her buried shell shrugs off the first hit, and she wakes up (no sneaking up on her from afar). */
  hit(game, toPlayer, damage = HEART, how = {}) {
    if (!this.awake) {
      this.wake(game);
      game.sound?.play('block');
      return false;
    }
    return super.hit(game, toPlayer, damage, how);
  }

  slam(game) {
    this.warning.visible = false;
    this.state = 'stuck';
    this.snapped = false;
    this.sand = true;
    this.timer = CLAWDIA.stuckTime;
    this.cooldown = attackTime(this.angry ? CLAWDIA.angrySlamCooldown : CLAWDIA.slamCooldown);
    const player = game.player;
    const p = player.object3d.position;
    const at = this.slamAt;
    game.particles?.burst(at.clone().setY(at.y + 0.3), { count: 40, colors: ['#8a8a78', '#c9b77a', '#e8704a'], speed: 7, size: 0.25, up: 0.6 });
    game.cameraRig?.shake(0.45);
    game.sound?.play('thump', { volume: 1.7 });
    if (!player.dead && Math.hypot(p.x - at.x, p.z - at.z) < CLAWDIA.slamRadius && p.y - at.y < 1.2) player.takeDamage(game, CLAWDIA.slamDamage + (this.power - this.damage), at.x, at.z);
  }

  snap(game, toPlayer) {
    this.state = 'walk';
    this.startRetreat();
    this.cooldown = attackTime(this.angry ? CLAWDIA.angrySnapCooldown : CLAWDIA.snapCooldown);
    game.sound?.play('swish', { volume: 0.9 });
    const player = game.player;
    const facingPlayer = Math.cos(Math.atan2(toPlayer.x, toPlayer.z) - this.facing) > 0.5;
    if (!player.dead && toPlayer.dist < CLAWDIA.snapRange + this.radius * 0.5 && facingPlayer) {
      const pos = this.object3d.position;
      player.takeDamage(game, this.power, pos.x, pos.z);
    }
  }

  defeat(game) {
    this.warning.visible = false;
    super.defeat(game);
  }

  animate(dt, game) {
    const pos = this.object3d.position;
    // The red circle stays where the claws will land (it's ours, but drawn in the world).
    this.warning.position.set(this.slamAt.x - pos.x, this.slamAt.y + 0.07 - pos.y, this.slamAt.z - pos.z);
    const pulse = 0.25 + Math.sin(game.elapsed * 18) * 0.1;
    this.warning.material.opacity = pulse + 0.1;
    // Asleep: sunk half into the sand.
    this.body.position.y += ((this.awake ? 0 : -0.9) - this.body.position.y) * (1 - Math.exp(-3 * dt));
    if (this.awake && this.state !== 'stuck') {
      const angle = this.moving ? this.facing : this.state === 'slamWind' ? Math.atan2(this.slamAt.x - pos.x, this.slamAt.z - pos.z) : this.facing;
      turnTo(this.body, angle, dt, 5);
    }
    this.walkPhase += dt * (this.moving ? this.moving * 3 : 0);
    for (const leg of this.legs) leg.hip.rotation.z = Math.sin(this.walkPhase + leg.phase) * 0.35 * leg.side;
    // Claws: up high while winding up, down in the sand when stuck, waving otherwise.
    const t = game.elapsed;
    let lift = Math.sin(t * 2) * 0.15;
    let pinch = 0.2 + Math.max(0, Math.sin(t * 4)) * 0.3;
    if (this.state === 'slamWind') lift = -1.3;
    else if (this.state === 'stuck') lift = 0.55;
    else if (this.state === 'snapWind') pinch = 0.8;
    for (const c of this.claws) {
      c.arm.rotation.x += (lift - c.arm.rotation.x) * (1 - Math.exp(-12 * dt));
      c.pincer.rotation.x = pinch;
    }
    for (const e of this.eyes) e.rotation.z = Math.sin(t * 3 + e.position.x) * 0.15;
  }
}
