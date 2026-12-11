# Monsters

Every monster's stats in one place. To change a monster:

- **Change a number** in a Value column, or
- **Write a note** under a monster's **Notes** (for example "reduce knockback" or "make it jump").

Then ask Claude to "update the monsters from monsters.md". Claude changes the game to match, and marks each note as done.

Some things to know about the numbers:

- **Damage** is how much health one hit takes from you (a warrior starts with 6, a monk 5 and a mage 3). At night every monster does 1 more.
- **Speed** is in blocks per second. You walk at 6, run at 11 and swim at 4.5. At night monsters move 20% faster.
- **Notices you at** is how close you can get before it comes after you. Once it's after you, it keeps following until you're 30 blocks away.
- **Times between attacks** are the real times in the game. They already include "enemies attack 25% faster" (`MONSTERS.attackSpeed` in `src/config.js`).

## All monsters

These apply to every monster unless a monster below says otherwise.

| Stat | Value | Code |
| --- | --- | --- |
| Knockback when you hit a monster | 3.5 for the first two sword swings, 10 for the finisher (and a counter-attack), 9 for a spin, 7 for anything else | `Player.js` `strike`, `Monster.js` `hit()` |
| Can't hurt you by touching you while it's reeling from a hit | 0.35 s (bosses only flinch: 0.1 s, and a quarter of the knockback) | `Monster.js`, `stunTimer` in `hit()` |
| Knockback when a monster hits you | 9 | `Player.js`, `takeDamage()` |
| Time before touching you hurts again | 0.8 s | `Monster.js`, `CONTACT_COOLDOWN` |
| Gives up chasing at | 30 | `Monster.js`, `GIVE_UP_DISTANCE` |
| Stands still (to save work) when you're farther than | 250 | `Monster.js`, `ASLEEP_DISTANCE` |
| Isn't drawn when you're farther than (bosses always are) | 140 | `Monster.js`, `DRAW_DISTANCE` |
| Speed at night | ×1.2 | `Monster.js`, `NIGHT_SPEED` |
| Extra damage at night | +1 | `Monster.js`, `NIGHT_DAMAGE` |
| Attack speed | ×1.25 | `config.js`, `MONSTERS.attackSpeed` |
| Coins when defeated | (health + damage, at least 1) × 3 (+2 with Pip's Lucky Crystal). Quest rewards are × 3 too (but not the merchant's 100 for the slime). | `Monster.js`, `coinsFor()`; `config.js`, `COINS.earn` |
| Magic points when defeated (with a magic conduit) | (health + damage) / 4, at least 1 | `Monster.js`, `magicPoints()` |
| XP when defeated | health, plus the damage of its strongest attack divided by (the time between attacks + the warning before it lands), plus 25 for a boss, rounded, at least 1. A monster that only hurts by touching you counts a touch: its damage every 0.8 s. Masters in a duel give none. Each monster's XP is in its table below. | `Monster.js`, `monsterXp()` and each monster's `strongestAttack`; `config.js`, `LEVELING` |
| Comes back after it's beaten | its XP × 2 seconds, but never sooner than 30 seconds, where it first was (not while you're within 12 blocks of that spot). Only wild monsters: bosses, masters, quest monsters and lava monsters don't. Each wild monster's time is in its table below. | `Monster.js`, `addWild()` and `respawnSeconds()`; `config.js`, `MONSTERS.respawnPerXp`, `MONSTERS.respawnMin` and `MONSTERS.respawnNotNear` |

Notes:

-

## The village and the cave

### Gelationus Slime (the merchant's quest boss)

`src/entities/Slime.js`, `Slime.boss()`

| Stat | Value | Code |
| --- | --- | --- |
| Health | 10 | `config.js`, `QUEST.slimeHealth` |
| XP when defeated | 36 | `monsterXp()` in `Monster.js`: 10 health, plus a touch: 1 damage every 0.8 s, plus 25 for a boss |
| Damage | 1 | Monster default |
| Coins | 33 when it's beaten ((its health plus its damage) × 3, like every monster), and 100 more from the quest (not × 3: the merchant says 100) | `coinsFor()` in `Monster.js`, `config.js` `QUEST.rewardCoins` |
| Hop speed | 3.2 | `HOP_SPEED` (times a size factor) |
| Notices you at | 11 | `chaseRange` in `Slime.boss()` |
| Size | 0.7 | `size` in `Slime.boss()` |

Notes:

-

### Spider (in the cave)

`src/entities/Spider.js`

| Stat | Value | Code |
| --- | --- | --- |
| Health | 2 | `health` in the constructor |
| XP when defeated | 3 | `monsterXp()` in `Monster.js`: 2 health, plus a touch: 1 damage every 0.8 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 6 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | Monster default |
| Speed | 2.3 | `SPEED` |
| Notices you at | 8 | `CHASE_RANGE` |

Notes:

-

### Blue slimes (the farmer's slime hunt)

`src/quest/sideQuests.js`, `SlimeHuntQuest`

| Stat | Value | Code |
| --- | --- | --- |
| Health | 3 | `health` in `onStart()` |
| XP when defeated | 4 | `monsterXp()` in `Monster.js`: 3 health, plus a touch: 1 damage every 0.8 s |
| Damage | 1 | Monster default |
| Hop speed | about 2.4 | `Slime.js` `HOP_SPEED`, and `size` 0.38 |
| Notices you at | 10 | `chaseRange` in `onStart()` |

Notes:

-

## The sea

### Shark

`src/entities/Shark.js`. There are 18 (`SEA.sharks` in `config.js`).

| Stat | Value | Code |
| --- | --- | --- |
| Health | 3 | `health` in the constructor |
| XP when defeated | 4 | `monsterXp()` in `Monster.js`: 3 health, plus a bite: 1 damage every 1.2 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 8 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | `damage` in the constructor |
| Swimming speed | 1.8 | `PATROL_SPEED` |
| Chasing speed | 2.9 | `CHASE_SPEED` |
| Notices you at | 13 | `CHASE_RANGE` |
| Swims away after biting for | 1.2 s | `attackTime(1.5)` |

Notes:

-

### Eel

`src/entities/Eel.js`, `KINDS.eel`. Two live by the tower island.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 5 | `health` |
| XP when defeated | 6 | `monsterXp()` in `Monster.js`: 5 health, plus a lunge: 3 damage every 1.6 s + 0.6 s warning |
| Comes back after it's beaten | 30 s (its XP × 2 is 12 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 3 | `damage` |
| Swimming speed | 2 | `swim` |
| Lunge speed | 5 | `lunge` |
| Lunges when you're within | 3.5 | `3.5 * scale` in `think()` |
| Time between lunges | 1.6 s | `attackTime(2)` |
| Warning before a lunge (rears up high, crackling) | 0.6 s | `WINDUP` |
| Only zaps you during the lunge (not by bumping) | yes | `touchDamage` in `think()` |
| Notices you at | 7 | `notice` |

Notes:

-

### Sea Serpent

`src/entities/Eel.js`, `KINDS.serpent`. A big, fast eel. Beat it or the Kraken for the key.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 10 | `health` |
| XP when defeated | 36 | `monsterXp()` in `Monster.js`: 10 health, plus a lunge: 3 damage every 1.6 s + 0.6 s warning, plus 25 for a boss |
| Damage | 3 | `damage` |
| Swimming speed | 4 | `swim` |
| Lunge speed | 7 | `lunge` |
| Lunges when you're within | 7 | `3.5 * scale` |
| Time between lunges | 1.6 s | `attackTime(2)` |
| Warning before a lunge (rears up high, crackling) | 0.6 s | `WINDUP` |
| Only zaps you during the lunge (not by bumping) | yes | `touchDamage` in `think()` |
| Notices you at | 16 | `notice` |
| Size | 2 | `scale` |

Notes:

-

### Kraken

`src/entities/Kraken.js`. It doesn't hurt by touching you: it slams a tentacle down where you are.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 10 | `health` in the constructor |
| XP when defeated | 37 | `monsterXp()` in `Monster.js`: 10 health, plus a slam: 5 damage every 1.76 s + 1.3 s warning, plus 25 for a boss |
| Damage | 5 | `damage` in the constructor |
| Speed | 1.2 | `DRIFT_SPEED` |
| Notices you at | 20 | `NOTICE_RANGE` |
| Slams when you're within | 7 | `SLAM_RANGE` |
| Slam hits everything within | 2.4 | `SLAM_RADIUS` |
| Warning before the slam | 1.3 s | `WARNING_TIME` |
| Time between slams | 1.8 s | `SLAM_COOLDOWN` |

Notes:

-

### Gargoyle

`src/entities/Gargoyle.js`. Very weak, but there are several on the tower.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 1 | `health` in the constructor |
| XP when defeated | 2 | `monsterXp()` in `Monster.js`: 1 health, plus a nip: 1 damage every 0.96 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 4 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | `damage` in the constructor |
| Flying speed | 3.2 | `FLY_SPEED` |
| Wakes up when you're within | 9 | `WAKE_RANGE` |
| Flies back after hitting you for | 1 s | `attackTime(1.2)` |

| On Amberfall (14 on pillar tops) | 3 health, 2 damage, 5 XP, 15 coins (× 3 health, × 2 damage) | `ISLE.tough`, `toughen()` in `IsleBosses.js` |
Notes:

-

### Charibdis

`src/entities/Charibdis.js`. Most of its numbers are in `CHARIBDIS` in `src/config.js`.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 30 | `health` |
| XP when defeated | 57 | `monsterXp()` in `Monster.js`: 30 health, plus the whirlpool: 5 damage every 3 s, plus 25 for a boss |
| Whirlpool damage | 5 every 3 s | `damage`, `tickSeconds` |
| Whirlpool size | 6 | `whirlpoolRadius` |
| Whirlpool on, then off | 5 s, then 9 s | `onSeconds`, `offSeconds` |
| Whirlpool pull | 2.2 | `pull` |
| Can only be hurt while the whirlpool is off | yes | `shieldedWhileSpinning` |
| Bite damage | 3 | `biteDamage` |
| Bites when you're within | 4.8 | `biteRange` |
| Warning before a bite | 0.9 s | `biteWindup` |
| Time between bites | 1.8 s | `biteCooldown` (sped up) |
| Water ball damage | 1 | `spitDamage` |
| Spits a water ball every | 1.6 s | `spitEvery` (sped up) |
| Spits at you from up to | 22 | `spitRange` |
| Calls sharks and eels for help | no | `summonsHelpers`, `maxHelpers` |
| Wakes up when you're within | 16 | `WAKE_RANGE` in `Charibdis.js` |
| Everything waits (no whirlpool) once you're farther than | 45 | `LEFT_RANGE` in `Charibdis.js` |

Notes:

-

## The jungle

### Venus Flytrap

`src/entities/JungleMonsters.js`, `FlyTrap`. There are 8. It can't move.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 1 | `health` in the constructor |
| XP when defeated | 3 | `monsterXp()` in `Monster.js`: 1 health, plus a bite: 5 damage every 1.92 s + 1.4 s warning |
| Comes back after it's beaten | 30 s (its XP × 2 is 6 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 5 | `damage` in the constructor |
| Opens its mouth when you're within | 5 | `TRAP_NOTICE` |
| Bite reaches | 2.8 from its edge (3.25 from its middle) | `TRAP_BITE_RANGE` (plus half its size) |
| Mouth stays open before it snaps | 1.4 s | `TRAP_WINDUP` |
| Time between bites | 1.9 s | `TRAP_COOLDOWN` |

Notes:

-

### Snake

`src/entities/JungleMonsters.js`, `Snake`. There are 12.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 2 | `health` in the constructor |
| XP when defeated | 3 | `monsterXp()` in `Monster.js`: 2 health, plus a touch: 1 damage every 0.8 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 6 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | `damage` in the constructor |
| Speed | 2.6 | `speed` in `think()` |
| Notices you at | 9 | `chasing(toPlayer, 9, ...)` |

Notes:

-

### Gorilla

`src/entities/JungleMonsters.js`, `Gorilla`. There are 4.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 4 | `health` in the constructor |
| XP when defeated | 7 | `monsterXp()` in `Monster.js`: 4 health, plus a touch: 2 damage every 0.8 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 14 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 2 | `damage` in the constructor |
| Speed | 2.4 | `speed` in `think()` |
| Notices you at | 10 | `chasing(toPlayer, 10, ...)` |

| On Amberfall (10 of them) | 12 health, 4 damage, 17 XP, 48 coins, back after 34 s (× 3 health, × 2 damage) | `ISLE.tough`, `toughen()` in `IsleBosses.js` |
Notes:

-

### Poison Dart Frog

`src/entities/JungleMonsters.js`, `Frog`. There are 7.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 2 | `health` in the constructor |
| XP when defeated | 3 | `monsterXp()` in `Monster.js`: 2 health, plus a touch: 1 damage every 0.8 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 6 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | `damage` in the constructor |
| Hop speed | 3.2 | `velocity.set(dirX * 3.2, ...)` in `think()` |
| Time between hops while chasing | 0.9 s | `hopTimer` in `think()` |
| Notices you at | 8 | `chasing(toPlayer, 8, ...)` |

Notes:

-

### Panther

`src/entities/JungleMonsters.js`, `Panther`. There are 4 in the jungle, 14 on Amberfall (`ISLE.monsters.panthers`) and 6 in the woods round Tulane (`TULANE.monsters.panthers`).

| Stat | Value | Code |
| --- | --- | --- |
| Health | 3 | `health` in the constructor |
| XP when defeated | 6 | `monsterXp()` in `Monster.js`: 3 health, plus a touch: 2 damage every 0.8 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 12 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 2 | `damage` in the constructor |
| Speed | 3.4 | `speed` in `think()` |
| Notices you at | 11 | `chasing(toPlayer, 11, ...)` |

| On Amberfall | 9 health, 4 damage, 14 XP, 39 coins, back after 30 s (× 3 health, × 2 damage) | `ISLE.tough`, `toughen()` in `IsleBosses.js` |
Notes:

-

### Master Oak (in the duel)

`src/entities/JungleMonsters.js`, `OakFighter`. He doesn't flinch or get knocked back, but every second hit he leaps back out of reach.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 8 | `health` in the constructor |
| XP when defeated | none | a master, not a monster (`noCoins`) |
| Spin damage | 10 | `damage` in the constructor |
| Spin reaches | 3.2 | `OAK_SPIN_REACH` |
| Spin lasts | 0.8 s | `OAK_SPIN_TIME` |
| Start of the spin before the staff can hit (time to roll) | 0.18 s | `OAK_SPIN_WINDUP` |
| Time to charge each spin (even the first) | 2.4 s | `OAK_CHARGE_TIME` |
| Walking speed | 1.5 | `speed` in `think()` |
| Leaps back after every second hit (and his staff gets 40% of a charge) | 9 | `OAK_LEAP` |

Notes:

-

### The Viniac (jungle boss)

`src/entities/JungleMonsters.js`, `Vine`. It's rooted in place and slams its arms down where you are.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 70 | `health` in the constructor |
| XP when defeated | 98 | `monsterXp()` in `Monster.js`: 70 health, plus a slam: 5 damage every 0.64 s + 1.1 s warning, plus 25 for a boss |
| Damage | 5 | `damage` in the constructor |
| Wakes up when you're within | 20 | `chasing(toPlayer, 20, ...)` |
| Slam hits everything within | 2.6 | `VINE_SLAM_RADIUS` |
| Warning before a slam | 1.1 s | `VINE_WARNING` |
| Time between slams | 0.6 s | `VINE_SLAM_EVERY` |
| Most slams at once | 3 | `VINE_SLAMS` |

Notes:

-

### Master Jackson (in the duel)

`src/entities/JacksonFighter.js`. He dodges every sword swing, arrow and Sky Strike; only a spin attack hits him. He doesn't flinch, and he keeps out of reach while your spin is charged, so you have to let it go as he darts in to jab.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 6 | `config.js`, `JACKSON.health` |
| XP when defeated | none | a master, not a monster (`noCoins`) |
| Jab damage | 2 | `config.js`, `JACKSON.damage` |
| Coins | 180 (from the quest: 60 × 3) | `config.js`, `JACKSON.reward` and `COINS.earn` |
| Circles you at | 2.8 | `CIRCLE_DISTANCE` |
| Circles you at, when your spin is charged (out of its reach) | 5.6 | `WARY_DISTANCE` |
| Circling speed | 2.4 | `CIRCLE_SPEED` |
| Warning before a jab | 0.45 s | `WINDUP` |
| Jab reach | 1.5 | `JAB_REACH` |
| Rests after a jab for | 0.5 s | `RECOVER` |
| Dodge leap speed | 9 | `DODGE_SPEED` |

Notes:

-

## The fire island

### Lava Monster

`src/entities/LavaMonster.js`. Rare: it climbs out of a lava flow when you're near one (`FIRE.lavaMonsters` in `config.js`).

| Stat | Value | Code |
| --- | --- | --- |
| Health | 4 | `health` in the constructor |
| XP when defeated | 7 | `monsterXp()` in `Monster.js`: 4 health, plus a touch: 2 damage every 0.8 s |
| Damage | 2 | `damage` in the constructor |
| Speed | 2.6 | `SPEED` |
| Notices you at | 16 | `CHASE_RANGE` |
| Time to climb out of the lava | 1.4 s | `RISE_TIME` |
| Most at once | 2 | `config.js`, `FIRE.lavaMonsters.most` |
| Climbs out every | 12-28 s | `config.js`, `FIRE.lavaMonsters.every` |

Notes:

-

### Ember Bat

`src/entities/FireMonsters.js`, `EmberBat`. There are 7. It flies, swoops at you, nips, then flies off.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 2 | `health` in the constructor |
| XP when defeated | 3 | `monsterXp()` in `Monster.js`: 2 health, plus a nip: 1 damage every 1.28 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 6 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | `damage` in the constructor |
| Flying speed | 4.5 | `Math.min(4.5, ...)` in `think()` |
| Notices you at | 12 | `chasing(..., 12)` |
| Flies off after biting for | 1.3 s | `attackTime(1.6)` in `bitPlayer()` |

Notes:

-

### Magma Slime

`src/entities/FireMonsters.js`, `MagmaSlime`. There are 8. It hops after you.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 3 | `health` in the constructor |
| XP when defeated | 6 | `monsterXp()` in `Monster.js`: 3 health, plus a touch: 2 damage every 0.8 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 12 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 2 | `damage` in the constructor |
| Hop speed | 3.4 | `velocity.set(dirX * 3.4, ...)` |
| Time between hops while chasing | 0.8 s | `hopTimer` in `think()` |
| Notices you at | 10 | `chasing(toPlayer, 10, ...)` |

Notes:

-

### Obsidian Golem

`src/entities/FireMonsters.js`, `ObsidianGolem`. There are 3. Slow and tough; it pounds the ground around it.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 8 | `health` in the constructor |
| XP when defeated | 9 | `monsterXp()` in `Monster.js`: 8 health, plus a pound: 3 damage every 1.76 s + 0.8 s warning |
| Comes back after it's beaten | 30 s (its XP × 2 is 18 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Pound damage | 3 | `damage` in the constructor |
| Pound hits everything within | 2.8 | `POUND_RADIUS` |
| Warning before a pound (red circle) | 0.8 s | `POUND_WINDUP` |
| Time between pounds | 1.8 s | `attackTime(2.2)` |
| Walking speed | 1.4 | `speed` in `think()` |
| Notices you at | 12 | `chasing(toPlayer, 12, ...)` |

| On Amberfall (9 of them) | 24 health, 6 pound damage, 26 XP, 90 coins, back after 52 s (× 3 health, × 2 damage) | `ISLE.tough`, `toughen()` in `IsleBosses.js` |
Notes:

-

### Velizar (dragon boss)

`src/entities/Velizar.js`. Most numbers are in `VELIZAR` in `src/config.js`. He doesn't leave his lair.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 30 | `health` |
| XP when defeated | 56 | `monsterXp()` in `Monster.js`: 30 health, plus the flames: 4 damage every 2.56 s + 1 s warning, plus 25 for a boss |
| Flame damage | 4 | `flameDamage` |
| Bite damage (close in front of him) | 2 | `biteDamage` |
| Bite reaches | 3.8 | `biteRange` |
| Warning before a bite (jaws open) | 0.35 s | `BITE_WINDUP` in `Velizar.js` |
| Time between bites | 1.3 s | `BITE_COOLDOWN` |
| Bumping into him | 2 | `damage` |
| Flames reach | 9 | `flameRange` |
| Flame width (half the angle) | 0.55 (about 30°) | `flameWidth` |
| Coins | 600 (from Ani's quest: 200 × 3) | `reward`; `config.js`, `COINS.earn` |
| Wakes up when you're within (or the first time he's hit, which he shrugs off) | 20 | `WAKE_RANGE` in `Velizar.js` |
| Walking speed | 1.8 | `WALK_SPEED` |
| Warning before the flames | 1 s | `WINDUP` |
| Flames last | 1.3 s | `BREATH` |
| Catches his breath for | 1.3 s | `attackTime(1.6)` |
| Time between flames | 2.6 s | `BREATH_COOLDOWN` |

Notes:

-

## The Deep

The bottom of a sea trench, where the Tulane treasure ship sank (the merchant's quest after Velizar). How many there are is in `DEEP` in `src/config.js`.

### Sand Crab

`src/entities/DeepMonsters.js`, `SandCrab`. There are 8. It scuttles sideways around its spot, and comes after you to pinch.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 3 | `health` in the constructor |
| XP when defeated | 4 | `monsterXp()` in `Monster.js`: 3 health, plus a pinch: 1 damage every 0.8 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 8 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | `damage` in the constructor |
| Chasing speed | 2.6 | `speed` in `think()` |
| Wandering speed | 1.1 | `speed = 1.1` in `think()` |
| Notices you at | 8 | `chasing(..., 8)` |

Notes:

-

### Anglerfish

`src/entities/DeepMonsters.js`, `Anglerfish`. There are 6. It floats in the dark with a glowing lure, swims up to you, lunges to bite, then backs off. It never leaves the Deep.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 4 | `health` in the constructor |
| XP when defeated | 5 | `monsterXp()` in `Monster.js`: 4 health, plus a lunge: 2 damage every 1.44 s |
| Comes back after it's beaten | 30 s (its XP × 2 is 10 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 2 | `damage` in the constructor |
| Swimming speed | 3 | `speed` in `think()` |
| Lunge speed | 9 | `speed = 9` in `think()` |
| Lunges when you're within | 3.6 | `dist < 3.6` in `think()` |
| A lunge lasts | 0.45 s | `lungeTimer` |
| Backs off after biting for | 1.4 s | `attackTime(1.8)` in `bitPlayer()` |
| Notices you at | 9 | `chasing(..., 9)` |

Notes:

-

### Clawdia the Giant Crab (boss of the Deep)

`src/entities/DeepMonsters.js`, `GiantCrab`. Most numbers are in `DEEP.boss` in `src/config.js`. She sleeps half-buried in front of the wreck and never goes far from it. At half health she gets faster (her wind-ups are 25% shorter, and she rests less between attacks).

| Stat | Value | Code |
| --- | --- | --- |
| Health | 30 | `health` |
| XP when defeated | 56 | `monsterXp()` in `Monster.js`: 30 health, plus the claw slam: 4 damage every 1.92 s + 0.95 s warning, plus 25 for a boss |
| Claw slam damage | 4 | `slamDamage` |
| Claw slam size (the red circle) | 3.2 | `slamRadius` |
| Slams where you stand, if you're within | 7 | `SLAM_REACH` in `DeepMonsters.js` |
| Warning before a slam (red circle) | 0.95 s (0.7 s at half health) | `SLAM_WINDUP` |
| Claws stuck in the sand after a slam | 1.4 s | `STUCK` |
| Time between slams | 1.9 s (1.3 s at half health) | `attackTime(2.4)` (`attackTime(1.6)`) in `slam()` |
| Snap damage (close in front of her) | 2 | `damage` |
| Snap reaches | 3.4 (plus half her size) | `SNAP_RANGE` |
| Warning before a snap | 0.35 s | `SNAP_WINDUP` |
| Time between snaps | 1.3 s (0.9 s at half health) | `attackTime(1.6)` (`attackTime(1.1)`) in `snap()` |
| Bumping into her | 2 | `damage` |
| Walking speed | 1.9 (2.6 at half health) | `think()` |
| Wakes up when you're within (or the first time she's hit, which her buried shell shrugs off) | 15 | `WAKE_RANGE` |
| Stays within this far of her spot | 13 | `STAY_NEAR` |
| Coins | 96 when she's beaten ((her health plus her damage) × 3), and 450 more from the merchant (150 × 3) | `coinsFor()` in `Monster.js`, `DEEP.reward` |

Notes:

-

## Tulane Kingdom

### King Stuart (the last boss)

`src/entities/KingStuart.js`. Most numbers are in `KING` in `src/config.js`. His shield blocks hits from the front (spin attacks and Sky Strikes get round it).

| Stat | Value | Code |
| --- | --- | --- |
| Health | 40 | `health` |
| XP when defeated | 67 | `monsterXp()` in `Monster.js`: 40 health, plus the sword sweep: 3 damage every 1.28 s + 0.7 s warning, plus 25 for a boss |
| Sword sweep damage | 3 | `damage` |
| Sweep reaches | 3.4 | `sweepRange` |
| Warning before a sweep (red ground) | 0.7 s | `WINDUP` in `KingStuart.js` |
| Rests after a sweep | 1 s | `REST` |
| Time between sweeps | 1.3 s | `attackTime(1.6)` |
| Walking speed | 2.1 | `WALK_SPEED` |
| Shield covers (either side of straight ahead) | 1.2 (about 70°) | `SHIELD_ANGLE` |
| Guards he calls at half health | 2 | `guards` |

Notes:

-

### Tulane Guard

`src/entities/KingStuart.js`, `TulaneGuard`. King Stuart calls them.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 4 | `health` in the constructor |
| XP when defeated | 7 | `monsterXp()` in `Monster.js`: 4 health, plus a touch: 2 damage every 0.8 s |
| Damage | 2 | `damage` in the constructor |
| Speed | 2.5 | `speed` in `think()` |
| Notices you at | 18 | `chasing(toPlayer, 18, ...)` |

Notes:

-

## Amberfall (once the Isle of Paths)

The huge island after King Stuart (see `story.md`). It's home to more **gargoyles** (14, asleep on the tall pillars), **panthers** (14), **gorillas** (10) and **obsidian golems** (9), with the same stats as above, plus the new monsters below. How many of each is in `ISLE.monsters` in `src/config.js`; where they start is in `src/world/PathIsle.js`. No wild monster starts near the beach or a village.

### Amber Slime

`amberSlime()` in `src/entities/IsleBosses.js` (a `Slime`). The Gelationus Slime's stats made Amberfall-tough (× 3 health, × 2 damage: `ISLE.tough`), orange, wild, and there are 16 of them in the meadows.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 30 (10 × 3) | `config.js`, `QUEST.slimeHealth` (the Gelationus Slime's) × `ISLE.tough.health` |
| XP when defeated | 33 | `monsterXp()` in `Monster.js`: 30 health, plus a touch: 2 damage every 0.8 s |
| Coins | 96 ((health + damage) × 3) | `coinsFor()` in `Monster.js` |
| Comes back after it's beaten | 66 s (its XP × 2) | `respawnSeconds()` in `Monster.js` |
| Damage | 2 (1 × 2) | Monster default × `ISLE.tough.damage` |
| Hop speed | 3.2 | `HOP_SPEED` in `Slime.js` (times a size factor) |
| Notices you at | 11 | `config.js`, `ISLE.slime.chaseRange` |
| Size | 0.7 | `config.js`, `ISLE.slime.size` |

Notes:

-

### Royal Slime

`royalSlime()` in `src/entities/IsleBosses.js` (a `Slime`). Blue and gold, from the king's gardens. There are 10, out past Tulane's town (`TULANE.monsters.slimes` in `config.js`). Agnes in Westgate asks you to beat five of them.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 8 | `config.js`, `TULANE.slime.health` |
| XP when defeated | 9 | `monsterXp()` in `Monster.js`: 8 health, plus a touch: 1 damage every 0.8 s |
| Coins | 27 ((health + damage) × 3) | `coinsFor()` in `Monster.js` |
| Comes back after it's beaten | 30 s (its XP × 2 is 18 s, and 30 s is the least) | `respawnSeconds()` in `Monster.js` |
| Damage | 1 | Monster default |
| Hop speed | 3.2 | `HOP_SPEED` in `Slime.js` (times a size factor) |
| Notices you at | 11 | `config.js`, `TULANE.slime.chaseRange` |
| Size | 0.65 | `config.js`, `TULANE.slime.size` |

Notes:

-

### Night Bat

`src/entities/NightBat.js`. A gargoyle's stats made Amberfall-tough (× 3 health, × 2 damage: `ISLE.tough`), but it's never a statue: it flutters about from the moment it appears. Bats only come out at night, near you (never in a village), and fly away at dawn. They don't come back after they're beaten: more just keep coming while it's dark.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 3 (1 × 3) | `health` in the constructor × `ISLE.tough.health` |
| XP when defeated | 5 | `monsterXp()` in `Monster.js`: 3 health, plus a nip: 2 damage every 0.96 s |
| Damage | 2 (1 × 2) | `damage` in the constructor × `ISLE.tough.damage` |
| Flying speed | 3.2 | `FLY_SPEED` |
| Notices you at | 9 | `WAKE_RANGE` |
| Flies back after hitting you for | 1 s | `attackTime(1.2)` |
| Most out at once | 7 | `config.js`, `ISLE.bats.most` |
| A new one comes every | 3-7 s (at night) | `config.js`, `ISLE.bats.every` |
| Appears this far from you | 16-32 | `config.js`, `ISLE.bats.near` |

Notes:

-

### Gloopus the Slime King (Maplewood's boss)

`SlimeKing` in `src/entities/IsleBosses.js`. A huge orange slime with a crown, in a clearing past Maplewood. Every 20 health it loses, two little slimes splat off it.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 120 | `config.js`, `ISLE.slimeKing.health` |
| XP when defeated | 150 | `monsterXp()` in `Monster.js`: 120 health, plus a touch: 4 damage every 0.8 s, plus 25 for a boss |
| Damage | 4 | `config.js`, `ISLE.slimeKing.damage` |
| Size | 1.4 | `config.js`, `ISLE.slimeKing.size` |
| Notices you at | 14 | `chaseRange` in the constructor |
| Little slimes split off every | 20 health lost (2 each time) | `config.js`, `ISLE.slimeKing.splitEvery` |
| Little slimes | 6 health, 2 damage (2 and 1, Amberfall-tough), size 0.38 | `hit()` in `SlimeKing`, `ISLE.tough` |
| Quest reward | 450 coins (150 × 3) | `config.js`, `ISLE.slimeKing.reward` and `COINS.earn` |

Notes:

-

### Duskwing the Bat Queen (Hollowmere's boss)

`BatQueen` in `src/entities/IsleBosses.js` (a big `NightBat`). She roosts past Hollowmere, day or night (dawn doesn't send her away).

| Stat | Value | Code |
| --- | --- | --- |
| Health | 105 | `config.js`, `ISLE.batQueen.health` |
| XP when defeated | 134 | `monsterXp()` in `Monster.js`: 105 health, plus a nip: 4 damage every 0.96 s, plus 25 for a boss |
| Damage | 4 | `config.js`, `ISLE.batQueen.damage` |
| Flying speed | 3.2 | `FLY_SPEED` in `NightBat.js` |
| Notices you at | 9 | `WAKE_RANGE` in `NightBat.js` |
| Calls two night bats every | 5 s (while she's after you; no more than 4 at once). They're Amberfall-tough: 3 health, 2 damage | `config.js`, `ISLE.batQueen.callEvery` and `ISLE.tough` |
| Quest reward | 450 coins (150 × 3) | `config.js`, `ISLE.batQueen.reward` and `COINS.earn` |

Notes:

-

### The Amber Colossus (Emberbrook's boss)

`AmberColossus` in `src/entities/IsleBosses.js` (a giant amber golem: an `ObsidianGolem`, with amber crystals). It walks and pounds just like an obsidian golem, but it's almost twice as big and its pound covers a much bigger circle.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 140 | `config.js`, `ISLE.colossus.health` |
| XP when defeated | 167 | `monsterXp()` in `Monster.js`: 140 health, plus a pound: 6 damage every 1.76 s + 0.8 s warning, plus 25 for a boss |
| Damage (the pound) | 6 | `config.js`, `ISLE.colossus.damage` |
| Pound circle | 5.5 | `config.js`, `ISLE.colossus.poundRadius` (an obsidian golem's is 2.8) |
| Size | ×1.8 | `config.js`, `ISLE.colossus.scale` |
| Quest reward | 450 coins (150 × 3) | `config.js`, `ISLE.colossus.reward` and `COINS.earn` |

Notes:

-

## Amberfall's dungeons

Three dungeons under Amberfall (see `story.md`), one past each village. Their rooms are in `src/world/dungeonLayouts.js`: a fight room's doors shut until its monsters are beaten. Besides **amber golems** (below), the fight rooms hold **amber slimes**, **spiders** and **panthers**, all made Amberfall-tough (× 3 health, × 2 damage: `ISLE.tough`); a spider down here has 6 health and does 2 damage. They don't come back once beaten (the room is done), but a fight you lose (knocked out) starts over next time. The guardians at the bottom have their own numbers (not made tougher). The monsters are in `src/entities/DungeonMonsters.js`, their numbers in `DUNGEONS` in `src/config.js`.

### Amber Golem

`AmberGolem` in `src/entities/DungeonMonsters.js` (an `ObsidianGolem` made of brown stone, with amber crystals): a smaller cousin of the Amber Colossus. It walks and pounds like an obsidian golem, over a smaller circle. In the fight rooms of all three dungeons.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 18 (6 × 3) | `config.js`, `DUNGEONS.amberGolem.health` × `ISLE.tough.health` |
| XP when defeated | 20 | `monsterXp()` in `Monster.js`: 18 health, plus a pound: 4 damage every 1.76 s + 0.8 s warning |
| Coins | 66 ((health + damage) × 3) | `coinsFor()` in `Monster.js` |
| Pound damage | 4 (2 × 2) | `config.js`, `DUNGEONS.amberGolem.damage` × `ISLE.tough.damage` |
| Pound circle | 2.4 | `config.js`, `DUNGEONS.amberGolem.poundRadius` |
| Warning, time between pounds, speed, notices you at | as an obsidian golem | `ObsidianGolem` in `FireMonsters.js` |

Notes:

-

### Old Rumble (the Old Amber Mine's guardian)

`OldRumble` in `src/entities/DungeonMonsters.js`: a huge amber golem.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 110 | `config.js`, `DUNGEONS.guardians.rumble.health` |
| XP when defeated | 137 | `monsterXp()` in `Monster.js`: 110 health, plus a pound: 5 damage every 1.76 s + 0.8 s warning, plus 25 for a boss |
| Coins | 345 | `coinsFor()` in `Monster.js` |
| Pound damage | 5 | `config.js`, `DUNGEONS.guardians.rumble.damage` |
| Pound circle | 3.6 | `config.js`, `DUNGEONS.guardians.rumble.poundRadius` |
| Size | × 1.45 | `config.js`, `DUNGEONS.guardians.rumble.scale` |

Notes:

-

### Queen Skitter (the Echo Caves' guardian)

`QueenSkitter` in `src/entities/DungeonMonsters.js`: a giant spider with a silver crown. While you fight her, two spiders (Amberfall-tough) scuttle out of the walls every 7 seconds, while fewer than 4 are about. They scatter when she's beaten.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 95 | `config.js`, `DUNGEONS.guardians.skitter.health` |
| XP when defeated | 125 | `monsterXp()` in `Monster.js`: 95 health, plus a touch: 4 damage every 0.8 s, plus 25 for a boss |
| Coins | 297 | `coinsFor()` in `Monster.js` |
| Damage | 4 | `config.js`, `DUNGEONS.guardians.skitter.damage` |
| Calls spiders every | 7 s (2 at a time, at most 4 about) | `config.js`, `DUNGEONS.guardians.skitter.callEvery` and `most` |
| Size | × 2.2 | `config.js`, `DUNGEONS.guardians.skitter.scale` |
| Speed, notices you at | as a spider | `Spider.js` |

Notes:

-

### Goldfang (the Sunstone Vault's guardian)

`Goldfang` in `src/entities/DungeonMonsters.js`: a great golden panther.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 120 | `config.js`, `DUNGEONS.guardians.goldfang.health` |
| XP when defeated | 151 | `monsterXp()` in `Monster.js`: 120 health, plus a touch: 5 damage every 0.8 s, plus 25 for a boss |
| Coins | 375 | `coinsFor()` in `Monster.js` |
| Damage | 5 | `config.js`, `DUNGEONS.guardians.goldfang.damage` |
| Size | × 1.7 | `config.js`, `DUNGEONS.guardians.goldfang.scale` |
| Speed, notices you at | as a panther | `Panther` in `JungleMonsters.js` |

Notes:

-

## The dream dimension

### Wisp

`src/entities/Wisp.js`. Like every monster, wisps give magic points when you have a magic conduit.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 2 | `health` in the constructor |
| XP when defeated | 3 | `monsterXp()` in `Monster.js`: 2 health, plus a touch: 1 damage every 0.8 s |
| Damage | 1 | `damage` in the constructor |
| Floating speed | 2.6 | `FLOAT_SPEED` |
| Notices you at | 10 | `NOTICE` |
| Magic points | 1 | `magicPoints()` in `Monster.js` |
| Floats back after | 30 s | `DREAM.wispRespawn` |

Notes:

-

### Thomage, the Nightmare Mage (dream boss)

`src/entities/Thomage.js`. Most numbers are in `THOMAGE` in `src/config.js`. The Dream Keeper's last quest. He floats over the dream hub (too high for a sword) and casts spells; after three spells he sinks to the ground, tired, and you can hit him.

| Stat | Value | Code |
| --- | --- | --- |
| Health | 40 | `health` |
| XP when defeated | 66 | `monsterXp()` in `Monster.js`: 40 health, plus a spell: 2 damage every 1.68 s + 0.9 s warning, plus 25 for a boss |
| Star bolt damage | 2 | `damage` |
| Star bolts | 3 in a fan (5 at half health) | `castBolts()` |
| Star bolt speed | 9 | `boltSpeed` |
| Rune circle damage | 2 | `damage` |
| Rune circles | 1 under you + 3 around (5 at half health) | `castRunes()` |
| Warning before a spell (staff glows) | 0.9 s (faster at half health) | `CAST_WINDUP` in `Thomage.js` |
| Warning before a rune erupts | 1.3 s | `RUNE_WARNING` |
| Time between spells | 1.7 s (1.1 s at half health) | `attackTime(2.1)` / `attackTime(1.4)` |
| Spells before he rests | 3 | `SPELLS_BEFORE_REST` |
| Rests on the ground for | 3.6 s | `TIRED_TIME` |
| Floats this high | 4.2 | `HOVER` |
| Wakes up when you're within | 18 | `WAKE_RANGE` |
| Coins | 126 when defeated ((health + damage) × 3), plus 600 from the quest (200 × 3) | `reward`; `config.js`, `COINS.earn` |

Notes:

-
