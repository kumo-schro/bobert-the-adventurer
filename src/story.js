// The story's words, wired up for the game. The words themselves (every line a character says, who
// says it and when) live in src/data/dialogue.json: edit them with the editor (`npm run dev`, then
// open /editor.html), and the running game picks the changes up straight away. Who everyone is
// (personality, backstory) is in src/data/characters.json.
//
// This file keeps the same shapes the rest of the game has always used (SIDE_QUESTS.gems.text.offer
// and so on), so callers don't need to know about the database. What stays here is code: who gives
// which quest, how people look, village names and roof colors.
//
// Dialogue ids:
//   quest.<id>.title, quest.<id>.<stage>   a quest's name and what its giver says at each stage
//                                          (locked, offer, active, back, turnIn, complete, later:
//                                          see quest/Quest.js)
//   chat.<name>                            what someone with no quest says
//   shop.<keeper>.greeting / .bought       shopkeepers (see shops.js)

import { DB, lines, text, fill } from './data/db.js';

const STAGES = ['locked', 'offer', 'active', 'back', 'turnIn', 'complete', 'later'];

/**
 * A quest's words: `title` (read it when it's needed) and `text`, the pages for each stage it has in
 * dialogue.json (getters, so they're always the latest). `stages` adds or replaces stages: a getter,
 * or (King Stuart's offer) a function of Bobert's class.
 */
function quest(id, more = {}, stages = {}) {
  const pages = {};
  for (const stage of STAGES) {
    const key = `quest.${id}.${stage}`;
    if (key in DB.dialogue) Object.defineProperty(pages, stage, { enumerable: true, configurable: true, get: () => lines(key) });
  }
  Object.defineProperties(pages, Object.getOwnPropertyDescriptors(stages));
  return {
    ...more,
    get title() {
      return text(`quest.${id}.title`);
    },
    text: pages,
  };
}

/** Someone with something to say (chat.<name> in dialogue.json). */
const person = (name, look) => ({ name, look, lines: lines(`chat.${name.toLowerCase()}`) });

/** A shopkeeper's greeting and what they say when you buy something (shop.<name>.greeting / .bought). */
function shopkeeper(name, more = {}) {
  const id = name.toLowerCase();
  return {
    name,
    ...more,
    get greeting() {
      return text(`shop.${id}.greeting`);
    },
    get bought() {
      return text(`shop.${id}.bought`);
    },
  };
}

export const MAIN_QUEST = quest('main');

export const OBJECTIVES = {
  get meet() {
    return text('quest.main.objective.meet');
  },
  get slay() {
    return text('quest.main.objective.slay');
  },
  get pickup() {
    return text('quest.main.objective.pickup');
  },
};

export const TOASTS = {
  get slimeAppeared() {
    return text('quest.main.toast.slimeAppeared');
  },
  get slimeDefeated() {
    return text('quest.main.toast.slimeDefeated');
  },
  get artifact() {
    return text('quest.main.toast.artifact');
  },
};

// The intro: Bobert juggles swords for King Stuart of Tulane, an accident happens, and he is
// banished to Crestview Village. A mage juggles fireballs conjured with magic instead (theme.md),
// and a monk juggles stones: {weapon} in the narration.
export const JUGGLING = { warrior: 'sword', mage: 'fireball', monk: 'stone' };
const weapon = (cls) => JUGGLING[cls] ?? 'sword';
// How Bobert gets ready to fight King Stuart: {draw} in the king's offer.
const DRAW = { mage: 'open your spell book', monk: 'raise your fists' };

export const SIDE_QUESTS = {
  gems: quest('gems', { giver: 'Pip' }),
  hunt: quest('hunt', { giver: 'Jonah' }),
  puzzle: quest('puzzle', { giver: 'Elda' }),
  crystal: quest('crystal', { giver: 'Captain Finn' }),
  charibdis: quest('charibdis', { giver: 'Old Man Keegan' }),
  // More quests the villagers give you over time (after their first one).
  shells: quest('shells', { giver: 'Pip' }),
  wood: quest('wood', { giver: 'Jonah' }),
  reverse: quest('reverse', { giver: 'Elda' }),
  stone: quest('stone', { giver: 'Julian' }),
  jungle: quest('jungle', { giver: 'Captain Finn' }),
  // The jungle and the dream dimension.
  oak: quest('oak', { giver: 'Master Oak' }),
  vine: quest('vine', { giver: 'Master Oak' }),
  findJackson: quest('findJackson', { giver: 'Master Oak' }),
  skyStrike: quest('skyStrike', { giver: 'Master Oak' }),
  jackson: quest('jackson', { giver: 'Master Jackson' }),
  velizar: quest('velizar', { giver: 'Ani' }),
  // Before Velizar is beaten, the merchant says what they say after the first quest.
  deep: quest('deep', { giver: 'Merchant' }, {
    get locked() {
      return lines('quest.main.complete');
    },
  }),
  king: quest('king', { giver: 'King Stuart' }, {
    // (a function of Bobert's class: what he juggled, and what he fights with)
    offer: (cls) => fill(lines('quest.king.offer'), { weapon: weapon(cls), draw: DRAW[cls] ?? 'draw your sword' }),
  }),
  stars: quest('stars', { giver: 'Dream Keeper' }),
  wisps: quest('wisps', { giver: 'Dream Keeper' }),
  hop: quest('hop', { giver: 'Dream Keeper' }),
  thomage: quest('thomage', { giver: 'Dream Keeper' }),
};

// Pip, once you've got the mystery crystal: he tells you about Old Man Keegan, and opens a crystal shop.
export const PIP_CRYSTAL = {
  first: lines('pip.crystal'),
  shop: {
    get title() {
      return text('shop.pip.title');
    },
    get greeting() {
      return text('shop.pip.greeting');
    },
  },
};

export const INTRO = {
  get kingdom() {
    return text('intro.caption.kingdom');
  },
  king: lines('intro.king'),
  narration: (cls = 'warrior') => fill(lines('intro.narration'), { weapon: weapon(cls) }),
  get village() {
    return text('intro.caption.village');
  },
  soldiers: (cls = 'warrior') => fill(lines('intro.soldiers'), { weapon: weapon(cls) }),
};

// Once Bobert brings the Star of Tulane up from the Deep, Tulane's herald comes to Crestview.
export const HERALD = lines('herald.tale');

export const TULANE_GUARD = lines('chat.tulaneGuard');

// The end of the story (after King Stuart).
export const ENDING = lines('ending.narration');

// Max, Captain Finn's young deckhand, fishes on the beach beside the dock.
export const MAX = lines('chat.max');

// Ward the woodcutter chops wood on the way from the village to the mountain.
export const WARD = lines('chat.ward');

// Winston the wayfinder. King Stuart locked him in a cage in the courtyard of Tulane; once the king
// is beaten you can let him out, and he sails you to Amberfall to choose a subclass.
export const WINSTON = {
  caged: lines('winston.caged'), // before King Stuart is beaten
  freed: lines('winston.freed'), // King Stuart is beaten, and you open the cage
  isle: lines('winston.isle'), // on the beach of Amberfall, before you've chosen a path
  get tripsGreeting() {
    return text('shop.winston.greeting');
  },
};

// Master Zach, who taught Master Oak and Master Jackson, lives on the island toward the sunset.
export const ZACH = lines('chat.zach');

// Ollie looks after the save stones.
export const OLLIE = lines('chat.ollie');

// What side-quest givers say before you've helped the merchant.
export const QUEST_LOCKED = lines('villager.questLocked');

// What a villager says while they don't have a new quest for you yet.
export const COME_BACK_LATER = lines('villager.comeBackLater');

export const VILLAGER_CHATTER = Object.fromEntries(['Clara', 'Emi', 'Hatty', 'Eve', 'Evie', 'Julian'].map((name) => [name, lines(`chat.${name.toLowerCase()}`)]));

// Willowby: a little village north of the road to the dock (six houses round a well). The first
// one stands by the well; the others stroll round the square.
export const WILLOWBY = {
  name: 'Willowby',
  folk: [
    person('Mabel', 'grandma'),
    person('Tobias', 'farmer'),
    person('Wren', 'kid'),
    person('Felix', 'sailor'),
    person('Daisy', 'painter'),
    person('Rosie', 'villager'),
  ],
};

// The people of Tulane's town: a square of houses on each side of the road up to the castle.
export const TULANE_TOWN = {
  Westgate: [
    person('Agnes', 'grandma'),
    person('Bertram', 'farmer'),
    person('Lottie', 'kid'),
    person('Percy', 'fisher'),
    person('Ivy', 'painter'),
    person('Cedric', 'villager'),
  ],
  Eastgate: [
    person('Hazel', 'gardener'),
    person('Gideon', 'guard'),
    person('Millie', 'baker'),
    person('Rupert', 'elder'),
    person('Tilly', 'kid'),
    person('Oswin', 'sailor'),
  ],
};

// More of Tulane's people: they stroll up and down the road between the squares.
export const TULANE_STROLLERS = [person('Barnaby', 'herald'), person('Clementine', 'grandma'), person('Pippa', 'kid'), person('Ambrose', 'oldMan')];

// Tulane's merchants (they charge more: COINS.islePrices in config.js). Where each stands: a
// square's market stall spot or blacksmith spot (see IsleVillage).
export const TULANE_SHOPS = {
  market: shopkeeper('Martha', { look: 'baker', town: 'Westgate', spot: 'marketSpot' }),
  potions: shopkeeper('Silas', { look: 'oldMan', town: 'Westgate', spot: 'smithSpot' }),
  smith: shopkeeper('Godfrey', { look: 'blacksmith', town: 'Eastgate', spot: 'smithSpot' }),
};

// Tulane's quests: two from Agnes in Westgate, two from Hazel in Eastgate (once you've sailed there).
export const TULANE_QUESTS = {
  locked: lines('tulane.questLocked'),
  scrolls: quest('scrolls'),
  slimes: quest('royalSlimes'),
  flowers: quest('goldFlowers'),
  panthers: quest('panthers'),
};

export const BAKER = shopkeeper('Hana');

// Amberfall's shops: a market stall in every village, and a blacksmith in Emberbrook. Everything came
// a long way across the sea, so it costs more than in Crestview (COINS.islePrices in config.js).
export const ISLE_SHOPS = {
  merchants: {
    Maplewood: { name: 'Tamsin', look: 'farmer' },
    Hollowmere: { name: 'Corwin', look: 'fisher' },
    Emberbrook: { name: 'Juniper', look: 'gardener' },
  },
  get merchantGreeting() {
    return text('shop.isleMarket.greeting');
  },
  get merchantBought() {
    return text('shop.isleMarket.bought');
  },
  smith: shopkeeper('Greta', { village: 'Emberbrook' }),
};

// Amberfall's three villages (see PathIsle.js and quest/isleQuests.js). Each has an elder with three
// quests, one after another: a job, a puzzle, then a boss. And a couple of neighbours to chat with.
export const AMBERFALL = {
  villages: [
    {
      name: 'Maplewood',
      elder: 'Rowan',
      look: 'farmer',
      roofs: ['#d9493f', '#e08a2e', '#c9402c'],
      neighbours: [person('Fern', 'gardener'), person('Tobin', 'kid')],
      quests: { amberSlimes: quest('amberSlimes'), lanterns: quest('lanterns'), slimeKing: quest('slimeKing') },
    },
    {
      name: 'Hollowmere',
      elder: 'Willa',
      look: 'elder',
      roofs: ['#7a4fd1', '#3f7fd9', '#5a4a9a'],
      neighbours: [person('Nell', 'grandma'), person('Otis', 'fisher')],
      quests: { nightBats: quest('nightBats'), bells: quest('bells'), batQueen: quest('batQueen') },
    },
    {
      name: 'Emberbrook',
      elder: 'Bram',
      look: 'villager',
      roofs: ['#2fa36b', '#e08a2e', '#3f8a45'],
      neighbours: [person('Poppy', 'painter'), person('Hugo', 'guard')],
      quests: { goldenAcorns: quest('goldenAcorns'), chimes: quest('chimes'), colossus: quest('colossus') },
    },
  ],
};

// Amberfall's dungeons (see world/Dungeon.js): Ida the explorer, at the Hall of Paths, sends you
// down each one in turn. Their rooms are in world/dungeonLayouts.js.
export const DUNGEON_TEXT = {
  ida: {
    name: 'Ida',
    locked: [
      'Oh, hello! I am Ida. I explore the old places under the ground, and Amberfall is full of them!',
      'Choose your path at the Stone of Paths first. Then come back and talk to me: I could use a hero.',
    ],
  },
  // Shown the first time you walk into a room.
  hints: {
    fight: 'The doors slam shut! Defeat every monster to open them.',
    blocks: 'Push the stone blocks onto the glowing plates: stand next to a block and press T. Stuck? Pull the lever by the door.',
    braziers: 'Light every brazier with T, quick! Each one only burns for a little while.',
    beams: 'Turn the mirrors with T to bend the beam of light onto the sunstone.',
  },
  mine: {
    name: 'the Old Amber Mine',
    door: 'Press T to go down into the Old Amber Mine',
    quest: {
      title: 'The Old Amber Mine',
      objective: 'Explore the Old Amber Mine, out past Maplewood, and find the treasure at the bottom',
      text: {
        offer: [
          'Oh, hello! I am Ida. I explore the old places under the ground, and Amberfall is full of them!',
          'Out past Maplewood, in the west, there is an old amber mine. The miners left in a hurry, long ago. Something big scared them away.',
          'Go down and find what they left at the very bottom. Push, fight, think! I will wait right here.',
        ],
        active: ['The Old Amber Mine is out past Maplewood, in the west. Look for the stone doorway in the rocks.'],
        turnIn: ["You found the miners' treasure! And you met Old Rumble?! Ha! Here, you have earned this."],
        complete: ['I am writing all about the mine in my book. You are in it, of course.'],
      },
    },
  },
  caves: {
    name: 'the Echo Caves',
    door: 'Press T to go down into the Echo Caves',
    quest: {
      title: 'The Echo Caves',
      objective: 'Explore the Echo Caves, out past Hollowmere, and find the treasure at the bottom',
      text: {
        offer: [
          'Next: the Echo Caves, out past Hollowmere in the north. Shout in there and the caves shout back!',
          'They say a spider queen lives at the very bottom, sitting on a pile of treasure. Spiders do love shiny things.',
          'Bring a light. Well, light the braziers. You will see.',
        ],
        active: ['The Echo Caves are out past Hollowmere, in the north.'],
        turnIn: ['Queen Skitter, beaten! And all that treasure! You are braver than I am. Here.'],
        complete: ['I still hear echoes when I close my eyes. Echoes... echoes...'],
      },
    },
  },
  vault: {
    name: 'the Sunstone Vault',
    door: 'Press T to go down into the Sunstone Vault',
    quest: {
      title: 'The Sunstone Vault',
      objective: 'Explore the Sunstone Vault, out past Emberbrook, and find the treasure at the bottom',
      text: {
        offer: [
          'The last one is the oldest place on Amberfall: the Sunstone Vault, out past Emberbrook in the east.',
          'The first people of Amberfall kept their sunstones there. Bend the light onto a sunstone, and the doors open.',
          'And a great golden panther guards the treasure, they say. Be careful!',
        ],
        active: ['The Sunstone Vault is out past Emberbrook, in the east.'],
        turnIn: ['Goldfang, beaten! And the treasure of the sunstones! You are the greatest explorer Amberfall has ever seen. Well, after me.'],
        complete: ['Three dungeons! I think I need a nap. A long one.'],
      },
    },
  },
};
