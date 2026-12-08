# Notes for coding agents

Bobert the Adventurer is a voxel adventure game for kids, built with Vite, Three.js and plain JavaScript. Run it with `npm run dev`.

## Files the owner writes

- **`theme.md`** holds the owner's **new requests**. Build the lines under "New requests". Don't edit `theme.md` yourself (the owner's editor may have it open, and writing it at the same time has lost lines before): once lines are built and checked, copy them word for word to the end of `history.md`. Lines already in `history.md` are done. Only take lines out of `theme.md` when the owner asks you to tidy it.
- **`history.md`** is the record of everything asked for so far. It's history, not rules: nothing in it is locked in. Newer requests, `story.md` and `monsters.md` win over it, and you can change or remove anything it describes when that makes the game better.
- **`story.md`** is the story outline, and describes the game as it is now. "Update the game from story.md" means build whatever changed in it. Keep it up to date when the game changes.
- **`monsters.md`** lists every monster's stats, with where each one lives in the code. When asked to update the monsters from it:
  1. Compare each value with the code. Where they differ, `monsters.md` is right: change the code to match.
  2. Build each note under a monster's **Notes**. Then replace the note with "Done: " and a short description of what changed, with the old and new numbers (for example "Done: knockback 7 → 4").
  3. If a note needs a stat the table doesn't have yet (like per-monster knockback), add it to the code and to that monster's table.

  Whenever you change a monster's stats for any other reason, update `monsters.md` to match.

## Rules

- Never say "hearts" in game text (dialogue, toasts, menus). Say "health" or "hits" instead.
- Background music is LilyPond scores in `music/scores/`, built into `public/music/` and `src/core/musicTracks.js` by `music/tools/build.py` (setup and style guide in `music/README.md`). Rebuild after changing a score, and commit the score with its built `.m4a`.
- Most tweakable numbers are in `src/config.js`. Monster attack timers go through `attackTime()` in `src/entities/Monster.js`.
- Every island's hills come from a `Heightfield` (`src/world/terrain.js`). Anything that stands on the ground should use `game.heightAt(x, z)` (or the island's field), not y = 0. Places that need flat ground (buildings, roads, arenas, puzzles) keep it flat with `keepFlat`/`game.reservedAreas`.
- Things placed on or near an island (people, chests, arenas) take their spot from that island (its center, `arrive` and so on), not from copied numbers, so they move with it when it changes.
- Art explorations live in `art/` (in git), but Codex and Blender logs (`art/logs/`, `art/bobert/logs/`: they contain local file paths) and `.env*` files stay out of git.
- The `art/psychedelic-garden` branch must never be deployed to Vercel.

## Testing and shipping

`npm test` plays the game in a headless browser (about 2 minutes): see `tests/README.md`. It checks the core works (controls, every class and path ability, every island, the whole story, saving and loading), not exact numbers, so tuning stats never breaks it.

- **Done means green.** Run `npm run check` (build, tests, then the production build) before calling a change done.
- **Then ship it.** After a major update (new features, `theme.md` or `story.md` lines, a round of fixes), once `npm run check` is green: commit, then `npm run ship`. It refuses anything but main, and anything that goes into the game (`src`, `public`...) that isn't committed, since Vercel uploads the folder as it is. Then it runs `npm run check`, pushes, deploys, and checks the real website, rolling back if that fails (say so if it did). Never deploy when anything is red or half built. Stage only your own files: other agents may be working in worktrees (like the music).
- **Every bug you fix gets a test that would have caught it**, if it's about how the game plays (not a number). Prefer adding to an existing test, and drive the game the way a player would (`game.test`: `press`, `walkTo`, `fight`, `playQuest`, `pick`...; real clicks on menus), not by setting values the player can't. Tests check that things work, never exact numbers (a monster's health, how much damage): "it hit", "it did more", "it went back to normal".
- **A test that never failed proves nothing.** When adding a check, break the game on purpose once (comment out the line it guards) and see it go red.
- **Saves:** never change what saved data means without teaching `migrate()` in `src/saves.js`. The old saves in `tests/saves/` must keep loading the same.
- **Before calling a feature done, think through:** saving and loading in the middle of it; the boat, swimming, the dream, the Deep and every island (not just home); every attack (sword, arrows, Sky Strike, spells, Shield Bash) and every class and path, including switching; bosses, and monsters that are already fighting; being interrupted (a roll, a hit, being knocked out, a menu or level-up opening); where the quest arrow points; touch controls.
- **For a big feature, get an independent review** (a delegate) before shipping.
