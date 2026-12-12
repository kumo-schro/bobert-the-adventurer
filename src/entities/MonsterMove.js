import * as THREE from 'three';
import { attackSurface } from './attackSurface.js';
import { colliderAt } from '../core/collision.js';
import { SEA } from '../config.js';
import { monsterStats } from '../data/db.js';

const ALL = monsterStats('all');

// Some ordinary moves use just a footprint. Give them the same short
// dodge cue as a boss attack, even before the guide has a page for them.
const dodge = {
  target: 'Move off the mark!',
  twins: 'Stay between the marks!',
  ring: 'Step inside the ring!',
  burst: 'Back away from the splash!',
  line: 'Move sideways!',
  fan: 'Slip past the narrow end!',
};

/**
 * A warning and its hit area share one set of dimensions and a fixed aim. A monster can
 * still use its normal movement, bite, etc. between moves. During a move it commits to
 * the marked spot, attacks once and stops to rest. Nothing survives its owner.
 */
export class MonsterMove {
  constructor(owner, toPlayer, move, windup, rushTime) {
    const range = move.range ?? owner.stats.specialRange;
    const radius = move.radius ?? owner.stats.specialRadius;
    const { shape, hint, rush } = move;
    this.hint = hint ?? dodge[shape];
    this.shape = shape;
    this.owner = owner;
    this.origin = owner.object3d.position.clone();
    this.dir = new THREE.Vector3(toPlayer.x, 0, toPlayer.z);
    this.windup = Math.max(Number.EPSILON, windup);
    this.time = windup;
    this.rushTime = rush ? rushTime : 0;
    this.range = range;
    this.contactReach = radius;
    this.swimming = owner.game.player.swimming;
    this.zones = [];
    this.fill = new THREE.MeshBasicMaterial({ color: '#ff3829', transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.fill.forceSinglePass = true;
    this.edge = new THREE.LineBasicMaterial({ color: '#fff3a2', transparent: true, depthWrite: false });
    this.group = new THREE.Group();
    owner.object3d.add(this.group);
    const aim = owner.game.player.object3d.position;
    const angle = Math.atan2(toPlayer.x, toPlayer.z);
    const half = range / 2;
    switch (shape) {
      case 'target':
        this.circle(aim, radius);
        break;
      case 'halo':
        // The stones land around the point where you were standing.
        this.circle(aim, radius, Math.min(radius, owner.stats.eyeRadius));
        break;
      case 'wire':
        this.strip(aim, angle + Math.PI / 2, half, radius);
        break;
      case 'rails':
        for (const side of [-1, 1]) {
          const d = side * (radius + owner.stats.laneWidth / 2);
          const center = this.origin.clone().addScaledVector(this.dir, half);
          center.x += toPlayer.z * d;
          center.z -= toPlayer.x * d;
          this.strip(center, angle, half, radius);
        }
        break;
      case 'twins':
        for (const side of [-1, 1]) {
          const d = side * radius * 1.45;
          this.circle({ x: aim.x + toPlayer.z * d, z: aim.z - toPlayer.x * d }, radius);
        }
        break;
      case 'cross':
        this.strip(aim, angle, range, radius);
        this.strip(aim, angle + Math.PI / 2, range, radius);
        break;
      case 'ring':
        this.circle(this.origin, range, Math.max(0, range - radius));
        break;
      case 'pound':
      case 'burst':
        this.circle(this.origin, radius);
        break;
      case 'line':
      case 'fan':
      case 'clap':
        this.strip(this.origin.clone().addScaledVector(this.dir, half), angle, half, radius, shape !== 'line');
        if (shape === 'clap') this.strip(this.origin.clone().addScaledVector(this.dir, -half), angle + Math.PI, half, radius, true);
        break;
      default:
        throw new Error('Unknown attack shape ' + shape);
    }
    this.align();
  }

  circle({ x, z }, outer, inner = 0) {
    const n = 40;
    const point = (i, radius, rim) => {
      const a = i * (2 * Math.PI / n);
      return { x: x + Math.cos(a) * radius, z: z + Math.sin(a) * radius, rim };
    };
    // A disc is convex. Split a hollow ring into wedges, hiding their joins.
    const pieces = inner > 0
      ? Array.from({ length: n }, (_, i) => [
          point(i, outer, true), point(i + 1, outer, false), point(i + 1, inner, true), point(i, inner, false),
        ])
      : [Array.from({ length: n }, (_, i) => point(i, outer, true))];
    attackSurface(this, pieces);
    this.zones.push({
      center: this.onSurface(x, z),
      band: inner > 0 ? (inner + outer) / 2 : 0,
      hits: p => {
        const d = Math.hypot(p.x - x, p.z - z);
        return d <= outer && d >= inner;
      },
    });
  }

  strip({ x, z }, angle, half, radius, fan = false) {
    const cos = Math.cos(angle), sin = Math.sin(angle);
    const point = (u, v) => ({ x: x + u * cos + v * sin, z: z - u * sin + v * cos, rim: true });
    const points = fan ? [point(0, -half)] : [point(-radius, -half), point(radius, -half)];
    points.push(point(radius, half), point(-radius, half));
    attackSurface(this, [points]);
    this.zones.push({
      center: this.onSurface(x, z),
      hits: p => {
        const u = (p.x - x) * cos - (p.z - z) * sin;
        const v = (p.x - x) * sin + (p.z - z) * cos;
        const width = fan ? radius * (v + half) / (2 * half) : radius;
        return Math.abs(v) <= half && Math.abs(u) <= width;
      },
    });
  }

  onSurface(x, z) {
    const y = this.swimming ? SEA.level - SEA.swimDepth : this.owner.game.heightAt(x, z);
    return new THREE.Vector3(x, y, z);
  }

  align() {
    this.group.position.copy(this.origin).sub(this.owner.object3d.position);
    const progress = 1 - Math.max(0, this.time) / this.windup;
    this.fill.opacity = 0.36 + progress * 0.34;
    this.edge.opacity = 0.8 + Math.sin(progress * Math.PI * 5) * 0.2;
  }

  update(dt) {
    const { owner, origin } = this;
    const game = owner.game;
    const player = game.player;
    const p = player.object3d.position;
    const pos = owner.object3d.position;
    this.time -= dt;
    // A charge may run off a ledge. Keep gravity working during the rush.
    owner.velocity.x = owner.velocity.z = 0;
    if (owner.flying || owner.aquatic) owner.velocity.y = 0;
    if (this.time > 0) return;
    if (!this.released) {
      this.released = true;
      if (this.shape === 'pound') game.sound?.play('thump', { volume: 1.5 });
      else game.sound?.play(this.rushTime ? 'swish' : 'thump');
      for (const zone of this.zones) {
        if (zone.band) {
          // Keep the opening readable even at the instant of impact.
          for (let i = 0; i < 12; i++) {
            const a = i * Math.PI / 6;
            const p = this.onSurface(zone.center.x + zone.band * Math.cos(a), zone.center.z + zone.band * Math.sin(a));
            game.particles?.burst(p, { count: 2, colors: owner.colors, speed: 2, up: 2, size: .22, life: .4 });
          }
        } else game.particles?.burst(zone.center, { count: 22, colors: owner.colors, speed: 6, size: 0.18, life: 0.45 });
      }
    }
    if (this.rushTime) {
      // Walk/swim physics still apply. A rush hurts only when the monster reaches you.
      const speed = this.range / this.rushTime / owner.speedScale;
      owner.velocity.x = this.dir.x * speed;
      owner.velocity.z = this.dir.z * speed;
    }
    const reached = !this.rushTime || Math.hypot(p.x - pos.x, p.z - pos.z) < owner.radius + this.contactReach;
    const clear = !player.swimming && p.y - game.heightAt(p.x, p.z) > ALL.jumpClearance;
    if (!this.hit && reached && !clear && this.zones.some((zone) => zone.hits(p))) {
      this.hit = true;
      player.takeDamage(game, owner.power, origin.x, origin.z);
    }
    if (this.time <= -this.rushTime) owner.finishMove();
  }

  dispose() {
    this.group.removeFromParent();
    for (const mesh of this.group.children) mesh.geometry.dispose();
    this.fill.dispose();
    this.edge.dispose();
  }
}

/** A land monster can't aim at you through a dungeon wall or a building. */
export function clearPath(owner, toPlayer) {
  if (owner.flying || owner.aquatic) return true;
  const pos = owner.object3d.position;
  const game = owner.game;
  for (let d = owner.radius; d < toPlayer.dist; d += 0.5) {
    const x = pos.x + toPlayer.x * d;
    const z = pos.z + toPlayer.z * d;
    if (!game.isWalkable(x, z) || colliderAt(x, z, game.colliders, (c) => c.isMonster)) return false;
  }
  return true;
}
