// The rooms of Amberfall's three dungeons, from the stairs down (south) to the treasure (north).
// See Dungeon.js for how each kind of room works, and DungeonPuzzles.js for the puzzles. Their
// words are in DUNGEON_TEXT (story.js), their numbers in DUNGEONS (config.js).
//
// Each room: { kind, half (half its width, DUNGEONS.room if not given), ...what's in it }
//   entry     the stairs up to Amberfall, and a save point
//   fight     the doors slam shut until every monster in `monsters` is beaten (names from DUNGEON_MONSTERS)
//   guardian  the same, with one big guardian (from GUARDIANS)
//   blocks    push the `blocks` onto the `plates`
//   braziers  light every brazier (`spots`) before the first one goes out
//   beams     turn the `mirrors` so the `emitter`'s beam hits the `target`
//   vault     the treasure chest, and a rope up to Amberfall
// Puzzle spots are tiles: [x, z] from the middle of the room (even numbers; x east, z north).
// The doors are in the middle of the south and north walls: keep their tiles ([0, ±(half - 1)]) clear.
// emitter: [x, z, dx, dz] (where it is, and which way it shines). mirrors: [x, z, '/' or '\\'] (how they start).

export const DUNGEON_LAYOUTS = {
  // Past Maplewood: an old amber mine, wooden beams and glowing amber in the walls.
  mine: {
    style: 'mine',
    seed: 501,
    rooms: [
      { kind: 'entry', half: 6 },
      { kind: 'fight', monsters: ['amberSlime', 'amberSlime', 'amberGolem'] },
      { kind: 'blocks', blocks: [[-2, -2], [2, 2]], plates: [[-2, 4], [-4, 4]] },
      { kind: 'fight', monsters: ['amberGolem', 'spider', 'spider', 'amberSlime'] },
      { kind: 'guardian', guardian: 'rumble', half: 9 },
      { kind: 'vault', half: 6 },
    ],
  },
  // Past Hollowmere: deep, dark caves full of purple crystals and spiders.
  caves: {
    style: 'caves',
    seed: 502,
    rooms: [
      { kind: 'entry', half: 6 },
      { kind: 'braziers', spots: [[-4, -4], [4, -4], [4, 4], [-4, 4]] },
      { kind: 'fight', monsters: ['spider', 'spider', 'spider', 'amberGolem'] },
      { kind: 'blocks', blocks: [[-4, -2], [0, 0], [4, -2]], plates: [[-4, 2], [2, 4], [4, 2]] },
      { kind: 'fight', monsters: ['amberGolem', 'amberGolem', 'spider', 'amberSlime'] },
      { kind: 'guardian', guardian: 'skitter', half: 9 },
      { kind: 'vault', half: 6 },
    ],
  },
  // Past Emberbrook: an ancient golden vault where the sunstones are kept.
  vault: {
    style: 'vault',
    seed: 503,
    rooms: [
      { kind: 'entry', half: 6 },
      // East from the crystal, north at the first mirror, east again at the second, to the sunstone.
      { kind: 'beams', emitter: [-6, -4, 1, 0], mirrors: [[-2, -4, '\\'], [-2, 2, '\\']], target: [4, 2] },
      { kind: 'fight', monsters: ['panther', 'panther', 'amberGolem', 'amberSlime'] },
      { kind: 'braziers', spots: [[-6, -4], [6, -4], [6, 4], [-6, 4], [0, 2]], burn: 13 },
      // West, north, east, north. (And one mirror that only leads you astray.)
      { kind: 'beams', emitter: [6, -4, -1, 0], mirrors: [[2, -4, '/'], [2, 0, '\\'], [4, 0, '\\'], [-2, 0, '/']], target: [4, 4] },
      { kind: 'fight', monsters: ['panther', 'amberGolem', 'amberGolem', 'spider', 'spider'] },
      { kind: 'guardian', guardian: 'goldfang', half: 9 },
      { kind: 'vault', half: 6 },
    ],
  },
};
