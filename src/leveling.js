// Levelling up: how much xp a level takes, what each level offers, and what it all adds up to.
// The numbers are in config.js (LEVELING, BOOSTS and LEVEL_PATHS); Player keeps the xp, the level
// and the choices made (player.xp, player.level, player.levelPicks).
//
// Level 1 is where everyone starts. From level 2 each level is one of two things:
//   - a choice between two boosts (kind 'choice'), the same two for everyone on a path
//   - at LEVELING.abilityLevels (or wherever a subclass lists one), an ability for the subclass (kind 'ability'; there's nothing to pick).
//     Before you've chosen a subclass those levels are a choice like any other.
// A choice is remembered as 0 (the first boost) or 1 (the second), not as the boost itself, so when
// you change subclass at the Hall of Paths your choices come along instead of being lost.

import { LEVELING, BOOSTS, LEVEL_PATHS, ROYAL } from './config.js';

/** Every number a boost or ability can change (see BOOSTS in config.js), all 0 until something adds to them. */
const FX_KEYS = [
  'health', 'damage', 'speed', 'reach', 'regen', 'counter', 'defeatHeal', 'move', 'arrow', 'draw', 'bolts', 'rest',
  'splash', 'splashDamage', 'freeze', 'chain', 'spirits', 'spiritDamage', 'spiritSpeed', 'burnRadius', 'burnDamage',
  'songHeal', 'songFaster', 'smiteDamage', 'smiteFaster', 'smiteHits', 'smiteBonus', 'sneak', 'shieldBash', 'crit', 'evade', 'guard', 'rage', 'secondWind',
];
const CAPS = { crit: 0.75, evade: 0.5, sneak: 0.8 }; // (so nobody can't be hit, or always crits)

export const emptyEffects = () => Object.fromEntries(FX_KEYS.map((k) => [k, 0]));

/** xp it takes to get from `level` to the next one. */
export const xpForNext = (level) => LEVELING.xpBase + LEVELING.xpStep * level;

/** The path a player is on: its boosts, and its abilities (none before they choose a subclass). */
function pathOf(player) {
  const classPath = LEVEL_PATHS[player.class];
  const sub = classPath?.subclasses?.[player.subclass];
  return { boosts: sub?.boosts ?? classPath?.boosts ?? [], abilities: sub?.abilities ?? {} };
}

/**
 * What level `level` offers this player: { kind: 'ability', ability } or
 * { kind: 'choice', options: [boost, boost] } (each a BOOSTS entry with its `id`), or null for level 1.
 */
export function levelKind(player, level) {
  if (level < 2) return null;
  const { boosts, abilities } = pathOf(player);
  if (abilities[level]) return { kind: 'ability', ability: { ...abilities[level], level } };
  // Going round the five boosts two at a time: the 1st and 3rd, then the 2nd and 4th, then the 3rd and 5th...
  // An ability at one of LEVELING.abilityLevels takes that level's turn; one anywhere else (like the knight's
  // Shield Bash at 3) skips its pair instead, so the choices at every other level stay what they were (and
  // saved games keep the boosts they picked).
  const lastAbility = LEVELING.abilityLevels.at(-1);
  const deck = level > lastAbility ? LEVELING.mastery : boosts;
  let step = level - 2;
  if (level > lastAbility) step = level - lastAbility - 1;
  else for (const l of LEVELING.abilityLevels) if (l < level && abilities[l]) step--;
  const option = (i) => {
    const id = deck[i % deck.length];
    return { id, ...BOOSTS[id] };
  };
  return { kind: 'choice', options: [option(step), option(step + 2)] };
}

/** The boost this player chose at `level` (or undefined if it isn't a choice level, or they haven't chosen yet). */
export function pickedBoost(player, level) {
  const kind = levelKind(player, level);
  const slot = player.levelPicks[level];
  return kind?.kind === 'choice' && slot !== undefined ? kind.options[slot] : undefined;
}

/** The abilities this player has got so far, in the order they came. */
export function abilitiesOf(player) {
  return Object.entries(pathOf(player).abilities)
    .filter(([level]) => Number(level) <= player.level)
    .map(([level, ability]) => ({ ...ability, level: Number(level) }));
}

/** The lowest level (up to the one they've reached) that's a choice they haven't made yet, or null. */
export function pendingChoice(player) {
  const { abilities } = pathOf(player);
  for (let l = 2; l <= player.level; l++) {
    if (player.levelPicks[l] === undefined && !abilities[l]) return l;
  }
  return null;
}

/** The royal treasures this player owns that work for their class (see ROYAL in config.js). */
export const treasuresOf = (player) => ROYAL.treasures.filter((t) => player.treasures?.includes(t.id) && (!t.class || t.class === player.class));

/**
 * Everything a player's level adds up to: all their chosen boosts and abilities (and the royal
 * treasures they've bought, which add up the same way), as one object of numbers.
 */
export function resolveEffects(player) {
  const total = emptyEffects();
  const add = (fx) => {
    for (const [key, value] of Object.entries(fx)) {
      // (Second winds don't add up: the quicker one wins.)
      if (key === 'secondWind') total.secondWind = total.secondWind ? Math.min(total.secondWind, value) : value;
      else total[key] += value;
    }
  };
  for (let l = 2; l <= player.level; l++) {
    const kind = levelKind(player, l);
    if (kind?.kind === 'ability') add(kind.ability.fx);
    else if (kind) {
      const boost = kind.options[player.levelPicks[l]];
      if (boost) add(boost.fx);
    }
  }
  for (const t of treasuresOf(player)) add(t.fx);
  for (const [key, cap] of Object.entries(CAPS)) total[key] = Math.min(total[key], cap);
  return total;
}
