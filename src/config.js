import * as THREE from 'three';

// Central place for tweakable world settings. Change these to restyle the game.

// Cheats (the debug menu, ?checkpoint=... story jumps, and `game` in the browser console) only
// work when the game runs locally with `npm run dev`. The website (a production build) has none.
export const CHEATS = import.meta.env.DEV;

export const SEED = 1337;

export const WORLD = {
  islandRadius: 130, // radius of the grassy island, in voxels
  treeCount: 190,
  treeSpacing: 9, // minimum distance between trees
  flowerCount: 3600,
  butterflyCount: 16,
};

export const SKY = {
  top: '#2f7fe0',
  middle: '#8fd0ff',
  horizon: '#ffe6cf', // also used as the fog color so distant things melt into the sky
  sun: '#fff6c9',
  sunDirection: new THREE.Vector3(0.5, 0.6, 0.4).normalize(),
};

export const FOG = {
  near: 45, // a little haze from not far away gives the world depth
  far: 650,
};

// One full day and night every five minutes. Only the lighting changes (and villagers go to bed).
export const DAY = {
  length: 300, // seconds for a whole day + night
  startAt: 0.05, // where in the day the game starts (0 = sunrise, 0.5 = sunset)
};

// The camera: you can turn it, zoom and tilt it between minPitch and maxPitch (radians above the
// horizon). Where you go never changes it by itself.
export const CAMERA = {
  yaw: 0.9, // starting angle around the player (radians)
  pitch: 0.35,
  minPitch: 0.05,
  maxPitch: 1.35,
  distance: 13,
};

export const VILLAGE = {
  houseCount: 6,
  ringRadius: 18, // distance from the plaza center to each house
  outerRingRadius: 33, // a second ring of houses further out
  plazaRadius: 7,
  roofColors: ['#d9493f', '#3f7fd9', '#e08a2e', '#7a4fd1', '#2fa36b', '#d94f9a'],
  wanderRadius: 22, // how far villagers stroll from the plaza
};

// Sound effects (made in code, see core/Sound.js). Press M in the game to turn them off.
export const SOUND = {
  volume: 0.6,
  music: 0.55, // background music, on top of the volume (core/Music.js)
};

// The character customization screen (press P): the choices for each part of Bobert, and how he
// looks to start with. Add a color to a list to offer it.
export const CUSTOMIZE = {
  start: { skin: '#ffcc99', hair: '#6b3e1f', hairStyle: 'classic', shirt: '#ff4f6d', pants: '#3d5afe', shoes: '#2b2b2b' },
  skin: ['#ffe0c4', '#ffcc99', '#e8b07f', '#c68642', '#8d5524', '#5c3a21'],
  hair: ['#6b3e1f', '#2b1d14', '#e0a030', '#c0392b', '#f2f2f2', '#1d1d1d', '#3f7fd9', '#ff6bb5'],
  shirt: ['#ff4f6d', '#ff8a1f', '#ffd23f', '#2fa36b', '#2fb5a8', '#3f7fd9', '#7a4fd1', '#ffffff', '#4a4a4a'],
  pants: ['#3d5afe', '#2b3a55', '#6b5a3a', '#4a4a4a', '#2fa36b', '#7a4fd1', '#c0392b', '#f2c14e'],
  shoes: ['#2b2b2b', '#4a2f1a', '#e23b4a', '#ffffff', '#3f7fd9', '#2fa36b'],
};

export const PLAYER = {
  maxHealth: 5, // hits you can take before you're knocked out (a warrior has 1 more, a mage 2 less: see CLASSES)
  regenDelay: 6, // seconds without getting hit before health starts coming back
  regenInterval: 4, // seconds per point of health while regenerating
  walkSpeed: 6.5,
  runSpeed: 11, // holding the roll key (Shift) after a roll keeps you running
  coyoteTime: 0.12, // you can still jump this long after running off a ledge...
  jumpBuffer: 0.14, // ...and a jump pressed this long before landing still happens
  swingSlowdown: 0.35, // how fast you can move while swinging (0..1 of normal speed)
  autoAim: 3.2, // a swing turns you toward a monster this close (on top of the sword's reach)
};

// Rolling: Shift, from the very start. You can't be hurt in the middle of a roll. Master Jackson
// teaches the Perfect Dodge: roll through an attack at the last moment and time slows down, and
// your next swing is a big counter-attack.
export const DODGE = {
  speed: 13,
  time: 0.32, // seconds of rolling (you can't be hurt for all of it)
  cooldown: 0.22, // after a roll ends
  slowMo: 0.6, // Perfect Dodge: seconds of slow motion...
  slowMoScale: 0.3, // ...at this speed
  counterTime: 1.6, // seconds to land the counter-attack
  counterBonus: 2, // extra damage it does
};

// Every weapon in the game. A warrior uses SWORDS (swords, axes, hammers, spears...), a mage uses
// STAFFS. The first one in each list is what you start with; the second is the class's classic
// upgrade (the Knight's Sword, the Wizard's Staff). You own as many as you like and pick which one
// to use: at the forge's weapon rack, or in your weapons bag (press B, or the pause menu).
// What each field does:
//   damage     how hard a sword hit or a magic bolt lands
//   reach      how far a swing reaches (for a staff: its spin attack)
//   speed      swings (or casts) this many times as fast (1 if left out)
//   knockback  sword hits push monsters this many times as far (1 if left out)
//   price      coins at the forge's weapon rack. `forge: true`: only once the bigger forge is built
//   trophy     instead of a price: you win it by finishing this quest (its id); `from` says how
//   heal       beating a monster heals this much health
//   burn       [how far, damage]: every hit also burns the other monsters this close
//   freeze     seconds a monster you hit is frozen (it can't move or bite; bosses can't be frozen)
//   chain      lightning jumps to one more monster this close, for the same damage
//   casts, cooldown   (staffs) bolts before the magic needs a rest, and how long the rest is (see BOLT)
//   range      (staffs) how far its bolts fly (BOLT.range if left out)
//   colors     (staffs) the bolt's colors
//   look       how it's drawn: see createSword and createStaff in models/gear.js
export const SWORDS = [
  { id: 'wooden', name: 'Wooden-Handled Sword', icon: '🗡️', damage: 1, reach: 1.1, look: { kind: 'sword', length: 0.7 } },
  {
    id: 'knight', name: "Knight's Sword", icon: '⚔️', damage: 2, reach: 1.5, price: 60, forge: true,
    look: { kind: 'sword', length: 0.95, width: 0.13, guard: 0.5, grip: '#2b3a8f', blade: '#cfe6ff', glow: '#7fc4ff', groove: '#5b8fd6', gem: '#3fd0ff' },
  },
  {
    id: 'dagger', name: 'Quick Dagger', icon: '🔪', damage: 1, reach: 0.9, speed: 1.4, price: 20,
    look: { kind: 'sword', length: 0.42, width: 0.09, guard: 0.26, grip: '#3a2a1a', blade: '#e6f0f5', glow: '#d6f5ff' },
  },
  {
    id: 'club', name: 'Spiked Club', icon: '🏏', damage: 2, reach: 1.0, speed: 0.8, knockback: 2, price: 30,
    look: { kind: 'club', length: 0.75, wood: '#7a4a25', metal: '#c9ced6', glow: '#ffd9a0' },
  },
  {
    id: 'spear', name: 'Long Spear', icon: '🔱', damage: 1, reach: 2.2, price: 35,
    look: { kind: 'spear', length: 1.5, wood: '#8a5a35', blade: '#dfe9f2', glow: '#e8fbff', band: '#c0392b' },
  },
  {
    id: 'axe', name: 'Battle Axe', icon: '🪓', damage: 3, reach: 1.3, speed: 0.75, price: 110, forge: true,
    look: { kind: 'axe', length: 0.95, wood: '#5e3b22', blade: '#c9d3dd', glow: '#ffb070' },
  },
  {
    id: 'katana', name: 'Wind Katana', icon: '🌬️', damage: 2, reach: 1.7, speed: 1.3, price: 140, forge: true,
    look: { kind: 'sword', length: 1.15, width: 0.07, guard: 0.2, grip: '#1d1d2b', blade: '#f4fbff', glow: '#9df0d0', groove: '#bfe9dc' },
  },
  {
    id: 'hammer', name: 'War Hammer', icon: '🔨', damage: 4, reach: 1.2, speed: 0.6, knockback: 2.5, price: 150, forge: true,
    look: { kind: 'hammer', length: 0.95, wood: '#4a3a2a', metal: '#8f98a3', glow: '#ffd23f' },
  },
  {
    id: 'thorn', name: 'Thorn Blade', icon: '🌿', damage: 2, reach: 1.6, heal: 1, trophy: 'vine', from: 'Beat the Viniac',
    look: { kind: 'sword', length: 1.0, width: 0.12, guard: 0.44, grip: '#3b2a17', blade: '#8fd96a', glow: '#3fbf4a', groove: '#2f8f3a', gem: '#ff5a8a', spikes: '#2f8f3a' },
  },
  {
    id: 'fang', name: "Charibdis's Fang", icon: '🦷', damage: 2, reach: 1.5, freeze: 1.5, trophy: 'charibdis', from: 'Beat Charibdis',
    look: { kind: 'sword', length: 0.95, width: 0.16, guard: 0.4, grip: '#1f4f6b', blade: '#e8fbff', glow: '#7ad8ff', groove: '#9adfff', gem: '#3fd0ff' },
  },
  {
    id: 'dragon', name: 'Dragon Blade', icon: '🔥', damage: 3, reach: 1.6, burn: [3, 1], trophy: 'velizar', from: 'Beat Velizar',
    look: { kind: 'sword', length: 1.05, width: 0.15, guard: 0.56, grip: '#3a1010', blade: '#ff8a3d', glow: '#ff5a14', groove: '#ffd23f', gem: '#ffd23f', spikes: '#c9302c' },
  },
  {
    id: 'dream', name: 'Dream Blade', icon: '🌙', damage: 3, reach: 1.8, speed: 1.15, chain: 6, trophy: 'thomage', from: 'Beat Thomage',
    look: { kind: 'sword', length: 1.15, width: 0.11, guard: 0.5, grip: '#2b1b4f', blade: '#d9c8ff', glow: '#b98cff', groove: '#7af0ff', gem: '#7af0ff' },
  },
  {
    id: 'king', name: "King's Greatsword", icon: '👑', damage: 4, reach: 2.0, trophy: 'king', from: 'Beat King Stuart',
    look: { kind: 'sword', length: 1.3, width: 0.18, guard: 0.7, grip: '#6b1020', blade: '#fff3b0', glow: '#ffc93c', groove: '#f0a500', gem: '#e23b4a' },
  },
];

// A mage's spell books: the same idea as SWORDS. A mage always carries a staff; the book they read
// from changes its magic (and how the staff looks: `look`, see createStaff). `damage` is how hard a
// magic bolt hits, and `cover` is the color of the book on the mage's belt. (The ids are the old
// staff names, so saved games keep their books.)
export const STAFFS = [
  { id: 'apprentice', name: 'Book of Sparks', icon: '📖', cover: '#8a5a35', damage: 1, reach: 1.1, look: { top: 0.9 } },
  {
    id: 'wizard', name: "Wizard's Grimoire", icon: '🔮', cover: '#4a2f5e', damage: 2, reach: 1.5, price: 60, forge: true,
    colors: ['#5fd8ff', '#ffffff', '#b98cff'],
    look: { top: 1.05, wood: '#4a2f5e', gem: '#5fd8ff', size: 0.22, claw: true, goldGrip: true },
  },
  {
    id: 'wand', name: 'Book of Quick Sparks', icon: '✨', cover: '#c9a15a', damage: 1, reach: 0.9, speed: 1.35, casts: 12, price: 20,
    colors: ['#ffe66b', '#ffffff', '#ffb3e6'],
    look: { top: 0.5, wood: '#f4ecd8', gem: '#ffe66b', size: 0.14, short: true },
  },
  {
    id: 'oak', name: 'Oakroot Tome', icon: '🌳', cover: '#6b4a2a', damage: 2, reach: 1.3, speed: 0.8, casts: 6, price: 30,
    colors: ['#8fd96a', '#ffffff', '#c9a15a'],
    look: { top: 1.0, wood: '#6b4a2a', gem: '#8fd96a', size: 0.26, thick: true },
  },
  {
    id: 'far', name: "Far-Seer's Book", icon: '🔭', cover: '#39507a', damage: 1, reach: 1.2, range: 30, price: 35,
    colors: ['#9ad8ff', '#ffffff', '#ffffff'],
    look: { top: 1.2, wood: '#39507a', gem: '#e8fbff', size: 0.16, ring: '#9ad8ff' },
  },
  {
    id: 'ember', name: 'Book of Embers', icon: '🔥', cover: '#8a2a12', damage: 2, reach: 1.4, burn: [2.5, 1], price: 110, forge: true,
    colors: ['#ff7a2a', '#ffd23f', '#ffffff'],
    look: { top: 1.05, wood: '#3a1a12', gem: '#ff7a2a', size: 0.22, claw: true },
  },
  {
    id: 'gale', name: 'Book of Gales', icon: '🌬️', cover: '#5fa89a', damage: 2, reach: 1.4, speed: 1.3, casts: 12, price: 140, forge: true,
    colors: ['#9df0d0', '#ffffff', '#d6fff2'],
    look: { top: 1.1, wood: '#dfe9f2', gem: '#9df0d0', size: 0.18, ring: '#ffffff' },
  },
  {
    id: 'meteor', name: 'Book of Meteors', icon: '☄️', cover: '#2b2b33', damage: 4, reach: 1.3, speed: 0.6, casts: 5, price: 150, forge: true,
    colors: ['#ff5a14', '#ffd23f', '#8f98a3'],
    look: { top: 1.05, wood: '#2b2b33', gem: '#ff5a14', size: 0.3, claw: true, thick: true },
  },
  {
    id: 'vine', name: 'Book of Thorns', icon: '🌿', cover: '#2f6b2a', damage: 2, reach: 1.5, heal: 1, trophy: 'vine', from: 'Beat the Viniac',
    colors: ['#8fd96a', '#ffffff', '#ff5a8a'],
    look: { top: 1.1, wood: '#2f6b2a', gem: '#ff5a8a', size: 0.2, ring: '#8fd96a' },
  },
  {
    id: 'tide', name: 'Book of Tides', icon: '🌊', cover: '#1f4f6b', damage: 2, reach: 1.5, freeze: 1.5, trophy: 'charibdis', from: 'Beat Charibdis',
    colors: ['#7ad8ff', '#e8fbff', '#ffffff'],
    look: { top: 1.1, wood: '#1f4f6b', gem: '#7ad8ff', size: 0.22, claw: true, goldGrip: true },
  },
  {
    id: 'dragonfire', name: 'Dragonfire Tome', icon: '🐉', cover: '#7a1a12', damage: 3, reach: 1.6, burn: [3, 1], trophy: 'velizar', from: 'Beat Velizar',
    colors: ['#ff5a14', '#ffd23f', '#ffffff'],
    look: { top: 1.15, wood: '#3a1010', gem: '#ffd23f', size: 0.24, claw: true, goldGrip: true, ring: '#c9302c' },
  },
  {
    id: 'nightmare', name: 'Nightmare Tome', icon: '🌙', cover: '#2b1b4f', damage: 3, reach: 1.6, chain: 7, trophy: 'thomage', from: 'Beat Thomage',
    colors: ['#b98cff', '#7af0ff', '#ffffff'],
    look: { top: 1.2, wood: '#2b1b4f', gem: '#b98cff', size: 0.24, claw: true, ring: '#7af0ff' },
  },
  {
    id: 'scepter', name: 'Royal Spellbook', icon: '👑', cover: '#6b1020', damage: 4, reach: 1.8, casts: 12, cooldown: 3, trophy: 'king', from: 'Beat King Stuart',
    colors: ['#ffc93c', '#fff3b0', '#e23b4a'],
    look: { top: 1.15, wood: '#6b1020', gem: '#e23b4a', size: 0.26, claw: true, goldGrip: true, ring: '#ffc93c' },
  },
];

// A monk's techniques, taught by the Mentor: the same idea as SWORDS, but for fists and kicks.
// `look` is how the hand wraps look (see createFists in models/gear.js).
export const TECHNIQUES = [
  { id: 'fists', name: 'Open Hand', icon: '✊', damage: 1, reach: 0.9, speed: 1.1, look: { wrap: '#f4ecd8', band: '#c0392b', glow: '#fff3c4' } },
  {
    id: 'tiger', name: 'Tiger Claw', icon: '🐯', damage: 2, reach: 1.2, speed: 1.1, price: 60, forge: true,
    look: { wrap: '#ffb347', band: '#2b1d10', glow: '#ffd23f', spikes: '#ffffff' },
  },
  { id: 'palm', name: 'Swift Palm', icon: '💨', damage: 1, reach: 0.8, speed: 1.5, price: 20, look: { wrap: '#e8fbff', band: '#5fd8ff', glow: '#d6f5ff' } },
  { id: 'stone', name: 'Stone Fist', icon: '🪨', damage: 2, reach: 0.9, speed: 0.85, knockback: 2, price: 30, look: { wrap: '#a9a39a', band: '#5f6670', glow: '#ffd9a0' } },
  { id: 'crane', name: 'Crane Kick', icon: '🦩', damage: 1, reach: 1.9, speed: 1.05, price: 35, look: { wrap: '#ffffff', band: '#ff7ac8', glow: '#ffe0f0' } },
  {
    id: 'mountain', name: 'Mountain Breaker', icon: '⛰️', damage: 3, reach: 1.1, speed: 0.8, knockback: 2, price: 110, forge: true,
    look: { wrap: '#6f7780', band: '#3a3a44', glow: '#ffb070', spikes: '#c9ced6' },
  },
  { id: 'whirlwind', name: 'Whirlwind Feet', icon: '🌀', damage: 2, reach: 1.6, speed: 1.4, price: 140, forge: true, look: { wrap: '#dfe9f2', band: '#9df0d0', glow: '#9df0d0' } },
  {
    id: 'thunder', name: 'Thunder Palm', icon: '⚡', damage: 4, reach: 1.1, speed: 0.65, knockback: 2.5, price: 150, forge: true,
    look: { wrap: '#2f3f8f', band: '#ffe14a', glow: '#ffe14a', spikes: '#ffffff' },
  },
  { id: 'thornfist', name: 'Way of the Vine', icon: '🌿', damage: 2, reach: 1.3, speed: 1.1, heal: 1, trophy: 'vine', from: 'Beat the Viniac', look: { wrap: '#8fd96a', band: '#2f8f3a', glow: '#3fbf4a', spikes: '#ff5a8a' } },
  { id: 'tidepalm', name: 'Tide Palm', icon: '🌊', damage: 2, reach: 1.3, speed: 1.1, freeze: 1.5, trophy: 'charibdis', from: 'Beat Charibdis', look: { wrap: '#7ad8ff', band: '#1f4f6b', glow: '#9adfff' } },
  { id: 'dragonfist', name: 'Dragon Fist', icon: '🔥', damage: 3, reach: 1.3, speed: 1.05, burn: [3, 1], trophy: 'velizar', from: 'Beat Velizar', look: { wrap: '#ff8a3d', band: '#3a1010', glow: '#ff5a14', spikes: '#ffd23f' } },
  { id: 'dreamstep', name: 'Dream Step', icon: '🌙', damage: 3, reach: 1.5, speed: 1.2, chain: 6, trophy: 'thomage', from: 'Beat Thomage', look: { wrap: '#d9c8ff', band: '#2b1b4f', glow: '#7af0ff' } },
  { id: 'royalfist', name: "King's Strike", icon: '👑', damage: 4, reach: 1.6, speed: 1.05, trophy: 'king', from: 'Beat King Stuart', look: { wrap: '#fff3b0', band: '#6b1020', glow: '#ffc93c', spikes: '#e23b4a' } },
];

// A mage's magic bolt: tap the attack button and one flies at the nearest monster in front of you.
// It costs no magic. Every third bolt in a row is a big one that blasts the monster back.
// You can cast `casts` bolts whenever you like; then the magic is spent and has to rest for
// `cooldown` seconds before you can cast again. (Stop casting for that long before you run out
// and they all come back too.) The number left is on the Magic button.
export const BOLT = {
  casts: 9, // bolts before the magic needs a rest
  cooldown: 4, // seconds the rest takes
  speed: 26,
  range: 16, // how far a bolt flies
  aim: 15, // it turns you toward a monster this close
  knockback: 3, // a little push...
  bigKnockback: 10, // ...and a big one from every third bolt
};

// The classes: you pick one when a new adventure starts, and it's saved with your game (saves
// from before there were classes are warriors). To add a class, add an entry here; the picker,
// the forge and the HUD read everything from it. What each field does:
//   health       added to PLAYER.maxHealth
//   attack       what tapping the attack button does: 'sword' (a combo up close) or 'bolt' (magic from far away)
//   attack       ...or 'fists' (a monk's punch-and-kick combo up close)
//   weapons      SWORDS, STAFFS or TECHNIQUES (the forge sells the second one)
//   shop         who sells this class its things at the forge, and what everything there is called
//                (a warrior's blacksmith, a mage's bookseller, a monk's mentor; see FORGE_SHOP in shops.js)
//   isle         which side of the Isle of Paths its shrines are on ('west', 'north' or 'east')
//   regen        health comes back this many times as fast (1 if left out)
//   weaponIcon   the action bar icon (ui/icons.js), `attackLabel` the word under it
//   hat          a hat from models/gear.js (createHat), if the class wears one
//   bow          can it use the bow?
//   magicRegen   magic points a second that come back by themselves (once you have a conduit)
//   subclasses   the paths this class can choose on the Isle of Paths (after King Stuart, see ISLE).
//                Each one has a name, icon, tagline, perks and `hat` like a class, a `shrine` (what
//                its shrine on the island is called) and `color` (its rune stone's glow), and any of:
//     health         extra max health (or less: a rogue has -1)
//     damage         extra damage on every sword hit and bolt
//     swingSpeed     how much faster the attack is (1.25 = 25% faster)
//     blockAllSides  the shield blocks hits from behind too
//     healOnDefeat   health back every time a monster is beaten
//     reach          how much further punches, kicks and swings reach (a crane monk)
//     counter        extra damage on a Perfect Dodge's counter-attack
//     burn           [how far, damage]: every close-up hit also burns the monsters nearby (a dragon monk)
//     regen          health comes back this many times as fast
//     bow            { free: comes with a bow, damage: extra damage on every arrow, drawSpeed: how
//                    much faster the bow is drawn (2 = twice as fast) }
//     summon         little spirits that follow you and fight: { count, damage, every: seconds
//                    between one spirit's hits, range: how close a monster has to come }
//     tune           every cast plays the next note of a little tune
//     bolt           for magic bolts: { colors, shape: 'note' (a music note instead of a gem),
//                    splash: radius, splashDamage, bigSplash: a splash for the big third bolt only,
//                    freeze: seconds, chain: radius, heal + healEvery }
//                    (splash hurts every other monster that close; freeze stops a monster moving,
//                    bosses shrug it off; chain: lightning jumps to one more monster that close for
//                    the same damage; heal: a big bolt that hits a monster gives you that much
//                    health back, at most once every healEvery seconds)
export const CLASSES = {
  warrior: {
    name: 'Warrior',
    icon: '⚔️',
    tagline: 'Strong and tough. Fights up close.',
    perks: ['Sword combos that hit hard', '1 more health', 'Can use the bow'],
    health: 1,
    attack: 'sword',
    weapons: SWORDS,
    weaponIcon: 'sword',
    attackLabel: 'Sword',
    bow: true,
    magicRegen: 0,
    isle: 'west',
    shop: {
      keeper: 'Blacksmith',
      look: 'blacksmith',
      title: "Blacksmith's Forge",
      greeting: 'Welcome to my forge! Take a look at my wares.',
      rack: { name: 'Weapon rack', title: '⚔️ Weapon rack', about: 'Swords, axes, hammers and spears. Buy new ones, or pick which one to use.', kind: 'weapon', kinds: 'weapons', simple: 'Simple weapons' },
      bag: '🎒 Your weapons',
      shield: { name: 'Shield', icon: '🛡️', about: 'Hold J to block attacks from the front. (You can’t swing while blocking.)' },
      ironShield: { name: 'Iron Shield', icon: '🔰', about: 'Walk at full speed while blocking, and monsters bounce off it.' },
      armor: { name: 'Knight Armor', icon: '🦺', about: 'Sturdy steel armor' },
      bigger: { name: 'Bigger Forge', icon: '🔥', section: 'From the big forge', needs: 'Needs the big forge', bought: 'Look at this beauty! With a forge this big, I can make anything. Have a look at the upgrades!' },
    },
    subclasses: {
      knight: {
        name: 'Knight',
        icon: '🛡️',
        tagline: 'A wall of steel. Nothing gets past you.',
        perks: ['2 more health', 'Your shield blocks hits from every side', 'A shining knight helmet'],
        health: 2,
        blockAllSides: true,
        hat: 'knight',
        shrine: "the Knight's Keep",
        color: '#7fb2ff',
      },
      berserker: {
        name: 'Berserker',
        icon: '🪓',
        tagline: 'Wild and fast. Hits like a storm.',
        perks: ['Every sword hit does 1 more damage', 'You swing 25% faster', 'A horned helmet'],
        damage: 1,
        swingSpeed: 1.25,
        hat: 'berserker',
        shrine: "the Berserker's Ring",
        color: '#ff8a3d',
      },
      ranger: {
        name: 'Ranger',
        icon: '🏹',
        tagline: 'A sharp eye. Hits monsters from far away.',
        perks: ['Comes with a bow', 'Every arrow does 1 more damage', 'You draw the bow twice as fast'],
        bow: { free: true, damage: 1, drawSpeed: 2 },
        hat: 'ranger',
        shrine: "the Ranger's Lookout",
        color: '#6fd96a',
      },
      rogue: {
        name: 'Rogue',
        icon: '🗡️',
        tagline: 'Quick and sneaky. In and out before they blink.',
        perks: ['You swing 50% faster', 'Every sword hit does 1 more damage', '1 less health'],
        health: -1,
        damage: 1,
        swingSpeed: 1.5,
        hat: 'rogue',
        shrine: "the Rogue's Hideout",
        color: '#b98cff',
      },
      paladin: {
        name: 'Paladin',
        icon: '✨',
        tagline: 'A hero of light. Every win makes you stronger.',
        perks: ['Beating a monster heals 1 health', 'A golden winged helmet'],
        healOnDefeat: 1,
        hat: 'paladin',
        shrine: "the Paladin's Chapel",
        color: '#ffe066',
      },
    },
  },
  mage: {
    name: 'Mage',
    icon: '🪄',
    tagline: 'Clever and magical. Fights from far away.',
    perks: ['Magic bolts that fly at monsters', 'Collect spell books instead of weapons', 'Magic comes back by itself', 'Only 3 health, and no bow'],
    health: -2,
    attack: 'bolt',
    weapons: STAFFS,
    weaponIcon: 'staff',
    attackLabel: 'Magic',
    hat: 'wizard',
    bow: false,
    magicRegen: 0.5,
    isle: 'east',
    shop: {
      keeper: 'Bookseller',
      look: 'bookseller',
      title: "The Bookseller's Spell Books",
      greeting: 'Ah, a young mage! Every spell you could want is in one of these books. Read one, and your staff learns its magic.',
      rack: { name: 'Spell books', title: '📚 Spell books', about: 'Books of magic. Buy new ones, or pick which one your staff reads from.', kind: 'spell book', kinds: 'spell books', simple: 'First spell books' },
      bag: '📚 Your spell books',
      shield: { name: 'Book of Warding', icon: '🔵', about: 'Hold J to raise a magic ward that blocks attacks from the front. (You can’t cast while warding.)' },
      ironShield: { name: 'Book of Strong Warding', icon: '🟡', about: 'Walk at full speed while warding, and monsters bounce off it.' },
      armor: { name: 'Book of Stoneskin', icon: '🪨', about: 'Skin as tough as stone' },
      bigger: { name: 'Bigger Library', icon: '📚', section: 'From the big library', needs: 'Needs the big library', bought: 'More shelves, more books! Now I can sell you the really powerful spells. Have a look!' },
    },
    subclasses: {
      fire: {
        name: 'Fire Mage',
        icon: '🔥',
        tagline: 'Hot-headed. Your bolts go BOOM.',
        perks: ['Bolts explode and burn every monster nearby', 'Every bolt does 1 more damage', 'A flame-red hat'],
        damage: 1,
        bolt: { colors: ['#ff7a2a', '#ffd23f', '#ffffff'], splash: 3, splashDamage: 1 },
        hat: 'fire',
        shrine: 'the Fire Spire',
        color: '#ff5a14',
      },
      frost: {
        name: 'Frost Mage',
        icon: '❄️',
        tagline: 'Cool and calm. Your bolts freeze monsters solid.',
        perks: ['Bolts freeze monsters so they cannot move or bite', '1 more health', 'An ice-blue hat'],
        health: 1,
        bolt: { colors: ['#7ad8ff', '#e8fbff', '#ffffff'], freeze: 1.8 },
        hat: 'frost',
        shrine: 'the Frost Spire',
        color: '#7ad8ff',
      },
      summoner: {
        name: 'Summoner',
        icon: '👻',
        tagline: 'Never alone. Your spirits fight beside you.',
        perks: ['Two little spirits follow you everywhere', 'They zap any monster that comes close', 'A midnight hat'],
        summon: { count: 2, damage: 1, every: 1.4, range: 10 },
        hat: 'summoner',
        shrine: "the Summoner's Circle",
        color: '#7dffb0',
      },
      musician: {
        name: 'Musician',
        icon: '🎵',
        tagline: 'Fights with songs. Music hurts monsters and heals you.',
        perks: ['Your bolts are music notes', 'Every third note is a loud chord that hits every monster nearby', 'A chord that hits a monster heals you 1 health'],
        tune: true,
        bolt: { colors: ['#ff7ac8', '#ffe66b', '#ffffff'], shape: 'note', bigSplash: 3.5, splashDamage: 1, heal: 1, healEvery: 5 },
        hat: 'musician',
        shrine: "the Musician's Stage",
        color: '#ff7ac8',
      },
      storm: {
        name: 'Storm Mage',
        icon: '⚡',
        tagline: 'Quick as lightning. One bolt, two monsters.',
        perks: ['Lightning jumps from the monster you hit to another one nearby', 'You cast 20% faster', 'A storm-blue hat'],
        swingSpeed: 1.2,
        bolt: { colors: ['#ffe14a', '#ffffff', '#9ad8ff'], chain: 7 },
        hat: 'storm',
        shrine: 'the Storm Tower',
        color: '#ffe14a',
      },
    },
  },
  monk: {
    name: 'Monk',
    icon: '🥋',
    tagline: 'Calm and quick. Fights with fists, feet and a strong mind.',
    perks: ['Fast punch and kick combos', 'A calm mind: health comes back twice as fast', 'The Mentor teaches you new techniques', 'No sword, no bow'],
    health: 0,
    attack: 'fists',
    weapons: TECHNIQUES,
    weaponIcon: 'fist',
    attackLabel: 'Punch',
    hat: 'monk',
    bow: false,
    magicRegen: 0,
    regen: 2,
    isle: 'north',
    shop: {
      keeper: 'Mentor',
      look: 'mentor',
      title: "The Mentor's Training Yard",
      greeting: 'A strong body starts with a calm mind. What shall I teach you today?',
      rack: { name: 'Techniques', title: '🥋 Techniques', about: 'Ways to punch and kick. Learn new ones, or pick which one to use.', kind: 'technique', kinds: 'techniques', simple: 'First techniques' },
      bag: '🥋 Your techniques',
      shield: { name: 'Iron Guard', icon: '🤚', about: 'Hold J to guard with your arms and block attacks from the front. (You can’t punch while guarding.)' },
      ironShield: { name: 'Stone Guard', icon: '🪨', about: 'Walk at full speed while guarding, and monsters bounce off you.' },
      armor: { name: 'Inner Strength', icon: '🧘', about: 'A mind as strong as steel' },
      bigger: { name: 'Training Hall', icon: '🏯', section: 'From the training hall', needs: 'Needs the training hall', bought: 'A fine hall for training! Now I can teach you the hardest techniques. Have a look!' },
    },
    subclasses: {
      tiger: {
        name: 'Tiger',
        icon: '🐯',
        tagline: 'Fierce and fast. Strikes like lightning.',
        perks: ['Every hit does 1 more damage', 'You strike 25% faster', 'An orange striped headband'],
        damage: 1,
        swingSpeed: 1.25,
        hat: 'tiger',
        shrine: "the Tiger's Den",
        color: '#ff8a1f',
      },
      crane: {
        name: 'Crane',
        icon: '🦩',
        tagline: 'Graceful. Your kicks reach from far away.',
        perks: ['Your punches and kicks reach much further', 'A Perfect Dodge counter does 2 more damage', 'A white headband with a feather'],
        reach: 0.8,
        counter: 2,
        hat: 'crane',
        shrine: "the Crane's Perch",
        color: '#f4f8ff',
      },
      turtle: {
        name: 'Turtle',
        icon: '🐢',
        tagline: 'Calm and sturdy. Nothing knocks you down.',
        perks: ['2 more health', 'Your guard blocks hits from every side', 'A green headband'],
        health: 2,
        blockAllSides: true,
        hat: 'turtle',
        shrine: "the Turtle's Rock",
        color: '#6fd96a',
      },
      dragon: {
        name: 'Dragon',
        icon: '🐉',
        tagline: 'Fists of fire. Every hit burns.',
        perks: ['Your hits burn every monster nearby for 1', 'Every hit does 1 more damage', 'A fiery red headband'],
        damage: 1,
        burn: [2.5, 1],
        hat: 'dragon',
        shrine: "the Dragon's Gate",
        color: '#ff5a14',
      },
      sage: {
        name: 'Sage',
        icon: '🧘',
        tagline: 'Mind over matter. You heal as you fight.',
        perks: ['Beating a monster heals 1 health', 'Health comes back even faster', 'A purple headband'],
        healOnDefeat: 1,
        regen: 1.5,
        hat: 'sage',
        shrine: "the Sage's Garden",
        color: '#b98cff',
      },
    },
  },
};
export const DEFAULT_CLASS = 'warrior';

// The Isle of Paths: the huge island Winston sails you to once King Stuart is beaten and you've
// let Winston out of his cage in Tulane. At the Hall of Paths in the middle you choose a subclass
// (CLASSES.<class>.subclasses), and you can come back and change it. Every subclass has a shrine
// on a ring round the Hall (warriors' in the west, mages' in the east). Tough monsters guard it.
export const ISLE = {
  trees: 150,
  shrineRing: 80, // how far the shrines are from the Hall
  chests: [60, 60, 80, 80, 100], // coins in the treasure chests around the island (the last one is at the far north; the others are behind shrines)
  monsters: { gargoyles: 9, panthers: 7, gorillas: 5, golems: 5 },
};

// What the blacksmith's forge sells. Pay to build a bigger forge to unlock the upgraded things.
export const FORGE = {
  prices: { shield: 25, bow: 40 },
  biggerForge: 60,
  upgrades: { powerBow: 70, ironShield: 60, armor: 90 }, // (weapons have their own prices: see SWORDS and STAFFS)
  armorHearts: 2, // extra max health from the armor
};

// What the baker sells. `heals` is how much health it brings back. Press F to eat.
export const FOOD = {
  carry: 5, // how much food you can carry at once
  menu: [
    { id: 'apple', name: 'Apple', icon: '🍎', heals: 1, price: 3 },
    { id: 'bread', name: 'Bread', icon: '🍞', heals: 2, price: 5 },
    { id: 'pie', name: 'Berry Pie', icon: '🥧', heals: 99, price: 15 }, // 99 = all the way
  ],
};

// What monsters drop besides coins: when you're hurt, a health pickup now and then.
export const DROPS = {
  healthChance: 0.3, // chance a defeated monster drops one, if you're missing health
  magnetRange: 6, // pickups fly to you from this close...
  autoCollect: 0.7, // ...and from anywhere nearby after this many seconds
};

// Boulders around the island (scenery).
export const GATHER = {
  boulderCount: 40,
};

// The bow never runs out of arrows: it just takes a moment to draw.
export const BOW = {
  damage: 1,
  secondsPerDamage: 0.6, // power bow: +1 damage for every 0.6 seconds you hold the bow key...
  maxDamage: 4, // ...up to 4
  drawTime: 0.45, // seconds to pull the string back before the arrow flies
  speed: 32,
  range: 30, // how far an arrow flies
};

// The sea around the island. You can swim in it after jumping off the dock.
export const SEA = {
  level: -0.4, // water surface height
  radius: 340, // how far out you can swim
  swimDepth: 3.4, // swimming is underwater: your feet are this far below the surface
  monsterDepth: 2.4, // sea monsters swim this far down too
  floor: -12, // the sandy seabed
  // Sharks are common, eels are rare (two live by the tower island).
  sharks: [
    { x: 176, z: 3 },
    { x: 182, z: 72 },
    { x: 169, z: -58 },
    { x: 65, z: 188 },
    { x: -182, z: 78 },
    { x: -130, z: -169 },
    { x: 91, z: -182 },
    { x: 260, z: -52 },
    { x: 26, z: 228 },
    { x: -84, z: 195 },
    { x: -228, z: -52 },
    { x: -52, z: -221 },
    { x: 182, z: -182 },
    { x: 280, z: 58 },
    { x: 195, z: 208 },
    { x: -260, z: 130 },
    { x: 156, z: 143 },
    { x: -169, z: -234 },
  ],
  // Little islands to rest on. `chest` puts a treasure chest on it.
  islands: [
    { x: 110, z: 195, radius: 10, chest: 20 },
    { x: -176, z: 136, radius: 12 },
    { x: -195, z: -150, radius: 9, chest: 25 },
    { x: 13, z: -208, radius: 10 },
    { x: 247, z: -104, radius: 9 },
    { x: 254, z: 150, radius: 8, chest: 30 },
  ],
};

// Where things are on the island.
export const PLACES = {
  cave: { x: 31, z: -62 }, // center of the mountain with the slime's cave
  stoneCircle: { x: -57, z: -26 }, // the rainbow stones puzzle
  slimeMeadow: { x: -47, z: 49 }, // where the farmer's slime problem is
  dockZ: 6, // the dock sticks out of the east beach at this z
  towerIsland: { x: 221, z: 29, radius: 23 }, // island with the big tower and the mystery crystal
  kraken: { x: 130, z: -240 },
  seaSerpent: { x: -260, z: 13 },
  charibdisCave: { x: -39, z: 266 }, // rocky sea cave, locked with the key
  jungle: { x: 0, z: -1000, radius: 77 }, // the jungle island, far across the sea (Finn takes you)
  cellar: { x: 900, z: 0 }, // Old Man Keegan's cellar, under the trapdoor (built far away, out of sight)
  dream: { x: -1000, z: 0, y: 140 }, // the dream dimension, floating high in the sky far away
  fireIsland: { x: 0, z: 1000, radius: 70 }, // the volcano island, far across the sea (after the Viniac)
  tulane: { x: -900, z: 900, radius: 46 }, // Tulane Kingdom, where Bobert comes from (the intro starts here)
  pathIsle: { x: 900, z: -900, radius: 118 }, // the Isle of Paths: a huge island where you choose a subclass (Winston takes you, after King Stuart)
  deep: { x: -900, z: -900, radius: 54 }, // the Deep: the bottom of a sea trench, where a Tulane treasure ship sank (built far away)
  deepDive: { x: -60, z: -300 }, // where you dive down to the Deep, out at sea south of the island
};

// All monsters attack this many times faster than their base timings below and in their files
// (Charibdis's whirlpool keeps its own exact timing).
export const MONSTERS = {
  attackSpeed: 1.25,
};

// Little power-ups that last a few minutes: Barrett the gecko sells them in the jungle, and
// Grayson the fish gives one away free when you find him at sea.
export const BUFFS = {
  seconds: 300, // each one lasts five minutes
  quickFeet: { name: 'Quick Feet', icon: '🦎', price: 25, speed: 1.2, description: 'Walk and run a little faster.' },
  toughScales: { name: 'Tough Scales', icon: '🛡️', price: 35, description: 'Every hit hurts 1 less (but always at least 1).' },
  luckyTail: { name: 'Lucky Tail', icon: '🍀', price: 30, coins: 2, description: 'Monsters drop twice as many coins.' },
  fastFins: { name: 'Fast Fins', icon: '🐟', price: 0, swim: 1.5, description: 'Swim much faster.' },
  frostyFeet: { name: 'Frosty Feet', icon: '🧊', price: 0, description: "Lava can't burn you." },
};

// Grayson the friendly fish: where he can turn up, and how long he's away after giving a gift.
export const GRAYSON = {
  spots: [
    { x: 162, z: 31 }, // off the beach just north of the dock
    { x: -159, z: 120 }, // by the little island in the north-west
    { x: 18, z: -188 }, // by the little island to the south
    { x: 130, z: -117 }, // south-east, on the way to the kraken's rocks
    { x: -161, z: -57 }, // off the west beach
  ], // (all well away from the sharks)
  awaySeconds: 60,
};

// The Sky Strike: Master Oak teaches it after the spin attack (jump, then swing in mid-air).
export const SKY_STRIKE = {
  posts: 3, // training posts to smash with it in Oak's clearing
  damage: 3,
  radius: 3.5,
  speed: 32, // how fast you dive down
};

// Master Jackson, Oak's old friend: he dodges every attack except a spin attack. Beat him in a
// duel and he teaches you the Perfect Dodge (see DODGE).
export const JACKSON = {
  island: { x: 247, z: -104 }, // he trains on this little island
  health: 6, // spin attacks it takes to beat him (each spin does at least 2)
  damage: 2, // his quick jabs
  reward: 60,
};

// The dream dimension. Aleli's magic conduit holds magic, and gives you the Star Burst (press L):
// a ring of starlight that knocks back and hurts every monster around you, and wraps you in a
// star shield. Each Dream Keeper quest teaches one more dream ability.
export const DREAM = {
  wispRespawn: 25, // seconds before a popped wandering wisp floats back
  burstRadius: 6, // Star Burst: how far it reaches...
  burstDamage: 3, // ...how hard it hits...
  burstCooldown: 1.2,
  shieldHits: 1, // ...and the star shield it leaves blocks this many hits...
  shieldTime: 8, // ...for this many seconds
  healAmount: 2, // Dream Heal: the Star Burst heals you this much too
  dashSpeed: 22, // Dream Dash: your roll becomes a long dash...
  dashTime: 0.3,
  dashDamage: 1, // ...that hurts monsters you dash through
};

// The dream abilities the Dream Keeper's quests teach (see sideQuests.js). None of them has its own key.
export const DREAM_ABILITIES = {
  doubleJump: { flag: 'hasDoubleJump', name: 'Double Jump', icon: '🦘', how: 'jump again in mid-air' },
  dreamDash: { flag: 'hasDreamDash', name: 'Dream Dash', icon: '💨', how: 'your roll becomes a long dash that hurts monsters' },
  dreamHeal: { flag: 'hasDreamHeal', name: 'Dream Heal', icon: '🌈', how: 'your Star Burst heals you too' },
};

// Magic powers the Star Burst. You need a magic conduit (Aleli sells it at the dream shrine) to
// hold it. Defeating a monster gives (its health + its damage) / 4 magic points, at least 1.
export const MAGIC = {
  conduitPrice: 60, // coins
  max: 100,
  starting: 50, // magic points a new conduit comes with
  burstCost: 25, // each Star Burst
};

// Pip's crystal shop: his stall on the plaza opens once you show him the mystery crystal.
export const CRYSTALS = {
  heart: { price: 80, most: 2 }, // +1 max health each, up to `most` of them
  magic: { price: 30 }, // fills your magic all the way (needs a magic conduit)
  swift: { price: 120, speed: 1.1 }, // walk and run 10% faster, for good
  sea: { price: 90, swim: 1.25 }, // swim 25% faster, for good
  lucky: { price: 150, coins: 2 }, // every monster drops 2 more coins, for good
  frost: { price: 30 }, // Frosty Feet for five minutes: lava doesn't burn you (see BUFFS.frostyFeet)
};

// The fire island: a volcano across the sea. You can go once the Viniac is beaten (Captain Finn
// on the jungle beach takes you, or sail there). Lava hurts to walk on.
export const FIRE = {
  lavaDamage: 1, // on lava, you get burned for this much...
  lavaEvery: 0.8, // ...every this many seconds
  lavaMonsters: { most: 2, every: [12, 28] }, // at most 2 at a time, one every 12-28 s when you're near a lava flow
};

// King Stuart of Tulane, the last boss. He blocks hits from the front with his shield (a spin
// attack or a Sky Strike gets round it, or hit him from behind), sweeps his big sword, and calls
// his guards when he's hurt.
export const KING = {
  health: 40,
  damage: 3, // his sword sweep
  sweepRange: 3.4,
  guards: 2, // guards he calls (once, at half health)
};

// Thomage, the Nightmare Mage: the boss of the dream dimension (the Dream Keeper's last quest).
export const THOMAGE = {
  health: 40,
  damage: 2, // his star bolts and rune circles
  boltSpeed: 9,
  reward: 200,
};

// Velizar, the dragon boss of the fire island.
export const VELIZAR = {
  health: 30,
  flameDamage: 4, // his fire breath, to anyone in front of him
  biteDamage: 2, // a quick bite when you're close in front of him
  biteRange: 3.8,
  damage: 2, // bumping into him
  flameRange: 9,
  flameWidth: 0.55, // half-angle of the flames (radians)
  reward: 200,
};

// The Deep: the merchant's last quest (once Velizar is beaten). Dive down where the bubbles rise,
// out at sea, find the sunken Tulane ship, beat the giant crab that guards it, and bring the Star
// of Tulane back. Then Tulane's herald comes to Crestview.
export const DEEP = {
  crabs: 8, // sand crabs scuttling round the seabed
  anglers: 6, // anglerfish floating in the dark, with glowing lures
  reward: 150, // coins from the merchant
  boss: {
    health: 30,
    damage: 2, // its quick claw snap, up close (and bumping into it)
    slamDamage: 4, // its big claw slam, after a red circle shows where
    slamRadius: 3.2,
  },
};

// The sailboat: unlocked once you've been to the jungle, built at the dock.
export const BOAT = {
  price: 60, // coins
  speed: 9,
  fastSpeed: 14,
};

export const CHARIBDIS = {
  health: 30,
  damage: 5, // to anyone in the whirlpool...
  tickSeconds: 3, // ...every this many seconds
  whirlpoolRadius: 6,
  onSeconds: 5, // whirlpool spins this long...
  offSeconds: 9, // ...then stops this long, then starts again
  summonsHelpers: false, // true: calls 3 sharks or an eel each time the whirlpool starts
  maxHelpers: 6,
  // Extra ways it fights back (so it isn't too easy):
  pull: 2.2, // how hard the whirlpool drags you in
  shieldedWhileSpinning: true, // the spinning water protects it: attacks only work while it's stopped
  biteDamage: 3, // when the whirlpool is stopped, it lunges and bites anyone close...
  biteRange: 4.8,
  biteWindup: 0.9, // ...after opening its mouth wide for this long
  biteCooldown: 2.2,
  spitDamage: 1, // while the whirlpool spins, it spits water balls at you if you stay outside it
  spitEvery: 2,
  spitRange: 22,
};

// Saved games (press Esc in the game). Bump `version` after a big change to the game:
// saves made with a different version can't be loaded any more (they're not converted).
export const SAVES = {
  version: 2, // 2: wood, stone, arrows and golden health are gone
};

export const QUEST = {
  slimeHealth: 10, // sword hits (with the starting sword) to defeat the Gelationus Slime
  rewardCoins: 100,
};

// Drawing (performance). Things further than this from the camera aren't drawn.
export const RENDER = {
  npcDrawDistance: 110, // townspeople (each one is lots of little parts)
};
