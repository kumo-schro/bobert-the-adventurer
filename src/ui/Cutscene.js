import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { createCharacter, poseWalk } from '../models/character.js';
import { createSword } from '../models/gear.js';
import { part } from '../models/character.js';
import { LOOKS } from '../models/people.js';
import { AURORA_BEATS, AURORA_PITCHES } from '../entities/songbook.js';
import { INTRO, ENDING, JUGGLING } from '../story.js';

const SEEN_KEY = 'bobert-intro-seen';
const TYPE_SPEED = 45; // letters a second
const _look = new THREE.Vector3();

/** Has this class's opening been seen in this browser? (Each class's is a bit different.) */
export function introSeen(cls) {
  try {
    const seen = (localStorage.getItem(SEEN_KEY) ?? '').split(',');
    return seen.includes(cls) || (cls === 'warrior' && seen.includes('1')); // ('1': from before there were classes)
  } catch {
    return true;
  }
}

/**
 * Shared bits for cutscenes: black bars top and bottom, a big caption, narration typed into the
 * bottom bar (Enter, Space or a click moves on), a fade to black and a Skip button (or Esc).
 * While one plays it counts as an open menu, so the player's controls are off. It moves the
 * camera itself (it updates after the camera rig).
 */
class Cutscene extends Entity {
  constructor(className) {
    super();
    this.playing = false;
    this.el = document.createElement('div');
    this.el.className = `cutscene ${className} hidden`;
    this.el.innerHTML = `
      <div class="cutscene-bar top"></div>
      <div class="cutscene-caption"></div>
      <div class="cutscene-bar bottom"><div class="cutscene-text"></div><div class="cutscene-next">▶</div></div>
      <div class="cutscene-fade"></div>
      <button class="cutscene-skip">Skip (Esc)</button>`;
    this.captionEl = this.el.querySelector('.cutscene-caption');
    this.textEl = this.el.querySelector('.cutscene-text');
    this.nextEl = this.el.querySelector('.cutscene-next');
    this.fadeEl = this.el.querySelector('.cutscene-fade');
    this.el.querySelector('.cutscene-skip').addEventListener('pointerdown', (e) => {
      e.stopPropagation();
      this.skipRequested = true;
    });
    document.body.append(this.el);
  }

  get isOpen() {
    return this.playing;
  }

  onAdd(game) {
    this.game = game;
    game.ui.push(this);
  }

  begin() {
    this.playing = true;
    this.skipRequested = false;
    this.el.classList.remove('hidden');
    document.body.classList.add('in-cutscene');
    this.caption('');
    this.narrate(null);
    this.fade(0);
  }

  end() {
    this.playing = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('in-cutscene');
    this.game.cameraRig?.snap();
  }

  caption(text) {
    this.captionEl.textContent = text;
    this.captionEl.classList.toggle('shown', !!text);
  }

  /** Narration in the bottom bar: pages typed out one at a time. onDone when the last is read. */
  narrate(pages, onDone = null) {
    this.pages = pages ?? [];
    this.page = 0;
    this.shown = 0;
    this.onNarrated = onDone;
    this.textEl.textContent = '';
    this.pageTime = 0;
  }

  get narrating() {
    return this.page < this.pages.length;
  }

  /** 0 = clear, 1 = black. */
  fade(amount) {
    this.fadeEl.style.opacity = amount;
  }

  updateNarration(dt, game) {
    if (!this.narrating) {
      this.nextEl.style.visibility = 'hidden';
      return;
    }
    const text = this.pages[this.page];
    const typing = this.shown < text.length;
    this.pageTime += dt;
    const advance = game.input.wasPressed('Enter', 'Space', 'NumpadEnter') || game.input.clicked;
    // Pages also move on by themselves after a while, so the scene keeps flowing.
    const auto = !typing && this.pageTime > 2.5 + text.length * 0.03;
    if (advance && typing) this.shown = text.length;
    else if (advance || auto) {
      this.page++;
      this.shown = 0;
      this.pageTime = 0;
      if (!this.narrating) {
        this.textEl.textContent = '';
        const done = this.onNarrated;
        this.onNarrated = null;
        done?.();
        return;
      }
    } else if (typing) this.shown = Math.min(text.length, this.shown + TYPE_SPEED * dt);
    this.textEl.textContent = this.pages[this.page].slice(0, Math.floor(this.shown));
    this.nextEl.style.visibility = typing ? 'hidden' : 'visible';
  }

  /** Point the camera from `from` at `at` (smoothly, unless snap). */
  aim(game, from, at, snap = false) {
    const cam = game.camera;
    if (snap) cam.position.copy(from);
    else cam.position.lerp(from, 0.08);
    this.lookAt = this.lookAt && !snap ? this.lookAt.lerp(at, 0.08) : at.clone();
    cam.lookAt(this.lookAt);
  }
}

/** A person (model only, no brain) for cutscenes: the prince, the soldiers. */
function figure(game, look, x, z, facing) {
  const model = createCharacter(look.colors);
  look.decorate?.(model);
  model.root.position.set(x, game.heightAt(x, z), z);
  model.root.rotation.y = facing;
  game.scene.add(model.root);
  return model;
}

/**
 * The intro: Bobert juggles swords for King Stuart in Tulane Kingdom... one flies off and hits the
 * prince. The king banishes him, and Tulane soldiers march him to Crestview Village while the
 * story is told. Plays once, for new players (after picking how Bobert looks). Lives at game.intro.
 */
export class Intro extends Cutscene {
  constructor() {
    super('intro');
  }

  onAdd(game) {
    super.onAdd(game);
    game.intro = this;
  }

  /** Play it as soon as nothing else is open (like the customization screen). */
  queue() {
    this.queued = true;
  }

  play() {
    const game = this.game;
    const tulane = game.tulane;
    this.queued = false;
    this.begin();
    this.phase = 'court';
    this.claps = 0;
    this.t = 0;
    const p = tulane.jugglerSpot;
    game.teleport(p.x, p.z, { facing: 0 }); // facing the king on his throne
    this.prince = figure(game, LOOKS.prince, tulane.princeSpot.x, tulane.princeSpot.z, Math.PI);
    // What Bobert juggles depends on his class: swords, fireballs conjured with magic, or stones.
    this.juggling = JUGGLING[game.player.class] ?? 'sword';
    this.swords = [0, 1, 2].map(() => {
      const s = jugglingThing(this.juggling);
      game.scene.add(s);
      return s;
    });
    this.fade(1);
    this.aim(game, new THREE.Vector3(p.x - 9, 4.5, p.z + 3), new THREE.Vector3(p.x, 1.6, p.z + 5), true);
  }

  update(dt, game) {
    if (!this.playing) {
      if (this.queued && !game.isUiOpen()) this.play();
      return;
    }
    if (this.skipRequested || game.input.wasPressed('Escape')) {
      this.finish(true);
      return;
    }
    this.t += dt;
    this.updateNarration(dt, game);
    if (this.phase === 'court') this.court(dt, game);
    else if (this.phase === 'fadeout') this.fadeOut(dt, game);
    else if (this.phase === 'march') this.march(dt, game);
    else if (this.phase === 'arrive') this.arrive(dt, game);
  }

  /** Juggling for the king... and the accident. */
  court(dt, game) {
    const t = this.t;
    const player = game.player;
    const p = player.object3d.position;
    const tulane = game.tulane;
    this.fade(Math.max(0, 1 - t));
    this.caption(t > 0.5 && t < 4 ? INTRO.kingdom : '');
    this.aim(game, new THREE.Vector3(p.x - 9, 4.5, p.z + 3), new THREE.Vector3(p.x, 1.6, p.z + 5));
    const head = new THREE.Vector3(tulane.princeSpot.x, 1.8, tulane.princeSpot.z);
    if (t < 4) {
      // An unfinished call. There should be one more clap just as the
      // last throw goes astray. His hands stay apart instead.
      const { armL, armR } = this.prince;
      const bar = (t - 1.9) / 1.6;
      const ready = THREE.MathUtils.smoothstep(t, 1.2, 1.75);
      const distance = Math.min(...AURORA_BEATS.slice(0, 3).map(b => Math.abs(bar - b)));
      const clap = 1 - THREE.MathUtils.smoothstep(distance, 0, .105);
      const angle = ready * (.76 * clap - .15);
      armL.rotation.set(-1.5 * ready, 0, -angle);
      armR.rotation.set(-1.5 * ready, 0, angle);
      if (this.claps < 3 && bar >= AURORA_BEATS[this.claps]) {
        game.sound.play('note', { pitch: AURORA_PITCHES[this.claps++], volume: .95 });
        const hands = this.prince.handL.getWorldPosition(new THREE.Vector3());
        game.particles.burst(hands, { count: 8, speed: 1.9, life: .38, gravity: -2, colors: ['#ffd95d', '#fff5ac'] });
      }
      // Three swords spinning through the air over Bobert's head; arms up.
      this.swords.forEach((s, i) => {
        if (i === 0 && t > 3.5) {
          // This one flies off... straight at the prince!
          const k = Math.min(1, (t - 3.5) / 0.45);
          s.position.lerpVectors(this.flyFrom ?? (this.flyFrom = s.position.clone()), head, k);
          s.rotation.x += dt * 20;
          return;
        }
        const a = t * 5 + (i * Math.PI * 2) / 3;
        s.position.set(p.x + Math.sin(a) * 0.7, p.y + 2.7 + Math.cos(a) * 0.7, p.z);
        s.rotation.set(0, 0, -a);
      });
      if (this.juggling === 'fireball') {
        // Fireballs leave little trails of sparks.
        this.sparkTimer = (this.sparkTimer ?? 0) - dt;
        if (this.sparkTimer <= 0) {
          this.sparkTimer = 0.06;
          for (const s of this.swords) game.particles?.burst(s.position.clone(), { count: 1, colors: ['#ffd23f', '#ff7a1a', '#ff4a12'], speed: 0.6, size: 0.1, life: 0.35, gravity: -1.5 });
        }
      }
      player.model.armL.rotation.x = player.model.armR.rotation.x = -2.6 + Math.sin(t * 10) * 0.2;
    }
    if (t >= 3.95 && !this.bonked) {
      this.bonked = true;
      game.sound?.play('thwack');
      const fire = this.juggling === 'fireball';
      game.particles?.burst(head, { count: fire ? 40 : 24, colors: fire ? ['#ffd23f', '#ff7a1a', '#ff4a12', '#ffffff'] : ['#ffffff', '#ffe66b'], speed: 4, size: 0.14 });
      for (const s of this.swords) s.position.y = Math.max(0.1, s.position.y - 2); // the others clatter down
      if (fire) for (const s of this.swords) s.visible = false; // ...or fizzle out
    }
    if (this.bonked) {
      const k = Math.min(1, (t - 3.95) / 0.5);
      this.prince.root.rotation.x = -Math.PI / 2 * k; // he topples over backwards
      for (const s of this.swords) {
        s.position.y = 0.1;
        s.rotation.set(Math.PI / 2, 0, s.rotation.z);
      }
    }
    if (t >= 4.8 && !this.kingSpoke) {
      this.kingSpoke = true;
      game.dialog.show('King Stuart', INTRO.king, { focus: game.kingNpc, onClose: () => this.toMarch() });
    }
  }

  /** Fade to black, then the march to Crestview with the story told on the way. */
  toMarch() {
    this.phase = 'fadeout';
    this.t = 0;
  }

  fadeOut(dt, game) {
    this.fade(Math.min(1, this.t / 0.8));
    if (this.t >= 0.9) this.startMarch(game);
  }

  startMarch(game) {
    this.clearCourt(game);
    const road = game.road.path; // from the plaza to the dock
    // Walk by distance along a smooth centerline. The tangent still exists at
    // the last waypoint, even if we have to stand and wait for the narrator.
    const path = new THREE.CatmullRomCurve3(road.slice().reverse().map(p => new THREE.Vector3(p.x, 0, p.z)));
    this.route = path;
    this.distance = Math.max(0, path.getLength() - 34);
    const start = path.getPointAt(this.distance / path.getLength());
    game.teleport(start.x, start.z);
    this.soldiers = [-1, 1].map(() => figure(game, LOOKS.soldier, start.x, start.z, 0));
    this.walk = 0;
    this.phase = 'march';
    this.t = 0;
    this.march(0, game);
    this.narrate(INTRO.narration(game.player.class), () => (this.storyDone = true));
  }

  /** Walking along the road between two soldiers. */
  march(dt, game) {
    this.fade(Math.max(0, 1 - this.t));
    const player = game.player;
    const pos = player.object3d.position;
    const speed = this.storyDone ? 6 : 2.2;
    const length = this.route.getLength();
    const step = Math.min(speed * dt, length - this.distance);
    this.distance += step;
    const u = this.distance / length;
    this.route.getPointAt(u, pos);
    pos.y = game.heightAt(pos.x, pos.z);
    const dir = this.route.getTangentAt(u);
    const facing = Math.atan2(dir.x, dir.z);
    player.model.root.rotation.y = facing;
    player.velocity.set(0, 0, 0);
    this.walk += step * 3;
    const stride = step ? .8 : 0;
    poseWalk(player.model, this.walk, stride);
    const side = new THREE.Vector3(dir.z, 0, -dir.x);
    this.soldiers.forEach((s, i) => {
      const o = i === 0 ? -1.6 : 1.6;
      s.root.position.set(pos.x + side.x * o, pos.y, pos.z + side.z * o);
      s.root.position.y = game.heightAt(s.root.position.x, s.root.position.z);
      s.root.rotation.y = facing;
      poseWalk(s, this.walk + i, stride);
    });
    this.aim(game, new THREE.Vector3(pos.x - dir.x * 6 + side.x * 5, pos.y + 4.5, pos.z - dir.z * 6 + side.z * 5), new THREE.Vector3(pos.x + dir.x * 3, pos.y + 1.2, pos.z + dir.z * 3), dt === 0);
    const arrived = u === 1;
    if (arrived && this.storyDone) {
      this.phase = 'arrive';
      this.t = 0;
      poseWalk(player.model, 0, 0);
      game.dialog.show('Tulane Soldier', INTRO.soldiers(game.player.class), { focus: { object3d: this.soldiers[1].root }, onClose: () => (this.soldiersLeave = true) });
    }
  }

  /** "Your new home, juggler." The soldiers march off, and the adventure begins. */
  arrive(dt, game) {
    const pos = game.player.object3d.position;
    this.aim(game, new THREE.Vector3(pos.x - 6, pos.y + 4, pos.z - 6), new THREE.Vector3(pos.x, pos.y + 1.2, pos.z));
    if (!this.soldiersLeave) return;
    this.leaveTime = (this.leaveTime ?? 0) + dt;
    this.caption(INTRO.village);
    this.walk += dt * 8;
    for (const s of this.soldiers) {
      s.root.rotation.y = Math.PI + Math.atan2(pos.x, pos.z);
      s.root.position.x += Math.sin(s.root.rotation.y) * 3 * dt;
      s.root.position.z += Math.cos(s.root.rotation.y) * 3 * dt;
      s.root.position.y = game.heightAt(s.root.position.x, s.root.position.z);
      poseWalk(s, this.walk, 0.8);
    }
    if (this.leaveTime > 2.8) this.finish(false);
  }

  clearCourt(game) {
    if (this.prince) game.scene.remove(this.prince.root);
    for (const s of this.swords ?? []) game.scene.remove(s);
    this.prince = null;
    this.swords = [];
  }

  /** Done (or skipped): Bobert is in Crestview Village, and the game begins. */
  finish(skipped) {
    const game = this.game;
    this.clearCourt(game);
    for (const s of this.soldiers ?? []) game.scene.remove(s.root);
    this.soldiers = [];
    if (game.dialog.isOpen) {
      game.dialog.onClose = null;
      game.dialog.close();
    }
    if (skipped || this.phase !== 'arrive') game.teleport(1.5, 3);
    // end() puts the camera behind Bobert. One push forward should take
    // a new player straight to their first quest, from either arrival.
    const here = game.player.object3d.position;
    const stall = game.village.merchantSpot;
    game.player.model.root.rotation.y = Math.atan2(stall.x - here.x, stall.z - here.z);
    try {
      const seen = new Set((localStorage.getItem(SEEN_KEY) ?? '').split(',').filter(Boolean));
      seen.add(game.player.class);
      if (!game.practice) localStorage.setItem(SEEN_KEY, [...seen].join(','));
    } catch {
      // storage blocked: it'll play again next time
    }
    this.phase = null;
    this.end();
    game.questLog?.toast(`Welcome to ${INTRO.village}!`, 4);
  }
}

/** Tulane's celebration after King Stuart is defeated. */
export class Ending extends Cutscene {
  constructor() {
    super('ending');
  }

  onAdd(game) {
    super.onAdd(game);
    game.ending = this;
  }

  play() {
    this.begin();
    this.t = 0;
    this.narrate(ENDING, () => this.close());
    this.game.player.wearCrown?.();
    this.game.sound?.play('quest');
  }

  close() {
    this.end();
    this.game.questLog?.toast('Bobert of Tulane! But someone is still locked in a cage in the courtyard...', 6);
  }

  update(dt, game) {
    if (!this.playing) return;
    if (this.skipRequested || game.input.wasPressed('Escape')) {
      this.close();
      return;
    }
    this.t += dt;
    this.updateNarration(dt, game);
    // Slowly circle round Bobert.
    const p = game.player.object3d.position;
    const a = this.t * 0.25;
    _look.set(p.x, p.y + 1.3, p.z);
    this.aim(game, new THREE.Vector3(p.x + Math.sin(a) * 6, p.y + 3, p.z + Math.cos(a) * 6), _look, this.t < 0.05);
  }
}

/** Something to juggle in the intro: a sword, a fireball (a mage conjures them) or a round stone. */
function jugglingThing(kind) {
  if (kind === 'fireball') {
    const ball = new THREE.Group();
    const outer = part(ball, [0.42, 0.42, 0.42], '#ff7a1a', [0, 0, 0], { emissive: '#ff5a14' });
    outer.material.emissiveIntensity = 1;
    const core = part(ball, [0.28, 0.28, 0.28], '#ffe66b', [0, 0, 0], { emissive: '#ffd23f' });
    core.material.emissiveIntensity = 1.2;
    core.rotation.set(0.6, 0.6, 0);
    for (const o of [outer, core]) o.castShadow = false;
    return ball;
  }
  if (kind === 'stone') {
    const stone = new THREE.Group();
    part(stone, [0.34, 0.34, 0.34], '#9d9a94', [0, 0, 0]);
    part(stone, [0.22, 0.4, 0.22], '#b9b4aa', [0, 0, 0]);
    part(stone, [0.4, 0.22, 0.22], '#a8a39a', [0, 0, 0]);
    return stone;
  }
  return createSword();
}
