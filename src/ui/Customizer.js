import { Entity } from '../core/Entity.js';
import { applyLook, HAIR_STYLES } from '../models/character.js';
import { keyName } from '../controls.js';
import { bindMenuKeys } from './menuKeys.js';
import { CUSTOMIZE } from '../config.js';

const STORAGE_KEY = 'bobert-look';

const ROWS = [
  { id: 'skin', label: 'Skin' },
  { id: 'hair', label: 'Hair' },
  { id: 'hairStyle', label: 'Hair style' },
  { id: 'shirt', label: 'Shirt' },
  { id: 'pants', label: 'Trousers' },
  { id: 'shoes', label: 'Shoes' },
];

/** The look the player picked last time in this browser (or Bobert's starting look). */
export function storedLook() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved === 'object') return { ...CUSTOMIZE.start, ...saved };
  } catch {
    // nothing saved, or storage blocked
  }
  return null;
}

/**
 * The character customization screen: pick Bobert's skin, hair, hair style, shirt, trousers and
 * shoes. Opens by itself the first time someone plays, and any time with P (or from the pause menu).
 * Changes show on Bobert straight away, the camera swings round to his front while it's open,
 * and the look is remembered in the browser (and in saved games). Lives at game.customizer.
 */
export class Customizer extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.hiddenGear = [];
    this.look = storedLook() ?? { ...CUSTOMIZE.start };

    this.el = document.createElement('div');
    this.el.className = 'modal customizer hidden';
    bindMenuKeys(this);
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button) return;
      if (button.dataset.part) this.set({ [button.dataset.part]: button.dataset.value });
      else if (button.dataset.gear) {
        this.showGear = !this.showGear;
        button.setAttribute('aria-pressed', this.showGear);
        button.textContent = this.showGear ? 'Hide gear' : 'Show gear';
      } else if (button.dataset.random) this.randomize();
      else if (button.dataset.reset) this.set({ ...CUSTOMIZE.start });
      else if (button.dataset.done) this.close();
    });
    document.body.append(this.el);
  }

  onAdd(game) {
    this.game = game;
    game.customizer = this;
    game.ui.push(this);
  }

  /** Called once everything is set up: put on the look from last time. */
  start() {
    this.wear(this.look);
  }

  /** Dress Bobert in a look (without remembering it, e.g. from a saved game). */
  wear(look) {
    this.look = { ...CUSTOMIZE.start, ...look };
    applyLook(this.game.player.model, this.look);
    this.game.player.look = this.look;
  }

  /** Change part of the look, show it and remember it. */
  set(changes) {
    this.wear({ ...this.look, ...changes });
    try {
      if (!this.game.practice) localStorage.setItem(STORAGE_KEY, JSON.stringify(this.look));
    } catch {
      // storage blocked: the look lasts for this visit
    }
    this.render();
  }

  randomize() {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    this.set({
      skin: pick(CUSTOMIZE.skin),
      hair: pick(CUSTOMIZE.hair),
      hairStyle: pick(Object.keys(HAIR_STYLES)),
      shirt: pick(CUSTOMIZE.shirt),
      pants: pick(CUSTOMIZE.pants),
      shoes: pick(CUSTOMIZE.shoes),
    });
  }

  open() {
    this.isOpen = true;
    this.showGear = false;
    this.render();
    this.el.classList.remove('hidden');
    document.body.classList.add('customizing');
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('customizing');
  }

  /** Hide equipment for the portrait only. Simulation, combat and saving keep
   * the real outfit, even when a paused character is mid-attack or blinking. */
  drawPortrait(graphics) {
    const p = this.game.player, root = p.model.root;
    const wasVisible = root.visible;
    root.visible = true;
    const hide = (o) => {
      if (!o?.visible) return;
      this.hiddenGear.push(o);
      o.visible = false;
    };
    for (const spirit of p.familiars) hide(spirit.object3d);
    if (!this.showGear) {
      hide(p.hat);
      hide(p.crown);
      hide(p.sword);
      hide(p.shield);
      hide(p.bow);
      hide(p.extraGear);
      for (const plate of p.armorParts) hide(plate);
    }
    try {
      graphics.render();
    } finally {
      for (const o of this.hiddenGear) o.visible = true;
      this.hiddenGear.length = 0;
      root.visible = wasVisible;
    }
  }

  render() {
    const focus = this.el.querySelector('button:focus-visible');
    const scroll = this.el.scrollTop;
    const options = (row) => {
      if (row.id === 'hairStyle') {
        return Object.entries(HAIR_STYLES)
          .map(([id, s]) => `<button class="style-choice${this.look.hairStyle === id ? ' chosen' : ''}" aria-pressed="${this.look.hairStyle === id}" data-part="hairStyle" data-value="${id}">${s.name}</button>`)
          .join('');
      }
      return CUSTOMIZE[row.id]
        .map((c) => `<button class="swatch${this.look[row.id] === c ? ' chosen' : ''}" style="background:${c}" data-part="${row.id}" data-value="${c}" aria-label="${row.label} ${c}" aria-pressed="${this.look[row.id] === c}"></button>`)
        .join('');
    };
    this.el.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">Customize Bobert</div>
        <button class="ghost" data-gear="1" aria-pressed="${this.showGear}">${this.showGear ? 'Hide gear' : 'Show gear'}</button>
      </div>
      <p class="modal-message">Pick how Bobert looks. Change it any time with <kbd>${keyName(this.game.input.bindings.customize[0] ?? 'KeyP')}</kbd> or from the menu.</p>
      ${ROWS.map((row) => `<div class="custom-row"><div class="custom-label">${row.label}</div><div class="custom-options">${options(row)}</div></div>`).join('')}
      <div class="modal-footer">
        <button class="ghost" data-random="1">🎲 Surprise me</button>
        <button class="ghost" data-reset="1">Reset</button>
        <button class="primary" data-done="1">Done</button>
      </div>`;
    this.el.scrollTop = scroll;
    if (focus) {
      const buttons = this.el.querySelectorAll('button');
      const next = [...buttons].find(b => Object.keys(focus.dataset).every(k => b.dataset[k] === focus.dataset[k]));
      next?.focus({ preventScroll: true });
    }
  }

  update(_dt, game) {
    const { input } = game;
    if (this.isOpen) {
      if (input.wasPressed('Escape', 'Enter', 'NumpadEnter') || input.hit('customize')) this.close();
      return;
    }
    if (this.requestOpen || (input.hit('customize') && !game.isUiOpen())) {
      this.requestOpen = false;
      if (!game.isUiOpen()) this.open();
    }
  }
}
