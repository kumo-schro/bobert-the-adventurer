// The guide portraits and the editor use the same variants as the world spawners.
import { monsterStats } from '../data/db.js';
import { createCharacter } from '../models/character.js';
import { LOOKS } from '../models/people.js';
import { Charibdis } from '../entities/Charibdis.js';
import { SandCrab, Anglerfish, GiantCrab } from '../entities/DeepMonsters.js';
import { AmberGolem, OldRumble, QueenSkitter, Goldfang } from '../entities/DungeonMonsters.js';
import { Eel } from '../entities/Eel.js';
import { EmberBat, MagmaSlime, ObsidianGolem } from '../entities/FireMonsters.js';
import { Rimehare, Frostkite, TheHush } from '../entities/FrostMonsters.js';
import { Gargoyle } from '../entities/Gargoyle.js';
import { amberSlime, royalSlime, SlimeKing, BatQueen, AmberColossus } from '../entities/IsleBosses.js';
import { JacksonFighter } from '../entities/JacksonFighter.js';
import { FlyTrap, Snake, Gorilla, Frog, Panther, Vine, OakFighter } from '../entities/JungleMonsters.js';
import { KingStuart, TulaneGuard } from '../entities/KingStuart.js';
import { Kraken } from '../entities/Kraken.js';
import { SeasonBoss } from '../entities/SeasonBoss.js';
import { LavaMonster } from '../entities/LavaMonster.js';
import { NightBat } from '../entities/NightBat.js';
import { Shark } from '../entities/Shark.js';
import { Slime } from '../entities/Slime.js';
import { Spider } from '../entities/Spider.js';
import { Thomage } from '../entities/Thomage.js';
import { Velizar } from '../entities/Velizar.js';
import { Wisp } from '../entities/Wisp.js';

const models = {
  Charibdis, SandCrab, Anglerfish, GiantCrab, AmberGolem, OldRumble, QueenSkitter,
  Goldfang, Eel, EmberBat, MagmaSlime, ObsidianGolem, Rimehare, Frostkite,
  TheHush, Gargoyle, amberSlime, royalSlime, SlimeKing, BatQueen, AmberColossus,
  JacksonFighter, FlyTrap, Snake, Gorilla, Frog, Panther, Vine,
  OakFighter, KingStuart, TulaneGuard, Kraken, SeasonBoss, LavaMonster, NightBat,
  Shark, Slime, Spider, Thomage, Velizar, Wisp,
};

const origin = { x: 0, y: 0, z: 0 };
function master(look) {
  const model = createCharacter(look.colors);
  look.decorate(model);
  return model;
}
// Keep the eyes separate from the brow for posing.
class PortraitGorilla extends Gorilla {
  batchBody() {}
}
// Most constructors have the same name as their database id. Use the same variants
// as the world spawners where a single model plays several roles.
const variants = {
  ...Object.fromEntries(['thornhart', 'sunscale', 'shadowWard'].map(id => [id, () => new SeasonBoss(id, origin)])),
  gelationusSlime: () => Slime.boss(origin),
  bellwing: () => new Frostkite(origin),
  blueSlime: () => Slime.blue(origin),
  seaSerpent: () => new Eel(origin, { kind: 'serpent' }),
  gorilla: () => new PortraitGorilla(origin),
  masterOak: () => new OakFighter(origin, master(LOOKS.oak)),
  viniac: () => new Vine(origin),
  masterJackson: () => new JacksonFighter(origin, master(LOOKS.jackson)),
  clawdia: () => new GiantCrab(origin),
  royalSlime: () => royalSlime(origin),
  amberGargoyle: () => new Gargoyle(origin, monsterStats('amberGargoyle')),
  amberPanther: () => new Panther(origin, monsterStats('amberPanther')),
  amberGorilla: () => new PortraitGorilla(origin, monsterStats('amberGorilla')),
  amberGolem: () => new ObsidianGolem(origin, monsterStats('amberGolem')),
  amberSlime: () => amberSlime(origin),
  slimeKingSlime: () => new Slime(origin, { stats: monsterStats('slimeKingSlime'), color: '#ffc46b', glow: '#c2611a' }),
  dungeonGolem: () => new AmberGolem(origin),
  amberSpider: () => new Spider(origin, monsterStats('amberSpider')),
};

export function createMonster(id) {
  const monster = variants[id]?.() ?? new models[id[0].toUpperCase() + id.slice(1)](origin);
  if (monster.species !== id) throw new Error('Wrong model for ' + id);
  monster.facing = 0;
  monster.awake = true;
  return monster;
}

export { Gorilla, Slime };
