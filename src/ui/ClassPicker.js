import { Entity } from '../core/Entity.js';
import { CLASSES, DEFAULT_CLASS, PLAYER } from '../config.js';

const HEART = '<svg viewBox="0 0 16 14"><path d="M8 13.5 1.6 7.2A3.9 3.9 0 0 1 8 2.4a3.9 3.9 0 0 1 6.4 4.8Z"/></svg>';

/**
 * Pick a class, when a new adventure starts: one card for each class in CLASSES (config.js).
 * Clicking a card (or the arrow keys) tries it on, so Bobert shows it straight away on the left;
 * "Start" (or Enter) keeps it. The class is saved with the game, and can't be changed later.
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
    });
    document.body.append(this.el);
  }

  onAdd(game) {
    this.game = game;
    game.classPicker = this;
    game.ui.push(this);
  }

  /** Show the picker. `onPick(id)` runs once a class is chosen. */
  open({ onPick } = {}) {
    this.onPick = onPick;
    this.isOpen = true;
    this.pendingDone = false;
    this.chosen = this.game.player.class ?? DEFAULT_CLASS;
    this.render();
    this.el.classList.remove('hidden');
    document.body.classList.add('customizing'); // hides the HUD, like the customization screen
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('customizing');
  }

  /** Try a class on: Bobert changes straight away. */
  select(id) {
    if (!CLASSES[id] || id === this.chosen) return;
    this.chosen = id;
    this.game.player.setClass(id);
    this.game.sound?.play('click');
    this.render();
  }

  done() {
    const game = this.game;
    game.player.setClass(this.chosen);
    game.sound?.play('magic');
    this.close();
    this.onPick?.(this.chosen);
  }

  render() {
    const card = ([id, c]) => {
      const health = PLAYER.maxHealth + c.health;
      return `
        <button class="class-card${id === this.chosen ? ' chosen' : ''}" data-class="${id}" aria-pressed="${id === this.chosen}">
          <span class="class-icon">${c.icon}</span>
          <span class="class-name">${c.name}</span>
          <span class="class-tagline">${c.tagline}</span>
          <span class="class-health" title="${health} health">${HEART.repeat(health)}</span>
          <ul>${c.perks.map((perk) => `<li>${perk}</li>`).join('')}</ul>
        </button>`;
    };
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">Who is Bobert?</div></div>
      <p class="modal-message">Pick how you want to fight. You keep it for this whole adventure!</p>
      <div class="class-cards">${Object.entries(CLASSES).map(card).join('')}</div>
      <div class="modal-footer">
        <button class="primary" data-done="1">Start as a ${CLASSES[this.chosen].name} <kbd>Enter</kbd></button>
      </div>`;
  }

  update(_dt, game) {
    if (!this.isOpen) return;
    const { input } = game;
    const ids = Object.keys(CLASSES);
    const step = (input.wasPressed('ArrowRight', 'KeyD') ? 1 : 0) - (input.wasPressed('ArrowLeft', 'KeyA') ? 1 : 0);
    if (step) this.select(ids[(ids.indexOf(this.chosen) + step + ids.length) % ids.length]);
    if (this.pendingDone || input.wasPressed('Enter', 'NumpadEnter')) this.done();
    this.pendingDone = false;
  }
}
