import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { ActorCollider, pushOut } from '../core/collision.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { createCharacter, poseWalk, turnToward, mergeParts } from '../models/character.js';
import { RENDER } from '../config.js';

const WALK_SPEED = 2.4;
const HURRY_SPEED = 3.4; // when walking over to give a quest
const TALK_DISTANCE = 2.3; // how close they walk before speaking
const NEAR_DISTANCE = 3.5; // close enough to press T
const RADIUS = 0.4;
const kitePosition = new THREE.Vector3();

const markerMaterial = new THREE.MeshLambertMaterial({ emissive: '#ffb300', emissiveIntensity: 0.7 });
const EXCLAMATION = ['#', '#', '#', '.', '#'];
const QUESTION = ['###', '..#', '.##', '...', '.#.'];

function createMarker(rows) {
  const b = new VoxelBuilder();
  const size = 0.17;
  rows.forEach((row, r) => {
    [...row].forEach((cell, c) => {
      if (cell === '#') b.add((c - (row.length - 1) / 2) * size, (rows.length - 1 - r) * size, 0, '#ffd23f', size);
    });
  });
  const mesh = b.build({ castShadow: false, receiveShadow: false, material: markerMaterial });
  mesh.visible = false;
  return mesh;
}

/**
 * A townsperson. They stroll around (or stand still), stop and face you when you come
 * close, and talk when you press T.
 *
 *   new Npc({
 *     name: 'Pip', look: LOOKS.kid, position: { x, z },
 *     wander: { x: 0, z: 0, radius: 14 },   // or null to stand still
 *     quest,                                // a Quest (see quest/Quest.js), or `quests: [a, b]`, or…
 *     lines: ['Hello!'],                    // …just something to say
 *     onInteract: (game) => {},             // …or something else entirely (like a shop); return
 *                                           //   false to fall back to the usual quest talk
 *     interactText: 'Press T to shop',
 *     home: { x, z },                       // their front door: they go to bed there at night
 *   })
 *
 * If the quest has `seekDistance` > 0 the NPC walks over to you on their own when you're
 * that close. (Nobody does this right now: you go to them.)
 */
export class Npc extends Entity {
  constructor({
    name,
    look,
    position,
    wander = null,
    quest = null,
    lines = [],
    onInteract = null,
    interactText = null,
    startDelay = 0,
    facing = 0,
    home = null,
    quests = null,
    onTalk = null,
    createModel = null, // for animal friends (see models/critters.js); otherwise a person in `look`
  }) {
    super();
    this.name = name;
    // One quest, or a list given one after another (`quests`).
    this.quests = quests ?? (quest ? [quest] : []);
    for (const q of this.quests) q.giver = this;
    this.lines = lines;
    this.onInteract = onInteract;
    this.onTalk = onTalk; // called every time you talk to them (before anything else)
    this.interactText = interactText ?? `Press T to talk to ${name}`;
    this.wander = wander;
    this.home = home;
    this.asleep = false;
    this.zzzTimer = 0;
    this.object3d.position.set(position.x, position.y ?? 0, position.z);
    this.onGround = position.y === undefined; // (stands on the ground, wherever that is: see onAdd)

    this.model = createModel ? createModel() : createCharacter(look.colors);
    look?.decorate?.(this.model);
    // Leave carried things (the Herald's trumpet, Ward's axe, an armful of
    // books) in place, and leave the fish and gecko to their own animations.
    if (!createModel) {
      this.freeHand = this.model.handR.children.length ? 1 : -1;
      this.wave = 0;
      this.greeted = false;
    }
    if (!createModel) mergeParts(this.model.root); // far fewer draw calls for a crowd of townsfolk
    this.object3d.add(this.model.root);
    this.model.root.rotation.y = facing;
    // People who stand in one place (shopkeepers) walk back to it in the morning.
    this.post = wander ? null : { x: position.x, z: position.z, facing };

    this.markers = { '!': createMarker(EXCLAMATION), '?': createMarker(QUESTION) };
    this.object3d.add(this.markers['!'], this.markers['?']);

    this.state = 'idle';
    this.pauseTimer = startDelay || 1 + Math.random() * 2;
    this.target = null;
    this.walkPhase = 0;
    this.stuckTimer = 0;
    this.collider = new ActorCollider(position.x, position.z, RADIUS);
    this.collider.moving = true;
    this.collider.sound = false;
  }

  /** The quest this person is on right now (the first one not finished yet), or null. */
  get quest() {
    if (this.quests.length < 2) return this.quests[0] ?? null;
    // (A quest waiting to be handed in comes first: an old save can have a later one ready before an earlier one is done.)
    return this.quests.find((q) => q.stage === 'turnIn') ?? this.quests.find((q) => q.stage !== 'complete') ?? this.quests.at(-1) ?? null;
  }

  onAdd(game) {
    this.game = game;
    const pos = this.object3d.position;
    if (this.onGround) pos.y = game.heightAt(pos.x, pos.z);
    game.colliders.push(this.collider);
  }

  onRemove(game) {
    game.colliders.splice(game.colliders.indexOf(this.collider), 1);
  }

  /** Hide (or bring back) this person: invisible, and you can't talk to them or bump into them. */
  setHidden(hidden) {
    this.hidden = hidden;
    this.object3d.visible = !hidden;
    const pos = this.object3d.position;
    this.collider.move(hidden ? 1e6 : pos.x, hidden ? 1e6 : pos.z, this.game?.colliders);
  }

  offerTalk(game, distance) {
    // A passer-by shouldn't steal a conversation as the player stops at
    // their quest marker. Walking right up to someone else still works.
    const log = game.questLog;
    const tracked = log?.entries.get(log.tracked)?.target === this;
    const score = tracked ? distance * .45 : distance;
    game.dialog.offerInteraction(this.interactText, score, () => this.talk(game));
  }

  talk(game) {
    this.onTalk?.(game);
    if (this.onInteract && this.onInteract(game) !== false) return;
    const { pages, onClose } = this.quest ? this.quest.dialogFor(this) : { pages: this.lines };
    this.say(game, pages, onClose);
  }

  /** Show some lines from this person (turning to face you while you read). */
  say(game, pages, onClose) {
    this.state = 'talking';
    game.dialog.show(this.name, pages, {
      focus: this,
      onClose: () => {
        this.state = 'idle';
        this.pauseTimer = 2;
        onClose?.();
      },
    });
  }

  /** Walk to a new spot and stand there from now on (even while you're standing close by). */
  moveTo({ x, z, facing = 0 }) {
    this.post = { x, z, facing };
    this.errand = true;
    this.stuckTimer = 0;
    this.returnTimer = 0;
  }

  goToSleep() {
    this.greeted = false;
    this.asleep = true;
    this.stuckTimer = 0;
    // The quest arrow follows us home even when we're too far away to watch the walk.
    const { x, z } = this.home;
    this.object3d.position.set(x, this.game.heightAt(x, z), z);
    this.object3d.visible = false;
    this.collider.move(1e6, 1e6, this.game.colliders); // out of the way
  }

  wakeUp() {
    this.asleep = false;
    this.object3d.visible = true;
    this.collider.move(this.home.x, this.home.z, this.game.colliders);
    this.target = null;
    this.pauseTimer = 1 + Math.random() * 2;
  }

  /** Little "z"s floating up from the front door. */
  snore(dt, game) {
    this.zzzTimer -= dt;
    if (this.zzzTimer > 0) return;
    this.zzzTimer = 1.4;
    game.particles?.burst(new THREE.Vector3(this.home.x, this.object3d.position.y + 2.6, this.home.z), {
      count: 1,
      colors: ['#ffffff', '#bfe6ff'],
      speed: 0.3,
      size: 0.22,
      life: 2.2,
      gravity: -0.8,
    });
  }

  /** Pick somewhere new to stroll to. */
  pickTarget() {
    const { x, z, radius } = this.wander;
    const a = Math.random() * Math.PI * 2;
    const r = Math.sqrt(Math.random()) * radius;
    this.target = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r };
  }

  walkToward(tx, tz, speed, dt, game) {
    const pos = this.object3d.position;
    const dx = tx - pos.x;
    const dz = tz - pos.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.05) return dist;
    const x = pos.x, y = pos.y, z = pos.z;
    const nx = pos.x + (dx / dist) * speed * dt;
    const nz = pos.z + (dz / dist) * speed * dt;
    // Up a gentle slope, but not up a cliff.
    if (game.heightAt(nx, nz) <= pos.y + 0.6) {
      pos.x = nx;
      pos.z = nz;
    }
    pushOut(pos, RADIUS, game.colliders, this.collider);
    pos.y = game.heightAt(pos.x, pos.z);
    turnToward(this.model, Math.atan2(dx, dz), dt);
    // Bumped into a house? Give up on this spot after a moment.
    const movedSq = (pos.x - x) ** 2 + (pos.y - y) ** 2 + (pos.z - z) ** 2;
    this.stuckTimer = movedSq < (speed * dt * 0.3) ** 2 ? this.stuckTimer + dt : 0;
    this.moving = speed;
    return dist;
  }

  // A greeting on arrival, not every time Bobert steps across the talk radius.
  // Only the joints move. Walking, errands and quest targeting keep their turns.
  greet(dt, game, dist, dx, dz) {
    const { head, root, armL, armR } = this.model;
    const side = this.freeHand, arm = side < 0 ? armR : armL;
    const talking = this.state === 'talking';
    const p = game.player, pos = this.object3d.position;
    const near = dist < 4.5 && !p.dead && !p.boat && !p.swimming && !this.errand;
    const calm = game.effects.reduced;
    if (near && !this.greeted && !this.moving) {
      this.greeted = true;
      this.wave = 1;
    }
    if (!near || calm || talking || this.moving) this.wave = 0;
    this.wave = Math.max(0, this.wave - dt * .72);
    const u = 1 - this.wave;
    const hello = Math.min(1, u * 5, this.wave * 4);
    const kites = game.livingLand?.kites;
    // Follow Bobert up first, then the carp once he's back on his feet.
    const watching = kites?.visible && (p.onGround || !near) && !talking && !this.moving && !calm &&
      kites.position.distanceToSquared(pos) < 9 ** 2;
    let height = p.object3d.position.y - pos.y;
    if (watching) {
      kites.children[0].getWorldPosition(kitePosition);
      dx = kitePosition.x - pos.x;
      dz = kitePosition.z - pos.z;
      height = kitePosition.y - pos.y - 1.55;
      dist = Math.hypot(dx, dz);
    }
    const follow = watching ? 1 : near && !talking ? 1 - THREE.MathUtils.smoothstep(dist, 3.5, 4.5) : 0;
    const a = follow ? Math.atan2(dx, dz) - root.rotation.y : 0;
    const cold = game.weather?.kind === 'snow';
    const wet = game.weather?.kind === 'rain' || game.weather?.kind === 'lightning';
    const look = follow ? follow * THREE.MathUtils.clamp(Math.atan2(height, dist), -.32, .5) : 0;
    const nod = talking ? .08 * Math.sin(game.elapsed * 5) : .12 * hello;
    const gaze = follow ? THREE.MathUtils.clamp(Math.atan2(Math.sin(a), Math.cos(a)), -.64, .64) : 0;
    const blend = 1 - Math.exp(-dt * 10);
    const pitch = talking ? nod : nod - look + (cold || wet ? .11 : 0);
    head.rotation.x += ((calm ? 0 : pitch) - head.rotation.x) * blend;
    head.rotation.y += (gaze * follow - head.rotation.y) * blend;
    head.rotation.z = side * hello * .13;
    arm.rotation.z = side * hello * (2.35 + .32 * Math.sin(15 * u));
    if (talking) arm.rotation.x = -.9 + (calm ? 0 : Math.sin(game.elapsed * 6) * .25);
    else if (!this.moving && !calm) {
      // Hold a hat in the rain, tuck a hand inside a scarf in the snow.
      arm.rotation.x = (1 - hello) * (wet ? -2.22 : cold ? -1.05 : 0);
      if (wet || cold) arm.rotation.z -= side * .31 * (1 - hello);
    }
  }

  update(dt, game) {
    this.quest?.update?.(dt, game); // some quests need to keep an eye on things (like a duel)
    if (this.hidden) return; // off doing something else (Master Oak, mid-duel)
    const pos = this.object3d.position;
    const player = game.player;
    const p = player.object3d.position;
    const dx = p.x - pos.x;
    const dz = p.z - pos.z;
    const dist = Math.hypot(dx, dz);
    this.moving = 0;
    if (dist > 7) this.greeted = false;

    // Bedtime: villagers with a home walk back to their front door and go inside at night.
    const bedtime = this.home && game.dayNight?.isNight;
    const distant = dist > RENDER.npcDrawDistance + 30;
    if (this.asleep) {
      if (!bedtime) this.wakeUp();
      else if (!distant) this.snore(dt, game);
      return;
    }

    // Quests, bedtime and errands still advance on other islands. Skip invisible strolls.
    if (distant && this.state !== 'talking' && !this.errand && (!this.post || Math.hypot(this.post.x - pos.x, this.post.z - pos.z) < 0.3)) {
      if (bedtime) this.goToSleep();
      this.pauseTimer = Math.max(0, this.pauseTimer - dt);
      this.object3d.visible = false;
      return;
    }

    if (this.state === 'talking') {
      turnToward(this.model, Math.atan2(dx, dz), dt);
      player.face(pos.x, pos.z, dt);
    } else if (!game.isUiOpen() && !player.dead) {
      const seek = this.quest?.seekDistance ?? 0;
      this.pauseTimer -= dt;
      if (seek > 0 && dist < seek && this.pauseTimer <= 0) {
        // Hurry over to the player to talk.
        if (dist > TALK_DISTANCE) this.walkToward(p.x, p.z, HURRY_SPEED, dt, game);
        else this.talk(game);
      } else if (bedtime) {
        // Off to bed (you can still say goodnight on the way).
        const left = this.walkToward(this.home.x, this.home.z, WALK_SPEED * 1.3, dt, game);
        if (left < 0.4 || this.stuckTimer > 1.5) this.goToSleep();
        else if (dist < NEAR_DISTANCE) this.offerTalk(game, dist);
      } else if (this.errand) {
        // On the way to a new post (moveTo): keep walking, whoever is near.
        const left = this.walkToward(this.post.x, this.post.z, WALK_SPEED, dt, game);
        this.returnTimer += dt;
        if (left < 0.3 || this.stuckTimer > 2 || this.returnTimer > 15) {
          if (left >= 0.3) pos.set(this.post.x, this.onGround ? game.heightAt(this.post.x, this.post.z) : pos.y, this.post.z);
          this.errand = false;
          this.returnTimer = 0;
        }
      } else if (dist < NEAR_DISTANCE) {
        turnToward(this.model, Math.atan2(dx, dz), dt, 5);
        this.offerTalk(game, dist);
      } else if (this.post && Math.hypot(this.post.x - pos.x, this.post.z - pos.z) > 0.3) {
        this.walkToward(this.post.x, this.post.z, WALK_SPEED, dt, game); // back to work!
        this.returnTimer = (this.returnTimer ?? 0) + dt;
        // Can't find the way round a house? Just turn up at work (nobody's looking).
        if (this.stuckTimer > 2 || this.returnTimer > 15) pos.set(this.post.x, this.onGround ? game.heightAt(this.post.x, this.post.z) : pos.y, this.post.z);
      } else if (this.post) {
        this.returnTimer = 0;
        turnToward(this.model, this.post.facing, dt, 4);
      } else if (this.wander && this.pauseTimer <= 0) {
        if (!this.target) this.pickTarget();
        const left = this.walkToward(this.target.x, this.target.z, WALK_SPEED, dt, game);
        if (left < 0.3 || this.stuckTimer > 0.6) {
          this.target = null;
          this.stuckTimer = 0;
          this.pauseTimer = 2 + Math.random() * 4;
        }
      }
    }

    if (!this.asleep) this.collider.move(pos.x, pos.z, game.colliders);

    // Far from the camera: skip drawing and posing them (each person is lots of little parts).
    const cam = game.camera.position;
    const far = cam.distanceToSquared(pos) > RENDER.npcDrawDistance ** 2;
    this.object3d.visible = !far && !this.asleep && !this.hidden;
    if (!this.object3d.visible) return;

    if (!this.freeHand || this.state === 'talking' || !(game.uiWasOpen || game.isUiOpen())) {
      this.walkPhase += this.moving * dt * 1.6;
      poseWalk(this.model, this.walkPhase, this.moving > 0 ? 0.7 : 0);
      this.model.idle?.(game.elapsed);
      if (this.freeHand) this.greet(dt, game, dist, dx, dz);
      else if (this.state === 'talking') this.model.armR.rotation.x = -0.9 + Math.sin(game.elapsed * 6) * 0.25;
    }

    // Quest marker bobs and spins above their head.
    const symbol = this.state === 'talking' ? null : this.quest?.marker;
    for (const key in this.markers) {
      const marker = this.markers[key];
      marker.visible = key === symbol;
      if (!marker.visible) continue;
      marker.position.y = 2.75 + Math.sin(game.elapsed * 3) * 0.12;
      marker.rotation.y += dt * 2;
    }
  }
}
