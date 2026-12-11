import { loadBindings, saveBindings } from '../controls.js';

const HOLD_MS = 250; // a press longer than this is a hold, not a click
const BLOCKED_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);

/**
 * Keyboard + pointer state. Read it from entity update() methods via game.input.
 * Game controls go through named actions (see controls.js) so players can change their keys:
 *   held('shield'), hit('swing'), axisOf('left', 'right')
 * isDown / wasPressed check raw key codes (for menus).
 */
export class Input {
  constructor(element) {
    this.bindings = loadBindings();
    this.keys = new Set();
    this.pressed = new Set(); // keys that went down this frame
    this.drag = { dx: 0, dy: 0, active: false };
    this.wheel = 0;
    this.clicked = false; // a click (press + release without dragging) on the canvas this frame

    let lastX = 0;
    let lastY = 0;
    let downX = 0;
    let downY = 0;

    // Typing in a text box (like the suggestion box) shouldn't move the player.
    const typing = (e) => e.target instanceof HTMLElement && e.target.closest('input, textarea');
    window.addEventListener('keydown', (e) => {
      if (typing(e)) return;
      if (BLOCKED_KEYS.has(e.code)) e.preventDefault();
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.drag.active = false;
      this.endFrame();
    });

    // Right-click drag looks around too, so don't pop up the browser menu.
    element.addEventListener('contextmenu', (e) => e.preventDefault());
    element.addEventListener('pointerdown', (e) => {
      if (this.drag.active) return;
      this.drag.pointer = e.pointerId;
      this.drag.active = true;
      this.drag.button = e.button;
      this.downAt = performance.now();
      this.holdBroken = false; // set once the pointer drags away (then it's looking around, not a held click)
      lastX = downX = e.clientX;
      lastY = downY = e.clientY;
      element.setPointerCapture(e.pointerId);
    });
    element.addEventListener('pointermove', (e) => {
      if (!this.drag.active || e.pointerId !== this.drag.pointer) return;
      if (Math.hypot(e.clientX - downX, e.clientY - downY) >= 6) this.holdBroken = true;
      this.drag.dx += e.clientX - lastX;
      this.drag.dy += e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    const endDrag = (e) => {
      if (e.pointerId === this.drag.pointer) this.drag.active = false;
    };
    element.addEventListener('pointerup', (e) => {
      // Only a left click counts as a click (it swings the sword); other buttons just look around.
      if (!this.drag.active || e.pointerId !== this.drag.pointer) return;
      if (!this.holdBroken && this.drag.button === 0 && Math.hypot(e.clientX - downX, e.clientY - downY) < 6) {
        this.clicked = true;
        this.clickHeld = performance.now() - this.downAt > HOLD_MS; // a long press (it can let go of a spin attack)
        this.clickX = e.clientX; // where on the screen (for picking things to suggest changes to)
        this.clickY = e.clientY;
      }
      endDrag(e);
    });
    element.addEventListener('pointercancel', endDrag);
    element.addEventListener('lostpointercapture', endDrag);
    element.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        this.wheel += e.deltaY;
      },
      { passive: false },
    );
  }

  /** The left mouse button (or a finger) held down without dragging, for a moment: like holding the swing key. */
  get pressHeld() {
    return this.drag.active && this.drag.button === 0 && !this.holdBroken && performance.now() - this.downAt > HOLD_MS;
  }

  /** Is the key for this action held down? */
  held(action) {
    return this.isDown(...this.bindings[action]);
  }

  /** Was the key for this action pressed this frame? */
  hit(action) {
    return this.wasPressed(...this.bindings[action]);
  }

  /** -1, 0 or 1 from two actions (like 'left' and 'right'). */
  axisOf(negative, positive) {
    return (this.held(positive) ? 1 : 0) - (this.held(negative) ? 1 : 0);
  }

  /**
   * Give an action a new key. Another action that used that key gets this action's old key
   * instead (a swap), so no action is ever left without a key.
   */
  rebind(action, code) {
    const old = this.bindings[action] ?? [];
    for (const [id, keys] of Object.entries(this.bindings)) {
      if (id === action || !keys.includes(code)) continue;
      const rest = keys.filter((k) => k !== code);
      this.bindings[id] = rest.length ? rest : old.filter((k) => k !== code).slice(0, 1);
    }
    this.bindings[action] = [code];
    saveBindings(this.bindings);
  }

  resetBindings(defaults) {
    this.bindings = defaults;
    saveBindings(this.bindings);
  }

  isDown(...codes) {
    return codes.some((c) => this.keys.has(c));
  }

  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  /** -1, 0 or 1 depending on which of two key groups is held. */
  axis(negative, positive) {
    return (this.isDown(...positive) ? 1 : 0) - (this.isDown(...negative) ? 1 : 0);
  }

  endFrame() {
    this.pressed.clear();
    this.drag.dx = 0;
    this.drag.dy = 0;
    this.wheel = 0;
    this.clicked = false;
  }
}
