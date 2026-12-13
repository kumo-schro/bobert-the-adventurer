import { attackTime } from './Monster.js';
import { Slime } from './Slime.js';
import { NightBat } from './NightBat.js';
import { ObsidianGolem } from './FireMonsters.js';
import { part } from './creaturePart.js';
import { monsterStats } from '../data/db.js';
import { ISLE, TULANE } from '../config.js';

// Amberfall's (and Tulane's) slimes, and Amberfall's three bosses. Their numbers are in
// src/data/monsters.json; Amberfall's ordinary monsters are much tougher than anywhere else
// (amberGargoyle, amberPanther... there).
const SLIME_KING = monsterStats('slimeKing');
const QUEEN = monsterStats('batQueen');

/** An amber slime from Amberfall's meadows: as big as the Gelationus Slime, but wild and far tougher. */
export function amberSlime(spot) {
  const { color, glow } = ISLE.slime;
  const slime = new Slime(spot, { stats: monsterStats('amberSlime'), color, glow });
  slime.isAmberSlime = true;
  return slime;
}

/** A royal slime from Tulane's gardens: blue and gold, wild, out past the town. */
export function royalSlime(spot) {
  const { color, glow } = TULANE.slime;
  const slime = new Slime(spot, { stats: monsterStats('royalSlime'), color, glow });
  slime.isRoyalSlime = true;
  return slime;
}

/**
 * Gloopus the Slime King: a huge amber slime with a crown. Every `splitEvery` health it loses,
 * little slimes splat off it. The elder of Maplewood's last quest.
 */
export class SlimeKing extends Slime {
  get splat() {
    if (this.enraged && this.stageTwoMoves % 2 === 0) return { shape: 'cross', hint: 'Jelly cross! Move diagonally' };
    return { shape: 'ring', hint: 'Crown ring! Get close' };
  }

  get battleHint() {
    return (this.knowsWeakness && 'Thrust through the jelly');
  }

  constructor(spot) {
    super(spot, { stats: SLIME_KING, color: '#ff9a2e', glow: '#b8480f' });
    this.boss = 'Gloopus the Slime King';
    this.damageSinceSplit = 0;
    this.minions = [];
    // A gold crown (in the slime's own scale, so it sits on its head).
    const gold = '#ffcf3f';
    part(this.shape, [1.5, 0.3, 1.5], gold, [0, 2.5, 0], { profile: 'Trim' });
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6], [0, 0.65]]) part(this.shape, [0.3, 0.45, 0.3], gold, [x, 2.85, z]);
    part(this.shape, [0.25, 0.25, 0.1], '#ff4d6d', [0, 2.55, 0.78], { emissive: '#ff4d6d' }); // a ruby
  }

  hit(game, toPlayer, damage, how) {
    const before = this.health;
    super.hit(game, toPlayer, damage, how);
    if (this.health <= 0 || this.health >= before) return;
    // Read the current interval per hit. A zero interval disables splitting,
    // and a heavy hit can cross several thresholds without an unbounded loop.
    const gap = SLIME_KING.splitEvery;
    if (!(gap > 0)) {
      this.damageSinceSplit = 0;
      return;
    }
    this.damageSinceSplit += before - this.health;
    if (this.damageSinceSplit < gap) return;
    const splits = Math.floor(this.damageSinceSplit / gap);
    this.damageSinceSplit %= gap;
    this.minions = this.minions.filter(m => game.monsters.includes(m));
    const count = Math.min(splits * SLIME_KING.splitCount, SLIME_KING.splitMost - this.minions.length);
    if (count <= 0) return;
    const pos = this.object3d.position;
    for (let i = 0; i < count; i++) {
      const side = count > 1 ? (i / (count - 1)) * 2 - 1 : 0; // spread out from -1 (left) to 1 (right)
      const little = new Slime({ x: pos.x + side * 2.5, z: pos.z + 1.5 }, { stats: monsterStats('slimeKingSlime'), color: '#ffc46b', glow: '#c2611a' });
      little.velocity.set(side * 4, 7, 2);
      little.onGround = false;
      this.minions.push(this.summon(game, little));
    }
    game.sound?.play('squish', { volume: 1.4 });
    game.questLog?.toast('Splat! Little slimes broke off the Slime King!');
  }
}

/**
 * Duskwing the Bat Queen: a huge night bat. Every `callEvery` seconds while she's after you she
 * calls night bats (only so many at once). The elder of Hollowmere's last quest.
 */
export class BatQueen extends NightBat {
  get screech() {
    if (!this.enraged) return super.screech;
    if (this.stageTwoMoves % 2 === 0) return { shape: 'line', rush: true, hint: 'Dive! Move sideways' };
    return { shape: 'ring', hint: 'Echo ring! Get close' };
  }

  get battleHint() {
    return (this.knowsWeakness && 'Aim for her wings with arrows');
  }

  constructor(spot) {
    super({ ...spot, y: 4 }, { stats: QUEEN, size: QUEEN.size, colors: ['#4a2f6b', '#2a1840', '#ff5ec4'] });
    this.boss = 'Duskwing the Bat Queen';
    this.isNightBat = false; // (dawn doesn't send her away)
    this.callTimer = attackTime(QUEEN.callEvery) / 2;
    this.minions = [];
    // A little silver crown between her ears.
    const g = this.body.children[0];
    part(g, [0.3, 0.08, 0.26], '#d9dde6', [0, 0.95, 0.06]);
    for (const x of [-0.1, 0, 0.1]) part(g, [0.06, 0.12, 0.06], '#d9dde6', [x, 1.04, 0.06]);
  }

  think(dt, game, toPlayer) {
    super.think(dt, game, toPlayer);
    if (!this.awake) return;
    this.callTimer -= dt;
    this.minions = this.minions.filter((m) => game.monsters.includes(m));
    const count = QUEEN.callCount;
    if (this.callTimer > 0 || this.minions.length > QUEEN.callMost - count) return;
    this.callTimer = attackTime(QUEEN.callEvery);
    const pos = this.object3d.position;
    for (let i = 0; i < count; i++) {
      const side = count > 1 ? (i / (count - 1)) * 2 - 1 : 0; // spread out from -1 (left) to 1 (right)
      const bat = new NightBat({ x: pos.x + side * 3, y: pos.y + 1, z: pos.z });
      bat.aggro = true; // straight after you
      this.minions.push(this.summon(game, bat));
    }
    game.sound?.play('boing', { volume: 0.8, pitch: 1.6 });
    game.questLog?.toast('Duskwing screeches... bats come flying!');
  }
}

/**
 * The Amber Colossus: an ancient golem, almost twice as big as an obsidian golem, with amber
 * crystals growing out of it. Its pound covers a much bigger circle. The elder of Emberbrook's last quest.
 */
export class AmberColossus extends ObsidianGolem {
  get quake() {
    if (this.enraged && this.stageTwoMoves % 2 === 0) return { shape: 'cross', chain: 'aftershock', hint: 'Cracks! Move diagonally' };
    return { shape: 'target', hint: 'Crystal! Leave the spot' };
  }

  followUp(move) {
    if (move.chain !== 'aftershock') return;
    const dir = move.dir.clone().applyAxisAngle(this.object3d.up, Math.PI / 4);
    return { shape: 'cross', aim: move.zones[0].center, dir, hint: 'Aftershock! Step onto an old crack', windup: this.stats.aftershockWindup };
  }

  constructor(spot) {
    const stats = monsterStats('amberColossus');
    super(spot, stats);
    this.radius = 0.9 * stats.size;
    this.collider.radius = this.radius;
    this.body.scale.setScalar(stats.size);
    this.colors = ['#1d1a24', '#ffb347', '#ffe08a'];
    this.boss = 'The Amber Colossus';
    // Amber crystals on its shoulders and back.
    for (const [x, y, z, h] of [[-0.85, 2.75, -0.1, 0.7], [0.85, 2.8, 0, 0.55], [0, 2.4, -0.55, 0.8], [0.3, 1.6, -0.55, 0.5]]) {
      const c = part(this.body, [0.3, h, 0.3], '#ffb347', [x, y, z], { emissive: '#ff9a1f' });
      c.rotation.set(0.3, 0.6, 0.25);
    }
  }
}
