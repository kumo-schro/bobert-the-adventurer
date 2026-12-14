import { Group, Vector3 } from 'three';
import { Entity } from '../core/Entity.js';
import { mergeParts, part } from '../models/character.js';

const gold = '#ffca49', cream = '#fff5bd', ink = '#21354c', jade = '#19877e';
const sky = '#5be8ff', coral = '#ff637a';

function group(parent, x = 0, y = 0, z = 0) {
  const g = new Group();
  g.position.set(x, y, z);
  parent.add(g);
  return g;
}

function glow(parent, size, color, at) {
  const mesh = part(parent, size, color, at, { emissive: color });
  mesh.castShadow = false;
  mesh.material.emissiveIntensity = .65;
  return mesh;
}

function ground(game, { x, z }, dx = 0, dz = 0) {
  return new Vector3(x + dx, game.heightAt(x + dx, z + dz), z + dz);
}

function burst(game, spot, color) {
  game.particles.burst(spot, {
    colors: [color, cream, '#ffffff'], count: 24, size: .13, speed: 3.4, life: 1.1, gravity: -2,
  });
}

// Register before Dialog so that moving and pressing Use in the same frame
// always acts on the nearest control. Only build a puzzle on the first visit.
class SeasonPuzzle extends Entity {
  constructor(trials, ids, center) {
    super();
    this.trials = trials;
    this.ids = ids;
    this.object3d.position.copy(center);
    this.object3d.visible = false;
  }

  get state() { return this.trials.state; }
  get questPosition() { return this.object3d.position; }
  get step() { return this.ids.findIndex(id => !this.state?.found.includes(id)); }
  get progress() { return this.ids.filter(id => this.state.found.includes(id)).length + '/3'; }
  get solved() { return this.step < 0; }

  finishStep(game, spot, color, message) {
    this.state.found.push(this.ids[this.step]);
    burst(game, spot, color);
    game.sound.play(this.solved ? 'quest' : 'spirit');
    game.questLog.toast(message + ' · ' + this.progress);
    game.onStoryStep();
  }

  offer(game, spot, action, use, reach = 2) {
    const p = game.player;
    if (p.dead || !p.onGround || p.boat || p.swimming || p.rolling || p.stunTimer || game.isUiOpen()) return;
    const d = p.object3d.position.distanceTo(spot);
    if (d <= reach) game.dialog.offerInteraction('Press T to ' + action, d, use);
  }

  update(dt, game) {
    if (!this.state) return;
    const near = this.object3d.position.distanceToSquared(game.player.object3d.position) < 82 ** 2;
    this.object3d.visible = near && (this.trials.puzzle === this || this.solved);
    if (!this.object3d.visible) return;
    if (!this.built) {
      this.build(game);
      mergeParts(this.object3d);
      this.built = true;
    }
    this.animate(game, game.effects.reduced ? 0 : game.elapsed, dt);
  }
}

// Three cups share a root. A small shoot can drink in one pour. The two
// taller vines need a combination, and a spill only empties the current one.
const thirst = [2, 4, 5];
const drops = n => n + (n === 1 ? ' drop' : ' drops');

class Garden extends SeasonPuzzle {
  get clue() {
    const water = this.state.water ?? 0;
    return 'Bloomwake · Give the vine ' + drops(thirst[this.step] - water) +
      (water ? ' in 1 pour' : ' in up to 2 pours');
  }

  build(game) {
    // Water runs through one shared channel to the waiting flower.
    const root = this.object3d;
    part(root, [6.82, .1, .44], ink, [0, .06, 1.38]);
    part(root, [6.62, .08, .22], sky, [0, .1, 1.38]);
    this.cups = thirst.map((_, i) => {
      const x = (i - 1) * 3.2;
      const cup = group(this.object3d, x);
      part(cup, [2.35, .14, 1.92], ink, [0, .09, 0]);
      part(cup, [.4, .1, .77], jade, [0, .06, 1.1]);
      part(cup, [.2, .08, .7], sky, [0, .1, 1.08]);
      part(cup, [2.1, .15, 1.67], gold, [0, .18, 0]);
      part(cup, [1.94, .09, 1.48], '#123b6b', [0, .26, 0]);
      const beads = group(cup);
      for (let j = 0; j <= i; j++) {
        const dx = (j - i / 2) * .58;
        glow(beads, [.34, .43, .34], sky, [dx, .71, 0]).rotation.z = Math.PI / 4;
        part(beads, [.11, .25, .11], cream, [dx, .99, 0]);
      }
      return { spot: ground(game, this.questPosition, x), beads };
    });
    this.vines = thirst.map((amount, i) => {
      const x = (i - 1) * 3.2, z = i === 1 ? 2.65 : 4;
      const plant = group(this.object3d, x, 0, z);
      const channel = z - 1.38;
      part(plant, [.44, .1, channel], ink, [0, .065, -channel / 2]);
      const stream = glow(plant, [.2, .08, channel], sky, [0, .105, -channel / 2]);
      part(plant, [1.72, .24, 1.48], '#694256', [0, .12, 0]);
      part(plant, [1.44, .14, 1.2], '#b56142', [0, .27, 0]);
      for (const side of [-1, 1]) {
        part(plant, [.43, .16, 1.12], '#49c472', [side * .56, .39, -.25]).rotation.y = -.77 * side;
      }
      const stem = group(plant, 0, .26);
      const h = 1.1 + amount * .43;
      part(stem, [.23, h, .23], '#1d8355', [0, h / 2, 0]);
      for (let j = 0; j < amount; j++) {
        const side = j % 2 ? -1 : 1;
        part(stem, [1.02, .23, .44], j % 2 ? '#7ee644' : '#30ce85', [side * .45, j * .43 + .35, 0]).rotation.z = side * .54;
      }
      const bloom = group(stem, 0, h);
      for (let j = 0; j < 8; j++) {
        const a = j * Math.PI / 4;
        part(bloom, [.52, .85, .33], j % 2 ? '#ff98bc' : '#ff427a', [.63 * Math.sin(a), .63 * Math.cos(a), 0]).rotation.z = -a;
      }
      glow(bloom, [.72, .72, .54], gold, [0, 0, 0]).rotation.z = Math.PI / 4;
      stem.scale.y = .22;
      const gauge = group(plant, 0, 2.4);
      part(gauge, [amount * .52 + .3, .8, .13], ink, [0, 0, -.13]);
      part(gauge, [amount * .52 + .41, .19, .18], gold, [0, .4, -.12]);
      part(gauge, [.34, .34, .13], gold, [0, -.44, -.12]).rotation.z = Math.PI / 4;
      const slots = Array.from({ length: amount }, (_, j) =>
        glow(gauge, [.32, .32, .32], sky, [(j - (amount - 1) / 2) * .52, 0, 0]));
      for (const slot of slots) slot.rotation.z = Math.PI / 4;
      return { stem, bloom, gauge, slots, stream };
    });
  }

  pour(game, amount, spot) {
    const water = (this.state.water ?? 0) + amount;
    const need = thirst[this.step];
    game.sound.play('note', { pitch: .8 + amount * .2 });
    burst(game, spot, sky);
    if (water === need) {
      delete this.state.water;
      const flower = this.vines[this.step].stem.getWorldPosition(new Vector3());
      this.finishStep(game, flower.setY(flower.y + 2), coral, 'A vine bloomed!');
    } else if (!this.state.water && need - amount > this.cups.length) {
      game.questLog.toast('That leaves ' + drops(need - amount) + ' for one cup. Try a bigger first pour.');
    } else if (water > need || this.state.water) {
      delete this.state.water;
      game.questLog.toast((water > need ? 'Too much!' : 'Too little!') + ' Try ' + drops(need) + ' in two pours.');
      game.onStoryStep();
    } else {
      this.state.water = water;
      game.onStoryStep();
    }
  }

  animate(game, t, dt) {
    const step = this.step;
    for (const [i, cup] of this.cups.entries()) {
      cup.beads.visible = !this.solved;
      cup.beads.position.y = .11 * Math.sin(3 * t + i);
      if (!this.solved) this.offer(game, cup.spot, 'pour ' + drops(i + 1), () => this.pour(game, i + 1, cup.spot));
      const { stem, bloom, gauge, slots, stream } = this.vines[i];
      const open = this.state.found.includes(this.ids[i]);
      const water = step === i ? this.state.water ?? 0 : 0;
      const height = open ? 1 : .22 + water / slots.length * .6;
      stem.scale.y += (height - stem.scale.y) * (game.effects.reduced ? 1 : 1 - Math.exp(-8 * dt));
      bloom.scale.setScalar(open ? 1 : .48);
      bloom.quaternion.copy(game.camera.quaternion);
      stream.visible = open || i === step;
      gauge.visible = step === i;
      gauge.position.y = 2.24 + water * .37;
      gauge.quaternion.copy(game.camera.quaternion);
      slots.forEach((slot, j) => {
        slot.material.emissiveIntensity = j < water ? 1.4 : 0;
        slot.material.color.set(j < water ? sky : '#f6edd5');
      });
    }
  }
}

// The old beacons become one continuous ray. The aiming beam always
// points away from Bobert. A hit snaps to the centre of the next beacon.
class SunPath extends SeasonPuzzle {
  get questPosition() { return this.beacons[this.step]?.spot ?? this.object3d.position; }
  get clue() {
    return 'Sunspire · Circle ' + this.beacons[this.step].name + '. Shine through the gold hoop';
  }

  constructor(trials, ids, center) {
    super(trials, ids, center);
    const { game } = trials;
    const { stations, forge } = game.summer;
    this.beacons = stations.map((s, i) => {
      const next = stations[i + 1] ?? forge;
      const dx = next.x - s.x, dz = next.z - s.z;
      return {
        name: ['Sunrise', 'Noon', 'Sunset'][i], spot: ground(game, s),
        angle: Math.atan2(dx, dz), length: Math.hypot(dx, dz),
      };
    });
  }

  build() {
    for (const b of this.beacons) {
      const lamp = group(this.object3d);
      lamp.position.subVectors(b.spot, this.object3d.position);
      lamp.position.y += 3.9;
      // Two chevrons at Bobert's feet show which
      // side he is aiming from when the beacon hides the beam.
      const compass = b.compass = group(lamp, 0, -3.8);
      for (let i = 0; i < 2; i++) for (const side of [-1, 1]) {
        glow(compass, [.76, .07, .19], gold, [side * .24, 0, -1.85 - i * .6]).rotation.y = side * .69;
      }
      glow(lamp, [.39, .39, .39], cream, [0, 0, 0]).rotation.z = Math.PI / 4;
      const line = b.line = group(lamp);
      glow(line, [.18, .18, 1], cream, [0, 0, .5]);
      b.glint = glow(lamp, [.4, .4, .4], cream, [0, 0, 0]);
      const aura = glow(line, [.44, .44, 1], gold, [0, 0, .5]);
      aura.material.transparent = true;
      aura.material.opacity = .26;
      aura.material.depthWrite = false;
      const aim = group(lamp);
      aim.rotation.y = b.angle;
      const hoop = b.hoop = group(aim, 0, 0, 4.1);
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12;
        const x = Math.sin(a), y = Math.cos(a);
        part(hoop, [.42, .21, .24], i % 3 ? gold : cream, [1.45 * x, 1.45 * y, 0]).rotation.z = -a;
        if (i % 3 === 0) part(hoop, [.23, .56, .23], '#ff9221', [1.88 * x, 1.88 * y, 0]).rotation.z = -a;
      }
      b.star = glow(hoop, [.58, .58, .33], cream, [0, 0, 0]);
      b.star.rotation.z = Math.PI / 4;
    }
  }

  animate(game, t) {
    const p = game.player.object3d.position;
    for (const [i, b] of this.beacons.entries()) {
      const active = i === this.step;
      const lit = this.state.found.includes(this.ids[i]);
      const angle = Math.atan2(b.spot.x - p.x, b.spot.z - p.z);
      const aligned = Math.cos(angle - b.angle) > .935;
      b.line.visible = lit || active;
      b.line.rotation.y = lit ? b.angle : angle;
      b.line.scale.z = lit ? b.length : 6.8;
      b.compass.visible = active;
      b.compass.rotation.y = angle;
      b.glint.visible = b.line.visible;
      const span = b.line.scale.z * (t ? (t * (lit ? .36 : .8)) % 1 : .5);
      b.glint.position.set(Math.sin(b.line.rotation.y) * span, 0, Math.cos(b.line.rotation.y) * span);
      b.glint.rotation.z = t * 3;
      b.hoop.visible = active;
      b.hoop.rotation.z = t * .28;
      b.star.visible = aligned;
      b.hoop.scale.setScalar(aligned ? 1.2 : 1);
      if (!active) continue;
      this.offer(game, b.spot, aligned ? 'send the light!' : 'check your aim', () => {
        if (!aligned) {
          game.questLog.toast('Circle the beacon. Stand opposite the hoop to light its star.');
          return;
        }
        this.finishStep(game, b.star.getWorldPosition(new Vector3()), gold, 'Sunlight caught!');
      }, 5);
    }
  }
}

// Sliding leaf at the end of Wind Road. The four arrow pads blow *inward*.
// Every square reachable from the start has a route to every star. No
// undo button, timer, or loss of the previous star if a gust goes astray.
const rocks = [[-2, -1], [0, -2], [1, 0]];
const stars = [[-2, 0], [2, 2], [1, -1]];
const blocked = (x, z) => Math.max(Math.abs(x), Math.abs(z)) > 2 || rocks.some(([a, b]) => a === x && b === z);

function star(parent, color) {
  for (let i = 0; i < 4; i++) {
    part(parent, [.19, .09, i % 2 ? .68 : .98], color, [0, 0, 0]).rotation.y = i * Math.PI / 4;
  }
}

class WindMosaic extends SeasonPuzzle {
  get clue() { return 'Amberfall · Use the fans to land the leaf on each star · ' + this.progress; }
  get square() {
    return this.state.leaf ?? (this.solved ? stars.at(-1) : stars[this.step - 1] ?? [-1, 0]);
  }

  build(game) {
    const root = this.object3d;
    part(root, [5.54, .09, 5.54], gold, [0, .06, 0]);
    part(root, [5.4, .12, 5.4], ink, [0, .08, 0]);
    for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) {
      part(root, [.94, .08, .94], (x + z) % 2 ? jade : '#196369', [x, .17, z]);
      if (!blocked(x, z)) continue;
      part(root, [.9, .49, .9], '#654053', [x, .45, z]);
      part(root, [.71, .17, .71], '#a57878', [x, .75, z]);
      part(root, [.36, .09, .36], '#ffd37a', [x, .86, z]).rotation.y = Math.PI / 4;
    }
    this.fans = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dz]) => {
      const x = -dx * 3.6, z = -dz * 3.6;
      const pad = group(root, x, 0, z);
      pad.rotation.y = Math.atan2(dx, dz);
      part(pad, [1.9, .12, 1.55], ink, [0, .08, 0]);
      const wheel = group(pad, 1.05, .92);
      part(pad, [.1, 1, .1], '#773f28', [1.05, .5, 0]);
      part(wheel, [.2, .2, .25], cream, [0, 0, 0]);
      for (let i = 0; i < 4; i++) {
        const a = i * Math.PI / 2;
        part(wheel, [.26, .42, .09], i % 2 ? coral : gold, [.32 * Math.sin(a), .32 * Math.cos(a), .07]).rotation.z = .46 - a;
      }
      for (const sign of [-1, 1]) {
        glow(pad, [.85, .08, .24], gold, [sign * .29, .19, .16]).rotation.y = sign * .73;
      }
      return { dx, dz, wheel, spot: ground(game, this.questPosition, x, z) };
    });
    this.goal = group(root);
    star(this.goal, cream);
    glow(this.goal, [.43, .16, .43], gold, [0, .069, 0]).rotation.y = Math.PI / 4;
    this.beacon = group(root);
    star(this.beacon, gold);
    glow(this.beacon, [.38, .13, .38], cream, [0, 0, 0]).rotation.y = Math.PI / 4;
    this.leaf = group(root);
    for (let i = -2; i <= 2; i++) {
      const a = i * .85;
      part(this.leaf, [.28, .13, .62 - Math.abs(i) * .065], i % 2 ? '#ffab20' : '#ff5323',
        [Math.sin(a) * .24, 0, Math.cos(a) * .24]).rotation.y = a;
    }
    glow(this.leaf, [.085, .09, .84], gold, [0, .06, -.1]);
    const [x, z] = this.square;
    this.leaf.position.set(x, .52, z);
  }

  gust(game, { dx, dz }) {
    let [x, z] = this.square;
    if (blocked(x + dx, z + dz)) {
      game.questLog.toast('The leaf is blocked. Use a different fan.');
      return;
    }
    do { x += dx; z += dz; } while (!blocked(x + dx, z + dz));
    this.state.leaf = [x, z];
    game.sound.play('leaves');
    const [gx, gz] = stars[this.step];
    if (x === gx && z === gz) {
      delete this.state.leaf;
      const spot = ground(game, this.questPosition, x, z);
      this.finishStep(game, spot.setY(spot.y + .5), '#ff8129', 'Star swept up!');
    }
  }

  animate(game, t, dt) {
    const [x, z] = this.square;
    const pos = this.leaf.position;
    const ease = game.effects.reduced ? 1 : 1 - Math.exp(-10 * dt);
    pos.x += (x - pos.x) * ease;
    pos.z += (z - pos.z) * ease;
    pos.y = .58 + .08 * Math.sin(t * 3) + .27 * Math.hypot(x - pos.x, z - pos.z);
    this.leaf.rotation.z = .27 * Math.sin(t * 4);
    this.beacon.visible = this.goal.visible = !this.solved;
    if (this.solved) return;
    const [gx, gz] = stars[this.step];
    this.goal.position.set(gx, .35 + .06 * Math.sin(t * 3), gz);
    this.goal.rotation.y = t * .95;
    this.beacon.position.set(gx, 2.7 + .17 * Math.sin(t * 3), gz);
    this.beacon.quaternion.copy(game.camera.quaternion);
    this.beacon.rotateX(Math.PI / 2);
    for (const fan of this.fans) {
      fan.wheel.rotation.z = t * 2.8;
      this.offer(game, fan.spot, 'blow the leaf along the arrow', () => this.gust(game, fan), 1.85);
    }
  }
}

// Echo the ice in your own time. The shape, height and number of crystals
// identify each pitch without colour or sound. Use the snowflake to replay
// a full phrase, even halfway through answering it.
const tunes = [[0, 2], [2, 1, 0], [0, 1, 2, 1]];
const pitches = [1, 1.25, 1.5];
const names = ['low', 'middle', 'high'];

class IceSong extends SeasonPuzzle {
  get clue() {
    return 'Frostreach · Copy the ice tune · ' + (this.state.notes ?? 0) + '/' + tunes[this.step].length +
      ' notes. Replay at the snowflake';
  }

  build(game) {
    const root = this.object3d;
    this.keys = game.frost.trails.map(({ color }, i) => {
      const x = (i - 1) * 3.2;
      const pad = group(root, x);
      part(pad, [2.45, .14, 2.36], ink, [0, .08, 0]);
      part(pad, [2.17, .09, 2.13], color, [0, .19, 0]);
      // Match the count on the ice to the number of pipes above it.
      part(pad, [1.91, .06, 1.83], '#28547c', [0, .24, 0]);
      for (let j = 0; j <= i; j++) {
        part(pad, [.28, .08, 1.3], '#e4fcff', [(j - i / 2) * .53, .29, 0]);
      }
      const ice = group(pad, 0, 0, 1.3);
      const h = 1.6 + i * .82;
      for (let j = 0; j <= i; j++) {
        const dx = (j - i / 2) * .62, y = h - Math.abs(dx) * .73;
        part(ice, [.53, y, .53], color, [dx, y / 2, 0]).rotation.y = Math.PI / 4;
        part(ice, [.42, .42, .42], '#f6ffff', [dx, y, 0]).rotation.z = Math.PI / 4;
        part(ice, [.1, y * .7, .1], cream, [dx, .5 * y, -.33]);
      }
      const flare = group(ice, 0, h + 1);
      star(flare, cream);
      flare.rotation.x = Math.PI / 2;
      const cap = glow(ice, [.8, .5, .8], color, [0, h - .34, 0]);
      return { spot: ground(game, this.questPosition, x), color, ice, flare, cap, light: 0 };
    });
    this.replay = ground(game, this.questPosition, 0, -3.2);
    const plate = group(root, 0, 0, -3.2);
    part(plate, [2.34, .15, 2.34], ink, [0, .08, 0]).rotation.y = Math.PI / 4;
    for (let i = 0; i < 6; i++) {
      const spoke = group(plate, 0, .2);
      spoke.rotation.y = i * Math.PI / 3;
      part(spoke, [.11, .08, 1.09], sky, [0, 0, .54]);
      for (const side of [-1, 1]) {
        part(spoke, [.11, .1, .47], '#ffffff', [.16 * side, 0, .73]).rotation.y = .8 * side;
      }
    }
  }

  listen() {
    this.phrase = this.solved ? tunes.flat() : tunes[this.step];
    this.beat = 0;
    this.wait = .25;
  }

  sound(game, i) {
    const key = this.keys[i];
    game.sound.play('note', { pitch: pitches[i] });
    key.light = .56;
    const spot = key.cap.getWorldPosition(new Vector3());
    game.floatText(spot, names[i], 'perfect');
    burst(game, spot, key.color);
  }

  play(game, i) {
    this.phrase = null;
    this.sound(game, i);
    if (this.solved) return;
    const tune = tunes[this.step], n = this.state.notes ?? 0;
    if (i !== tune[n]) {
      game.questLog.toast('Try the ' + names[tune[n]] + ' ice key next. The snowflake plays the tune again.');
      return;
    }
    if (n + 1 === tune.length) {
      delete this.state.notes;
      this.finishStep(game, this.keys[i].spot, sky, 'The ice sings back!');
      if (!this.solved) {
        this.listen();
        this.wait = 1;
      }
    } else {
      this.state.notes = n + 1;
      game.onStoryStep();
    }
  }

  animate(game, t, dt) {
    const p = game.player;
    const near = p.object3d.position.distanceToSquared(this.questPosition) < 9 ** 2;
    if (!near || p.dead) {
      this.listening = false;
      this.phrase = null;
    } else if (!game.isUiOpen()) {
      if (!this.listening && !this.solved) this.listen();
      this.listening = true;
      if (this.phrase && (this.wait -= dt) <= 0) {
        this.sound(game, this.phrase[this.beat++]);
        this.wait = .78;
        if (this.beat === this.phrase.length) this.phrase = null;
      }
      this.offer(game, this.replay, 'replay the ice tune', () => this.listen());
    }
    for (const [i, k] of this.keys.entries()) {
      k.light = Math.max(0, k.light - dt);
      k.ice.scale.y = game.effects.reduced ? 1 : 1 + .32 * k.light;
      k.flare.visible = k.light > 0 || this.solved;
      k.flare.rotation.y = t;
      k.cap.material.emissiveIntensity = .45 + 4 * k.light;
      if (near) this.offer(game, k.spot, 'play the ' + names[i] + ' ice key', () => this.play(game, i));
    }
  }
}

// Preserve all twelve v2 spark IDs. A non-contiguous save simply starts
// at the first unfinished part of each season. Partial turns go in the
// existing auroraTrials save, never in the islands' original quest records.
export function seasonPuzzles(trials) {
  const { game } = trials;
  return [
    game.add(new Garden(trials, [0, 1, 2], ground(game, game.spring.stations[1], 0, -4.4))),
    game.add(new SunPath(trials, [3, 4, 5], ground(game, game.summer.stations[1]))),
    game.add(new WindMosaic(trials, [6, 7, 8], ground(game, game.windRoad.rings.at(-1), 0, 8.5))),
    game.add(new IceSong(trials, [9, 10, 11], ground(game, game.frost.trails.at(-1)))),
  ];
}
