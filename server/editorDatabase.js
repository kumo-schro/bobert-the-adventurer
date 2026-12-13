import { createHash } from 'node:crypto';
import monsters from '../src/data/monsters.json' with { type: 'json' };
import weapons from '../src/data/weapons.json' with { type: 'json' };
import dialogue from '../src/data/dialogue.json' with { type: 'json' };
import characters from '../src/data/characters.json' with { type: 'json' };
import { applyOverrides } from '../src/data/overrides.js';

export const release = { monsters, weapons, dialogue, characters };
const hash = (data) => createHash('sha256').update(JSON.stringify(data)).digest('hex');

export function playerEdits(edits) {
  return {
    monsters: { stats: edits.monsters?.stats },
    weapons: { stats: edits.weapons?.stats },
    dialogue: { words: edits.dialogue?.words },
  };
}

export function editorFiles(edits) {
  const db = structuredClone(release);
  applyOverrides(db, edits);
  for (const file of ['monsters', 'dialogue']) {
    const key = file === 'monsters' ? 'notes' : 'when';
    for (const [id, value] of edits[file]?.notes ?? []) if (db[file][id]) db[file][id][key] = value;
  }
  for (const [name, card] of edits.characters ?? []) {
    if (card === null) delete db.characters[name];
    else db.characters[name] = { ...db.characters[name], ...card };
  }
  return Object.fromEntries(Object.entries(db).map(([file, data]) =>
    [file, { data, committed: release[file], version: hash(data) }]));
}

// Reconstruct changes from editable fields only. Never let a partial upload remove
// game entries, change the stat types or send editor metadata to players.
export function saveFile(edits, file, { data, base }) {
  const current = editorFiles(edits)[file];
  if (base !== current.version) return { status: 409, body: current };
  const original = release[file];
  const patch = { notes: [], stats: [], words: [] };
  if (file === 'characters') {
    edits.characters = [...new Set([...Object.keys(original), ...Object.keys(data)])]
      .filter((key) => JSON.stringify(data[key]) !== JSON.stringify(original[key]))
      .map((key) => {
        const card = data[key];
        const fields = card && Object.entries(card).filter(([field, value]) => original[key]?.[field] !== value);
        return [key, card ? Object.fromEntries(fields) : null];
      });
  } else {
    for (const [id, item] of Object.entries(original)) {
      const next = data[id];
      if (file === 'dialogue') {
        const key = item.lines ? 'lines' : 'text';
        if (JSON.stringify(next?.[key]) !== JSON.stringify(item[key])) patch.words.push([id, key, next?.[key]]);
        if (item.when !== next?.when) patch.notes.push([id, next?.when]);
      } else {
        if (item.notes !== next?.notes) patch.notes.push([id, next?.notes]);
        for (const [key, stat] of Object.entries(item.stats)) {
          const value = next?.stats?.[key]?.value;
          if (value !== stat.value) patch.stats.push([id, key, value]);
        }
      }
    }
    edits[file] = patch;
  }
  const saved = editorFiles(edits)[file];
  if (saved.version !== hash(data) ||
      patch.words.some(([, key, v]) => key === 'text' ? typeof v !== 'string' :
        !Array.isArray(v) || !v.length || v.some(line => typeof line !== 'string')) ||
      patch.notes.some(([, v]) => typeof v !== 'string') ||
      (file === 'characters' && Object.entries(data).some(([name, card]) =>
        name in Object.prototype || !card || typeof card !== 'object' || Array.isArray(card) ||
        Object.values(card).some(value => typeof value !== 'string')))) {
    throw new TypeError('Invalid database change.');
  }
  return { status: 200, body: { version: saved.version } };
}
