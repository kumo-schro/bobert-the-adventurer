import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { COINS } from '../config.js';
import { buildGarden } from './cascadeScenery.js';

const PRIZE = Math.round(50 * COINS.earn);
const STEP = 2.2;
const N = 0, E = 1, S = 2, W = 3;
const STONES = [
  // Grid square, openings in the carved stone, initial quarter turns.
  [0, 0, [S, W, E], 2],
  [-1, 0, [E, N], 2], [-1, -1, [S, N], 1], [-1, -2, [S, W], 3],
  [1, 0, [W, N], 1], [1, -1, [S, N], 1], [1, -2, [S, E], 2],
];
const BRANCHES = [
  { outlet: W, inlet: E, path: [1, 2, 3] },
  { outlet: E, inlet: W, path: [4, 5, 6] },
];

// Both sides have to flow at the same time. Unlike the first wheel, a wet
// stone can still turn. An open inlet alone fills the groove, even if the
// water then spills out the wrong side.
export class CascadeGarden extends Entity {
  constructor(well) {
    super();
    this.well = well;
  }

  onAdd(game) {
    // The level strip between the Willowby lane and the foot of the hill.
    const camp = this.well.giver.camp;
    const x = camp.x - 17.6, z = camp.z - 23.5;
    this.object3d.position.set(x, game.heightAt(x, z), z);
    this.object3d.visible = false;
    this.controls = STONES.map(([u, v, ports]) => {
      const px = x + u * STEP, pz = z + v * STEP;
      return { ports, questPosition: new THREE.Vector3(px, game.heightAt(px, pz), pz) };
    });
    game.player.cascadeGarden = { turns: STONES.map(s => s[3]), bloomed: false };
  }

  route(turns) {
    const stones = this.controls;
    for (const [i, stone] of stones.entries()) {
      stone.open = stone.ports.map(dir => (dir + turns[i]) % 4);
      stone.hint = false;
    }
    const fork = stones[0];
    fork.wet = fork.open.includes(S);
    fork.hint = !fork.wet || !fork.open.includes(W) || !fork.open.includes(E);
    this.flow = BRANCHES.map(({ outlet, inlet, path }) => {
      let running = fork.wet && fork.open.includes(outlet);
      for (const [j, index] of path.entries()) {
        const stone = stones[index];
        stone.wet = running && stone.open.includes(j ? S : inlet);
        const onward = stone.wet && stone.open.includes(j === path.length - 1 ? outlet : N);
        stone.hint = running && !onward;
        running = onward;
      }
      return running;
    });
  }

  turn(game, index) {
    const state = game.player.cascadeGarden;
    const before = this.flow;
    state.turns[index] = (state.turns[index] + 3) % 4;
    this.route(state.turns);
    game.sound.play('stone', { pitch: index ? 1.25 : .8 });
    if (this.flow.every(Boolean)) {
      // The reward and solved state survive even a save during the first splash.
      state.bloomed = true;
      game.player.addCoins(PRIZE);
      game.questLog.toast(`Cascade Garden · +${PRIZE} coins! Ride the fountain at the fork.`, { icon: '🌸', seconds: 6 });
      game.sound.play('splash', { pitch: 1.45 });
    } else if (this.flow.some((fed, i) => fed && !before[i])) {
      game.questLog.toast('One flower is drinking! Keep it flowing and water the other one.');
      game.sound.play('splash');
    } else if (!index || !this.controls[index].wet) {
      game.questLog.toast(this.controls[0].hint ? 'Turn the fork to send water down both sides.' :
        'Follow the gold drops. Join each dark groove to the blue stream.');
    }
  }

  ride(game) {
    const p = game.player;
    p.onGround = false;
    p.coyote = p.jumpBuffer = 0;
    p.velocity.y = 17;
    this.spray = 1;
    if (!game.effects.reduced) game.particles.burst(p.object3d.position, {
      count: 28, speed: 3, up: 4, size: .12, life: 1, colors: ['#74e8ff', '#fffddd', '#bafff7'],
    });
    game.sound.play('splash', { pitch: 1.25 });
  }

  update(dt, game) {
    const p = game.player, pos = p.object3d.position;
    const d2 = this.object3d.position.distanceToSquared(pos);
    this.object3d.visible = this.well.stage === 'complete' && d2 < 48 ** 2;
    if (!this.object3d.visible) return;
    const state = p.cascadeGarden;
    if (!this.art) {
      this.well.showFinished(); // A story checkpoint may have skipped Julian's quest.
      this.route(state.turns);
      const wheel = this.well.puzzle;
      const source = wheel.object3d.position.clone().add(wheel.wheel.position);
      this.art = buildGarden(this.object3d, game, this.controls, source, STEP);
    }
    this.spray = Math.max(0, (this.spray ?? 0) - dt);
    this.art.animate(dt, game.effects.reduced ? 0 : game.elapsed, state, this.flow, this.spray);

    if (d2 > 8 ** 2 || p.dead || p.rolling || p.isAttacking || p.usingBow || p.stunTimer > 0 ||
        !p.onGround || p.boat || p.swimming || game.isUiOpen() || game.uiWasOpen) return;
    for (const [i, stone] of this.controls.entries()) {
      if (state.bloomed && i) break;
      const d = pos.distanceTo(stone.questPosition);
      if (d > 1.65) continue;
      const action = state.bloomed ? 'ride the fountain' : i ? 'turn the water stone' : 'turn the fork';
      game.dialog.offerInteraction('Press T to ' + action, d, () => state.bloomed ? this.ride(game) : this.turn(game, i));
    }
  }
}
