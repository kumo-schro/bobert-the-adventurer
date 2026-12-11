# Bobert the Adventurer

A colorful voxel adventure game for the web built with [Three.js](https://threejs.org) and [Vite](https://vite.dev).

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build into dist/
npm test         # play-tests the game in a headless browser (about 2 minutes: see tests/README.md)
npm run check    # build + tests + a check of the production build (run before deploying)
```

**Controls** (every key can be changed in the pause menu): WASD / arrow keys move (and swim), **Space** jumps, **Shift** rolls (you can't be hurt mid-roll; keep holding it to run), **Return** or left click swings the sword (tap again for a three-hit combo; once Master Oak teaches you, hold it for a spin attack, or swing in mid-air for a Sky Strike), hold **J** to block with a shield, **K** shoots the bow (hold it to charge the power bow), **L** is the Star Burst (once you have a magic conduit), **F** eats food, **T** talks / opens / uses, **B** opens your weapons bag (pick which weapon to use). **Tab** shows all your quests, **M** opens the map, **Esc** is the pause menu (map, weapons, save and load, customize Bobert, controls, sound and music, suggest a change, and how to play). Shortcuts: **P** customize, **O** sound on/off, **/** suggest a change. Camera: drag with the left or right mouse button, **Q/E** turn, **R/G** tilt, **C** swings round behind you, scroll or **-/=** zoom. Where you go never moves the camera by itself: walls, houses and cave rock in the way turn see-through instead.

**Feel:** swings turn you toward the nearest monster in front of you and step you in; hits pause the action for a split second, shake the camera and pop up damage numbers; monsters show a "!" when they spot you; coins (and sometimes health) pop out of defeated monsters and fly to you; bosses get a big health bar at the top of the screen. Most of the numbers are in `PLAYER`, `DODGE`, `DROPS` and `DREAM` in `src/config.js`.

**The story** is in [`story.md`](story.md): a short outline, chapter by chapter. Edit it (add details, change what happens, add chapters) and ask Claude to "update the game from story.md". Feature requests go in the editor's **Ideas** tab (`npm run dev`, then `/editor.html#/ideas`): type them whenever you think of them, even while Claude is busy, then ask Claude to "build the ideas". Everything asked for so far is in [`history.md`](history.md) (a record, not rules: the game can change any of it).

**🗂️ Game database and editor:** every monster's stats, every line characters say and a card for every character (personality and backstory) live in `src/data/` (`monsters.json`, `dialogue.json`, `characters.json`). To change them, run `npm run dev` and open [`/editor.html`](http://localhost:5173/editor.html): change a number or a line, press **Save** (or ⌘S), and a game open in another tab picks it up straight away (monsters already out change too). Each monster shows the number from the last commit next to the current one, plus the XP and coins it's worth; the **Changes** tab lists everything that's different from the last commit. The editor only works locally; commit and deploy to put changes on the website.

**Debug menu:** only when the game runs locally (`npm run dev`): **`** (the key above Tab) opens it. The website (a production build) has no debug menu, no `?checkpoint=` jumps and no `game` in the console, so players can't cheat (see `CHEATS` in `src/config.js`). Use it to jump to any chapter of the story (each chapter in `story.md` lists its checkpoint), or use cheats: switch class or subclass, coins, magic, healing, can't-get-hurt mode, day/night, and teleports. You can also open the game at a checkpoint directly, like `http://localhost:5173/?checkpoint=charibdis`.

**⚔️🪄🥋 Classes:** a new adventure starts by picking a class (it's saved with your game, and saves from before there were classes are warriors).
- **Warrior:** fights up close. Sword combos, 6 health, and can use the bow.
- **Mage:** fights from far away. The attack button fires a magic bolt from a staff at the nearest monster in front of you (it costs no magic, and every third bolt in a row is a big one that blasts the monster back). Bolts are cast at will, but after 9 of them the magic has to rest for 4 seconds (`casts` and `cooldown` in `BOLT`); the Magic button counts the bolts left. 3 health, a wizard hat, no bow, and once there's a magic conduit the magic slowly comes back by itself. Instead of the blacksmith, a **Bookseller** stands at the forge and sells **spell books**: the book a mage reads from changes the staff's magic (and how it looks), and the Book of Warding is a magic ward that blocks like a shield.
- **Monk:** no sword and no spells: classic self-defense. A fast combo of a jab, a cross and a spinning kick, 5 health, a red headband, no bow, and a calm mind (health comes back twice as fast). Instead of the blacksmith, the **Mentor** stands at the forge and teaches **techniques** (new ways to punch and kick), the Iron Guard (blocks like a shield) and Inner Strength. The moves are `STRIKES` in `src/entities/swordMoves.js`.

**Weapons:** there are 39: 13 for a warrior (swords, a dagger, a club, a spear, an axe, a katana, a hammer), 13 spell books for a mage and 13 techniques for a monk. They differ in damage, reach, speed and knockback, and some do more: burn the monsters nearby, freeze, send lightning to a second monster, or heal you when a monster is beaten. A staff can also change how many bolts you get before the magic rests. You keep every weapon you get and pick which one to use: at the forge's **weapon rack** (the first line of the forge's menu) or in the **weapons bag** (**B**, or the pause menu). The simple ones are always for sale, the best need the bigger forge, and five for each class are **boss trophies** that can't be bought: you win them by beating the Viniac, Charibdis, Velizar, Thomage and King Stuart (saved games that already beat them get theirs when they load). Every weapon is a line in `SWORDS`, `STAFFS` or `TECHNIQUES` in `src/config.js` (the comment above them lists the fields); add a line to add a weapon. The models are drawn from each weapon's `look` by `createSword`, `createStaff` and `createFists` in `src/models/gear.js`. The debug menu has "Get every weapon".

**Subclasses:** once King Stuart is beaten, open the cage in Tulane's courtyard to free **Winston**. He sails you to **Amberfall**, a huge island where you choose a subclass at the Stone of Paths (and can come back to change it): a warrior becomes a **Knight** (2 more health, the shield blocks from every side), a **Berserker** (1 more damage, 25% faster swings), a **Ranger** (a free bow, 1 more arrow damage, draws twice as fast), a **Rogue** (1 less health, 1 more damage, 50% faster swings) or a **Paladin** (beating a monster heals 1 health); a mage becomes a **Fire Mage** (exploding bolts, 1 more damage), a **Frost Mage** (freezing bolts, 1 more health), a **Summoner** (two spirits that zap monsters), a **Musician** (music-note bolts, and a chord every third note that hits nearby monsters and heals) or a **Storm Mage** (lightning that jumps to a second monster, 20% faster casts); a monk becomes a **Tiger** (1 more damage, 25% faster), a **Crane** (longer reach, bigger counters), a **Turtle** (2 more health, guards from every side), a **Dragon** (burning hits, 1 more damage) or a **Sage** (heals on every win, faster healing). Each path has its own shrine on the island (warriors in the west, monks in the north, mages in the east). Subclasses are the `subclasses` of each class in `CLASSES` (the comment above it lists what one can change); the island's trees, treasure and monsters are in `ISLE`. To try it, open `?checkpoint=winston` or `?checkpoint=isle` (add `&class=mage` for the mage paths).

The masters teach every class the same moves (the spin, the Sky Strike, the Perfect Dodge). Classes are a table, `CLASSES` in `src/config.js`: add an entry to add a class (the picker, the forge and the HUD all read from it). To try one quickly, open a checkpoint with `&class=mage`, like `http://localhost:5173/?checkpoint=start&class=mage`, or switch class in the debug menu.

**👕 Customize Bobert:** when you start a new adventure for the first time, and any time you press **P** (or pick it in the pause menu), pick Bobert's skin, hair color and style, shirt, trousers and shoes. The look is remembered in the browser and in saved games. The color choices are in `CUSTOMIZE` in `src/config.js`.

**🔊 Sound:** swinging the sword swishes, and hits sound different for monsters (squishy slimes, stony gargoyles), trees, chests and posts (a wooden knock) and rocks and walls (a clink). The sounds are made in code (`src/core/Sound.js`), no sound files. **O** (or the pause menu) turns them off.

**🎵 Music:** an orchestral soundtrack, written as LilyPond scores in `music/scores/` and rendered to seamless loops in `public/music/` (how to build and write it: [music/README.md](music/README.md)). `src/core/Music.js` picks the track for where you are and crossfades: the title, Tulane, Crestview by day, any island at night, the wilds, the sea, caves, underwater, the jungle, the fire island, the dream, Amberfall, boss fights and the King. Turn it on or off in the pause menu.

**🏰 The story:** the game opens on a title screen (Continue, New adventure, Load). A new adventure starts with an intro in Tulane Kingdom: Bobert is banished after a sword juggling accident and marched to Crestview Village (Esc skips it). Once Bobert brings the Star of Tulane up from the Deep (the merchant's last quest), Tulane's herald comes for him, and the last boss, King Stuart, waits on his throne. See `story.md`.

**💎 Save points:** there's a glowing save crystal on every island. Walk up to one and it saves straight away, under the name of the adventure you're playing (the first time, it asks for a name).

**💾 Saved games:** press **Esc** and pick **Save & load**, type a name and press Save. Saves are kept in this browser; load or delete them from the same menu. After a big update to the game (`SAVES.version` in `src/config.js`), older saves can't be loaded any more.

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
  data/                The game database: monsters.json, dialogue.json, characters.json, and
                       db.js (how the game reads them). Edit them in editor.html
  editor/              The database editor (/editor.html; saves through scripts/gameDatabase.js)
  shops.js             What each shop sells (forge, bakery, and the shops in Tulane and Amberfall)
  leveling.js          Levelling up: xp, boosts and abilities
  controls.js          Every control and its default keys (players can change them)
  core/
    Game.js            Renderer, scene, camera, main loop, entity list
    Entity.js          Base class for everything in the world
    Input.js           Keyboard + mouse state (game.input)
    Sound.js           Sound effects made in code with Web Audio (game.sound)
    VoxelBuilder.js    Turns lots of colored boxes into one fast mesh
    textures.js        Generated pixel textures (bark, leaves, stone, grass, sand, dirt, planks,
                       blocks) + textured voxel materials
    collision.js       Circle, box and grid colliders, pushOut() and colliderAt()
  world/               Scenery: Sky, Lighting, Ground, Water, Mountains, Clouds, Village,
                       Cave (mountain + tunnels), StoneCircle (puzzle), Forest, Flowers,
                       Dock (where you jump in to swim), Road (town to dock), TowerIsland (tower +
                       spiral stairs), SmallIsland, CharibdisCave (locked sea cave), Cellar
                       (Keegan's room under the trapdoor), DayNight (lighting cycle),
                       Gathering (boulders), Jungle (the jungle island), FireIsland (volcano, lava, Velizar's lair), Tulane (the castle: intro and last boss, and Winston's cage),
                       PathIsle (Amberfall: the Hall of Paths, the shrines, the villages, and choosing a subclass),
                       terrain (hills and cliffs for every island: Heightfield, withLobes),
                       Underwater (seabed + underwater/dream look), Dream (dream dimension + portal)
  entities/            Player, Npc (townsfolk), Monster (base) -> Slime, Spider, Shark, Eel (and
                       the sea serpent), Kraken, Gargoyle, Charibdis, JungleMonsters (FlyTrap,
                       Snake, Gorilla, Frog, Panther, Vine (the Viniac), OakFighter), JacksonFighter,
                       LavaMonster, Velizar (the dragon), FireMonsters, KingStuart (+ TulaneGuard), SavePoint, Wisp, Familiar (a summoner's spirit); Boat, Arrow, MagicBolt, effects (fire, ice and lightning: what bolts and weapons do besides damage), Trapdoor, Chest,
                       Collectible, Pickup (coins and health that fly to you), Artifact, Particles, Butterflies, CameraRig
  quest/               Quest (base, with `requires` / `after` for quest chains), ArtifactQuest (main),
                       sideQuests (find things, hunt, puzzle, deliveries, crystal, Charibdis, jungle,
                       the masters' duels, the Viniac, dream quests, Velizar)
  saves.js             Saved games in the browser (what's saved, and setting a fresh game up from a save)
  models/              Voxel model recipes: trees, buildings, character, people (outfits), gear
  ui/                  TitleScreen, PauseMenu (Esc), MapScreen (M), Dialog (+ "Press T" prompts), QuestLog (quest tracker
                       + toasts), StatusBar (health, magic, coins, and the action bar), BossBar,
                       FloatingText (damage numbers), Shop, ControlsMenu, DebugMenu (only when running locally), Suggestions
                       (click on something and suggest a change), SaveMenu (saved games), Customizer
                       (P: Bobert's look), ClassPicker (class, and subclass at the Hall of Paths), Cutscene (the intro and the ending), icons (action bar icons)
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
