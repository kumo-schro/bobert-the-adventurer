import * as THREE from 'three';
import { attackTime } from './Monster.js';
import { BOAT, SEA } from '../config.js';

const FOAM = ['#62f7e8', '#ffffff', '#91cfff'];
const GOLD = ['#ffcf52', '#fff5ac', '#ffffff'];
const ARC = Math.PI * .82;
const DANGER = 3.4; // space for the whole hull
const TRAVEL = .48;

function ripple(parent, color, width, arc = Math.PI * 2) {
  const mesh = new THREE.Mesh(
    new THREE.RingGeometry(1 - width, 1, 64, 1, Math.PI / 2 - arc / 2, arc),
    new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide, transparent: true, depthWrite: false }),
  );
  mesh.rotation.x = Math.PI / 2;
  mesh.renderOrder = 3; // draw above the translucent water, even towards the sun
  parent.add(mesh);
  return mesh;
}

// One incoming wake at a time, aimed where Bobert was when he heard the low note.
// Its position, like the bow wave's, is fixed in the sea even while the boat turns.
export class BoatSurf {
  constructor() {
    this.art = new THREE.Group();
    this.wave = new THREE.Group();
    this.art.add(this.wave);
    this.foam = ripple(this.wave, '#f7ffff', .036, ARC);
    this.curl = ripple(this.wave, '#16d4da', .12, ARC);
    // Lift the crest, leaving both tips at sea level. RingGeometry stores
    // the inner and outer edges as two rows of vertices in the XY plane.
    for (const mesh of [this.foam, this.curl]) {
      const band = mesh.geometry.attributes.position;
      const row = band.count / 2;
      for (let i = 0; i < band.count; i++) {
        const u = (i % row) / (row - 1);
        const height = (.56 + .07 * Math.sin(u * 74)) * Math.sin(u * Math.PI);
        if (mesh === this.foam || i >= row) band.setZ(i, -height);
      }
    }
    this.foam.renderOrder = 4;
    this.mark = ripple(this.art, '#ff6653', .07);
    this.beat = ripple(this.art, '#fff5be', .04);
    this.wake = ripple(this.art, '#ff855e', .2);
    this.hit = new Set();
    this.reset();
  }

  reset() {
    this.waveCooldown = this.boost = this.rest = 0;
    this.inside = false;
    this.threat = null;
    this.wave.visible = this.mark.visible = this.beat.visible = this.wake.visible = false;
    this.hit.clear();
  }

  get ready() {
    return this.inside && this.left <= BOAT.brace;
  }

  get hint() {
    if (!this.inside) return '';
    if (this.ready) return 'Brace now!';
    return this.threat.species === 'eel' ? 'Eel! Wait for gold' : 'Shark! Wait for gold';
  }

  strike(game, enemy, origin, counter) {
    const p = enemy.object3d.position;
    const dx = origin.x - p.x, dz = origin.z - p.z;
    const d = Math.hypot(dx, dz) || 1;
    const splash = p.clone().setY(SEA.level + .2);
    enemy.hit(game, { x: dx / d, z: dz / d }, game.player.attackDamage * (counter ? 2 : 1),
      { kind: 'wave', counter, knockback: counter ? 8 : 2 });
    game.particles.burst(splash, { count: 16, colors: counter ? GOLD : FOAM, speed: 4, size: .14, life: .5 });
  }

  update(dt, game, boat) {
    const pos = boat.object3d.position;
    const input = game.input;
    this.boost = Math.max(0, this.boost - dt);
    this.rest = Math.max(0, this.rest - dt);
    this.waveCooldown = Math.max(0, this.waveCooldown - dt);
    if (!this.waveCooldown && (input.hit('swing') || input.clicked)) {
      this.waveCooldown = BOAT.waveDelay;
      this.wave.position.set(pos.x, SEA.level + .23, pos.z);
      this.wave.rotation.y = boat.heading;
      this.wave.visible = true;
      this.hit.clear();
      game.sound.play('note', { pitch: 1.125, volume: .8 });
    }
    let radius;
    if (this.wave.visible) {
      const progress = Math.min(1, (BOAT.waveDelay - this.waveCooldown) / TRAVEL);
      radius = 2 + (BOAT.waveReach - 2) * progress;
      this.wave.scale.set(radius, 1, radius);
      this.foam.material.opacity = 1 - progress ** 4;
      this.curl.material.opacity = this.foam.material.opacity * .74;
    }

    let nearest, distance = Infinity;
    // Defeated enemies remove themselves immediately. Walk backwards to keep the next one.
    for (let i = game.monsters.length - 1; i >= 0; i--) {
      const enemy = game.monsters[i];
      // Bosses have their own underwater moves. A ship can't skip their fights.
      if (enemy.health <= 0 || enemy.boss || enemy.echo || (enemy.species !== 'shark' && enemy.species !== 'eel')) continue;
      const p = enemy.object3d.position;
      if (this.wave.visible && !this.hit.has(enemy)) {
        const x = p.x - this.wave.position.x, z = p.z - this.wave.position.z;
        const d = Math.hypot(x, z);
        const dot = x * Math.sin(this.wave.rotation.y) + z * Math.cos(this.wave.rotation.y);
        if (d <= radius + enemy.radius && (d < DANGER || dot >= d * Math.cos(ARC / 2))) {
          this.hit.add(enemy);
          this.strike(game, enemy, this.wave.position, false);
        }
      }
      if (this.threat || this.rest || enemy.health <= 0 || enemy.downTimer > 0) continue;
      const d = Math.hypot(pos.x - p.x, pos.z - p.z);
      if (d < distance && d < enemy.stats.notice) {
        nearest = enemy;
        distance = d;
      }
    }
    if (radius >= BOAT.waveReach) {
      this.wave.visible = false;
      this.hit.clear();
    }
    if (nearest) {
      this.threat = nearest;
      const s = nearest.stats;
      this.left = this.duration = Math.max(BOAT.brace * 2, attackTime(nearest.species === 'shark' ? s.specialWindup : s.lungeWindup));
      this.mark.position.set(pos.x, SEA.level + .11, pos.z);
      this.mark.scale.setScalar(DANGER);
      this.beat.position.copy(this.mark.position);
      this.mark.visible = this.beat.visible = this.wake.visible = true;
      game.sound.play('note', { pitch: .667, volume: .8 });
    }

    if (this.threat) this.incoming(dt, game, pos);
  }

  incoming(dt, game, pos) {
    const enemy = this.threat;
    const target = this.mark.position;
    const p = enemy.object3d.position;
    const ready = this.ready;
    this.inside = Math.hypot(target.x - pos.x, target.z - pos.z) <= DANGER;
    this.left -= dt;
    if (!ready && this.ready) game.sound.play('note', { pitch: 1, volume: .9 });
    const remaining = Math.max(0, this.left / this.duration);
    this.mark.material.color.set(this.ready ? '#ffcb34' : '#ff6358');
    this.beat.scale.setScalar(DANGER * (1 + .9 * remaining));
    this.wake.position.lerpVectors(target, p, remaining).setY(SEA.level + .16);
    this.wake.scale.setScalar(game.effects.reduced ? 1 : 1 + .25 * Math.sin(remaining * 6 * Math.PI));

    const counter = this.ready && game.input.hit('shield');
    const alive = enemy.health > 0 && game.monsters.includes(enemy);
    if (alive && !counter && this.left > 0) return;
    const landed = this.inside;
    this.inside = false;
    this.threat = null;
    this.mark.visible = this.beat.visible = this.wake.visible = false;
    this.rest = attackTime(enemy.species === 'shark' ? enemy.stats.specialCooldown : enemy.stats.lungeCooldown);
    if (!alive) return;
    game.particles.burst(target, { colors: counter ? GOLD : FOAM, count: 26, speed: 5, size: .17, life: .5 });
    if (counter) {
      this.boost = BOAT.tailwind;
      this.waveCooldown = 0;
      this.strike(game, enemy, pos, true);
      game.sound.play('note', { pitch: 1.5 });
      game.floatText(pos.clone().setY(pos.y + 2.4), 'Tailwind!', 'perfect');
    } else if (landed) {
      // The hull absorbs two thirds. A direct hit still uses Bobert's ordinary defenses.
      game.player.takeDamage(game, Math.ceil(enemy.power / 3), p.x, p.z);
    }
  }
}
