import { Entity } from '../core/Entity.js';
import { CLASSES, DEFAULT_CLASS, PLAYER, ISLE, HEART, healthText } from '../config.js';
import { moveHint } from '../entities/combat.js';
import { abilitiesOf } from '../leveling.js';
import { icon } from './icons.js';
import { bindMenuKeys } from './menuKeys.js';

const coins = (n) => n.toLocaleString('en-US');

const HEART_SVG = '<svg viewBox="0 0 16 14"><path d="M8 13.5 1.6 7.2A3.9 3.9 0 0 1 8 2.4a3.9 3.9 0 0 1 6.4 4.8Z"/></svg>';

/**
 * Pick a class (when a new adventure starts) or a subclass (at the Hall of Paths, after King
 * Stuart): one card for each choice in CLASSES (config.js). Clicking a card (or the arrow keys)
 * tries it on, so Bobert shows it straight away on the left; the gold button (or Enter) keeps it.
 * More than three choices are shown as a list of short rows; the chosen one opens up.
 *
 *   open({ onPick })                  pick a class, when a new adventure starts: you must choose
 *   open({ subclass: true, onPick })  pick one of your class's subclasses: Esc (or "Not now")
 *                                     puts things back, and you can come back and change it
 *
 * Options for changing things later, at the Hall of Paths:
 *   price          coins it costs to keep a choice that isn't the one you had (ISLE.changePrice).
 *                  Trying things on is free. With a price, Esc (or "Not now") works for classes too.
 *   onChangeClass  (subclasses) shows a "Change class" button, which puts things back and calls it
 *
 * Lives at game.classPicker.
 */
export class ClassPicker extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.el = document.createElement('div');
    this.el.className = 'modal class-picker hidden';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-labelledby', 'class-title');
    bindMenuKeys(this);
    this.el.addEventListener('keydown', e => {
      if (!this.isOpen || e.repeat || e.key !== 'Enter' || !e.target.matches('.class-card.chosen')) return;
      e.preventDefault();
      this.pendingDone = true;
    });
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.class) this.select(button.dataset.class);
      else if (button?.dataset.done) this.pendingDone = true;
      else if (button?.dataset.cancel) this.pendingCancel = true;
      else if (button?.dataset.switch) this.pendingSwitch = true;
    });
    document.body.append(this.el);
  }

  onAdd(game) {
    this.game = game;
    game.classPicker = this;
    game.ui.push(this);
  }

  /** Show the picker. `onPick(id)` runs once a choice is made. */
  open({ onPick, subclass = false, price = 0, onChangeClass = null } = {}) {
    const p = this.game.player;
    this.onPick = onPick;
    this.forSubclass = subclass;
    this.price = price;
    this.onChangeClass = subclass ? onChangeClass : null;
    this.canCancel = subclass || price > 0;
    this.choices = subclass ? (p.classDef.subclasses ?? {}) : CLASSES;
    this.before = subclass ? p.subclass : p.class; // to put back if they change their mind
    this.beforeSubclass = p.subclass; // (trying on a class takes the subclass off)
    this.missing = p.maxHealth - p.health; // trying things on mustn't heal (or hurt) Bobert
    this.smiteBefore = { kills: p.smiteKills, ready: p.smiteReady }; // (nor lose a paladin's Divine Smite)
    this.isOpen = true;
    this.pendingDone = this.pendingCancel = this.pendingSwitch = false;
    this.chosen = (subclass ? p.subclass : p.class) ?? null;
    if (!this.choices[this.chosen]) this.chosen = subclass ? null : DEFAULT_CLASS;
    this.render();
    this.el.classList.remove('hidden');
    document.body.classList.add('customizing'); // hides the HUD, like the customization screen
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('customizing');
  }

  wear(id) {
    const p = this.game.player;
    if (this.forSubclass) p.setSubclass(id);
    else p.setClass(id);
    p.health = Math.max(Math.min(HEART, p.health), p.maxHealth - this.missing);
  }

  /** Try a choice on: Bobert changes straight away. */
  select(id) {
    if (!this.choices[id] || id === this.chosen) return;
    this.chosen = id;
    this.wear(id);
    this.game.sound?.play('click');
    this.render();
    const card = this.el.querySelector('.class-card.chosen');
    card.focus({ preventScroll: true });
    card.scrollIntoView({ block: 'nearest' });
  }

  /** What keeping the chosen one costs: nothing if it's what we had (or we had no subclass yet). */
  get cost() {
    return this.price > 0 && this.before && this.chosen !== this.before ? this.price : 0;
  }

  done() {
    if (!this.chosen) return; // nothing picked yet
    const p = this.game.player;
    const cost = this.cost;
    if (cost > p.coins) {
      this.game.sound?.play('deny');
      return;
    }
    p.coins -= cost;
    // (Keeping what we had puts it all back, so a class we tried on and off doesn't lose its path.)
    if (this.chosen === this.before) this.putBack();
    else this.wear(this.chosen);
    this.game.sound?.play(cost ? 'buy' : 'magic');
    this.close();
    // (onPick can open the picker again, for a new class's path, so remember what this was first.)
    const forSubclass = this.forSubclass;
    this.onPick?.(this.chosen);
    // Abilities from levels we'd already reached are ours the moment we choose the path.
    const abilities = forSubclass ? abilitiesOf(p) : [];
    if (abilities.length) {
      this.game.questLog?.toast(`Your path's abilities are ready: ${abilities.map((a) => a.name).join(' and ')}!`, { icon: abilities[0].icon, seconds: 6 });
    }
  }

  /** Changed their mind: back to how things were. */
  cancel() {
    this.putBack();
    this.close();
  }

  putBack() {
    const p = this.game.player;
    if (!this.forSubclass) {
      p.setClass(this.before);
      p.setSubclass(this.beforeSubclass);
      p.health = Math.max(Math.min(HEART, p.health), p.maxHealth - this.missing);
    } else this.wear(this.before);
    p.smiteKills = this.smiteBefore.kills;
    p.smiteReady = this.smiteBefore.ready;
  }

  /** "Change class": put the path back and go to the classes instead. */
  switchToClasses() {
    const next = this.onChangeClass;
    this.cancel();
    next?.();
  }

  /** Health with this choice: a class's starting health, or (for a subclass) what Bobert would have with it. */
  healthWith(choice) {
    const p = this.game.player;
    if (this.forSubclass) return p.maxHealth - (p.subclassDef?.health ?? 0) + (choice.health ?? 0);
    // Changing class later: what Bobert has now, with the new class's health (and no path yet).
    if (this.price > 0) return p.maxHealth - p.classDef.health - (p.subclassDef?.health ?? 0) + (choice.health ?? 0);
    return PLAYER.maxHealth + (choice.health ?? 0);
  }

  render() {
    // With lots of choices (a class's subclasses) the cards are short rows, and only the chosen one
    // opens up to show its health and perks.
    const compact = Object.keys(this.choices).length > 3;
    const details = (id, c) => {
      const health = this.healthWith(c);
      return `
          <span class="class-health" title="${healthText(health)} health">${HEART_SVG.repeat(Math.ceil(health / HEART))}</span>
          <ul><li>${moveHint(id)}</li>${c.perks.map((perk) => `<li>${perk}</li>`).join('')}</ul>`;
    };
    const card = ([id, c]) => {
      const chosen = id === this.chosen;
      if (compact) {
        return `
        <button class="class-card compact${chosen ? ' chosen' : ''}" data-class="${id}" aria-pressed="${chosen}">
          <span class="class-icon">${c.icon}</span>
          <span class="class-text">
            <span class="class-name">${c.name}</span>
            <span class="class-tagline">${c.tagline}</span>${chosen ? details(id, c) : ''}
          </span>
        </button>`;
      }
      return `
        <button class="class-card${chosen ? ' chosen' : ''}" data-class="${id}" aria-pressed="${chosen}">
          <span class="class-icon" aria-hidden="true">${icon(c.weaponIcon)}</span>
          <span class="class-name">${c.name}</span>
        </button>`;
    };
    const p = this.game.player;
    const changePrice = coins(ISLE.changePrice);
    const changing = this.price > 0 && this.before; // (at the Hall of Paths, with something to change)
    const title = this.forSubclass ? 'Choose your path' : changing ? 'Change your class' : 'Who is Bobert?';
    let message;
    if (!this.forSubclass && changing) message = `Pick a new way to fight. It costs ${changePrice} coins, and then you choose a path for your new class (for free). You have ${coins(p.coins)} coins.`;
    else if (!this.forSubclass) message = `Pick a fighting style. Try others later at the Hall of Paths.`;
    else if (changing) message = `Every ${p.classDef.name.toLowerCase()} can walk one of these paths. Try them on! Changing your path costs ${changePrice} coins. You have ${coins(p.coins)} coins.`;
    else message = `Every ${p.classDef.name.toLowerCase()} can walk one of these paths. Try them on! Your first path is free, but changing it later costs ${changePrice} coins.`;
    const cost = this.cost;
    const name = this.chosen && this.choices[this.chosen].name;
    let start = 'Pick a path';
    if (cost > p.coins) start = `You need ${coins(cost - p.coins)} more coins`;
    else if (cost) start = `Become a ${name} for ${coins(cost)} coins <kbd>Enter</kbd>`;
    else if (changing && this.chosen === this.before) start = `Stay a ${name} <kbd>Enter</kbd>`;
    else if (this.chosen) start = `${this.forSubclass || changing ? 'Become' : 'Start as'} a ${name} <kbd>Enter</kbd>`;
    const canKeep = this.chosen && cost <= p.coins;
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title" id="class-title">${title}</div></div>
      <p class="modal-message">${message}</p>
      <div class="class-cards${compact ? ' compact' : ''}">${Object.entries(this.choices).map(card).join('')}</div>
      ${compact || !this.chosen ? '' : `
        <div class="class-details" aria-live="polite">
          <strong>${this.choices[this.chosen].tagline}</strong>
          ${details(this.chosen, this.choices[this.chosen])}
        </div>`}
      <div class="modal-footer">
        ${this.canCancel ? '<button class="ghost" data-cancel="1"><kbd>Esc</kbd> Not now</button>' : ''}
        ${this.onChangeClass ? `<button class="ghost" data-switch="1">Change class (${changePrice} coins)</button>` : ''}
        <button class="primary" data-done="1"${canKeep ? '' : ' disabled'}>${start}</button>
      </div>`;
  }

  update(_dt, game) {
    if (!this.isOpen) return;
    const { input } = game;
    const ids = Object.keys(this.choices);
    const step = (input.wasPressed('ArrowRight', 'KeyD', 'ArrowDown', 'KeyS') ? 1 : 0) - (input.wasPressed('ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW') ? 1 : 0);
    if (step && ids.length) this.select(ids[(Math.max(ids.indexOf(this.chosen), step > 0 ? -1 : 0) + step + ids.length) % ids.length]);
    if (this.pendingSwitch) this.switchToClasses();
    else if (this.canCancel && (this.pendingCancel || input.wasPressed('Escape'))) this.cancel();
    else if (this.pendingDone || input.wasPressed('Enter', 'NumpadEnter')) this.done();
    this.pendingDone = this.pendingCancel = this.pendingSwitch = false;
  }
}
