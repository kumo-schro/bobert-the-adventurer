import * as THREE from 'three';
import { AURORA_BEATS, AURORA_PITCHES } from './songbook.js';
import { colliderAt } from '../core/collision.js';

// The horn call in boss_hush.ly. The three accents divide a bar 3 + 3 + 2.
// Sound.note is a plucked G. Complete D, F♯, A with the D above on impact.

const mint = '#51ffd2';
const gold = '#ffeb87';

function place(move, target) {
  const { owner, origin, dir } = move;
  const { game, home, stats } = owner;
  const dist = stats.starDistance;
  const side = owner.nextSide ?? 1;
  const boundary = owner.echo ? game.arena.center.radius : owner.arenaRadius;
  const angle = Math.atan2(dir.x, dir.z);
  // Alternate wings. Near an edge, use the other side or a step inward.
  // Never ask a player to leave the arena, run through the boss or climb.
  for (const offset of [side, -side, side * 1.5, -side * 1.5, 2, 0]) {
    const a = angle + offset * Math.PI / 2;
    const x = target.x + dist * Math.sin(a), z = target.z + dist * Math.cos(a);
    if (Math.hypot(x - home.x, z - home.z) + stats.starRadius > boundary) continue;
    if (Math.hypot(x - origin.x, z - origin.z) < owner.radius + stats.starRadius) continue;
    const center = move.onSurface(x, z);
    // In the animation editor the ground is an empty stage.
    if (game.colliders) {
      if (!game.isWalkable(x, z, stats.starRadius) || colliderAt(x, z, game.colliders)) continue;
      if (Math.abs(center.y - game.heightAt(target.x, target.z)) > .5) continue;
    }
    owner.nextSide = -side;
    return center;
  }
}

// The marker belongs to one attack, like the red warning. All pose and
// audio cues follow the simulated wind-up including slow motion and pauses.
export class StarRefrain {
  static create(move, target) {
    const stats = move.owner.stats;
    if (!('starRadius' in stats) || stats.starRadius <= 0 || stats.starDistance <= stats.starRadius) return;
    const center = place(move, target);
    if (center) return new StarRefrain(move, center, stats.starRadius);
  }

  constructor(move, center, radius) {
    this.center = center;
    this.radius = radius;
    this.root = new THREE.Group();
    this.root.position.copy(center).sub(move.origin);
    this.root.position.y += .17;
    move.group.add(this.root);
    const circle = (geometry, color) => {
      const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthWrite: false }));
      mesh.rotation.x = -Math.PI / 2;
      mesh.renderOrder = 2;
      this.root.add(mesh);
      return mesh;
    };
    const shape = new THREE.Shape();
    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5, r = i % 2 ? .41 : .89;
      shape[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
    }
    this.star = circle(new THREE.ShapeGeometry(shape), gold);
    this.rim = circle(new THREE.RingGeometry(radius * .86, radius, 40), mint);
    this.pulse = circle(new THREE.RingGeometry(radius * .95, radius, 40), '#ffffff');
    this.beat = -1;
  }

  inside(p) {
    return Math.hypot(p.x - this.center.x, p.z - this.center.z) <= this.radius;
  }

  pose(move) {
    const t = THREE.MathUtils.clamp(1 - move.time / move.windup, 0, 1);
    const index = t < AURORA_BEATS[1] ? 0 : t < AURORA_BEATS[2] ? 1 : 2;
    const pulse = 1 - (t - AURORA_BEATS[index]) / (AURORA_BEATS[index + 1] - AURORA_BEATS[index]);
    this.pulse.scale.setScalar(1 + .45 * pulse);
    this.pulse.material.opacity = pulse;
    this.star.scale.setScalar(this.radius * (.77 + .23 * pulse));
    this.star.rotation.z = t * Math.PI * .4;
    const game = move.owner.game;
    this.rim.material.color.set(this.inside(game.player.object3d.position) ? '#ffffff' : mint);
    if (this.beat !== index && move.time > 0) {
      this.beat = index;
      game.sound?.play('note', { pitch: AURORA_PITCHES[index], volume: .98 });
    }
  }

  answer(owner, p) {
    if (!this.inside(p)) return false;
    owner.game.sound?.play('note', { pitch: AURORA_PITCHES[3], volume: 1.25 });
    owner.game.particles?.burst(this.center, { count: 32, colors: [mint, gold, '#ffffff'], speed: 4, up: 5, life: .85, size: .15 });
    owner.answerSong();
    return true;
  }

  dispose() {
    this.root.removeFromParent();
    for (const mesh of this.root.children) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
  }
}
