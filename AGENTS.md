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
- Most tweakable numbers are in `src/config.js`. Monster attack timers go through `attackTime()` in `src/entities/Monster.js`.
- Every island's hills come from a `Heightfield` (`src/world/terrain.js`). Anything that stands on the ground should use `game.heightAt(x, z)` (or the island's field), not y = 0. Places that need flat ground (buildings, roads, arenas, puzzles) keep it flat with `keepFlat`/`game.reservedAreas`.
- When you've built new lines from `theme.md` or `story.md` and checked them, commit, push and deploy them to the live site, so updates go to the website. Otherwise, don't commit, push or deploy unless asked. Art explorations live in `art/` (in git), but Codex and Blender logs (`art/logs/`, `art/bobert/logs/`: they contain local file paths) and `.env*` files stay out of git.
- The `art/psychedelic-garden` branch must never be deployed to Vercel.
- Deploy to production with `npx vercel@latest deploy --prod --yes`. Pushing to GitHub doesn't deploy.
