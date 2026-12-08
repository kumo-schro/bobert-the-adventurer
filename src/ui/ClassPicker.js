import { Entity } from '../core/Entity.js';
import { CLASSES, DEFAULT_CLASS, PLAYER } from '../config.js';
import { abilitiesOf } from '../leveling.js';

const HEART = '<svg viewBox="0 0 16 14"><path d="M8 13.5 1.6 7.2A3.9 3.9 0 0 1 8 2.4a3.9 3.9 0 0 1 6.4 4.8Z"/></svg>';

/**
 * Pick a class (when a new adventure starts) or a subclass (at the Hall of Paths, after King
 * Stuart): one card for each choice in CLASSES (config.js). Clicking a card (or the arrow keys)
 * tries it on, so Bobert shows it straight away on the left; the gold button (or Enter) keeps it.
 * More than three choices are shown as a list of short rows; the chosen one opens up.
 *
 *   open({ onPick })                  pick a class: you must choose, and it's for the whole adventure
 *   open({ subclass: true, onPick })  pick one of your class's subclasses: Esc (or "Not now")
 *                                     puts things back, and you can come back and change it
 *
 * Lives at game.classPicker.
 */
export class ClassPicker extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.el = document.createElement('div');
    this.el.className = 'modal class-picker hidden';
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.class) this.select(button.dataset.class);
      else if (button?.dataset.done) this.pendingDone = true;
      else if (button?.dataset.cancel) this.pendingCancel = true;
    });
    document.body.append(this.el);
  }

  onAdd(game) {
    this.game = game;
    game.classPicker = this;
    game.ui.push(this);
  }

  /** Show the picker. `onPick(id)` runs once a choice is made. */
  open({ onPick, subclass = false } = {}) {
    const p = this.game.player;
    this.onPick = onPick;
    this.forSubclass = subclass;
    this.choices = subclass ? (p.classDef.subclasses ?? {}) : CLASSES;
    this.before = subclass ? p.subclass : p.class; // to put back if they change their mind
    this.missing = p.maxHealth - p.health; // trying things on mustn't heal (or hurt) Bobert
    this.isOpen = true;
    this.pendingDone = this.pendingCancel = false;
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
    p.health = Math.max(1, p.maxHealth - this.missing);
  }

  /** Try a choice on: Bobert changes straight away. */
  select(id) {
    if (!this.choices[id] || id === this.chosen) return;
    this.chosen = id;
    this.wear(id);
    this.game.sound?.play('click');
    this.render();
  }

  done() {
    if (!this.chosen) return; // nothing picked yet
    this.wear(this.chosen);
    this.game.sound?.play('magic');
    this.close();
    this.onPick?.(this.chosen);
    // Abilities from levels we'd already reached are ours the moment we choose the path.
    const abilities = this.forSubclass ? abilitiesOf(this.game.player) : [];
    if (abilities.length) {
      this.game.questLog?.toast(`Your path's abilities are ready: ${abilities.map((a) => a.name).join(' and ')}!`, { icon: abilities[0].icon, seconds: 6 });
    }
  }

  /** Changed their mind (subclasses only): back to how things were. */
  cancel() {
    this.wear(this.before);
    this.close();
  }

  /** Health with this choice: a class's starting health, or (for a subclass) what Bobert would have with it. */
  healthWith(choice) {
    const p = this.game.player;
    if (this.forSubclass) return p.maxHealth - (p.subclassDef?.health ?? 0) + (choice.health ?? 0);
    return PLAYER.maxHealth + (choice.health ?? 0);
  }

  render() {
    // With lots of choices (a class's subclasses) the cards are short rows, and only the chosen one
    // opens up to show its health and perks.
    const compact = Object.keys(this.choices).length > 3;
    const card = ([id, c]) => {
      const health = this.healthWith(c);
      const chosen = id === this.chosen;
      const details = `
          <span class="class-health" title="${health} health">${HEART.repeat(health)}</span>
          <ul>${c.perks.map((perk) => `<li>${perk}</li>`).join('')}</ul>`;
      if (compact) {
        return `
        <button class="class-card compact${chosen ? ' chosen' : ''}" data-class="${id}" aria-pressed="${chosen}">
          <span class="class-icon">${c.icon}</span>
          <span class="class-text">
            <span class="class-name">${c.name}</span>
            <span class="class-tagline">${c.tagline}</span>${chosen ? details : ''}
          </span>
        </button>`;
      }
      return `
        <button class="class-card${chosen ? ' chosen' : ''}" data-class="${id}" aria-pressed="${chosen}">
          <span class="class-icon">${c.icon}</span>
          <span class="class-name">${c.name}</span>
          <span class="class-tagline">${c.tagline}</span>${details}
        </button>`;
    };
    const p = this.game.player;
    const title = this.forSubclass ? 'Choose your path' : 'Who is Bobert?';
    const message = this.forSubclass
      ? `Every ${p.classDef.name.toLowerCase()} can walk one of these paths. Try them on! You can come back to the Hall of Paths and change it.`
      : 'Pick how you want to fight. You keep it for this whole adventure!';
    const start = this.chosen ? `${this.forSubclass ? 'Become' : 'Start as'} a ${this.choices[this.chosen].name} <kbd>Enter</kbd>` : 'Pick a path';
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">${title}</div></div>
      <p class="modal-message">${message}</p>
      <div class="class-cards${compact ? ' compact' : ''}">${Object.entries(this.choices).map(card).join('')}</div>
      <div class="modal-footer">
        ${this.forSubclass ? '<button class="ghost" data-cancel="1"><kbd>Esc</kbd> Not now</button>' : ''}
        <button class="primary" data-done="1"${this.chosen ? '' : ' disabled'}>${start}</button>
      </div>`;
  }

  update(_dt, game) {
    if (!this.isOpen) return;
    const { input } = game;
    const ids = Object.keys(this.choices);
    const step = (input.wasPressed('ArrowRight', 'KeyD', 'ArrowDown', 'KeyS') ? 1 : 0) - (input.wasPressed('ArrowLeft', 'KeyA', 'ArrowUp', 'KeyW') ? 1 : 0);
    if (step && ids.length) this.select(ids[(Math.max(ids.indexOf(this.chosen), step > 0 ? -1 : 0) + step + ids.length) % ids.length]);
    if (this.forSubclass && (this.pendingCancel || input.wasPressed('Escape'))) this.cancel();
    else if (this.pendingDone || input.wasPressed('Enter', 'NumpadEnter')) this.done();
    this.pendingDone = this.pendingCancel = false;
  }
}
