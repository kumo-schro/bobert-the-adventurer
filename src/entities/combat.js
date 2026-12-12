// Moves are shared by the player, weapon bag, path picker and combat tips. A tap picks
// the next move from the equipped weapon's row. Wait a beat after the opener to swap
// the middle move, then tap again for the usual finisher.
import { MOVES, STRIKES, CASTS, THRUST, LIFT, SIDE_KICK, PALM, FAN_CAST } from './swordMoves.js';

// Damage is measured in thirds of a health point. Sweep shares the slash
// weakness and pose, but gets the weapon's unmodified reach and damage.
const slash = { ...MOVES[0], name: 'Slash', kind: 'slash', bonus: 1, extend: -.45 };
const back = { ...MOVES[1], name: 'Cut', kind: 'slash', bonus: 1, extend: -.45 };
const chop = { ...MOVES[2], name: 'Smash', kind: 'smash', arc: 54 };
const sweep = { ...MOVES[0], name: 'Sweep', kind: 'slash', arc: 128, duration: 0.55 };
const wheel = { ...MOVES[1], name: 'Whirl', kind: 'spin', arc: 180, turn: true, duration: 0.56 };
const jab = { ...STRIKES[0], name: 'Jab', kind: 'thrust', arc: 52, extend: .5, bonus: -1 };
const cross = { ...STRIKES[1], name: 'Cross', kind: 'smash', left: true };
const kick = { ...STRIKES[2], name: 'Sweep kick', kind: 'kick', arc: 130 };
const round = { ...kick, name: 'Roundhouse', arc: 180, turn: true };
const thrust = { ...THRUST, bonus: -1 };
const stab = { ...thrust, name: 'Jab', duration: 0.34, extend: 0.35 };
const lance = { ...thrust, name: 'Lunge', extend: 1.3, duration: 0.48 };
const bolt = { ...CASTS[0], name: 'Bolt', kind: 'bolt' };
const blast = { ...CASTS[2], name: 'Blast', kind: 'bolt' };
const pierce = { ...bolt, name: 'Pierce', pierce: true };
const beam = { ...blast, name: 'Beam', pierce: true };
const fan = FAN_CAST;
const spray = { ...fan, name: 'Spray', big: true };
const wave = { ...spray, name: 'Wave', pierce: true };
const pop = { ...bolt, name: 'Burst', burst: true };
const nova = { ...blast, name: 'Nova', burst: true };
const scatter = { ...spray, name: 'Flare', burst: true };

export const COMBOS = {
  wooden: [slash, back, chop],
  knight: [slash, thrust, sweep],
  dagger: [stab, back, stab, lance],
  club: [LIFT, chop],
  spear: [thrust, sweep, lance],
  axe: [sweep, back, chop],
  katana: [back, slash, wheel],
  hammer: [chop, LIFT],
  thorn: [slash, LIFT, sweep],
  fang: [stab, slash, lance],
  dragon: [chop, back, wheel],
  dream: [back, thrust, wheel],
  king: [sweep, LIFT, chop],
  sunblade: [slash, sweep, wheel],
  frostbrand: [lance, thrust, sweep],
  stormhammer: [LIFT, sweep, chop],
  auroraBlade: [thrust, sweep, slash],

  apprentice: [bolt, bolt, blast],
  wizard: [bolt, pierce, nova],
  wand: [bolt, fan, spray],
  oak: [pop, bolt, nova],
  far: [pierce, bolt, beam],
  ember: [bolt, fan, blast],
  gale: [fan, bolt, wave],
  meteor: [pop, pop, nova],
  vine: [pierce, fan, blast],
  tide: [bolt, pierce, wave],
  dragonfire: [fan, pierce, spray],
  nightmare: [pierce, bolt, spray],
  scepter: [pop, fan, beam],
  sunfire: [fan, fan, beam],
  blizzard: [pierce, fan, wave],
  starfall: [pierce, pop, scatter],
  auroraStaff: [fan, pop, beam],

  fists: [jab, cross, kick],
  tiger: [cross, jab, LIFT, SIDE_KICK],
  palm: [jab, jab, cross, PALM],
  stone: [cross, LIFT],
  crane: [SIDE_KICK, jab, kick],
  mountain: [LIFT, cross, PALM],
  whirlwind: [kick, SIDE_KICK, round],
  thunder: [LIFT, PALM],
  thornfist: [jab, SIDE_KICK, LIFT],
  tidepalm: [PALM, kick, SIDE_KICK],
  dragonfist: [jab, PALM, LIFT],
  dreamstep: [SIDE_KICK, cross, round],
  royalfist: [PALM, LIFT, kick],
  sunpalm: [cross, kick, PALM],
  frostkick: [kick, PALM, round],
  stormfist: [PALM, jab, LIFT],
  auroraGauntlets: [PALM, SIDE_KICK, round],
};

// The save stores stable keys, never translated labels, animation data or
// damage values. Every weapon keeps its own length and signature moves.
export const MOVE_BOOK = {
  thrust, slash, sweep, back, chop, wheel, stab, lance, lift: LIFT,
  jab, cross, kick, round, side: SIDE_KICK, palm: PALM,
  bolt, blast, pierce, beam, fan, spray, wave, pop, nova, scatter,
};
const keys = new Map(Object.entries(MOVE_BOOK).map(([key, move]) => [move, key]));
export const comboIds = moves => moves.map(m => keys.get(m));

export function optionsFor(w) {
  const basics = w.look.wrap ? [jab, cross, kick] : w.cover ? [bolt, pierce, fan] : [thrust, slash, sweep];
  return [...new Set([...basics, ...COMBOS[w.id]])];
}

export function setCombo(player, w, ids) {
  const defaults = COMBOS[w.id];
  if (!Array.isArray(ids) || ids.length !== defaults.length || !player.ownsWeapon(w.id)) return;
  const allowed = optionsFor(w);
  const moves = ids.map(key => MOVE_BOOK[key]);
  if (!moves.every(move => allowed.includes(move))) return;
  if (moves.every((m, i) => m === defaults[i])) delete player.combos[w.id];
  else player.combos[w.id] = moves;
  if (player.weapon === w) player.resetCombat();
}

// This is also what the bag previews. The slot supplies the power, so
// even a counter or a different closing move can ring the third bell.
export function finisherFor(move, path, weapon) {
  const finish = { ...move, finisher: true };
  if (path === 'berserker') Object.assign(finish, { arc: 180, turn: true });
  if (path === 'fire') finish.fan = true;
  if (path === 'paladin') Object.assign(finish, { arc: 180, extend: (move.extend ?? 0) + 1.5, halo: true });
  if (path === 'dragon') finish.wave = 'fire';
  if (weapon.ultimate) {
    finish.aurora = true;
    if (weapon.id === 'auroraStaff') finish.pierce = true;
    if (weapon.id === 'auroraBlade') Object.assign(finish, { arc: 180, turn: true, extend: (finish.extend ?? 0) + weapon.haloReach });
  }
  return finish;
}

export function weaponHint(w, player) {
  const combo = player?.combos?.[w.id] ?? COMBOS[w.id];
  return combo.map(m => m.name).join(' → ');
}

const HINTS = {
  warrior: 'Pause after one tap, then tap for a long thrust.',
  mage: 'Pause after one cast, then tap for a fan of bolts.',
  monk: 'Pause after one punch, then tap for a long kick.',
  knight: 'Block a hit, then attack for a charging counter.',
  berserker: 'Run as you swing. Finish with a whirling cut.',
  ranger: 'Land a blade hit, then fire a fan of arrows.',
  rogue: 'Tap attack as you roll for a long shadow strike.',
  paladin: 'Finish your combo to hit a circle with holy light.',
  fire: 'Your last cast sprays fire in a wide fan.',
  frost: 'Line monsters up. Your ice cuts straight through.',
  summoner: 'Your last cast sends every spirit after one foe.',
  musician: 'Pause after one note to play a wider final chord.',
  storm: 'Your final bolt can jump twice. Aim for a crowd!',
  tiger: 'Start from far away to pounce for extra damage.',
  crane: 'Attack as you roll to fly into a long kick.',
  turtle: 'Block a hit, then attack for a spinning shell kick.',
  dragon: 'Your final blow sends a fireball past your fists.',
  sage: 'Stand still as you strike to send a spirit bolt.',
};

export function moveHint(player) {
  if (typeof player === 'string') return HINTS[player]; // preview a class or path in the picker
  if (player.subclass) return HINTS[player.subclass];
  return `Pause after one tap, then tap again for ${alternate(player).name}.`;
}

const REACTIONS = {
  knight: { ...lance, name: 'Riposte', kind: 'bash', bonus: 0, pounce: true, counter: true },
  turtle: { ...round, name: 'Shell kick', extend: 1, counter: true },
  rogue: { ...stab, name: 'Shadow strike', extend: 1.6, bonus: 2 },
  crane: { ...SIDE_KICK, name: 'Flying kick', pounce: true, finisher: true },
};

export function reaction(player) {
  return player.reactionTime > 0 ? REACTIONS[player.subclass] : null;
}

export function alternate(player) {
  if (player.casts) return player.moves[1].fan && player.subclass !== 'musician' ? pierce : fan;
  if (player.class === 'monk') return player.moves[1] === SIDE_KICK ? PALM : SIDE_KICK;
  return player.moves[1].kind === 'thrust' ? sweep : lance;
}

// Called once per attack. Never mutate the combo templates when applying a path.
export function chooseMove(player, delayed, moving) {
  const path = player.subclass;
  const finisher = player.comboStep === player.moves.length - 1;
  const base = delayed ? alternate(player) : player.moves[player.comboStep];
  const selected = reaction(player) ?? base;
  const move = finisher ? finisherFor(selected, path, player.weapon) : { finisher, ...selected };
  if (player.casts) {
    // Moving a Blast to the first slot mustn't give three finishers.
    move.big = finisher;
    if (path === 'frost') move.pierce = true;
    return move;
  }
  if (path === 'sage' && !moving) move.wave = 'spirit';
  if (path === 'tiger' && !player.comboStep) move.pounce = true;
  return move;
}

// Lightning from the weapon and from the Storm path counts only once.
export function weatherBonus(w, player) {
  if (!(w.chain || w.id === 'thunder' || player?.subclass === 'storm')) return 0;
  const kind = player?.game?.weather?.kind;
  return kind === 'lightning' ? 5 : kind === 'rain' ? 3 : -1;
}

export function element(w, path) {
  if (path === 'fire' || path === 'dragon') return 'fire';
  if (path === 'frost') return 'ice';
  if (path === 'storm') return 'storm';
  if (w.chain || w.id === 'thunder') return 'storm';
  if (w.freeze) return 'ice';
  if (w.burnRadius) return 'fire';
  if (path === 'musician' || path === 'summoner') return 'spirit';
}

// A guide page offers an attack Bobert can actually perform with this loadout.
// Test both combos, since a delayed second tap can turn a basic slash into a thrust.
export function fieldAdvice(player, weak) {
  // Jackson and the King can parry a Whirl. Only a fully charged spin bypasses their guard.
  if (weak.includes('spin') && player.knowsSpin) return 'Hold attack until you sparkle, then let go to spin.';
  const school = element(player.weapon, player.subclass);
  if (weak.includes(school)) return 'Your weapon already hits a weak spot. Keep landing those combos!';
  const moves = player.moves;
  const last = moves.length - 1;
  for (let i = 0; i <= last; i++) {
    const move = i === last ? finisherFor(moves[i], player.subclass, player.weapon) : moves[i];
    if (weak.includes(move.kind)) {
      if (i === 0) return `Tap attack once. Your opening move, ${move.name}, hits a weak spot.`;
      return `Tap attack ${i + 1} times in a row to land ${move.name}.`;
    }
  }
  const middle = last === 1 ? finisherFor(alternate(player), player.subclass, player.weapon) : alternate(player);
  if (weak.includes(middle.kind)) return `Tap attack once. Wait for “${middle.name}”, then tap again.`;
  if (weak.includes('arrow') && player.hasBow) return 'Switch to your bow and shoot while the target is in front of you.';
  if (weak.includes('slam') && player.knowsSkyStrike) return 'Jump and tap attack in the air for a Sky Strike.';
  if (weak.includes('spirit') && player.hasConduit) return 'Get close and use Star Burst when you have enough magic.';
  if (weak.includes('spirit') && player.subclass === 'sage') return 'Stop moving and strike to send a spirit bolt.';
  return player.casts ? 'Cast from a distance. Save the last bolt of your combo for an opening.'
    : 'Watch for a pause after the attack. That’s your chance to finish a combo.';
}
