import { bindable, loadControls, presetBindings, PRESETS, saveControls } from '../controls.js';
import { moveMenuFocus } from '../ui/menuKeys.js';

// Standard gamepad button order. Both sticks work independently of keyboard remaps.
const BUTTONS = ['jump', 'dodge', 'swing', 'interact', 'shield', 'bow', 'lock', 'power',
  'weapons', 'Escape', 'camBehind', 'cycleTarget', 'ultimate', 'eat', 'quickPrev', 'quickNext'];
const stick = value => Math.abs(value) > .2 ? (Math.abs(value) - .2) * 1.25 * Math.sign(value) : 0;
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
    this.layouts = loadControls();
    this.touchKeys = new Set();
    this.padKeys = new Set();
    this.padAxes = {};
    this.padMask = this.ignorePad = 0;
    this.checkPad = true;
    window.addEventListener('gamepadconnected', () => this.checkPad = true);
    window.addEventListener('gamepaddisconnected', () => this.checkPad = true);
    this.keys = new Set();
    this.pressed = new Set(); // keys that went down this frame
    this.drag = { dx: 0, dy: 0, active: false };
    this.pointers = new Map();
    this.wheel = 0;
    this.pinchScale = 1;
    this.touchCamera = true;
    this.clicked = false; // a click (press + release without dragging) on the canvas this frame

    // Typing in a text box (like the suggestion box) shouldn't move the player.
    const typing = (e) => e.target instanceof HTMLElement && e.target.closest('input, textarea');
    window.addEventListener('keydown', (e) => {
      if (typing(e)) return;
      if (BLOCKED_KEYS.has(e.code)) e.preventDefault();
      // A menu might have consumed the original press, e.g. Enter on Resume.
      if (e.repeat) return;
      if (!this.keys.has(e.code)) this.pressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('focus', () => {
      this.blurred = false;
      this.checkPad = true;
    });
    window.addEventListener('blur', () => {
      this.blurred = true;
      this.padKeys.clear();
      this.padAxes = {};
      this.ignorePad = 0xffff;
      this.neutralStick = true;
      this.keys.clear();
      this.touchKeys.clear();
      this.cancelPointers();
      this.endFrame();
    });

    // Only pointers that started on the world count. A thumb on the stick or a button
    // leaves the other hand free to orbit or pinch.
    const { pointers } = this;
    let twoFingerTap = false;
    let span = 0;
    const separation = () => {
      const [a, b] = pointers.values();
      return Math.max(24, Math.hypot(a.x - b.x, a.y - b.y)); // avoid jumps if the fingers cross
    };
    // Right-click drag looks around too, so don't pop up the browser menu.
    element.addEventListener('contextmenu', (e) => e.preventDefault());
    element.addEventListener('pointerdown', (e) => {
      const touch = e.pointerType === 'touch';
      if (this.drag.active && !(touch && this.drag.touch)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, downX: e.clientX, downY: e.clientY });
      element.setPointerCapture(e.pointerId);
      if (pointers.size === 1) {
        this.drag.active = true;
        this.drag.touch = touch;
        this.drag.button = e.button;
        this.downAt = performance.now();
        this.holdBroken = false;
        twoFingerTap = false;
      } else {
        twoFingerTap = pointers.size === 2 && !this.holdBroken;
        this.holdBroken = true; // no click or spin, even after lifting one finger
        if (pointers.size === 2) span = separation();
      }
    });
    const track = (e) => {
      const p = pointers.get(e.pointerId);
      if (!p) return;
      if (Math.hypot(e.clientX - p.downX, e.clientY - p.downY) >= 6) {
        this.holdBroken = true;
        twoFingerTap = false;
      }
      return p;
    };
    element.addEventListener('pointermove', (e) => {
      const p = track(e);
      if (!p || (this.drag.touch && !this.touchCamera)) return;
      // Tiny trackpad motion during a tap must not also turn the camera.
      if (pointers.size === 1 && !twoFingerTap && this.holdBroken) {
        this.drag.dx += (e.clientX - p.x) * this.layouts.sensitivity;
        this.drag.dy += (e.clientY - p.y) * this.layouts.sensitivity;
      }
      p.x = e.clientX;
      p.y = e.clientY;
      if (pointers.size === 2 && !twoFingerTap) {
        const next = separation();
        this.pinchScale *= span / next;
        span = next;
      }
    });
    const endDrag = (e) => {
      if (!track(e)) return;
      pointers.delete(e.pointerId);
      this.drag.active = pointers.size > 0;
      if (pointers.size === 2) span = separation();
      if (e.type !== 'pointerup') {
        this.holdBroken = true;
        twoFingerTap = false;
        return;
      }
      if (this.drag.active) return;
      // A stationary pair only means recenter. Time limits for a held
      // attack must not drop this gesture when the browser is busy.
      if (twoFingerTap && this.touchCamera) {
        this.drag.dx = this.drag.dy = 0;
        this.pressed.add(this.bindings.camBehind[0]);
      }
      // Only a left click counts as a click (it swings the sword); other buttons just look around.
      if (!this.holdBroken && this.drag.button === 0) {
        this.clicked = true;
        this.clickHeld = performance.now() - this.downAt > HOLD_MS; // a long press (it can let go of a spin attack)
        this.clickX = e.clientX; // where on the screen (for picking things to suggest changes to)
        this.clickY = e.clientY;
      }
    };
    element.addEventListener('pointerup', endDrag);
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

  get preset() { return this.layouts.preset; }
  get bindings() { return this.layouts[this.preset]; }

  /** Poll only when connected or just after a connection change. Browsers can
   * withhold the API on school-managed devices or in embedded pages. */
  beginFrame(game) {
    if (this.blurred || (!this.checkPad && !this.padConnected)) return;
    this.checkPad = false;
    let pad;
    try {
      pad = navigator.getGamepads?.().find(p => p?.connected && p.mapping === 'standard');
    } catch { /* Keyboard and touch still work. */ }
    this.padConnected = !!pad;
    this.padKeys.clear();
    if (!pad) {
      this.padMask = this.ignorePad = 0;
      this.padAxes = {};
      return;
    }

    const menu = game.ui.find(m => m.isOpen);
    let mask = 0;
    for (let i = 0; i < BUTTONS.length; i++) if (pad.buttons[i]?.pressed) mask |= 1 << i;
    const pressed = mask & ~this.padMask;
    this.padMask = mask;
    this.ignorePad &= mask;
    if (menu) {
      this.ignorePad = mask; // held controls must be released before returning to play
      this.padAxes = {};
      this.neutralStick = true;
      if (pressed & ((1 << 9) | (1 << 1))) {
        if (typeof menu.cancel === 'function') menu.cancel();
        else this.pressed.add('Escape');
      }
      else if (pressed & 0xf000) {
        if (menu.el) moveMenuFocus(menu.el, !!(pressed & ((1 << 12) | (1 << 14))));
      } else if (pressed & 1) {
        const el = document.activeElement;
        if (menu.el?.contains(el) && el.matches('button:enabled')) el.click();
        else this.pressed.add('Enter');
      }
      return;
    }

    for (let i = 0; i < BUTTONS.length; i++) {
      const bit = 1 << i;
      if (!(mask & bit) || (this.ignorePad & bit)) continue;
      const action = BUTTONS[i];
      const code = action === 'Escape' ? action : this.bindings[action][0];
      this.padKeys.add(code);
      if (pressed & bit) this.pressed.add(code);
    }
    const x = stick(pad.axes[0]), y = stick(pad.axes[1]);
    const pan = stick(pad.axes[2]), tilt = stick(pad.axes[3]);
    if (this.neutralStick && (x || y || pan || tilt)) return;
    this.neutralStick = false;
    this.padAxes.right = Math.max(0, x);
    this.padAxes.left = Math.max(0, -x);
    this.padAxes.forward = Math.max(0, -y);
    this.padAxes.back = Math.max(0, y);
    this.padAxes.camRight = Math.max(0, pan);
    this.padAxes.camLeft = Math.max(0, -pan);
    this.padAxes.tiltUp = Math.max(0, tilt);
    this.padAxes.tiltDown = Math.max(0, -tilt);
  }

  cancelPointers() {
    this.pointers.clear();
    this.drag.active = false;
    this.holdBroken = true;
    this.drag.dx = this.drag.dy = 0;
    this.pinchScale = 1;
  }

  // A tap can still advance dialogue, but a gesture can't carry across a menu.
  setTouchCamera(enabled) {
    if (enabled !== this.touchCamera) this.cancelPointers();
    this.touchCamera = enabled;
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

  /** Signed direction, with analog camera and movement on a controller. */
  axisOf(negative, positive) {
    return (this.held(positive) ? 1 : this.padAxes[positive] || 0) -
      (this.held(negative) ? 1 : this.padAxes[negative] || 0);
  }

  /**
   * Give an action a new key. Another action that used that key gets this action's old key
   * instead (a swap), so no action is ever left without a key.
   */
  rebind(action, code) {
    if (!bindable(code) || !Object.hasOwn(this.bindings, action)) return;
    const old = this.bindings[action];
    for (const [id, keys] of Object.entries(this.bindings)) {
      if (id === action || !keys.includes(code)) continue;
      const rest = keys.filter((k) => k !== code);
      this.bindings[id] = rest.length ? rest : old.filter((k) => k !== code).slice(0, 1);
    }
    this.bindings[action] = [code];
    saveControls(this.layouts);
  }

  selectPreset(name) {
    if (!PRESETS.includes(name)) return;
    this.layouts.preset = name;
    saveControls(this.layouts);
  }

  resetBindings() {
    this.layouts[this.preset] = presetBindings(this.preset);
    saveControls(this.layouts);
  }

  setSensitivity(value) {
    this.layouts.sensitivity = value;
    saveControls(this.layouts);
  }

  isDown(...codes) {
    return codes.some(c => this.keys.has(c) || this.touchKeys.has(c) || this.padKeys.has(c));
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
    this.pinchScale = 1;
    this.wheel = 0;
    this.clicked = false;
  }
}
