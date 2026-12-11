import { ObsidianGolem } from './FireMonsters.js';
import { Spider } from './Spider.js';
import { Panther } from './JungleMonsters.js';
import { toughen, amberSlime } from './IsleBosses.js';
import { part } from '../models/character.js';
import { DUNGEONS, QUEST } from '../config.js';

// The monsters down in Amberfall's dungeons (see world/Dungeon.js). Like everything on Amberfall,
// they're tougher than anywhere else (toughen, ISLE.tough), except the guardians, whose own numbers
// are in DUNGEONS.guardians.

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
 */
export class AmberGolem extends ObsidianGolem {
  constructor(spot) {
    super(spot);
    const def = DUNGEONS.amberGolem;
    this.maxHealth = this.health = def.health;
    this.damage = def.damage;
    this.poundRadius = def.poundRadius;
    this.warning.scale.setScalar(def.poundRadius / 2.8); // (the circle was made for an obsidian golem's pound)
    this.strongestAttack = { ...this.strongestAttack, damage: this.damage };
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
  constructor(spot) {
    super(spot);
    const def = DUNGEONS.guardians.rumble;
    this.maxHealth = this.health = def.health;
    this.damage = def.damage;
    this.radius = 0.9 * def.scale;
    this.collider.radius = this.radius;
    this.poundRadius = def.poundRadius;
    this.warning.scale.setScalar(def.poundRadius / 2.8);
    this.strongestAttack = { ...this.strongestAttack, damage: this.damage };
    this.body.scale.setScalar(def.scale);
    this.boss = 'Old Rumble';
    this.healthBar.position.y *= def.scale;
    amberCrystals(this, [[0.3, 1.6, -0.55, 0.5], [-0.4, 3.2, 0, 0.5]]);
  }
}

/**
 * Queen Skitter: a giant cave spider with a silver crown, at the bottom of the Echo Caves. While
 * she's after you, little spiders come scuttling out of the walls (her room calls them: see
 * GuardianRoom, DUNGEONS.guardians.skitter).
 */
export class QueenSkitter extends Spider {
  constructor(spot) {
    super(spot);
    const def = DUNGEONS.guardians.skitter;
    this.maxHealth = this.health = def.health;
    this.damage = def.damage;
    this.radius = 0.55 * def.scale;
    this.collider.radius = this.radius;
    this.body.scale.setScalar(def.scale);
    this.boss = 'Queen Skitter';
    this.healthBar.position.y *= def.scale;
    this.colors = ['#5b3a8c', '#c0c8d8', '#ff4d6d'];
    const silver = '#c0c8d8';
    part(this.body, [0.44, 0.08, 0.36], silver, [0, 0.64, 0.42]);
    for (const x of [-0.16, 0, 0.16]) part(this.body, [0.08, 0.14, 0.08], silver, [x, 0.74, 0.42]);
  }
}

/** Goldfang: a great golden panther who guards the Sunstone Vault. Big, and fast. */
export class Goldfang extends Panther {
  constructor(spot) {
    super(spot);
    const def = DUNGEONS.guardians.goldfang;
    this.maxHealth = this.health = def.health;
    this.damage = def.damage;
    this.radius = 0.7 * def.scale;
    this.collider.radius = this.radius;
    this.body.scale.setScalar(def.scale);
    this.boss = 'Goldfang';
    this.healthBar.position.y *= def.scale;
    this.colors = ['#ffcf3f', '#c9912a', '#ffffff'];
    this.body.traverse((m) => {
      if (m.isMesh && m.material.color.getHexString() === '202028') m.material.color.set('#d9a63a');
    });
  }
}

/** The monsters a dungeon room can hold, by the name its layout uses (see world/dungeonLayouts.js). */
export const DUNGEON_MONSTERS = {
  amberGolem: (spot) => toughen(new AmberGolem(spot)),
  amberSlime: (spot) => amberSlime(spot, QUEST.slimeHealth),
  spider: (spot) => toughen(new Spider(spot)),
  panther: (spot) => toughen(new Panther(spot)),
};

/** The guardians, by name. */
export const GUARDIANS = {
  rumble: (spot) => new OldRumble(spot),
  skitter: (spot) => new QueenSkitter(spot),
  goldfang: (spot) => new Goldfang(spot),
};
