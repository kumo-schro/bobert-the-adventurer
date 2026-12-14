# Tests

During development, run the tests for the part of the game you're changing. Save the full
`npm run check` for major checkpoints and deployment. Tests check what the player can do and see.
For example, a stronger attack should deal more damage, so tuning its damage in the editor
doesn't require changing the test.

## Quick runs

| Command | What runs |
|---|---|
| `npm run test:quick -- --help` | Show all area names and individual specs. |
| `npm run test:quick -- input saves --list` | List the selected cases without starting Vite or Chromium. |
| `npm run test:quick -- input saves` | Run controls, laptop and saves together. Each spec runs once even when areas overlap. |
| `npm run test:quick -- moves -g "combo timing"` | Run one matching case. The filter is a Playwright regular expression. |
| `npm run test:quick -- simulation` | Check collision, particles and labels in Node without Vite or Chromium. |
| `npm run test:quick` | Run a short smoke check covering simulation, targeting, gear, save/load, weather, art and the arena. |

Pick areas by hand (`input`, `menus`, `combat`, `bosses`, `arena`, `camps`, `travel`, `graphics`, `studio`,
`smoke`) or use exact local spec names from the table below. Both `moves` and `tests/moves.spec.js`
work. Combine the affected specs for a change that crosses systems. If you're unsure where to
start, run smoke and use `--help` to find the relevant specs. Unknown names and filters that
match nothing fail the command.

Quick runs use up to two Playwright workers. Each test keeps its own browser context. Each run
gets its own local port, Vite cache, Ideas file and temporary results. Use `--port 6265` to pin
the port when debugging. File watching and hot reload are off, so rerun after edits. For more
Playwright options or to keep failure artifacts, use `npm test -- tests/moves.spec.js`.

## Check a crossing visually

Use the installed Chromium, Playwright and the game's fixed frame driver. These commands run locally with a fresh browser profile. They never open a player's save.

```bash
node scripts/scenery.mjs --places=dawn,noon,dusk,moon,frost,storm,village
node scripts/scenery.mjs --places=sail,garden
node scripts/scenery.mjs --places=shore --stride=8
```

Open `test-results/scenery/shore.html` beside its PNGs. Play the crossing or drag the slider. The two lines show the height of the camera and Bobert’s feet in blocks. Check the waterline, the first splash and the return to shore. Every 60 Hz step is recorded in `shore.json`, including the view mode and water fade. The stride only changes how many frames are drawn. Use `--stride=1` for every frame, `--software` for the low-power renderer or `--out=/tmp/shore` to keep a capture outside the test results.

For a code change, use `npm run test:quick -- coast v3-crossings` to check jumps, zoom, camera shake and the lift. The broader `travel` group includes those cases, sailing, songs and save stones. For speed measurements use the profiler below. Screenshots wait for the GPU and are unsuitable for timing.

## Coverage

| File | What it checks |
|---|---|
| `start.spec.js` | Start a new adventure as a mage, choose a look and preview gear with keyboard or mouse, watch the intro to the end and arrive home with the first quest. |
| `laptop.spec.js` | Keyboard controls, trackpad jitter, saved layouts, touch button placement, shop navigation, gamepad controls and menu transitions. |
| `v2.spec.js` | Target lock, backsteps, ultimate charge, gear switching, spellbook saves, passing dawn in the arena, Blood Moon nights and Blender placement parity. |
| `v3-combat.spec.js` | Follow timed gear cues, cancel a song, aim past walls, pass a lock to the next attacker, finish ranged Monk tunes and preview poses in the editor. Check the shoulder view on a phone. |
| `v3-encounters.spec.js` | Paired hunters, whirlpool hoops, tangled vines, nightmare runes, the dragon’s dive, the king’s charge, the owl’s missing music, Ward’s shield and boss warnings. |
| `v3-cascade.spec.js` | Follow Julian’s stream, split the water, reload one bloom and verify both the one-time prize and repeatable fountain. |
| `v3-sail.spec.js` | Build and recall the skiff, follow story gates, use touch and a controller, dodge a wake, send a bow wave and brace against an attack. Check that buffs count down at sea and pause on the chart. |
| `v3-crossings.spec.js` | Ride the lift to open water, try to jump immediately and check the return fade covers the first frame. |
| `v3-camps.spec.js` | Play the glass, moor the Minnow, bounce the slime and turn the waterwheel. Check touch, old pickup saves, partial progress and rewards across classes. |
| `v3-land.spec.js`, `v3-sea.spec.js` | Check villagers, footsteps, pinwheels, light and reduced motion. Ride a current, continue a reef song after a save, rescue the ghost ship and sail to the jungle. |
| `v3-travel.spec.js` | Check every stone’s landing, travel between worlds, recover after a knockout, keep the last stone from an older save and cancel a blocked landing. Check the unlock at Finn’s dock. |
| `v3-refrain.spec.js` | Check the prince’s unfinished call, wake each instrument, switch clues and resume a verse after a save. Try Rebound and finish Ward’s duet. |
| `v3-seasons.spec.js` | Carry partial spark credit into the new rituals, try wrong moves and reload the four seasonal puzzles. |
| `v3-encore.spec.js` | Win all three cups, try gifts on a phone, earn trophies, compare records across paths and recover supplies on loss, exit or reload. |
| `character-art.spec.js` | Shared Blender geometry, dye and joint independence, delayed downloads and fallback on a damaged model. |
| `controls.spec.js` | Walk, run, jump, roll, fight, block, charge a bow, swim, sail, recover from a knockout and level up. Interrupt the first music download and check that it retries. Check hit timing during a counter, switches in Performance and a hitch immediately before Pause. Switching windows releases input. Touch covers movement, pinching, recentering, dialogue, held attacks, the quest tracker and menus. |
| `abilities.spec.js` | Shield Bash, Sneak Attack, Divine Smite and Sky Strike. Choose a path, pay to change it and switch class at the Hall of Paths, keeping the right gear. |
| `moves.spec.js` | The path past the windmill, a clear view of Bobert at the cave, the cave map, following the arrow in and out through a fight and a windmill lesson across a reload, weapon editor navigation, bag descriptions, per-weapon combo order and reach across a reload, all three Aurora finishers and their interactions with counters and spells, combo timing, missed finishers, weapon changes, knockdowns and path moves. Weather affects storm gear and survives a reload. Fast shots hit nearby targets, walls stop shots and splash damage leaves piercing and fan attacks intact. |
| `foes.spec.js` | Check retreats on land and in flight, boss recovery, shield contact and reduced knockback in both directions. Dodge a spider's marked attack, exploit its weakness and catch it resting. Check the warnings on a hillside and dodge six different Amberfall attacks, including the panther’s follow-up. The slime boss changes attacks and shows its warning symbol in the second stage. A reward waits until the boss leaves the screen. A knockout clears Clawdia’s warning. The field guide remembers a spider encounter across a reload and responds to keys and taps. |
| `wayfarer.spec.js` | Check the four field camps and their puzzle locations, moonflowers, interrupted rolls, Dream Dash, guardian retries and Ward’s three seals. |
| `constellation.spec.js` | Find and replay all six memories, restore the reward and interrupt the juggling act. |
| `storm-cache.spec.js` | Find the Rain Lily in dry and wet weather, claim a seed and load the save. |
| `frost.spec.js` | Sail both ways, skate, check local snowfall, guide Mira’s flock, save midway through a skating trail, resume from the roost crystal, fight the owl, glide and collect the Aurora gear for every class. |
| `frost-monsters.spec.js` | Dodge and interrupt the Rimehare, shoot the Frostkite down and track The Hush's attack patterns through all three stages. |
| `world.spec.js` | Visit islands and dungeons, check that people and objects stand on the ground and walk away from each arrival point. Snakes face their prey and follow hills after collision handling. Flyers clear hills and round the tower stairs without getting stuck or passing through stone. Zooming out in the Deep keeps the wreck and cliff transparent, shrines fade out of the way and treasure lands on slopes. |
| `coast.spec.js` | Check the guards stay apart, paving has one surface, swimmers wade ashore and eels turn away. Jump from different coasts, back into the shallows and take a hit at the waterline. |
| `streaming.spec.js` | Travel between distant islands, verify landing height and repeatable scenery, and check that old geometry, the dream screen and muted music are released. |
| `rendering.spec.js` | Exercise adaptive graphics, the smaller texture bake and foliage changes when tiles load or leave. |
| `simulation.spec.js` | Check collision cache boundaries, particle reuse and combat labels on a small canvas. |
| `seasons.spec.js` | Sail the seasonal route, reload the puzzles, fight both guardians, hear each class’s prophecy, reforge the Aurora, lose and retry Ward’s fight, then check the credits and saved victory. |
| `story.spec.js` | Four acts cover the story checkpoints, major quests, fights, travel and directions to the next objective. The first boss fight runs with normal player damage. Bram offers the Amber Colossus quest first. |
| `amberfall.spec.js` | Wait until dusk, find a sleeping elder and keep a tracked quest through Night Watch and Continue. Check the wind race prize, crystal travel, respawn, fair lamps and Lantern Charm at dawn. Win a rematch, swim back after a shove and reload at the drum. Check a walk-out and a real loss with wild bats, summons, a parked boat, a Paladin and a Summoner. |
| `dungeons.spec.js` | Follow the arrow through all three dungeons from Ida's quest to the treasure. Save completed rooms, restart a fight after a knockout and check the brazier timer while reading the map. |
| `trail.spec.js` | Follow songbird clues without changing the tracked quest. Gifts persist after loading, songs can replay and the inn trophy plays the whole flock in discovery order. Check the mobile shelf, keyboard focus, saved outdoor display and a clear doorway after sleeping at the inn. |
| `saves.spec.js` | Use Tab and Space to navigate saved games. Save at a crystal and use Continue with a new weapon. Reload a levelled knight, a boat trip, a swim, a solved puzzle, a duel and earlier versions' saves. |
| `editor.spec.js` | Check the debug menu link and open editor tabs. Live edits affect existing and new monsters, the equipped weapon and arrows. Turn Gloopus’s splitting off and back on during the fight. Ideas save as you type and reflect changes from the command line. The test uses a separate Ideas file. |
| `arena-pace.spec.js` | Follow a boss warning through pause and recovery. Replay against the best time, save a slower round without losing the record, load an older record and check that retries preserve Yore shortcuts. |
| `editor-review.spec.js` | Review a dialogue draft, try placeholders, check changed verdicts and carry feedback into Ideas. Reopen an exact frame, inspect scenery and try draft stats at the windmill without touching story saves. |
| `model-stage.spec.js`, `editor-boss.spec.js` | Pose every supported model, scrub moves forward and backward, check warnings and hit areas against draft timings, and release previews on navigation. |
| `practice.spec.js` | Search the debug menu, preserve class and start a discovery, boss, Echo rematch, skating trail and Moon Grove puzzle. Follow the practice compass to the split log and the moving goal on the ghost ship. |
| `editor-live.spec.js` | Check the anonymous form and the password gate. The built editor runs against the real API handler with isolated storage to test approvals, rejections, delayed saves and changes in the game. A production practice tab requires an unlocked opener and returns to the unlock screen when that session ends. The website check only reads from the live API. |
| `live.spec.js` | On the production build or real website, start a warrior adventure, skip the intro, follow the arrow and start the merchant's quest with clicks and keys. |

## Full checks and deployment

- `npm test -- --list` lists the local cases without launching a browser.
- `npm test` runs the full local suite in headless Chromium and Node. The production check runs separately.
- `npm run check` builds, runs the full local suite and runs the live tests on the fresh production build.
- `npm run ship` runs `scripts/ship.sh` on main with the game committed. It checks, pushes, deploys and tests the website, rolling back if the website test fails.
- `npm run check:live` runs the live tests on the real website.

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
For a longer trip try `npm run profile -- --places=village,road,jungle,amberfall,frost,spring,summer,tulane,fire,dream,deep,mine --frames=300 --out=/tmp/bobert.json`.
The `road` stop runs up the beach road on Amberfall to exercise streaming. Add `fight` for the
Viniac in its jungle clearing or `roost` for The Hush. Each fights back as Bobert fires the bow.
Check `healthLost` to confirm that hits landed during the timed frames. Use `--shots=/tmp/bobert`
to keep a picture at each stop. `--cpu` records a DevTools CPU profile of loading and each stop next to the JSON.
The `hitches` list splits any frame over 50 ms into update and draw submission time and shows
how many shader programs were added. It lets you match a spike to the frame in the CPU profile.
Profiling itself adds overhead, so leave it off when comparing timings.

To approximate a slower CPU, add `--throttle=4 --scale=1 --query=quality=Smooth`. The GPU and
network are still those of the host. With `--memory`, the script requests garbage collection
outside the timed intervals, then reports the JavaScript heap and array backing storage in MB.
GPU allocations, decoded audio and the rest of the browser can use additional memory.

To compare a change against a local copy of the previous version, point `--root` at
that copy with its dependencies installed. Use a scene both versions support. This
example isolates the first visit to the jungle fight in each run.

```bash
npm run profile -- --places=fight --frames=300 --root=../before --out=/tmp/before.json
npm run profile -- --places=fight --frames=300 --out=/tmp/after.json
```

Compare the same machine, renderer, scenes, frame count, and drawing resolution. The default is
1280 × 800 at scale 1.5. The automated tour holds the resolution steady, so
Auto cannot hide a slowdown by lowering detail mid-run. Use `--scale=1` for a standard-density screen or `--software` to reproduce
the test renderer. Check the printed renderer and foliage flag. Graphics drivers cache shaders, so
compare first runs and warmed runs separately. `readyMs` includes the dev server, imports and world
creation. `firstDrawMs` also waits for textures and a completed GPU draw. Arrival includes the first
draw after travel. Frame times include display pacing. Slow frames, 95th percentile times, calls and
triangles still reveal changes when FPS hits the refresh limit. Update and submission are CPU times,
excluding GPU time. `settleWorstMs` covers the first 24 frames after arriving. Add `--details`
for a separate, untimed frame that breaks down draws, shadows and triangles per entity type.
Use `--query=quality=Smooth` to measure a particular graphics setting. These are diagnostics,
so the test suite has no machine-specific FPS threshold.

**Pause → Performance** shows the last 240 real frame intervals of play, including the interval
ending when you opened the menu. It ignores menu time. Each bar shows the slowest frame in its group.
The panel reports average FPS, the 95th percentile frame time, frames over 50 ms, peak input lag
and time from navigation to first frame submission. Input lag runs from a key, pointer or wheel
event to the end of drawing that frame. It excludes display scanout. A dash means no recent input.

**Frame meter** cycles through Off, FPS and Details. `?stats` starts with Details. Live FPS and CPU
update and draw times cover the last second of play. The other timings use the same history as the
panel. Details also shows resolution, draw calls and triangles. On small screens it shows FPS and
peak input lag to leave the controls clear.

In Pause, Graphics cycles through Auto (respond to sustained slowdowns), Smooth (reduce pixels and
grass distance) and Full (keep high detail). The setting is local to this device.
