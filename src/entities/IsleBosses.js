import { Slime } from './Slime.js';
import { NightBat } from './NightBat.js';
import { ObsidianGolem } from './FireMonsters.js';
import { attackTime } from './Monster.js';
import { part } from '../models/character.js';
import { ISLE, TULANE } from '../config.js';

/**
 * Makes one of Amberfall's monsters tougher than anywhere else: ISLE.tough times the health and
 * damage (its strongest attack too, so its xp and coins go up with it). Returns the monster.
 */
export function toughen(monster) {
  const { health, damage } = ISLE.tough;
  monster.maxHealth = monster.health = Math.round(monster.maxHealth * health);
  monster.damage = Math.round(monster.damage * damage);
  if (monster.strongestAttack) monster.strongestAttack = { ...monster.strongestAttack, damage: monster.damage };
  return monster;
}

/** An amber slime from Amberfall's meadows: the Gelationus Slime's stats (10 health, 1 damage), made Amberfall-tough. */
export function amberSlime(spot, health) {
  const { size, chaseRange, color, glow } = ISLE.slime;
  const slime = new Slime(spot, { size, health, chaseRange, color, glow });
  slime.isAmberSlime = true;
  return toughen(slime);
}

/** A royal slime from Tulane's gardens: blue and gold, wild, out past the town (TULANE.slime). */
export function royalSlime(spot) {
  const { size, health, chaseRange, color, glow } = TULANE.slime;
  const slime = new Slime(spot, { size, health, chaseRange, color, glow });
  slime.isRoyalSlime = true;
  return slime;
}

/**
 * Gloopus the Slime King: a huge amber slime with a crown. Every ISLE.slimeKing.splitEvery health
 * it loses, two little slimes splat off it. The elder of Maplewood's last quest.
 */
export class SlimeKing extends Slime {
  constructor(spot) {
    const def = ISLE.slimeKing;
    super(spot, { size: def.size, health: def.health, chaseRange: 14, color: '#ff9a2e', glow: '#b8480f' });
    this.damage = def.damage;
    this.boss = 'Gloopus the Slime King';
    this.nextSplit = def.health - def.splitEvery;
    this.minions = [];
    // A gold crown (in the slime's own scale, so it sits on its head).
    const gold = '#ffcf3f';
    part(this.shape, [1.5, 0.3, 1.5], gold, [0, 2.5, 0]);
    for (const [x, z] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6], [0, 0.65]]) part(this.shape, [0.3, 0.45, 0.3], gold, [x, 2.85, z]);
    part(this.shape, [0.25, 0.25, 0.1], '#ff4d6d', [0, 2.55, 0.78], { emissive: '#ff4d6d' }); // a ruby
  }

  hit(game, toPlayer, damage, how) {
    super.hit(game, toPlayer, damage, how);
    while (this.health > 0 && this.health <= this.nextSplit) {
      this.nextSplit -= ISLE.slimeKing.splitEvery;
      const pos = this.object3d.position;
      for (const side of [-1, 1]) {
        const little = toughen(new Slime({ x: pos.x + side * 2.5, z: pos.z + 1.5 }, { size: 0.38, health: 2, color: '#ffc46b', glow: '#c2611a', chaseRange: 14 }));
        little.velocity.set(side * 4, 7, 2);
        little.onGround = false;
        this.minions.push(game.add(little));
      }
      game.sound?.play('squish', { volume: 1.4 });
      game.questLog?.toast('Splat! Little slimes broke off the Slime King!');
    }
  }
}

/**
 * Duskwing the Bat Queen: a huge night bat. Every ISLE.batQueen.callEvery seconds while she's
 * after you she calls two night bats (no more than four at once). The elder of Hollowmere's last quest.
 */
export class BatQueen extends NightBat {
  constructor(spot) {
    const def = ISLE.batQueen;
    super({ ...spot, y: 4 }, { health: def.health, damage: def.damage, size: 2.4, colors: ['#4a2f6b', '#2a1840', '#ff5ec4'] });
    this.boss = 'Duskwing the Bat Queen';
    this.isNightBat = false; // (dawn doesn't send her away)
    this.callTimer = def.callEvery / 2;
    this.minions = [];
    this.strongestAttack = { damage: this.damage, cooldown: attackTime(1.2), windup: 0 };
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
    if (this.callTimer > 0 || this.minions.length > 2) return;
    this.callTimer = ISLE.batQueen.callEvery;
    const pos = this.object3d.position;
    for (const side of [-1, 1]) {
      const bat = toughen(new NightBat({ x: pos.x + side * 3, y: pos.y + 1, z: pos.z }));
      bat.aggro = true; // straight after you
      this.minions.push(game.add(bat));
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
  constructor(spot) {
    super(spot);
    const def = ISLE.colossus;
    this.maxHealth = this.health = def.health;
    this.damage = def.damage;
    this.radius = 0.9 * def.scale;
    this.collider.radius = this.radius;
    this.poundRadius = def.poundRadius;
    this.warning.scale.setScalar(def.poundRadius / 2.8); // (the circle was made for a golem's pound)
    this.strongestAttack = { ...this.strongestAttack, damage: this.damage };
    this.body.scale.setScalar(def.scale);
    this.colors = ['#1d1a24', '#ffb347', '#ffe08a'];
    this.boss = 'The Amber Colossus';
    // Amber crystals on its shoulders and back.
    for (const [x, y, z, h] of [[-0.85, 2.75, -0.1, 0.7], [0.85, 2.8, 0, 0.55], [0, 2.4, -0.55, 0.8], [0.3, 1.6, -0.55, 0.5]]) {
      const c = part(this.body, [0.3, h, 0.3], '#ffb347', [x, y, z], { emissive: '#ff9a1f' });
      c.rotation.set(0.3, 0.6, 0.25);
    }
  }
}
