# Bobert the Adventurer — Godot Handoff

Oct 24, 2026 · @Zack

## Purpose

This doc hands the world of *Bobert the Adventurer* to a new Godot project: same characters, places and story, new art style and new gameplay. The original is a voxel web game (Three.js, in the `kid-game` repo); the kids invented most of the names, bosses and quests in it, and those are the part worth keeping.

| Keep | Change |
| --- | --- |
| Every character and place name in this doc | Voxel look: go hand-drawn or stylized low-poly instead |
| The story arc: banished, earn fame, return to Tulane | One big open sea with menus for travel: make each place a hand-built region |
| The bosses and what makes each one special | Combat that's mostly swing-and-roll: give each region its own way to play |
| The kids' rules: say "health" or "hits", never "hearts"; clues, not directions | Web-only: target desktop and tablet exports from Godot |

The kids have a habit of asking for features one line at a time. Keep a `theme.md`-style requests list in the new repo from day one, and a `story.md` and `monsters.md` the kids can edit.

## Characters

The kids asked for these names specifically: Oak, Julian, Ollie, Ward, Hana, Elda, Hatty, Ani, Grayson, Barrett, Jackson, Max, Jonah, Eve, Aleli, Evie, Clara and Emi. Don't rename them. Ward was once "Old Man Keegan" and Max was "Captain Finn"; the new names won.

| Name | Who they are | Where |
| --- | --- | --- |
| **Bobert** | The hero. Banished after a sword juggling accident; the player can customize his look | Everywhere |
| **King Stuart** | King of Tulane, whose son Bobert's sword hit. The last boss | Tulane Kingdom |
| **The Prince** | King Stuart's son, hit by the juggling sword | Tulane Kingdom |
| **The Tulane Herald** | Comes to bring Bobert home once he's famous | Crestview Village |
| **Tulane Guards** | The king's soldiers; march Bobert away, fight in the last battle | Tulane Kingdom |
| **The Merchant** | Purple robe, white beard, big backpack. Gives the first quest | Crestview market |
| **The Blacksmith** | Sells weapons and armor; can build a bigger forge | Crestview forge |
| **Hana** | The baker. Sells healing food | Crestview bakery |
| **Pip** | A kid who loses things and collects crystals; later runs the crystal shop | Crestview plaza |
| **Jonah** | A farmer with a slime problem and a broken fence | Jonah's meadow |
| **Elda** | An old lady who knows the riddle of the rainbow stones | Stone circle |
| **Julian** | A friendly villager with handy tips | Crestview, near the old well |
| **Ollie** | A kid who looks after the save stones | Crestview |
| **Clara, Emi, Hatty, Eve, Evie** | Chatty villagers in the outer houses | Crestview |
| **Captain Max** | Sailor with an eye patch; ferries Bobert across the sea | The dock |
| **Old Man Ward** | Lives under a trapdoor; knows the secrets of the sea | Ward's cellar |
| **Master Oak** | Old jungle master, leafy beard, glowing staff. Teaches the spin attack and Sky Strike | Jungle clearing |
| **Master Jackson** | Oak's friend. Nobody has ever landed a hit on him. Teaches the Perfect Dodge | Island far east |
| **Master Zach** | The old grandmaster who taught Oak and Jackson. "They say he could dodge raindrops" | Island toward the sunset |
| **Barrett** | A gecko who loves coins and trades them for short buffs (Quick Feet, Tough Scales, Lucky Tail) | Jungle |
| **Grayson** | A friendly fish who pops up in the water and gives buffs (Fast Fins) | Any water |
| **Ani** | Studies the volcano from a safe distance | Fire island |
| **The Dream Keeper** | Guards the dream dimension and its stars | Dream dimension |
| **Aleli** | A little star sprite who runs the dream shrine | Dream shrine |

## Monsters and bosses

The bosses are the kids' favorite inventions; keep their names and their big idea, and feel free to redesign the fights. Exact current stats are in `monsters.md` in the old repo.

**Bosses**

| Boss | The big idea | Where |
| --- | --- | --- |
| **Gelationus Slime** | Giant slime with the village's artifact stuck inside it | Mountain cave |
| **The Kraken** | Tentacles slam down where a red circle shows; swallowed the key (or the Serpent did) | Open sea |
| **The Sea Serpent** | A huge, fast eel; the other possible key-swallower | Open sea |
| **Charibdis** | A fish with a huge mouth, covered in eyes. Its whirlpool sinks ships and shields it while it spins | Flooded sea cave |
| **Master Oak** (duel) | Very strong, very slow; his staff glows while he charges a spin | Jungle clearing |
| **The Viniac** | Giant carnivorous plant, boss of the jungle; thorny arms slam down. Beating it opens a portal | East jungle |
| **Master Jackson** (duel) | Dodges everything except a spin attack | Jackson's island |
| **Thomage, the Nightmare Mage** | Wants the whole dream for himself. Floats out of reach casting star bolts and rune circles, then sinks down tired | Dream dimension |
| **Velizar** | A dragon who sleeps by the volcano. Fire breath (the ground glows red first) and a bite | Fire island lair |
| **King Stuart** | Big shield blocks from the front; sword sweep; calls guards at half health | Tulane throne room |

**Regular monsters**

| Region | Monsters |
| --- | --- |
| Mountain cave | Cave spiders, blue slimes (in Jonah's meadow) |
| The sea | Sharks, electric eels, stone gargoyles (guarding the sea tower) |
| The jungle | Giant Venus flytraps (can't move, bite hard), snakes, gorillas, poison dart frogs, panthers |
| Fire island | Lava monsters (rare; climb out of lava flows), ember bats, magma slimes, obsidian golems |
| Dream dimension | Nightmare wisps |
| Tulane Kingdom | Tulane guards |

## Places

The world is a home island with a sea around it, four far-off lands, and one dream world reached by portal.

| Place | What's there |
| --- | --- |
| **Tulane Kingdom** | Bobert's home, far across the sea: a white stone castle with blue and gold banners, and the throne room where King Stuart waits |
| **Crestview Village** | Where Bobert is banished to. Stone houses, the plaza, the merchant's market stall, the forge, Hana's bakery, Pip's crystal shop, the old well, and the outer houses |
| **The mountain cave** | A tunnel through the big mountain on the home island, with chests and spiders; the Gelationus Slime lives at the end |
| **Jonah's meadow** | Farmland with blue slimes and a broken fence |
| **The stone circle** | Elda's rainbow stones puzzle |
| **The road and the dock** | The road from town to Captain Max's dock, where Bobert first jumps in to swim |
| **The old trapdoor and Ward's cellar** | A trapdoor by the road, opened by the mystery crystal; a cozy cellar below |
| **The sea tower** | A huge tower on an island out at sea, spiral stairs guarded by gargoyles; the mystery crystal is at the top |
| **Charibdis's cave** | A big flooded sea cave behind a locked gate |
| **Jackson's island** | A little training island far east of the village |
| **Zach's island** | A little island toward the sunset, north-west of the village |
| **The jungle island** | Reached through the sea currents. Master Oak's clearing, an old temple with treasure, Barrett, and the Viniac's grove to the east |
| **The fire island** | Dark rock, black sand, a smoking volcano, rivers of lava, Ani's camp, and Velizar's lair beside the volcano |
| **The dream dimension** | Floating pastel islands in a starry purple sky, joined by rainbow bridges. Aleli's dream shrine, the cloud stones to the summit, and the middle island where Thomage floats |

Other named things: the **save stones** (glowing crystals on stone stands, one on every island) and the **village artifact**, which the story never describes. It's a good one to ask the kids about.

## Items, powers and themes

**Moves Bobert learns from the masters**

- **Spin attack** (Master Oak): hold the sword button, let go to spin
- **Sky Strike** (Master Oak): jump, then swing in mid-air to slam down
- **Perfect Dodge** (Master Jackson): roll through an attack just as it lands; time slows and the next swing is a counter-attack

**Dream powers** (need Aleli's **Magic Conduit**; magic comes from defeating monsters)

- **Star Burst**: a ring of starlight that throws monsters back and gives a star shield
- **Double Jump**, **Dream Dash** and **Dream Heal**, each earned from a Dream Keeper quest

**Pip's crystals**: Heart, Magic, Frost, Swift, Sea and Lucky Crystal. The **mystery crystal** from the sea tower is what starts Pip's collection.

**Buffs**: Quick Feet, Tough Scales and Lucky Tail (from Barrett), Fast Fins (from Grayson), Frosty Feet (from the Frost Crystal; walk on lava).

**Gear**: Wooden-Handled Sword, Knight's Sword, Shield, Iron Shield, Bow, Power Bow, Knight Armor, and the gold circlet Bobert wears after the ending. Hana's food: apples, bread and berry pie.

**Themes to carry over**

- **Fame through kindness.** Bobert wins his way home by helping people, not by grinding.
- **Masters and students.** Zach taught Oak and Jackson; Bobert becomes the next student.
- **Telegraphed attacks.** Red circles, glowing staffs and glowing ground warn you before a hit. The kids like learning a boss.
- **Friendly animals who help:** a coin-loving gecko and a fish who shows up in the water.
- **Day and night.** Villagers go to bed and monsters get stronger at night.
- **Kids' rules for text:** never say "hearts" (say "health" or "hits"); characters give vague clues while the quest panel says exactly what's next.

## Story outline

Bobert is banished from Tulane, earns fame in Crestview by helping people, learns from three generations of masters, and returns to face King Stuart. The two quotes below are the kids' own words: keep them exactly.

The intro text, read while Tulane soldiers march Bobert to Crestview:

> After being banished from the Tulane Kingdom, Bobert is taken to Crestview Village as punishment for killing King Stuart's son in a sword juggling accident. You must work your way to fame again through acts of kindness and helping others in the village. Once more powerful, you must come and do your duty by killing the king of Tulane Kingdom. So, are you ready? Because your story starts... NOW.

The merchant's first words:

> "The village as we know it is in imminent danger you must slay a Gelationus Slime to retrieve our villages precious artifact. you will be rewarded handsomely"

1. **Banished.** Bobert juggles swords for King Stuart; one hits the prince. He's marched to Crestview Village.
2. **The village in danger.** The merchant sends him into the mountain cave to slay the Gelationus Slime and recover the artifact.
3. **Helping the village.** Pip, Jonah, Elda and Julian give jobs: lost gems and seashells, slimes and fence planks, the rainbow stones, the well's blue stones. Every quest earns fame.
4. **The mystery crystal.** Captain Max sends Bobert swimming to the sea tower. Pip sees the crystal, opens his shop, and points Bobert to Old Man Ward.
5. **Old Man Ward.** The crystal opens the trapdoor. Ward tells of Charibdis.
6. **The key.** The Kraken or the Sea Serpent swallowed the key to Charibdis's cave.
7. **Slay Charibdis.** Ward pays his treasure.
8. **The jungle island.** Max sails Bobert to the jungle; he clears the Venus flytraps and can now build his own boat.
9. **Master Oak.** Beat Oak in a duel to learn the spin attack, then the Sky Strike.
10. **The Viniac.** Defeat the jungle boss; a portal opens where it grew. Oak sends Bobert to **Master Jackson**, who teaches the Perfect Dodge.
11. **The dream dimension.** Aleli's conduit, the Dream Keeper's three quests, then Thomage, the Nightmare Mage.
12. **The fire island.** The volcano wakes when the Viniac falls. Ani asks Bobert to defeat Velizar.
13. **The King of Tulane.** At enough fame the herald brings Bobert home. He defeats King Stuart, Tulane remembers who he really was, and welcomes him back.

Open threads the kids left: Master Zach has no quest yet, and "What happens next?" is still an empty chapter.

## Vision for the Godot version

Make it a hand-built action-adventure in the spirit of *A Link to the Past*, *Tunic* or *Death's Door*: a fixed 3/4 camera, small dense regions, and moves that open up the world. The old game is a free-camera sandbox with a huge sea; the new one trades size for places that each feel different.

**Look**

- Stylized low-poly 3D with flat colors and soft outlines, or painted 2D. Not blocks.
- Each region has its own palette: warm stone and green for Crestview, teal for the sea, deep greens for the jungle, black and orange for the fire island, pastels on purple for the dream, white and blue-gold for Tulane.
- Characters are chunky and readable from a high camera; each named NPC gets one silhouette detail (Max's eye patch, Oak's leafy beard, the merchant's backpack, Barrett's tail).

**Core gameplay**

- **Moves are keys.** Each master's move opens new paths, so learning one changes the map: the spin attack cuts through thorn walls, the Sky Strike smashes cracked floors, the Perfect Dodge gets you past hazards that sweep a path, the Double Jump reaches the cloud islands, and Frosty Feet crosses lava.
- **Fame is the main meter.** Kindness quests (finding, fixing, puzzles) raise fame; fame opens the herald's ship to Tulane. Keep combat optional where you can, so a younger kid can make progress by helping people.
- **Bosses are puzzles to learn.** Every boss warns before it attacks (red circles, glowing staffs, glowing ground) and has one trick to figure out: Charibdis's whirlpool cycle, Jackson's dodge, Thomage sinking after three spells, King Stuart's shield.
- **Sailing replaces swimming everywhere.** Max ferries Bobert early on; the boat comes after the jungle. Swim only in small, hand-placed spots, where Grayson turns up.
- **Each region has its own twist:** town quests and puzzles in Crestview, sailing and diving at sea, vines and hidden temple rooms in the jungle, platforming in the dream, timing around lava on the fire island.

**Ideas worth trying**

- Couch co-op: a second player as a sidekick (one of the villager kids, or Barrett riding along).
- Give Master Zach a final trial that tests all three master moves together.
- The kids' intro says Bobert must kill the king; the old ending has Tulane welcoming him home after the fight. Let the kids decide how the new one ends.
- A "suggest a change" button in the game, like the old one, so the kids can file ideas while they play.

## Technical starting point

Start a fresh repo on the latest stable Godot 4 with GDScript. Don't port code from the web game; port the names, story and kid-editable files.

| Piece | Suggestion |
| --- | --- |
| Regions | One scene per region (`crestview.tscn`, `sea.tscn`, `jungle.tscn`, …), loaded through a door or the boat |
| Global state | Autoloads for `GameState` (fame, coins, moves learned, quest flags) and `SaveSystem` (save stones write a slot) |
| Characters and monsters | Custom `Resource` types (`NpcData`, `MonsterData`) so stats and names live in data files, not scripts |
| Bosses | A shared `Telegraph` node (red circle or glow, then the hit) and a small state machine per boss |
| Player | A state machine: move, roll, swing combo, spin, Sky Strike, Perfect Dodge |
| Dialogue | A plugin like Dialogic, or plain dialogue resources; keep all lines in one place like the old `story.js` |
| Kid-editable files | `theme.md` (requests), `story.md` and `monsters.md` at the repo root, with an `AGENTS.md` explaining them, as in the old repo |
| Platforms | Desktop first; Godot's web export can keep a link the kids can open, like the current site |

**First milestones**

1. Bobert walks, rolls and swings in a gray-box Crestview, with the camera and controls feeling good.
2. The intro (Tulane, the juggling accident, the march to Crestview) and the merchant's quest.
3. The mountain cave and the Gelationus Slime: the first full boss with telegraphs.
4. Crestview's villagers, the fame meter, save stones and Pip's crystal shop.
5. The sea: Max's ferry, the sea tower, Ward, the key bosses and Charibdis.
6. The jungle, Oak, the Viniac and Jackson. Then the dream, the fire island and Tulane.

For reference, the old repo's `story.md`, `monsters.md`, `theme.md` and `src/story.js` (every line of dialogue) hold the full details behind this doc.
