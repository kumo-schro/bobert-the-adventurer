import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { ActorCollider, pushOut } from '../core/collision.js';
import { part, mergeParts, disposeModel } from '../models/character.js';
import { SEA, BUFFS, CRYSTALS, DROPS, LEVELING, COINS, HEART, healthText } from '../config.js';
import { monsterId, monsterStats } from '../data/db.js';
import { FIELD_GUIDE } from '../data/fieldGuide.js';
import { MonsterMove, clearPath } from './MonsterMove.js';
import { Pickup } from './Pickup.js';

// What every monster shares (night speed, knockback, how far they chase...): "all" in src/data/monsters.json.
const ALL = monsterStats('all');

const GRAVITY = 25;
// Health and damage are counted in thirds of a heart (HEART = 3 is one heart), so rewards divide them by HEART to stay the same as when they were whole hearts.

/** Coins a monster drops: its health plus its damage (in hearts, at least 1), times COINS.earn. (Masters in a duel drop none: noCoins.) */
export const coinsFor = (monster) => (monster.noCoins ? 0 : Math.max(1, Math.round((monster.maxHealth + monster.damage) / HEART)) * COINS.earn);

/** Magic points a monster gives when it's defeated: (its health + its damage, in hearts) / 4, at least 1. */
export const magicPoints = (monster) => Math.max(1, Math.round((monster.maxHealth + monster.damage) / HEART / 4));

/** How long to wait between attacks, sped up by the "all" monsters' attack speed (use it for every attack timer). */
export const attackTime = (seconds, speed = ALL.attackSpeed) => seconds / speed;

const MONSTER_STEP_UP = 0.6; // the tallest step a walking monster can climb (a half block, like Bobert)
/** Time between touches that hurt (the same for every monster). */
const contactCooldown = () => attackTime(ALL.contactCooldown);

/**
 * The xp a monster gives when it's beaten: its health (in hearts), plus how much damage its strongest attack
 * does every second (the damage divided by the time between attacks plus the warning before it
 * lands), plus LEVELING.bossBonus for a boss (a monster with a big health bar), rounded, at least 1.
 * A monster that only hurts you by touching uses a touch's damage and contactCooldown(); one that
 * does something stronger has a `strongestAttack` getter giving { damage, cooldown, windup }
 * (the same as "attack" in monsters.json). Masters in a duel give none.
 */
export const monsterXp = (monster) => {
  if (monster.noCoins) return 0;
  const { damage, cooldown, windup } = monster.strongestAttack ?? { damage: monster.damage, cooldown: contactCooldown(), windup: 0 };
  const perSecond = damage / HEART / Math.max(0.1, cooldown + windup);
  return Math.max(1, Math.round(monster.maxHealth / HEART + perSecond + (monster.boss ? LEVELING.bossBonus : 0)));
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

/** How long a beaten wild monster takes to come back: its xp × respawnPerXp seconds, at least respawnMin ("all" in monsters.json). */
export const respawnSeconds = (monster) => Math.max(ALL.respawnMin, monsterXp(monster) * ALL.respawnPerXp);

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
    if (Math.hypot(p.x - home.x, p.z - home.z) < ALL.respawnNotNear) respawnLater(game, make, home, 5);
    else addWild(game, make);
  });
}

/**
 * Shared enemy behavior: health + health bar, taking sword hits (once per swing),
 * getting knocked back, hurting the player on contact, flashing, and dying in a burst
 * of bits that pays out coins.
 *
 * Subclasses build their model inside `this.body`, and override:
 *   think(dt, game, toPlayer)  - set this.velocity (x/z, and y to jump) to move
 *   animate(dt, game)          - wiggle, squash, etc.
 *
 * Options: { x, z, y, stats, health, radius, damage, barHeight, colors (death burst),
 *            aquatic, flying, touchDamage, hitSound }
 * stats: the monster's numbers from src/data/monsters.json (monsterStats(id)). Its health and
 * damage come from there (unless given), and refreshStats() picks up changes made in the editor.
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
 * Read numbers from `this.stats` (or the file's own monsterStats) when they're needed, not once in
 * the constructor, so a change in the editor shows up straight away.
 */
export class Monster extends Entity {
  constructor({
    stats = null,
    x,
    z,
    y = 0,
    health = stats ? stats.health : 2 * HEART,
    radius = 0.6,
    damage = stats ? stats.damage : HEART,
    barHeight = 1.6,
    colors = ['#ffffff'],
    aquatic = false,
    flying = false,
    touchDamage = true,
    hitSound = 'thwack',
  }) {
    super();
    this.stats = stats;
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
    this.species = monsterId(stats);
    this.weakTo = FIELD_GUIDE[this.species]?.weakTo ?? [];
    this.downTimer = 0;
    this.steadyTimer = 0;
    this.special = null;
    this.specialCooldown = 0;
    this.rest = 0;
    this.backOffTime = 0;
    this.stageTwoMoves = 0;
    this.flashTimer = 0;
    this.flashing = false;
    this.contactCooldown = 0;
    this.lastSwing = -1;
    this.aggro = false;
    this.provoked = false;
    this.collider = new ActorCollider(x, z, radius);
    this.collider.isMonster = true;

    this.body = new THREE.Group();
    // Keep the topple separate from a monster's own posing and from its health bar.
    this.pose = new THREE.Group();
    this.pose.add(this.body);
    this.object3d.add(this.pose);
    this.buildHealthBar(barHeight);
  }

  /**
   * The numbers in monsters.json changed (the editor saved): take the new health and damage. A hurt
   * monster keeps the same share of its health (at least 1 while it's alive). Monsters whose health
   * or damage don't come straight from their stats override this.
   */
  refreshStats() {
    if (!this.stats) return;
    this.setMaxHealth(this.stats.health);
    this.damage = this.stats.damage;
  }

  setMaxHealth(max) {
    if (this.echo && this.boss) max = Math.max(max, ALL.echoHealth);
    if (max === this.maxHealth || !(max > 0)) return;
    const fraction = this.health / this.maxHealth;
    this.maxHealth = max;
    if (this.health > 0) this.health = Math.min(max, Math.max(1, Math.round(fraction * max)));
    this.showHealth();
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

  // Only opt in when all animated parts pivot on groups. Meshes such
  // as a snake's moving segments need to keep their own transforms.
  batchBody() {
    mergeParts(this.body, { flashable: true });
    this.batched = true;
  }

  onAdd(game) {
    this.game = game;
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
    this.finishMove(false);
    this.afterglow?.dispose();
    if (this.batched || this.echo || this.disposeOnRemove) disposeModel(this.object3d);
    const i = game.colliders.indexOf(this.collider);
    if (i !== -1) game.colliders.splice(i, 1);
    const m = game.monsters.indexOf(this);
    if (m !== -1) game.monsters.splice(m, 1);
  }

  /** Allies and spell effects leave the arena when their owner does. */
  summon(game, entity) {
    if (this.echo) entity.echo = this.echo;
    return game.add(entity);
  }

  /** Aquatic monsters: is (x, z) open water, away from the shore? */
  canSwimAt(game, x, z) {
    return !game.isWalkable(x, z, -1.5) && Math.hypot(x, z) < SEA.radius;
  }

  /** How much health this monster's attacks take (more at night). */
  get power() {
    return this.damage + (this.game?.weather?.bloodMoon ? ALL.bloodMoonDamage : 0) + (this.game?.dayNight?.isNight ? ALL.nightDamage : 0);
  }

  /** Movement speed multiplier (faster at night). */
  get speedScale() {
    return this.game?.dayNight?.isNight ? ALL.nightSpeed * (this.game.weather?.bloodMoon ? ALL.bloodMoonSpeed : 1) : 1;
  }

  /**
   * Should we be chasing the player? Starts when they come within `noticeRange` and keeps
   * going until they get the "all" monsters' giveUpDistance away (or are knocked out / somewhere we can't follow).
   */
  chasing(toPlayer, noticeRange, canReach = true) {
    const was = this.aggro;
    noticeRange *= this.game?.player?.noticeScale?.() ?? 1; // (a sneaky rogue gets much closer before being spotted)
    if (toPlayer.playerDown || !canReach) this.aggro = false;
    else if (toPlayer.dist < noticeRange || (this.provoked && toPlayer.dist <= ALL.giveUpDistance)) this.aggro = true;
    else if (toPlayer.dist > ALL.giveUpDistance) this.aggro = false;
    // A "!" pops up over its head when it spots you (not every time it loses and finds you again).
    if (this.aggro && !was && this.game && this.game.elapsed - (this.alertedAt ?? -99) > 8) {
      this.alertedAt = this.game.elapsed;
      const pos = this.object3d.position;
      this.game.floatText?.(pos.clone().setY(pos.y + this.radius * 2 + 1.2), '!', 'alert');
    }
    this.provoked = false;
    return this.aggro;
  }

  // Only a guardian tied to one spot needs a boundary. Ordinary monsters
  // can give chase when a long shot comes from beyond their sight.
  get outsideArena() {
    const r = this.arenaRadius;
    if (r == null) return false;
    const p = this.game.player.object3d.position;
    return (p.x - this.home.x) ** 2 + (p.z - this.home.z) ** 2 > r * r;
  }

  get enraged() {
    return !!this.boss && this.health <= this.maxHealth * ALL.phaseAt;
  }

  /** A cue also used by the boss bar. Extra damage here works for every class. */
  get knowsWeakness() {
    return this.game.guide?.studied.has(this.species);
  }

  get opportunity() {
    if (this.downTimer > 0) return 'Down! Hit now!';
    if (this.rest > 0) return 'Tired! Hit now!';
    return this.opening;
  }

  // Spiders, panthers and guards take turns. The hunter without a clear shot
  // circles away from the attack line instead of piling onto its partner.
  flank(to) {
    if (this.boss || this.specialCooldown > 0 || to.dist > this.stats.specialRange || this.stats.flankRange <= 0) return false;
    const pos = this.object3d.position;
    const reach = this.stats.flankRange ** 2;
    for (const other of this.game.monsters) {
      if (!other.special || other.species !== this.species || other.object3d.position.distanceToSquared(pos) > reach) continue;
      const { x, z } = other.special.dir;
      const side = Math.sign(x * to.z - z * to.x) || 1;
      this.moving = this.stats.speed;
      this.velocity.x = side * to.z * this.moving;
      this.velocity.z = -side * to.x * this.moving;
      return true;
    }
    return false;
  }

  /** Call during think() when a special move can replace pursuit. Aim once, never track. */
  tryMove(toPlayer, move) {
    const p = this.game.player;
    // A splash is centered on the monster. Close the gap before winding
    // up, or even a stationary target may already be outside the mark.
    if (move.shape === 'burst' && toPlayer.dist > (move.radius ?? this.stats.specialRadius)) return false;
    if (this.specialCooldown > 0 || toPlayer.playerDown || p.boat || toPlayer.dist > this.stats.specialRange) return false;
    if (!this.flying && !this.aquatic && (!this.onGround || p.swimming)) return false;
    if (this.aquatic && !p.swimming) return false;
    if (this.stats.specialRange <= 0 || this.stats.specialRadius <= 0 || !clearPath(this, toPlayer)) return false;
    this.velocity.set(0, 0, 0);
    this.moving = 0;
    this.special = new MonsterMove(this, toPlayer, move, attackTime(this.stats.specialWindup), attackTime(ALL.rushTime));
    if (this.enraged) this.stageTwoMoves++;
    return true;
  }

  finishMove(completed = true) {
    if (!this.special) return;
    const move = this.special;
    if (completed) {
      this.afterglow?.dispose();
      this.afterglow = move;
      move.fade();
    } else move.dispose();
    this.velocity.set(0, 0, 0);
    // A second strike gets a fresh warning at the landing spot. Cancelling a
    // move (a knockdown, defeat or travel) cancels the entire chain.
    const next = completed && this.followUp?.(move);
    if (next) {
      this.special = new MonsterMove(this, next.dir ?? move.dir, next, attackTime(next.windup), attackTime(ALL.rushTime));
      return;
    }
    this.special = null;
    this.recover(move, completed);
    if (completed) this.startRetreat();
  }

  recover(_move, completed) {
    this.specialCooldown = attackTime(this.stats.specialCooldown);
    if (completed) this.rest = attackTime(ALL.specialRest);
  }

  /** Back off once the opening ends. Rooted foes have no walking speed. */
  startRetreat() {
    if (this.stats && 'speed' in this.stats) this.backOffTime = attackTime(ALL.backOffTime);
  }

  // Steer after think() so charges, summons, hops and attack timers keep going.
  // Only change horizontal movement. Normal flight, jumps, shorelines, terrain
  // and arena collisions still apply.
  backAway(dt, to) {
    if (this.backOffTime <= 0) return false;
    const player = this.game.player;
    if (this.special || this.canRetreat === false || this.leaving || to.playerDown || player.boat || to.dist >= ALL.giveUpDistance ||
        this.outsideArena || (!this.flying && this.aquatic !== player.swimming)) {
      this.backOffTime = 0;
      return false;
    }
    const stats = this.stats;
    const speed = Math.min(stats.speed, ALL.backOffSpeed) * Math.min(1, this.backOffTime / dt);
    this.backOffTime -= dt;
    const limit = 'guardRadius' in stats ? stats.guardRadius : 'stayNear' in stats ? stats.stayNear : null;
    if (limit != null) {
      const pos = this.object3d.position;
      const step = speed * dt * this.speedScale;
      if (Math.hypot(pos.x - this.home.x - to.x * step, pos.z - this.home.z - to.z * step) > limit) return false;
    }
    this.velocity.x = -to.x * speed;
    this.velocity.z = -to.z * speed;
    this.moving = speed;
    return true;
  }

  /** Downed foes stay in reach, then get a few seconds of steady footing. */
  knockDown() {
    this.finishMove(false);
    this.interrupt?.();
    this.downTimer = this.boss ? ALL.bossDownTime : ALL.downTime;
    this.steadyTimer = this.downTimer + ALL.standTime;
    this.rest = 0;
    this.backOffTime = 0;
    this.velocity.set(0, 0, 0);
    this.game.sound?.play('thump');
  }

  think(_dt, _game, _toPlayer) {}

  animate(_dt, _game) {}

  update(dt, game) {
    if (this.healthBar.visible) this.healthBar.quaternion.copy(game.camera.quaternion);

    const pos = this.object3d.position;
    const player = game.player;
    const p = player.object3d.position;
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const d2 = dx * dx + dz * dz;
    this.object3d.visible = d2 < ALL.drawDistance ** 2 || !!this.boss;
    const far = d2 > ALL.asleepDistance ** 2;
    // Sleeping monsters on other islands need no menu checks or combat updates.
    if (far && !this.special && !this.afterglow && !this.backOffTime && !this.provoked && !this.aggro && !this.whileFarAway) return;
    if (game.isUiOpen()) return; // monsters wait politely while you read
    if (this.afterglow) this.afterglow.fade(far ? Infinity : dt);
    if (far) {
      this.finishMove(false);
      this.backOffTime = 0;
      this.provoked = this.aggro = false;
      this.whileFarAway?.(game); // (a boss can settle down while you're gone)
      return;
    }
    const dist = Math.sqrt(d2) || 0.001;
    const toPlayer = { x: dx / dist, z: dz / dist, dist, playerDown: player.dead };
    let steppedBack = false;

    this.stunTimer -= dt;
    if (this.steadyTimer > 0) this.steadyTimer -= dt;
    if (this.specialCooldown > 0) this.specialCooldown -= dt;
    if (this.rest > 0) this.rest -= dt;
    if (this.downTimer > 0) this.downTimer = Math.max(0, this.downTimer - dt);
    if (this.special && (player.dead || player.boat || player.swimming !== this.special.swimming || dist > ALL.giveUpDistance || this.outsideArena)) this.finishMove(false);
    if (this.downTimer > 0) {
      this.velocity.x = this.velocity.z = 0;
      if (this.flying) {
        const ground = game.isWalkable(pos.x, pos.z) ? game.heightAt(pos.x, pos.z) : SEA.level;
        this.velocity.y = Math.min(0, (ground - pos.y) * 5);
      }
    } else if (this.special) {
      // Freezing a normal monster freezes its wind-up too. Bosses stay committed.
      if (this.stunTimer <= 0 || this.boss) this.special.update(dt);
    } else if (this.rest <= 0 && this.stunTimer <= 0) {
      this.think(dt, game, toPlayer);
      steppedBack = this.backAway(dt, toPlayer);
    } else if (this.rest > 0) {
      this.velocity.x = this.velocity.z = 0;
      if (this.flying || this.aquatic) this.velocity.y = 0;
    }

    // Physics
    if (this.flying) this.fly(dt);
    else {
      if (this.aquatic) this.swim(dt, game);
      else this.walk(dt, game);
      pushOut(pos, this.radius, game.colliders, this.collider);
    }
    if (this.echo) game.arena.contain(this);
    // A collision or arena boundary can move us onto a different step.
    if (!this.flying && !this.aquatic) this.settleOnGround(game);
    if (this.stunTimer <= 0 || this.boss) this.special?.resolve();
    this.special?.align();
    this.afterglow?.align();
    this.collider.move(pos.x, pos.z, this.flying ? null : game.colliders);

    // Sword slashes (each swing counts once, and one swing can hit lots of monsters)
    const strike = player.strike;
    if (strike && strike.id !== this.lastSwing && player.slashReaches(this)) {
      this.lastSwing = strike.id;
      if (this.dodges?.(game)) this.dodge(game, toPlayer); // some masters just aren't there when the sword arrives
      else {
        player.swordHit?.(game, this);
        const extra = (player.useSmite?.(game, this) ?? 0) + (player.sneakBonus?.(game, this, strike.damage) ?? 0); // a paladin's Divine Smite, a rogue's Sneak Attack
        const before = this.health;
        this.hit(game, toPlayer, strike.damage + extra, strike);
        if (this.health < before) player.weaponStruck?.(game, this); // what the weapon does besides damage: fire, ice, lightning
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
    const backingAway = steppedBack || this.retreatTimer > 0;
    // (Not while it's reeling from a hit: hitting a monster stops it hurting you for a moment.)
    if (this.touchDamage && !backingAway && !this.special && this.rest <= 0 && this.downTimer <= 0 && !player.dead && reachable && dist < this.radius + 0.6 && this.contactCooldown <= 0 && this.stunTimer <= 0) {
      const result = player.takeDamage(game, this.power, pos.x, pos.z);
      this.contactCooldown = contactCooldown();
      if (result === 'blocked' && player.shieldTier >= 1) this.bounce(toPlayer); // the Iron Shield pushes back
      else if (this.bitPlayer) {
        if (result === 'hurt') this.bitPlayer(toPlayer);
      } else if (result !== 'ignored') this.startRetreat();
    }

    // Flash white when hit
    this.flashTimer -= dt;
    this.setFlash(this.flashTimer > 0);

    this.animatePose(dt, game);
    // Let walkers turn before stopping. A retreat step lasts one frame even
    // in midair. Keep the momentum of ordinary hops, flight and knockbacks.
    const grounded = !this.flying && !this.aquatic && this.onGround;
    if ((steppedBack || grounded) && this.stunTimer <= 0) this.velocity.x = this.velocity.z = 0;
  }

  animatePose(dt, game) {
    this.animate(dt, game);
    // Crouch before releasing a move. Fall sideways when the player knocks us over.
    if (!this.special && this.downTimer <= 0 && !this.pose.rotation.z && this.pose.scale.y === 1) return;
    const fall = this.downTimer > 0 ? 1 : 0;
    this.pose.rotation.z += (fall * 1.35 - this.pose.rotation.z) * (1 - Math.exp(-16 * dt));
    if (!fall && this.pose.rotation.z < 0.001) this.pose.rotation.z = 0;
    this.pose.position.y = Math.sin(this.pose.rotation.z) * this.radius * 0.6;
    const crouch = this.special && !this.special.released ? this.special.progress : 0;
    const rebound = this.afterglow || this.special?.released ? .11 : 0;
    const target = 1 - crouch * .38 + rebound;
    this.pose.scale.y += (target - this.pose.scale.y) * (1 - Math.exp(-22 * dt));
    if (target === 1 && Math.abs(1 - this.pose.scale.y) < .001) this.pose.scale.y = 1;
  }

  walk(dt, game) {
    const pos = this.object3d.position;
    this.velocity.y -= GRAVITY * dt;
    const nx = pos.x + this.velocity.x * dt * this.speedScale;
    const nz = pos.z + this.velocity.z * dt * this.speedScale;
    // Hills: a half-block step up is fine, a cliff isn't (just like for Bobert).
    if ((nx !== pos.x || nz !== pos.z) && game.isWalkable(nx, nz, this.radius) && game.heightAt(nx, nz) <= pos.y + MONSTER_STEP_UP) {
      pos.x = nx;
      pos.z = nz;
    }
    pos.y += this.velocity.y * dt;
  }

  settleOnGround(game) {
    const pos = this.object3d.position;
    const ground = game.heightAt(pos.x, pos.z);
    const stepDown = this.onGround && this.velocity.y <= 0 && pos.y - ground <= MONSTER_STEP_UP;
    if (pos.y <= ground || stepDown) {
      pos.y = ground;
      if (!this.onGround) this.landed?.();
      this.onGround = true;
      this.velocity.y = 0;
    } else this.onGround = false;
  }

  fly(dt, game = this.game) {
    if (this.stunTimer > 0) this.velocity.multiplyScalar(Math.exp(-3 * dt));
    const pos = this.object3d.position;
    const { x, z } = pos;
    pos.addScaledVector(this.velocity, dt * this.speedScale);
    this.avoid?.keepOutOfTower(pos, x, z);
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
    const push = ALL.shieldKnockback * ALL.knockbackScale;
    this.velocity.set(-toPlayer.x * push, this.aquatic || !push ? 0 : 4, -toPlayer.z * push);
    this.onGround = false;
    this.stunTimer = 0.8;
  }

  setFlash(on) {
    if (on === this.flashing) return;
    this.flashing = on;
    this.body.traverse((o) => {
      if (!o.material?.emissive) return;
      // A jelly's bubbles share a material. Remember its colour once, even
      // when hit in the first frame before any mesh has rendered.
      const m = o.material;
      if (on) {
        m.userData.beforeFlash ??= { color: m.emissive.clone(), intensity: m.emissiveIntensity };
        m.emissive.setHex(0xffffff);
        m.emissiveIntensity = .9;
      } else if (m.userData.beforeFlash) {
        m.emissive.copy(m.userData.beforeFlash.color);
        m.emissiveIntensity = m.userData.beforeFlash.intensity;
        m.userData.beforeFlash = null;
      }
    });
  }

  /**
   * Hurt by the player (a sword, an arrow, a Sky Strike...). toPlayer points from us to them.
   * `how.knockback` is how hard it's pushed away (the "all" monsters' otherKnockback if not given).
   */
  hit(game, toPlayer, damage = HEART, how = {}) {
    if (this.health <= 0) return;
    if (this.outsideArena) {
      game.floatText?.(this.object3d.position.clone().setY(this.object3d.position.y + this.radius * 2), 'Move closer!', 'alert');
      return;
    }
    this.provoked = true;
    const weak = this.weakTo.includes(how.kind) || this.weakTo.includes(how.element);
    const open = !!this.opportunity;
    if (weak && !how.seal) damage += ALL.weakBonus;
    if (open) damage += ALL.openingBonus;
    const heavy = how.finisher || how.kind === 'bash' || how.kind === 'slam' || (open && how.kind === 'kick');
    const topple = this.steadyTimer <= 0 && (how.counter || (heavy && (!this.boss || open)));

    // Bosses stand their ground: a hit only makes them flinch, so you can't keep them stuck.
    const power = (how.knockback ?? ALL.otherKnockback) * (this.boss ? ALL.bossKnockback : 1);
    // Hits arriving together (a Sage's spirit and ice comet, for example)
    // should still do damage without shoving a frozen foe or thawing it.
    const frozen = this.frozenUntil > game.elapsed;
    const knockback = frozen ? 0 : power * ALL.knockbackScale;
    this.health -= damage;
    if (!how.ultimate) game.player.combat.gain(how.finisher || how.counter ? 15 : 8);
    game.guide?.record(this, this.health <= 0);
    this.lastHitAt = game.elapsed;
    const cue = topple && this.health > 0 ? 'Down! ' : '';
    game.floatText?.(this.object3d.position.clone().setY(this.object3d.position.y + this.radius * 2 + 0.8), cue + healthText(damage), cue ? 'perfect' : damage >= 3 * HEART ? 'big' : 'damage');
    if (!frozen) {
      this.flashTimer = 0.15;
      this.stunTimer = this.boss ? ALL.bossStunTime : ALL.stunTime;
    }
    const lift = this.aquatic || !knockback ? 0 : this.flying ? 2 : power > 5 ? 5 : 2.5;
    this.velocity.set(-toPlayer.x * knockback, lift, -toPlayer.z * knockback);
    if (lift) this.onGround = false;
    if (topple && this.health > 0) this.knockDown();
    if (this.downTimer > 0 || this.special || this.rest > 0) this.velocity.set(0, 0, 0);

    this.healthBar.visible = !this.boss; // bosses get the big bar at the top of the screen instead
    this.showHealth();

    const center = this.object3d.position.clone().setY(this.object3d.position.y + this.radius);
    game.particles?.burst(center, { count: 14, colors: this.colors, speed: 6, size: 0.2 });

    if (this.health <= 0) this.defeat(game);
  }

  /** The little health bar over its head shows how much health it has left. */
  showHealth() {
    const fraction = Math.max(0, this.health / this.maxHealth);
    this.healthFill.scale.x = Math.max(0.001, fraction);
    this.healthFill.position.x = (-this.healthFillWidth / 2) * (1 - fraction);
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
    if (this.boss) {
      // A rising crown of sparks stays visible after the debris falls.
      // Use the pooled particles so this leaves no lights or timers behind.
      game.cameraRig?.shake(.24);
      const spark = where.clone();
      const glitter = { count: 2, colors: ['#fff6b4', '#ffbc47', '#ffffff'], speed: 1.3, size: .13, up: 2.4, gravity: -1, life: 1.25 };
      for (let i = 0; i < 12; i++) {
        const angle = i * Math.PI / 6;
        spark.set(where.x + this.radius * Math.cos(angle), where.y + .35, where.z + this.radius * Math.sin(angle));
        game.particles?.burst(spark, glitter);
      }
    }
    game.sound?.play('defeat');
    const player = game.player;
    // A paladin (and some weapons) get a little health back for every monster beaten.
    const blessing = player.healOnDefeat ?? 0;
    if (blessing && !this.noCoins && !player.dead && player.heal(blessing) > 0) game.sound?.play('heart', { volume: 0.7 });
    if (!this.noCoins) player.countSmiteKill?.(game); // a paladin's Divine Smite charges up
    if (this.echo) {
      // No loot, XP, quest watchers or respawns for a practice opponent.
      game.remove(this);
      this.onDefeated?.(where);
      return;
    }
    if (coinsFor(this)) {
      // Barrett's Lucky Tail buff doubles them; Pip's Lucky Crystal adds two more. They pop out
      // and fly to you.
      const coins = coinsFor(this) * (game.player.buffs?.luckyTail ? BUFFS.luckyTail.coins : 1) + (game.player.luckyCrystal ? CRYSTALS.lucky.coins : 0);
      Pickup.coins(game, where.clone().setY(where.y + 0.6), coins);
    }
    // When you're hurt, now and then a little health too.
    if (player.health < player.maxHealth && !this.noCoins && Math.random() < DROPS.healthChance) {
      game.add(new Pickup('health', where.clone().setY(where.y + 0.6), HEART)); // one heart
    }
    // xp, and maybe a new level (see leveling.js).
    const xp = monsterXp(this);
    if (xp > 0) {
      player.addXp(xp);
      game.floatText?.(player.object3d.position.clone().setY(player.object3d.position.y + 2.2), `+${xp} xp`, 'xp');
    }
    // Magic points for the dream abilities: (health + damage, in hearts) / 4, at least 1 (with a magic conduit).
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
