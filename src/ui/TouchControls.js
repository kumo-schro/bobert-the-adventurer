import { Entity } from '../core/Entity.js';
import { icon } from './icons.js';
import './TouchControls.css';

const DEAD_ZONE = 0.3;

/**
 * On-screen controls for phones and tablets (only shown on touch screens): a stick on the left to
 * move, and buttons on the right. They press the same keys the keyboard would (the first key of
 * each control), so everything else in the game just works. On the world, drag to look around,
 * pinch to zoom or tap with two fingers to bring the camera behind Bobert.
 */
export class TouchControls extends Entity {
  constructor() {
    super();
    this.enabled = matchMedia('(pointer: coarse)').matches || new URLSearchParams(location.search).has('touch');
    if (!this.enabled) return;
    document.body.classList.add('touch');
    this.el = document.createElement('div');
    this.el.className = 'touch-controls';
    this.el.innerHTML = `
      <div class="stick"><div class="stick-knob"></div></div>
      <div class="touch-buttons">
        <button data-action="swing" aria-label="Attack" class="big attack">${icon('sword')}</button>
        <button data-action="jump" aria-label="Jump" class="jump"><span>Jump</span></button>
        <button data-action="dodge" aria-label="Roll" class="roll">${icon('roll')}</button>
        <button data-action="interact" aria-label="Use" class="talk"><span>Use</span></button>
        <button data-action="shield" aria-label="Block" class="gear shield">${icon('shield')}</button>
        <button data-action="bow" aria-label="Bow" class="gear bow">${icon('bow')}</button>
        <button data-action="power" aria-label="Star Burst" class="gear burst">${icon('burst')}</button>
        <button data-action="eat" aria-label="Eat" class="gear food">${icon('apple')}</button>
      </div>
      <div class="touch-tools">
        <button data-action="quickPrev" aria-label="Previous gear">‹ Gear</button>
        <button data-action="quickNext" aria-label="Next gear">Gear ›</button>
        <button data-action="ultimate" aria-label="Ultimate move">Ult</button>
        <button class="touch-pause" data-key="Escape" aria-label="Pause">❚❚</button>
        <button data-action="lock" aria-label="Lock on" aria-pressed="false">Lock</button>
        <button data-action="cycleTarget" aria-label="Next target">Next</button>
      </div>`;
    document.body.append(this.el);
    this.stick = this.el.querySelector('.stick');
    this.knob = this.el.querySelector('.stick-knob');
    this.buttons = {};
    for (const button of this.el.querySelectorAll('[data-action]')) this.buttons[button.dataset.action] = button;
    this.stickPointer = null;
    this.held = new Map(); // pointerId -> key code held by a button
    this.moveKeys = new Set();

    this.stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.stickPointer !== null) return;
      this.stickRect = this.stick.getBoundingClientRect();
      this.stickPointer = e.pointerId;
      this.stick.setPointerCapture(e.pointerId);
      this.moveStick(e);
    });
    this.stick.addEventListener('pointermove', (e) => e.pointerId === this.stickPointer && this.moveStick(e));
    const endStick = (e) => {
      if (e.pointerId !== this.stickPointer) return;
      this.stickPointer = null;
      this.knob.style.transform = '';
      this.setMove(0, 0);
    };
    this.stick.addEventListener('pointerup', endStick);
    this.stick.addEventListener('pointercancel', endStick);
    this.stick.addEventListener('lostpointercapture', endStick);

    for (const button of this.el.querySelectorAll('button')) {
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        const code = button.dataset.key ?? this.game?.input.bindings[button.dataset.action]?.[0];
        if (!code || button.classList.contains('down')) return;
        button.setPointerCapture(e.pointerId);
        button.classList.add('down');
        this.press(code);
        this.held.set(e.pointerId, { code, button });
      });
      const release = (e) => {
        const h = this.held.get(e.pointerId);
        if (!h) return;
        this.held.delete(e.pointerId);
        h.button.classList.remove('down');
        this.release(h.code);
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    }
  }

  onAdd(game) {
    this.game = game;
    if (!this.enabled) return;
    game.touchControls = this;
    this.onBlur = () => {
      for (const { code, button } of this.held.values()) {
        button.classList.remove('down');
        this.release(code);
      }
      this.held.clear();
      this.stickPointer = null;
      this.knob.style.transform = '';
      this.setMove(0, 0);
    };
    window.addEventListener('blur', this.onBlur);
  }

  onRemove() {
    if (this.enabled) window.removeEventListener('blur', this.onBlur);
  }

  suspend() {
    if (this.held.size || this.stickPointer !== null) this.onBlur();
    this.el.classList.toggle('hidden', true);
  }

  press(code) {
    const input = this.game.input;
    if (!input.isDown(code)) input.pressed.add(code);
    input.touchKeys.add(code);
  }

  release(code) {
    this.game.input.touchKeys.delete(code);
  }

  moveStick(e) {
    const r = this.stickRect;
    const radius = r.width / 3;
    let dx = e.clientX - (r.left + r.width / 2);
    let dy = e.clientY - (r.top + r.height / 2);
    const len = Math.hypot(dx, dy);
    if (len > radius) {
      dx = (dx / len) * radius;
      dy = (dy / len) * radius;
    }
    this.knob.style.transform = `translate(${dx}px, ${dy}px)`;
    this.setMove(dx / radius, dy / radius);
  }

  /** Hold the move keys that match the stick's direction. */
  setMove(x, y) {
    const b = this.game?.input.bindings;
    if (!b) return;
    const want = new Set();
    if (y < -DEAD_ZONE) want.add(b.forward[0]);
    if (y > DEAD_ZONE) want.add(b.back[0]);
    if (x < -DEAD_ZONE) want.add(b.left[0]);
    if (x > DEAD_ZONE) want.add(b.right[0]);
    for (const code of this.moveKeys) if (!want.has(code)) this.release(code);
    for (const code of want) if (!this.moveKeys.has(code)) this.press(code);
    this.moveKeys = want;
  }

  update(_dt, game) {
    if (!this.enabled) return;
    const p = game.player;
    const hidden = game.isUiOpen() || document.body.classList.contains('title-open');
    if (hidden) return this.suspend();
    this.el.classList.toggle('hidden', false);
    const { swing, shield, bow, power, eat, interact, lock, cycleTarget, ultimate, quickPrev, quickNext } = this.buttons;
    const aboard = !!p.boat;
    if (aboard !== this.aboard) {
      this.aboard = aboard;
      const { jump, dodge } = this.buttons;
      this.el.classList.toggle('sailing', aboard);
      for (const button of [jump, lock, cycleTarget, ultimate, quickPrev, quickNext]) button.classList.toggle('hidden', aboard);
      swing.setAttribute('aria-label', aboard ? 'Bow wave' : 'Attack');
      shield.setAttribute('aria-label', aboard ? 'Brace' : 'Block');
      dodge.setAttribute('aria-label', aboard ? 'Hold Sail' : 'Roll');
      dodge.innerHTML = aboard ? '<span>Sail</span>' : icon('roll');
      shield.innerHTML = aboard ? '<span>Brace</span>' : icon('shield');
    }
    const locked = !!p.combat?.target;
    if (this.locked !== locked) {
      this.locked = locked;
      lock.setAttribute('aria-pressed', String(locked));
      lock.textContent = locked ? 'Free' : 'Lock';
      cycleTarget.disabled = !locked;
    }
    // Avoid rebuilding the class's equipment list on every frame.
    if (this.classId !== p.class || this.weaponCount !== p.weapons.size) {
      this.classId = p.class;
      this.weaponCount = p.weapons.size;
      quickPrev.disabled = quickNext.disabled = p.ownedWeapons.length < 2;
    }
    const charge = Math.floor(p.ultimateCharge ?? 0);
    if (charge !== this.charge) {
      this.charge = charge;
      ultimate.style.setProperty('--charged', charge + '%');
      ultimate.classList.toggle('ready', charge >= 100);
    }
    const attackIcon = aboard ? 'wave' : p.classDef.weaponIcon;
    if (attackIcon !== this.attackIcon) {
      this.attackIcon = attackIcon;
      swing.innerHTML = `${icon(this.attackIcon)}<span class="touch-count hidden"></span>`;
      this.count = swing.querySelector('.touch-count');
      this.countText = null;
    }
    // Running out of charges leaves Spark available.
    const text = aboard || !p.casts ? '' : p.sparkOnly ? 'Spark' : String(p.castsLeft);
    this.count.classList.toggle('hidden', !text);
    if (this.countText !== text) {
      this.countText = text;
      this.count.textContent = text;
    }
    shield.classList.toggle('hidden', !aboard && !p.hasShield);
    shield.classList.toggle('ready', !!p.boat?.surf.ready);
    swing.classList.toggle('resting', !!p.boat?.surf.waveCooldown);
    bow.classList.toggle('hidden', aboard || !p.hasBow);
    power.classList.toggle('hidden', aboard || !p.hasConduit);
    eat.classList.toggle('hidden', aboard || !p.food.length);
    interact.classList.toggle('hidden', game.dialog.promptEl.classList.contains('hidden'));
    const next = game.statusBar.shownFollow;
    swing.classList.toggle('ready', !aboard && !!next && next !== 'Volley');
    bow.classList.toggle('ready', next === 'Volley');
  }
}
