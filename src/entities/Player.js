import { CombatFocus, clearPath } from './CombatFocus.js';
import { battleSong } from './songbook.js';
import { tuneFinisher } from './battleSongs.js';
import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { pushOut, colliderAt } from '../core/collision.js';
import { createCharacter, poseWalk, turnToward, part, disposeModel, mergeParts } from '../models/character.js';
import { createSword, createStaff, createFists, createWraps, createSpellBook, createHat, createShield, createGuard, createWard, createBow, addArmor } from '../models/gear.js';
import { Arrow } from './Arrow.js';
import { Boat } from './Boat.js';
import { shoreDistance } from '../world/terrain.js';
import { MagicBolt } from './MagicBolt.js';
import { Familiar } from './Familiar.js';
import { freezeMonster, burnNearby, chainLightning } from './effects.js';
import { keyName } from '../controls.js';
import { SwordTrail } from './SwordTrail.js';
import { COMBOS, alternate, reaction, chooseMove, weatherBonus, element } from './combat.js';
import { MOVES, poseAt } from './swordMoves.js';
import { HEART, healthText, PLAYER, CLASSES, DEFAULT_CLASS, DAY, BOLT, FORGE, FOOD, BOW, SEA, DREAM, BUFFS, SKY_STRIKE, DODGE, MAGIC, CRYSTALS, SHIELD_BASH } from '../config.js';
import { emptyEffects, resolveEffects, xpForNext, pendingChoice } from '../leveling.js';
import { monsterStats } from '../data/db.js';

const MONSTERS = monsterStats('all'); // knockback numbers ("all" in src/data/monsters.json)

const AURORA = ['#63ffda', '#bc97ff', '#ffcf63', '#ffffff'];
const STEP_SOUNDS = { frost: 'powder', isle: 'leaves', jungle: 'leaves' };
const FOOTPRINTS = {
  frost: ['#e6f8ff', '#9bdcf3', '#ffffff'],
  isle: ['#b96435', '#fec553', '#c04727'],
  fire: ['#524958', '#746a74', '#957770'],
  jungle: ['#328344', '#8bc849', '#886045'],
  dream: ['#ffffff', '#e8d8ff'],
  deep: ['#90dadf', '#cbe7ff', '#e6faff'],
};
const WALK_SPEED = PLAYER.walkSpeed;
const RUN_SPEED = PLAYER.runSpeed;
const SHIELD_SPEED = 3; // you move slowly while holding the wooden shield up
const SWIM_SPEED = 4.5;
const SWIM_FAST = 6.5;
const SWIM_DEPTH = SEA.swimDepth; // swimming happens underwater
const WET_SAND = -1; // one block below the dry beach
const STEP_UP = 0.6; // tallest ledge you can walk up without jumping (stairs are 0.5)
const JUMP_SPEED = 9;
const BOUNCE_SPEED = 20; // off a dream bounce mushroom (about 7 high)
const GRAVITY = 28;
export const PLAYER_RADIUS = 0.4;
const DELAY = 0.18; // wait this long after the opener to change the middle attack
const COMBO_WINDOW = 0.75; // swing again within this many seconds to chain the next move of the combo
const SLASH_ARC = Math.cos(THREE.MathUtils.degToRad(80)); // the slash sweeps 80 degrees to each side
const SPIN_TIME = 0.6; // seconds for one spin attack
const SPIN_CHARGE = 0.5; // hold the swing button this long (after a swing) to charge a spin
const SWORD_REST = Math.PI / 2 - 0.5; // how the sword sits in the hand (see createSword)
const STAFF_REST = 0.35; // a staff is carried nearly upright (see createStaff)
const FOLLOW_THROUGH = 0.25; // seconds the bow stays up after the arrow flies
const AIM_CONE = Math.cos(THREE.MathUtils.degToRad(35)); // arrows lock on to monsters roughly ahead
const HURT_INVULNERABLE = 1.2; // seconds of safety after being hit
const RESPAWN_TIME = 2.5;
const LUNGE_TIME = 0.12; // a swing steps you in toward a monster that's just out of reach
// A musician's tune: how high each note is (1 = the lowest), one note for every cast, round and round.
const TUNE = [1, 1.26, 1.5, 1.26, 1.68, 1.5, 2, 1.5, 1.68, 1.5, 1.26, 1.12];
const BURST_TIME = 0.55; // how long the Star Burst ring takes to spread out

const UP = new THREE.Vector3(0, 1, 0);
const _forward = new THREE.Vector3();
const _pose = {};
const _trailBase = new THREE.Vector3();
const _trailTip = new THREE.Vector3();
const _right = new THREE.Vector3();
const _move = new THREE.Vector3();

/**
 * The player character: walks relative to the camera, jumps, rolls (Shift, and keep holding it to
 * run), swims, swings a sword (Return or click: hold it for a spin, swing in mid-air for a Sky
 * Strike), blocks with a shield (hold J), shoots a bow (K), eats food (F) and uses the Star Burst
 * dream power (L). Has health and coins, and gets back up at the last save crystal (or the
 * village) when knocked out. Controls are ignored while a dialog or menu is open.
 *
 * The class (see CLASSES, and setClass) changes how you fight: a warrior swings a sword, a mage
 * carries a staff and the attack button fires magic bolts instead (the spin and the Sky Strike
 * work the same for both: the masters teach everyone).
 *
 * Gear from the shops: shieldTier (-1 none, 0 wooden, 1 iron), weaponTier, bowTier (-1 none,
 * 0 bow, 1 power bow), armor, food.
 */
export class Player extends Entity {
  constructor({ x = 0, z = 0 } = {}) {
    super();
    this.spawn = new THREE.Vector3(x, 0, z);
    this.model = createCharacter({ adventurer: true });
    this.model.dyeable = true;
    mergeParts(this.model.root, { dyeable: true });
    this.model.armR.rotation.order = 'YXZ'; // so the sword arm can sweep sideways (rotation.y)
    this.model.root.rotation.order = 'YXZ'; // so lying flat to swim works whichever way we face
    // A pivot between the root (which way we face) and the body, for twisting and leaning into
    // sword swings without changing which way we're facing.
    this.pose = new THREE.Group();
    while (this.model.root.children.length) this.pose.add(this.model.root.children[0]);
    this.model.root.add(this.pose);
    this.prone = 0; // 0 = upright, 1 = lying flat on the water doing the front crawl
    this.object3d.add(this.model.root);
    this.object3d.position.copy(this.spawn);

    this.class = DEFAULT_CLASS; // an id from CLASSES (change it with setClass)
    this.subclass = null; // an id from the class's `subclasses`, chosen at the Hall of Paths on Amberfall (setSubclass)
    this.subclassBow = false; // is our bow the one that came with a subclass (a ranger's)?
    this.xp = 0; // xp towards the next level (monsters give it, see Monster.defeat)
    this.level = 1; // see LEVELING in config.js and leveling.js
    this.levelPicks = {}; // level -> 0 or 1: which of the level's two boosts we chose
    this.shownLevel = 1; // the highest level the level-up menu has shown us (not saved)
    this.fx = emptyEffects(); // what our level adds up to (refreshLevelStats)
    this.levelHealth = 0; // the part of maxHealth that came from our level
    this.secondWindTimer = 0; // seconds until a Second Wind ability can save us again
    this.smiteKills = 0; // monsters beaten towards a paladin's next Divine Smite...
    this.smiteReady = false; // ...and whether it's charged: the next sword hit smites
    this.familiars = []; // a summoner's spirits (see updateFamiliars)
    this.tuneStep = 0; // where a musician is in their tune
    this.weapons = new Set(); // ids of the weapons we own (SWORDS and STAFFS), besides the one each class starts with
    this.combos = {}; // weapon id -> custom tap sequence
    this.equipped = {}; // class id -> the id of the weapon in use (see useWeapon)
    this.sword = null; // the weapon in the right hand: a sword, or a mage's staff
    this.equipWeapon();
    this.shieldTier = -1; // bought from the blacksmith (a mage's ward and a monk's guard work the same way)
    this.shield = null;
    this.makeShield();
    this.bowTier = -1;
    this.bow = createBow();
    this.bow.visible = false;
    this.wearBowOnBack();
    this.armor = false;
    this.armorParts = [];
    this.treasures = []; // royal treasures bought at the forge after King Stuart (ids from ROYAL in config.js; they add to this.fx)
    this.food = []; // ids from FOOD.menu, at most FOOD.carry

    this.maxHealth = PLAYER.maxHealth + this.classDef.health;
    this.health = this.maxHealth;
    this.coins = 0;
    this.winstonFreed = false; // let Winston out of his cage in Tulane (after King Stuart)
    this.visitedFrost = this.hasFeather = this.gliding = this.skating = false;
    this.visitedSpring = this.visitedSummer = false;
    this.shownAurora = this.heardProphecy = this.briarAlly = this.solAlly = false;
    this.reforged = this.wardFreed = false;
    this.visitedIsle = false; // sailed to Amberfall with him
    this.heartCrystals = 0; // from Pip's crystal shop: +1 max health each
    this.swiftCrystal = false; // more of Pip's crystals: a little faster on foot...
    this.seaCrystal = false; // ...faster swimming...
    this.luckyCrystal = false; // ...and more coins from every monster
    this.hasConduit = false; // the magic conduit (from the dream shrine) holds magic points...
    this.magic = 0; // ...which you get by defeating monsters, and spend on the Star Burst
    this.buffs = {}; // buff id (see BUFFS) -> seconds left
    this.knowsSkyStrike = false; // Master Oak teaches it: swing in mid-air to dive and slam
    this.knowsPerfectDodge = false; // Master Jackson teaches it: roll through an attack to counter
    this.hasDoubleJump = false; // dream abilities (see DREAM_ABILITIES)
    this.hasDreamDash = false;
    this.hasDreamHeal = false;
    this.skyStriking = false;
    this.usedDoubleJump = false;
    // Rolling (Shift): dodgeTimer > 0 while rolling, then a short cooldown.
    this.dodgeTimer = 0;
    this.dodgeCooldown = 0;
    this.dodgeLength = DODGE.time;
    this.dashHits = new Set(); // monsters a Dream Dash has already hurt
    this.perfectThisRoll = false;
    this.counterTimer = 0; // > 0 after a Perfect Dodge: the next swing is a counter-attack
    this.counterSwing = -1; // the swing that's a counter
    this.running = false;
    this.coyote = 0; // seconds left to jump after leaving the ground
    this.jumpBuffer = 0; // seconds left on a jump pressed in mid-air
    this.burstCooldown = 0;
    this.burstTimer = 0;
    this.shieldHits = 0; // the star shield from a Star Burst
    this.shieldTimer = 0;
    // The star shield's glowing bubble
    this.bubble = new THREE.Mesh(
      new THREE.SphereGeometry(1.3, 16, 12),
      new THREE.MeshBasicMaterial({ color: '#ffe66b', transparent: true, opacity: 0.22, depthWrite: false }),
    );
    this.bubble.position.y = 1;
    this.bubble.visible = false;
    this.object3d.add(this.bubble);
    // The Star Burst's ring of light, spreading out over the ground
    this.burstRing = new THREE.Mesh(
      new THREE.RingGeometry(0.8, 1, 48),
      new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }),
    );
    this.burstRing.rotation.x = -Math.PI / 2;
    this.burstRing.position.y = 0.3;
    this.burstRing.visible = false;
    this.object3d.add(this.burstRing);

    this.velocity = new THREE.Vector3();
    this.onGround = true;
    this.swimming = false;
    this.walkPhase = 0;
    this.swimPhase = 0;
    this.attackTimer = 0;
    this.attackDuration = 1;
    this.move = MOVES[0]; // the sword move we're doing (see swordMoves.js)
    this.comboStep = 0;
    this.onBeat = false;
    this.lastSwingEnd = -99;
    this.queuedSwing = false;
    this.reactionTime = this.volleyTime = this.exposedTime = 0;
    this.swingId = 0;
    this.bookUse = {};
    this.ultimateCharge = 0;
    this.combat = new CombatFocus(this);

    this.drawing = false; // pulling the bowstring back
    this.charge = 0; // seconds the string has been pulled
    this.shootTimer = 0; // > 0 just after an arrow flies
    this.stunTimer = 0;
    this.shielding = false;
    this.invulnerable = 0;
    this.sinceHurt = 999;
    this.regenTimer = 0;
    this.landTimer = 0; // a little squash when landing from a jump
    this.dead = false;
    this.deadTimer = 0;
  }

  onAdd(game) {
    game.player = this;
    this.game = game;
    this.trail = game.add(new SwordTrail());
  }

  /** Everything about our class (see CLASSES in config.js). */
  get classDef() {
    return CLASSES[this.class];
  }

  /** Everything our subclass changes (see `subclasses` in CLASSES), or null before one is chosen. */
  get subclassDef() {
    return this.classDef.subclasses?.[this.subclass] ?? null;
  }

  /** What to call us: the subclass if there is one ("Knight"), otherwise the class ("Warrior"). */
  get className() {
    return (this.subclassDef ?? this.classDef).name;
  }

  /** How hard a sword hit or a magic bolt lands: the weapon, plus what a subclass adds. */
  get attackDamage() {
    return this.damageWith(this.weapon);
  }

  damageWith(w) {
    const rage = this.health <= this.maxHealth / 2 ? this.fx.rage : 0; // a berserker's Battle Rage
    return Math.max(1, w.damage + (w.ultimate && this.reforged ? PLAYER.reforgeDamage : 0) + rage + (this.subclassDef?.damage ?? 0) + this.fx.damage + weatherBonus(w, this));
  }

  /** How fast we swing (or cast): 1 is normal. The weapon and the subclass both count. */
  get attackSpeed() {
    return (this.subclassDef?.swingSpeed ?? 1) * (this.weapon.speed ?? 1) * (1 + this.fx.speed);
  }

  /** How far our attacks reach: the weapon's reach, plus a subclass's (a crane's long kicks). */
  get reach() {
    return this.weapon.reach + (this.subclassDef?.reach ?? 0) + this.fx.reach;
  }

  /** The equipped weapon’s tap sequence, including the finisher. */
  get moves() {
    const id = this.weapon.id;
    return this.combos[id] ?? COMBOS[id];
  }

  /** The gold cue selects the alternate move. Each tap after that carries the tune. */
  get beatRemaining() {
    if (this.move.finisher || this.game.windmill.active || reaction(this) || (this.casts && this.sparkOnly)) return 0;
    if (this.comboStep > 0 && !this.onBeat) return 0;
    const start = this.comboStep ? 0 : DELAY;
    const gap = this.game.elapsed - this.lastSwingEnd;
    return gap < start ? 0 : Math.max(0, (COMBO_WINDOW - gap) / (COMBO_WINDOW - start));
  }

  get followUp() {
    if (this.isAttacking || this.usingBow || this.rolling || this.shielding || this.stunTimer > 0 || this.dead || this.boat) return '';
    const special = reaction(this);
    if (special) return special.name;
    const gap = this.game.elapsed - this.lastSwingEnd;
    if (!this.comboStep && !this.move.finisher && gap >= DELAY && gap < COMBO_WINDOW && (!this.casts || !this.sparkOnly || this.game.windmill.active)) return alternate(this).name;
    if (this.comboStep && this.beatRemaining) {
      return this.comboStep + 1 === this.moves.length - 1 ? battleSong(this.weapon).name : this.moves[this.comboStep + 1].name;
    }
    return this.volleyTime > 0 ? 'Volley' : '';
  }

  /** A teleport, a new loadout or getting hurt ends the combo, including buffered inputs. */
  resetCombat() {
    this.combat.cancelQueue();
    this.tailwind = 0;
    this.attackTimer = this.spinCharge = this.lungeTimer = this.bashTimer = this.dodgeTimer = 0;
    this.dashHits.clear();
    this.bashed?.clear();
    this.counterTimer = this.reactionTime = this.volleyTime = this.exposedTime = 0;
    this.spinning = this.skyStriking = this.queuedSwing = this.shielding = false;
    this.comboStep = 0;
    this.onBeat = false;
    this.lastSwingEnd = this.lastShieldTap = -99;
    this.castTarget = null;
    this.cancelDraw();
    if (this.trail) {
      this.trail.points.length = 0;
      this.trail.mesh.visible = false;
    }
    for (const spirit of this.familiars) spirit.target = null;
  }

  /** How fast health comes back: 1 is normal (a monk's calm mind is quicker, a sage's even more). */
  get regenSpeed() {
    return (this.classDef.regen ?? 1) * (this.subclassDef?.regen ?? 1) * (1 + this.fx.regen);
  }

  /** Extra damage a Perfect Dodge's counter-attack does (a crane's is bigger). */
  get counterBonus() {
    return DODGE.counterBonus + (this.subclassDef?.counter ?? 0) + this.fx.counter;
  }

  /** Health back for every monster beaten (a paladin, and some weapons). */
  get healOnDefeat() {
    return (this.subclassDef?.healOnDefeat ?? 0) + (this.weapon.heal ?? 0) + this.fx.defeatHeal;
  }

  /** The weapon in hand: an entry of SWORDS (or STAFFS, for a mage) in config.js. */
  get weapon() {
    const list = this.classDef.weapons;
    return list.find((w) => w.id === this.equipped[this.class]) ?? list[0];
  }

  /** Where the weapon in hand is in its class's list (0: the one you start with). */
  get weaponTier() {
    return this.classDef.weapons.indexOf(this.weapon);
  }

  /** Do we own this weapon? (Everyone owns the one their class starts with.) */
  ownsWeapon(id) {
    return this.weapons.has(id) || Object.values(CLASSES).some((c) => c.weapons[0].id === id);
  }

  /** Our class's weapons that we own, in the order of its list. */
  get ownedWeapons() {
    return this.classDef.weapons.filter((w) => this.ownsWeapon(w.id));
  }

  /** Get a weapon (by id). It goes straight into our hand, unless `use` is false. */
  giveWeapon(id, { use = true } = {}) {
    this.weapons.add(id);
    if (use) this.useWeapon(id);
  }

  /** Take one of the weapons we own into our hand. False if we can't (not ours, or not for our class). */
  useWeapon(id) {
    if (!this.ownsWeapon(id) || !this.classDef.weapons.some((w) => w.id === id)) return false;
    this.equipped[this.class] = id;
    this.equipWeapon();
    this.resetCombat();
    return true;
  }

  /**
   * Finishing some quests wins a trophy weapon (`trophy` in SWORDS and STAFFS): one for each class,
   * so it's there whichever you play. They go in the weapons bag; nothing changes in your hand.
   */
  winTrophies(game, questId, { quiet = false } = {}) {
    for (const def of Object.values(CLASSES)) {
      for (const w of def.weapons) {
        if (w.trophy !== questId || this.weapons.has(w.id)) continue;
        this.weapons.add(w.id);
        if (quiet || def !== this.classDef) continue;
        const key = keyName(game.input.bindings.weapons?.[0] ?? 'KeyB');
        const message = w.ultimate ? `Ultimate weapon unlocked! Find the ${w.name} in your bag.`
          : `You won the ${w.name}! Press ${key} to open your weapons bag and use it.`;
        game.questLog?.toast(message, { icon: w.icon, seconds: 7 });
      }
    }
  }

  /** Does the attack button fire magic bolts (instead of swinging a sword)? */
  get casts() {
    return this.classDef.attack === 'bolt';
  }

  /**
   * Become a class from CLASSES ('warrior', 'mage'...): the weapon in hand, the hat, max health
   * and what the attack button does all change. Picked when a new adventure starts.
   */
  setClass(id) {
    if (!CLASSES[id]) id = DEFAULT_CLASS;
    if (id !== this.class) this.setSubclass(null); // a subclass belongs to its class
    const missing = this.maxHealth - this.health;
    this.maxHealth += CLASSES[id].health - this.classDef.health;
    this.health = Math.max(Math.min(HEART, this.health), this.maxHealth - missing); // (never knocked out by it, never healed by it)
    this.class = id;
    this.showArmor();
    this.refreshLevelStats(); // (a royal treasure only works for the class it was made for)
    this.resetCombat();
    this.move = this.moves[0];
    this.equipWeapon();
    this.makeShield();
    // Bows are kept (a warrior's Power Bow is still there if you come back), but only a class that uses one can.
    if (!this.classDef.bow) this.cancelDraw();
    this.bow.visible = this.hasBow;
    if (this.hasBow && this.bowTier >= 1) this.upgradeBow();
    this.wearHat();
    this.game?.onClassChange?.(); // the right shopkeeper at the forge (see main.js)
  }

  /**
   * Choose a subclass of our class (an id from its `subclasses`, like 'knight'), or null for none.
   * Chosen at the Hall of Paths on Amberfall; you can go back and change it.
   */
  setSubclass(id) {
    if (!this.classDef.subclasses?.[id]) id = null;
    const missing = this.maxHealth - this.health;
    this.maxHealth -= this.subclassDef?.health ?? 0;
    // A bow that came with the old subclass goes back (unless it's been made into a power bow since).
    if (this.subclassBow && this.bowTier === 0) {
      this.cancelDraw();
      this.bowTier = -1;
      this.bow.visible = false;
    }
    this.subclassBow = false;
    if (id !== this.subclass) {
      this.smiteKills = 0; // (a Divine Smite belongs to the path it was charged on)
      this.smiteReady = false;
    }
    this.subclass = id;
    this.maxHealth += this.subclassDef?.health ?? 0;
    this.health = Math.max(Math.min(HEART, this.health), this.maxHealth - missing); // (never knocked out by it, never healed by it)
    if (this.subclassDef?.bow?.free && this.bowTier < 0) {
      this.giveBow(); // a ranger's path comes with a bow
      this.subclassBow = this.bowTier === 0;
    }
    this.resetCombat();
    this.wearHat();
    this.refreshLevelStats(); // the choices we've made at each level mean different things on a different path
  }

  // ---- Levels (see leveling.js) ----

  /** xp we need to get to the next level. */
  get xpToNext() {
    return xpForNext(this.level);
  }

  /** The next level whose choice we haven't made yet (the level-up menu asks us), or null. */
  get pendingLevel() {
    return pendingChoice(this);
  }

  /** Get some xp (from a monster). Enough of it is a new level. Returns how many levels that was. */
  addXp(amount) {
    if (amount <= 0 || !Number.isFinite(amount)) return 0;
    this.xp += amount;
    let gained = 0;
    while (this.xp >= xpForNext(this.level)) {
      this.xp -= xpForNext(this.level);
      this.level++;
      gained++;
    }
    if (gained) {
      this.refreshLevelStats();
      this.game?.levelUp?.reached(this);
    }
    return gained;
  }

  /** Choose the first (0) or second (1) boost of a level. */
  chooseBoost(level, slot) {
    this.levelPicks[level] = slot;
    this.refreshLevelStats();
  }

  /**
   * Add up everything our level gives us (this.fx), and change max health to match: we get the
   * health when we gain it, and just lose the extra space if it goes away (a different subclass).
   */
  refreshLevelStats() {
    this.fx = resolveEffects(this);
    const change = this.fx.health - this.levelHealth;
    this.levelHealth = this.fx.health;
    this.maxHealth += change;
    this.health = Math.min(this.maxHealth, Math.max(Math.min(HEART, this.health), this.health + Math.max(0, change)));
  }

  /** A critical hit does double damage. Rolled once for every swing or cast (see fx.crit). */
  get critSwing() {
    if (this.critRolledFor !== this.swingId) {
      this.critRolledFor = this.swingId;
      this.critNow = this.fx.crit > 0 && Math.random() < this.fx.crit;
    }
    return this.critNow;
  }

  /**
   * A paladin's Divine Smite: { every, damage, byHits } (the subclass's, plus our level's), or null for anyone else.
   * It charges up as you beat monsters, until the level 5 ability: from then on every `every`-th attack that lands
   * is a smite (byHits).
   */
  get smite() {
    const s = this.subclassDef?.smite;
    if (!s) return null;
    if (this.fx.smiteHits > 0) return { every: Math.max(2, this.fx.smiteHits - this.fx.smiteFaster), damage: this.fx.smiteBonus + this.fx.smiteDamage, byHits: true };
    return { every: Math.max(2, s.every - this.fx.smiteFaster), damage: s.damage + this.fx.smiteDamage };
  }

  /** A monster was beaten: a paladin gets a step closer to the next smite. A charged smite doesn't stack, so nothing counts while one is waiting. */
  countSmiteKill(game) {
    const smite = this.smite;
    if (!smite || smite.byHits || this.smiteReady) return;
    if (++this.smiteKills < smite.every) return;
    this.smiteKills = 0;
    this.smiteReady = true;
    const pos = this.object3d.position;
    game.floatText?.(pos.clone().setY(pos.y + 2.4), 'Smite ready!', 'perfect');
    game.particles?.burst(pos.clone().setY(pos.y + 1.2), { count: 24, colors: ['#ffe066', '#ffffff'], speed: 4, size: 0.14, life: 0.7, gravity: -2 });
    game.sound?.play('charged');
  }

  /**
   * One of our attacks (a sword swing, an arrow, a Sky Strike: `attack` tells them apart) hit `monster`: if a smite
   * is charged, it goes off: returns the extra damage (and uses it up). One smite an attack, even if it hits lots
   * of monsters.
   */
  useSmite(game, monster, attack = this.swingId) {
    const smite = this.smite;
    if (!smite || monster.outsideArena || monster.sealBound) return 0;
    // (From level 5: each attack that lands counts once, however many monsters it hits; the 10th smites.)
    if (smite.byHits && this.smiteCountedSwing !== attack) {
      this.smiteCountedSwing = attack;
      if (++this.smiteKills >= smite.every) {
        this.smiteKills = 0;
        this.smiteReady = true;
      }
    }
    if (!this.smiteReady) return 0;
    this.smiteReady = false;
    const mp = monster.object3d.position;
    game.floatText?.(new THREE.Vector3(mp.x, mp.y + monster.radius * 2 + 1.6, mp.z), 'Divine Smite!', 'level');
    // A pillar of golden light comes down on it.
    for (let i = 0; i < 6; i++) game.particles?.burst(new THREE.Vector3(mp.x, mp.y + 0.4 + i * 0.7, mp.z), { count: 8, colors: ['#ffe066', '#fff6c2', '#ffffff'], speed: 2.5, size: 0.2, life: 0.6, gravity: 0 });
    game.sound?.play('magic');
    game.cameraRig?.shake(0.25);
    return smite.damage;
  }

  /**
   * A rogue's Sneak Attack: hitting a monster that hasn't noticed us (it isn't chasing us, and it
   * hasn't been hit lately) does double damage. Returns the extra damage for a hit of `damage`.
   */
  sneakBonus(game, monster, damage) {
    if (!(this.fx.sneak > 0) || monster.boss || monster.aggro || monster.awake) return 0; // (a boss is never caught off guard)
    if (game.elapsed - (monster.lastHitAt ?? -99) < 10) return 0;
    const mp = monster.object3d.position;
    game.floatText?.(new THREE.Vector3(mp.x, mp.y + monster.radius * 2 + 1.6, mp.z), 'Sneak attack!', 'perfect');
    game.particles?.burst(mp.clone().setY(mp.y + monster.radius), { count: 14, colors: ['#b98cff', '#2b1d3d', '#ffffff'], speed: 4, size: 0.14, life: 0.5 });
    return damage;
  }

  /** How near a monster has to be to notice us: a rogue with Sneak Attack is much harder to spot (unless running). */
  noticeScale() {
    return this.fx.sneak > 0 && !this.running ? 1 - this.fx.sneak : 1;
  }

  /** A summoner's spirits: how many, how hard they zap and how often (the subclass's, plus our level's), or null for anyone else. */
  get summon() {
    const s = this.subclassDef?.summon;
    if (!s) return null;
    return { ...s, count: s.count + this.fx.spirits, damage: s.damage + this.fx.spiritDamage, every: s.every / (1 + this.fx.spiritSpeed) };
  }

  /** A summoner's spirits: make sure there are as many as we should have (none, for anyone else). */
  updateFamiliars(game) {
    const want = this.summon?.count ?? 0;
    if (this.familiars.length === want) return;
    // (Start them all again, so they spread themselves out round us evenly.)
    while (this.familiars.length) game.remove(this.familiars.pop());
    while (this.familiars.length < want) this.familiars.push(game.add(new Familiar(this, this.familiars.length, want)));
  }

  /**
   * Put on the hat of our subclass (or our class), if it has one. At the end of the story the
   * crown replaces a class's hat; a subclass's hat (chosen after that) goes on instead of the crown.
   */
  wearHat() {
    if (this.hat) {
      this.model.head.remove(this.hat);
      disposeModel(this.hat);
    }
    const overCrown = !!this.subclassDef?.hat;
    const kind = this.subclassDef?.hat ?? this.classDef.hat;
    this.hat = kind ? createHat(kind) : null;
    if (this.hat) {
      mergeParts(this.hat);
      this.model.head.add(this.hat);
      this.hat.visible = !this.crown || overCrown;
    }
    if (this.crown) this.crown.visible = !overCrown;
  }

  /** Put the weapon we're using (see `weapon`) in the right hand. */
  equipWeapon() {
    if (this.sword) {
      this.model.handR.remove(this.sword);
      disposeModel(this.sword);
    }
    const fists = this.classDef.attack === 'fists';
    this.sword = this.casts ? createStaff(this.weapon.look) : fists ? createFists(this.weapon.look) : createSword(this.weapon.look);
    this.weaponRest = this.casts ? STAFF_REST : fists ? 0 : SWORD_REST;
    mergeParts(this.sword);
    this.model.handR.add(this.sword);
    // What goes with it: a monk's other hand is wrapped too, and a mage wears the book on the belt.
    if (this.extraGear) {
      this.extraGear.parent?.remove(this.extraGear);
      disposeModel(this.extraGear);
      this.extraGear = null;
    }
    if (fists) {
      this.extraGear = createWraps(this.weapon.look);
      this.model.handL.add(this.extraGear);
    } else if (this.casts) {
      this.extraGear = createSpellBook(this.weapon.cover, this.weapon.look?.gem ?? '#ffe66b');
      this.extraGear.position.set(0.37, 0.86, 0.04);
      this.pose.add(this.extraGear);
    }
    if (this.extraGear) mergeParts(this.extraGear);
  }

  get hasShield() {
    return this.shieldTier >= 0;
  }

  get hasBow() {
    return this.bowTier >= 0 && !!this.classDef.bow;
  }

  /** True in the middle of a roll (or a Dream Dash). */
  get rolling() {
    return this.dodgeTimer > 0;
  }

  get arrowBonus() {
    return (this.subclassDef?.bow?.damage ?? 0) + this.fx.arrow;
  }

  get maxArrowDamage() {
    return (this.bowTier < 1 ? BOW.damage : Math.max(BOW.damage, BOW.maxDamage)) + this.arrowBonus;
  }

  /** Damage the arrow would do if it flew right now. The power bow hits harder the longer you charge. */
  get arrowDamage() {
    if (this.bowTier < 1) return this.maxArrowDamage;
    const charged = Math.max(0, this.charge - this.drawTime);
    return Math.min(BOW.damage + HEART * Math.floor(charged / BOW.secondsPerDamage) + this.arrowBonus, this.maxArrowDamage);
  }

  /** Seconds to pull the bowstring back before the arrow flies (a ranger is quicker). */
  get drawTime() {
    return BOW.drawTime / ((this.subclassDef?.bow?.drawSpeed ?? 1) * (1 + this.fx.draw));
  }

  /** How far through the current swing we are, 0..1. */
  get swingProgress() {
    return 1 - this.attackTimer / this.attackDuration;
  }

  /** True during a sword swing. */
  get isAttacking() {
    return this.attackTimer > 0;
  }

  /** True while the blade is in the part of the swing that can hit (you can't roll out of that). */
  get inStrike() {
    if (!this.isAttacking) return false;
    if (this.spinning) return true;
    if (!this.move.strike) return false; // casting a bolt: roll whenever you like
    const t = this.swingProgress;
    return t >= this.move.strike[0] * 0.6 && t <= this.move.strike[1];
  }

  /**
   * While the blade is sweeping round: { id, damage, counter, knockback }, otherwise null.
   * The first hits of the combo barely push (so the next one reaches); the finisher and the spin launch.
   * `id` changes every swing, so enemies can make sure each swing only hits them once.
   * Use slashReaches(monster) to see if the slash hits a particular monster.
   */
  get strike() {
    // The dive's overhead swing is a pose. skyStrikeLand already hit the
    // whole landing circle and counted this attack for Divine Smite.
    if (!this.isAttacking || (!this.spinning && this.move.kind === 'slam')) return null;
    const counter = this.counterSwing === this.swingId;
    const bonus = counter ? this.counterBonus : 0;
    const crit = this.critSwing ? 2 : 1;
    if (!this.spinning && !this.move.strike) return null; // casting: the bolt does the hitting
    const magic = element(this.weapon, this.subclass);
    if (this.spinning) return { id: this.swingId, kind: 'spin', element: magic, damage: (this.attackDamage + HEART + bonus) * crit, counter, knockback: MONSTERS.spinKnockback };
    const t = this.swingProgress;
    if (t < this.move.strike[0] || t > this.move.strike[1]) return null;
    const knockback = Math.min(18, (this.move.finisher || counter ? MONSTERS.finisherKnockback : MONSTERS.swingKnockback) * (this.weapon.knockback ?? 1)); // a club or a hammer sends them flying
    return {
      id: this.swingId, kind: this.move.kind, element: magic, finisher: this.move.finisher,
      damage: Math.max(1, this.attackDamage + bonus + (this.move.bonus ?? 0)) * crit, counter, knockback,
    };
  }

  /** Is this monster inside the sideways sweep of the sword (a wide arc in front of us)? */
  slashReaches(monster) {
    const pos = this.object3d.position;
    const m = monster.object3d.position;
    const dx = m.x - pos.x;
    const dz = m.z - pos.z;
    const dist = Math.hypot(dx, dz);
    const reach = this.reach + 0.9 + (this.spinning ? 1 : this.move.extend ?? 0);
    if (dist - monster.radius > reach) return false;
    if (Math.abs(m.y - (pos.y + 1)) > monster.radius + (monster.flying ? 1.6 : 2.5)) return false;
    if (dist < monster.radius + 0.4 || this.spinning) return true; // right on top of us, or spinning all the way round
    const facing = this.model.root.rotation.y;
    const arc = this.move.arc;
    if (arc === 180) return true;
    return (dx * Math.sin(facing) + dz * Math.cos(facing)) / dist >= (arc ? Math.cos(THREE.MathUtils.degToRad(arc)) : SLASH_ARC);
  }

  /** The ending: a gold circlet, for Bobert of Tulane. */
  wearCrown() {
    if (this.crown) return;
    this.crowned = true;
    this.crown = part(this.model.head, [0.66, 0.12, 0.66], '#ffcf3f', [0, 0.7, 0]);
    part(this.crown, [0.12, 0.12, 0.06], '#3fd0ff', [0, 0.02, 0.34]);
    this.wearHat(); // the crown goes where a class's hat was (a subclass's hat stays on)
  }

  /** A heart crystal from Pip: one more health to your max. */
  addHeartCrystal() {
    this.heartCrystals++;
    this.maxHealth += CRYSTALS.heart.health;
    this.health = Math.min(this.maxHealth, this.health + CRYSTALS.heart.health);
  }

  /** Magic points (only if you have a magic conduit to hold them). */
  addMagic(amount) {
    if (!this.hasConduit) return;
    this.magic = Math.min(MAGIC.max, this.magic + amount);
  }

  addCoins(amount) {
    this.coins += amount;
    if (amount > 0) this.game?.sound?.play('coin');
  }

  /** Health back (from a pickup, food or a Dream Heal), with a little sparkle. */
  heal(amount) {
    const healed = Math.min(amount, this.maxHealth - this.health);
    this.health += healed;
    if (healed > 0) {
      this.game?.particles?.burst(this.object3d.position.clone().setY(this.object3d.position.y + 1.6), {
        count: 12,
        colors: ['#ff4d6d', '#ff8fab', '#ffffff'],
        speed: 2.5,
        size: 0.12,
        gravity: -3,
      });
      this.game?.statusBar?.healed();
    }
    return healed;
  }

  // ---- Gear from the shops ----

  giveShield() {
    this.shieldTier = Math.max(this.shieldTier, 0);
    this.shield.visible = true;
  }

  /** The Iron Shield: walk at full speed while blocking, and bounce monsters away. */
  upgradeShield() {
    this.shieldTier = 1;
    this.makeShield();
  }

  /** The shield in the left hand, for our class: a shield, a mage's magic ward or a monk's arm guards. */
  makeShield() {
    if (this.shield) {
      this.model.handL.remove(this.shield);
      disposeModel(this.shield);
    }
    const tier = Math.max(0, this.shieldTier);
    this.shield = this.casts ? createWard(tier) : this.classDef.attack === 'fists' ? createGuard(tier) : createShield(tier);
    mergeParts(this.shield);
    this.shield.visible = this.hasShield;
    this.model.handL.add(this.shield);
  }

  /** The class's classic upgrade from the big forge: the Knight's Sword, or the Wizard's Staff. */
  upgradeWeapon() {
    this.giveWeapon(this.classDef.weapons[1].id);
  }

  giveBow() {
    if (!this.classDef.bow) return; // not every class uses one
    this.bowTier = Math.max(this.bowTier, 0);
    this.bow.visible = true;
  }

  /** The power bow: hold the bow key to charge up a stronger arrow. */
  upgradeBow() {
    if (!this.classDef.bow) return;
    this.bowTier = 1;
    if (this.bowPowered) return; // (already looks like a power bow)
    this.bowPowered = true;
    this.bow.scale.setScalar(1.25);
    this.bow.traverse((o) => o.material?.color.set?.(o.material.color.getHex() === 0xf4ecd8 ? '#ffe08a' : '#5e2b8a'));
    mergeParts(this.bow);
  }

  get usingBow() {
    return this.drawing || this.shootTimer > 0;
  }

  giveArmor() {
    if (this.armor) return;
    this.armor = true;
    this.maxHealth += FORGE.armorHearts;
    this.health = this.maxHealth;
    this.showArmor();
  }

  // The health bonus stays with Bobert. Only warriors wear the steel plates.
  showArmor() {
    if (!this.armor) return;
    const steel = this.classDef.attack === 'sword';
    if (steel && !this.armorParts.length) this.armorParts = addArmor({ ...this.model, root: this.pose });
    for (const plate of this.armorParts) plate.visible = steel;
  }

  /** A royal treasure from the forge (after King Stuart): it adds its numbers to ours for good. */
  giveTreasure(id) {
    if (this.treasures.includes(id)) return;
    this.treasures.push(id);
    this.refreshLevelStats();
    this.health = this.maxHealth;
  }

  /** Returns false if your bag is already full. */
  addFood(id) {
    if (this.food.length >= FOOD.carry) return false;
    this.food.push(id);
    return true;
  }

  /**
   * Eat the food that best fits: the smallest snack that fills you up (or the biggest you have).
   * Returns { item, healed } (or null if you're not hurt).
   */
  eat(game) {
    const missing = this.maxHealth - this.health;
    if (missing <= 0) return null;
    // (In whole hearts: a third or two still missing after a snack comes back by itself soon.)
    const hearts = Math.max(HEART, Math.floor(missing / HEART) * HEART);
    const items = this.food.map((id) => FOOD.menu.find((f) => f.id === id)).filter(Boolean);
    const fits = items.filter((f) => f.heals >= hearts).sort((a, b) => a.heals - b.heals)[0];
    const item = fits ?? [...items].sort((a, b) => b.heals - a.heals)[0];
    if (!item) return null;
    this.food.splice(this.food.indexOf(item.id), 1);
    const healed = this.heal(item.heals);
    game.particles?.burst(this.object3d.position.clone().setY(this.object3d.position.y + 1.8), {
      count: 16,
      colors: ['#ff4d6d', '#ff8fab', '#ffffff'],
      speed: 3,
      size: 0.14,
      gravity: -2,
    });
    return { item, healed };
  }

  // ---- Getting hurt ----

  /** Bounce the player away in direction (dx, dz). */
  knockback(dx, dz, power = MONSTERS.hurtKnockback) {
    power *= MONSTERS.knockbackScale;
    this.velocity.set(dx * power, this.swimming || !power ? 0 : 6, dz * power);
    if (power) this.onGround = false;
    this.stunTimer = 0.4;
  }

  /**
   * Something hit us from (fromX, fromZ). A roll dodges it, and the shield or a star shield block it.
   * `hazard`: the ground itself (lava), which you can't roll past.
   * Returns 'blocked', 'hurt', 'dodged' or 'ignored' (already hurt recently, or knocked out).
   */
  takeDamage(game, amount, fromX, fromZ, { hazard = false, guard = null } = {}) {
    if (this.dead || this.godMode) return 'ignored'; // godMode: debug menu cheat
    if (this.rolling && !hazard) {
      // Rolled right through it! With Master Jackson's lesson, that's a Perfect Dodge.
      if (this.knowsPerfectDodge && !this.perfectThisRoll) this.perfectDodge(game);
      return 'dodged';
    }
    if (this.invulnerable > 0) return 'ignored';
    if (this.bashTimer > 0 && !hazard) return 'blocked'; // charging behind the shield (Shield Bash): nothing gets through
    const pos = this.object3d.position;
    // Shadow Step and Wing Dance: some hits just miss.
    if (!hazard && this.fx.evade > 0 && Math.random() < this.fx.evade) {
      this.invulnerable = 0.3;
      game.floatText?.(pos.clone().setY(pos.y + 2.4), 'Missed!', 'perfect');
      game.particles?.burst(pos.clone().setY(pos.y + 1), { count: 10, colors: ['#ffffff', '#b98cff'], speed: 4, size: 0.1, life: 0.4 });
      return 'dodged';
    }
    let dx = pos.x - fromX;
    let dz = pos.z - fromZ;
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;

    if (this.shieldHits > 0 && !hazard) {
      // The star shield soaks up the hit.
      this.shieldHits--;
      this.invulnerable = 0.5;
      game.particles?.burst(pos.clone().setY(pos.y + 1), { count: 18, colors: ['#ffe66b', '#ffffff'], speed: 5, size: 0.12, life: 0.5 });
      if (this.shieldHits === 0) this.endStarShield();
      game.sound?.play('block');
      return 'blocked';
    }

    // The shield only blocks what comes from in front (a knight's blocks from every side).
    const facing = this.model.root.rotation.y;
    const fromFront = -dx * Math.sin(facing) - dz * Math.cos(facing) > -0.2;
    if (this.shielding && (fromFront || this.subclassDef?.blockAllSides) && !hazard) {
      if (this.subclass === 'knight' || this.subclass === 'turtle') this.reactionTime = 1.5;
      this.knockback(dx, dz, this.shieldTier >= 1 ? 2 : 4);
      this.invulnerable = 0.4;
      game.particles?.burst(pos.clone().add(new THREE.Vector3(-dx * 0.6, 1.2, -dz * 0.6)), {
        count: 10,
        colors: ['#ffffff', '#ffe08a', '#bfe6ff'],
        speed: 4,
        size: 0.1,
        life: 0.4,
      });
      game.cameraRig?.shake(0.12);
      game.sound?.play('block');
      return 'blocked';
    }

    // Ward's star covers the next cut that gets past ordinary defenses.
    if (!hazard && guard?.spareCut?.(this)) return 'blocked';

    // Tough Scales and the guard boosts take off whole hearts, but never below one heart (a smaller hit stays as it is).
    if (this.buffs.toughScales) amount = Math.min(amount, Math.max(HEART, amount - HEART));
    if (this.fx.guard > 0) amount = Math.min(amount, Math.max(HEART, amount - this.fx.guard)); // Iron Skin, Hard Shell, Frost Armor
    if (!hazard && this.exposedTime > 0) {
      amount++;
      game.floatText?.(pos.clone().setY(pos.y + 2.4), 'Off balance!', 'alert');
    }
    // Last Stand, Divine Shield and Solid as a Rock: the hit that would knock us out leaves us on 1 health, once in a while.
    if (amount >= this.health && this.fx.secondWind > 0 && this.secondWindTimer <= 0) {
      amount = Math.max(0, this.health - HEART); // (leaves us on one heart)
      this.secondWindTimer = this.fx.secondWind;
      game.floatText?.(pos.clone().setY(pos.y + 2.4), 'Second wind!', 'perfect');
      game.particles?.burst(pos.clone().setY(pos.y + 1), { count: 24, colors: ['#ffe66b', '#ffffff', '#7af0ff'], speed: 5, size: 0.14, life: 0.7 });
      game.sound?.play('magic');
    }
    this.health = Math.max(0, this.health - amount);
    this.invulnerable = HURT_INVULNERABLE;
    this.sinceHurt = 0;
    this.knockback(dx, dz, MONSTERS.hurtKnockback);
    this.resetCombat();
    game.hitStop?.(0.08);
    game.cameraRig?.shake(0.35);
    game.statusBar?.hurt();
    game.sound?.play('hurt');
    if (game.arena?.round) game.arena.hurt();
    else {
      if (this.health === 0) game.fair.rescue();
      if (this.health === 0) this.knockOut(game);
    }
    return 'hurt';
  }

  /** Rolled through an attack at the last moment: time slows down, and the next swing is a counter. */
  perfectDodge(game) {
    this.combat.gain(24);
    this.perfectThisRoll = true;
    this.counterTimer = DODGE.counterTime;
    this.invulnerable = Math.max(this.invulnerable, 0.4);
    game.slowMo?.(DODGE.slowMo, DODGE.slowMoScale);
    game.floatText?.(this.object3d.position.clone().setY(this.object3d.position.y + 2.4), 'Perfect!', 'perfect');
    game.particles?.burst(this.object3d.position.clone().setY(this.object3d.position.y + 1), { count: 20, colors: ['#ffffff', '#7af0ff', '#ffe66b'], speed: 5, size: 0.12, life: 0.5 });
    game.sound?.play('magic');
  }

  knockOut(game) {
    this.resetCombat();
    this.dead = true;
    this.deadTimer = RESPAWN_TIME;
    this.attackTimer = 0;
    this.dodgeTimer = 0;
    this.drawing = false;
    this.shootTimer = 0;
    this.counterTimer = 0;
    this.endStarShield();
    this.wearBowOnBack();
    game.statusBar?.showDefeated(true, game.crystals.anchorName);
  }

  respawn(game) {
    this.dead = false;
    this.swimming = false;
    this.boat = null;
    this.health = this.maxHealth;
    this.model.root.rotation.x = 0;
    this.model.root.position.set(0, 0, 0);
    this.invulnerable = 2;
    // A knockout crosses worlds too. Clear airborne moves, targets and
    // camera state just as we do for a trip through a portal.
    const { x, y, z } = this.spawn;
    game.teleport(x, z, { y });
    game.crystals.anchorPoint?.resumeAt(this.spawn);
    game.statusBar?.showDefeated(false);
  }

  // ---- Moving around ----

  /** Can we move our feet to (x, z)? Handles the sea, the dock, ledges and stairs. */
  canMoveTo(game, x, z) {
    const pos = this.object3d.position;
    if (this.swimming) {
      // Climb out wherever there's low land (a beach, the dock).
      if (game.isWalkable(x, z)) return game.heightAt(x, z) <= SEA.level + 1.5;
      return Boat.inSea(game, x, z);
    }
    if (game.towerIsland?.railingBlocks(pos, x, z)) return false;
    if (game.isWalkable(x, z)) return game.heightAt(x, z) <= pos.y + STEP_UP;
    // You get into the sea off the dock (or off the shore of an island out at sea). Once Captain
    // Finn has shown you how, you can wade in from any beach of the home island too.
    if (game.dock?.isInside(pos.x, pos.z)) return true;
    if (this.canSwimFromBeach && game.terrain.isInside(pos.x, pos.z) && Math.hypot(x, z) < SEA.radius) return true;
    // A jump from a beach still starts at sea level. Check the sand under
    // Bobert instead of blocking him halfway through his jump.
    return game.lands.some((land) => land.swimFromShore && land.isInside(pos.x, pos.z) && land.heightAt(pos.x, pos.z) < 0.5);
  }

  update(dt, game) {
    const { input, camera } = game;
    const pos = this.object3d.position;
    this.updateFamiliars(game);
    this.combat.update(dt, game);
    this.stunTimer = Math.max(0, this.stunTimer - dt);
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.sinceHurt += dt;
    if (!game.isUiOpen()) this.secondWindTimer = Math.max(0, this.secondWindTimer - dt);

    if (this.dead) {
      this.deadTimer -= dt;
      this.model.root.rotation.x = THREE.MathUtils.lerp(this.model.root.rotation.x, -Math.PI / 2, 1 - Math.exp(-8 * dt));
      this.model.root.visible = true;
      const floor = this.swimming ? pos.y - 1 : game.heightAt(pos.x, pos.z);
      pos.y = Math.max(floor, pos.y - 8 * dt); // drop to the ground (or float)
      if (this.deadTimer <= 0) this.respawn(game);
      return;
    }

    // Health slowly comes back when you stay out of trouble (not while the game is paused, or in a menu).
    const paused = game.uiWasOpen || game.isUiOpen();
    if (this.health < this.maxHealth && this.sinceHurt > PLAYER.regenDelay) {
      if (!paused) this.regenTimer += dt;
      if (this.regenTimer >= PLAYER.regenInterval / this.regenSpeed) {
        this.regenTimer = 0;
        this.heal(1); // a third of a heart
      }
    } else {
      this.regenTimer = 0;
    }
    // A mage's magic slowly comes back by itself (once there's a conduit to hold it).
    if (!paused) {
      if (this.hasConduit && this.classDef.magicRegen) this.magic = Math.min(MAGIC.max, this.magic + this.classDef.magicRegen * dt);
    }

    if (paused) {
      if (this.isAttacking || this.usingBow || this.queuedSwing || this.spinCharge || this.bashTimer) this.resetCombat();
      this.lastSwingEnd = -99;
    } else {
      this.exposedTime = Math.max(0, this.exposedTime - dt);
      this.reactionTime = Math.max(0, this.reactionTime - dt);
      if (!this.drawing) this.volleyTime = Math.max(0, this.volleyTime - dt);
    }
    const controls = !paused && this.stunTimer === 0;
    this.shielding = controls && this.hasShield && !this.swimming && !this.boat && !this.usingBow && !this.rolling && input.held('shield');
    this.updateShieldBash(dt, game, controls && input.hit('shield'));
    if (this.bashTimer > 0) this.shielding = true; // (the shield stays up all through a bash)

    // Camera-relative movement on the ground plane.
    camera.getWorldDirection(_forward);
    _forward.y = 0;
    _forward.normalize();
    _right.set(-_forward.z, 0, _forward.x);

    _move.set(0, 0, 0);
    if (controls) {
      const f = input.axisOf('back', 'forward');
      const r = input.axisOf('left', 'right');
      _move.addScaledVector(_forward, f).addScaledVector(_right, r);
      if (_move.lengthSq() > 0) _move.normalize();
    }
    const moving = _move.lengthSq() > 0;

    // Shift: roll, and keep holding it to run. (Running stops when you let go or stop moving.)
    const rollHeld = controls && input.held('dodge');
    if (!rollHeld || !moving) this.running = false;
    if (this.boat) {
      // Sailing: the boat goes where you steer, and you sit in it.
      if (!paused) this.updateAbilities(dt, game);
      const seat = this.boat.drive(dt, game, _move, rollHeld);
      pos.copy(seat);
      this.velocity.set(0, 0, 0);
      this.onGround = true;
      this.model.root.rotation.y = this.boat.heading;
      this.animateSailing(game);
      return;
    }
    if (controls) this.combat.dodge(dt, game, _move);
    if (rollHeld && moving && !this.rolling && this.onGround) this.running = true;

    let speed = this.running ? RUN_SPEED : WALK_SPEED;
    if (this.swimming) speed = rollHeld ? SWIM_FAST : SWIM_SPEED;
    if (this.shielding) speed = this.shieldTier >= 1 ? WALK_SPEED : SHIELD_SPEED;
    if (this.drawing) speed = Math.min(speed, SHIELD_SPEED); // steady while aiming
    if (this.isAttacking && !this.spinning && this.onGround && this.subclass !== 'berserker') speed *= PLAYER.swingSlowdown; // plant your feet to swing
    if (this.swimming && this.buffs.fastFins) speed *= BUFFS.fastFins.swim;
    if (this.swimming && this.seaCrystal) speed *= CRYSTALS.sea.swim;
    if (this.swimming && !this.isAttacking && !this.drawing) speed *= game.seaWays?.speed ?? 1;
    if (this.running && !this.swimming && !this.isAttacking && !this.shielding && !this.drawing && this.tailwind > 0) speed *= 1.45;
    if (!this.swimming && this.swiftCrystal) speed *= CRYSTALS.swift.speed;
    if (!this.swimming) speed *= 1 + this.fx.move; // Fleet feet, from levelling up
    if (!this.swimming && this.buffs.quickFeet) speed *= BUFFS.quickFeet.speed;
    if (game.windRoad.boost > 0 && !this.isAttacking && !this.shielding && !this.drawing && !this.swimming) speed *= 1.7;
    // Walk normally to line up interactions. Running carves a much faster arc
    // across the lake. Releasing run, blocking or changing surface brakes the slide.
    const skating = this.running && !this.rolling && !this.isAttacking && !this.drawing && !this.shielding
      && this.onGround && game.frost.onIce(pos.x, pos.z);
    this.skating = skating;
    if (skating) {
      speed *= 1.65;
      this.skateTrail = (this.skateTrail ?? 0) - dt;
      if (this.skateTrail <= 0) {
        game.particles.burst(pos, { count: 3, speed: 1.6, size: .075, life: .36, colors: ['#f6feff', '#acecff'] });
        this.skateTrail = .08;
      }
    }
    this.updateAbilities(dt, game);
    this.lungeTimer = Math.max(0, (this.lungeTimer ?? 0) - dt);
    const wading = this.swimming && pos.y >= WET_SAND && this.velocity.y === 0;
    if (this.stunTimer === 0 && !this.rolling && !this.skyStriking && this.lungeTimer === 0) {
      const grip = skating ? 4.5 : this.onGround || wading ? 16 : 5;
      const accel = 1 - Math.exp(-grip * dt);
      this.velocity.x += (_move.x * speed - this.velocity.x) * accel;
      this.velocity.z += (_move.z * speed - this.velocity.z) * accel;
    }

    // Jumping: a jump pressed just before landing still happens, and you can still jump a moment
    // after running off a ledge.
    this.coyote = this.onGround || wading ? PLAYER.coyoteTime : Math.max(0, this.coyote - dt);
    this.jumpBuffer = controls && input.hit('jump') ? PLAYER.jumpBuffer : Math.max(0, this.jumpBuffer - dt);
    if (controls && this.jumpBuffer > 0 && this.coyote > 0 && !this.rolling) {
      this.velocity.y = JUMP_SPEED;
      this.onGround = false;
      this.coyote = 0;
      this.jumpBuffer = 0;
      game.sound?.play('jump');
    } else if (controls && !this.onGround && !this.swimming && this.hasDoubleJump && !this.usedDoubleJump && input.hit('jump') && this.coyote === 0) {
      // Double Jump (dream ability): a second jump in mid-air.
      const spring = this.verses?.vine === 'answered';
      this.velocity.y = JUMP_SPEED * (spring ? 1.22 : .9);
      this.usedDoubleJump = true;
      this.jumpBuffer = 0;
      game.particles?.burst(pos.clone(), { count: 12, colors: spring ? ['#afff5b', '#28bd72', '#fff39f'] : ['#c8a8ff', '#ffffff'], speed: 3, size: 0.12, life: 0.4 });
      game.sound?.play('jump', { volume: 1.2 });
    }
    // No sword swings (or arrows) while the shield is up.
    const free = controls && !this.shielding && !this.isAttacking && !this.usingBow && !this.rolling;
    // (Letting go of a long mouse press with a charged spin attack spins instead of swinging.)
    const mouseSpin = input.clickHeld && this.knowsSpin && (this.spinCharge ?? 0) >= SPIN_CHARGE;
    const swingPressed = !paused && (input.hit('swing') || (input.clicked && !mouseSpin));
    if (swingPressed && this.reactionTime > 0 && !controls) this.queuedSwing = true;
    // Pressing swing during a swing lines up the next move of the combo.
    if (swingPressed && this.isAttacking && !this.spinning && this.swingProgress > 0.12) this.queuedSwing = true;
    if (swingPressed && this.rolling) this.queuedSwing = true; // swing as soon as the roll ends
    const height = pos.y - game.heightAt(pos.x, pos.z);
    if (free && swingPressed && this.knowsSkyStrike && !this.onGround && !this.swimming && !this.skyStriking && height > 1.2) {
      this.startSkyStrike(game);
    } else if (free && (swingPressed || this.queuedSwing)) {
      if (!this.casts) this.startSwing(game);
      else this.startCast(game);
    } else if (free && this.hasBow && input.hit('bow')) {
      this.startDraw(game);
    }
    if (controls && input.hit('eat')) this.tryEat(game);
    if (controls && input.hit('power')) this.starBurst(game);
    this.updateSpin(dt, game, controls);
    // The slash clonking into a tree, a rock, a wall or a chest (once per swing).
    const strike = this.strike;
    if (strike && this.thingSoundSwing !== strike.id) {
      this.thingSoundSwing = strike.id;
      const thing = this.hitSoundSwing === strike.id ? null : this.slashHitsThing(game);
      if (thing) game.sound?.play(thing, { volume: 0.8 });
    }
    const wasAttacking = this.isAttacking;
    const before = this.swingProgress;
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (wasAttacking && !this.isAttacking) {
      if (!this.spinning && this.move.finisher && this.move.strike && this.hitSoundSwing !== this.swingId) {
        this.exposedTime = 0.48;
      }
      this.lastSwingEnd = this.spinning || this.move.finisher || this.move.kind === 'slam' ? -99 : game.elapsed;
      if (!controls) this.queuedSwing = false;
    }
    if (this.attackTimer === 0) this.spinning = false;
    if (this.isAttacking && !this.spinning && this.move.strike && before < this.move.strike[0] && this.swingProgress >= this.move.strike[0]) {
      this.releaseStrike(game);
    }
    // The overhead finisher slams into the ground.
    if (this.isAttacking && !this.spinning && this.move.slam && before < this.move.slam && this.swingProgress >= this.move.slam) {
      this.groundSlam(game);
    }
    // A mage's bolt flies off partway through the cast.
    if (this.isAttacking && !this.spinning && this.move.cast && before < this.move.cast && this.swingProgress >= this.move.cast) {
      this.castBolt(game);
    }
    if (this.drawing) {
      this.charge = Math.min(this.charge + dt, this.drawTime + Math.ceil(BOW.maxDamage / HEART) * BOW.secondsPerDamage);
      // The plain bow fires as soon as it's drawn; the power bow keeps charging while you hold the key.
      const letGo = this.bowTier < 1 || !input.held('bow') || !controls;
      if (this.charge >= this.drawTime && letGo) this.shoot(game);
    } else if (this.shootTimer > 0 && (this.shootTimer = Math.max(0, this.shootTimer - dt)) === 0) this.wearBowOnBack();
    this.velocity.y -= GRAVITY * dt;
    this.gliding = this.hasFeather && controls && input.held('jump') && !this.swimming && !this.rolling
      && !this.onGround && !this.skyStriking && !this.isAttacking && this.velocity.y < 0;
    if (this.gliding) {
      this.velocity.y = Math.max(this.velocity.y, this.verses?.frost === 'answered' ? -1.32 : -2.15);
      this.featherTrail = (this.featherTrail ?? 0) - dt;
      if (this.featherTrail <= 0) {
        game.particles.burst(pos, { count: 3, speed: 1.3, size: .1, life: .5, gravity: -1, colors: ['#b5fff0', '#89bef3', '#e8acff'] });
        this.featherTrail = .13;
      }
    }

    // Move one axis at a time so we slide along walls and the island edge instead of sticking.
    const nx = pos.x + this.velocity.x * dt;
    if (this.canMoveTo(game, nx, pos.z)) pos.x = nx;
    const nz = pos.z + this.velocity.z * dt;
    if (this.canMoveTo(game, pos.x, nz)) pos.z = nz;
    const previousHeight = pos.y;
    pos.y += this.velocity.y * dt;

    // A Dream Dash goes right through monsters (and hurts them); otherwise they're solid.
    const dashing = this.rolling && this.hasDreamDash;
    const [beforeX, beforeZ] = [pos.x, pos.z];
    pushOut(pos, PLAYER_RADIUS, game.colliders, dashing ? (c) => c.isMonster : null);
    // Nothing shoves us off the land (a golem pinning us to a dungeon wall would drop us in the "sea").
    if (!this.swimming && !game.isWalkable(pos.x, pos.z) && game.isWalkable(beforeX, beforeZ)) pos.set(beforeX, pos.y, beforeZ);
    if (dashing) this.dashThrough(game);
    this.updateWater(game, previousHeight);

    if (this.swimming) {
      this.skyStriking = false;
      this.onGround = false;
    } else {
      const ground = game.heightAt(pos.x, pos.z);
      if (pos.y <= ground) {
        if (!this.onGround && this.velocity.y < -7) {
          game.sound?.play('land', { volume: Math.min(1.5, -this.velocity.y / 14) });
          this.landTimer = 0.18;
          game.particles?.burst(pos.clone().setY(ground + 0.1), { count: 8, colors: this.dustColors(game), speed: 2.2, size: 0.14, life: 0.4, up: 0.2 });
        }
        pos.y = ground;
        this.velocity.y = 0;
        this.onGround = true;
        this.usedDoubleJump = this.gliding = false;
        if (this.skyStriking) this.skyStrikeLand(game);
        const pad = game.dream?.bounceAt(pos.x, pos.y, pos.z);
        if (pad) {
          this.velocity.y = BOUNCE_SPEED;
          this.onGround = false;
          game.dream.boing(pad, game);
        }
      } else if (pos.y > ground + 0.05) {
        this.onGround = false; // walked off a ledge
      }
    }

    this.animate(dt, controls, game);
  }

  /** What the ground kicks up under your feet. */
  dustColors(game) {
    const p = this.object3d.position;
    const palette = FOOTPRINTS[game.weather.region];
    if (palette) return palette;
    if (game.terrain?.isGrass(p.x, p.z) && Math.hypot(p.x, p.z) < 200) return ['#c9a46b', '#e0c9a0', '#9fd67a'];
    return ['#e0c9a0', '#f5dfa0', '#ffffff'];
  }

  /** Shift: roll the way you're moving. Nothing can hurt you mid-roll. */
  tryRoll(game, direction) {
    if (this.rolling || this.dodgeCooldown > 0 || this.swimming || this.shielding || this.skyStriking) return;
    if (this.inStrike) return; // committed to the swing
    if (!this.onGround && this.coyote === 0) return;
    const len = Math.hypot(direction.x, direction.z);
    if (len < 0.1) return;
    const dash = this.hasDreamDash;
    const speed = dash ? DREAM.dashSpeed : DODGE.speed;
    this.dodgeLength = dash ? DREAM.dashTime : DODGE.time;
    this.dodgeTimer = this.dodgeLength;
    this.rollDir = Math.atan2(direction.x, direction.z);
    this.model.root.rotation.y = this.rollDir;
    this.velocity.set((direction.x / len) * speed, this.velocity.y > 0 ? this.velocity.y : 0, (direction.z / len) * speed);
    // Cancel whatever we were doing.
    this.attackTimer = 0;
    this.spinning = false;
    this.queuedSwing = false;
    this.spinCharge = 0;
    this.cancelDraw();
    this.lastSwingEnd = -99;
    this.comboStep = 0;
    this.onBeat = false;
    if (this.subclass === 'rogue' || this.subclass === 'crane') this.reactionTime = this.dodgeLength + 0.65;
    this.perfectThisRoll = false;
    this.dashHits.clear();
    const at = this.object3d.position.clone().setY(this.object3d.position.y + 0.2);
    game.particles?.burst(at, { count: 10, colors: dash ? ['#ffffff', '#c8a8ff', '#7af0ff'] : this.dustColors(game), speed: 2.5, size: 0.14, life: 0.35, up: 0.2 });
    game.sound?.play(dash ? 'dash' : 'dodge');
  }

  /** The Dream Dash hurts every monster it passes through (once each). */
  dashThrough(game) {
    const pos = this.object3d.position;
    for (const m of [...game.monsters]) {
      if (this.dashHits.has(m) || m.health <= 0) continue;
      const mp = m.object3d.position;
      const d = Math.hypot(mp.x - pos.x, mp.z - pos.z);
      if (d > m.radius + 0.8 || Math.abs(mp.y - pos.y) > 2 + m.radius) continue;
      this.dashHits.add(m);
      if (m.dodges?.(game)) continue;
      m.hit(game, { x: (pos.x - mp.x) / (d || 1), z: (pos.z - mp.z) / (d || 1) }, DREAM.dashDamage, { kind: 'dash' });
    }
  }

  /** Follow the submerged sand shelf, then dive gradually into the open sea. */
  updateWater(game, previousHeight) {
    const pos = this.object3d.position;
    const wasSwimming = this.swimming;
    this.swimming = !game.isWalkable(pos.x, pos.z);
    // Landing is still handled by gravity. Turning back in mid-jump over
    // the edge of a pier must not cancel the arc or leave us standing in air.
    if (!this.swimming) return;
    if (!wasSwimming) {
      this.resetCombat();
      this.dodgeTimer = 0; // a roll stops with a splash
    }
    // The dry lip extends half a block past the walking boundary,
    // the submerged sand shelf two blocks.
    const distance = shoreDistance(game, pos, 8);
    const lip = game.dock?.heightAt(pos.x, pos.z, -distance) ?? 0;
    const sand = THREE.MathUtils.lerp(lip, WET_SAND, THREE.MathUtils.smoothstep(distance, .22, 1.55));
    const sea = SEA.level - SWIM_DEPTH + Math.sin(game.elapsed * 2.2) * .05;
    const floor = THREE.MathUtils.lerp(sand, sea, THREE.MathUtils.smoothstep(distance, 2, 8));
    if (pos.y <= floor) {
      pos.y = floor;
      this.velocity.y = 0;
    }
    // Crossing the shoreline in the air is quiet until feet hit the water.
    if (pos.y <= SEA.level && (!wasSwimming || previousHeight > SEA.level)) {
      const diving = this.velocity.y < -7;
      this.splash(game, diving ? 30 : 12);
      game.sound?.play('splash', { volume: diving ? 1 : .55 });
      this.splashes = (this.splashes ?? 0) + 1;
    } else if (wasSwimming && previousHeight <= SEA.level && pos.y > SEA.level) {
      this.splash(game, 8);
      game.sound?.play('splash', { volume: .4 });
    }
  }

  bubbles(game) {
    const pos = this.object3d.position;
    game.particles?.burst(new THREE.Vector3(pos.x, pos.y + 1.6, pos.z), {
      count: 3,
      colors: ['#e8fbff', '#bfe6ff'],
      speed: 0.6,
      size: 0.1,
      life: 1.4,
      gravity: -3, // float up
    });
  }

  splash(game, count) {
    game.particles?.burst(this.object3d.position.clone().setY(SEA.level + 0.2), {
      count,
      colors: ['#ffffff', '#bfe6ff', '#3cc6ea'],
      speed: 4,
      size: 0.16,
      life: 0.7,
    });
  }

  tryEat(game) {
    if (!this.food.length) {
      game.questLog?.toast('No food!');
      return;
    }
    const eaten = this.eat(game);
    if (!eaten) {
      game.questLog?.toast("You're not hurt. Save it for later!");
      return;
    }
    const { item, healed } = eaten;
    game.questLog?.toast(`${item.name}: ${this.health >= this.maxHealth ? 'all better!' : `+${healthText(healed)} health`}`, { icon: item.icon });
    game.sound?.play('eat');
  }

  /** Stop pulling the bowstring (without shooting) and put the bow away. */
  cancelDraw() {
    if (!this.usingBow) return;
    this.shootTimer = 0;
    this.drawing = false;
    this.charge = 0;
    this.wearBowOnBack();
  }

  /** K: start pulling the bowstring back. The arrow flies after `drawTime` seconds. */
  startDraw(game) {
    this.lastSwingEnd = -99;
    this.drawing = true;
    this.charge = 0;
    this.holdBow();
    game.sound?.play('draw');
  }

  /**
   * The monster we'd most like to hit: close by, and roughly where we're facing (or moving).
   * `tall`: how far above or below us it can be (bolts reach flyers that a sword can't).
   */
  aimTarget(game, range, facing, tall = 3) {
    const pos = this.object3d.position;
    let best = null;
    let bestScore = Infinity;
    for (const m of game.monsters) {
      if (m.health <= 0 || m.hidden) continue;
      const mp = m.object3d.position;
      const dx = mp.x - pos.x;
      const dz = mp.z - pos.z;
      const dist = Math.hypot(dx, dz) - m.radius;
      if (dist > range || Math.abs(mp.y - pos.y) > tall + m.radius) continue;
      if (m === this.combat.target && clearPath(game, m)) return m;
      const ahead = (dx * Math.sin(facing) + dz * Math.cos(facing)) / (Math.hypot(dx, dz) || 1);
      if (ahead < -0.2 && dist > this.reach + 1) continue; // behind us, unless it's close enough to turn and hit
      const score = dist * (1.6 - ahead); // closer and more in front is better
      if (score < bestScore && clearPath(game, m)) {
        best = m;
        bestScore = score;
      }
    }
    return best;
  }

  /** The closest monster within `range` (any direction), or null. */
  nearestMonster(game, range) {
    const pos = this.object3d.position;
    let best = null;
    let bestDist = range;
    for (const m of game.monsters) {
      if (m.health <= 0) continue;
      const mp = m.object3d.position;
      const d = Math.hypot(mp.x - pos.x, mp.z - pos.z) - m.radius;
      if (d < bestDist && Math.abs(mp.y - pos.y) < 4) {
        best = m;
        bestDist = d;
      }
    }
    return best;
  }

  /** Fire an arrow, locking on to a monster that's roughly ahead of us. */
  shoot(game) {
    game.sound?.play('bow');
    const damage = this.arrowDamage;
    this.drawing = false;
    this.charge = 0;
    const pos = this.object3d.position;
    let angle = this.model.root.rotation.y;
    let target = null;
    let bestDist = Infinity;
    for (const m of game.monsters) {
      const dx = m.object3d.position.x - pos.x;
      const dz = m.object3d.position.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (m.hidden || m.health <= 0 || dist > BOW.range || dist < 0.01 || Math.abs(m.object3d.position.y - pos.y) > m.radius + 10) continue;
      if (m === this.combat.target && clearPath(game, m)) { target = m; break; }
      if ((dx * Math.sin(angle) + dz * Math.cos(angle)) / dist < AIM_CONE) continue;
      if (dist < bestDist && clearPath(game, m)) {
        target = m;
        bestDist = dist;
      }
    }
    const aimAt = target?.object3d.position.clone().setY(target.object3d.position.y + target.radius);
    if (aimAt) angle = Math.atan2(aimAt.x - pos.x, aimAt.z - pos.z);
    this.model.root.rotation.y = angle;

    const start = pos.clone().add(new THREE.Vector3(Math.sin(angle) * 0.6, 0, Math.cos(angle) * 0.6));
    start.y = pos.y + (this.swimming ? 1.2 : 1.3);
    const arrows = this.volleyTime > 0 ? [0, -0.28, 0.28] : [0];
    const hit = new Set();
    const velocity = Arrow.aim(start, aimAt, angle);
    for (const turn of arrows) {
      game.add(new Arrow(start, velocity.clone().applyAxisAngle(UP, turn), damage, hit, damage === this.maxArrowDamage && this.bowTier >= 1));
    }
    this.volleyTime = 0;
    this.shootTimer = FOLLOW_THROUGH;
  }

  startCombo(game) {
    const gap = game.elapsed - this.lastSwingEnd;
    const chained = gap < COMBO_WINDOW;
    this.comboStep = chained ? (this.comboStep + 1) % this.moves.length : 0;
    const delayed = this.comboStep === 1 && !this.queuedSwing && gap >= DELAY;
    if (this.comboStep <= 1) this.onBeat = delayed;
    this.move = chooseMove(this, delayed, _move.lengthSq() > 0);
    if (this.onBeat && this.comboStep === this.moves.length - 1 && !game.windmill.active && !(this.casts && this.spark)) {
      tuneFinisher(this);
    }
    this.reactionTime = 0;
    // A strike must span at least one frame, even with the fastest boosts.
    this.attackDuration = this.attackTimer = Math.max(0.18, this.move.duration / this.attackSpeed);
    this.queuedSwing = false;
    this.swingId++;
    if (this.counterTimer > 0 || this.move.counter) {
      this.counterSwing = this.swingId;
      this.counterTimer = 0;
    }
  }

  /** Aim the next attack and close a short gap on foot. */
  startSwing(game) {
    this.startCombo(game);
    // Aim: face the input direction if there is one, otherwise where we're already facing.
    let facing = this.model.root.rotation.y;
    if (_move.lengthSq() > 0) facing = Math.atan2(_move.x, _move.z);
    const reach = this.reach + (this.move.extend ?? 0);
    const target = this.aimTarget(game, reach + PLAYER.autoAim + (this.move.pounce ? 1.7 : 0), facing);
    if (target) {
      const pos = this.object3d.position;
      const mp = target.object3d.position;
      facing = Math.atan2(mp.x - pos.x, mp.z - pos.z);
      // Step in if it's a little out of reach.
      // A shorter cut narrows the hit area, but shouldn't pull Bobert
      // inside a monster's bite before the blade becomes active.
      const gap = Math.hypot(mp.x - pos.x, mp.z - pos.z) - target.radius - Math.max(this.reach, reach);
      if (gap > 0.3 && this.onGround && !this.swimming) {
        const step = Math.min(gap, this.move.pounce ? 4.2 : 2.2) / LUNGE_TIME;
        if (this.move.pounce && gap > 1.5) this.move.bonus = (this.move.bonus ?? 0) + HEART;
        this.velocity.x = Math.sin(facing) * step;
        this.velocity.z = Math.cos(facing) * step;
        this.lungeTimer = LUNGE_TIME;
      }
    }
    this.model.root.rotation.y = facing;
    const { kind, arc } = this.move;
    const sound = kind === 'kick' || arc === 180 ? 'sweep'
      : this.classDef.attack === 'fists' ? 'punch'
      : kind === 'thrust' || kind === 'bash' ? 'thrust'
      : kind === 'smash' || this.weapon.look?.kind === 'club' ? 'heavy'
      : 'swish';
    game.sound?.play(sound, { pitch: this.move.finisher ? 0.8 : 1 + this.comboStep * 0.12 });
  }

  // Time the gust to impact so a cancelled swing never stirs the feather.
  comboEffects(game) {
    const practicing = game.windmill.active;
    game.windmill.beat(this);
    if (!practicing && this.onBeat && !(this.casts && this.spark)) {
      const song = battleSong(this.weapon);
      game.sound.play('note', { pitch: song.notes[this.comboStep], volume: .55 });
      const at = this.object3d.position.clone();
      at.y += 1.4;
      game.particles.burst(at, { colors: song.colors, count: 9, speed: 2, size: .12, life: .35, gravity: -1 });
    }
    if (!this.weapon.ultimate) return;
    if (!practicing) game.sound.play('dash', { pitch: .78 + this.comboStep * .23, volume: .48 });
    if (!this.move.aurora) return;
    const at = this.object3d.position.clone();
    const angle = this.model.root.rotation.y;
    for (const side of [-1, 1]) {
      for (let i = 1; i <= 7; i++) {
        const x = i * .29 * side;
        const z = -i * .17;
        const pos = at.clone();
        pos.x += Math.cos(angle) * x + Math.sin(angle) * z;
        pos.y += 1.1 + i * .18 - .35 * Math.sin(i * .8);
        pos.z += -Math.sin(angle) * x + Math.cos(angle) * z;
        game.particles.burst(pos, { colors: AURORA, count: 2, size: .18, life: .45, gravity: -1, speed: .75 });
      }
    }
  }

  /** Sparks trace a wide move's edge. The Sage and Dragon can reach beyond their fists. */
  releaseStrike(game) {
    this.comboEffects(game);
    const { move } = this;
    const pos = this.object3d.position;
    if (move.arc === 180) {
      const radius = this.reach + 0.9 + (move.extend ?? 0);
      const colors = move.aurora ? AURORA : ['#ffffff', this.subclassDef?.color ?? this.sword.userData.glow ?? '#fff3b0'];
      for (let i = 0; i < 24; i++) {
        const angle = i * Math.PI / 12;
        const at = pos.clone().add(new THREE.Vector3(Math.sin(angle) * radius, 0.6, Math.cos(angle) * radius));
        game.particles?.burst(at, { colors, count: 2, size: 0.14, life: 0.32, speed: 0.9, gravity: move.halo ? -8 : 4 });
      }
    }
    if (move.aurora && this.class === 'monk') {
      const w = this.weapon;
      const angle = this.model.root.rotation.y;
      const start = pos.clone().setY(pos.y + 1.1);
      const target = this.aimTarget(game, w.cometRange, angle, 12);
      const aim = target?.object3d.position.clone().setY(target.object3d.position.y + target.radius);
      game.add(new MagicBolt(start, MagicBolt.aim(start, aim, angle), w.cometDamage,
        { colors: AURORA, element: 'ice', range: w.cometRange, pierce: true, freeze: w.cometFreeze, onHit: move.onHit }));
    }
    if (!move.wave) return;
    const fire = move.wave === 'fire';
    const colors = fire ? ['#ff5a14', '#ffe66b'] : ['#b98cff', '#ffffff'];
    const angle = this.model.root.rotation.y;
    const start = pos.clone().setY(pos.y + 1.15);
    const target = this.aimTarget(game, 10, angle);
    const aim = target?.object3d.position.clone().setY(target.object3d.position.y + target.radius);
    game.add(new MagicBolt(start, MagicBolt.aim(start, aim, angle), Math.ceil(this.attackDamage / 2),
      { colors, element: move.wave, range: 10, big: fire, pierce: fire, onHit: move.onHit }));
    game.sound?.play(move.wave, { volume: 0.65 });
  }

  /**
   * A mage's attack: start casting a magic bolt. It turns you toward the nearest monster in front
   * of you; the bolt itself flies off partway through (castBolt). Keep casting to chain them:
   * every third bolt is a big one.
   */
  startCast(game) {
    const continuing = this.continuingSpell;
    this.spark = this.sparkOnly;
    this.startCombo(game);
    this.spendCharge = !this.spark && !continuing;
    let facing = this.model.root.rotation.y;
    if (_move.lengthSq() > 0) facing = Math.atan2(_move.x, _move.z);
    this.castTarget = this.aimTarget(game, Math.min(this.weapon.range, Math.max(BOLT.aim, this.weapon.range - 3)), facing, 12);
    if (this.castTarget) {
      const mp = this.castTarget.object3d.position;
      facing = Math.atan2(mp.x - this.object3d.position.x, mp.z - this.object3d.position.z);
    }
    this.model.root.rotation.y = facing;
    game.sound?.play('swish', { volume: 0.5 });
  }

  /** The bolt leaves the staff, straight at the monster we aimed at (or straight ahead). */
  castBolt(game) {
    // The practice ring plays the tune without firing a real shot or
    // spending a charge. The final note can end practice immediately.
    const practicing = game.windmill.active;
    this.comboEffects(game);
    if (practicing) return;
    const pos = this.object3d.position;
    let angle = this.model.root.rotation.y;
    const target = this.castTarget?.health > 0 && game.monsters.includes(this.castTarget) ? this.castTarget : null;
    const aimAt = target?.object3d.position.clone().setY(target.object3d.position.y + target.radius);
    if (aimAt) {
      angle = Math.atan2(aimAt.x - pos.x, aimAt.z - pos.z);
      this.model.root.rotation.y = angle;
    }
    // It starts at the staff, a little in front of us (but never past a monster that's right on top of us).
    const gap = aimAt ? Math.hypot(aimAt.x - pos.x, aimAt.z - pos.z) : Infinity;
    const ahead = Math.min(0.8, gap * 0.5);
    const start = new THREE.Vector3(pos.x + Math.sin(angle) * ahead, pos.y + 1.35, pos.z + Math.cos(angle) * ahead);
    const counter = this.counterSwing === this.swingId;
    if (this.spark) {
      // Even a mage with a single empty book can finish a fight.
      game.add(new MagicBolt(start, MagicBolt.aim(start, aimAt, angle), Math.max(1, Math.ceil(this.attackDamage / 3))));
      game.sound?.play('bolt', { volume: .55, pitch: 1.4 });
      return;
    }
    const big = !!this.move.big;
    const magic = this.boltMagic; // a fire mage's bolts explode, a frost mage's freeze, and so on
    const damage = (this.attackDamage + (counter ? this.counterBonus : 0)) * (this.critSwing ? 2 : 1);
    const velocity = MagicBolt.aim(start, aimAt, angle);
    const hit = new Set(); // one direct hit per monster even if it catches every ray of a fan
    const affected = new Set(); // explosions and lightning share their exclusions across the fan too
    const school = element(this.weapon, this.subclass);
    const turns = this.move.aurora ? [0, -.22, .22, -.44, .44] : this.move.fan ? [0, -0.28, 0.28] : [0];
    if (this.move.burst) magic.splash = Math.max(magic.splash ?? 0, big ? 3.2 : 2.4);
    if (big && this.onBeat && magic.bigSplash) magic.bigSplash *= 1.6;
    if (big && this.subclass === 'summoner' && target) {
      for (const spirit of this.familiars) spirit.command(target);
    }
    for (const turn of turns) {
      const ray = velocity.clone().applyAxisAngle(UP, turn);
      game.add(new MagicBolt(start, ray, damage, {
        ...magic, big, counter, hit, affected, pierce: this.move.pierce, element: school, onHit: this.move.onHit,
        doubleChain: big && this.subclass === 'storm',
      }));
    }
    game.particles?.burst(start, { count: big ? 10 : 6, colors: magic.colors ?? ['#b98cff', '#ffffff', '#7af0ff'], speed: 2.5, size: 0.1, life: 0.3, gravity: 0 });
    if (this.subclassDef?.tune) {
      // A musician plays the next note of the tune (and the big one is a chord).
      const pitch = TUNE[this.tuneStep++ % TUNE.length];
      for (const p of big ? [1, 1.26, 1.5] : [1]) game.sound?.play('note', { volume: big ? 0.8 : 1, pitch: pitch * p });
    } else {
      game.sound?.play(school ?? 'bolt', { volume: big ? 1.3 : 1, pitch: big ? .8 : this.move.fan ? 1.2 : 1 });
    }
    if (big) game.cameraRig?.shake(0.12);
    if (!this.spendCharge) return;
    this.bookUse[this.weapon.id] = { spent: this.spent + 1, at: this.game.dayNight.time };
    if (!this.castsLeft) {
      game.sound?.play('click', { volume: 0.9, pitch: 0.6 });
      game.particles?.burst(start, { count: 10, colors: ['#8a8fa8', '#c9cbe0'], speed: 1.5, size: 0.09, life: 0.6, gravity: -1.5 });
    }
  }

  /** How many bolts a mage can cast before the magic needs a rest, and how long the rest is (some staffs change them). */
  get maxCasts() {
    return (this.weapon.casts ?? BOLT.casts) + this.fx.bolts;
  }

  get castRestTime() {
    return (this.weapon.cooldown ?? BOLT.cooldown) * (1 - this.fx.rest);
  }

  /** What our bolts do besides damage: the staff's magic, then the subclass's on top. */
  get boltMagic() {
    const w = this.weapon;
    const magic = {};
    if (w.colors) magic.colors = w.colors;
    if (w.burn) [magic.splash, magic.splashDamage] = w.burn;
    if (w.freeze) magic.freeze = w.freeze;
    if (w.chain) magic.chain = w.chain;
    if (w.range) magic.range = w.range;
    const bolt = { ...magic, ...(this.subclassDef?.bolt ?? {}) };
    // What our level adds to the magic we already have (nothing happens for a bolt that doesn't explode, freeze...).
    const fx = this.fx;
    if (bolt.splash != null) bolt.splash += fx.splash;
    if (bolt.bigSplash != null) bolt.bigSplash += fx.splash;
    if (bolt.splashDamage != null) bolt.splashDamage += fx.splashDamage;
    if (bolt.freeze != null) bolt.freeze += fx.freeze;
    if (bolt.chain != null) bolt.chain += fx.chain;
    if (bolt.heal != null) bolt.heal += fx.songHeal;
    if (bolt.healEvery != null) bolt.healEvery = Math.max(1.5, bolt.healEvery - fx.songFaster);
    return bolt;
  }

  /**
   * Called by a monster our sword just hit: what the weapon does besides damage. Ice sticks to
   * every monster the swing hits; fire and lightning go off once a swing, however many it hits.
   */
  weaponStruck(game, monster) {
    const w = this.weapon;
    if (this.subclass === 'ranger') this.volleyTime = 3;
    if (this.casts) return; // a staff's magic is in its bolts, not its spin
    if (!this.spinning) this.move.onHit?.(game, monster);
    if (w.freeze && monster.health > 0 && !monster.boss) freezeMonster(game, monster, w.freeze);
    let burn = w.burn ?? (this.casts ? null : this.subclassDef?.burn); // a dragon monk's fists burn too
    if (burn) burn = [burn[0] + this.fx.burnRadius, burn[1] + this.fx.burnDamage];
    if ((!burn && !w.chain) || this.effectSwing === this.swingId) return;
    this.effectSwing = this.swingId;
    const mp = monster.object3d.position;
    if (burn) burnNearby(game, new THREE.Vector3(mp.x, mp.y + monster.radius, mp.z), monster, burn[0], burn[1]);
    if (w.chain) chainLightning(game, monster, w.chain, this.attackDamage, ['#b98cff', '#ffffff', '#7af0ff']);
  }

  // Time is a fraction of the day. Dawn refreshes the whole library. Shorter
  // recovery perks can also restore a book before dawn, even when put away.
  get spent() {
    const record = this.bookUse[this.weapon.id];
    if (!record) return 0;
    return (this.game.dayNight.time - record.at) * DAY.length >= this.castRestTime ? 0 : record.spent;
  }

  get castsLeft() {
    return Math.max(0, this.maxCasts - this.spent);
  }

  get continuingSpell() {
    // Rare books pay once for a whole chain, including its finisher.
    return this.weapon.casts <= 2 && !this.spark && this.comboStep + 1 < this.moves.length &&
      (this.isAttacking || this.game.elapsed - this.lastSwingEnd < COMBO_WINDOW);
  }

  get sparkOnly() {
    return !this.castsLeft && !this.continuingSpell;
  }

  get castCooldown() {
    if (this.castsLeft) return 0;
    const time = this.game.dayNight.time;
    return Math.max(0, Math.min((1 - time) * DAY.length, this.castRestTime - (time - this.bookUse[this.weapon.id].at) * DAY.length));
  }

  /** Sky Strike (Master Oak's second move): dive straight down with the overhead swing. */
  startSkyStrike(game) {
    this.skyStriking = true;
    this.onBeat = false;
    this.velocity.set(0, -SKY_STRIKE.speed, 0);
    this.comboStep = MOVES.length - 1; // the big overhead finisher
    this.move = { ...MOVES[this.comboStep], kind: 'slam' };
    this.attackDuration = this.attackTimer = this.move.duration;
    this.queuedSwing = false;
    this.reactionTime = this.volleyTime = 0;
    this.swingId++;
    game.sound?.play('swish');
  }

  /** The Sky Strike hits the ground: everything close by gets slammed (and training posts break). */
  skyStrikeLand(game) {
    this.skyStriking = false;
    const pos = this.object3d.position;
    const r = SKY_STRIKE.radius;
    const attack = {}; // (this Sky Strike, for a paladin's Divine Smite)
    for (const m of [...game.monsters]) {
      const mp = m.object3d.position;
      const dx = pos.x - mp.x;
      const dz = pos.z - mp.z;
      const d = Math.hypot(dx, dz);
      if (d > r + m.radius || Math.abs(mp.y - pos.y) > 2.5 || m.health <= 0) continue;
      const extra = this.useSmite(game, m, attack) + this.sneakBonus(game, m, SKY_STRIKE.damage);
      m.hit(game, { x: dx / (d || 1), z: dz / (d || 1) }, SKY_STRIKE.damage + extra, { skyStrike: true, kind: 'slam' });
    }
    for (const e of [...game.entities]) e.onSkyStrike?.(game, pos, r);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      game.particles?.burst(new THREE.Vector3(pos.x + Math.cos(a) * r * 0.7, pos.y + 0.2, pos.z + Math.sin(a) * r * 0.7), { count: 2, colors: ['#ffffff', '#ffe08a', '#c9a46b'], speed: 3, size: 0.2, life: 0.5, up: 0.5 });
    }
    game.hitStop?.(0.1);
    game.cameraRig?.shake(0.6);
    game.sound?.play('thump', { volume: 1.4 });
  }

  /** The finisher's sword hits the ground: a puff of dust and a thump. */
  groundSlam(game) {
    const tip = this.sword.localToWorld(new THREE.Vector3(0, 0.9, 0));
    const ground = this.swimming ? tip.y : game.heightAt(tip.x, tip.z);
    game.particles?.burst(new THREE.Vector3(tip.x, ground + 0.1, tip.z), {
      count: 22,
      colors: this.swimming ? ['#e8fbff', '#bfe6ff'] : ['#c9a46b', '#e0c9a0', '#ffffff'],
      speed: 4,
      size: 0.18,
      life: 0.6,
      up: 0.4,
    });
    game.cameraRig?.shake(0.35);
  }

  /** Called by a monster when our sword connects: sparks, a tiny pause and a shake. */
  swordHit(game, monster) {
    if (monster.sealBound && !monster.opportunity) return; // Ward has his own deflection effect
    const m = monster.object3d.position;
    const finisher = this.move.finisher && !this.spinning;
    game.particles?.burst(new THREE.Vector3(m.x, m.y + Math.max(0.6, monster.radius), m.z), {
      count: finisher ? 26 : 16,
      colors: ['#ffffff', '#fff3b0', '#ffd23f'],
      speed: finisher ? 8 : 6,
      size: 0.12,
      life: 0.35,
      up: 0.5,
    });
    const counter = this.counterSwing === this.swingId;
    game.hitStop?.(counter ? 0.18 : finisher ? 0.11 : 0.055);
    game.cameraRig?.shake(counter ? 0.5 : finisher ? 0.3 : 0.15);
    // One hit sound per swing, even when it hits a crowd.
    if (this.hitSoundSwing !== this.swingId) {
      this.hitSoundSwing = this.swingId;
      game.sound?.play(monster.hitSound ?? 'thwack');
      if (finisher || this.spinning || counter) game.sound?.play('thump');
      if (counter) {
        game.sound?.play('counter');
        game.floatText?.(m.clone().setY(m.y + monster.radius * 2 + 1.4), 'Counter!', 'perfect');
      }
    }
  }

  /**
   * What the slash bumps into besides monsters: 'wood' (trees, chests, training posts), 'stone'
   * (boulders, walls, lamp posts), or null. Checks a few spots along the sword's arc.
   */
  slashHitsThing(game) {
    if (this.swimming) return null;
    const pos = this.object3d.position;
    const facing = this.spinning ? this.spinFacing : this.model.root.rotation.y;
    const reach = this.reach + 0.6;
    const angles = this.spinning ? [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i / 8) * Math.PI * 2) : [-0.9, -0.45, 0, 0.45, 0.9];
    const skip = (c) => c.isMonster || c.sound === false; // monsters make their own sound; villagers don't clink
    for (const a of angles) {
      for (const d of [reach * 0.6, reach]) {
        const c = colliderAt(pos.x + Math.sin(facing + a) * d, pos.z + Math.cos(facing + a) * d, game.colliders, skip);
        if (c) return c.sound || 'stone';
      }
    }
    return null;
  }

  wearBowOnBack() {
    this.pose.add(this.bow);
    this.bow.position.set(0, 1.15, -0.26);
    this.bow.rotation.set(0, 0, 0.6);
    if (this.hasShield) this.shield.visible = true;
  }

  holdBow() {
    this.model.handL.add(this.bow);
    this.bow.position.set(0, -0.05, 0.1);
    this.bow.rotation.set(Math.PI / 2, 0, 0);
    this.shield.visible = false;
  }

  /**
   * A knight's Shield Bash (level 3): tap block twice quickly to charge forward behind the shield.
   * Nothing can hurt us while we charge (see takeDamage), and every monster we run into takes a
   * hit and is knocked back (once each per bash).
   */
  updateShieldBash(dt, game, tapped) {
    this.bashTimer = Math.max(0, (this.bashTimer ?? 0) - dt);
    this.bashCooldown = Math.max(0, (this.bashCooldown ?? 0) - dt);
    if (this.boat || this.swimming) this.bashTimer = 0; // (no charging in a boat or in the water)
    if (tapped && this.fx.shieldBash > 0 && this.hasShield && !this.boat && !this.swimming && !this.rolling && !this.usingBow && this.bashTimer === 0) {
      const double = game.elapsed - (this.lastShieldTap ?? -99) < SHIELD_BASH.doubleTap;
      this.lastShieldTap = double ? -99 : game.elapsed; // (a third tap starts a new double tap)
      if (double && this.bashCooldown === 0) {
        this.bashTimer = SHIELD_BASH.time;
        this.bashCooldown = SHIELD_BASH.time + SHIELD_BASH.cooldown;
        this.bashed = new Set();
        game.sound?.play('swish');
        game.cameraRig?.shake(0.1);
      }
    }
    if (this.bashTimer === 0) return;
    const pos = this.object3d.position;
    const facing = this.model.root.rotation.y;
    const fx = Math.sin(facing);
    const fz = Math.cos(facing);
    this.velocity.x = fx * SHIELD_BASH.speed;
    this.velocity.z = fz * SHIELD_BASH.speed;
    this.lungeTimer = Math.max(this.lungeTimer ?? 0, dt * 1.5); // (holds the charge straight: no steering)
    for (const m of [...game.monsters]) { // (a copy: a monster beaten here leaves the list)
      if (this.bashed.has(m) || m.health <= 0) continue;
      const mp = m.object3d.position;
      const dx = mp.x - pos.x;
      const dz = mp.z - pos.z;
      const d = Math.hypot(dx, dz) || 0.001;
      if (d - m.radius > SHIELD_BASH.reach || Math.abs(mp.y - pos.y) > 2 || (dx * fx + dz * fz) / d < 0.2) continue; // in front of us, and close
      this.bashed.add(m);
      if (m.dodges?.(game)) continue;
      m.hit(game, { x: -dx / d, z: -dz / d }, SHIELD_BASH.damage, { knockback: SHIELD_BASH.knockback, kind: 'bash' });
      game.particles?.burst(mp.clone().setY(mp.y + m.radius), { count: 10, colors: ['#ffffff', '#bfe6ff', '#ffe08a'], speed: 4, size: 0.12, life: 0.4 });
      game.sound?.play('block');
      game.cameraRig?.shake(0.15);
    }
  }

  /** Timers for the roll, the counter-attack, the Star Burst and its star shield, and buffs. */
  updateAbilities(dt, game) {
    this.tailwind = Math.max(0, (this.tailwind ?? 0) - dt);
    const wasRolling = this.rolling;
    this.dodgeTimer = Math.max(0, this.dodgeTimer - dt);
    if (wasRolling && !this.rolling) {
      this.dodgeCooldown = DODGE.cooldown;
      if (this.hasDreamDash && this.verses?.tide === 'answered') {
        this.tailwind = 2;
        game.particles.burst(this.object3d.position, { count: 10, colors: ['#87ffe8', '#ffffff'], speed: 3, life: .4 });
      }
      // Come out of the roll at running speed, not a standstill.
      const keep = (this.hasDreamDash ? RUN_SPEED : WALK_SPEED) / Math.max(1, Math.hypot(this.velocity.x, this.velocity.z));
      this.velocity.x *= Math.min(1, keep);
      this.velocity.z *= Math.min(1, keep);
    } else this.dodgeCooldown = Math.max(0, this.dodgeCooldown - dt);
    this.counterTimer = Math.max(0, this.counterTimer - dt);
    this.burstCooldown = Math.max(0, this.burstCooldown - dt);
    if (this.shieldHits > 0 && (this.shieldTimer -= dt) <= 0) this.endStarShield();
    if (this.bubble.visible) this.bubble.scale.setScalar(1 + Math.sin(game.elapsed * 6) * 0.04);
    // The Star Burst ring spreads out and fades.
    if (this.burstTimer > 0) {
      this.burstTimer = Math.max(0, this.burstTimer - dt);
      const t = 1 - this.burstTimer / BURST_TIME;
      this.burstRing.visible = this.burstTimer > 0;
      this.burstRing.scale.setScalar(0.5 + (1 - (1 - t) ** 3) * DREAM.burstRadius);
      this.burstRing.material.opacity = 0.9 * (1 - t);
      this.burstRing.position.y = 0.3 + (this.swimming ? 1 : 0);
    }
    for (const [id, left] of Object.entries(this.buffs)) {
      if (left - dt > 0) this.buffs[id] = left - dt;
      else {
        delete this.buffs[id];
        game.questLog?.toast(`Your ${BUFFS[id].name} wore off.`, { icon: BUFFS[id].icon });
      }
    }
  }

  /**
   * L: the Star Burst (with a magic conduit). A ring of starlight hurts and knocks back every
   * monster around you and leaves a star shield; with Dream Heal it heals you too.
   */
  starBurst(game) {
    if (!this.hasConduit) {
      game.questLog?.toast('You have no dream powers yet...', { icon: '✨' });
      return;
    }
    if (this.burstCooldown > 0) return;
    if (this.magic < MAGIC.burstCost) {
      game.questLog?.toast('Not enough magic!', { icon: '🔮' });
      game.statusBar?.needMagic();
      return;
    }
    this.magic -= MAGIC.burstCost;
    this.burstCooldown = DREAM.burstCooldown;
    this.burstTimer = BURST_TIME;
    this.burstRing.visible = true;
    const pos = this.object3d.position;
    const r = DREAM.burstRadius;
    for (const m of [...game.monsters]) {
      const mp = m.object3d.position;
      const dx = pos.x - mp.x;
      const dz = pos.z - mp.z;
      const d = Math.hypot(dx, dz);
      if (d > r + m.radius || Math.abs(mp.y - pos.y) > 4 + m.radius || m.health <= 0) continue;
      if (m.dodges?.(game)) continue;
      m.hit(game, { x: dx / (d || 1), z: dz / (d || 1) }, DREAM.burstDamage, { burst: true, kind: 'spirit' });
      if (m.health > 0 && !m.boss) m.velocity?.set((-dx / (d || 1)) * 14, m.aquatic ? 0 : 6, (-dz / (d || 1)) * 14);
    }
    this.shieldHits = DREAM.shieldHits;
    this.shieldTimer = DREAM.shieldTime;
    this.bubble.visible = true;
    if (this.hasDreamHeal) this.heal(DREAM.healAmount);
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      game.particles?.burst(new THREE.Vector3(pos.x + Math.cos(a) * 1.2, pos.y + 0.8, pos.z + Math.sin(a) * 1.2), { count: 2, colors: ['#ffe66b', '#ffffff', '#c8a8ff'], speed: 7, size: 0.16, life: 0.6, up: 0.1 });
    }
    game.hitStop?.(0.06);
    game.cameraRig?.shake(0.45);
    game.sound?.play('burst');
  }

  /** Start (or top up) a buff from BUFFS for its usual time. */
  addBuff(game, id) {
    this.buffs[id] = BUFFS.seconds;
    game.particles?.burst(this.object3d.position.clone().setY(this.object3d.position.y + 1.2), { count: 24, colors: ['#7dff8a', '#ffe66b', '#ffffff'], speed: 3, size: 0.13, gravity: -3 });
  }

  endStarShield() {
    this.shieldHits = 0;
    this.bubble.visible = false;
  }

  /**
   * The spin attack (taught by Master Oak): keep holding the swing button to charge it up (the
   * sword sparkles), then let go to spin round, hitting everything nearby.
   */
  updateSpin(dt, game, controls) {
    if (!this.knowsSpin) return;
    const { input } = game;
    // Hold the swing key, or hold the mouse button down without dragging.
    if (input.held('swing')) this.spinByPointer = false;
    else if (input.pressHeld) this.spinByPointer = true;
    const holding = controls && (input.held('swing') || input.pressHeld) && !this.shielding && !this.usingBow && !this.swimming;
    if (!holding && this.spinByPointer && input.holdBroken) this.spinCharge = 0; // dragged to look around: no spin
    if (holding) {
      const before = this.spinCharge ?? 0;
      if (!this.spinning) this.spinCharge = before + dt; // charges up during the first swing too
      if (before < SPIN_CHARGE && this.spinCharge >= SPIN_CHARGE) game.sound?.play('charged'); // ready!
      if (this.spinCharge >= SPIN_CHARGE && game.elapsed % 0.15 < dt) {
        const tip = this.sword.getWorldPosition(new THREE.Vector3());
        game.particles?.burst(tip, { count: 2, colors: ['#ffe08a', '#ffffff'], speed: 1.5, size: 0.08, life: 0.4, gravity: -2 });
      }
      return;
    }
    if (this.spinCharge >= SPIN_CHARGE && controls && !this.shielding && !this.swimming && !this.usingBow && !this.spinning && !this.inStrike && !this.rolling) {
      this.queuedSwing = false;
      this.spinning = true;
      this.attackTimer = SPIN_TIME;
      this.spinFacing = this.model.root.rotation.y;
      this.swingId++;
      game.sound?.play('swish', { volume: 1.6 });
      game.particles?.burst(this.object3d.position.clone().setY(this.object3d.position.y + 1), {
        count: 24,
        colors: ['#ffffff', '#ffe08a', '#bfe6ff'],
        speed: 6,
        size: 0.12,
        life: 0.4,
        up: 0.2,
      });
    }
    this.spinCharge = 0;
  }

  /** Sitting in the boat, holding the tiller. */
  animateSailing(game) {
    const { root, armL, armR, legL, legR } = this.model;
    root.visible = true;
    root.rotation.x = 0;
    root.position.set(0, -0.45, 0);
    legL.rotation.x = legR.rotation.x = -1.4;
    armR.rotation.set(-0.8 + Math.sin(game.elapsed * 2) * 0.1, 0, 0);
    armL.rotation.x = -0.5;
    this.model.head.rotation.y = 0;
  }

  /** Turn to look at a point (used when someone talks to us). */
  face(x, z, dt) {
    const pos = this.object3d.position;
    turnToward(this.model, Math.atan2(x - pos.x, z - pos.z), dt, 8);
  }

  animate(dt, controls, game) {
    const { root, armL, armR, legL, legR } = this.model;
    const horizontal = Math.hypot(this.velocity.x, this.velocity.z);

    // Blink while invulnerable after a hit.
    root.visible = this.invulnerable <= 0 || Math.floor(this.invulnerable * 12) % 2 === 0;

    // Face the way we're going (but not mid-swing or mid-roll: the swing aims, the roll commits).
    // With the shield up, face the nearest monster instead, so the shield is between you.
    const locked = controls && !this.rolling && !this.isAttacking && !this.usingBow && this.combat.target;
    const threat = locked || (this.shielding ? this.nearestMonster(game, 8) : null);
    if (threat) {
      const tp = threat.object3d.position;
      turnToward(this.model, Math.atan2(tp.x - this.object3d.position.x, tp.z - this.object3d.position.z), dt, 16);
    } else if (horizontal > 0.5 && controls && !this.usingBow && !this.isAttacking && !this.rolling) {
      turnToward(this.model, Math.atan2(this.velocity.x, this.velocity.z), dt, 14);
    }

    armL.rotation.y = armL.rotation.z = 0;
    armR.rotation.z = 0;
    this.model.head.rotation.y = 0;

    // Feet keep their walking rhythm through the shallows. Straighten up
    // before reaching the shelf, even when a current sweeps us ashore.
    const depth = SEA.level - this.object3d.position.y;
    const afloat = this.swimming ? THREE.MathUtils.smoothstep(depth, .55, 1.5) : 0;
    const crawl = afloat * THREE.MathUtils.smoothstep(horizontal, .5, 2);
    this.prone = Math.min(afloat, THREE.MathUtils.damp(this.prone, crawl, 7, dt));
    root.rotation.x = 1.35 * this.prone;
    // Lift and shift the body so it lies along the surface, centered where we are.
    const facing = root.rotation.y;
    root.position.set(-Math.sin(facing) * 0.85 * this.prone, 0.95 * this.prone, -Math.cos(facing) * 0.85 * this.prone);

    const jumpingIn = depth < 0 && (this.object3d.position.y > .35 || this.velocity.y > 0 || this.velocity.y < -7);
    if (this.swimming && !jumpingIn) {
      const previousR = armR.rotation.x, previousL = armL.rotation.x;
      if (afloat < 1) this.walkPhase += horizontal * dt * 1.6;
      poseWalk(this.model, this.walkPhase, Math.min(horizontal / WALK_SPEED, 1.3) * .8 * (1 - afloat));
      const lastStroke = Math.floor(this.swimPhase / Math.PI);
      this.swimPhase += dt * THREE.MathUtils.lerp(2.5, 4.2, this.prone);
      const p = this.swimPhase;
      const stroking = this.prone > .5;
      if (stroking && Math.floor(p / Math.PI) !== lastStroke) {
        game.sound?.play('swim');
        this.bubbles(game);
      }
      if (afloat > 0) {
        // Ease into and out of each revolving stroke by the short arc.
        const right = (stroking ? p : armR.rotation.x - .3 * afloat) - previousR;
        const left = (stroking ? p + Math.PI : armL.rotation.x - .3 * afloat) - previousL;
        const ease = 1 - afloat * Math.exp(-13 * dt);
        armR.rotation.x = previousR + Math.atan2(Math.sin(right), Math.cos(right)) * ease;
        armL.rotation.x = previousL + Math.atan2(Math.sin(left), Math.cos(left)) * ease;
        const tread = afloat - this.prone;
        armL.rotation.z = (.9 + Math.sin(p * 2) * .35) * tread;
        armR.rotation.z = -armL.rotation.z;
        legL.rotation.x += Math.sin(p) * .5 * tread + Math.sin(p * 3) * .3 * this.prone;
        legR.rotation.x = -legL.rotation.x;
        this.model.head.rotation.y = Math.max(0, Math.sin(p)) * .7 * this.prone;
      }
    } else if (this.gliding) {
      armR.rotation.z = -1.35;
      armL.rotation.z = 1.35;
      armR.rotation.x = armL.rotation.x = -.13;
      legL.rotation.x = .42;
      legR.rotation.x = .64;
      root.rotation.x = .24;
    } else if (this.skating && this.onGround) {
      const last = Math.floor(this.walkPhase / Math.PI);
      this.walkPhase += dt * 6;
      if (horizontal > 2 && Math.floor(this.walkPhase / Math.PI) !== last) game.sound?.play('skate');
      const stride = Math.sin(this.walkPhase);
      armL.rotation.z = .75 + .3 * stride;
      armR.rotation.z = -.75 + .3 * stride;
      armR.rotation.x = -.6 * stride;
      armL.rotation.x = .6 * stride;
      legL.rotation.x = Math.max(0, stride) * .6;
      legR.rotation.x = Math.max(0, -stride) * .6;
      root.rotation.x = .16;
    } else if (this.onGround) {
      const lastStep = Math.floor(this.walkPhase / Math.PI);
      this.walkPhase += horizontal * dt * 1.6;
      // A soft footstep each time a foot comes down (and a puff of dust when running).
      if (horizontal > 2 && Math.floor(this.walkPhase / Math.PI) !== lastStep && !this.rolling) {
        game.sound?.play(STEP_SOUNDS[game.weather.region] ?? 'step', { volume: this.running ? 1 : 0.6 });
        if (this.running) game.particles?.burst(this.object3d.position.clone().setY(this.object3d.position.y + 0.1), { count: 3, colors: this.dustColors(game), speed: 1.2, size: 0.12, life: 0.35, up: 0.3 });
      }
      poseWalk(this.model, this.walkPhase, Math.min(horizontal / WALK_SPEED, 1.3) * 0.8);
    } else {
      legL.rotation.x = -0.5;
      legR.rotation.x = 0.3;
      armR.rotation.x = -2.6;
      armL.rotation.x = -0.4;
    }

    if (this.shielding) {
      // Shield up across the front of the body, sword arm down.
      armL.rotation.x = -1.25;
      armL.rotation.z = -0.55;
      armR.rotation.x = 0.25;
      if (this.shield.userData.sideways) {
        // A monk guards with both arms crossed in front of the face.
        armL.rotation.x = -1.9;
        armR.rotation.x = -1.9;
        armR.rotation.z = 0.55;
      }
    } else if (this.hasShield && !this.swimming) {
      armL.rotation.x = armL.rotation.x * 0.3 - 0.6; // carry the shield a little forward
    }
    // Keep the shield's face pointing forward whatever the arm is doing.
    if (!this.shield.userData.sideways) {
      this.shield.rotation.x = -armL.rotation.x;
      this.shield.rotation.y = this.shielding ? 0.5 : 0;
    }

    armR.rotation.y = 0;
    this.sword.rotation.x = this.weaponRest;
    if (this.usingBow) {
      // Bow arm straight out, string hand pulled back further the longer you draw.
      const pull = this.drawing ? Math.min(1, this.charge / this.drawTime) : 0;
      armL.rotation.x = -Math.PI / 2;
      armR.rotation.x = -Math.PI / 2 + 0.2 + pull * 0.5;
      armR.rotation.y = pull * 0.6;
      armR.rotation.z = 0;
    }

    // The body twists, leans and steps into each move (see swordMoves.js).
    const pose = this.pose;
    pose.rotation.set(0, 0, 0);
    pose.position.set(0, 0, 0);
    if (this.spinning) {
      // Spin all the way round with the sword held straight out, crouched low.
      const t = 1 - this.attackTimer / SPIN_TIME;
      root.rotation.y = this.spinFacing + (1 - (1 - t) ** 2) * Math.PI * 2;
      armR.rotation.x = -1.4;
      armR.rotation.y = -1.2;
      armL.rotation.x = -0.9;
      armL.rotation.y = 0.8;
      pose.rotation.x = 0.15;
      pose.position.y = -0.15;
      this.sword.rotation.x = Math.PI - 0.15;
    } else if (this.isAttacking) {
      const t = this.swingProgress;
      const p = poseAt(this.move, t, _pose);
      // Blend in at the very start and back out at the end, so the walk animation flows into it.
      const w = THREE.MathUtils.smoothstep(t, 0, .1) * (t > 0.8 ? 1 - THREE.MathUtils.smoothstep(t, 0.8, 1) : 1);
      const mix = (from, to) => from + (to - from) * w;
      armR.rotation.x = mix(armR.rotation.x, p.armRx);
      armR.rotation.y = mix(armR.rotation.y, p.armRy);
      armL.rotation.x = mix(armL.rotation.x, p.armLx);
      armL.rotation.y = mix(armL.rotation.y ?? 0, p.armLy);
      pose.rotation.y = p.twist * w + (this.move.turn ? THREE.MathUtils.smoothstep(t, 0.1, 0.85) * Math.PI * 2 : 0);
      pose.rotation.x = p.lean * w;
      pose.position.z = p.lunge * w;
      pose.position.y = p.drop * w;
      if (this.move.pounce && !this.swimming) {
        // A quick lift over the planted foot, then fold the knees into the landing.
        const rise = Math.sin(Math.PI * THREE.MathUtils.smoothstep(t, .04, .72));
        pose.position.y += .34 * rise;
        legL.rotation.x += .66 * rise;
        legR.rotation.x -= .45 * rise;
      }
      if (p.kick) legR.rotation.x = mix(legR.rotation.x, -p.kick);
      this.sword.rotation.x = this.weaponRest + (Math.PI - 0.15 - this.weaponRest) * p.blade * w;
    } else {
      armL.rotation.y = 0;
      if (this.onGround && !this.swimming && !this.skating && !this.rolling) {
        // Let the feet set the rhythm. Start and stop the lean with actual
        // speed, and turn the leading shoulder into a locked-on sidestep.
        const stride = THREE.MathUtils.smoothstep(horizontal, .2, RUN_SPEED);
        const side = (this.velocity.x * Math.cos(facing) - this.velocity.z * Math.sin(facing)) / RUN_SPEED;
        pose.rotation.x = .18 * stride;
        pose.rotation.z = -.13 * THREE.MathUtils.clamp(side, -1, 1) + .028 * stride * Math.sin(this.walkPhase);
        pose.position.y = .055 * stride * Math.sin(this.walkPhase) ** 2;
        if (!this.usingBow && !this.shielding) {
          const breath = Math.sin(game.elapsed * 2.8) * (1 - stride);
          pose.position.y += .014 * breath;
          armR.rotation.x += .038 * breath;
          armL.rotation.x += .028 * breath;
        }
      }
    }
    if (this.rolling) {
      // A forward roll: tuck in and flip head over heels around the middle of the body.
      const t = 1 - this.dodgeTimer / this.dodgeLength;
      // Ease the limbs back to their moving pose before steering returns.
      // A dash leans into flight and settles instead of ending a quarter-turn
      // face down and snapping upright on the next frame.
      const tuck = THREE.MathUtils.smoothstep(t, 0, .23) * (1 - THREE.MathUtils.smoothstep(t, .65, 1));
      if (this.hasDreamDash) {
        pose.rotation.set(.74 * tuck, 0, 0);
        pose.position.set(0, .08 * tuck, -.32 * tuck);
        armL.rotation.x = THREE.MathUtils.lerp(armL.rotation.x, .93, tuck);
        armR.rotation.x = THREE.MathUtils.lerp(armR.rotation.x, -1.82, tuck);
        legL.rotation.x = THREE.MathUtils.lerp(legL.rotation.x, -.62, tuck);
        legR.rotation.x = THREE.MathUtils.lerp(legR.rotation.x, .64, tuck);
      } else {
        const a = THREE.MathUtils.smoothstep(t, 0, 1) * Math.PI * 2;
        const c = .72;
        pose.rotation.set(a, 0, 0);
        pose.position.set(0, c - c * Math.cos(a) + .08 * tuck, -c * Math.sin(a));
        for (const limb of [armL, armR, legL, legR]) {
          limb.rotation.x = THREE.MathUtils.lerp(limb.rotation.x, -1.28, tuck);
        }
      }
    }
    // A little squash when landing from a jump.
    this.landTimer = Math.max(0, this.landTimer - dt);
    const squash = Math.sin((this.landTimer / 0.18) * Math.PI) * 0.12;
    pose.scale.set(1 + squash * 0.5, 1 - squash, 1 + squash * 0.5);
    this.updateTrail();
  }

  /** Leave a glowing swoosh behind the blade while swinging. */
  updateTrail() {
    if (!this.trail) return;
    if (!this.isAttacking || this.dead) return;
    if (!this.spinning && !this.move.strike) return; // casting a bolt: nothing is being swung
    this.model.root.updateMatrixWorld(true);
    if (!this.spinning && (this.move.kind === 'kick' || this.move.left)) {
      const limb = this.move.left ? this.model.armL : this.model.legR;
      const color = this.sword.userData.glow ?? '#ffe08a';
      this.trail.add(limb.localToWorld(_trailBase.set(0, -0.36, 0)), limb.localToWorld(_trailTip.set(0, -0.86, 0)), color);
      return;
    }
    const length = this.sword.userData.tip ?? 0.95;
    const base = this.sword.localToWorld(_trailBase.set(0, this.sword.userData.base ?? 0.35, 0));
    const tip = this.sword.localToWorld(_trailTip.set(0, length, 0));
    const color = this.counterSwing === this.swingId ? '#7af0ff' : this.spinning ? '#ffd23f' : this.move.slam ? '#ff9a3d' : (this.sword.userData.glow ?? '#e8fbff');
    this.trail.add(base, tip, color);
  }
}
