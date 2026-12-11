import { HEART } from '../config.js';
import { pickedBoost, abilitiesOf } from '../leveling.js';

/**
 * What a player would notice about their game (for tests/saves.spec.js: an old save must still
 * load into the same game). Only things that matter to the player, not how they're stored.
 */
export function describeSave(game) {
  const p = game.player;
  const pos = p.object3d.position;
  const quests = game.entities.flatMap((e) => e.quests ?? []);
  const boosts = {};
  for (let l = 2; l <= p.level; l++) {
    const boost = pickedBoost(p, l);
    if (boost) boosts[l] = boost.id;
  }
  return {
    class: p.class,
    subclass: p.subclass,
    level: p.level,
    xp: p.xp,
    boosts,
    abilities: abilitiesOf(p).map((a) => a.name),
    coins: p.coins,
    health: p.health / HEART, // in hearts (the old saves in tests/saves were made when health was whole hearts)
    maxHealth: p.maxHealth / HEART,
    weapon: p.weapon.id,
    weapons: [...p.weapons].sort(),
    gear: { shield: p.shieldTier, bow: p.bowTier, armor: !!p.armor },
    where: game.suggestions?.areaName(pos.x, pos.y, pos.z) ?? null,
    swimming: p.swimming,
    inBoat: !!p.boat,
    boatBuilt: !!game.boat?.built,
    smite: { kills: p.smiteKills ?? 0, ready: !!p.smiteReady },
    knows: ['knowsSpin', 'knowsSkyStrike', 'knowsPerfectDodge', 'hasDoubleJump', 'hasDreamDash', 'hasDreamHeal'].filter((k) => p[k]),
    questsDone: quests.filter((q) => q.stage === 'complete').map((q) => q.id).sort(),
    questsActive: quests.filter((q) => q.stage === 'active' || q.stage === 'turnIn').map((q) => `${q.id}: ${q.stage}`).sort(),
    chestsOpened: (game.worldChests ?? []).filter((c) => c.opened).length,
  };
}
