import { Entity } from '../core/Entity.js';
import { listSaves, canLoad, loadSave } from '../saves.js';
import { bindMenuKeys } from './menuKeys.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/**
 * The title screen, shown when the game opens: Continue (your newest saved game), a new
 * adventure, or pick a saved game. The camera drifts slowly round the village behind it.
 * Lives at game.titleScreen.
 */
export class TitleScreen extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.el = document.createElement('div');
    this.el.className = 'title hidden';
    bindMenuKeys(this);
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.choice) this.pending = button.dataset.choice;
    });
    document.body.append(this.el);
  }

  onAdd(game) {
    this.game = game;
    game.titleScreen = this;
    game.ui.push(this);
  }

  /** Show the title. `onNew` runs when a new adventure starts. */
  open({ onNew }) {
    this.onNew = onNew;
    this.isOpen = true;
    this.waitingForSaveMenu = false;
    const latest = listSaves().find(canLoad);
    this.latest = latest;
    this.el.innerHTML = `
      <div class="title-inner">
        <div class="title-logo" role="heading" aria-level="1">
          <svg class="title-compass" viewBox="0 0 240 48" fill="none" aria-hidden="true">
            <path fill="#ffde8a" d="M0 29L97 27V30ZM240 29L143 27V30Z"/>
            <path stroke="#fff4c4" stroke-width="2" d="M100 27A20 20 0 0 1 140 27"/>
            <path fill="#72eddd" d="M92 15l5 6-8-2zm56 0-5 6 8-2zM82 21l-4-5 4-5 4 5zm76 0-4-5 4-5 4 5z"/>
            <path fill="#fff4c4" d="M120 0l5 20 15 6-15 4-5 18-5-18-15-4 15-6z"/>
            <path fill="#ef993e" d="M120 0l5 20-5 6-5 4-15-4h20v22l5-18 15-4h-20z"/>
          </svg>
          <div class="title-small">The legend of</div>
          <div class="title-big">Bobert</div>
          <div class="title-sub">the Adventurer</div>
        </div>
        <div class="title-buttons">
          ${latest ? `<button class="primary" data-choice="continue">Continue<small>${esc(latest.name)}</small></button>` : ''}
          <button class="${latest ? '' : 'primary'}" data-choice="new">New adventure</button>
          <a class="game-editor-link" href="/editor.html" target="_blank" rel="noopener">Editor &amp; ideas ↗</a>
          ${latest ? '<button data-choice="load">Load a saved game</button>' : ''}
        </div>
        <div class="title-hint">Press <kbd>Enter</kbd> to ${latest ? 'continue' : 'start'}</div>
      </div>`;
    this.el.classList.remove('hidden');
    document.body.classList.add('title-open');
  }

  close() {
    this.isOpen = false;
    this.el.inert = true;
    this.el.classList.add('leaving');
    document.body.classList.remove('title-open');
    setTimeout(() => this.el.classList.add('hidden'), 600);
  }

  choose(choice) {
    const game = this.game;
    game.sound?.play('click');
    if (choice === 'continue' && this.latest) {
      this.el.classList.add('loading');
      loadSave(this.latest.id); // the page reloads into the saved game
    } else if (choice === 'new') {
      this.close();
      this.onNew?.();
    } else if (choice === 'load') {
      // Hide the title so it can't cover the list or intercept taps.
      this.isOpen = false;
      this.el.classList.add('hidden');
      this.waitingForSaveMenu = true;
      game.saveMenu.open({ loadOnly: true });
    }
  }

  update(_dt, game) {
    if (this.waitingForSaveMenu && !game.saveMenu.isOpen) {
      this.open({ onNew: this.onNew }); // back from the saved games (maybe one was deleted: Continue is the newest one left)
      this.el.querySelector(this.latest ? '[data-choice="load"]' : '[data-choice="new"]').focus();
    }
    if (!this.isOpen) return;
    if (this.pending) this.choose(this.pending);
    else if (game.input.wasPressed('Enter', 'NumpadEnter', 'Space')) this.choose(this.latest ? 'continue' : 'new');
    this.pending = null;
  }
}
