# Notes for coding agents

Bobert the Adventurer is a voxel adventure game for kids, built with Vite, Three.js and plain JavaScript. Run it with `npm run dev`.

## Files the owner writes

- **`theme.md`** holds the owner's **new requests**. Build the lines under "New requests". Don't edit `theme.md` yourself (the owner's editor may have it open, and writing it at the same time has lost lines before): once lines are built and checked, copy them word for word to the end of `history.md`. Lines already in `history.md` are done. Only take lines out of `theme.md` when the owner asks you to tidy it.
- **`history.md`** is the record of everything asked for so far. It's history, not rules: nothing in it is locked in. Newer requests, `story.md` and the game database (`src/data/`) win over it, and you can change or remove anything it describes when that makes the game better.
- **`story.md`** is the story outline, and describes the game as it is now. "Update the game from story.md" means build whatever changed in it. Keep it up to date when the game changes.
- **The game database** (`src/data/`) holds every monster's stats (`monsters.json`), everything characters say (`dialogue.json`, with who says it and when) and a card for every character (`characters.json`: role, personality, backstory). The owner edits it with the editor: `npm run dev`, then open `/editor.html` (saves go straight into the running game). See `src/data/db.js` for how code reads it.
  - **Monster numbers come from `monsters.json`**, never from literals in code: read them with `monsterStats(id)` at the moment they're used, so editor saves apply straight away. Each monster's `notes` field is the owner's (personality, ideas): if a note asks for a change, build it, then add "Done: …" with the old and new numbers. If a change needs a stat a monster doesn't have yet, add it to the monster's `stats` (with a `label`, and `help` when it isn't obvious) and read it in code.
  - **Every word a character says comes from `dialogue.json`** (through `src/story.js` or `lines()` / `text()`). New dialogue gets a new entry with `speaker`, `kind`, `place` and a `when` that says exactly when it shows up. Write it in the voice of the speaker's card in `characters.json`, and give every new character a card.
  - Edit the JSON files with the same formatting the editor uses (`JSON.stringify(data, null, 2)` plus a newline), so diffs stay small. The owner may have the editor open: if a file changed since you read it, read it again before writing.

## Rules

- Never say "hearts" in game text (dialogue, toasts, menus). Say "health" or "hits" instead.
- Most tweakable numbers are in `src/config.js`; monsters' numbers are in `src/data/monsters.json`. Monster attack timers go through `attackTime()` in `src/entities/Monster.js` (the JSON holds the time before that speed-up; such stats have `"timer": true`).
- Every island's hills come from a `Heightfield` (`src/world/terrain.js`). Anything that stands on the ground should use `game.heightAt(x, z)` (or the island's field), not y = 0. Places that need flat ground (buildings, roads, arenas, puzzles) keep it flat with `keepFlat`/`game.reservedAreas`.
- When you've built new lines from `theme.md` or `story.md` and checked them, commit, push and deploy them to the live site, so updates go to the website. Otherwise, don't commit, push or deploy unless asked. Art explorations live in `art/` (in git), but Codex and Blender logs (`art/logs/`, `art/bobert/logs/`: they contain local file paths) and `.env*` files stay out of git.
- The `art/psychedelic-garden` branch must never be deployed to Vercel.
- Deploy to production with `npx vercel@latest deploy --prod --yes`. Pushing to GitHub doesn't deploy.
