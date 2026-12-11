import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { VoxelBuilder } from '../core/VoxelBuilder.js';
import { blockMaterial } from '../core/textures.js';
import { keyName } from '../controls.js';
import { alternate } from '../entities/combat.js';
import { bends, lane, mill, marker } from '../models/windmill.js';
import './CavePath.css';

const LINEN = '#fff3bf', TEAL = '#228e94', BRASS = '#ffb833';
const CLASS_COLORS = { warrior: '#d93c39', monk: '#ff9d28', mage: '#ad6ae3' };
const PRIZE = 15;

/** An optional rhythm lesson beside the lane. It listens for real releases
 * from the current weapon. No target in the monster list, XP or free spells. */
export class CavePath extends Entity {
  constructor() {
    super();
    this.scores = Object.fromEntries(Object.keys(CLASS_COLORS).map((name) => [name, 0]));
    this.speed = 0;
    this.active = false;
    this.stage = 0;
    this.coach = document.createElement('div');
    this.coach.className = 'wind-coach toasts hidden';
    this.coach.innerHTML = '<div class="toast"><span class="drill-lap"></span><span class="drill-cue"></span></div>';
    this.lap = this.coach.querySelector('.drill-lap');
    this.cue = this.coach.querySelector('.drill-cue');
    document.body.append(this.coach);
  }

  onAdd(game) {
    this.game = game;
    game.windmill = this;
    this.path = bends(game);
    const forge = game.village.smithy.center;
    const cave = game.cave.entrance;
    // The HUD steers toward a bend but counts down to the cave. Never attach
    // guide data to the actual merchant or entrance shared with other quests.
    for (let i = this.path.length - 2; i > 0; i--) {
      const a = this.path[i], b = this.path[i + 1];
      a.remaining = Math.hypot(b.x - a.x, b.z - a.z) + (b.remaining ?? 0);
      a.destination = cave;
    }
    const props = new VoxelBuilder();
    this.object3d.add(lane(game, this.path, props));
    marker(props, game, forge.x + 7, forge.z + 2.5, true);
    marker(props, game, forge.x + 6.5, cave.z + 1.75, false);
    marker(props, game, cave.x - 2.35, cave.z + 2.5, true);
    const x = forge.x + 4, z = forge.z - 8;
    const y = game.heightAt(x, z);
    const { root, rotor } = mill();
    root.position.set(x, y, z);
    root.rotation.y = Math.PI / 2;
    this.object3d.add(root);
    this.rotor = rotor;
    this.pad = new THREE.Vector3(x + 5, game.heightAt(x + 5, z), z);
    this.hub = new THREE.Vector3(x + 2.6, y + 4.2, z);
    game.village.landmarks.push({ x, z, name: 'the practice windmill' });
    game.cameraBlockers.push(root);
    game.colliders.push({ x, z, halfX: 1.86, halfZ: 1.86, sound: 'wood' });
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      const dx = this.pad.x + Math.sin(a) * 2.23;
      const dz = z + Math.cos(a) * 2.23;
      props.box(dx, game.heightAt(dx, dz) + .125, dz, .31, .095, .31, i % 3 ? LINEN : TEAL);
    }
    this.ribbons = {};
    for (const [i, [name, color]] of Object.entries(CLASS_COLORS).entries()) {
      const ribbon = new VoxelBuilder();
      ribbon.box(0, 0, 0, .3, .61, .08, color);
      ribbon.box(0, .02, .07, .24, .24, .1, BRASS);
      const flag = ribbon.build({ merge: true });
      flag.position.set((i - 1) * .42, 2.69, 1.83);
      flag.visible = false;
      root.add(flag);
      this.ribbons[name] = flag;
    }
    this.object3d.add(props.build({ merge: true, material: blockMaterial }));
  }

  // Look along the lane a few steps, avoiding a long series of “Here!” markers.
  // Only use the lane when nearby. Explorers in the wild keep a direct bearing.
  nextBend(p) {
    let nearest = 8 ** 2, next = 0;
    for (let i = 1; i < this.path.length; i++) {
      const a = this.path[i - 1], b = this.path[i];
      const x = b.x - a.x, z = b.z - a.z;
      const t = THREE.MathUtils.clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z), 0, 1);
      const d = (p.x - a.x - x * t) ** 2 + (p.z - a.z - z * t) ** 2;
      if (d < nearest) { nearest = d; next = i; }
    }
    if (!next) return;
    while (next < this.path.length - 1 && Math.hypot(p.x - this.path[next].x, p.z - this.path[next].z) < 2.1) next++;
    return this.path[next];
  }

  get progress() {
    return this.scores[this.game.player.class] ?? 0;
  }

  load(scores) {
    for (const [name, ribbon] of Object.entries(this.ribbons)) {
      this.scores[name] = scores?.[name] ?? 0;
      ribbon.visible = this.scores[name] >= 2;
    }
  }

  stop() {
    this.active = false;
    this.coach.classList.add('hidden');
    document.body.classList.remove('wind-practice');
  }

  begin() {
    const game = this.game, p = game.player;
    this.active = true;
    this.stage = this.progress === 1 ? 1 : 0;
    this.step = 0;
    this.weapon = p.weapon.id;
    p.lastSwingEnd = -99; // A swing on the way into the ring doesn't count as the opener.
    this.last = -Infinity;
    document.body.classList.add('wind-practice');
    const pos = p.object3d.position;
    p.model.root.rotation.y = Math.atan2(this.hub.x - pos.x, this.hub.z - pos.z);
    game.cameraRig.snap();
    game.sound.play('wood');
  }

  beat(p) {
    if (!this.active || p.move.kind === 'slam' || p.weapon.id !== this.weapon) return;
    const game = this.game;
    this.last = game.elapsed;
    this.step = p.comboStep + 1;
    this.speed = 4 + p.comboStep;
    game.sound.play('note', { pitch: 1 + p.comboStep * .25 });
    game.particles.burst(this.hub, { count: 6, speed: 3, size: .13, life: .48, gravity: -1, colors: ['#ffd96a', '#f3fff3'] });
    if (this.stage === 0) {
      if (!p.move.finisher || p.comboStep !== p.moves.length - 1) return;
      this.scores[p.class] = Math.max(1, this.progress);
      this.stage = 1;
      this.step = 0;
      return;
    }
    if (p.comboStep !== 1 || !p.onBeat) return;
    const first = this.progress < 2;
    this.scores[p.class] = 2;
    this.ribbons[p.class].visible = true;
    if (first) p.addCoins(PRIZE);
    this.speed = 12;
    this.stop();
    game.sound.play('quest');
    game.particles.burst(this.hub, { count: 40, colors: [CLASS_COLORS[p.class], '#ffce4d', '#ffffff'], speed: 6, gravity: 4, size: .15, life: 1.35 });
    game.questLog.toast(first ? `${p.classDef.name} ribbon! +${PRIZE} coins` : 'Right on the beat!', { icon: '🏅' });
  }

  update(dt, game) {
    const p = game.player, pos = p.object3d.position;
    const distance = this.pad.distanceToSquared(pos);
    this.object3d.visible = distance < 135 ** 2;
    if (this.object3d.visible && !game.isUiOpen()) {
      this.rotor.rotation.z += dt * (.33 + this.speed);
      this.speed *= Math.exp(-1.8 * dt);
    }
    if (this.active && (distance > 4.5 ** 2 || p.dead || this.weapon !== p.weapon.id)) this.stop();
    if (!this.active) {
      if (distance < 3.1 ** 2 && !p.dead && !p.isAttacking && !p.usingBow && !game.isUiOpen()) {
        const verb = this.progress === 1 ? 'finish' : 'try';
        game.dialog.offerInteraction(`Press T to ${verb} windmill practice`, Math.sqrt(distance), () => this.begin());
      }
      return;
    }
    const hidden = game.isUiOpen();
    this.coach.classList.toggle('hidden', hidden);
    if (hidden) return;
    const key = game.touchControls ? p.classDef.attackLabel : keyName(game.input.bindings.swing[0]);
    const follow = this.stage === 1 && this.step === 1 && p.followUp === alternate(p).name;
    const lap = this.stage === 0 ? 'Combo' : 'Late beat';
    const cue = p.casts && !p.castsLeft ? 'Let your magic recharge'
      : this.stage === 0 ? `Tap ${key} ${p.moves.length} times · ${game.elapsed - this.last < 1.25 ? this.step : 0}/${p.moves.length}`
      : follow ? `${key} now! · ${alternate(p).name}`
      : this.step && game.elapsed - this.last < .5 ? 'Wait for gold…'
      : `Tap ${key} once, then wait for gold`;
    if (this.lap.textContent !== lap) this.lap.textContent = lap;
    if (this.cue.textContent !== cue) this.cue.textContent = cue;
    this.coach.classList.toggle('ready', !!follow);
  }
}
