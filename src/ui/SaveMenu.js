import { Entity } from '../core/Entity.js';
import { listSaves, saveGame, deleteSave, loadSave, canLoad, applyPendingLoad } from '../saves.js';
import { bindMenuKeys } from './menuKeys.js';

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** "5 minutes ago", "Yesterday", "Oct 12" */
function when(iso) {
  const minutes = (Date.now() - new Date(iso)) / 60000;
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${Math.floor(minutes)} minute${minutes < 2 ? '' : 's'} ago`;
  if (minutes < 60 * 24) return `${Math.floor(minutes / 60)} hour${minutes < 120 ? '' : 's'} ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/**
 * Saved games (from the pause menu): name and save your adventure, or load / delete a save.
 * Saves live in this browser (see saves.js). Lives at game.saveMenu.
 */
export class SaveMenu extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.confirming = null; // { id, action } waiting for a second click

    this.el = document.createElement('div');
    this.el.className = 'modal save-menu hidden';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Saved games');
    bindMenuKeys(this);
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">Saved games</div></div>
      <p class="modal-message save-message" role="status"></p>
      <form class="save-new">
        <input class="save-name" aria-label="Save name" maxlength="30" placeholder="Name your adventure" />
        <button type="submit" class="primary">Save</button>
      </form>
      <div class="save-list"></div>
      <div class="modal-footer"><button class="ghost" data-close="1"><kbd>Esc</kbd> Back</button></div>`;
    this.messageEl = this.el.querySelector('.save-message');
    this.nameEl = this.el.querySelector('.save-name');
    this.listEl = this.el.querySelector('.save-list');
    this.el.querySelector('form').addEventListener('submit', (e) => {
      e.preventDefault();
      this.save();
    });
    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        this.close();
      }
    });
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.close) this.close();
      else if (button?.dataset.load) this.confirm(button.dataset.load, 'load');
      else if (button?.dataset.delete) this.confirm(button.dataset.delete, 'delete');
    });
    document.body.append(this.el);
  }

  onAdd(game) {
    this.game = game;
    game.saveMenu = this;
    game.ui.push(this);
  }

  /** Called once everything is set up: load the save picked before the page reloaded. */
  start() {
    const save = applyPendingLoad(this.game);
    if (save) this.game.questLog.toast(`Loaded “${save.name}”`);
    return save;
  }

  /** `loadOnly`: just the list of saves to load (from the title screen). */
  open({ loadOnly = false } = {}) {
    this.isOpen = true;
    this.confirming = null;
    this.loadOnly = loadOnly;
    this.el.querySelector('.save-new').classList.toggle('hidden', loadOnly);
    this.overwrite = null;
    this.nameEl.value = this.game.saveName ?? ''; // (a new adventure starts with an empty name, so it can't save over another by accident)
    if (loadOnly) this.show('Pick an adventure to carry on with.');
    else if (this.game.arena.round) this.show('When you load this save, you’ll be back at the drum with your supplies. The rematch will end.');
    else this.show(this.game.player.dead ? "You can save once you're back on your feet." : 'Type a name and press Save. Using the same name again saves over it.');
    this.el.classList.remove('hidden');
    if (loadOnly) this.focusLoad();
    else {
      this.nameEl.focus();
      this.nameEl.select();
    }
  }

  focusLoad() {
    this.el.querySelector('[data-load], [data-close]').focus();
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.nameEl.blur();
  }

  show(message) {
    this.messageEl.textContent = message;
    this.renderList();
  }

  save() {
    const name = this.nameEl.value.trim();
    if (!name) return this.show('Give your save a name first.');
    if (this.game.player.dead) return this.show("You can save once you're back on your feet.");
    const replacing = listSaves().some((s) => s.name.toLowerCase() === name.toLowerCase());
    // Saving over a different adventure takes two clicks, so nothing's lost by accident.
    const other = replacing && name.toLowerCase() !== this.game.saveName?.toLowerCase();
    if (other && this.overwrite !== name.toLowerCase()) {
      this.overwrite = name.toLowerCase();
      return this.show(`There's already an adventure called “${name}”. Press Save again to save over it, or pick another name.`);
    }
    try {
      saveGame(this.game, name);
    } catch {
      return this.show("Couldn't save: this browser isn't letting the game store anything.");
    }
    this.close();
    this.game.questLog.toast(replacing ? `Saved over “${name}”` : `Saved “${name}”`, { icon: '💾' });
  }

  /** Loading and deleting take two clicks, so nothing's lost by accident. */
  confirm(id, action) {
    if (this.confirming?.id !== id || this.confirming.action !== action) {
      this.confirming = { id, action };
      this.renderList();
      this.listEl.querySelector(`[data-${action}="${CSS.escape(id)}"]`)?.focus();
      return;
    }
    this.confirming = null;
    if (action === 'load') loadSave(id); // the page reloads
    else {
      deleteSave(id);
      this.show('Deleted.');
      this.focusLoad();
    }
  }

  renderList() {
    const saves = listSaves();
    if (!saves.length) {
      this.listEl.innerHTML = '<p class="shop-desc">No saved games yet.</p>';
      return;
    }
    const sure = (id, action) => this.confirming?.id === id && this.confirming.action === action;
    const scroll = this.listEl.scrollTop;
    this.listEl.innerHTML = saves
      .map((s, index) => {
        const ok = canLoad(s);
        const details = `save-details-${index}`;
        return `
        <div class="shop-item save-row${ok ? '' : ' obsolete'}${this.confirming?.id === s.id ? ' confirming' : ''}">
          <div class="shop-info" id="${details}">
            <div class="shop-name">${esc(s.name)}</div>
            <div class="shop-desc">${ok ? `${esc(s.summary)} · ${when(s.savedAt)}` : 'Made with an older version of the game, so it can’t be loaded.'}</div>
          </div>
          ${ok ? `<button data-load="${esc(s.id)}" aria-describedby="${details}">${sure(s.id, 'load') ? 'Sure? Load' : 'Load'}</button>` : ''}
          <button class="save-delete" data-delete="${esc(s.id)}" aria-describedby="${details}">${sure(s.id, 'delete') ? 'Sure? Delete' : 'Delete'}</button>
        </div>`;
      })
      .join('');
    this.listEl.scrollTop = this.confirming ? scroll : 0;
    if (this.confirming?.action === 'load') this.messageEl.textContent = this.loadOnly ? 'Click again to load it.' : 'Anything you haven’t saved yet will be lost. Click again to load.';
    if (this.confirming?.action === 'delete') this.messageEl.textContent = 'Click again to delete it for good.';
  }

  update(_dt, game) {
    if (this.isOpen && game.input.wasPressed('Escape')) this.close();
  }
}
