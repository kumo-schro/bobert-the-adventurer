# Bobert the Adventurer: the story so far

Edit anything here (add details, change what happens, add new chapters) and ask Claude to
"update the game from story.md". Each chapter’s **checkpoint** is available for practice in the
editor’s **Review** tab and the local debug menu (press the key above Tab with `npm run dev`).
Practice lets you try a story moment, encounter or discovery without changing your adventure saves.

Health, hits and damage here are counted in whole hearts. The game counts them in thirds of a heart, so
its numbers (in `src/config.js` and the editor) are 3 times these: "6 health" here is 18 there.

The title and pause menus link to **Editor & ideas**. On the website, players can send anonymous ideas. The owner unlocks the editor to review them or change the game. Online changes appear the next time the game loads.

## Characters
- **Bobert** (you): banished from Tulane Kingdom after a juggling accident. Starts as a **warrior** (a sword, 6 health), a **mage** (a staff that fires magic bolts, a spell book, a wizard hat, 3 health) or a **monk** (no sword and no spells: punches and kicks, a red headband, 5 health, and a calm mind that heals twice as fast): you pick when a new adventure starts. No shield yet. He can roll out of the way of anything from the very start.
- **King Stuart**: the king of Tulane Kingdom. His son, the prince, was hit by Bobert's juggling sword.
- **The Tulane Herald**: comes to Crestview once the tale of Bobert and the Star of Tulane reaches Tulane.
- **Winston**: an old wayfinder with a big white moustache, a wide hat and a spyglass. King Stuart locked him in a cage in Tulane's courtyard for keeping his map of Amberfall to himself.
- **The Merchant**: purple robe, white beard, travels with a big backpack. Runs the market stall.
- **The Blacksmith**: sells a warrior's weapons and gear at the forge.
- **The Bookseller**: in a mage's adventure, sells spell books at the forge instead (spectacles, a long blue coat, an armful of books).
- **The Mentor**: in a monk's adventure, teaches techniques at the forge instead (a calm old master in a grey robe and a red sash).
- **Hana**: the baker. Sells food that heals you.
- **Pip**: a kid who plays music on sea glass, sails his toy boat the Minnow and collects crystals.
- **Jonah**: a farmer with a slime problem and a broken fence.
- **Elda**: an old lady who knows the riddle of the rainbow stones.
- **Julian**: the keeper of the old well and the spring that fills it.
- **Captain Finn**: a sailor with an eye patch who lives by the dock.
- **Max**: Captain Finn's young deckhand, in a red bandana. He fishes on the beach beside the dock and knows the sailors' stories about the sea.
- **Old Man Keegan** has a head full of white curls and a long beard. He lives under an old trapdoor and knows the secrets of the sea.
- **Ward**: a woodcutter with a big beard and a green wool hat. He chops wood on the way from the village to the mountain, and warns you about the cave.
- **Clara, Emi, Hatty, Eve, Evie**: villagers who live in the outer houses and love to chat.
- **Master Oak**: an old jungle master with a leafy beard and a glowing staff.
- **The Dream Keeper**: guards the dream dimension and its stars.
- **Aleli**: a little star sprite who runs the dream shrine.
- **Barrett**: a gecko in the jungle who loves coins. Give him some and he gives Bobert a little buff for 5 minutes.
- **Grayson**: a friendly fish who turns up all over the sea and gives free buffs.
- **Master Jackson**: the second master. Oak tells Bobert about him and sends him to find him. Nobody has ever landed a hit on him.
- **Master Zach**: the old grandmaster who taught both Master Oak and Master Jackson. He lives alone on the little island toward the sunset (north-west of the village).
- **Ani**: studies the volcano on the fire island (from a safe distance).
- **Ollie**: a kid who looks after the save stones, by the one in the village.

## Things that are true everywhere
- **Laptop controls.** Move with WASD or the arrows. H or Enter attacks, J guards, K draws the bow, Shift dodges and runs, and Space jumps. Turn with Q and E, tilt with R and G, zoom with minus and equals, or center with C. T or I interacts. The Controls menu remembers separate Laptop and Classic layouts.
- **Focus.** V locks onto a nearby foe or releases it. X cycles targets. Bobert can circle a target while facing it, and Shift from a standstill rolls away. A close lock looks over Bobert’s shoulder. If the target falls, the lock can pass to another visible attacker. Roll from a standstill to slip away from a nearby attacker even without a lock. Keys 1 and 2 switch gear in the Laptop layout. B opens the full bag.
- **Charged moves.** Land hits and perfect dodges to charge U. Earthbreaker knocks enemies back, Winter Star freezes nearby monsters that aren’t bosses, and Lotus Guard restores 1 health and protects Bobert for a moment. Using the move when nobody is in reach keeps the charge.
- **Blood Moon.** On nights 8, 9 and 10 of every ten-day cycle, the sky turns crimson. Outside, monsters deal ⅔ more damage and move 20% faster than on an ordinary night. Dawn ends the effect.
- The monster editor’s attack speed scales both the warning and the wait between attacks. A warning you can already see finishes normally. A monster’s recovery time stays the same, and Charibdis keeps the rhythm of the whirlpool.
- **Across the sky.** The sun rises near the tower in the east. The moon rises as the sun slips below the western hills. Watch the light move across the waves, the gulls wheel over Finn’s dock and the waterfalls spill from the floating gardens above the distant ridges. The high gardens are scenery.
- **Weather.** Each sunrise brings a forecast for the whole day. Two days in eight bring rain and one in eight brings a thunderstorm. The other five are clear. The little weather symbol next to the coins shows the time of day. The forecast travels with a save. Caves, dungeons, the dream and the Deep stay dry.
- Villagers wave, follow a jump with their eyes and react to the weather. Mud splashes in rain, boots leave prints in sand and snow, and skates cut lines in ice. Watch for blossoms on Bloomwake and embers on volcanic ground. On the coast, jump near a pinwheel to send three paper fish into the air. Jump again to make them tumble in turn. Gentler motion leaves the display still.
- **Storm gear.** Lightning weapons, the Thunder Palm and Storm Mages do ⅓ less damage in dry weather and snow, 1 more in rain and 1⅔ more in lightning. A Storm Mage with a lightning book gets the bonus once. Equipment in the shop shows the current damage in the same units as the numbers over a monster.
- **Coins are worth 3 times the numbers written in this story** (monsters, quest rewards and treasure chests; but the merchant’s 100 coins, Cascade Garden, songbirds, windmill prizes, Wind Run prizes and bounties from the trials of Yore are the amounts you actually receive). Outside of practice and duels, a beaten monster drops coins worth its health plus its attack damage (at least 1), times 3. Barrett's Lucky Tail doubles them, and Pip's Lucky Crystal adds 2 more. The coins pop out and fly to him, and when he's hurt, monsters sometimes drop a little health too.
- **Levelling up:** beating monsters outside the practice ring and duels gives xp (bosses give extra). Levels have no ceiling. Each new level offers a choice of two boosts, and once Bobert has a path (see Amberfall), some levels give a special ability instead, like the knight's **Shield Bash** (level 3: tap block twice to charge behind the shield), the rogue's **Sneak Attack** (level 5: double damage on monsters that haven't noticed you) or the paladin's **Divine Smite** (level 5: every 10th attack that lands does 7 more damage).
- Past level 10, pick between permanent upgrades to health, attack power, counter hits and healing on a win. The pause menu groups repeat choices and shows both the equipped combo and a move for the chosen path.
- **Combos.** Each of the 51 weapons, spell books and techniques has a chain of two to four taps. Wait a beat after the first strike for a different attack. Watch for the follow-up near Bobert. A miss on a big melee finish leaves him open for the next half second. Arrows deal ⅔ damage. Charge the Power Bow for up to 2⅔ damage and a chance to knock a monster over. The Weapons page in the editor changes the stats of all 51 and the bow while you play.
- **Battle songs.** After the first tap, wait for gold and tap again. Follow any mint cues to finish the tune. The 51 pieces of gear share twelve songs. Try Crescent for a wide sweep, Lion Leap to close a gap, Stone Drum to push a crowd away or Undertow to draw it in. Skipping Star bounces to a second target. Briar Patch tangles small foes and Ice Bloom freezes them. Ember Fan sends sparks ahead. Forked Sky gains a bolt in rain. Dream Waltz slows the world for a counter. Sun Guard catches blows and Northern Lights fuels the ultimate. A tune plays once per connected finish, even on a fan or a sweep. The bow keeps its draw and volley.
- **Edit combo.** In the weapons bag, pick any tap and choose a move. Each weapon keeps its own sequence in the save. Moves can repeat. The last tap always gets the finishing power, even after you rearrange the attacks. A thrust trades ⅓ damage for extra reach. A slash hits for ⅓ more up close. A sweep covers a wide arc with normal reach and damage.
- **Paths.** Knights counter a block with a rush. Berserkers run into a spinning finish. Rangers switch from a blade to a volley. Rogues turn a roll into a shadow strike. Paladins finish with a circle of light. Fire mages spread a fan, frost mages pierce a line, summoners direct their spirits, musicians delay a note for a wider chord and storm mages chain their last bolt. Tiger monks pounce, cranes roll into flying kicks, turtles counter with a shell kick, dragons send a fireball through a crowd and sages cast a spirit bolt by standing still.
- **Reading a fight.** Watch the border fill and listen for the last beat. A brief white flash marks impact. Low splashes and rings can be jumped. Get out of a charge lane, stripe or sweep, or roll through the hit. The boss bar names the move and shows when to strike. Ordinary enemies use an exclamation point and three dots. Meeting a monster unlocks its Field Guide page. Ward teaches Bobert about spiders. Matching a weakness deals extra damage. A finisher or counter can knock a monster down, with time to get back up before it can fall again.
- **Another round.** On the seasonal islands, a lost guardian fight keeps its quest and restores the boss in its clearing. Reopening an active hunt from a save also starts the fight fresh. Ward waits for Bobert to speak to him again.
- **Between attacks.** After their vulnerable pause, mobile monsters and bosses briefly back away. A retreating foe can’t hurt Bobert by brushing past him. Follow with a thrust or wait for the next charge. Rooted foes stay put. Hits and blocks push Bobert and his opponents 40% less far sideways.
- Cave spiders, jungle panthers and royal guards hunt in pairs. When one winds up, the other circles for a better angle. Watch the ground and listen for the next warning.
- At half health bosses change their tactics. The Slime rushes, the Sea Serpent sparks a ring, the Kraken sweeps a cross and Charibdis spits a fan. Oak weaves rings between spins and the Viniac crosses its roots. Jackson charges, Velizar splits its fireballs, Clawdia draws a sand ring and Stuart calls guards and rushes behind his shield. Thomage reverses his spells and teleports. In Amberfall, Gloopus and the Colossus cross their attacks, Duskwing dives between echoes, Old Rumble sends out a shock wave, Queen Skitter doubles her webs and Goldfang swipes in a wide arc.
- A boss gets a big health bar at the top of the screen. The marks show when the next stage starts. The bar also shows the attack and rest symbols.
- **Camera and combat effects.** On touch screens, drag to look around, pinch to zoom or tap with two fingers to look ahead of Bobert. Open **Pause → Performance** for a steadier view, gentler weather and a choice about the brief pause when a hit lands. A Perfect Dodge still slows time.
- **Field guide.** Opening the book from Pause stops time. Bobert sketches each of the 48 different opponents he meets. Look up an attack to learn how to dodge it, what the monster is weak to and how to use the equipment Bobert’s carrying. A win earns a star. A question mark gives a clue to the creature’s home.
- There's a **save point** (a glowing crystal on a stone stand) on every island: the village, the tower island, every little island, the jungle, the fire island, the dream dimension, the Deep, Tulane Kingdom and Amberfall (the beach, the Hall of Paths, the Echo Arena and all three villages), plus two in Frostreach. Walking up to one saves the game straight away, under the name of the adventure you're playing (the first one asks you to name it).
- Every island has its own shape, with long headlands sticking out into the sea, and its land rolls up into hills (in half-block steps, so Bobert can walk up them without jumping) with rocky plateaus whose cliffs are steep on some sides and ramp up gently on others. Beaches, villages, roads, castles and other important places stay flat. The map shows the hills paler the higher they go.
- If Bobert is knocked out, the screen names the last stone he touched. He wakes there on foot with full health and a fresh start to the fight, even across worlds. Before his first stone he wakes in Crestview. Practice fights return him to the drum.
- Characters give clues rather than directions. The quest panel and its arrow always show what to do next, and the map (M) shows where everything is.
  - Open the list to choose a different job. Continue remembers the job you picked if it is still active.
  - Between the big story quests, a **Next** line says who to see (Finn after the merchant, Finn again after Keegan, Master Oak after the jungle, the merchant after Velizar).
  - When what you're after is somewhere else (across the sea, down in the cellar, in the cave or the dream), the map and arrow point at the way there first: Finn, the boat dock, the ladder, the cave mouth, the dream portal.
- Eels rear up high and crackle before they lunge, and only zap during the lunge. Sleeping bosses (Velizar, Clawdia) shrug off a sneak attack from far away and wake up.

## Prologue: Banished from Tulane
*Checkpoint: `intro`*
- The game opens in **Tulane Kingdom**, Bobert's home: a white stone castle with blue and gold banners, far across the sea.
- Tulane is a big island. A cobbled road runs from the pier up to the castle gate, through the town: **Westgate** and **Eastgate**, a square of six houses on each side of the road, with trees all round. Twelve townsfolk live there (Agnes, Bertram, Lottie, Percy, Ivy and Cedric in Westgate; Hazel, Gideon, Millie, Rupert, Tilly and Oswin in Eastgate), chat with Bobert and go to bed at night.
- Once Bobert has sailed to Tulane with the herald, there's more to do in town (and wild **royal slimes**, blue and gold, and **panthers** live out past it):
  - **Agnes** in Westgate: *The Scattered Scrolls* (find 6 scrolls the wind blew out of the royal library, round Westgate), then *Slimes in the Royal Gardens* (beat 5 royal slimes).
  - **Hazel** in Eastgate: *Gold for the Throne Room* (find 6 golden flowers round Eastgate), then *Eyes in the Woods* (beat 4 panthers).
  - Rewards (before coins × 3): 60, 80, 60 and 100.
  - **Merchants** (double the prices back home): **Martha**'s market stall (food) and **Silas**'s potions (Barrett's buffs: quick feet, tough scales, a lucky tail) in Westgate, and **Godfrey** the royal smith in Eastgate (everything the Crestview forge sells for your class, but not the bigger forge or the boss trophies).
  - More people stroll up and down the road: **Barnaby** the town crier, **Clementine**, **Pippa** and **Ambrose**.
- Bobert juggles swords for **King Stuart** and his son, the prince. One sword flies off... and hits the prince. (A mage juggles fireballs, conjured with magic, instead; a monk juggles stones. The narration says which.)
- The prince’s hands play three notes of the Aurora call. His hands stay apart when the fourth note should sound.
- The king banishes Bobert forever. Tulane soldiers march him to **Crestview Village**, while the story is told:
  > A sword slipped as Bobert juggled. The prince lost his life, and Bobert lost his home. The prince always clapped four times for the last trick. That night he only clapped three. The guards took Bobert far across the sea. There, you can make a name for yourself again. Help the people you meet. Grow strong enough to go home and defeat King Stuart. See that little village up ahead? That's where your story begins.
- The game opens on a title screen: Continue (the newest saved game), New adventure, or Load a saved game. A new adventure starts by picking a class (warrior, mage or monk; changing it later costs 300 coins, at the Hall of Paths), then Bobert's look (the first time); the intro plays once after that. Esc or the Skip button skips it.

## Chapter 1: The village in danger
*Checkpoint: `start`*
- **The Songbird Trail** begins beside the village well. Whistle at a nest to learn its note. The map offers clues to birds around the sea tower, jungle, dream, volcano, Deep and Tulane as those places open up. Each bird you find adds its own voice to the tune in the order you met them. The seventh brings the flock together. Each discovery earns 4 coins, the last earns 30, and you can play the tune again at any nest.
- **Crestview Inn** is the purple-roofed house facing the well. Bobert can wait for dusk or sleep until morning. These rests keep the last save crystal as his return point.
- Two shelves in Bobert’s room hold ten keepsakes. Look at an empty spot for a clue. Defeat the Gelationus Slime, Charibdis, the Viniac, Thomage, Velizar, King Stuart and the Hush for seven of them. The tower crystal, Pella’s Lantern Fair and the seven songbirds earn the other three. Tap a keepsake to hear its sound. The songbird sings the order you found the flock in. Choose one treasure to put on the stand outside, where it’ll still be waiting the next time you play.
- The soldiers leave Bobert in a village of stone houses on a big island with bays and headlands. Walk straight ahead to find the merchant under the striped awning.
- Up a lane north of the road to the dock is **Willowby**, a little village of six houses round a well. Its villagers (**Mabel**, **Tobias**, **Wren**, **Felix**, **Daisy** and **Rosie**) chat with Bobert and go to bed at night like everyone else.
- The merchant waits at the market stall and says:
  > Help! A Gelationus Slime swallowed our village's most precious artifact. I saw it wobble all the way up to the mountain cave! Crestview's in danger. Can you defeat that slime and bring back the artifact? I'll pay you handsomely!
- Nobody else will give Bobert a quest until the merchant has been helped.

## Chapter 2: The mountain cave
*Checkpoints: `merchant-quest`, `slime-fight`*
- Green splats and trail signs lead from the market around the forge and up to the cave. The quest arrow follows the lane and the map marks the entrance.
- At the windmill, stand in the ring and press T to try your weapon’s combo. Try the first attack again, wait for the gold cue, then attack once more. The mill remembers the first lesson and awards a ribbon and 15 coins once per class. Both lessons can be replayed.
- Two lanterns and a green slime sign mark the mouth of the mountain cave. Glowing mushrooms and crystals grow along the tunnels. The green trail continues to the slime pool.
- Three chests sit in side rooms guarded by cave spiders. The cave map shows which chests you’ve opened. The arrow takes you around the corners on the way to the slime, the dropped artifact and the way back outside.
- The Gelationus Slime leaps for the spot it marked. Dodge the landing and hit it while it rests. Watch for a rush as it gets weaker. The stolen artifact is still inside.
- Bobert slays it, grabs the artifact and brings it back to the merchant for 100 coins.

## Chapter 3: Helping the village
*Checkpoints: `merchant-done`, `geared-up`*
- Look beyond Crestview for four flags. The four camp givers stay by their flags at night. The villagers share directions, including one rumor about a flower that never opens in sunshine.
  - Pip’s sea glass camp is just north of the dock. Play the short, tall, middle and short pieces of **Singing Glass** to finish the prince’s tune. Later, rescue **The Runaway Minnow** by standing on three glowing shell pads in turn to lift the tide gates. Tie the toy boat to its mooring. After seeing the mystery crystal he moves to the plaza and keeps offering his jobs there.
  - Jonah’s red flag marks a cabbage patch beside the slime meadow. Clear five blue slimes. In **Slime on the Rebound**, pop up each of three boards as the last slime arrives. It bounces toward the next gap. A miss gives Bobert a little more time on the next try.
  - Elda waits beside the rainbow stones with her riddle book. Step on the stones in order, then backwards.
  - At the blue spring on Willowby lane, help Julian with **A Turn for the Well**. Rotate the bends to carry the stream to the waterwheel. Filled bends lock and the wheel keeps turning when Bobert comes back.
  - Follow the water beyond the wheel into **Cascade Garden**. Rotate seven stones, including a fork, to water two giant flowers at the same time. Here a wet stone can still turn. Progress survives a save. Solving it uncovers a waterfall and rainbow and gives 150 coins once. Use the fork again to ride the fountain.
- **Rain Lily.** Far south of the rainbow stones, rain or thunder opens a copper flower on a hill. Take its seed for 180 coins and five minutes of Quick Feet, once per adventure.
- **Lost constellations.** Look for starlight in the jungle, on Fire Island, in Tulane, and on Bloomwake, Sunspire and Frostreach. The map offers a local clue. Catch each star at the top of its arc to draw a picture and recall a moment with the prince. Revisit a picture to replay the memory. All six together add 1 maximum health and bring back Bobert’s juggling act when he stands still.
- **Quest gear.** Pip gives Bobert a Quick Dagger for the glass tune and a Knight’s Sword for rescuing the Minnow. Jonah gives him a Shield for clearing the meadow. A mage gets books and a monk gets techniques and guards. Each weapon goes into all three bags in its matching form. Bobert keeps what he was holding. If he already has the reward for his current class, he gets double the quest coins.
- The blacksmith sells a shield and a bow (it never runs out of arrows).
- **A mage doesn't shop with the blacksmith.** The **Bookseller** stands at the forge instead and sells spell books: books of spells for the staff (see below), the **Book of Warding** (a glowing magic ward to block with, like a shield) and, once the library is bigger, the **Book of Strong Warding** and the **Book of Stoneskin** (2 more health). No bow.
- **A monk doesn't shop with the blacksmith either.** The **Mentor** stands at the forge and teaches techniques: new ways to punch and kick (see below), the **Iron Guard** (block with your arms, like a shield) and, once the training hall is built, the **Stone Guard** and **Inner Strength** (2 more health). No bow. A monk's starting combo is a jab, a cross and a spinning kick that sends monsters flying.
- **Spellbooks.** The first book holds 9 bolts. Each book keeps its own charges across gear changes and saves. The library refreshes at dawn, including after a night at the inn. Recovery boosts can refill a book sooner. A spent book still casts a weaker spark. Rare books pay one charge for an entire combo.
- Pay 60 coins to build a bigger forge (a mage: a bigger library; a monk: a training hall): it unlocks the big weapons on the weapon rack, the Power Bow (warriors only), Iron Shield and Knight Armor (or the mage's and monk's upgrades).
- The forge has a **weapon rack** (the first thing in its menu; a mage's **spell books**, a monk's **techniques**). Counting the Aurora gear, each class has 17 choices. Bobert keeps every one he gets and picks which one to use, at the forge or in his **bag** (press B, or the pause menu).
  - **Warrior, simple weapons:** the Wooden-Handled Sword (the one you start with, 1 damage), the Quick Dagger (20 coins: ⅔ damage, very fast, short reach), the Spiked Club (30: 2⅓ damage, slow) and the Long Spear (50: 1⅓ damage, very long reach).
  - **Warrior, from the big forge:** the Knight's Sword (60: 2 damage), the Battle Axe (110: 3⅓ damage, slow), the Wind Katana (150: 1⅔ damage, very fast, long reach, no push) and the War Hammer (200: 4⅓ damage, very slow, sends monsters flying).
  - **Mage, first spell books:** a mage always carries a staff; the book they read from changes its magic, and how the staff looks. The Book of Sparks (the one you start with, 1 damage), the Book of Quick Sparks (20: 1 damage, very fast, 12 bolts before a rest), the Oakroot Tome (30: 2 damage, slow, 6 bolts) and the Far-Seer's Book (35: 1 damage, bolts fly twice as far).
  - **Mage, from the big library:** the Wizard's Grimoire (60: 2 damage), the Book of Embers (110: 2 damage, bolts burn every monster nearby), the Book of Gales (140: 2 damage, very fast, 12 bolts) and the Book of Meteors (150: 4 damage, very slow, 2 charges).
  - **Monk, first techniques:** the Open Hand (the one you start with, 1 damage, fast), the Swift Palm (20: 1 damage, very fast, short reach), the Stone Fist (30: 2 damage, slow, sends monsters flying) and the Crane Kick (35: 1 damage, very long reach).
  - **Monk, from the training hall:** the Tiger Claw (60: 2 damage), the Mountain Breaker (110: 3 damage, slow, sends monsters flying), Whirlwind Feet (140: 2 damage, very fast, long reach) and the Thunder Palm (150: 4 damage, very slow, sends monsters flying).
  - **Boss trophies** can't be bought. Beating a boss wins one (for whichever class you play):
    - the **Viniac**: the Thorn Blade, the Book of Thorns or the Way of the Vine (2 damage, beating a monster heals 1 health)
    - **Charibdis**: Charibdis's Fang (3⅓ damage), the Book of Tides or the Tide Palm (2 damage each). They briefly freeze ordinary monsters.
    - **Velizar**: the Dragon Blade (2⅔ damage), the Dragonfire Tome or the Dragon Fist (3 damage each). They burn nearby monsters for 1 damage.
    - **Thomage**: the Dream Blade (2⅔ damage), the Nightmare Tome or the Dream Step (3 damage each). Lightning jumps to a second monster.
    - **The Hush** brings the light of the aurora to Starhaven. Turn in Tavi’s quest to earn all three forms of the ultimate weapon.
    - **King Stuart**: the King's Greatsword (5⅓ damage, very long reach), the Royal Spellbook (4 damage, 12 bolts) or the King's Strike (4 damage, long reach)
  - **Royal weapons**, once King Stuart is beaten (they're on the rack from the start, locked, so you know they're coming):
    - **Warrior, from the royal armory:** the Sunforged Blade (220: 4 damage, fast, long reach, burns every monster nearby), the Frostbrand Halberd (240: 2⅔ damage, very slow, very long reach, freezes monsters for 2½ seconds) and the Storm Hammer (300: 5 damage, slow, sends monsters flying, lightning jumps to a second monster).
    - **Mage, from the royal library:** the Book of the Sun (220: 4 damage, burns), the Book of Blizzards (240: 3 damage, fast, 11 bolts, freezes) and the Book of Starfall (300: 5 damage, slow, 1 charge, bolts fly twice as far, lightning).
    - **Monk, from the royal court's masters:** the Sun Palm (220: 4 damage, fast, burns), the Frost Kick (240: 3 damage, very long reach, freezes) and the Storm Fist (300: 5 damage, slow, sends monsters flying, lightning).
- **Royal treasures**: once King Stuart is beaten, Tulane's royal treasury sends its finest things to the forge (a toast says so). They're kept for good once bought:
  - **Warrior:** Royal Plate (180: 2 more health, needs the Knight Armor), Golden Gauntlets (200: every hit does 1 more damage), Swift Boots (120: walk and run 15% faster).
  - **Mage:** Royal Robes (180: 2 more health, needs the Book of Stoneskin), the Crown of Focus (160: 3 more bolts before a rest), the Hourglass Charm (140: magic rests 30% faster).
  - **Monk:** the Royal Gi (180: 2 more health, needs Inner Strength), Iron Wraps (200: every hit does 1 more damage), Wind Sandals (140: walk and run 15% faster, strike 10% faster).
  - **Everyone:** the Amulet of Mending (150: health comes back twice as fast) and the Phoenix Feather (250: once a minute, a hit that would knock you out leaves you on 1 health instead).
- Hana sells apples, bread and berry pie, which heal you (carry up to 5).
- Every five minutes day turns to night. At night everyone in town (even the shopkeepers) goes to bed and monsters get stronger.
- Monsters that spot Bobert keep chasing him until he gets far away.

## Chapter 4: The mystery crystal
*Checkpoints: `crystal-quest`, `tower-top`*
- A road leads from town to Captain Finn's dock.
- Finn asks Bobert to fetch the mystery crystal from the top of a huge tower on an island out at sea.
- Bobert jumps off the dock and swims there, underwater, past lots of sharks and a few electric eels. The eels turn back into deep water near the beach. Bobert rises into the shallows and wades onto the sand.
- After talking to Finn once, Bobert can swim from any beach.
- **Reef songs.** Swim or sail between the coral pipes to ride a current. The three notes on the tower crossing lead to longer, winding tunes out to the six islets, the whirlpool, the serpent, the Kraken and the trench. Play a route in either direction to chart it on the map and earn 18 coins once. Watch for a manta leaping ahead, schools of fish and gardens of coral below. Rain and storms speed up the currents. The sea gives no speed boost during a boss fight.
- **Moonwake.** Look south of the dock at night or in rain or lightning. Steer through the three gold knots to free a ghost ship. Each chain stays loose across dawn and saves. The first rescue gives Bobert a permanent head start in open water. Once a day, free the ship to get five minutes of Fast Fins.
- Stone gargoyles guard the tower's spiral stairs. They fly around the outside of the tower to reach you. Duck behind stone to break their line of sight before they mark a spot to strike.
- Bobert brings the crystal back, and Finn lets him keep it. This unlocks free **fast travel** between visited save stones, including the dream, the Deep and the dungeons. Approach a stone on foot and use it to see the routes. A trip sets the new recovery point without overwriting a manual save. The journal shows where Bobert will wake up.
- **Bobert’s sailboat.** Once Finn gives back the crystal, spend 20 coins at the end of his dock to build a skiff. Call it back there for free. Dash catches more wind. Use near a beach to step ashore, or in open water to choose a route or dive overboard.
- **Fighting at sea.** Attack sends a wide bow wave toward sharks and eels. When a wake closes in, steer out of the ring or Brace on the gold cue to reflect the hit and catch a three-second tailwind. The low warning note rises on the cue. Dive to take on sea bosses.
- Pip, who collects crystals, gasps when he sees it. He tells Bobert about Old Man Keegan, who lives under the old trapdoor by the road, and opens a crystal shop: a little stall on the plaza, where he works from then on.
  - **Heart Crystal** (80 coins): 1 more max health, up to 2 of them.
  - **Magic Crystal** (30 coins): fills your magic all the way. (It needs a magic conduit, see chapter 11.)
  - **Frost Crystal** (30 coins): Frosty Feet for five minutes, so lava can't burn you (see chapter 12).
  - **Swift Crystal** (120 coins): walk and run a little faster, for good.
  - **Sea Crystal** (90 coins): swim much faster, for good.
  - **Lucky Crystal** (150 coins): every monster drops 2 more coins, for good.

## Chapter 5: Old Man Keegan
*Checkpoints: `crystal-done`, `keegan`*
- The crystal opens the trapdoor outside town.
- Down the ladder is Old Man Keegan's cozy cellar.
- Keegan tells of Charibdis: a fish with a huge mouth, covered in eyes, whose whirlpool sinks ships.
- Charibdis lives in a flooded sea cave, locked with a key.

## Chapter 6: The key
*Checkpoints: `kraken`, `charibdis-gate`*
- The key was swallowed by either the Kraken or the Sea Serpent.
- The Kraken (10 hits) slams its tentacles down where a red circle shows: 5 damage.
- The Sea Serpent (10 hits) is a huge, fast eel.
- Defeating either one drops the golden key.

## Chapter 7: Slay Charibdis
*Checkpoints: `charibdis`, `charibdis-done`*
- The key opens the gate to Charibdis's big flooded cave.
- Charibdis (30 hits) lives in a big flooded cave and spins a whirlpool that hurts anyone caught in it every 3 seconds.
- The whirlpool normally spins for 5 seconds, then stops for 9. Swim through the outer gold hoop, then the inner mint hoop to calm it early. Watch for them to switch sides in the second stage.
- While it spins, the water shields Charibdis, and it spits water balls at anyone outside.
- While it's stopped, Bobert can attack, but Charibdis bites anyone who gets too close (3 damage).
- Bobert slays Charibdis and tells Keegan, who gives him his treasure (150 coins).

## Chapter 8: The jungle island
*Checkpoint: `jungle`*
- Captain Finn takes Bobert through the sea currents to a wild jungle island. Flowering vines hang over the trails. Look up at the temple and the crowned frog looks right back.
- Giant Venus fly traps can't move and bite slowly, but each bite does 5 damage. One hit defeats them.
- Snakes and gorillas roam the jungle. An old temple hides treasure.
- Bobert defeats all the fly traps and Finn brings him home a hero. (Came home before they were all gone? Finn at the dock sails you back.)
- Finn takes Bobert to the jungle the first time. After that, the jungle appears on the skiff’s chart for return visits.
- *Checkpoint: `boat`*

## Chapter 9: Master Oak
*Checkpoint: `oak`*
- Deep in the jungle, Master Oak waits in his clearing.
- He knows the spin attack, but only teaches it to someone who beats him in battle.
- Oak is very strong (10 damage a hit) but slow, and only has 8 health. He has to charge up every spin, even the first one: his staff glows while it charges.
- When Bobert wins, Oak teaches him: hold the sword button, then let go to spin.
- Then Oak teaches his second move, the **Sky Strike**: jump, then swing in mid-air to dive down and slam everything nearby. To pass, Bobert smashes Oak's three training posts (only a Sky Strike breaks them). Oak pays 60 coins.
- *Checkpoint: `sky-strike`*

## Chapter 10: The Viniac
*Checkpoint: `vine`*
- The Viniac, the boss of the jungle, grows to the east: a giant carnivorous plant (70 health). Up to three of its arms can be coming down at once.
- Its thorny arms slam down like the Kraken's (5 damage). A red circle shows where.
- Lure two warnings together, then dodge both slams. The vines tangle where the circles overlap and leave the flower exposed.
- When the Viniac is beaten, a shimmering portal opens where it grew.

## Chapter 10½: Master Jackson
*Checkpoint: `jackson`*
- After the Viniac, Oak tells Bobert about his old friend Master Jackson, who trains alone on a little island far east of the village.
- Jackson only trains Oak's students. He challenges Bobert to a duel: he dodges every sword swing, arrow, magic bolt and Sky Strike. Only a spin attack (it comes from every side at once) can hit him. He has 6 health, and darts in with quick jabs of his wooden practice sword (2 damage).
- When Bobert wins, Jackson teaches him the **Perfect Dodge**: roll through an attack just as it lands, and time slows down for a moment, and his next swing is a big counter-attack (2 extra damage). Jackson pays 60 coins.

## Chapter 11: The dream dimension
*Checkpoints: `dream`, `dream-powers`*
- The portal leads to floating pastel islands in a starry purple sky, joined by rainbow bridges. Little lights wake up as Bobert crosses beneath a sleeping pink planet.
- Aleli at the shrine sells a **magic conduit** (60 coins). It holds up to 100 magic points (it comes with 50), and gives Bobert his one dream power: the **Star Burst** (press L, 25 magic). A ring of starlight blasts every monster around him (3 damage, and it throws them back) and wraps him in a star shield that blocks the next hit.
- Every monster Bobert defeats (once he has the conduit) gives magic points: its health plus its damage, divided by 4, and at least 1.
- The Dream Keeper's quests each teach one dream ability. None of them needs a new key:
  - Catch the fallen stars: **Double Jump** (jump again in mid-air).
  - Chase away the nightmare wisps: **Dream Dash** (Bobert's roll becomes a long dash that hurts monsters he goes through).
  - Jump up the cloud stones to the summit: **Dream Heal** (the Star Burst heals 2 health too).
- Then the Dream Keeper's last quest: **Thomage, the Nightmare Mage** (40 health), who wants the whole dream for himself. He floats over the middle island, out of reach of a sword, and casts spells (his staff glows first): a fan of star bolts (2 damage; roll through them!) and rune circles that light up around Bobert and erupt (2 damage). After three spells he sinks down, tired: that's the moment to hit him with the sword. Arrows, the Star Burst, or a jump and a swing reach him in the air. At half health he casts faster and teleports. Gold runes trace Bobert’s steps. Lead the trail under Thomage to bring him down early. The Dream Keeper pays 200 coins.
- *Checkpoint: `thomage`*
- Wandering wisps float around the islands and come back after a while, so there's always a little magic to collect.

## Chapter 12: The fire island
*Checkpoints: `fire-island`, `velizar`*
- When the Viniac falls, the old volcano across the sea wakes up. Captain Finn on the jungle beach can now take Bobert to the fire island (or he can sail his boat there).
- The island is dark rock and black sand, with a smoking volcano, spitting pools of lava and gold sulfur crystals. Black horns of basalt ring Velizar’s lair. Walking on lava burns (1 damage at a time, and it pushes you back out). Jump over the rivers, or use Pip's Frost Crystal.
- Now and then (it's rare), a **lava monster** climbs out of a lava flow: a lump of rock with glowing cracks (4 health, 2 damage). Never more than two at a time.
- Other fire monsters live on the island too: **ember bats** (swoop and nip, 2 health), **magma slimes** (hopping molten blobs, 3 health, 2 damage) and **obsidian golems** (slow and tough, 8 health; they pound the ground around them for 3 after a red circle shows).
- **Ani**, who studies the volcano, asks Bobert to defeat **Velizar**, the dragon who lives in the lair beside the volcano.
- **Velizar** (33⅓ health) sleeps until Bobert comes close. He stomps after you (but never leaves his lair) and breathes fire: first he rears up and the ground in front of him glows red, then flames pour out (4 damage). Step out of the red, then hit him while he catches his breath. Get too close in front of him and he bites (2 damage). When the fireballs split, watch for a shadow. The dragon takes to the air and dives at the spot he marked. Step clear, then rush in while he lands. Ani pays 200 coins, and tells Bobert the merchant in Crestview has been asking about him (the quest log points back to the merchant).

## Chapter 13: The Deep
*Checkpoint: `deep`*
- Schools of fish scatter around Bobert as he makes his way through coral fans toward the wreck’s glowing portholes.
- Once Velizar is beaten, the **merchant** has one more story: long ago a Tulane treasure ship sank far out at sea, into **the Deep**, carrying the **Star of Tulane** (the kingdom's royal jewel). Bring it back, and the tale will cross the sea to Tulane.
- The way down is out at sea, south of the island, where bubbles rise from a dark swirl on the seabed (a ring of foam shows it on the surface). Swim over it and press T to dive. A bubble lift where you land takes you back up.
- The Deep is the bottom of a sea trench: dark sand, rock cliffs all round, kelp forests, glowing coral, anemones and mushrooms, rising bubbles and faint beams of sunlight from far above. There's a save point, and a treasure chest (60 coins).
- **Sand crabs** (3 health) scuttle sideways and pinch, and **anglerfish** (4 health) float in the dark with glowing lures and lunge to bite (2 damage).
- The sunken ship lies on its side at the far end, its mast snapped and its blue-and-gold sail in tatters. In front of it sleeps **Clawdia the Giant Crab** (30 health), half buried. Her shell shrugs off a sneak attack and she wakes up. She scuttles after you and lifts her huge claws: a red circle shows where they'll slam down (4 damage), then they're stuck in the sand for a moment (hit her now!). Get close to her face and she snaps (2 damage). At half health she gets faster.
- Beat Clawdia and the **Star of Tulane** turns up in the sand. Bring it to the merchant for 150 coins.

## Chapter 14 · The King of Tulane
*Checkpoint: `tulane`*
- Follow the blue and gold road from the pennants on the pier to the castle. The king’s crest hangs over the gate.
- When the Star of Tulane is back, the tale crosses the sea: a **herald** comes to Crestview Village to take Bobert back to Tulane by ship. (Captain Finn can sail there too, from then on.)
- **King Stuart** waits on his throne. Talk to him and he fights (40 health):
  - his big shield blocks every hit from the front: get behind him, or use a spin attack or a Sky Strike;
  - he raises his sword (the ground in front of him glows red), then sweeps it (3 damage);
  - at half health he calls two Tulane guards (4 health, 2 damage). Lure his charge through a guard to topple them both.
- When he's defeated, the courtyard celebration begins. The people of Tulane remember who Bobert really was, and welcome him home. Bobert wears a gold circlet from then on. The adventure goes on.
- **Winston** is in an iron cage in the west of the courtyard the whole time. Before the king is beaten he can only tell you why he's locked up.

## Winston and the four seasons

*Checkpoints include `winston` at the cage, `spring` on Bloomwake, `summer` on Sunspire and `isle` on Amberfall.*

- Open Winston’s cage after beating King Stuart. Talk to him again to sail to **Bloomwake**. Winston charts the crossings in seasonal order. Captain Finn can take you back to places you’ve visited.
- **Spring on Bloomwake.** Help Briar wake three sleeping buds in any order. Return to Briar, then free **Thornhart** of a shard caught in his antlers. While the roots rise, put a blossom behind you. Thornhart locks onto that path when the roots burst. Step aside so his antlers catch in the petals. Two root circles appear in his second stage. Briar keeps the green shard and Winston finds the summer wind.
- **Summer on Sunspire.** Sol needs the lights lit in order, from Sunrise through Noon to Sunset. A mistake puts them out. Report back, then dodge **Sunscale** as the giant scorpion charges across the clearing. In the second stage the stinger sweeps back down the same lane. Sol keeps the gold shard. Winston opens the autumn crossing.

## Autumn on Amberfall

- **Amberfall** is a huge island (far bigger than the jungle) of golden meadows and autumn trees, far across the sea. A warm autumn wind blows maple leaves across the stone roads. In the distance the hills fade into a haze the colour of honey. Winston waits on the south beach to sail you back to Tulane or home to the dock.
- The **Wind Run** lines the road from the beach to the Hall. Catch a gold hoop to race ahead in a gust of wind. Catch all eight in one run for 90 coins and a time to beat. Leaving the road or starting over resets the run. A save remembers a run in progress.
- **Crystal travel.** At a save crystal you can rest until dusk or the next morning. In Amberfall, crystals link the beach, the Hall, the Echo Arena and three villages. You can travel to the arena right away. Visit the other stops to unlock them. All trips are free. Travel itself leaves your last save where it was.
- A stone road leads north from the beach to the **Hall of Paths** in the middle: a ring of tall pillars round the glowing **Stone of Paths**. Touch the stone to choose a **subclass** (a "path"). Bobert tries each one on before you pick. The first path is free; changing it later costs **300 coins**. The stone can also **change your class** (warrior, mage or monk) for **300 coins**, and then you choose a path for the new class for free.
  - A **warrior** has five paths:
    - **Knight**: 2 more health, the shield blocks hits from every side, a steel helmet with a red plume.
    - **Berserker**: every sword hit does 1 more damage, swings 25% faster, a horned helmet.
    - **Ranger**: specializes in the bow. Comes with a bow (no need to buy one), every arrow does 1 more damage, and the bow draws twice as fast. A green cap with a red feather.
    - **Rogue**: 1 less health, but swings 50% faster and every sword hit does 1 more damage. A dark hood and mask.
    - **Paladin**: beating a monster heals 1 health, and every 5 monsters beaten charge a **Divine Smite** (the next hit does 5 more damage). A golden winged helmet.
  - A **mage** has five paths:
    - **Fire Mage**: bolts explode and burn every monster nearby for 1, every bolt does 1 more damage, a flame-red hat.
    - **Frost Mage**: bolts freeze a monster for a moment so it can't move or bite, 1 more health, an ice-blue hat. Bosses can't be frozen.
    - **Summoner**: two little glowing spirits circle Bobert's head and fly out to zap any monster that comes close (1 damage each, about every second and a half). A midnight hat.
    - **Musician**: bolts are music notes that play a tune. Every third note is a loud chord that hits every monster nearby for 1, and a chord that hits a monster heals Bobert 1 health (at most once every 5 seconds). A teal cap with a yellow feather.
    - **Storm Mage**: lightning jumps from the monster a bolt hits to one more monster nearby, for the same damage, and Bobert casts 20% faster. A storm-blue hat.
  - A **monk** has five paths:
    - **Tiger**: every hit does 1 more damage, strikes 25% faster, an orange striped headband.
    - **Crane**: punches and kicks reach much further, a Perfect Dodge counter does 2 more damage, a white headband with a feather.
    - **Turtle**: 2 more health, the guard blocks hits from every side, a green headband.
    - **Dragon**: every hit burns every monster nearby for 1, every hit does 1 more damage, a fiery red headband.
    - **Sage**: beating a monster heals 1 health, and health comes back even faster. A purple headband.
  - The subclass's hat is worn instead of the gold circlet (or the class's hat or headband).
- Fifteen more roads lead from the Hall, like the spokes of a wheel, to a shrine for each path. The warriors' shrines are down the **west** side of the island (north to south: the **Knight's Keep**, the **Berserker's Ring**, the **Ranger's Lookout**, the **Rogue's Hideout**, the **Paladin's Chapel**), the monks' little pagodas are across the **north** (west to east: the **Tiger's Den**, the **Crane's Perch**, the **Turtle's Rock**, the **Dragon's Gate**, the **Sage's Garden**), and the mages' are down the **east** side (the **Fire Spire**, the **Frost Spire**, the **Summoner's Circle**, the **Musician's Stage**, the **Storm Tower**). The rune stone in front of each one lets you choose that path too (or tells you about it, if it belongs to another class). There are five treasure chests: four hidden behind shrines, and one at the far north of the island.
- Tough monsters roam the meadows: **panthers**, **gorillas**, **obsidian golems** and big orange **amber slimes** (as tough as the Gelationus Slime), and **gargoyles** sleep on the tall old pillars along the roads. None of them start near the beach or a village. At **night**, **bats** come flapping out of the dark near you (as weak as gargoyles, but never statues); at dawn they fly away. There are five more treasure chests out in the wilds past the villages.
  - Gold-tipped gargoyles drop a ring of stones around you. Wait in the middle. Striped panthers whip their tails after pouncing. A gorilla in gold cuffs claps in front and behind at once, leaving room at its shoulders. The meadow golems send a ring of sparks out before their close-up pounds.
  - Underground, red spiders string webs across your path. Cross them before they snap tight. When a dungeon golem cracks the floor in two places, dash between the cracks and jump its next pound.
- Past the shrines, three more roads lead from the Hall to three **villages**, each with a cobbled square, a well, six stone houses, a save point, an elder with three quests, one after another (in Maplewood and Hollowmere a job, a puzzle, then a boss; Bram in Emberbrook starts with his boss) and two neighbours to chat with:
  - **Maplewood** (west, red and orange roofs). Elder **Rowan**:
    1. *Jelly in the Meadows*: defeat 4 amber slimes.
    2. *The Lantern Ring*: five lanterns in a ring out in the meadow. Touching one flips it and the two beside it. Light all five, then open the chest.
    3. *Gloopus the Slime King*: a huge crowned slime (120 health, 4 damage) in a clearing past the village. Every 20 health it loses, two little slimes splat off it.
    - Neighbours: **Fern** and **Tobin**.
  - **Hollowmere** (north, purple and blue roofs). Elder **Willa**:
    1. *Night Watch*: defeat 5 night bats. The crystal lets you skip to dusk and Willa stays awake on watch.
    2. *The Moon Moth*. Follow the moth across the meadow and wake the flower under it each time it lands. A mistaken touch leaves the open flowers alone. The moth remembers where it stopped if you save. Open the treasure at the center.
    3. *Duskwing the Bat Queen*: a giant bat with a silver crown (105 health, 4 damage) past the village. While she's after you, she calls two night bats every 5 seconds.
    - Neighbours: **Nell** and **Otis**.
  - **Emberbrook** (east, green and orange roofs). Elder **Bram**:
    1. *The Amber Colossus*: Bram asks for this one straight away (the ground is shaking!). A giant stone golem with amber crystals (140 health, 6 damage) past the village. Dodge the pound and watch for a second set of cracks that turns across the first.
    2. *Golden Acorns*: find 6 golden acorns in the grass round the village.
    3. *The Ember Stones*. Touch the pillar and follow the order of the four stones as they flare. Step on them in the same sequence. Touch the pillar again for a reminder. Open the chest.
    - Neighbours: **Poppy** and **Hugo**.
  - **Amberfall’s monsters** are tougher than their cousins back home. Even the little slimes and bats the bosses call can take several hits. Use the field guide to find a weakness and strike while they rest.
  - Each job and puzzle gives coins (60 and 40, plus 60 in each puzzle's chest), and each boss gives 150. The lantern puzzle also earns a Wind Katana, Book of Gales or Whirlwind Feet. The moonflowers earn an Iron Shield, Book of Strong Warding or Stone Guard.
- **Underground maps.** Open the map in any dungeon to see the rooms, puzzles, blocked gates, clear rooms and treasure. On the surface, Amberfall’s map shows the roads, each village and dungeon and the shrines for Bobert’s class.
- **Amberfall’s dungeons.** Choose a path and talk to Ida the explorer at the Hall of Paths. She sends Bobert on three expeditions in order. Each time, gather three pieces of a key near the village road, the puzzle and the clearing in any order. The pieces snap together and the arrow leads to the stone doorway past the village. Inside, each room opens the iron gate to the next one.
  - Return to Ida after each expedition. She pays 120, 150 and 180 coins and awards a Sunforged Blade, Frostbrand Halberd and Storm Hammer in order. Their magic and martial forms go into the other bags too. The same double coins rule applies to gear Bobert already owns.
  - Tracks mark the mine, crystal outcrops light the caves and sun patterns mark the vault. Follow floor arrows between rooms. The quest compass points to unfinished puzzles, then to the nearest way back, including the knotted rope once you can use it.
  - **Fight rooms**: walk in and the gates slam shut until every monster is beaten. Knocked out? The monsters go and the gates open: it starts over next time.
  - **Stone blocks**: push the blocks onto the glowing plates (stand next to one and press T; it slides one step away from you). An arrow shows the push direction and the block turns mint on a plate. A lever by the door puts them all back if one gets stuck.
  - **Braziers**: light every brazier with T, but each only burns for a little while (10 seconds): get them all burning at once. A flame gauge shows the time left and pauses in menus.
  - **Mirrors**: a crystal shines a beam of light across the floor; turn the mirrors with T to bend it onto the sunstone.
  - A **guardian** at the bottom, then the treasure chest (200, 250, then 300 coins) and a rope back up. There's a save point by the stairs down.
  1. *The Old Amber Mine* (past Maplewood, west): amber slimes, spiders and **amber golems** (small cousins of the Amber Colossus), a stone-block puzzle, and **Old Rumble**, a huge amber golem.
  2. *The Echo Caves* (past Hollowmere, north): braziers, spiders and golems, a bigger block puzzle, and **Queen Skitter**, a giant crowned spider who calls little spiders out of the walls.
  3. *The Sunstone Vault* (past Emberbrook, east): two mirror puzzles, braziers, panthers and golems, and **Goldfang**, a great golden panther.
- **Shops on Amberfall** charge **double** what the shops back home do (everything came a long way across the sea):
  - Every village has a **market stall** that sells Hana's food: **Tamsin** in Maplewood, **Corwin** in Hollowmere and **Juniper** in Emberbrook.
  - **Greta the blacksmith** in Emberbrook sells everything the forge in Crestview sells for your class (the weapon rack, the gear and the royal treasures), except building the bigger forge and the boss trophies. What the bigger forge unlocks still needs the one in Crestview built. Knocked out by a boss? It goes away until you talk to the elder again.

## The Echo Arena

- Turn west off the beach road or take a crystal straight to the drum. Press T and choose one of the bosses Bobert’s beaten. The ring has room for 18 different challenges, including the three dungeon guardians and The Hush. Beating Charibdis opens both the Kraken and the Sea Serpent challenges, whichever one dropped the key.
- On land, follow the gold edge of the compass mosaic. For the three swimming fights, look for the red and white buoys over the reef. A hit can send Bobert over the line. Swim or run back in to keep fighting, or stay outside to stop.
- Each class or path keeps its own best times. The banner shows your best time and briefly tells you how far ahead or behind you are at each quarter of the rival’s health. Beat a rival without taking a hit to earn a star. Early foes are tougher here. They still use their own attacks and call their usual helpers.
- After a loss, the field guide gives a tip for the stage you reached. Your last regular rival moves to the front of the rematches with an **Again** button. The trials of Yore keep their own places.
- A coral strip fills under a boss’s marked attack warning. When the boss is tired or down, a mint strip shrinks to show how long you have to strike. The timing follows slow motion.
- Bobert starts at full health. A victory, a loss or a walk out of the ring brings him back to the drum with his original health, food, magic and Divine Smite charge. He can practise without spending his Lantern Charm. Practice earns no coins, xp or quest credit. Saving during a round puts him at the drum on Continue.

## Amberfall’s Lantern Fair
*Checkpoint `fair` jumps ahead to lighting the lamps.*

- Pella, the lamplighter at the Hall of Paths, has a stack of paper lanterns ready for the fair. Choose a path to help her. Finish the three jobs in each village to bring one flame back to the Hall. For every expedition you finish with Ida, she brings back a piece of sun glass. Things you did before meeting Pella count too.
- Each of the three lamps around the Stone has a window for the flame and another for the sun glass. When all six windows glow, light the lamps in any order. Night falls and the paper lanterns float up into the sky. They come back every night.
- Pella gives you the **Lantern Charm**. Once each day it catches you when you’d be knocked out, leaving you with 1 health. It comes back at sunrise. You can check it in the pause menu.

## Frostreach and the missing music
*Checkpoint `frost` starts at the pier in Starhaven.*

- Bring back any village flame or finish one of Ida’s expeditions. Winston can now take you from Amberfall’s south beach to Frostreach. You can finish the fair whenever you like. Once you’ve made the crossing, Captain Finn knows the way too.
- Snow squalls sweep across a frozen lake. At night the northern lights dance over the firs. Hold the run button on blue ice to skate, then let go to turn or walk up to a friend. Look for four hidden chests, a crystal in the harbor and another below the owl roost. Lumi sells food and Fenn has a tip for skaters.
- **Mira’s little fleet.** Without the northern lights to guide them, Pea, Bean and Sprout are stuck on the snowbanks. Whistle to each puffin. They’ll waddle along in your tracks all the way back to Mira.
- **Sky Under Ice.** Tavi brightened his mirrors to guide ships in the fog. The glare woke an owl chick and its mother hid the aurora in the ice. Help Tavi by crossing the starred arches on Pine Run, Tide Run and Crown Run. Follow one, two and three gates respectively, with progress saved at each gate. A ribbon of light rises over each finished trail.
- **The Hush.** Trip a skating Rimehare with a thrust and interrupt a Frostkite in flight. At the northern roost an antlered owl guards the last frozen star. Her chick watches the fight and falls asleep when the star comes free. If you save near the roost, the owl will be waiting at full health when you return. Step inside the ring, dodge the crossing paths, then watch for both together. She steals the music. Stand on the gold star for the fourth beat of the prince’s call to make her bow longer. Each reply brings some music back, and three restore the full score. When she bows, strike back. Return to Tavi for the owl’s feather. Hold jump on the way down to glide, even when you’re back home.
- **The ultimate weapon.** Tavi weaves the feather’s light into Bobert’s gear. Three taps raise a gust and unfurl two wings of light. A warrior’s **Aurora Blade** sweeps a glowing circle. A mage’s **Aurora Staff** sends five rays through the crowd, hitting each monster once with the fan. A monk’s **Aurora Gauntlets** launch an icy comet that freezes ordinary monsters in a line. All three go into the bag together, ready when Bobert changes class. The local `aurora` practice shortcut starts at the windmill.

## The prophecy and the blade of Geef

*Checkpoint `prophecy` begins at the Frostreach landing after Tavi’s reward.*

- Show Winston the Aurora. He points out two gaps in its light and sends Bobert to **Master Cinder** on Sunspire. Cinder is a blacksmith for a warrior, a wandmaker for a mage and a martial artist for a monk.
- The heroes and smiths of Yore fought Geef for years. Only the Aurora could seal him away. After the heroes fell, Geef placed his soul in another blade. On the Day of Banishment his minions stole and broke the Aurora, freeing him. Both weapons need living vessels.
- Cinder explains the missing clap. The prince saw the thieves in the rafters and clapped three times to warn the guards. The fourth beat meant **run**.
- Recruit Briar and Sol in either order. With their shards, return to the four islands to wake three **sparks of Yore** in each season. The puzzles wait for Bobert and remember every finished step.
  1. At the middle bud on **Bloomwake**, give each vine exactly the water it needs using the one-, two- and three-drop stones. Each vine gets up to two pours.
  2. On **Sunspire**, circle each beacon to aim light away from Bobert. Pass it from Sunrise to Noon, then to Sunset and the forge.
  3. Beyond the Wind Road finish on **Amberfall**, use the fans to slide a maple leaf across the mosaic. Steer it onto three stars.
  4. At the end of Crown Run on **Frostreach**, play back three tunes on the low, middle and high ice keys. Watch the lights to play with the sound down. Replay a tune as often as needed.
- At the Echo Arena drum, choose the **trials of Yore**. Fight Thornhart, Sunscale, the Amber Colossus and The Hush with twice their usual arena health, 50% more base damage and 35% faster movement and attack cycles. Warnings last as long as usual. A first win against each earns 2,500 gold. Until Bobert buys Starsteel, each repeat win pays another 1,000 gold. Practice records stay separate.
- Buy **Starsteel** from Cinder for 10,000 gold and speak to the smith again. Reforging equips the current Aurora and gives every Aurora form 2 more damage. The shards, sparks, victories, purchase and reforging carry across saves and changes of class.
- **Ward** has found the weapon of pure evil. Its strike does 10000000000000000000000000000000000 damage. Ward pulls away across the Sunspire clearing. The blade has three seals. Dodge a stripe, then a cross, then a stripe followed by a turning cross. Just as at the owl’s roost, step onto the star for the fourth beat. Ward catches the blade and can save Bobert from one more cut that gets past his guard. After each sequence the blade sticks in the ground. A hit breaks one seal. If Bobert falls, talk to Ward to try again.
- Winning frees Ward and breaks the blade. Ward thanks Bobert and the credits name all 18 friends. A named adventure saves the victory. After the credits Bobert can keep exploring, with Ward back on the road to the mountain cave.

## The fourth beat

Open the map and choose **Fourth beat** to revisit a clue. The journal reveals new places as Bobert reaches them. Track one to put it on the compass. Each instrument waits for a different move. Once it wakes, listen for three notes or follow the stars and press Use when the fourth shines. A miss widens the window. The instrument remembers if Bobert leaves halfway through. Its story can be played again.

- **The split log** on Ward’s road opens with a Sky Strike. A woodcut puts Ward at the castle on the night a thief cut a chain. Earn **Rebound** and hold jump as a Sky Strike lands to spring back up.
- **The twin sails** north of the sea tower catch a Dream Dash. A scrap of the prince’s cape carries a map. Earn **Tailwind** and keep running out of a dash for a burst of speed.
- **The sleeping seed** in front of the jungle temple blooms once Thornhart falls. Ride the flower through the light. The stolen music ends with a drawing of a running boy and a familiar thumbprint. **Spring step** gives Double Jump extra height.
- **The broken mast** west of the wreck in the Deep needs the owl’s feather. Glide through its ribs. The ship’s log records the price of a safe passage to Crestview, one silver axe. **Snow sail** lets Bobert glide farther.
- After freeing Ward and answering all four instruments, visit him on the cave road. He tells Bobert what he promised the prince. He taps the first three notes and waits for Bobert to finish their duet.

## Echo Encore

Freeing Ward opens three cups at the drum on Amberfall. The featured cup rotates after a victory. Choose any cup and face three bosses in a row. The last opponent fights with the power of Yore.

- **Bloom Cup** starts with the Gelationus Slime, then Queen Skitter and Thornhart.
- **Blaze Cup** starts with King Stuart, then Goldfang and Sunscale.
- **Frost Cup** starts with the Kraken, then Old Rumble and The Hush.

Choose a gift between rounds or skip both to put wings on the trophy. Finish untouched to earn a star. The trophies stand by the drum, with best times and splits kept for each path. A loss, withdrawal or mid-cup reload returns Bobert to the drum with his original supplies.
