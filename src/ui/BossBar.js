import './BossBar.css';
import { Vector3 } from 'three';
import { monsterStats } from '../data/db.js';
import { Entity } from '../core/Entity.js';

const ALL = monsterStats('all');
const SHOW_DISTANCE = 30;

/**
 * A big health bar at the top of the screen while you fight a boss (any monster with a `boss`
 * name): it shows once the boss is after you, or you've hit it, and the lost health drains away
 * a moment after each hit.
 */
export class BossBar extends Entity {
  constructor() {
    super();
    this.el = document.createElement('div');
    this.el.className = 'boss-bar hidden';
    this.el.innerHTML = `
      <div class="boss-heading"><span class="boss-name"></span><span class="boss-pace" hidden></span></div>
      <div class="boss-track">
        <div class="boss-trail"></div>
        <div class="boss-fill"></div>
        <div class="boss-mark"></div><div class="boss-mark hidden"></div>
      </div>
      <div class="boss-message"><span class="boss-stage"></span><span class="boss-hint"></span><span class="boss-timing" hidden></span></div>`;
    this.timing = this.el.querySelector('.boss-timing');
    this.pace = this.el.querySelector('.boss-pace');
    this.marks = this.el.querySelectorAll('.boss-mark');
    this.stageEl = this.el.querySelector('.boss-stage');
    this.hintEl = this.el.querySelector('.boss-hint');
    this.nameEl = this.el.querySelector('.boss-name');
    this.fillEl = this.el.querySelector('.boss-fill');
    this.trailEl = this.el.querySelector('.boss-trail');
    this.tip = document.createElement('div');
    this.tip.className = 'foe-tip hidden';
    this.screen = new Vector3();
    document.body.append(this.el, this.tip);
    this.boss = null;
    this.trail = 1;
  }

  /** The boss you're fighting right now, if any. */
  findBoss(game) {
    const p = game.player.object3d.position;
    let best = null;
    let bestDist = SHOW_DISTANCE;
    let near = null;
    let nearDist = SHOW_DISTANCE / 2;
    for (const m of game.monsters) {
      if (m.health <= 0 || m.hidden || !m.object3d.visible) continue;
      if (!m.boss) {
        if (!(m.aggro || m.special || m.opportunity || m.healthBar.visible) || !m.weakTo.length) continue;
        const d = m.object3d.position.distanceTo(p);
        if (d < nearDist) {
          near = m;
          nearDist = d;
        }
        continue;
      }
      const d = m.object3d.position.distanceTo(p);
      const engaged = m.aggro || m.awake || (m.lastHitAt !== undefined && game.elapsed - m.lastHitAt < 15) || d < 16;
      if (engaged && d < bestDist) {
        best = m;
        bestDist = d;
      }
    }
    // Learn about a foe when its hint appears, even if you never land a hit.
    const meeting = best ?? near;
    if (meeting && meeting !== this.lastSeen && !game.isUiOpen()) {
      game.guide.record(meeting);
      this.lastSeen = meeting;
    } else if (!meeting) this.lastSeen = null;
    if (!best && near && !game.isUiOpen()) this.showTiming(game, near);
    else this.tip.classList.toggle('hidden', true);
    return best;
  }

  /** One cue over the nearest foe keeps a swarm from filling the screen. */
  showTiming(game, monster) {
    const warning = monster.special?.hint;
    if (!monster.opportunity && !warning) {
      this.tip.classList.toggle('hidden', true);
      if (this.tip.textContent) this.tip.textContent = '';
      return;
    }
    const v = this.screen.copy(monster.object3d.position);
    v.y += monster.healthBar.position.y + 0.3;
    v.project(game.camera);
    this.tip.classList.toggle('hidden', v.z > 1 || Math.abs(v.x) > 1 || Math.abs(v.y) > 1);
    const hint = warning ? '!' : '…';
    this.tip.classList.toggle('warning', !!warning);
    if (this.tip.textContent !== hint) this.tip.textContent = hint;
    this.tip.classList.toggle('opening', !!monster.opportunity);
    // Keep both lines on a narrow phone when the foe is near the edge.
    const x = (v.x + 1) * 50, y = (1 - v.y) * 50;
    this.tip.style.transform = `translate(clamp(6px, ${x}vw - 50%, 100vw - 100% - 6px), max(6px, ${y}vh - 100%))`;
  }

  onAdd(game) {
    game.bossBar = this;
  }

  // Simulated time keeps these cues in sync through a pause, hit stop or
  // a perfect dodge. Some custom openings have no timer, so show text alone.
  showTimingBar(boss, opening) {
    const move = boss.special;
    const remaining = opening ? Math.max(boss.downTimer, boss.rest) : 0;
    if (remaining > (this.lastRemaining ?? 0)) this.windowLength = remaining;
    this.lastRemaining = remaining;
    const warning = move?.time > 0;
    const visible = warning || remaining > 0;
    if (this.timing.hidden === visible) this.timing.hidden = !visible;
    if (!visible) return;
    const fraction = warning ? 1 - move.time / move.windup : remaining / this.windowLength;
    this.timing.style.transform = 'scaleX(' + Math.max(0, Math.min(1, fraction)) + ')';
  }

  update(dt, game) {
    if (game.player.dead) this.tip.classList.toggle('hidden', true);
    const boss = game.player.dead ? null : this.findBoss(game);
    if (boss !== this.boss) {
      this.boss = boss;
      this.lastRemaining = 0;
      this.timing.hidden = true;
      this.pace.hidden = true;
      this.trail = boss ? Math.max(0, boss.health / boss.maxHealth) : 1;
      if (boss) {
        this.nameEl.textContent = boss.boss;
        this.el.classList.remove('hidden', 'enter');
        void this.el.offsetWidth;
        this.el.classList.add('enter');
      } else this.el.classList.add('hidden');
    }
    this.el.classList.toggle('hidden', !boss || document.body.classList.contains('in-cutscene'));
    document.body.classList.toggle('boss-fight', !!boss);
    if (!boss) return;
    const number = boss.stage ?? (boss.enraged ? 2 : 1);
    const stage = `Stage ${number}` + (boss.echo ? ` · ${boss.echo.elapsed.toFixed(1)} s` : '');
    const pace = boss.echo?.pace;
    if (pace) {
      if (this.pace.hidden) this.pace.hidden = false;
      if (this.pace.textContent !== pace) this.pace.textContent = pace;
      this.pace.classList.toggle('ahead', !!boss.echo.ahead);
    }
    const opening = !boss.special && boss.opportunity;
    this.showTimingBar(boss, opening);
    // Custom attacks (breath, claws, runes, etc.) have no MonsterMove.
    const song = boss.special?.refrain;
    const cue = boss.special?.hint || opening || boss.battleHint || '';
    const note = song && (song.inside(game.player.object3d.position) ? '★ Hold for the last note!' : '★ Or stand on the star');
    const hint = song ? `${cue}\n${note}` : cue;
    this.el.classList.toggle('singing', !!song);
    this.el.classList.toggle('song-guard', !!boss.songGuard);
    if (stage !== this.stageEl.textContent) {
      this.stageEl.textContent = stage;
      this.el.classList.toggle('enraged', number > 1);
    }
    if (hint !== this.hintEl.textContent) this.hintEl.textContent = hint;
    this.el.classList.toggle('opening', !!opening);
    const boundaries = boss.stageThresholds;
    this.marks[0].style.left = `${(boundaries?.[0] ?? ALL.phaseAt) * 100}%`;
    this.marks[1].classList.toggle('hidden', !boundaries?.[1]);
    if (boundaries?.[1]) this.marks[1].style.left = `${boundaries[1] * 100}%`;
    const fraction = Math.max(0, boss.health / boss.maxHealth);
    // The trail waits a moment, then drains down to the real health.
    if (fraction < this.trail) {
      this.drainDelay = this.lastFraction !== fraction ? 0.5 : (this.drainDelay ?? 0) - dt;
      if (this.drainDelay <= 0) this.trail = Math.max(fraction, this.trail - dt * 0.6);
    } else this.trail = fraction;
    this.lastFraction = fraction;
    this.fillEl.style.width = `${fraction * 100}%`;
    this.trailEl.style.width = `${this.trail * 100}%`;
  }
}
