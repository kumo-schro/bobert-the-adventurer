// What each shop sells. Each function gets the player and returns the items for the Shop menu
// (see ui/Shop.js for the fields). Add a new item by adding an entry to a list.

import { FORGE, FOOD, BOW, BOLT, BUFFS, MAGIC, CRYSTALS, DREAM_ABILITIES, FAME } from './config.js';
import { BLACKSMITH, BAKER, PIP_CRYSTAL, WINSTON } from './story.js';

const U = FORGE.upgrades;

/** The blacksmith's forge. Pay to build a bigger forge and unlock the upgrades. */
export const FORGE_SHOP = {
  title: `${BLACKSMITH.name}'s Forge`,
  greeting: BLACKSMITH.greeting,
  forgeBuilt: false,
  onBuilt: null, // set by main.js: makes the forge bigger in the village
  items(player) {
    const def = player.classDef; // what the forge makes depends on your class: a mage has a staff, and no bow
    const better = def.weapons[1].name;
    const list = [
      {
        action: true,
        name: 'Weapon rack',
        icon: def.icon,
        description: player.casts ? 'Staffs and wands of every kind. Buy new ones, or pick which one to use.' : 'Swords, axes, hammers and spears. Buy new ones, or pick which one to use.',
        price: 0,
        buttonLabel: 'Look',
        buy: () => this.weaponRack?.open(),
      },
      {
        name: 'Shield',
        icon: '🛡️',
        description: 'Hold J to block attacks from the front. (You can’t swing while blocking.)',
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
      list.push({
        section: 'Upgrade',
        name: 'Bigger Forge',
        icon: '🔥',
        description: `Help build a bigger forge, and the blacksmith can make the ${better.replace("'", '’')} and more big weapons, ${def.bow ? 'the Power Bow, ' : ''}the Iron Shield and Knight Armor!`,
        price: FORGE.biggerForge,
        buy: () => {
          this.forgeBuilt = true;
          this.onBuilt?.();
        },
        bought: 'Look at this beauty! With a forge this big, I can make anything. Have a look at the upgrades!',
      });
      return list;
    }
    const upgrade = (item) => ({ bought: 'Fresh from the big forge. Use it well!', ...item });
    let section = 'From the big forge';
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
    }
    if (def.bow) section = undefined; // (the heading goes on the first of them)
    list.push(
      upgrade({
        section,
        name: 'Iron Shield',
        icon: '🔰',
        description: 'Walk at full speed while blocking, and monsters bounce off it.',
        price: U.ironShield,
        owned: player.shieldTier >= 1,
        locked: player.hasShield ? null : 'Needs the Shield',
        lockedMessage: 'I can only make your shield stronger once you have one. Buy the Shield first!',
        buy: () => player.upgradeShield(),
      }),
      upgrade({
        name: 'Knight Armor',
        icon: '🦺',
        description: `Sturdy steel armor: ${FORGE.armorHearts} more health.`,
        price: U.armor,
        owned: player.armor,
        buy: () => player.giveArmor(),
      }),
    );
    return list;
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
    use: () => player.useWeapon(w.id),
    buy: () => player.giveWeapon(w.id),
    bought: `One ${w.name}, yours to keep! It's in your hand now.`,
    ...extra,
  };
}

/**
 * The forge's weapon rack (open it from the forge): every weapon for your class (SWORDS or STAFFS
 * in config.js). The simple ones are always for sale, the best need the bigger forge, and the
 * trophies can't be bought: you win them from bosses.
 */
export const WEAPON_RACK = {
  title: '⚔️ Weapon rack',
  greeting: 'Take your pick! Buy a weapon and it is yours to keep. You can swap between the ones you own here, or in your weapons bag.',
  items(player) {
    const weapons = player.classDef.weapons;
    const sections = [
      ['Simple weapons', weapons.filter((w) => !w.forge && !w.trophy), () => ({})],
      [
        'From the big forge',
        weapons.filter((w) => w.forge),
        () => (FORGE_SHOP.forgeBuilt ? {} : { locked: 'Needs the big forge', lockedMessage: 'I need a bigger forge to make that one. Help me build it! (Ask me at the forge.)' }),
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
  title: '🎒 Your weapons',
  key: 'weapons',
  greeting(player) {
    const total = player.classDef.weapons.length;
    const owned = player.ownedWeapons.length;
    if (owned === 1) return `This is your only weapon so far. There are ${total} to collect: the forge's weapon rack sells lots, and bosses guard the best ones!`;
    return `You have ${owned} of ${total} weapons. Pick the one to use.`;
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

/** The boat map: where to sail. (Not a shop really: every choice is free.) */
export const BOAT_MENU = {
  title: '⛵ Boat map',
  greeting: 'Where to, captain?',
  items() {
    const game = this.game;
    const boat = game.boat;
    const inJungleSea = Math.hypot(boat.object3d.position.x, boat.object3d.position.z) > 400;
    const jungle = game.jungle;
    const list = [];
    if (game.quests.vine.stage === 'complete') {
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
      name: inJungleSea ? 'Sail home' : 'Sail back to the dock',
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
    const famous = game.player.fame >= FAME.needed;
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
    if (this.here !== 'tulane' && famous) list.push(trip('To Tulane Kingdom', '🏰', 'Back to where it all began.', () => game.tulane.travel(game)));
    if (game.player.visitedIsle) list.push(trip('To the Isle of Paths', '🧭', 'The huge island where heroes choose their path.', () => game.pathIsle.travel(game)));
    return list;
  },
};

/**
 * Winston's trips (once he's out of his cage): from Tulane to the Isle of Paths, and from the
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
    if (this.here !== 'isle') return [trip('To the Isle of Paths', '🧭', 'A huge island, far across the sea, where heroes choose their path.', () => game.pathIsle.travel(game))];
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
