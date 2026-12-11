import { ObsidianGolem } from './FireMonsters.js';
import { Spider } from './Spider.js';
import { Panther } from './JungleMonsters.js';
import { amberSlime } from './IsleBosses.js';
import { part } from '../models/character.js';
import { monsterStats } from '../data/db.js';

// The monsters down in Amberfall's dungeons (see world/Dungeon.js). Their numbers are in
// src/data/monsters.json: dungeonGolem, amberSpider, oldRumble, queenSkitter and goldfang (the
// fight rooms' amber slimes and panthers are Amberfall's own: amberSlime, amberPanther).

/** Amber crystals growing out of a golem's shoulders and back. */
function amberCrystals(golem, crystals) {
  for (const [x, y, z, h] of crystals) {
    const c = part(golem.body, [0.3, h, 0.3], '#ffb347', [x, y, z], { emissive: '#ff9a1f' });
    c.rotation.set(0.3, 0.6, 0.25);
  }
}

/**
 * An amber golem: a smaller cousin of the Amber Colossus, made of brown stone with amber crystals.
 * It walks and pounds like an obsidian golem (a red circle, then THUMP), over a smaller circle.
 * `stats`: its numbers (dungeonGolem; the guardian Old Rumble has his own).
 */
export class AmberGolem extends ObsidianGolem {
  constructor(spot, stats = monsterStats('dungeonGolem')) {
    super(spot, stats);
    this.colors = ['#6b4a2e', '#ffb347', '#ffe08a'];
    this.isAmberGolem = true;
    // Brown stone instead of black, with an amber heart and eyes.
    this.body.traverse((m) => {
      if (!m.isMesh) return;
      const c = m.material.color.getHexString();
      if (c === '1d1a24') m.material.color.set('#6b4a2e');
      else if (c === '4a4258') m.material.color.set('#8a6440');
      else if (m.material.emissiveIntensity > 0) {
        m.material.color.set('#ffb347');
        m.material.emissive.set('#ff9a1f');
      }
    });
    amberCrystals(this, [[-0.85, 2.75, -0.1, 0.5], [0.8, 2.7, 0, 0.4], [0, 2.3, -0.55, 0.6]]);
  }
}

/** Old Rumble: the huge amber golem who guards the treasure at the bottom of the Old Amber Mine. */
export class OldRumble extends AmberGolem {
  get quake() {
    if (this.enraged && this.stageTwoMoves % 2 === 0) return { shape: 'ring', hint: 'Shock wave! Get close' };
    return { shape: 'line', hint: 'Crack! Step sideways' };
  }

  constructor(spot) {
    const stats = monsterStats('oldRumble');
    super(spot, stats);
    this.radius = 0.9 * stats.size;
    this.collider.radius = this.radius;
    this.body.scale.setScalar(stats.size);
    this.boss = 'Old Rumble';
    this.healthBar.position.y *= stats.size;
    amberCrystals(this, [[0.3, 1.6, -0.55, 0.5], [-0.4, 3.2, 0, 0.5]]);
  }
}

/**
 * Queen Skitter: a giant cave spider with a silver crown, at the bottom of the Echo Caves. While
 * she's after you, little spiders come scuttling out of the walls (her room calls them: see
 * GuardianRoom in world/Dungeon.js; callEvery, callCount and callMost are in her numbers).
 */
export class QueenSkitter extends Spider {
  get web() {
    if (!this.enraged) return super.web;
    if (this.stageTwoMoves % 2 === 0) return { shape: 'twins', hint: 'Two webs! Stay in the gap' };
    return { shape: 'cross', hint: 'Web cross! Move diagonally' };
  }

  get battleHint() {
    return 'Try slashes or fire';
  }

  constructor(spot) {
    const stats = monsterStats('queenSkitter');
    super(spot, stats);
    this.radius = 0.55 * stats.size;
    this.collider.radius = this.radius;
    this.body.scale.setScalar(stats.size);
    this.boss = 'Queen Skitter';
    this.healthBar.position.y *= stats.size;
    this.colors = ['#5b3a8c', '#c0c8d8', '#ff4d6d'];
    const silver = '#c0c8d8';
    part(this.body, [0.44, 0.08, 0.36], silver, [0, 0.64, 0.42]);
    for (const x of [-0.16, 0, 0.16]) part(this.body, [0.08, 0.14, 0.08], silver, [x, 0.74, 0.42]);
  }
}

/** Goldfang: a great golden panther who guards the Sunstone Vault. Big, and fast. */
export class Goldfang extends Panther {
  get pounce() {
    if (this.enraged && this.stageTwoMoves % 2 === 0) return { shape: 'fan', hint: 'Claws! Dart past him' };
    return super.pounce;
  }

  get battleHint() {
    return 'Try a thrust after a pounce';
  }

  constructor(spot) {
    const stats = monsterStats('goldfang');
    super(spot, stats);
    this.radius = 0.7 * stats.size;
    this.collider.radius = this.radius;
    this.body.scale.setScalar(stats.size);
    this.boss = 'Goldfang';
    this.healthBar.position.y *= stats.size;
    this.colors = ['#ffcf3f', '#c9912a', '#ffffff'];
    this.body.traverse((m) => {
      if (m.isMesh && m.material.color.getHexString() === '202028') m.material.color.set('#d9a63a');
    });
  }
}

/** The monsters a dungeon room can hold, by the name its layout uses (see world/dungeonLayouts.js). */
export const DUNGEON_MONSTERS = {
  amberGolem: (spot) => new AmberGolem(spot),
  amberSlime: (spot) => amberSlime(spot),
  spider: (spot) => new Spider(spot, monsterStats('amberSpider')),
  panther: (spot) => new Panther(spot, monsterStats('amberPanther')),
};

/** The guardians, by name. */
export const GUARDIANS = {
  rumble: (spot) => new OldRumble(spot),
  skitter: (spot) => new QueenSkitter(spot),
  goldfang: (spot) => new Goldfang(spot),
};
