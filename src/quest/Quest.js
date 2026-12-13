import { QUEST_LOCKED, COME_BACK_LATER } from '../story.js';
import { DREAM_ABILITIES, COINS } from '../config.js';

// A quest can be handed in only once, so the matching loot goes into all three
// bags. Leave the player's current weapon and any stronger shield equipped.
const equipment = {
  gems: ['dagger', 'wand', 'palm'],
  hunt: 'shield',
  shells: ['knight', 'wizard', 'tiger'],
  lanterns: ['katana', 'gale', 'whirlwind'],
  bells: 'ironShield',
  'dungeon-mine': ['sunblade', 'sunfire', 'sunpalm'],
  'dungeon-caves': ['frostbrand', 'blizzard', 'frostkick'],
  'dungeon-vault': ['stormhammer', 'starfall', 'stormfist'],
};

function awardGear(player, loot) {
  if (Array.isArray(loot)) {
    const item = player.classDef.weapons.find(w => loot.includes(w.id));
    const owned = player.ownsWeapon(item.id);
    for (const id of loot) player.giveWeapon(id, { use: false });
    return owned ? null : item;
  }
  if (player.shieldTier >= (loot === 'shield' ? 0 : 1)) return null;
  if (loot === 'shield') player.giveShield();
  else player.upgradeShield();
  return player.classDef.shop[loot];
}

/**
 * Base class for quests. A quest belongs to an Npc (its `giver`) and moves through stages:
 *
 *   offer    -> giver shows "!" — talk to them to accept (calls onStart)
 *   active   -> you're doing it; subclasses call readyToTurnIn() when it's done
 *   turnIn   -> giver shows "?" — talk to them for the reward (or call finish() directly)
 *   complete -> giver says thanks
 *
 * `text` holds the lines for each stage: { offer, active, turnIn, complete } (arrays of pages).
 *
 * A quest can wait before it's offered:
 *   requires: () => true when it may be offered (side quests wait for the merchant's quest)
 *   after: another quest that has to be finished first, `delay` seconds earlier
 *          (villagers give you more quests over time this way)
 *
 * Saved games (see saves.js) remember each quest's stage. Loading a save starts active quests
 * again from the beginning, unless the quest has saveProgress() (returns what to remember) and
 * loadProgress(saved) (puts it back after onStart). Finished quests run onFinish() again on load,
 * so put lasting changes to the world there (not the reward). restartsWhenLoaded: true sends an
 * active quest back to 'offer' instead.
 */
export class Quest {
  constructor(game, { id, title, text, reward = 0, abilities = [], seekDistance = 0, requires = null, after = null, delay = 0 }) {
    this.game = game;
    this.abilities = abilities; // dream abilities it teaches (ids from DREAM_ABILITIES)
    this.requires = requires;
    this.after = after;
    this.delay = delay;
    this.completedAt = null;
    this.id = id;
    this.title = title;
    this.text = text;
    this.reward = Math.round(reward * COINS.earn); // (every coin you get is worth COINS.earn)
    this.seekRange = seekDistance;
    this.stage = 'offer';
    this.giver = null; // set by the Npc
  }

  /** > 0: the giver walks over to you on their own when you're this close. */
  get seekDistance() {
    return this.seekRange;
  }

  /** Can this quest be offered right now? */
  get available() {
    if (this.requires && !this.requires()) return false;
    if (!this.after) return true;
    return this.after.stage === 'complete' && this.game.elapsed - this.after.completedAt >= this.delay;
  }

  /** "!" when there's a quest to give, "?" when it's ready to hand in. */
  get marker() {
    if (this.stage === 'offer') return this.available ? '!' : null;
    if (this.stage === 'turnIn') return '?';
    return null;
  }

  /** What the giver says right now, and what happens when the dialog closes. */
  dialogFor() {
    switch (this.stage) {
      case 'offer':
        if (!this.available) return { pages: this.waitingLines() };
        return { pages: typeof this.text.offer === 'function' ? this.text.offer(this.game.player.class) : this.text.offer, onClose: () => this.start() };
      case 'turnIn':
        return { pages: this.text.turnIn, onClose: () => this.finish() };
      case 'complete':
        return { pages: this.text.complete };
      default:
        return { pages: this.text.active };
    }
  }

  /** What the giver says before this quest can be offered. */
  waitingLines() {
    if (this.requires && !this.requires()) return this.text.locked ?? QUEST_LOCKED;
    if (this.after && this.after.stage !== 'complete') return this.after.dialogFor().pages;
    return [...(this.after?.text.complete ?? []), ...(this.text.later ?? COME_BACK_LATER)];
  }

  start() {
    this.stage = 'active';
    this.onStart();
    this.game.onStoryStep?.(); // the quest log's "who to see next" (see main.js)
  }

  onStart() {}

  /** Update the quest panel line for this quest. */
  setObjective(text, target = null) {
    this.game.questLog.set(this.id, { title: this.title, objective: text, target });
  }

  readyToTurnIn(toast) {
    this.stage = 'turnIn';
    this.setObjective(`Go back to ${this.giver.name}`, this.giver);
    if (toast) this.game.questLog.toast(toast);
  }

  finish() {
    const { game } = this;
    this.stage = 'complete';
    this.completedAt = game.elapsed;
    game.sound?.play('quest');
    const loot = equipment[this.id];
    const item = loot && awardGear(game.player, loot);
    const coins = loot && !item ? this.reward * 2 : this.reward;
    game.questLog.celebrate(this.title, { coins, item });
    if (coins) {
      game.player.addCoins(coins);
      game.particles?.burst(game.player.object3d.position.clone().setY(game.player.object3d.position.y + 2), {
        count: 50,
        colors: ['#ffc93c', '#ffe08a', '#f0a500'],
        speed: 7,
        size: 0.2,
        life: 1.4,
      });
    }
    for (const id of this.abilities) {
      const a = DREAM_ABILITIES[id];
      game.questLog.toast(`You learned ${a.name}!`, { seconds: 6, icon: a.icon });
    }
    game.questLog.complete(this.id);
    game.player.winTrophies(game, this.id); // beating some bosses wins a weapon (see SWORDS and STAFFS)
    this.onFinish();
    game.onStoryStep?.();
  }

  /** What finishing changes for good. It runs again when a saved game is loaded, so no rewards here. */
  onFinish() {
    for (const id of this.abilities) this.game.player[DREAM_ABILITIES[id].flag] = true;
  }
}
