// The same late beat the windmill teaches works with a custom combo, even a
// two-tap hammer. Trophy gear keeps a piece of its boss across all three bags.
const songs = new Map();
function song(ids, name, hint, color, notes, effect, move = {}) {
  const score = { name, hint, colors: [color, '#fff7bb', '#ffffff'], notes, effect, move };
  for (const id of ids) songs.set(id, score);
}

song(['wooden', 'knight', 'axe', 'katana'], 'Crescent', 'Sweep a wider circle.', '#ffe27d', [.75, 1, 1.25, 1.5], 'sweep', { turn: true, arc: 180, extend: .8 });
song(['dagger', 'spear', 'fists', 'tiger', 'palm', 'crane'], 'Lion Leap', 'Spring at a distant foe.', '#fba563', [.75, 1, 1.5, 2], 'leap', { pounce: true, extend: .5 });
song(['club', 'hammer', 'stone', 'mountain', 'whirlwind'], 'Stone Drum', 'Blast nearby foes away.', '#e8b578', [.75, .5, .75, 1], 'push');
song(['apprentice', 'wizard', 'wand', 'far', 'gale'], 'Skipping Star', 'Bounce a note to another foe.', '#f892dc', [1.25, 1.5, 1.25, 2], 'bounce');
song(['oak', 'thorn', 'vine', 'thornfist'], 'Briar Patch', 'Pin nearby small foes with vines.', '#8bf287', [1, 1.25, 1.5, 1.25], 'roots');
song(['fang', 'tide', 'tidepalm'], 'Undertow', 'Pull other foes toward your hit.', '#67d4f9', [1.5, 1.25, 1, .75], 'pull');
song(['ember', 'meteor', 'dragon', 'dragonfire', 'dragonfist', 'sunblade', 'sunfire', 'sunpalm'], 'Ember Fan', 'Fire three sparks past your target.', '#ff734d', [.75, 1.125, 1.5, 1.125], 'fire');
song(['dream', 'nightmare', 'dreamstep'], 'Dream Waltz', 'Slow time and ready a counter.', '#c991ff', [1.5, 1, .75, 1.5], 'dream');
song(['king', 'scepter', 'royalfist'], 'Sun Guard', 'Block incoming blows for a moment.', '#ffe45f', [1, 1.5, 1.875, 2], 'guard');
song(['frostbrand', 'blizzard', 'frostkick'], 'Ice Bloom', 'Spread ice to nearby small foes.', '#92eeff', [2, 1.5, 1.125, 1], 'frost');
song(['thunder', 'stormhammer', 'starfall', 'stormfist'], 'Forked Sky', 'Send out two bolts, three in rain.', '#f7ed82', [1.125, 1.5, 1.125, 2], 'storm');
// The horn call heard at the old verses, The Hush and Ward. A regular
// three-tap combo leaves high D for the moment the final attack lands.
export const AURORA_BEATS = [0, 3 / 8, 6 / 8, 1];
export const AURORA_PITCHES = [-5, -1, 2, 7].map(semitones => 2 ** (semitones / 12));
song(['auroraBlade', 'auroraStaff', 'auroraGauntlets'], 'Northern Lights', 'Draw light back to charge your ultimate.', '#5fffdc', AURORA_PITCHES, 'lights');

export const battleSong = weapon => songs.get(weapon.id);

// Keep the path's extra reach and the player's chosen strike and pose.
// The studio can preview it without creating an attack or playing sounds.
export function tunePose(move, score) {
  const reach = move.extend ?? 0;
  Object.assign(move, score.move);
  if (score.move.extend) move.extend += reach;
  return move;
}
