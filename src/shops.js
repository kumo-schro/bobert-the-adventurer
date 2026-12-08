// What each shop sells. Each function gets the player and returns the items for the Shop menu
// (see ui/Shop.js for the fields). Add a new item by adding an entry to a list.

import { FORGE, FOOD, BOW, BOLT, BUFFS, MAGIC, CRYSTALS, DREAM_ABILITIES, ROYAL, COINS } from './config.js';
import { BAKER, PIP_CRYSTAL, WINSTON, ISLE_SHOPS } from './story.js';

const U = FORGE.upgrades;

/**
 * The forge: what's for sale depends on your class (CLASSES.<class>.shop in config.js). A warrior
 * shops with the blacksmith (weapons, a shield, a bow, armor), a mage with the Bookseller (spell
 * books, a magic ward, stoneskin), and a monk with the Mentor (techniques, a guard, inner strength).
 * Pay to build a bigger forge (or library, or training hall) to unlock the upgrades.
 */
/** Is the royal treasury open (King Stuart beaten)? FORGE_SHOP.game is set by main.js. */
const royalOpen = () => FORGE_SHOP.game?.quests.king?.stage === 'complete';
const ROYAL_LOCKED = 'Those come from the royal treasury of Tulane. Beat King Stuart, and they are yours to buy!';

/**
 * The royal treasures for this player's class (ROYAL in config.js), as a section of the forge's
 * menu: shown from the start (so you know they're coming), for sale once King Stuart is beaten.
 */
function royalTreasures(player) {
  const shop = player.classDef.shop;
  const open = royalOpen();
  return ROYAL.treasures
    .filter((t) => !t.class || t.class === player.class)
    .map((t, i) => {
      const needsArmor = t.needs === 'armor' && !player.armor;
      return {
        section: i === 0 ? ROYAL.section[player.class] ?? 'Royal treasures' : undefined,
        name: t.name,
        icon: t.icon,
        description: `${t.about}.`,
        price: t.price,
        owned: player.treasures.includes(t.id),
        locked: !open ? ROYAL.locked : needsArmor ? `Needs the ${shop.armor.name}` : null,
        lockedMessage: !open ? ROYAL_LOCKED : `That goes over the ${shop.armor.name}. Get that first!`,
        buy: () => player.giveTreasure(t.id),
        bought: 'Fit for a king! It is yours for good.',
      };
    });
}

export const FORGE_SHOP = {
  title: (player) => player.classDef.shop.title,
  greeting: (player) => (royalOpen() ? `${player.classDef.shop.greeting} And look: treasures from Tulane's royal treasury!` : player.classDef.shop.greeting),
  forgeBuilt: false,
  onBuilt: null, // set by main.js: makes the forge bigger in the village
  game: null, // set by main.js
  items(player) {
    const def = player.classDef;
    const shop = def.shop;
    const better = def.weapons[1].name.replace("'", '’');
    const list = [
      {
        action: true,
        name: shop.rack.name,
        icon: def.icon,
        description: shop.rack.about,
        price: 0,
        buttonLabel: 'Look',
        buy: () => this.weaponRack?.open(),
      },
      {
        name: shop.shield.name,
        icon: shop.shield.icon,
        description: shop.shield.about,
        price: FORGE.prices.shield,
        owned: player.hasShield,
        buy: () => player.giveShield(),
      },
    ];
    if (def.bow) {
      list.push({
        name: 'Bow',
        icon: '🏹',
        description: 'Press K to shoot. It aims at the closest monster in front of you, and never runs out of arrows.',
        price: FORGE.prices.bow,
        owned: player.hasBow,
        buy: () => player.giveBow(),
      });
    }
    if (!this.forgeBuilt) {
      const extras = [def.bow ? 'the Power Bow' : null, `the ${shop.ironShield.name}`, `the ${shop.armor.name}`].filter(Boolean).join(', ');
      list.push({
        section: 'Upgrade',
        name: shop.bigger.name,
        icon: shop.bigger.icon,
        description: `Help build a ${shop.bigger.name.toLowerCase()}, and you can get the ${better}, more big ${shop.rack.kinds}, ${extras}!`,
        price: FORGE.biggerForge,
        buy: () => {
          this.forgeBuilt = true;
          this.onBuilt?.();
        },
        bought: shop.bigger.bought,
      });
      return [...list, ...royalTreasures(player)];
    }
    const upgrade = (item) => ({ bought: 'Use it well!', ...item });
    let section = shop.bigger.section;
    if (def.bow) {
      list.push(
        upgrade({
          section,
          name: 'Power Bow',
          icon: '🎯',
          description: `Hold K to charge a stronger arrow, up to ${BOW.maxDamage} damage.`,
          price: U.powerBow,
          owned: player.bowTier >= 1,
          locked: player.hasBow ? null : 'Needs the Bow',
          lockedMessage: 'I can only upgrade a bow you already have. Buy the Bow first!',
          buy: () => player.upgradeBow(),
        }),
      );
      section = undefined; // (the heading goes on the first of them)
    }
    list.push(
      upgrade({
        section,
        name: shop.ironShield.name,
        icon: shop.ironShield.icon,
        description: shop.ironShield.about,
        price: U.ironShield,
        owned: player.shieldTier >= 1,
        locked: player.hasShield ? null : `Needs the ${shop.shield.name}`,
        lockedMessage: `That comes after the ${shop.shield.name}. Get that first!`,
        buy: () => player.upgradeShield(),
      }),
      upgrade({
        name: shop.armor.name,
        icon: shop.armor.icon,
        description: `${shop.armor.about}: ${FORGE.armorHearts} more health.`,
        price: U.armor,
        owned: player.armor,
        buy: () => player.giveArmor(),
      }),
    );
    return [...list, ...royalTreasures(player)];
  },
};

/** One line about a weapon (from SWORDS or STAFFS): its numbers in words, then what's special about it. */
export function describeWeapon(w, staff) {
  const bits = [`${w.damage} damage`];
  const speed = w.speed ?? 1;
  if (speed !== 1) bits.push(speed >= 1.3 ? 'very fast' : speed > 1 ? 'fast' : speed <= 0.65 ? 'very slow' : 'slow');
  if (!staff) {
    if (w.reach >= 2) bits.push('very long reach');
    else if (w.reach >= 1.6) bits.push('long reach');
    else if (w.reach < 1) bits.push('short reach');
    if (w.knockback > 1) bits.push('sends monsters flying');
  } else {
    if (w.casts && w.casts !== BOLT.casts) bits.push(`${w.casts} bolts before a rest`);
    if (w.cooldown && w.cooldown < BOLT.cooldown) bits.push('a shorter rest');
    if (w.range) bits.push('bolts fly twice as far');
  }
  if (w.heal) bits.push(`beating a monster heals ${w.heal} health`);
  if (w.burn) bits.push('burns every monster nearby');
  if (w.freeze) bits.push('freezes monsters');
  if (w.chain) bits.push('lightning jumps to a second monster');
  const text = bits.join(', ');
  return `${text[0].toUpperCase()}${text.slice(1)}.`;
}

/** A weapon as a row of a Shop menu: owned ones can be picked up ("Use"). */
function weaponItem(player, w, extra = {}) {
  return {
    name: w.name,
    icon: w.icon,
    description: describeWeapon(w, player.casts),
    price: w.price ?? 0,
    owned: player.ownsWeapon(w.id),
    using: player.weapon === w,
    used: player.casts ? `Your staff reads from the ${w.name} now.` : player.classDef.attack === 'fists' ? `You're using the ${w.name} now.` : `The ${w.name} is in your hand now.`,
    use: () => player.useWeapon(w.id),
    buy: () => player.giveWeapon(w.id),
    bought: player.casts ? `The ${w.name}, yours to keep! Your staff is reading from it now.` : player.classDef.attack === 'fists' ? `You learned the ${w.name}! You're using it now.` : `One ${w.name}, yours to keep! It's in your hand now.`,
    ...extra,
  };
}

/**
 * The forge's weapon rack (open it from the forge): every weapon for your class (SWORDS or STAFFS
 * in config.js). The simple ones are always for sale, the best need the bigger forge, and the
 * trophies can't be bought: you win them from bosses.
 */
export const WEAPON_RACK = {
  title: (player) => player.classDef.shop.rack.title,
  greeting(player) {
    const { kind, kinds } = player.classDef.shop.rack;
    return `Take your pick! Get a ${kind} and it is yours to keep. You can swap between the ${kinds} you have here, or in your bag (press B).`;
  },
  items(player) {
    const weapons = player.classDef.weapons;
    const shop = player.classDef.shop;
    const sections = [
      [shop.rack.simple, weapons.filter((w) => !w.forge && !w.trophy && !w.royal), () => ({})],
      [
        shop.bigger.section,
        weapons.filter((w) => w.forge),
        () => (FORGE_SHOP.forgeBuilt ? {} : { locked: shop.bigger.needs, lockedMessage: `That one needs the ${shop.bigger.name.toLowerCase()}. Help build it! (Ask at the forge.)` }),
      ],
      [
        ROYAL.section[player.class] ?? 'Royal treasures',
        weapons.filter((w) => w.royal),
        () => (royalOpen() ? {} : { locked: ROYAL.locked, lockedMessage: ROYAL_LOCKED }),
      ],
      [
        'Boss trophies',
        weapons.filter((w) => w.trophy),
        (w) => ({ locked: w.from, lockedMessage: `That one can't be bought. ${w.from} and it's yours!` }),
      ],
    ];
    return sections.flatMap(([section, list, extra]) => list.map((w, i) => weaponItem(player, w, { section: i === 0 ? section : undefined, ...(player.ownsWeapon(w.id) ? {} : extra(w)) })));
  },
};

/** Your weapons bag (press B, or the pause menu): the weapons you own. Pick the one to use. */
export const WEAPON_BAG = {
  title: (player) => player.classDef.shop.bag,
  key: 'weapons',
  greeting(player) {
    const total = player.classDef.weapons.length;
    const owned = player.ownedWeapons.length;
    const { kind, kinds } = player.classDef.shop.rack;
    const seller = player.classDef.shop.keeper.toLowerCase();
    if (owned === 1) return `This is your only ${kind} so far. There are ${total} to collect: the ${seller} at the forge has lots, and bosses guard the best ones!`;
    return `You have ${owned} of ${total} ${kinds}. Pick the one to use.`;
  },
  items(player) {
    return player.ownedWeapons.map((w) => weaponItem(player, w));
  },
};

/** Hana's bakery: food heals you (press F to eat). */
export const BAKERY_SHOP = {
  title: `${BAKER.name}'s Bakery`,
  greeting: BAKER.greeting,
  items(player) {
    return FOOD.menu.map((food) => ({
      name: food.name,
      article: 'a',
      icon: food.icon,
      description: `${food.heals >= 99 ? 'Heals you all the way' : `Heals ${food.heals} health`}. (You have ${player.food.length}/${FOOD.carry} food.)`,
      price: food.price,
      locked: player.food.length >= FOOD.carry ? 'Bag full' : null,
      lockedMessage: `Your bag is full! You can carry ${FOOD.carry} things. Eat something first (press F).`,
      buy: () => player.addFood(food.id),
      bought: BAKER.bought,
    }));
  },
};

/** A market stall far from home (Amberfall's villages, Tulane): Hana's food, for more coins (COINS.islePrices). */
export const isleMarket = (name, { greeting = ISLE_SHOPS.merchantGreeting, bought = ISLE_SHOPS.merchantBought } = {}) => ({
  title: `${name}'s Market Stall`,
  greeting,
  priceScale: COINS.islePrices,
  items: (player) => BAKERY_SHOP.items(player).map((item) => ({ ...item, bought })),
});

/** Barrett's buffs, sold far from home (Tulane) for more coins. `def`: { name, greeting, bought }. */
export const buffShop = (def) => ({
  title: `${def.name}'s Potions`,
  greeting: def.greeting,
  priceScale: COINS.islePrices,
  items: (player) => BARRETT_SHOP.items(player).map((item) => ({ ...item, bought: def.bought })),
});

/**
 * A blacksmith far from home (Greta in Emberbrook, on Amberfall; Tulane's royal smith): what the
 * forge in Crestview sells for your class (the
 * weapon rack and the gear, but not building a bigger forge, and not the boss trophies), for more
 * coins (COINS.islePrices). What the bigger forge unlocks still needs the one in Crestview built.
 */
export const smithShop = (def) => ({
  title: `${def.name}'s Forge`,
  greeting: def.greeting,
  priceScale: COINS.islePrices,
  items(player) {
    const trophies = new Set(player.classDef.weapons.filter((w) => w.trophy).map((w) => w.name));
    const weapons = WEAPON_RACK.items(player).filter((item) => !trophies.has(item.name));
    const bigger = player.classDef.shop.bigger.name;
    const gear = FORGE_SHOP.items(player)
      .filter((item) => !item.action && item.name !== bigger)
      .map((item, i) => ({ ...item, section: i === 0 ? 'Gear' : item.section === 'Upgrade' ? undefined : item.section, bought: def.bought }));
    return [...weapons, ...gear];
  },
});
export const ISLE_SMITH = smithShop(ISLE_SHOPS.smith);

/** The boat map: where to sail. (Not a shop really: every choice is free.) */
export const BOAT_MENU = {
  title: '⛵ Boat map',
  greeting: 'Where to, captain?',
  items() {
    const game = this.game;
    const boat = game.boat;
    const at = boat.object3d.position;
    const jungle = game.jungle;
    const near = (isle) => Math.hypot(at.x - isle.center.x, at.z - isle.center.z) < isle.radius + 60;
    const inJungleSea = near(jungle);
    const inFireSea = near(game.fireIsland);
    const list = [];
    if (game.quests.vine.stage === 'complete' && !inFireSea) {
      const fire = game.fireIsland;
      list.push({
        action: true,
        name: 'Sail to the fire island',
        icon: '🌋',
        description: 'Follow the warm currents to the volcano island.',
        price: 0,
        buttonLabel: 'Set sail',
        buy: () => {
          boat.sailTo(game, fire.center.x, fire.center.z - fire.edgeRadius(0, -1) - 8, 0);
          fire.arrived(game);
          game.questLog.toast('You sailed to the fire island! It is hot here...');
        },
      });
    }
    if (!inJungleSea) {
      list.push({
        action: true,
        name: 'Sail to the jungle',
        icon: '🌴',
        description: 'Follow the sea currents all the way to the jungle island.',
        price: 0,
        buttonLabel: 'Set sail',
        buy: () => {
          boat.sailTo(game, jungle.center.x, jungle.center.z + jungle.edgeRadius(0, 1) + 8, Math.PI);
          game.questLog.toast('You sailed to the jungle island!');
        },
      });
    }
    list.push({
      action: true,
      name: inJungleSea || inFireSea ? 'Sail home' : 'Sail back to the dock',
      icon: '⚓',
      description: 'Back to Captain Finn\'s dock on the home island.',
      price: 0,
      buttonLabel: 'Set sail',
      buy: () => {
        boat.sailTo(game, boat.mooring.x, boat.mooring.z, -Math.PI / 2);
        game.questLog.toast('Home to the dock!');
      },
    });
    list.push({
      action: true,
      name: 'Hop out and swim',
      icon: '🌊',
      description: 'Jump over the side. (Your boat waits right here.)',
      price: 0,
      buttonLabel: 'Splash!',
      buy: () => boat.hopOut(game),
    });
    list.push({
      action: true,
      name: 'Keep exploring',
      icon: '🧭',
      description: 'Steer with the move keys. Hold Shift to go faster.',
      price: 0,
      buttonLabel: 'OK',
      buy: () => {},
    });
    return list;
  },
};

/**
 * The dream shrine (Aleli): sells the magic conduit, which gives you the Star Burst (press L) and
 * holds the magic it runs on. The Dream Keeper's quests teach the other dream abilities; the shrine
 * lists them so you can see which quest teaches which.
 */
export const DREAM_SHRINE = {
  title: '✨ Dream Shrine',
  greeting: 'Dream magic, dreamer! A conduit holds it, and every monster you defeat fills it up.',
  quests: {}, // set in main.js: ability id -> the quest that teaches it
  items(player) {
    const list = [
      {
        name: 'Magic Conduit',
        icon: '🔮',
        description: `Gives you the STAR BURST: press L for a ring of starlight that blasts monsters away and shields you. Each one uses ${MAGIC.burstCost} magic; defeat monsters for more.`,
        price: MAGIC.conduitPrice,
        owned: player.hasConduit,
        buy: () => {
          player.hasConduit = true;
          player.magic = Math.max(player.magic, MAGIC.starting);
        },
        bought: 'Feel it hum? Press L to let the stars out! Every monster you defeat gives you more magic.',
      },
    ];
    Object.entries(DREAM_ABILITIES).forEach(([id, a], i) => {
      const quest = this.quests[id];
      list.push({
        section: i === 0 ? 'Dream abilities (the Dream Keeper teaches them)' : undefined,
        name: a.name,
        icon: a.icon,
        description: `${a.how[0].toUpperCase()}${a.how.slice(1)}.`,
        price: 0,
        owned: player[a.flag],
        locked: player[a.flag] ? null : 'Quest',
        lockedMessage: `The Dream Keeper teaches this one. Do her quest "${quest?.title ?? '?'}".`,
        buy: () => {},
      });
    });
    return list;
  },
};

/** Pip's crystals (once you've shown Pip the mystery crystal). */
export const PIP_SHOP = {
  title: PIP_CRYSTAL.shop.title,
  greeting: PIP_CRYSTAL.shop.greeting,
  items: (player) => [
    {
      name: 'Heart Crystal',
      icon: '💗',
      description: `One more health, for good! (You have ${player.heartCrystals}/${CRYSTALS.heart.most}.)`,
      price: CRYSTALS.heart.price,
      owned: player.heartCrystals >= CRYSTALS.heart.most,
      buy: () => player.addHeartCrystal(),
      bought: 'It glows right into you! You feel tougher already.',
    },
    {
      name: 'Magic Crystal',
      icon: '💎',
      description: 'Fills your magic all the way up.',
      price: CRYSTALS.magic.price,
      locked: !player.hasConduit ? 'Needs a conduit' : player.magic >= MAGIC.max ? 'Magic full' : null,
      lockedMessage: !player.hasConduit
        ? 'Ooh, this one is magic! You need a magic conduit to hold it. They say they sell them in the dream dimension...'
        : 'Your magic is already full!',
      buy: () => player.addMagic(MAGIC.max),
      bought: 'WHOOSH! That is a LOT of magic.',
    },
    {
      name: 'Frost Crystal',
      icon: '🧊',
      description: "Frosty Feet for five minutes: lava can't burn you.",
      price: CRYSTALS.frost.price,
      locked: player.buffs.frostyFeet ? `${Math.ceil(player.buffs.frostyFeet / 60)} min left` : null,
      buy: () => player.addBuff(PIP_SHOP.game, 'frostyFeet'),
      bought: 'Brrr! Your feet are frosty. Go and stomp on some lava!',
    },
    {
      name: 'Swift Crystal',
      icon: '⚡',
      description: 'Walk and run a little faster, for good.',
      price: CRYSTALS.swift.price,
      owned: player.swiftCrystal,
      buy: () => (player.swiftCrystal = true),
      bought: 'Zoom! Your feet feel lighter already.',
    },
    {
      name: 'Sea Crystal',
      icon: '🌊',
      description: 'Swim much faster, for good.',
      price: CRYSTALS.sea.price,
      owned: player.seaCrystal,
      buy: () => (player.seaCrystal = true),
      bought: 'Now you swim like a fish! Well, almost.',
    },
    {
      name: 'Lucky Crystal',
      icon: '🍀',
      description: 'Every monster you defeat drops 2 more coins, for good.',
      price: CRYSTALS.lucky.price,
      owned: player.luckyCrystal,
      buy: () => (player.luckyCrystal = true),
      bought: 'Lucky you! Coins will just love you now.',
    },
  ],
  game: null, // set in main.js
};

/**
 * Captain Finn's trips (on the jungle beach and the fire island): home to the dock, to the
 * jungle, or (once the Viniac is beaten) to the fire island.
 */
export const FINN_TRIPS = {
  title: '⚓ Captain Finn',
  greeting: 'Where to, adventurer?',
  game: null, // set in main.js
  here: null, // set by whoever opens it: 'jungle' or 'fire'
  items() {
    const game = this.game;
    const fireOpen = game.quests.vine.stage === 'complete';
    const heraldCame = game.quests.deep?.stage === 'complete'; // the Star of Tulane is found: Tulane has heard of you
    const trip = (name, icon, description, go) => ({ action: true, name, icon, description, price: 0, buttonLabel: 'Let\'s go', buy: go });
    const list = [
      trip('Home to the dock', '⚓', 'Back to the dock on the home island.', () => {
        game.teleport(game.dock.keeperSpot.x - 1.5, game.dock.keeperSpot.z, { facing: -Math.PI / 2 });
        game.questLog.toast('Back home at the dock!');
      }),
    ];
    if (this.here !== 'jungle' && game.player.visitedJungle) list.push(trip('To the jungle', '🌴', 'Across the sea to the jungle island.', () => game.jungle.travel(game)));
    if (this.here !== 'fire') {
      list.push({
        ...trip('To the fire island', '🌋', 'A volcano island, full of lava and fire monsters. Its dragon has woken up!', () => game.fireIsland.travel(game)),
        locked: fireOpen ? null : 'Not yet',
        lockedMessage: 'The fire island? Nobody goes there! Not while the Viniac still rules this jungle, anyway.',
      });
    }
    if (this.here !== 'tulane' && heraldCame) list.push(trip('To Tulane Kingdom', '🏰', 'Back to where it all began.', () => game.tulane.travel(game)));
    if (game.player.visitedIsle) list.push(trip('To Amberfall', '🧭', 'The huge autumn island where heroes choose their path.', () => game.pathIsle.travel(game)));
    return list;
  },
};

/**
 * Winston's trips (once he's out of his cage): from Tulane to Amberfall, and from the
 * isle back to Tulane or home to the dock.
 */
export const WINSTON_TRIPS = {
  title: '🧭 Winston the Wayfinder',
  greeting: WINSTON.tripsGreeting,
  game: null, // set in main.js
  here: null, // set by whoever opens it: 'tulane' or 'isle'
  items() {
    const game = this.game;
    const trip = (name, icon, description, go) => ({ action: true, name, icon, description, price: 0, buttonLabel: 'Let\'s go', buy: go });
    if (this.here !== 'isle') return [trip('To Amberfall', '🧭', 'A huge autumn island, far across the sea, where heroes choose their path.', () => game.pathIsle.travel(game))];
    return [
      trip('To Tulane Kingdom', '🏰', 'Back to the castle.', () => game.tulane.travel(game)),
      trip('Home to the dock', '⚓', 'Back to the dock on the home island.', () => {
        game.teleport(game.dock.keeperSpot.x - 1.5, game.dock.keeperSpot.z, { facing: -Math.PI / 2 });
        game.questLog.toast('Back home at the dock!');
      }),
    ];
  },
};

/** Barrett the gecko loves coins: pay him and he gives you a little boost for five minutes. */
export const BARRETT_SHOP = {
  title: "🦎 Barrett's Lucky Buffs",
  greeting: "Coins! Shiny, shiny coins! Give me some and I'll give you a little boost. Each one lasts five minutes!",
  game: null, // set in main.js
  items: (player) =>
    ['quickFeet', 'toughScales', 'luckyTail'].map((id) => {
      const buff = BUFFS[id];
      const left = player.buffs[id];
      return {
        name: buff.name,
        icon: buff.icon,
        description: buff.description,
        price: buff.price,
        owned: false,
        locked: left ? `${Math.ceil(left / 60)} min left` : null,
        buy: () => player.addBuff(BARRETT_SHOP.game, id),
        bought: `${buff.name}! Ooh, thank you for the coins! Hee hee!`,
      };
    }),
};
