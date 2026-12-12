import * as THREE from 'three';
import { colliderAt } from '../core/collision.js';
import { SEA } from '../config.js';
import { monsterStats } from '../data/db.js';

const ALL = monsterStats('all');

/**
 * A warning and its hit area share one set of dimensions and a fixed aim. A monster can
 * still use its normal movement, bite, etc. between moves. During a move it commits to
 * the marked spot, attacks once and stops to rest. Nothing survives its owner.
 */
export class MonsterMove {
  constructor(owner, toPlayer, move, windup, rushTime) {
    const { specialRange: range, specialRadius: radius } = owner.stats;
    const { shape, hint, rush } = move;
    this.hint = hint;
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
    this.fill = new THREE.MeshBasicMaterial({ color: '#ff3725', transparent: true, depthWrite: false, side: THREE.DoubleSide });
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
      case 'burst':
        this.circle(this.origin, radius);
        break;
      case 'line':
      case 'fan':
        this.strip(this.origin.clone().addScaledVector(this.dir, half), angle, half, radius, shape === 'fan');
        break;
      default:
        throw new Error('Unknown attack shape ' + shape);
    }
    this.align();
  }

  circle(center, outer, inner = 0) {
    const geometry = new THREE.RingGeometry(inner, outer, 40, 5).rotateX(-Math.PI / 2);
    this.addZone(geometry, center, 0, (x, z) => {
      const d = Math.hypot(x, z);
      return d <= outer && d >= inner;
    });
  }

  strip(center, angle, half, radius, fan = false) {
    const geometry = new THREE.PlaneGeometry(radius * 2, half * 2, 2, 16).rotateX(-Math.PI / 2);
    const scale = (z) => fan ? (z + half) / (2 * half) : 1;
    const points = geometry.attributes.position;
    if (fan) for (let i = 0; i < points.count; i++) points.setX(i, points.getX(i) * scale(points.getZ(i)));
    this.addZone(geometry, center, angle, (x, z) => Math.abs(z) <= half && Math.abs(x) <= radius * scale(z));
  }

  // Drape the warning over hills. It stays where it was aimed even if a hit or another
  // monster moves the attacker. In the sea the marker goes just under the swimmer.
  addZone(geometry, { x, z }, angle, contains) {
    const game = this.owner.game;
    const positions = geometry.attributes.position;
    geometry.rotateY(angle).translate(x - this.origin.x, 0, z - this.origin.z);
    for (let i = 0; i < positions.count; i++) {
      const ground = this.swimming ? SEA.level - SEA.swimDepth : game.heightAt(this.origin.x + positions.getX(i), this.origin.z + positions.getZ(i));
      positions.setY(i, ground + 0.09 - this.origin.y);
    }
    const zone = new THREE.Mesh(geometry, this.fill);
    const outline = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 90), this.edge);
    this.group.add(zone, outline);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    this.zones.push({
      center: new THREE.Vector3(x, this.swimming ? SEA.level - SEA.swimDepth : game.heightAt(x, z), z),
      hits: (p) => contains((p.x - x) * cos - (p.z - z) * sin, (p.x - x) * sin + (p.z - z) * cos),
    });
  }

  align() {
    this.group.position.copy(this.origin).sub(this.owner.object3d.position);
    const progress = 1 - Math.max(0, this.time) / this.windup;
    this.fill.opacity = 0.2 + progress * 0.38;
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
      game.sound?.play(this.rushTime ? 'swish' : 'thump');
      for (const zone of this.zones) {
        game.particles?.burst(zone.center, { count: 22, colors: owner.colors, speed: 6, size: 0.18, life: 0.45 });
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
