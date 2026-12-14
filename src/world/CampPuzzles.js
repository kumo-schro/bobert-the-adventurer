import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { mergeParts, part } from '../models/character.js';
import { glassGarden, tidePools, cabbagePatch, spring } from './campScenery.js';

// Small clearings on the flat beach, slime meadow and Willowby lane. Keep
// their anchors relative to the flags, even after Pip moves to the plaza.
class CampPuzzle extends Entity {
  constructor(quest, dx, dz, spots, order) {
    super();
    this.quest = quest;
    const { game, giver } = quest;
    const x = giver.camp.x + dx, z = giver.camp.z + dz;
    this.object3d.position.set(x, game.heightAt(x, z), z);
    this.controls = spots.map(([u, v], i) => ({
      i, questPosition: new THREE.Vector3(x + u, game.heightAt(x + u, z + v), z + v),
    }));
    this.order = order;
    this.step = 0;
    this.marker = new THREE.Group();
    this.object3d.add(this.marker);
  }

  onAdd() {
    // A gold note for the glass, a little bouncing chevron elsewhere.
    const gold = '#ffdc55';
    if (this.quest.id === 'gems') {
      part(this.marker, [.35, .28, .16], gold, [-.12, 0, 0]);
      part(this.marker, [.11, .62, .14], gold, [0, .31, 0]);
      part(this.marker, [.29, .16, .14], gold, [.13, .56, 0]);
    } else {
      for (const side of [-1, 1]) {
        part(this.marker, [.44, .16, .15], gold, [side * .14, 0, 0]).rotation.z = side * .72;
      }
    }
    for (const m of this.marker.children) {
      m.material.emissive.set(gold);
      m.material.emissiveIntensity = .45;
    }
    mergeParts(this.object3d);
  }

  get target() {
    return this.controls[this.order[this.step]];
  }

  get solved() {
    return this.step === this.order.length;
  }

  save() {
    return { step: this.step };
  }

  restore({ step = 0, found }) {
    // migrate() counts old pickups. Credit even a single find, but leave
    // the last action to the player if the old job wasn't ready to hand in.
    if (found != null) {
      const oldTotal = this.quest.id === 'gems' ? 6 : 5;
      step = Math.round(found * this.order.length / oldTotal);
      step = Math.min(this.order.length - 1, step);
    }
    this.step = step;
    if (!this.solved) this.guide();
  }

  advance(message, color) {
    const { game } = this.quest;
    if (!game.effects.reduced) {
      const at = this.target.questPosition.clone();
      at.y += .8;
      game.particles.burst(at, { colors: [color, '#ffe576', '#fffdee'], count: 18, speed: 3, life: .8, size: .11 });
    }
    this.step++;
    if (this.solved) this.quest.readyToTurnIn(message);
    else this.guide();
  }

  // The giver runs this before Dialog chooses the nearest offer. Menus,
  // knockback and travel never count as playing a note or standing on a switch.
  play(dt, game) {
    const p = game.player;
    if (p.dead || p.rolling || p.isAttacking || p.usingBow || p.stunTimer > 0 || p.boat ||
        !p.onGround || p.swimming || game.isUiOpen() || game.uiWasOpen) return;
    const pos = p.object3d.position;
    if (pos.distanceToSquared(this.object3d.position) > 12 ** 2) return;
    this.act(dt, game, pos);
  }

  update(dt, game) {
    const root = this.object3d;
    root.visible = root.position.distanceToSquared(game.player.object3d.position) < 68 ** 2;
    if (!root.visible) return;
    const t = game.effects.reduced ? 0 : game.elapsed;
    this.marker.visible = !this.solved;
    if (!this.solved) {
      this.marker.position.copy(this.target.questPosition).sub(root.position);
      this.marker.position.y += 1.65 + Math.sin(t * 3) * .12;
      this.marker.quaternion.copy(game.camera.quaternion);
    }
    this.animate(dt, t, game);
  }
}

const notes = ['short', 'middle', 'tall'];
const pitches = [0.75, 0.944, 1.125];

class SingingGlass extends CampPuzzle {
  constructor(quest) {
    super(quest, 2, -7, [[-3, 1.1], [0, -.3], [3, 1.1]], [0, 2, 1, 0]);
    this.glass = glassGarden(this.object3d, this.order);
    this.echo = 0;
  }

  guide() {
    const hint = this.step === 3 ? 'Answer the missing beat on the short glass' :
      'Play the ' + notes[this.target.i] + ' glass';
    this.quest.setObjective(hint + ' · ' + (this.step + 1) + '/4', this.target);
  }

  act(dt, game, pos) {
    for (const c of this.controls) {
      const d = c.questPosition.distanceTo(pos);
      if (d > 2.1) continue;
      game.dialog.offerInteraction('Press T to play the ' + notes[c.i] + ' glass', d, () => {
        this.sound(game, c.i);
        if (c !== this.target) {
          game.questLog.toast('Keep your notes! Try the ' + notes[this.target.i] + ' glass with the gold note.');
          return;
        }
        this.advance('All four beats! Listen to the glass sing.', this.glass.crystals[c.i].color);
        if (this.solved) this.echo = 1;
      });
    }
  }

  sound(game, i) {
    game.sound.play('note', { pitch: pitches[i] });
    this.glass.crystals[i].pulse = 1;
  }

  animate(dt, t, game) {
    // Play the assembled phrase back just once, in the same rhythm as
    // the prince's call. No timing or sound is needed to answer it.
    if (this.echo && !game.isUiOpen()) {
      this.echoTime = (this.echoTime ?? 0) + dt;
      if (this.echoTime >= [.5, 1.1, 1.7, 2.1][this.echo - 1]) {
        if (game.player.object3d.position.distanceTo(this.object3d.position) < 15) this.sound(game, this.order[this.echo - 1]);
        this.echo = (this.echo + 1) % 5;
      }
    }
    if (this.target) {
      this.marker.position.z -= 1.1;
      this.marker.position.y += .65 + .57 * this.target.i;
    }
    this.glass.crystals.forEach((c, i) => {
      c.pulse = Math.max(0, c.pulse - dt * 2);
      c.gem.material.emissiveIntensity = .15 + (this.target?.i === i ? .34 : 0) + c.pulse;
      c.group.scale.y = 1 + (t ? c.pulse * .13 : 0);
    });
    this.glass.beats.forEach((beat, i) => {
      beat.material.emissiveIntensity = i < this.step ? .95 : 0;
      beat.scale.setScalar(i < this.step ? 1 : .55);
    });
  }
}

class Minnow extends CampPuzzle {
  constructor(quest) {
    super(quest, 1.4, 8, [[-2.15, -2], [2.15, 0], [-2.15, 2], [.1, 4.2]], [0, 1, 2, 3]);
    Object.assign(this, tidePools(this.object3d));
    this.press = 0;
  }

  guide() {
    this.quest.setObjective(this.step < 3 ? 'Stand on the glowing shell to raise gate ' + (this.step + 1) + '/3' :
      'Tie the Minnow to the little dock', this.target);
  }

  act(dt, game, pos) {
    const d = pos.distanceTo(this.target.questPosition);
    if (this.step === 3) {
      if (d < 1.65 && this.travel > 2.9) {
        game.dialog.offerInteraction('Press T to tie up the Minnow', d, () => {
          game.sound.play('wood');
          this.advance('The Minnow is snug at the dock!', '#77f4e6');
        });
      }
      return;
    }
    this.press = THREE.MathUtils.clamp(this.press + dt * (d < 1.08 ? 2.25 : -5), 0, 1);
    if (this.press < 1) return;
    this.press = 0;
    game.sound.play('splash', { pitch: .92 + .25 * this.step });
    this.advance(null, '#5dd9ff');
  }

  animate(dt, t) {
    const reached = Math.min(3, this.step);
    this.travel = t ? Math.min(reached, (this.travel ?? reached) + dt * 1.45) : reached;
    this.boat.position.set(.12 * Math.sin(this.travel * Math.PI), .24 + Math.sin(t * 3) * .045, -3 + 2 * this.travel);
    this.boat.rotation.z = Math.sin(t * 2) * .075;
    this.rope.visible = this.solved;
    this.gates.forEach(({ gate, pad, shell, water }, i) => {
      const lift = i < this.step ? 1 : i === this.step ? this.press : 0;
      gate.position.y = .18 + 1.6 * lift;
      pad.position.y = .16 - .095 * lift;
      shell.material.emissiveIntensity = i === this.step ? .85 + .25 * Math.sin(t * 4) : .07;
      water.position.y = .04 + .1 * lift;
    });
  }
}

// A harmless hopping visitor, made of scenery. It has no combat stats or loot.
class Rebound extends CampPuzzle {
  constructor(quest) {
    super(quest, -6.5, 7, [[-2.6, 1], [0, 1], [2.6, 1]], [1, 0, 2]);
    Object.assign(this, cabbagePatch(this.object3d));
    this.phase = 0;
    this.bounce = 0;
    this.missed = false;
  }

  guide() {
    this.quest.setObjective('Raise the board when the slime gets close · ' + this.step + '/3', this.target);
  }

  act(dt, game, pos) {
    if (this.bounce > 0) return;
    const d = pos.distanceTo(this.target.questPosition);
    this.phase += dt / 3.8;
    if (this.phase >= 1) {
      this.phase = 0;
      this.missed = true;
    }
    if (d > 1.9) return;
    // Widen the window after a miss. Missed bounces never undo a board.
    const start = this.missed || game.effects.reduced ? .18 : .35;
    const ready = this.phase >= start && this.phase <= .84;
    game.dialog.offerInteraction(ready ? 'Press T to bounce the slime!' : 'Press T to check the board', d, () => {
      if (!ready) {
        game.questLog.toast('Wait for the slime to come close. The bar will turn gold!');
        return;
      }
      this.bounce = 1;
      this.fromZ = this.slime.position.z;
      this.phase = 0;
      game.sound.play('boing', { pitch: 1 + .2 * this.step });
      this.advance('Three rebounds and a safe cabbage patch!', '#9bed75');
    }, { start, end: .84, value: this.phase, ready });
  }

  animate(dt, t) {
    this.bounce = Math.max(0, this.bounce - dt * 1.4);
    this.boards.forEach((board, i) => {
      const done = this.order.indexOf(i) < this.step;
      const angle = done ? 0 : -Math.PI / 2;
      board.rotation.x = t ? THREE.MathUtils.damp(board.rotation.x, angle, 16, dt) : angle;
    });
    const slime = this.slime;
    slime.visible = !this.solved || this.bounce > 0;
    if (!slime.visible) return;
    const next = this.target?.i ?? this.order.at(-1);
    const last = this.order[this.step - 1] ?? next;
    const u = this.phase;
    const leap = this.bounce > 0 ? Math.sin(Math.PI * this.bounce) * 2.2 : Math.abs(Math.sin(u * 5 * Math.PI)) * .56;
    // Crouch at the gap, pop through, then loop back. A successful bounce
    // arcs sideways from the current position to the next open lane.
    const approach = u < .84 ? -3.5 + 3.1 * Math.min(1, u / .57) :
      -.4 + Math.sin((u - .84) / .16 * Math.PI) * 3 - (u - .84) / .16 * 3.1;
    const z = this.bounce ? THREE.MathUtils.lerp(-3.5, this.fromZ, this.bounce) : approach;
    const x = THREE.MathUtils.lerp(next, last, this.bounce);
    slime.position.set((x - 1) * 2.6, t ? leap : .2, z);
    slime.scale.y = t ? .82 + Math.min(leap, .5) * .55 : 1;
    slime.rotation.y = this.bounce > 0 ? Math.PI * (1 - this.bounce) : 0;
  }
}

class Watercourse extends CampPuzzle {
  constructor(quest) {
    super(quest, -14.3, -4.3, [[-1, -1.2], [-1, 1.2], [1.4, 1.2]], [0, 1, 2]);
    Object.assign(this, spring(this.object3d));
    this.turns = [2, 1, 3];
  }

  guide() {
    this.quest.setObjective('Turn the bends where the water stops · ' + this.step + '/3', this.target);
  }

  save() {
    return { step: this.step, turns: [...this.turns] };
  }

  restore(data) {
    super.restore(data);
    if (data.turns) this.turns = [...data.turns];
    this.turns.fill(0, 0, this.step);
  }

  act(dt, game, pos) {
    for (const c of this.controls) {
      const d = pos.distanceTo(c.questPosition);
      if (d > 1.75 || c.i < this.step) continue;
      game.dialog.offerInteraction('Press T to turn the blue stone', d, () => {
        this.turns[c.i] = (this.turns[c.i] + 3) % 4;
        if (this.turns[this.step]) {
          game.sound.play('stone');
          if (c !== this.target) game.questLog.toast('Follow the stream back to the gold arrow.');
          return;
        }
        game.sound.play('splash');
        // A bend already lined up downstream fills in the same splash.
        while (!this.solved && !this.turns[this.step]) this.advance('The stream is turning the wheel!', '#5deaff');
      });
    }
  }

  animate(dt, t) {
    this.bends.forEach(({ channel, water }, i) => {
      const angle = this.turns[i] * Math.PI / 2;
      const diff = angle - channel.rotation.y;
      channel.rotation.y += Math.atan2(Math.sin(diff), Math.cos(diff)) * (t ? 1 - Math.exp(-14 * dt) : 1);
      water.visible = i < this.step;
    });
    this.stream.visible = this.solved;
    if (!this.solved || !t) return;
    this.wheel.rotation.z -= dt * 1.7;
    this.drops.forEach((drop, i) => {
      const u = (t * 1.5 + i / this.drops.length) % 1;
      drop.position.set(.45 + .4 * u, .1 + .45 * Math.sin(Math.PI * u), .4 + i * .07);
    });
  }
}

const jobs = { gems: SingingGlass, shells: Minnow, planks: Rebound, wellStones: Watercourse };
export function campPuzzle(quest) {
  return quest.game.add(new jobs[quest.id](quest));
}
