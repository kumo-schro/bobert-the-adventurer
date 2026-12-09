import * as THREE from 'three';
import { addNightRim } from '../core/glow.js';
import { Entity } from '../core/Entity.js';
import { pushOut } from '../core/collision.js';
import { part } from '../models/character.js';
import { SEA, BUFFS, MONSTERS, CRYSTALS, DROPS, LEVELING, COINS } from '../config.js';
import { Pickup } from './Pickup.js';

const GRAVITY = 25;
/** Coins a monster drops: its health plus its damage (at least 1), times COINS.earn. (Masters in a duel drop none: noCoins.) */
export const coinsFor = (monster) => (monster.noCoins ? 0 : Math.max(1, monster.maxHealth + monster.damage) * COINS.earn);

/** Magic points a monster gives when it's defeated: (its health + its damage) / 4, at least 1. */
export const magicPoints = (monster) => Math.max(1, Math.round((monster.maxHealth + monster.damage) / 4));

/** How long to wait between attacks, sped up by MONSTERS.attackSpeed (use it for every attack timer). */
export const attackTime = (seconds) => seconds / MONSTERS.attackSpeed;

const MONSTER_STEP_UP = 0.6; // the tallest step a walking monster can climb (a half block, like Bobert)
const CONTACT_COOLDOWN = attackTime(1);

/**
 * The xp a monster gives when it's beaten: its health, plus how much damage its strongest attack
 * does every second (the damage divided by the time between attacks plus the warning before it
 * lands), plus LEVELING.bossBonus for a boss (a monster with a big health bar), rounded, at least 1.
 * A monster that only hurts you by touching uses a touch's damage and CONTACT_COOLDOWN; one that
 * does something stronger sets `strongestAttack` to { damage, cooldown, windup }. Masters in a duel give none.
 */
export const monsterXp = (monster) => {
  if (monster.noCoins) return 0;
  const { damage, cooldown, windup } = monster.strongestAttack ?? { damage: monster.damage, cooldown: CONTACT_COOLDOWN, windup: 0 };
  const perSecond = damage / Math.max(0.1, cooldown + windup);
  return Math.max(1, Math.round(monster.maxHealth + perSecond + (monster.boss ? LEVELING.bossBonus : 0)));
};

/** Run `fn` after `seconds` of game time (a tiny helper entity counts down). */
export function afterSeconds(game, seconds, fn) {
  game.add({
    object3d: new THREE.Group(),
    left: seconds,
    onAdd() {},
    onRemove() {},
    update(dt) {
      if ((this.left -= dt) <= 0) {
        game.remove(this);
        fn();
      }
    },
  });
}

/** How long a beaten wild monster takes to come back: its xp × MONSTERS.respawnPerXp seconds, at least MONSTERS.respawnMin. */
export const respawnSeconds = (monster) => Math.max(MONSTERS.respawnMin, monsterXp(monster) * MONSTERS.respawnPerXp);

/**
 * Adds a wild monster (one that just lives somewhere, not a boss or a quest's) made by `make()`.
 * When it's beaten, a new one comes back where it started after respawnSeconds(), waiting a
 * little longer if you're standing right there. Returns the monster.
 */
export function addWild(game, make) {
  const monster = game.add(make());
  if (!monster.boss) monster.comesBack = make;
  return monster;
}

function respawnLater(game, make, home, seconds) {
  afterSeconds(game, seconds, () => {
    const p = game.player.object3d.position;
    if (Math.hypot(p.x - home.x, p.z - home.z) < MONSTERS.respawnNotNear) respawnLater(game, make, home, 5);
    else addWild(game, make);
  });
}
const DRAW_DISTANCE = 140; // monsters (not bosses) further than this aren't drawn: they'd only be a speck
const ASLEEP_DISTANCE = 250; // monsters further than this from Bobert stand still (to save work)
const GIVE_UP_DISTANCE = 30; // once a monster is after you, it follows until you're this far away
const NIGHT_SPEED = 1.2; // monsters move 20% faster at night...
const NIGHT_DAMAGE = 1; // ...and hit 1 heart harder

/**
 * Shared enemy behavior: health + health bar, taking sword hits (once per swing),
 * getting knocked back, hurting the player on contact, flashing, and dying in a burst
 * of bits that pays out coins.
 *
 * Subclasses build their model inside `this.body`, and override:
 *   think(dt, game, toPlayer)  - set this.velocity (x/z, and y to jump) to move
 *   animate(dt, game)          - wiggle, squash, etc.
 *
 * Options: { x, z, y, health, radius, damage, barHeight, colors (death burst),
 *            aquatic, flying, touchDamage, hitSound }
 * hitSound: what our sword sounds like hitting it ('thwack', 'squish', 'stone' or 'wood', see core/Sound.js).
 * Aquatic monsters (sharks, eels) swim at the water surface, can't go on land, and only
 * bite players who are swimming. Land monsters only reach players on land.
 * Flying monsters (gargoyles) move freely in 3D and can reach you anywhere.
 * touchDamage: false for monsters that hurt you some other way (the kraken's tentacles).
 * Set `onDefeated(position)` to react when it dies. Set `boss` to a name to show a big health bar
 * at the top of the screen while you fight it.
 *
 * A monster with dodges(game) -> true and dodge(game, toPlayer) leaps aside instead of being hit.
 *
 * Use `chasing(toPlayer, noticeRange)` in think(): once a monster notices you it keeps
 * following until you get far away. At night monsters are faster and hit harder (`power`).
 */
export class Monster extends Entity {
  constructor({
    x,
    z,
    y = 0,
    health = 2,
    radius = 0.6,
    damage = 1,
    barHeight = 1.6,
    colors = ['#ffffff'],
    aquatic = false,
    flying = false,
    touchDamage = true,
    hitSound = 'thwack',
  }) {
    super();
    this.aquatic = aquatic;
    this.flying = flying;
    this.touchDamage = touchDamage;
    this.hitSound = hitSound;
    this.home = new THREE.Vector3(x, aquatic ? SEA.level - SEA.monsterDepth : y, z);
    this.object3d.position.copy(this.home);
    this.maxHealth = health;
    this.health = health;
    this.radius = radius;
    this.damage = damage;
    this.colors = colors;
    this.onDefeated = null;

    this.velocity = new THREE.Vector3();
    this.onGround = true;
    this.stunTimer = 0;
    this.flashTimer = 0;
    this.contactCooldown = 0;
    this.lastSwing = -1;
    this.aggro = false;
    this.collider = { x, z, radius, isMonster: true };

    this.body = new THREE.Group();
    this.object3d.add(this.body);
    this.buildHealthBar(barHeight);
  }

  buildHealthBar(height) {
    this.healthBar = new THREE.Group();
    this.healthBar.position.y = height;
    const width = Math.max(0.9, this.radius * 1.4);
    part(this.healthBar, [width + 0.14, 0.24, 0.04], '#2b3a55', [0, 0, 0]).castShadow = false;
    this.healthFill = part(this.healthBar, [width, 0.12, 0.05], '#ff4d6d', [0, 0, 0.01]);
    this.healthFill.castShadow = false;
    this.healthFillWidth = width;
    this.healthBar.visible = false;
    this.object3d.add(this.healthBar);
  }

  onAdd(game) {
    this.game = game;
    addNightRim(this.object3d); // easy to see at night
    // On a hill: walkers start on the ground, and flyers that hover at a height (overGround) go
    // that far above it.
    const home = this.home;
    if (!this.aquatic && game.isWalkable(home.x, home.z)) {
      const ground = game.heightAt(home.x, home.z);
      if (!this.flying) home.y = Math.max(home.y, ground);
      else if (this.overGround) home.y += ground;
      this.object3d.position.y = home.y;
    }
    if (!this.flying) game.colliders.push(this.collider); // flyers go over everything
    game.monsters.push(this);
  }

  onRemove(game) {
    const i = game.colliders.indexOf(this.collider);
    if (i !== -1) game.colliders.splice(i, 1);
    const m = game.monsters.indexOf(this);
    if (m !== -1) game.monsters.splice(m, 1);
  }

  /** Aquatic monsters: is (x, z) open water, away from the shore? */
  canSwimAt(game, x, z) {
    return !game.isWalkable(x, z, -1.5) && Math.hypot(x, z) < SEA.radius;
  }

  /** How many hearts this monster's attacks take (more at night). */
  get power() {
    return this.damage + (this.game?.dayNight?.isNight ? NIGHT_DAMAGE : 0);
  }

  /** Movement speed multiplier (faster at night). */
  get speedScale() {
    return this.game?.dayNight?.isNight ? NIGHT_SPEED : 1;
  }

  /**
   * Should we be chasing the player? Starts when they come within `noticeRange` and keeps
   * going until they get GIVE_UP_DISTANCE away (or are knocked out / somewhere we can't follow).
   */
  chasing(toPlayer, noticeRange, canReach = true) {
    const was = this.aggro;
    noticeRange *= this.game?.player?.noticeScale?.() ?? 1; // (a sneaky rogue gets much closer before being spotted)
    if (toPlayer.playerDown || !canReach) this.aggro = false;
    else if (toPlayer.dist < noticeRange) this.aggro = true;
    else if (toPlayer.dist > GIVE_UP_DISTANCE) this.aggro = false;
    // A "!" pops up over its head when it spots you (not every time it loses and finds you again).
    if (this.aggro && !was && this.game && this.game.elapsed - (this.alertedAt ?? -99) > 8) {
      this.alertedAt = this.game.elapsed;
      const pos = this.object3d.position;
      this.game.floatText?.(pos.clone().setY(pos.y + this.radius * 2 + 1.2), '!', 'alert');
    }
    return this.aggro;
  }

  think(_dt, _game, _toPlayer) {}

  animate(_dt, _game) {}

  update(dt, game) {
    this.healthBar.quaternion.copy(game.camera.quaternion);
    if (game.isUiOpen()) return; // monsters wait politely while you read

    const pos = this.object3d.position;
    const player = game.player;
    const p = player.object3d.position;
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    this.object3d.visible = dist < DRAW_DISTANCE || !!this.boss; // (too far to see anyway: skip drawing it)
    // Far away (another island, the Deep, the dream...)? Nothing to do until Bobert comes back.
    if (dist > ASLEEP_DISTANCE) {
      this.whileFarAway?.(game); // (a boss can settle down while you're gone)
      return;
    }
    const toPlayer = { x: dx / dist, z: dz / dist, dist, playerDown: player.dead };

    this.stunTimer -= dt;
    if (this.stunTimer <= 0) this.think(dt, game, toPlayer);

    // Physics
    if (this.flying) this.fly(dt);
    else {
      if (this.aquatic) this.swim(dt, game);
      else this.walk(dt, game);
      pushOut(pos, this.radius, game.colliders, this.collider);
    }
    this.collider.x = pos.x;
    this.collider.z = pos.z;

    // Sword slashes (each swing counts once, and one swing can hit lots of monsters)
    const strike = player.strike;
    if (strike && strike.id !== this.lastSwing && player.slashReaches(this)) {
      this.lastSwing = strike.id;
      if (this.dodges?.(game)) this.dodge(game, toPlayer); // some masters just aren't there when the sword arrives
      else {
        player.swordHit?.(game, this);
        const extra = (player.useSmite?.(game, this) ?? 0) + (player.sneakBonus?.(game, this, strike.damage) ?? 0); // a paladin's Divine Smite, a rogue's Sneak Attack
        this.hit(game, toPlayer, strike.damage + extra, { knockback: strike.knockback });
        player.weaponStruck?.(game, this); // what the weapon does besides damage: fire, ice, lightning
        if (this.health <= 0) return;
      }
    }

    // Touching the player hurts them. Sea monsters only reach swimmers, land monsters only
    // walkers, flyers anyone they can get close to.
    this.contactCooldown -= dt;
    let reachable;
    if (this.flying) reachable = Math.abs(pos.y - (p.y + 1)) < this.radius + 1;
    else if (this.aquatic) reachable = player.swimming;
    else reachable = !player.swimming && pos.y - game.heightAt(pos.x, pos.z) < 1 && p.y - pos.y < 1.5 && pos.y - p.y < 1.5;
    // (Not while it's reeling from a hit: hitting a monster stops it hurting you for a moment.)
    if (this.touchDamage && !player.dead && reachable && dist < this.radius + 0.6 && this.contactCooldown <= 0 && this.stunTimer <= 0) {
      const result = player.takeDamage(game, this.power, pos.x, pos.z);
      this.contactCooldown = CONTACT_COOLDOWN;
      if (result === 'blocked' && player.shieldTier >= 1) this.bounce(toPlayer); // the Iron Shield pushes back
      else if (result === 'hurt') this.bitPlayer?.(toPlayer);
    }

    // Flash white when hit
    this.flashTimer -= dt;
    this.setFlash(this.flashTimer > 0);

    this.animate(dt, game);
  }

  walk(dt, game) {
    const pos = this.object3d.position;
    this.velocity.y -= GRAVITY * dt;
    const nx = pos.x + this.velocity.x * dt * this.speedScale;
    const nz = pos.z + this.velocity.z * dt * this.speedScale;
    // Hills: a half-block step up is fine, a cliff isn't (just like for Bobert).
    if (game.isWalkable(nx, nz, this.radius) && game.heightAt(nx, nz) <= pos.y + MONSTER_STEP_UP) {
      pos.x = nx;
      pos.z = nz;
    }
    pos.y += this.velocity.y * dt;
    const ground = game.heightAt(pos.x, pos.z);
    if (pos.y <= ground) {
      pos.y = ground;
      if (!this.onGround) this.landed?.();
      this.onGround = true;
      this.velocity.y = 0;
      if (this.stunTimer <= 0) this.velocity.x = this.velocity.z = 0;
    }
  }

  fly(dt, game = this.game) {
    if (this.stunTimer > 0) this.velocity.multiplyScalar(Math.exp(-3 * dt));
    const pos = this.object3d.position;
    pos.addScaledVector(this.velocity, dt * this.speedScale);
    // Never into a hill or a cliff: fly up over it instead.
    if (game?.isWalkable(pos.x, pos.z)) pos.y = Math.max(pos.y, game.heightAt(pos.x, pos.z));
  }

  swim(dt, game) {
    const pos = this.object3d.position;
    if (this.stunTimer > 0) this.velocity.multiplyScalar(Math.exp(-3 * dt)); // drifting after a hit
    const nx = pos.x + this.velocity.x * dt * this.speedScale;
    const nz = pos.z + this.velocity.z * dt * this.speedScale;
    if (this.canSwimAt(game, nx, pos.z)) pos.x = nx;
    if (this.canSwimAt(game, pos.x, nz)) pos.z = nz;
    pos.y = SEA.level - SEA.monsterDepth; // down under the water with you
    this.velocity.y = 0;
  }

  /** Knocked away by the Iron Shield. */
  bounce(toPlayer) {
    this.velocity.set(-toPlayer.x * 9, this.aquatic ? 0 : 4, -toPlayer.z * 9);
    this.onGround = false;
    this.stunTimer = 0.8;
  }

  setFlash(on) {
    if (on === this.flashing) return;
    this.flashing = on;
    this.body.traverse((o) => {
      if (!o.material?.emissive) return;
      o.userData.emissive ??= { color: o.material.emissive.clone(), intensity: o.material.emissiveIntensity };
      const original = o.userData.emissive;
      o.material.emissive.copy(on ? new THREE.Color('#ffffff') : original.color);
      o.material.emissiveIntensity = on ? 0.9 : original.intensity;
    });
  }

  /**
   * Hurt by the player (a sword, an arrow, a Sky Strike...). toPlayer points from us to them.
   * `how.knockback` is how hard it's pushed away (7 if not given).
   */
  hit(game, toPlayer, damage = 1, how = {}) {
    // Bosses stand their ground: a hit only makes them flinch, so you can't keep them stuck.
    const knockback = (how.knockback ?? 7) * (this.boss ? 0.25 : 1);
    this.health -= damage;
    this.lastHitAt = game.elapsed;
    game.floatText?.(this.object3d.position.clone().setY(this.object3d.position.y + this.radius * 2 + 0.8), `${damage}`, damage >= 3 ? 'big' : 'damage');
    this.flashTimer = 0.15;
    this.stunTimer = this.boss ? 0.1 : 0.35;
    this.velocity.set(-toPlayer.x * knockback, this.aquatic ? 0 : this.flying ? 2 : knockback > 5 ? 5 : 2.5, -toPlayer.z * knockback); // knocked back
    this.onGround = false;

    this.healthBar.visible = !this.boss; // bosses get the big bar at the top of the screen instead
    const fraction = Math.max(0, this.health / this.maxHealth);
    this.healthFill.scale.x = Math.max(0.001, fraction);
    this.healthFill.position.x = (-this.healthFillWidth / 2) * (1 - fraction);

    const center = this.object3d.position.clone().setY(this.object3d.position.y + this.radius);
    game.particles?.burst(center, { count: 14, colors: this.colors, speed: 6, size: 0.2 });

    if (this.health <= 0) this.defeat(game);
  }

  defeat(game) {
    const where = this.object3d.position.clone();
    game.particles?.burst(where.clone().setY(where.y + this.radius), {
      count: 30 + this.radius * 30,
      colors: this.colors,
      speed: 8,
      size: 0.25,
      life: 1.4,
    });
    game.hitStop?.(this.boss ? 0.25 : 0.07);
    game.sound?.play('defeat');
    if (coinsFor(this)) {
      // Barrett's Lucky Tail buff doubles them; Pip's Lucky Crystal adds two more. They pop out
      // and fly to you.
      const coins = coinsFor(this) * (game.player.buffs?.luckyTail ? BUFFS.luckyTail.coins : 1) + (game.player.luckyCrystal ? CRYSTALS.lucky.coins : 0);
      Pickup.coins(game, where.clone().setY(where.y + 0.6), coins);
    }
    // When you're hurt, now and then a little health too.
    const player = game.player;
    if (player.health < player.maxHealth && !this.noCoins && Math.random() < DROPS.healthChance) {
      game.add(new Pickup('health', where.clone().setY(where.y + 0.6), 1));
    }
    // A paladin (and some weapons) get a little health back for every monster beaten.
    const blessing = player.healOnDefeat ?? 0;
    if (blessing && !this.noCoins && !player.dead && player.heal(blessing) > 0) game.sound?.play('heart', { volume: 0.7 });
    if (!this.noCoins) player.countSmiteKill?.(game); // a paladin's Divine Smite charges up
    // xp, and maybe a new level (see leveling.js).
    const xp = monsterXp(this);
    if (xp > 0) {
      player.addXp(xp);
      game.floatText?.(player.object3d.position.clone().setY(player.object3d.position.y + 2.2), `+${xp} xp`, 'xp');
    }
    // Magic points for the dream abilities: (health + damage) / 4, at least 1 (with a magic conduit).
    if (game.player.hasConduit) {
      game.player.addMagic(magicPoints(this));
      game.particles?.burst(where.clone().setY(where.y + 1.2), { count: 10, colors: ['#b47dff', '#7af0ff', '#ffffff'], speed: 3, size: 0.12, gravity: -3 });
      game.sound?.play('magic');
    }
    game.remove(this);
    // A wild monster comes back after a while (see addWild).
    if (this.comesBack) respawnLater(game, this.comesBack, this.home.clone(), respawnSeconds(this));
    for (const watch of game.defeatWatchers ?? []) watch(this); // (quests that count monsters, like Amberfall's)
    this.onDefeated?.(where);
  }
}
