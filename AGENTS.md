# Notes for coding agents

Bobert the Adventurer is a voxel adventure game for kids, built with Vite, Three.js and plain JavaScript. Run it with `npm run dev`.

## Files the owner writes

- **Ideas** (`ideas.json`, typed into the editor's **Ideas** tab) are the owner's **new requests**. They add them whenever they like, even while you're busy with something else. "Build the ideas" means build every idea that's waiting: `node scripts/ideas.mjs` lists them (an answered question comes back as waiting, with the owner's answer). Change ideas only with that script, never by editing `ideas.json` (the script saves one small change at a time, so nobody's ideas get lost):
  - `node scripts/ideas.mjs start <id>` when you start on one;
  - `node scripts/ideas.mjs done <id> "<what changed>"` once it's built and checked: say what you did in plain words, with old → new numbers;
  - `node scripts/ideas.mjs ask <id> "<question>"` if you can't build it without the owner's answer (then carry on with the others).
  - Leave ideas marked "later" alone. Once an idea is built, also copy it word for word to the end of `history.md`.
- **`theme.md`** is the old way of asking. If it has lines under "New requests", build them too, but don't edit `theme.md` yourself (the owner may have it open). Lines already in `history.md` are done.
- **`history.md`** is the record of everything asked for so far. It's history, not rules: nothing in it is locked in. Newer requests, `story.md` and the game database (`src/data/`) win over it, and you can change or remove anything it describes when that makes the game better.
- **`story.md`** is the story outline, and describes the game as it is now. "Update the game from story.md" means build whatever changed in it. Keep it up to date when the game changes.
- **The game database** (`src/data/`) holds every monster's stats (`monsters.json`), everything characters say (`dialogue.json`, with who says it and when) and a card for every character (`characters.json`: role, personality, backstory). The owner edits it with the editor: `npm run dev`, then open `/editor.html` (saves go straight into the running game). See `src/data/db.js` for how code reads it.
  - **Monster numbers come from `monsters.json`**, never from literals in code: read them with `monsterStats(id)` at the moment they're used, so editor saves apply straight away. Each monster's `notes` field is the owner's (personality, ideas): if a note asks for a change, build it, then add "Done: …" with the old and new numbers. If a change needs a stat a monster doesn't have yet, add it to the monster's `stats` (with a `label`, and `help` when it isn't obvious) and read it in code.
  - **Every word a character says comes from `dialogue.json`** (through `src/story.js` or `lines()` / `text()`). New dialogue gets a new entry with `speaker`, `kind`, `place` and a `when` that says exactly when it shows up. Write it in the voice of the speaker's card in `characters.json`, and give every new character a card.
  - Edit the JSON files with the same formatting the editor uses (`JSON.stringify(data, null, 2)` plus a newline), so diffs stay small. The owner may have the editor open: if a file changed since you read it, read it again before writing.

## Rules

- Never say "hearts" in game text (dialogue, toasts, menus). Say "health" or "hits" instead.
- Health and damage are counted in **thirds of a heart**: 3 health is one heart on screen, and a 1-damage hit takes a third of a heart. Every health, damage and heal number (in `config.js`, `monsters.json` and code) uses that unit. Text that tells the player an amount of health says it in hearts' worth (`healthText()`: 3 → "1", 4 → "1⅓"), with the word "health".
- Background music is LilyPond scores in `music/scores/`, built into `public/music/` and `src/core/musicTracks.js` by `music/tools/build.py` (setup and style guide in `music/README.md`). Rebuild after changing a score, and commit the score with its built `.m4a`.
- Most tweakable numbers are in `src/config.js`; monsters' numbers are in `src/data/monsters.json`. Monster attack timers go through `attackTime()` in `src/entities/Monster.js` (the JSON holds the time before that speed-up; such stats have `"timer": true`).
- Every island's hills come from a `Heightfield` (`src/world/terrain.js`). Anything that stands on the ground should use `game.heightAt(x, z)` (or the island's field), not y = 0. Places that need flat ground (buildings, roads, arenas, puzzles) keep it flat with `keepFlat`/`game.reservedAreas`.
- Things placed on or near an island (people, chests, arenas) take their spot from that island (its center, `arrive` and so on), not from copied numbers, so they move with it when it changes.
- Art explorations live in `art/` (in git), but Codex and Blender logs (`art/logs/`, `art/bobert/logs/`: they contain local file paths) and `.env*` files stay out of git.
- The `art/psychedelic-garden` branch must never be deployed to Vercel.

## Testing and shipping

`npm test` plays the game in a headless browser (about 2 minutes): see `tests/README.md`. It checks the core works (controls, every class and path ability, every island, the whole story, saving and loading), not exact numbers, so tuning stats never breaks it.

- **Done means green.** Run `npm run check` (build, tests, then the production build) before calling a change done.
- **Then ship it.** After a major update (new features, ideas or `story.md` lines, a round of fixes), once `npm run check` is green: commit, then `npm run ship`. It refuses anything but main, and anything that goes into the game (`src`, `public`...) that isn't committed, since Vercel uploads the folder as it is. Then it runs `npm run check`, pushes, deploys, and checks the real website, rolling back if that fails (say so if it did). Never deploy when anything is red or half built. Stage only your own files: other agents may be working in worktrees (like the music).
- **Every bug you fix gets a test that would have caught it**, if it's about how the game plays (not a number). Prefer adding to an existing test, and drive the game the way a player would (`game.test`: `press`, `walkTo`, `fight`, `playQuest`, `pick`...; real clicks on menus), not by setting values the player can't. Tests check that things work, never exact numbers (a monster's health, how much damage): "it hit", "it did more", "it went back to normal".
- **A test that never failed proves nothing.** When adding a check, break the game on purpose once (comment out the line it guards) and see it go red.
- **Saves:** never change what saved data means without teaching `migrate()` in `src/saves.js`. The old saves in `tests/saves/` must keep loading the same.
- **Before calling a feature done, think through:** saving and loading in the middle of it; the boat, swimming, the dream, the Deep and every island (not just home); every attack (sword, arrows, Sky Strike, spells, Shield Bash) and every class and path, including switching; bosses, and monsters that are already fighting; being interrupted (a roll, a hit, being knocked out, a menu or level-up opening); where the quest arrow points; touch controls.
- **For a big feature, get an independent review** (a delegate) before shipping.
