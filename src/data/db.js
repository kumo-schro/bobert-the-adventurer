// The game database: monster stats, everything characters say, and who the characters are.
// It lives in the JSON files next to this one. Edit them with the editor (`npm run dev`, then open
// /editor.html): press Save and the running game picks the changes up straight away.
//
//   weapons.json     weapon, spell book, technique and bow stats
//   monsters.json    every monster's numbers (health, damage, speed...) and notes
//   dialogue.json    every line a character says, who says it and when
//   characters.json  every character's personality and backstory (the game doesn't use these:
//                    they're there to keep characters consistent when new lines are written)
//
// How code reads it:
//
//   const S = monsterStats('spider');   // once, at the top of a file
//   S.speed                             // whenever it's needed: always the latest value
//
//   lines('quest.gems.offer')           // an array of pages (the same array stays up to date)
//   text('quest.gems.title')            // a single string (read it when it's needed)
//   fill(lines('intro.narration'), { weapon: 'sword' })   // swaps {weapon} for 'sword'
//
// When a JSON file changes while the game runs (`npm run dev`), its new contents are copied into the
// objects the game already holds (so arrays and objects handed out earlier stay current), and a
// 'gamedata' event fires on window (main.js uses it to update monsters that are already out).

import { applyOverrides } from './overrides.js';
import weapons from './weapons.json';
import monsters from './monsters.json';
import dialogue from './dialogue.json';
import characters from './characters.json';

export const DB = { monsters, weapons, dialogue, characters };

// A practice tab asks its own editor for a snapshot before config reads the
// numbers. The same-origin check is enforced by the browser. A copied URL,
// an unrelated opener or a locked editor cannot restore the practice session.
function practiceDraft() {
  if (typeof window === 'undefined') return;
  const scene = new URLSearchParams(location.search).get('practice');
  if (!scene || location.pathname.endsWith('/editor.html')) return;
  try { return structuredClone(window.opener?.bobertPractice?.(window, scene)); }
  catch { return; } // opener closed or on another origin
}

const draft = practiceDraft();
export const editorPractice = !!draft;

// Read before config and story modules capture their initial values. A missing
// connection or a static preview still leaves the entire bundled game playable.
if (draft) applyOverrides(DB, draft);
else if (import.meta.env.PROD && !location.pathname.endsWith('/editor.html')) {
  try {
    const response = await fetch('/api/editor?view=game', { signal: AbortSignal.timeout(5000) });
    if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
      applyOverrides(DB, await response.json());
    }
  } catch { /* use the release defaults */ }
}

const statProxies = new Map();
// Instances of one family (slimes, golems, ...) share a class. Use the
// database key to distinguish them, including local and boss variants.
const monsterIds = new WeakMap();
export const monsterId = (stats) => monsterIds.get(stats);

/**
 * A monster's stats by id (a key in monsters.json). Reading a stat always gives the latest value;
 * reading one that isn't in monsters.json throws, so typos show up straight away.
 */
export function monsterStats(id) {
  if (!DB.monsters[id]) throw new Error(`No monster "${id}" in src/data/monsters.json`);
  if (!statProxies.has(id)) {
    statProxies.set(
      id,
      new Proxy(
        {},
        {
          get(_, key) {
            if (typeof key !== 'string') return undefined;
            const stat = DB.monsters[id]?.stats?.[key];
            if (!stat) throw new Error(`No stat "${key}" for monster "${id}" in src/data/monsters.json`);
            return stat.value;
          },
          has: (_, key) => key in (DB.monsters[id]?.stats ?? {}),
          ownKeys: () => Object.keys(DB.monsters[id]?.stats ?? {}),
          getOwnPropertyDescriptor: (_, key) => ({ enumerable: true, configurable: true, value: DB.monsters[id]?.stats?.[key]?.value }),
        },
      ),
    );
    monsterIds.set(statProxies.get(id), id);
  }
  return statProxies.get(id);
}

/** Combine the model and unlock rules from config.js with numbers the editor can change live.
 * Keep one object per weapon so the bag can tell which one is equipped by identity. */
export function weapon(def) {
  const { name, stats } = DB.weapons[def.id];
  def.name = name;
  for (const [key, stat] of Object.entries(stats)) {
    Object.defineProperty(def, key, { enumerable: true, get: () => stat.value });
  }
  if (stats.burnRadius) Object.defineProperty(def, 'burn', { get: () => [def.burnRadius, def.burnDamage] });
  return def;
}

function entry(id) {
  const e = DB.dialogue[id];
  if (!e) throw new Error(`No dialogue "${id}" in src/data/dialogue.json`);
  return e;
}

/** The pages of a piece of dialogue (an array; it's kept up to date when the file changes). */
export function lines(id) {
  const e = entry(id);
  if (!Array.isArray(e.lines)) throw new Error(`Dialogue "${id}" is a single text: use text()`);
  return e.lines;
}

/** A single piece of text (a quest title, a shop greeting, a message). */
export function text(id) {
  const e = entry(id);
  if (typeof e.text !== 'string') throw new Error(`Dialogue "${id}" has pages: use lines()`);
  return e.text;
}

/** Swap {name} placeholders for values: fill('Hi {who}!', { who: 'Pip' }). Works on a string or an array of them. */
export function fill(value, values) {
  if (Array.isArray(value)) return value.map((v) => fill(v, values));
  return value.replace(/\{(\w+)\}/g, (match, key) => (key in values ? String(values[key]) : match));
}

/** A character's card from characters.json (or undefined). */
export const character = (name) => DB.characters[name];

/** Copy `source` into `target` in place, so anything holding `target` (or anything inside it) sees the new values. */
function syncInPlace(target, source) {
  if (Array.isArray(target)) {
    target.length = source.length;
    source.forEach((value, i) => (target[i] = merged(target[i], value)));
    return;
  }
  for (const key of Object.keys(target)) if (!(key in source)) delete target[key];
  for (const [key, value] of Object.entries(source)) target[key] = merged(target[key], value);
}

function merged(old, value) {
  const sameKind = old && value && typeof old === 'object' && typeof value === 'object' && Array.isArray(old) === Array.isArray(value);
  if (!sameKind) return value;
  syncInPlace(old, value);
  return old;
}

if (import.meta.hot) {
  import.meta.hot.accept(['./monsters.json', './dialogue.json', './characters.json', './weapons.json'], ([m, d, c, w]) => {
    const changed = [];
    if (w) syncInPlace(DB.weapons, w.default), changed.push('weapons');
    if (m) syncInPlace(DB.monsters, m.default), changed.push('monsters');
    if (d) syncInPlace(DB.dialogue, d.default), changed.push('dialogue');
    if (c) syncInPlace(DB.characters, c.default), changed.push('characters');
    window.dispatchEvent(new CustomEvent('gamedata', { detail: { changed } }));
  });
}
