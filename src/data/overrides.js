// Only these values can cross from the private editor to a player's game.
// Apply individual edits over the current release, preserving unrelated updates.
export function applyOverrides(db, edits) {
  for (const file of ['monsters', 'weapons']) {
    for (const [id, key, value] of edits[file]?.stats ?? []) {
      const stat = db[file][id]?.stats?.[key];
      if (stat && typeof stat.value === typeof value) stat.value = value;
    }
  }
  for (const [id, key, value] of edits.dialogue?.words ?? []) {
    if (Object.hasOwn(db.dialogue[id] ?? {}, key)) db.dialogue[id][key] = value;
  }
}
