# Bobert the Adventurer

An island adventure with Blender characters and voxel terrain, built with [Three.js](https://threejs.org) and [Vite](https://vite.dev).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build into dist/
npm run test:quick -- travel   # focused checks for sailing, crossings and recovery
npm test         # play-tests the game in a headless browser (see tests/README.md)
npm run check    # build + tests + a check of the production build (run before deploying)
```

## Playing

The default **Laptop** layout works entirely from the keyboard. Open **Pause → Controls** to adjust the trackpad sensitivity, change keys or switch to **Classic**. Players with saved custom keys keep them in Classic. Each layout remembers its own settings.

- Walk or swim with **WASD** or the arrow keys. Jump with **Space**. Tap **Shift** to roll, or hold it to run. Hold run on the blue ice in Frostreach to skate.
- Press **H** or **Enter**, or tap the trackpad, to attack. Tap again to chain moves. For a different second move, pause after the first tap until the gold cue appears. Try both at the windmill on the way from the merchant to the mountain cave. In a fight, tap on gold and follow the mint cues to finish a **battle song**. Check your bag for the tune each piece of gear plays.
- Hold **J** to block. Shoot the bow with **K**, holding to charge the power bow. **L** uses Star Burst once you have a conduit. **F** eats food. **B** opens the bag and shows your weapon’s moves.
- Press **V** to lock onto a foe or release it. **X** switches targets. Move sideways to circle, or tap **Shift** without moving to dodge backward. Defeat a locked foe and the camera can pick up another attacker. Press **1** or **2** to cycle through owned gear. Classic uses the bracket keys.
- Hits and perfect dodges charge **U**. The warrior knocks enemies back with Earthbreaker, the mage freezes a group with Winter Star and the monk heals and shields Bobert with Lotus Guard.
- **T** or **I** talks, opens and uses things. **Tab** opens the list of quests. Select a job to follow its arrow. **M** opens the map. **Esc** pauses and lets you change controls, graphics, sound and music. **P** opens the outfit preview. **O** toggles sound and **/** opens suggestions.
- Use **Q/E** to turn, **R/G** to tilt, **C** to center and **−/=** to zoom. You can also drag with one finger while holding the trackpad down. On a touch screen, drag the world to look around, pinch to zoom and tap with two fingers to center the view behind Bobert. You can keep one thumb on the stick while you look around.

**The mountain cave** has two lanterns and a green slime sign above the entrance. Follow the green drops to the slime pool or explore the side passages. The map tracks which of the three chests you’ve opened.

**Fights** reward attention to movement and timing. Watch for the shape and direction of the next attack. Step into a ring, jump a wave or dodge to the side of a rush. The bright line shows how close a hit is. Jump over low ground effects or step out of a stripe. Ordinary enemies show **!** before a strike and **…** while resting. The boss bar names the move and shows when to counter. Weaknesses are in the Field Guide. Bosses change moves as their health drops.

**Pause → How to play** shows the controls for where you are, including the skiff. Use **Find equipped** in a long gear bag to jump to the weapon in hand.

Open **Pause → Field guide** to see the monsters you’ve met. Pick a portrait to learn how to dodge, which attacks work and what your current gear can do. A star marks a victory. Pick a question mark for a clue about where to look next.

**Beyond Crestview.** After helping the merchant, follow the colored flags to four friends. Look for Pip by the dock, Jonah at the cabbage patch, Elda near the rainbow stones and Julian on the Willowby lane. Listen to Pip’s glass, guide the Minnow through the tide gates, bounce a slime off a fence and get the waterwheel turning. Check on the copper flower when it rains. Jump beside a pinwheel to fly the fish kites. On other islands, watch for a trail of starlight and check the map for a local clue. Catch a star at the top of its arc with **T** or tap its prompt.

**The fourth beat.** Watch the prince’s hands in the opening. Open **M → Fourth beat** to follow one clue at a time. If a carving asks for a move you haven’t learned, come back later. Watch the stars to play with the sound off.

**Beyond the wheel.** Return to Julian after turning the waterwheel. Follow the stream to Cascade Garden and turn the seven stones so both giant flowers drink at once. Try the fork again after the garden blooms.

**Sailing.** Bring Finn the tower crystal. At the end of his dock, press **T** to build a skiff for 20 coins and again to board. Hold **Shift** for full sail. Press **H** to send a bow wave toward sharks and eels. When the ring around you turns gold, tap **J** to send the hit back and get a tailwind, or steer clear. **T** steps ashore near land and opens the chart farther out. Dive to fight sea bosses. Call the skiff back at Finn’s dock for free. Finn takes you to the jungle the first time.

**Reef songs.** Follow the dotted currents on the map. Swim or sail between pairs of coral pipes to play the route, then try it backwards. Look south of the dock on a rainy day or at night for a ghost ship.

**Crestview Inn** has a purple roof by the village well. Press **T** to go inside. Rest until morning or dusk, tap a trophy to hear it play or check an empty spot for a clue. You can put a favorite on the stand outside. Resting keeps your last save crystal as your return point.

**After Tulane**, free Winston, visit Bloomwake and Sunspire, then sail to Amberfall and pick a path at the Hall. Race through the eight hoops, then meet Pella to help with the Lantern Fair. The three villages and Ida’s three expeditions each light one window at the Hall. Finish any one of those six and speak to Winston on the south beach to sail to Frostreach. Begin with Mira’s missing puffins. Then skate through the glowing arches to free the northern lights. A songbird by the well in Crestview starts a separate hunt across the islands.

**Dungeon keys and quest gear.** Eight quests now give equipment. If you already have the reward, you earn double coins. Each of Ida’s dungeon contracts includes a hunt for three key fragments. The quest arrow points to the next piece.

**Blood Moon.** Nights 8, 9 and 10 of each ten-day cycle bring a red sky and tougher monsters outdoors. Rest until morning to skip the rest of that night.

**Rematch a boss** at the Echo Arena, west of the beach road. Any Amberfall crystal can take you there. Press **T** at the drum and choose a rival you’ve beaten. Try for a personal best with each path or a star for winning without taking a hit. Leave the ring to stop. Saving during practice puts you back at the drum with your original supplies.

**Echo Encore.** After rescuing Ward, come back to the drum for the Bloom, Blaze and Frost Cups. Carry your health through three fights. Take a gift after a win or skip both gifts to earn wings. A run without a hit adds a star to your trophy.

## Performance

Open **Pause → Performance** right after a slowdown. The graph shows the last 240 frames of play. Taller bars mean slower frames. You can see the frame rate, input lag and how long the first frame took to load. Turn on the **Frame meter** to keep an eye on FPS while you play, or choose **Details** to see more.

- **Graphics** starts on **Auto**. **Smooth** draws fewer pixels and a smaller patch of grass. **Full** keeps high detail.
- **Reduce motion** steadies the camera, calms the weather and turns off lightning flashes. It follows your device’s preference until you change it here.
- Turn **Hit pause** off to keep moving when a blow lands. Perfect Dodge still gives you a moment of slow motion to strike back.

These choices stay on this device across all your adventures.

You can also open the game with `?stats` to start with the detailed meter. For a repeatable camera tour and two boss fights, run the command below. See [the profiling guide](tests/README.md#measuring-performance) for the benchmarks, timing definitions, CPU profiles and comparison options.

```bash
npm run profile -- --places=road,fight,roost --frames=300 --out=/tmp/bobert.json
```

## Editing the game

**The story** is in [`story.md`](story.md): a short outline, chapter by chapter. Edit it (add details, change what happens, add chapters) and ask Claude to "update the game from story.md". Feature requests go in the editor's **Ideas** tab (`npm run dev`, then `/editor.html#/ideas`): type them whenever you think of them, even while Claude is busy, then ask Claude to "build the ideas". Everything asked for so far is in [`history.md`](history.md) (a record, not rules: the game can change any of it).

**🗂️ Game database and editor:** monster and weapon stats, every line characters say and a card for every character (personality and backstory) live in `src/data/` (`monsters.json`, `weapons.json`, `dialogue.json`, `characters.json`). To change them, run `npm run dev` and open [`/editor.html`](http://localhost:5173/editor.html): change a number or a line, press **Save** (or ⌘S), and a game open in another tab picks it up straight away (monsters already out change too). Each monster shows the number from the last commit next to the current one, plus the XP and coins it's worth; the **Changes** tab lists everything that's different from the last commit. The local editor writes directly to disk, so run it only on a trusted machine.

**Website editor.** Open **Editor & ideas** on the title or pause screen, or visit [the online editor](https://bobert-the-adventurer.vercel.app/editor.html). Anyone can send a short idea. Unlock with the owner password and open **Ideas** to review the anonymous inbox. **Approve** moves an idea to **Waiting to be built**, retaining the Anonymous label. **Reject** removes it. Owner ideas go straight onto the list. Reload the page or choose **Lock editor** to sign out.

- The website stores its own ideas and edits in private Vercel Blob storage. Online saves override individual fields in the deployed database. Players see saved stats and dialogue on their next load. Revert a field to its deployed value and save to remove the override. Character cards, notes and idea lists stay private.
- The local editor still manages local files. With `BLOB_READ_WRITE_TOKEN` in the environment or `.env.local`, `node scripts/ideas.mjs` also lists approved online ideas and owner requests. Use their `web-…` IDs for the same commands as local ideas. Pending submissions stay out of all CLI lists.
- Set a long random `EDITOR_PASSWORD` as a sensitive production variable in Vercel, then redeploy to activate or rotate it. The password is checked on every private request and kept only in the open editor tab. Without it the online API is disabled and the game uses its built-in values. Never put the password in a client variable or source file.

### Review a change

Open [Review](http://localhost:5173/editor.html#/review) in the local editor or unlock the website editor and choose **Review**. Search for a name, place or line. The list includes story checkpoints, camps, hidden discoveries, puzzles, boss fights, scenery and the game database.

- **Try a scene.** Pick a class and choose **Play scene**. Keep the editor open. The new tab uses your current draft numbers and words. Pause and choose **Restart practice** to pick up another edit. The practice label means the game leaves adventure saves alone. Closing the tab ends practice. If the website editor has locked, restarting takes you back to the unlock screen.
- **Inspect a move.** Open a monster, character or weapon. Drag to turn it or use the arrow keys. Use + and − to zoom. Pick an action, slow it down, scrub or step one frame at a time. Try [Ward’s double cut](http://localhost:5173/editor.html#/monsters/shadowWard?action=Double+cut&at=2.8&speed=0.25). Clips show individual movements and marked attack areas. Use a practice scene for timing against Bobert, summons and the full encounter.
- **Check the words.** Open **Preview dialogue** and flip through the current draft. Sample values let you try names and numbers in the text without replacing the placeholders in the database.
- **Leave feedback.** Pause at a frame and choose **Give feedback**. **Copy feedback** includes the action, time, settings and a link to that frame. The link uses whatever stats the recipient has loaded. **Draft idea** adds the note to the Ideas input. Check it and choose **Add idea** to submit it. Unsent notes last until you reload or lock the editor.
- **Track progress.** Choose **Mark reviewed** or **Needs work** yourself. The verdicts belong to this browser. **Changed** finds entries edited since the verdict. A build that changes shared game code or art can flag a whole group for another look. The **Changes** tab still shows field-by-field edits against the last commit or deployed release.

**Local debug menu.** Press the key above Tab (backtick) while running `npm run dev`. Search the same practice scenes as the editor and press Enter to launch the first match with your current class. The cheats below the list affect the current run. For a local story checkpoint with saving enabled, open a URL such as `http://localhost:5173/?checkpoint=charibdis`. Production keeps the debug menu, direct checkpoint jumps and console game access disabled.

**Try the new scenes locally.** Try [Sail the sunrise](http://localhost:5173/?practice=sail) or [Cascade Garden](http://localhost:5173/?practice=cascade-garden). Start at [Pip’s camp](http://localhost:5173/?practice=camp-pip), [the ghost ship](http://localhost:5173/?practice=moonwake), [the split log](http://localhost:5173/?practice=verse-wood) or [the jungle flower](http://localhost:5173/?practice=verse-vine). Jump ahead to the [wind mosaic](http://localhost:5173/?practice=yore-leaf), [ice keys](http://localhost:5173/?practice=yore-ice) or [Echo Encore](http://localhost:5173/?practice=encore). Practice leaves your saves alone.

**Classes** change the moves you start with and who runs the forge. Each adventure remembers the class you picked.

- **Warriors** start with 6 health. Chain close attacks, block with a shield and learn to use a bow. Visit the Blacksmith for weapons and armor.
- **Mages** start with 3 health. Aim toward a foe to fire a bolt, then keep tapping for the book’s finishing spell. Every book has its own charges. Switch books to keep casting, or use a weaker Spark until sunrise. The Book of Meteors holds two combos and the Book of Starfall holds one. Practice at the windmill is free. The Bookseller sells spell books and a ward for blocking. A mage who finds the conduit regenerates magic.
- **Monks** start with 5 health. Chain punches and kicks, learn new techniques from the Mentor and block with the Iron Guard. A monk’s health comes back twice as fast.

**Weapons and paths.** Each class has 17 weapons, books or techniques, with a distinct sequence of two to four attacks for each. Buy gear from the appropriate teacher, win trophies from bosses or visit the royal armory. The bag and the forge rack show each combo. Choose a path for free in Amberfall. Changing a path or class later costs 300 coins.

- A **warrior** can counter a block as a Knight, spin through a group as a Berserker, follow a blade hit with a volley as a Ranger, strike out of a roll as a Rogue or finish with a circle of light as a Paladin.
- A **mage** can fan out flames, pierce a line of monsters with ice, direct two spirits, play a healing chord or chain lightning. Lightning gear gets stronger in rain and thunderstorms.
- A **monk** can pounce as a Tiger, roll into a flying kick as a Crane, counter with a spinning kick as a Turtle, launch a Dragon fireball or send a spirit bolt by standing still as a Sage.

**Make your own combo.** Press **B** or open **Pause → Weapons**. Choose **Edit combo**, pick a tap, then pick its move. You can repeat moves. **Save combo** keeps that order on this weapon in this adventure. **Reset** brings back the original order. Thrusts reach farther for ⅓ less damage. Slashes trade reach for ⅓ more damage. A sweep covers a wide arc at normal reach and damage. Wait a beat after the first tap to keep using your alternate attack.

**Ultimate weapon.** Defeat The Hush in Frostreach and return to Tavi in Starhaven. Open the bag to equip the Aurora gear. Three quick taps unfurl the owl’s wings and unleash a different finisher for each class. The blade sweeps around you, the staff sends out five piercing rays and the gauntlets launch a freezing comet. Old adventures that finished Tavi’s quest already have all three.

To reforge the Aurora, water the vines on Bloomwake, aim the beacons on Sunspire, steer a leaf on Amberfall and echo the ice keys on Frostreach. Each puzzle wakes three sparks of Yore. Then defeat four empowered guardians at the Echo Arena. Each first victory pays 2,500 gold. Buy Starsteel for 10,000 gold from Master Cinder. If you spend some of the money, repeat a trial for 1,000 gold.

For a local practice run, try the [blade](http://localhost:5173/?checkpoint=aurora&class=warrior), [staff](http://localhost:5173/?checkpoint=aurora&class=mage) or [gauntlets](http://localhost:5173/?checkpoint=aurora&class=monk) at the windmill. The [Weapons database](http://localhost:5173/editor.html#/weapons) has shortcuts to all three forms.

Weapon numbers live in `src/data/weapons.json`. Looks and availability are in `src/config.js`. Attacks and follow-ups are in `src/entities/combat.js`, with poses in `src/entities/swordMoves.js`. The local debug menu can grant every weapon. To jump to the Hall as a mage, open `?checkpoint=isle&class=mage`. Use `?checkpoint=fair` or `?checkpoint=frost` to test the later adventures.

**Blender art.** The two libraries load alongside the world. Open `?art=classic` to compare the original models. [Character art](art/v2/characters/README.md) and [world art](art/v2/world/README.md) explain how to rebuild them.

**Field guide art.** The 48 portraits use the game’s models. After changing a monster’s appearance or the order in `src/data/fieldGuide.js`, run `node scripts/guide-portraits.mjs` and commit the updated `public/guide/portraits.webp`. The game fetches the sheet on demand. In the monster editor, the shared Echo Arena health setting gives early opponents time to use their second stage against late-game gear. Set it to zero to keep their original health.

The masters teach every class to hold attack for a spin, attack in mid-air for a Sky Strike and roll at the last instant for a Perfect Dodge. Classes are a table, `CLASSES` in `src/config.js`: add an entry to add a class (the picker, the forge and the HUD all read from it). To try one quickly, open a checkpoint with `&class=mage`, like `http://localhost:5173/?checkpoint=start&class=mage`, or switch class in the debug menu.

**👕 Customize Bobert:** when you start a new adventure for the first time, and any time you press **P** (or pick it in the pause menu), pick Bobert's skin, hair color and style, shirt, trousers and shoes. Use **Show gear** to try the outfit with your armor and hat. The look is remembered in the browser and in saved games. The color choices are in `CUSTOMIZE` in `src/config.js`.

**🔊 Sound:** swinging the sword swishes, and hits sound different for monsters (squishy slimes, stony gargoyles), trees, chests and posts (a wooden knock) and rocks and walls (a clink). The sounds are made in code (`src/core/Sound.js`), no sound files. **O** (or the pause menu) turns them off.

**🎵 Music:** an orchestral soundtrack, written as LilyPond scores in `music/scores/` and rendered to seamless loops in `public/music/` (how to build and write it: [music/README.md](music/README.md)). `src/core/Music.js` picks the track for where you are and crossfades: the title, Tulane, Crestview by day, any island at night, the wilds, the sea, caves, underwater, the jungle, the fire island, the dream, Amberfall, Frostreach, boss fights and the King. Turn it on or off in the pause menu.

**🏰 The story:** the game opens on a title screen (Continue, New adventure, Load). A new adventure starts with an intro in Tulane Kingdom: Bobert is banished after a juggling accident and marched to Crestview Village (Esc skips it). Once Bobert brings the Star of Tulane up from the Deep (the merchant's last quest), Tulane's herald comes for him, and King Stuart waits on his throne. The four seasons and the mystery of the Aurora lie beyond his court. See `story.md`.

**💎 Save points.** Touch a glowing crystal on foot to save your adventure. The first one asks for a name. If you fall, you wake at the last stone with full health. Return the tower crystal to Captain Finn to unlock free travel. Press **T** by a stone to revisit another one. The destination becomes your new recovery point and your manual save stays intact.

**💾 Saved games:** press **Esc** and pick **Save & load**, type a name and press Save. Saves stay in this browser. Load or delete them from the same menu. Older saves still work. The field guide can recover victories from cleared rooms and completed quests. Later discoveries and arena times are saved with the adventure.

**💡 Suggest a change:** press **/** (or pick it in the pause menu), click on anything in the game, and type how you'd like it changed. It's saved with where you were, what you clicked, your quest and a small screenshot. Nothing happens automatically; the ideas are just collected for later:
- Playing locally (`npm run dev`), ideas go straight into `recommendations.json` (screenshots in `recommendations/`).
- On the live site, they're saved to a private Vercel Blob store. Run `npm run recommendations` to download everyone's ideas into `recommendations.json` (it needs `RECOMMENDATIONS_KEY` from `.env.local`; get it with `npx vercel env pull`). Then ask Claude to review them.

## How it's organized

```
src/
  main.js              Builds the world: adds every entity and character to the game
  checkpoints.js       Story checkpoints for the debug menu (match the chapters in story.md)
  config.js            Tweakable settings (sizes, counts, health, prices, places, camera)
  story.js             Hooks the dialogue up to the game (the words are in data/dialogue.json)
  data/                The game database: monsters.json, weapons.json, dialogue.json, characters.json and
                       db.js (how the game reads them). Edit them in editor.html
  editor/              The database editor, review list and lazy 3D previews (/editor.html)
  review/scenes.js     Practice scenes shared by the editor and local debug menu
  shops.js             What each shop sells (forge, bakery, and the shops in Tulane and Amberfall)
  leveling.js          Levelling up: xp, boosts and abilities
  controls.js          Every control and its default keys (players can change them)
  core/
    Game.js            Renderer, scene, camera, main loop, entity list
    Graphics.js        Rendering, lights and adaptive resolution
    FrameMeter.js      Frame history, input timing and live diagnostics
    displaySettings.js Device preferences for graphics, motion and combat effects
    Entity.js          Base class for everything in the world
    Input.js           Keyboard + mouse state (game.input)
    Sound.js           Sound effects made in code with Web Audio (game.sound)
    VoxelBuilder.js    Turns lots of colored boxes into one fast mesh
    textures.js        Generated pixel textures (bark, leaves, stone, grass, sand, dirt, planks,
                       blocks) + textured voxel materials
    collision.js       Circle, box and grid colliders, pushOut() and colliderAt()
  world/               Scenery: Sky, Lighting, Ground, Water, Mountains, Clouds, Village,
                       Inn (trophy room), Cave (mountain + tunnels), StoneCircle (puzzle), Forest, Flowers,
                       Dock (where you jump in to swim), Road (town to dock), TowerIsland (tower +
                       spiral stairs), SmallIsland, CharibdisCave (locked sea cave), Cellar
                       (Keegan's room under the trapdoor), DayNight (lighting cycle),
                       Gathering (boulders), Jungle (the jungle island), FireIsland (volcano, lava, Velizar's lair), Tulane (the castle: intro and last boss, and Winston's cage),
                       PathIsle (Amberfall: the Hall of Paths, the shrines, the villages, and choosing a subclass),
                       FrostReach (ice lake, Starhaven and the roost), Weather, WindRoad, EchoArena, CavePath, Trail,
                       TrailCamps, LostConstellation, StormCache,
                       terrain (hills and cliffs for every island: Heightfield, withLobes),
                       Underwater (seabed + underwater/dream look), Dream (dream dimension + portal)
  entities/            Player, Npc (townsfolk), Monster (base) -> Slime, Spider, Shark, Eel (and
                       the sea serpent), Kraken, Gargoyle, Charibdis, JungleMonsters (FlyTrap,
                       Snake, Gorilla, Frog, Panther, Vine (the Viniac), OakFighter), JacksonFighter,
                       LavaMonster, Velizar (the dragon), FireMonsters, FrostMonsters, KingStuart (+ TulaneGuard), SavePoint, Wisp, Familiar (a summoner's spirit); Boat, Arrow, MagicBolt, effects (fire, ice and lightning: what bolts and weapons do besides damage), Trapdoor, Chest,
                       Collectible, Pickup (coins and health that fly to you), Artifact, Particles, Butterflies, CameraRig
  quest/               Quest (base, with `requires` / `after` for quest chains), ArtifactQuest (main),
                       sideQuests (find things, hunt, puzzle, deliveries, crystal, Charibdis, jungle,
                       the masters' duels, the Viniac, dream quests, Velizar), LanternFair, frostQuests
  saves.js             Saved games in the browser (what's saved, and setting a fresh game up from a save)
  models/              Blender libraries and classic recipes for trees, buildings, people and gear
  ui/                  TitleScreen, PauseMenu (Esc), FieldGuide, MapScreen (M), Dialog (+ "Press T" prompts), QuestLog (quest tracker
                       + toasts), StatusBar (health, magic, coins, and the action bar), BossBar,
                       FloatingText (damage numbers), Shop, ControlsMenu, DebugMenu (only when running locally), Suggestions
                       (click on something and suggest a change), SaveMenu (saved games), Customizer
                       (P: Bobert's look), ClassPicker (class, and subclass at the Hall of Paths), Cutscene (the intro and the ending), icons (action bar icons)
api/editor.js          Game overrides, owner editing and anonymous idea review
api/recommendations.js Vercel Function that saves suggestions (and lets the owner download them)
server/                Code shared by that function and the local dev server (vite.config.js)
scripts/               npm run recommendations: download everyone's suggestions (and build recommendations/index.html)
tests/                 npm test: the game's tests (see tests/README.md); src/testing/ has game.test, the driver they use
  utils/               Seeded random, noise, color helpers
```

## Adding something new

Everything in the world is an `Entity`. Make a class, put its visuals in `this.object3d`, and add it in `main.js`:

```js
// src/entities/Bunny.js
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';

export class Bunny extends Entity {
  constructor(x, z) {
    super();
    const b = new VoxelBuilder();
    b.box(0, 0.3, 0, 0.6, 0.5, 0.8, '#ffffff');   // body
    b.box(0, 0.7, 0.35, 0.4, 0.4, 0.4, '#ffffff'); // head
    b.box(-0.1, 1.1, 0.35, 0.1, 0.4, 0.1, '#ffc0cb'); // ears
    b.box(0.1, 1.1, 0.35, 0.1, 0.4, 0.1, '#ffc0cb');
    this.object3d.add(b.build());
    this.x = x;
    this.z = z;
  }

  update(dt, game) {
    // Hop! (on top of the hill it's on)
    this.object3d.position.set(this.x, game.heightAt(this.x, this.z) + Math.abs(Math.sin(game.elapsed * 4)) * 0.5, this.z);
  }
}

// src/main.js
game.add(new Bunny(3, 3));
```

Useful things on `game` inside `onAdd(game)` / `update(dt, game)`:

| Property | What it's for |
| --- | --- |
| `game.input` | `held('shield')`, `hit('swing')`, `axisOf('left', 'right')` for controls (see `controls.js`); `isDown('KeyF')` / `wasPressed('Escape')` for raw keys; `drag`, `wheel`, `clicked` |
| `game.elapsed` | Seconds since the game started (great for animation) |
| `game.player` | `health`, `coins`, `addCoins(n)`, `takeDamage(game, n, fromX, fromZ)`, `strike`, `swimming`, `food` |
| `game.terrain` | The home island: `isGrass(x, z)`, `isInside(x, z)`, `heightAt(x, z)`, `radius` |
| `game.lands` | Other walkable places (dock, tower island): push `{ isInside(x, z, margin), heightAt(x, z) }` |
| `game.heightAt(x, z)` / `game.isWalkable(x, z)` | Ground height (stairs, dock...) and whether you can stand there |
| `game.monsters` | Every monster in the world |
| `game.dayNight` | `daylight` (1 noon, 0 night), `isNight`, `time` (0..1 through the day) |
| `game.teleport(x, z)` | Move the player somewhere instantly (with a fade) |
| `game.colliders` | Push `{ x, z, radius }`, `{ x, z, halfX, halfZ }` or `{ isSolid(ix, iz) }` to make something solid |
| `game.reservedAreas` | Push `{ x, z, radius }` to keep trees and flowers from spawning there (on the home island, these places stay flat when the hills are raised) |
| `game.dialog` | `show(name, pages, { focus, onClose })`, `offerInteraction(text, distance, action)` |
| `game.questLog` | `set(id, { title, objective, target })`, `complete(id)`, `toast(text)` |
| `game.cameraBlockers` | Push meshes that should turn see-through when they're between the camera and the player |
| `game.add(e)` / `game.remove(e)` | Spawn and despawn entities at any time |

Other easy changes:

- **New monster:** extend `Monster` (see `Spider.js`, `Shark.js` for a sea monster with `aquatic: true`, or `Gargoyle.js` for a flyer with `flying: true`): build a model in `this.body`, set `this.velocity` in `think()`. Health, sword and arrow hits, damage and coin drops are handled for you.
- **New villager:** add an entry to the `villagers` list in `main.js` (pick a look from `models/people.js`) with either `lines` to say or `quests: [...]` (given one after another; use `after` and `delay` on a quest to make it wait).
- **New control:** add it to `ACTIONS` in `controls.js` and read it with `game.input.hit('yourAction')`.
- **New side quest:** extend `Quest` (see `quest/sideQuests.js`) and put its lines in `src/data/dialogue.json` (with who says them and when), hooked up in `story.js`.
- **Change the cave:** edit the ASCII `MAP` at the top of `world/Cave.js` (`C` chest, `S` spider, `t` torch...).
- **New shop item:** add an entry to a list in `shops.js` (food goes in `FOOD.menu` in `config.js`).
- **New building:** add a recipe to `src/models/buildings.js` and `place()` it in `Village.js`.
- **New tree kind:** add a function to `src/models/trees.js` and list it in `TREE_KINDS`.
- **Different look:** edit colors in `config.js`, `Ground.js` (`GRASS`, `SAND`), and `Mountains.js` (`BANDS`).
- **New world layout:** change `SEED` in `config.js`.
