// Every control in the game, with its default keys. Players can change them in-game
// (from the pause menu, or Ctrl / Command); their choices are saved in the browser.
// Read them with game.input.held('shield'), game.input.hit('swing'), game.input.axisOf('left', 'right').

export const ACTIONS = [
  { id: 'forward', label: 'Move forward', keys: ['KeyW', 'ArrowUp'] },
  { id: 'back', label: 'Move back', keys: ['KeyS', 'ArrowDown'] },
  { id: 'left', label: 'Move left', keys: ['KeyA', 'ArrowLeft'] },
  { id: 'right', label: 'Move right', keys: ['KeyD', 'ArrowRight'] },
  { id: 'jump', label: 'Jump', keys: ['Space'] },
  { id: 'dodge', label: 'Roll (hold to run)', keys: ['ShiftLeft', 'ShiftRight'] },
  { id: 'swing', label: 'Attack (hold to spin)', keys: ['KeyH', 'Enter', 'NumpadEnter'] },
  { id: 'shield', label: 'Block (hold)', keys: ['KeyJ'] },
  { id: 'bow', label: 'Bow (hold to charge)', keys: ['KeyK'] },
  { id: 'power', label: 'Star Burst (dream power)', keys: ['KeyL'] },
  { id: 'ultimate', label: 'Ultimate move', keys: ['KeyU'] },
  { id: 'lock', label: 'Lock on / release', keys: ['KeyV'] },
  { id: 'cycleTarget', label: 'Next target', keys: ['KeyX'] },
  { id: 'quickPrev', label: 'Previous gear', keys: ['Digit1'] },
  { id: 'quickNext', label: 'Next gear', keys: ['Digit2'] },
  { id: 'eat', label: 'Eat food', keys: ['KeyF'] },
  { id: 'interact', label: 'Talk / open / use', keys: ['KeyT', 'KeyI'] },
  { id: 'weapons', label: 'Gear bag', keys: ['KeyB'] },
  { id: 'camLeft', label: 'Turn camera left', keys: ['KeyQ'] },
  { id: 'camRight', label: 'Turn camera right', keys: ['KeyE'] },
  { id: 'tiltUp', label: 'Tilt camera up', keys: ['KeyR'] },
  { id: 'tiltDown', label: 'Tilt camera down', keys: ['KeyG'] },
  { id: 'camBehind', label: 'Camera behind you', keys: ['KeyC'] },
  { id: 'zoomIn', label: 'Zoom in', keys: ['Equal', 'NumpadAdd'] },
  { id: 'zoomOut', label: 'Zoom out', keys: ['Minus', 'NumpadSubtract'] },
  { id: 'quests', label: 'Show all quests', keys: ['Tab'] },
  { id: 'map', label: 'Map', keys: ['KeyM'] },
  { id: 'suggest', label: 'Suggest a change', keys: ['Slash'] },
  { id: 'customize', label: 'Customize Bobert', keys: ['KeyP'] },
  { id: 'mute', label: 'Sound on / off', keys: ['KeyO'] },
];

// Keys the game itself uses for menus; they can't be given to anything else.
export const RESERVED = new Set(['MetaLeft', 'MetaRight', 'ControlLeft', 'ControlRight', 'AltLeft', 'AltRight', 'Escape', 'Backquote']); // ` = the debug menu (only when running locally)

const NAMES = {
  Space: 'Space',
  Enter: 'Return',
  NumpadEnter: 'Enter',
  NumpadAdd: 'Num +',
  NumpadSubtract: 'Num -',
  ShiftLeft: 'Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'Ctrl',
  ControlRight: 'R-Ctrl',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Minus: '-',
  Equal: '=',
  Comma: ',',
  Period: '.',
  Slash: '/',
  Semicolon: ';',
  Quote: "'",
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  Backquote: '`',
  Tab: 'Tab',
  Backspace: 'Delete',
};

/** A short, friendly name for a key code ('KeyW' -> 'W'). */
export function keyName(code) {
  if (!code) return '?'; // (an action with no key)
  if (NAMES[code]) return NAMES[code];
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}

// Laptop puts combat under the right hand, with no pointer buttons required.
// Classic keeps the old layout alongside separate bindings for the new actions.
export const PRESETS = ['Laptop', 'Classic'];
const CLASSIC = {
  swing: ['Enter', 'NumpadEnter'], interact: ['KeyT'],
  quickPrev: ['BracketLeft'], quickNext: ['BracketRight'],
};
const STORAGE_KEY = 'bobert-controls-layouts';
const LEGACY = 'bobert-controls-v2';

export function bindable(code) {
  return typeof code === 'string' && /^[A-Za-z][A-Za-z0-9]+$/.test(code) &&
    code !== 'Unidentified' && !RESERVED.has(code);
}

/** Reserve saved keys before assigning defaults, including on a pre-v2 profile
 * where the player may already have used a shortcut for one of the new moves. */
export function presetBindings(preset, saved) {
  const bindings = {};
  const taken = new Set();
  const available = keys => keys.filter(k => bindable(k) && !taken.has(k));
  for (const { id } of ACTIONS) {
    if (!Array.isArray(saved?.[id])) continue;
    const keys = available([...new Set(saved[id])]);
    if (keys.length) {
      bindings[id] = keys;
      for (const key of keys) taken.add(key);
    }
  }
  const missing = [];
  for (const action of ACTIONS) {
    if (bindings[action.id]) continue;
    const defaults = preset === 'Classic' && CLASSIC[action.id] || action.keys;
    const keys = available(defaults);
    if (!keys.length) missing.push(action.id);
    else {
      bindings[action.id] = keys;
      for (const key of keys) taken.add(key);
    }
  }
  // Even a customized old layout should leave every new action usable.
  const spare = available([...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'].map(k => (/\d/.test(k) ? 'Digit' : 'Key') + k)
    .concat(['BracketLeft', 'BracketRight', 'Comma', 'Period', 'Semicolon', 'Backslash', 'Quote', 'Minus', 'Equal', 'Slash']));
  for (const id of missing) {
    const code = spare.shift();
    if (!code) return presetBindings(preset); // corrupt settings
    bindings[id] = [code];
  }
  return bindings;
}

export function loadControls() {
  let settings;
  try {
    settings = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!settings) {
      const saved = JSON.parse(localStorage.getItem(LEGACY));
      if (saved) settings = { preset: 'Classic', Classic: saved };
    }
  } catch { /* Private browsing or damaged preferences. */ }
  return {
    preset: PRESETS.includes(settings?.preset) ? settings.preset : 'Laptop',
    sensitivity: [.6, 1, 1.5].includes(settings?.sensitivity) ? settings.sensitivity : 1,
    Laptop: presetBindings('Laptop', settings?.Laptop),
    Classic: presetBindings('Classic', settings?.Classic),
  };
}

export function saveControls(settings) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch { /* Changes still work for this session. */ }
}
