import { Vector3 } from 'three';
import { keyName } from '../controls.js';
import { HEART, ULTIMATES } from '../config.js';
import { freezeMonster } from './effects.js';
import { obstacle } from './projectile.js';
import './CombatFocus.css';

function eligible(m, pos, range) {
  return m.health > 0 && !m.hidden && m.object3d.visible && !m.outsideArena &&
    m.object3d.position.distanceTo(pos) <= range + m.radius;
}

// Only trace on a lock, a target switch or an attack, never every frame.
export function clearPath(game, m) {
  const start = game.player.object3d.position.clone();
  start.y += 1.3;
  const step = m.object3d.position.clone().sub(start);
  step.y += m.radius;
  return obstacle(game, start, step) > 1;
}

export class CombatFocus {
  constructor(player) {
    this.player = player;
    this.screen = new Vector3();
    this.direction = new Vector3();
    this.clear();
    this.marker = document.createElement('div');
    this.marker.className = 'target-marker';
    this.marker.hidden = true;
    this.badge = document.createElement('span');
    this.badge.className = 'pill small ultimate-meter';
  }

  cancelQueue() {
    this.rollFor = this.swap = 0;
  }

  clear() {
    this.target = null;
    if (this.marker) this.marker.hidden = true;
    this.cancelQueue();
  }

  choose(game, attackersOnly = false) {
    const pos = this.player.object3d.position;
    const facing = game.camera.getWorldDirection(this.screen).setY(0).normalize();
    const candidates = [];
    for (const m of game.monsters) {
      // Finishing a foe shouldn't swing the camera to a quiet corner of the island.
      if (attackersOnly && !m.aggro && !m.special) continue;
      if (!eligible(m, pos, attackersOnly ? 12 : 22) || !clearPath(game, m)) continue;
      const delta = m.object3d.position.clone().sub(pos);
      const distance = delta.length();
      const angle = Math.atan2(delta.x, delta.z);
      const score = distance * (1.5 - .8 * delta.normalize().dot(facing));
      candidates.push({ m, score, angle });
    }
    // Acquire the closest foe in view, then cycle in a stable order as the camera turns.
    if (!this.target || attackersOnly) return candidates.sort((a, b) => a.score - b.score)[0]?.m ?? null;
    candidates.sort((a, b) => a.angle - b.angle);
    const current = candidates.findIndex(c => c.m === this.target);
    return candidates[(current + 1) % candidates.length]?.m ?? null;
  }

  update(dt, game) {
    const p = this.player, input = game.input;
    const paused = game.uiWasOpen || game.isUiOpen();
    if (p.dead || p.boat) this.clear();
    if (this.target && (!eligible(this.target, p.object3d.position, 29) || !game.monsters.includes(this.target))) {
      // Hand off a defeated target, but never re-lock after escaping or travelling.
      // The roll or weapon change already queued by the player still belongs to them.
      this.target = this.target.health <= 0 && !paused ? this.choose(game, true) : null;
    }
    if (paused || p.dead || p.boat || p.stunTimer > 0) this.cancelQueue();
    else {
      if (input.hit('lock')) this.target = this.target ? null : this.choose(game);
      if (input.hit('cycleTarget')) this.target = this.choose(game);
      if (input.hit('quickNext')) this.swap = 1;
      if (input.hit('quickPrev')) this.swap = -1;
      if (!p.isAttacking && !p.usingBow && !p.rolling && !p.bashTimer && !p.shielding) {
        if (this.swap) {
          const list = p.ownedWeapons;
          const index = list.findIndex(w => w.id === p.weapon.id);
          const next = list[(index + this.swap + list.length) % list.length];
          this.swap = 0;
          if (list.length > 1 && p.useWeapon(next.id)) {
            this.swappedUntil = game.elapsed + 1.5;
            game.sound.play('click');
          }
        }
        if (input.hit('ultimate') && p.ultimateCharge >= 100) this.unleash(game);
      }
    }
    this.draw(game, paused);
  }

  dodge(dt, game, move) {
    const p = this.player;
    this.rollFor = Math.max(0, this.rollFor - dt);
    if (game.input.hit('dodge') && !p.swimming) {
      this.direction.copy(move);
      if (!move.lengthSq()) {
        const threat = this.target ?? this.choose(game, true);
        if (threat) this.direction.subVectors(p.object3d.position, threat.object3d.position).setY(0).normalize();
      }
      this.rollFor = this.direction.lengthSq() ? .16 : 0;
    }
    if (this.rollFor && !p.rolling) {
      p.tryRoll(game, this.direction);
      if (p.rolling) this.rollFor = 0;
    }
  }

  gain(amount) {
    this.player.ultimateCharge = Math.min(100, this.player.ultimateCharge + amount);
  }

  unleash(game) {
    const p = this.player, pos = p.object3d.position;
    const { radius, damage, push, colors, name } = ULTIMATES[p.class];
    const foes = game.monsters.filter(m => eligible(m, pos, radius) && clearPath(game, m));
    if (!foes.length) return;
    p.ultimateCharge = 0;
    for (const m of foes) {
      const delta = pos.clone().sub(m.object3d.position).setY(0).normalize();
      m.hit(game, delta, Math.round(p.attackDamage * damage), {
        kind: p.class === 'warrior' ? 'slam' : p.casts ? 'ice' : 'kick',
        knockback: push, finisher: true, ultimate: true,
      });
      if (p.casts && !m.boss && m.health > 0) freezeMonster(game, m, 2.5);
    }
    if (p.class === 'monk') {
      p.heal(HEART);
      p.invulnerable = Math.max(p.invulnerable, 1.5);
    }
    const center = pos.clone();
    center.y += 1;
    game.floatText?.(center, name, 'perfect');
    game.sound.play(p.casts ? 'magic' : 'thump');
    game.cameraRig.shake(.18);
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      const start = center.clone();
      start.x += Math.sin(angle) * radius * .45;
      start.z += Math.cos(angle) * radius * .45;
      game.particles?.burst(start, { colors, count: 3, speed: 5, size: .21, life: .45, gravity: 3 });
    }
  }

  draw(game, paused) {
    const p = this.player;
    if (!this.badge.parentNode && game.statusBar) {
      game.statusBar.el.append(this.badge);
      document.body.append(this.marker);
    }
    const visible = this.target && !paused;
    if (visible) {
      const v = this.screen.copy(this.target.object3d.position);
      v.y += this.target.radius;
      v.project(game.camera);
      this.marker.hidden = Math.abs(v.z) > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1;
      const state = this.target.opportunity ? 'open' : this.target.special ? 'danger' : '';
      if (this.marker.dataset.state !== state) this.marker.dataset.state = state;
      this.marker.style.transform = `translate(${(v.x + 1) * 50}vw, ${(1 - v.y) * 50}vh) rotate(45deg)`;
    } else if (!this.marker.hidden) this.marker.hidden = true;
    const swapped = game.elapsed < this.swappedUntil;
    const key = game.touchControls ? '' : keyName(game.input.bindings.ultimate[0] ?? '') + ' · ';
    const text = swapped ? p.weapon.name : key + ULTIMATES[p.class].name + ' ' + p.ultimateCharge + '%';
    if (this.label !== text) {
      this.badge.textContent = this.label = text;
      this.badge.classList.toggle('charged', !swapped && p.ultimateCharge >= 100);
      this.badge.classList.toggle('hidden', !swapped && !p.ultimateCharge);
    }
  }
}
