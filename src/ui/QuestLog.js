import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { keyName } from '../controls.js';

const _forward = new THREE.Vector3();
const COMPLETE_SHOW_SECONDS = 4;
const MAX_TOASTS = 2;
const LEADING_EMOJI = /^(\p{Extended_Pictographic}[️‍\p{Extended_Pictographic}]*)\s*/u;

/**
 * The quest tracker (top right): the quest you're on, what to do next, and an arrow pointing the
 * way. Tab (or Option / Alt) shows every quest you have. Also pops up "toast" messages at the top
 * of the screen (a few can stack up). Lives at game.questLog.
 *
 *   game.questLog.set('gems', { title: 'Lost Gems', objective: 'Find 4 gems', target });
 *   game.questLog.complete('gems');
 *   game.questLog.toast('You found a thing!', { icon: '💎', seconds: 4 });
 *
 * `target` can be an entity, anything with a `questPosition`, a function returning one, or null.
 */
export class QuestLog extends Entity {
  constructor() {
    super();
    this.panel = document.createElement('div');
    this.panel.className = 'quests hidden';
    this.panel.innerHTML = `
      <div class="quests-head"><span>Quests</span><span class="quests-hint"></span></div>
      <div class="quests-list"></div>`;
    this.list = this.panel.querySelector('.quests-list');
    this.hintEl = this.panel.querySelector('.quests-hint');
    // Tapping the heading shows every quest (or just the one you're on), like Tab does.
    this.panel.querySelector('.quests-head').addEventListener('click', () => this.toggleList());
    this.dirty = true;
    this.toastsEl = document.createElement('div');
    this.toastsEl.className = 'toasts';
    this.toastsEl.setAttribute('role', 'status');
    this.bannerEl = document.createElement('div');
    this.bannerEl.className = 'banner hidden';
    document.body.append(this.panel, this.toastsEl, this.bannerEl);

    this.entries = new Map(); // id -> { title, objective, target, el, done }
    this.tracked = null;
    this.toasts = []; // { el, timer }
    this.expanded = false;
  }

  onAdd(game) {
    this.game = game;
    game.questLog = this;
  }

  set(id, { title, objective, target = null, focus = true }) {
    let entry = this.entries.get(id);
    if (!entry) {
      const el = document.createElement('div');
      el.className = 'quest-entry';
      el.innerHTML = `
        <div class="quest-title"></div>
        <div class="quest-objective"></div>
        <div class="quest-direction"><span class="quest-arrow"><svg viewBox="0 0 20 20"><path d="M10 1 L18 17 L10 13 L2 17 Z"/></svg></span><span class="quest-distance"></span></div>`;
      el.addEventListener('click', () => {
        if (entry.done) return;
        if (this.expanded) this.track(id);
        this.toggleList();
      });
      this.list.prepend(el);
      entry = {
        el,
        titleEl: el.querySelector('.quest-title'),
        objectiveEl: el.querySelector('.quest-objective'),
        direction: el.querySelector('.quest-direction'),
        arrow: el.querySelector('.quest-arrow'),
        distanceEl: el.querySelector('.quest-distance'),
      };
      this.entries.set(id, entry);
    }
    const changed = entry.done || entry.objective !== objective;
    if (title !== entry.title) entry.titleEl.textContent = title;
    if (changed) entry.objectiveEl.textContent = objective;
    Object.assign(entry, { title, objective, target, done: false });
    if (changed) {
      entry.el.classList.remove('done');
      if (focus || !this.tracked) this.track(id);
      else this.dirty = true;
    }
  }

  /** Show a quest as finished for a few seconds, then remove it. */
  complete(id) {
    const entry = this.entries.get(id);
    if (!entry) return;
    // Restoring old quests before the first frame shouldn't announce old victories.
    if (!this.game.elapsed) return this.remove(id);
    entry.done = COMPLETE_SHOW_SECONDS;
    this.dirty = true;
    entry.target = null;
    entry.objectiveEl.textContent = 'Complete!';
    entry.el.classList.add('done');
    if (this.tracked === id) this.tracked = this.nextQuest(id);
  }

  /** Take a quest off the list without calling it complete (like when you give up). */
  remove(id) {
    const entry = this.entries.get(id);
    if (!entry) return;
    entry.el.remove();
    this.entries.delete(id);
    this.dirty = true;
    if (this.tracked === id) this.tracked = this.nextQuest(id);
  }

  nextQuest(except) {
    return [...this.entries.keys()].reverse().find((k) => k !== except && !this.entries.get(k).done) ?? null;
  }

  toggleList() {
    this.expanded = !this.expanded;
    this.dirty = true;
    this.list.scrollTop = 0;
  }

  track(id) {
    this.dirty = true;
    this.tracked = id;
    const el = this.entries.get(id).el;
    el.animate([{ background: '#ffc93c52' }, { background: 'transparent' }], 420);
  }

  /**
   * A message at the top of the screen. `options` is { seconds, icon } (or just the seconds).
   * A leading emoji in the text becomes the icon.
   */
  toast(text, options = {}) {
    const { seconds = 3.2, icon: givenIcon } = typeof options === 'number' ? { seconds: options } : options;
    let icon = givenIcon;
    const match = !icon && text.match(LEADING_EMOJI);
    if (match) {
      icon = match[1];
      text = text.slice(match[0].length);
    }
    // The same message again just stays up longer.
    const same = this.toasts.find((t) => t.text === text);
    if (same) {
      same.timer = Math.max(same.timer, seconds);
      same.el.classList.remove('leaving');
      if (same !== this.toasts.at(-1)) {
        this.toasts.splice(this.toasts.indexOf(same), 1);
        this.toasts.push(same);
        this.toastsEl.append(same.el);
      }
      return;
    }
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${icon ? '<span class="toast-icon"></span>' : ''}<span class="toast-text"></span>`;
    if (icon) el.querySelector('.toast-icon').textContent = icon;
    el.querySelector('.toast-text').textContent = text;
    this.toastsEl.append(el);
    this.toasts.push({ el, text, timer: seconds });
    if (this.toasts.length > MAX_TOASTS) this.toasts.shift().el.remove();
  }

  /** A big "Quest complete!" banner in the middle of the screen, with what you got. */
  celebrate(title, { coins = 0, item } = {}) {
    this.bannerEl.innerHTML = `<div class="banner-kicker">Quest complete</div><div class="banner-title"></div>
      <div class="banner-rewards">
        ${item ? '<span class="pill item"></span>' : ''}
        ${coins ? '<span class="pill"><span class="coin"></span><span class="amount"></span></span>' : ''}
      </div>`;
    this.bannerEl.querySelector('.banner-title').textContent = title;
    if (item) this.bannerEl.querySelector('.item').textContent = `${item.icon} ${item.name}`;
    if (coins) this.bannerEl.querySelector('.amount').textContent = '+' + coins;
    this.bannerEl.classList.remove('hidden');
    this.bannerEl.classList.add('show');
    this.bannerTimer = 3;
  }

  update(dt, game) {
    for (let i = this.toasts.length - 1; i >= 0; i--) {
      const toast = this.toasts[i];
      if ((toast.timer -= dt) <= 0) {
        this.toasts.splice(i, 1);
        toast.el.remove();
      } else if (toast.timer < 0.25) toast.el.classList.toggle('leaving', true);
    }
    if (this.bannerTimer > 0) {
      // Hold the reward while you're reading, levelling up, or watching
      // a boss wind up. Its animation and its lifetime pause together.
      const wait = game.isUiOpen() || !!game.bossBar?.boss || game.player.dead;
      this.bannerEl.classList.toggle('waiting', wait);
      if (!wait && (this.bannerTimer -= dt) <= 0) {
        this.bannerEl.classList.add('hidden');
        this.bannerEl.classList.remove('show');
      }
    }

    const menu = game.isUiOpen() || !!game.arena?.round;
    if (!menu && (game.input.hit('quests') || game.input.wasPressed('AltLeft', 'AltRight'))) this.toggleList();
    for (const [id, entry] of this.entries) {
      if (entry.done && (entry.done -= dt) <= 0) this.remove(id);
    }
    const key = game.input.bindings.quests[0] ?? 'Tab';
    if (this.dirty || this.lastKey !== key) {
      this.lastKey = key;
      this.dirty = false;
      if (!this.entries.size) this.expanded = false;
      this.panel.classList.toggle('expanded', this.expanded);
      const label = this.expanded ? 'Close ▴' : this.entries.size > 1 ? `All ${this.entries.size} ▾` : '▾';
      const touch = document.body.classList.contains('touch');
      this.hintEl.innerHTML = touch ? label : `<kbd>${keyName(key)}</kbd> ${label}`;
      const first = this.entries.get(this.tracked)?.el ?? this.list.firstElementChild;
      if (first !== this.list.firstElementChild) this.list.prepend(first);
      for (const [id, entry] of this.entries) {
        const tracked = id === this.tracked;
        entry.el.classList.toggle('tracked', tracked);
        entry.el.classList.toggle('collapsed', !this.expanded && entry.el !== first);
        if (!tracked) entry.direction.classList.add('hidden');
      }
    }

    const hidden = !this.entries.size || menu || document.body.classList.contains('in-cutscene') || document.body.classList.contains('title-open');
    this.panel.classList.toggle('hidden', hidden);
    const entry = this.entries.get(this.tracked);
    if (hidden || !entry) return;

    // Only the tracked arrow needs a route (some targets search the world).
    const target = typeof entry.target === 'function' ? entry.target() : entry.target;
    const goal = target?.questPosition ?? target?.object3d?.position;
    const to = goal && (game.route?.(goal) ?? goal);
    entry.direction.classList.toggle('hidden', !to);
    if (!to) return;

    // Arrow angle on screen: 0 = straight ahead of the camera, clockwise positive.
    const from = game.player.object3d.position;
    const dx = to.x - from.x;
    const dz = to.z - from.z;
    game.camera.getWorldDirection(_forward);
    const ahead = dx * _forward.x + dz * _forward.z;
    const right = dx * -_forward.z + dz * _forward.x;
    const distance = Math.round(Math.hypot(dx, dz) + (to.remaining ?? 0));
    const angle = Math.round(Math.atan2(right, ahead) * 1000) / 1000;
    if (angle !== entry.angle) {
      entry.angle = angle;
      entry.arrow.style.transform = `rotate(${angle}rad)`;
    }
    const sleeper = target?.asleep && to === goal ? target.name : null;
    if (distance !== entry.distance || sleeper !== entry.sleeper) {
      entry.distance = distance;
      entry.sleeper = sleeper;
      if (sleeper) {
        const where = distance < 4 ? `${sleeper} is asleep here.` : `${distance} m · ${sleeper} is asleep.`;
        entry.distanceEl.textContent = `${where} Rest until morning at a crystal.`;
      } else entry.distanceEl.textContent = distance < 4 ? 'Here!' : `${distance} m`;
    }
  }
}
