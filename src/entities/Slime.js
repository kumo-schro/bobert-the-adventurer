import { jellyModel } from '../models/worldArt.js';
import * as THREE from 'three';
import { Monster } from './Monster.js';
import { part } from '../models/character.js';
import { createArtifact } from '../models/gear.js';
import { monsterStats } from '../data/db.js';

/**
 * A wobbly jelly cube that hops around its home and chases the player.
 * `stats` are its numbers in src/data/monsters.json (health, damage, hop speed, size...): every
 * kind of slime has its own (the Gelationus Slime, blue slimes, amber slimes, royal slimes...).
 * With `artifact: true` the stolen artifact is stuck inside it.
 */
export class Slime extends Monster {
  // (No stats: a blue slime's. The tests spawn these as training dummies.)
  constructor({ x, z }, { stats = monsterStats('blueSlime'), color = '#5fe36a', glow = '#2a8f30', artifact = false } = {}) {
    const size = stats.size;
    super({
      x,
      z,
      stats,
      radius: 1.3 * size,
      barHeight: 3.1 * size,
      hitSound: 'squish',
      colors: [color, '#ffffff', glow],
    });
    this.size = size;
    this.hopTimer = 1;
    this.squash = 0;
    this.buildModel(color, glow, artifact);
    this.batchBody();
  }

  /** The Gelationus Slime from the merchant's quest: big, tough, and carrying the artifact. */
  static boss(position) {
    const slime = new Slime(position, { stats: monsterStats('gelationusSlime'), artifact: true });
    slime.boss = 'The Gelationus Slime';
    return slime;
  }

  /** A little blue slime from the farmer's slime hunt. */
  static blue(position) {
    return new Slime(position, { stats: monsterStats('blueSlime'), color: '#4cc9f0', glow: '#1f6fa8' });
  }

  buildModel(color, glow, hasArtifact) {
    // `shape` is scaled for squash & stretch; it pivots at the slime's feet.
    this.shape = new THREE.Group();
    this.shape.scale.setScalar(this.size);
    this.body.add(this.shape);

    if (!jellyModel(this.shape, color, glow)) this.classicModel(color, glow);
    if (hasArtifact) {
      this.artifact = createArtifact(); // visible through the jelly
      this.artifact.position.set(0, 0.55, 0);
      this.shape.add(this.artifact);
    }
  }

  classicModel(color, glow) {
    const jelly = new THREE.MeshLambertMaterial({ color, transparent: true, opacity: 0.6, emissive: glow, emissiveIntensity: 0.35 });
    const jellyBox = (size, pos) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), jelly);
      mesh.position.set(...pos);
      mesh.castShadow = true;
      this.shape.add(mesh);
    };
    jellyBox([2.4, 1.9, 2.4], [0, 0.95, 0]);
    jellyBox([1.8, 0.45, 1.8], [0, 2.12, 0]);
    for (const [x, z] of [[1.25, 0.6], [-1.25, -0.4], [0.3, 1.25], [-0.7, -1.25]]) {
      jellyBox([0.35, 0.3, 0.35], [x, 0.15, z]); // gooey drips
    }

    // Face
    const dark = new THREE.Color(glow).offsetHSL(0, 0, -0.1).getStyle();
    for (const side of [-1, 1]) {
      part(this.shape, [0.46, 0.52, 0.06], '#ffffff', [side * 0.5, 1.35, 1.23]);
      part(this.shape, [0.22, 0.3, 0.06], '#1d1d1d', [side * 0.45, 1.3, 1.27]);
      part(this.shape, [0.08, 0.08, 0.04], '#ffffff', [side * 0.4, 1.38, 1.31]);
      part(this.shape, [0.5, 0.1, 0.06], dark, [side * 0.5, 1.7, 1.23]).rotation.z = side * 0.25; // angry brows
    }
    part(this.shape, [0.7, 0.14, 0.06], dark, [0, 0.78, 1.23]);
    // Small-block details: two little fangs, a shine on the jelly, and bubbles floating inside.
    for (const side of [-1, 1]) part(this.shape, [0.1, 0.12, 0.04], '#ffffff', [side * 0.2, 0.67, 1.24]);
    const shine = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.55 });
    for (const [size, pos] of [[[0.36, 0.16, 0.04], [-0.72, 1.62, 1.21]], [[0.14, 0.14, 0.04], [-0.42, 1.7, 1.21]]]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), shine);
      mesh.position.set(...pos);
      this.shape.add(mesh);
    }
    const bubble = new THREE.MeshLambertMaterial({ color: new THREE.Color(color).offsetHSL(0, 0, 0.2), transparent: true, opacity: 0.5, emissive: glow, emissiveIntensity: 0.3 });
    for (const [s, x, y, z] of [[0.22, 0.6, 0.6, -0.4], [0.16, -0.5, 1.1, -0.6], [0.12, 0.3, 1.5, -0.2], [0.18, -0.7, 0.45, 0.3]]) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(s, s, s), bubble);
      mesh.position.set(x, y, z);
      this.shape.add(mesh);
    }
  }

  get splat() {
    if (this.artifact) {
      if (this.enraged && this.stageTwoMoves % 2 === 0) return { shape: 'line', rush: true, hint: 'Jelly rush! Step aside' };
      return { shape: 'target', hint: 'Belly flop! Leave the spot' };
    }
    if (this.isAmberSlime) return { shape: 'target' };
    if (this.isRoyalSlime) return { shape: 'twins' };
    return { shape: 'burst' };
  }

  get battleHint() {
    return this.enraged ? 'Watch for a rush' : (this.knowsWeakness && 'Try a thrust or ice');
  }

  think(dt, game, toPlayer) {
    this.hopTimer -= dt;
    if (!this.onGround || this.hopTimer > 0) return;

    const chasing = this.chasing(toPlayer, this.stats.notice, !game.player.swimming);
    if (chasing && this.tryMove(toPlayer, this.splat)) return;
    let dirX;
    let dirZ;
    if (chasing) {
      dirX = toPlayer.x;
      dirZ = toPlayer.z;
    } else {
      const pos = this.object3d.position;
      const hx = this.home.x - pos.x;
      const hz = this.home.z - pos.z;
      const homeDist = Math.hypot(hx, hz);
      const a = Math.random() * Math.PI * 2;
      dirX = homeDist > 4 ? hx / homeDist : Math.cos(a) * 0.5;
      dirZ = homeDist > 4 ? hz / homeDist : Math.sin(a) * 0.5;
    }
    const speed = this.stats.speed * (0.6 + this.size * 0.4); // bigger slimes hop further
    this.velocity.set(dirX * speed, 8 * (0.7 + this.size * 0.3), dirZ * speed);
    this.onGround = false;
    this.hopTimer = chasing ? this.stats.hopEvery : 2.4;
  }

  walk(dt, game) {
    const move = this.special;
    if (!this.artifact || move?.shape !== 'target') return super.walk(dt, game);
    // Compress, spring towards the original mark, then flatten on impact.
    // Keep the normal shoreline and obstacle checks throughout the flight.
    const flight = Math.max(0, 1 - move.time / (move.windup * .68));
    if (!flight || dt <= 0) return super.walk(dt, game);
    const t = Math.min(1, flight);
    const dest = move.zones[0].center, pos = this.object3d.position;
    const slide = t * t * (3 - 2 * t);
    const step = 1 / (dt * this.speedScale);
    this.velocity.x = (THREE.MathUtils.lerp(move.origin.x, dest.x, slide) - pos.x) * step;
    this.velocity.z = (THREE.MathUtils.lerp(move.origin.z, dest.z, slide) - pos.z) * step;
    super.walk(dt, game);
    const arc = 4 * t * (1 - t) * this.stats.flopHeight;
    pos.y = Math.max(game.heightAt(pos.x, pos.z), THREE.MathUtils.lerp(move.origin.y, dest.y, slide) + arc);
    this.velocity.y = 0;
    if (t === 1) game.cameraRig?.shake(.13);
  }

  landed() {
    this.squash = 0.35; // splat!
  }

  hit(game, toPlayer, damage, how) {
    this.squash = 0.45;
    if (!this.boss) this.hopTimer = 0.9; // the big one keeps coming
    super.hit(game, toPlayer, damage, how);
  }

  animate(dt, game) {
    const pos = this.object3d.position;
    const p = game.player.object3d.position;
    const aim = this.special?.dir;
    const turn = (aim ? Math.atan2(aim.x, aim.z) : Math.atan2(p.x - pos.x, p.z - pos.z)) - this.body.rotation.y;
    this.body.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-6 * dt));

    this.squash *= Math.exp(-6 * dt);
    const sy = this.onGround ? 1 - this.squash + Math.sin(game.elapsed * 4) * 0.04 : 1.12 + .22 * (this.special?.progress ?? 0);
    const sxz = 1 / Math.sqrt(sy);
    this.body.scale.set(sxz, sy, sxz);
    if (this.artifact) this.artifact.rotation.y += dt;
  }
}
