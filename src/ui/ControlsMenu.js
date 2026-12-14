import { Entity } from '../core/Entity.js';
import { ACTIONS, bindable, keyName, PRESETS } from '../controls.js';
import { bindMenuKeys } from './menuKeys.js';
import './ControlsMenu.css';

const MENU_OPENERS = ['MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight'];
const SPEEDS = [[.6, 'Slow'], [1, 'Normal'], [1.5, 'Fast']];
const PAD_GUIDE = [
  ['Move', 'Left stick'], ['Look around', 'Right stick'],
  ['Jump', 'A / ×'], ['Roll or hold to run', 'B / ○'],
  ['Attack', 'X / □'], ['Talk or use', 'Y / △'],
  ['Block', 'LB / L1'], ['Bow', 'RB / R1'],
  ['Lock on', 'LT / L2'], ['Star Burst', 'RT / R2'],
  ['Center camera', 'Press left stick'], ['Next target', 'Press right stick'],
  ['Ultimate move', 'D-pad ↑'], ['Eat', 'D-pad ↓'],
  ['Change gear', 'D-pad ← →'], ['Gear bag', 'Select'],
  ['Pause', 'Start'], ['Choose in menus', 'D-pad, A / ×'],
];

/** Each preset keeps its own edits. Keyboard and trackpad work independently. */
export class ControlsMenu extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.el = document.createElement('div');
    this.el.className = 'modal controls-menu hidden';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Controls');
    document.body.append(this.el);
    bindMenuKeys(this);
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button || !this.isOpen) return;
      const { input } = this.game;
      const { action, preset, reset, close, speed, pad } = button.dataset;
      if (close) return this.close();
      if (pad) this.pad = !this.pad;
      if (preset) input.selectPreset(preset);
      if (speed) input.setSensitivity(Number(speed));
      if (reset) input.resetBindings();
      this.waitingFor = action ?? null;
      this.render();
    });
  }

  onAdd(game) {
    this.game = game;
    game.controlsMenu = this;
    game.ui.push(this);
  }

  open() {
    this.isOpen = true;
    this.pad = false;
    this.waitingFor = null;
    this.el.classList.remove('hidden');
    this.render();
  }

  close() {
    this.isOpen = false;
    this.waitingFor = null;
    this.el.classList.add('hidden');
  }

  render() {
    const { bindings, preset, layouts } = this.game.input;
    const scroll = this.el.querySelector('.controls-list')?.scrollTop;
    const focus = this.el.contains(document.activeElement) ? document.activeElement.dataset : null;
    const message = this.pad ? 'Use a standard controller. Press B or ○ to go back.'
      : this.waitingFor ? `Press a key for <b>${ACTIONS.find(a => a.id === this.waitingFor).label}</b> or Esc to cancel.`
      : 'Tap to attack. Drag to look. Select any control to change its key.';
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">Controls</div>
        <button data-pad="1">${this.pad ? 'Keyboard' : 'Controller guide'}</button>
      </div>
      ${this.pad ? '' : `<div class="controls-options">
        <div role="group" aria-label="Keyboard layout">${PRESETS.map(name =>
          `<button data-preset="${name}" aria-pressed="${preset === name}">${name}</button>`).join('')}</div>
        <div role="group" aria-label="Look speed">Look
        ${SPEEDS.map(([value, name]) =>
          `<button data-speed="${value}" aria-pressed="${layouts.sensitivity === value}">${name}</button>`).join('')}</div>
      </div>`}
      <p class="modal-message" aria-live="polite">${message}</p>
      <div class="controls-list">
        ${this.pad ? PAD_GUIDE.map(([action, key]) =>
          `<div class="pad-row"><span>${action}</span><b>${key}</b></div>`).join('') :
          ACTIONS.map(a => `
          <button class="control-row${this.waitingFor === a.id ? ' waiting' : ''}" data-action="${a.id}">
            <span>${a.label}</span>
            <span class="control-keys">${this.waitingFor === a.id ? '...' : bindings[a.id].map(k => `<kbd>${keyName(k)}</kbd>`).join(' ')}</span>
          </button>`).join('')}
      </div>
      <div class="modal-footer">
        ${this.pad ? '' : `<button class="ghost" data-reset="1">Reset ${preset}</button>`}
        <button class="primary" data-close="1">Done</button>
      </div>`;
    if (scroll) this.el.querySelector('.controls-list').scrollTop = scroll;
    if (focus) {
      const [key, value] = Object.entries(focus)[0];
      this.el.querySelector(`button[data-${key}="${value}"]`)?.focus({ preventScroll: true });
    }
  }

  update(_dt, game) {
    const { input } = game;
    if (!this.isOpen) {
      if (input.wasPressed(...MENU_OPENERS) && !game.isUiOpen()) this.open();
    } else if (this.waitingFor) {
      const code = [...input.pressed].find(bindable);
      if (!code && !input.wasPressed('Escape')) return;
      if (code) input.rebind(this.waitingFor, code);
      this.waitingFor = null;
      this.render();
    } else if (input.wasPressed('Escape', ...MENU_OPENERS)) {
      this.close();
    }
  }
}
