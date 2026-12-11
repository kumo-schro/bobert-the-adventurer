# Tests

`npm test` plays the game in a headless browser and checks that its core works: about 30 tests,
around 2 minutes. They're meant to give confidence that a change didn't break the game, not to
pin down numbers: they never check a monster's health or a price, so tuning the game doesn't break
them.

| File | What it checks |
|---|---|
| `start.spec.js` | A brand new adventure: title screen, class, look, the intro, then home with the first quest (and everything at home stands on the ground). |
| `controls.spec.js` | Walking, running, jumping and rolling over hills; every class's attack; blocking; the bow; swimming; the boat; being knocked out; levelling up; the touch controls on a phone. |
| `abilities.spec.js` | The paths' special abilities (Shield Bash, Sneak Attack, Divine Smite, Sky Strike), and choosing and changing path and class at the Hall of Paths. |
| `world.spec.js` | On every island (checking you really got there), everything stands on the ground (people on land, nothing sunk into a hill or floating), nothing's position is broken, and you can walk off from where you arrive. Flyers go over hills. |
| `story.spec.js` | The whole story, in four acts: every checkpoint starts cleanly with somewhere to go, every big chapter is played through to the end (the first boss without god mode), the arrow's way to other places (a cave, a dock, a portal) takes you on, and after each chapter there's something to do next. |
| `dungeons.spec.js` | Amberfall's three dungeons, each played through from Ida's quest to the treasure with the real controls (fights, pushing blocks, lighting braziers, turning mirrors) following the arrow; saving in one keeps the rooms done; knocked out in a fight starts it over; a brazier goes out if you're slow. |
| `saves.spec.js` | Saving at a crystal and Continue on the title screen (with a new weapon in hand); saving and loading gives back the same game (in the boat, swimming, mid-quest, mid-duel); saves from older versions still load the same (`tests/saves/`). |
| `editor.spec.js` | The game database and its editor: a monster number changed in the database reaches monsters already out (and new ones); every page of the editor opens; ideas typed into the Ideas tab are saved at once and keep up with changes from the command line (while testing they go to `test-results/ideas.json`, not the owner's). |
| `live.spec.js` | The production build (or the real website), with real clicks and keys: it loads, a new adventure starts, and you can walk to the merchant (following the quest arrow) and start his quest. |

## Commands

- `npm test`: everything above but the website check, against the game running locally.
- `npm run check`: build, `npm test`, then `live.spec.js` on the fresh production build. Run it before calling a change done.
- `npm run ship`: the way to deploy (`scripts/ship.sh`). Only from main, only with everything that goes into the game committed; then `npm run check`, push, deploy, and `npm run check:live` on the real website (rolling back if it fails).
- `npm run check:live`: `live.spec.js` on the real website.
- `npx playwright test story -g "act 2"`: just one test.

## How they drive the game

Locally (`npm run dev`), the game has a test driver at `game.test` (`src/testing/TestDriver.js`),
handy from the browser console too. With `?test` in the URL, time stands still: it only moves
when a test calls `game.test.step(seconds)`, in fixed frames, and `Math.random` is seeded, so every
run plays out the same. Tests use it like a player would:

- `press('swing')`, `hold('forward')`, `walkTo(x, z)`, `talkTo('Merchant')`, `fight(monster)`,
  `playQuest(quest)` (does whatever the quest's line asks until it's done, following the arrow's
  way to other places), `pick('knight')` (in the class picker), `closeMenus()`.
- Keys go through real keyboard events, and menus are clicked (`page.locator(...).click()` for
  menus that listen for the mouse), so a test also checks the game is listening.
- Checks: `offGround()`, `brokenPositions()`, `watchGround()`, `whatNext()`, `snapshot()`, `render()`.

Every test fails on an error in the game (an exception, a console error, or one of its files not
loading). Each copy of the game (a worktree) tests on its own port, so test runs never mix.

Story checkpoints (`src/checkpoints.js`) are the quick way to any point in the story:
`openGame(page, { checkpoint: 'velizar', cls: 'monk' })`.

## Old saves

`tests/saves/*.json` are saves made by earlier versions of the game, with what they looked like
when loaded then. Never change them: if a change to the game makes one load differently, teach
`migrate()` in `src/saves.js` instead (or, if the difference is on purpose, say so in the commit).
To add a new one (after a big change to what's saved): add it to `MAKE` in `saves.spec.js`, then
`MAKE_SAVES=1 npx playwright test saves -g make`.

## Measuring performance

Run `npm run profile` to tour the village, jungle, Amberfall and dream in a fresh Chromium profile.
The script starts its own local Vite server, orbits the camera once per stop and prints timings.
For a longer trip try `npm run profile -- --places=village,road,jungle,amberfall,tulane,fire,dream,deep,mine --frames=300 --out=/tmp/bobert.json`.
The road stop runs up the beach road on Amberfall to exercise streaming. Use `--shots=/tmp/bobert`
to keep a picture at each stop. `--cpu` records a DevTools CPU profile of loading next to the JSON.
Profiling itself adds overhead, so leave it off when comparing timings.

Compare the same machine, renderer, scenes, frame count, and drawing resolution. The default is
1280 × 800 at scale 1.5. Use `--scale=1` for a standard-density screen or `--software` to reproduce
the test renderer. Check the printed renderer and foliage flag. Graphics drivers cache shaders, so
compare first runs and warmed runs separately. `readyMs` includes the dev server, imports and world
creation. `firstDrawMs` also waits for textures and a completed GPU draw. Arrival includes the first
draw after travel. Frame times include display pacing. Slow frames, 95th percentile times, calls and
triangles still reveal changes when FPS hits the refresh limit. Update and submission are CPU times,
excluding GPU time. `settleWorstMs` covers the first 24 frames after arriving. Add `--details`
for a separate, untimed frame that breaks down draws, shadows and triangles per entity type.
Use `--query=quality=Smooth` to measure a particular graphics setting. These are diagnostics,
so the test suite has no machine-specific FPS threshold.

For a live reading, open the game with `?stats`. The overlay reports real frame intervals, 95th
percentile, frames over 50 ms, CPU work, the largest recent time from a key or pointer event to
submitting its frame, resolution, draw calls and triangles. Display scanout follows submission.
In Pause, Graphics cycles through Auto (respond to sustained slowdowns), Smooth (reduce pixels and
grass distance) and Full (keep high detail). The setting is local to this device.
