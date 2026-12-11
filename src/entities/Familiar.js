import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { createSpirit } from '../models/gear.js';
import { disposeModel } from '../models/character.js';

const FLY_SPEED = 13; // blocks a second, when it darts at a monster
const _goal = new THREE.Vector3();

/**
 * One of a summoner's spirits (see `summon` in CLASSES, config.js). It circles its owner's head,
 * and when a monster comes within `range` of the owner it darts over and zaps it for `damage`,
 * then waits `every` seconds before it can zap again. The player makes and removes them
 * (Player.updateFamiliars), so they follow you everywhere, through saves and to other islands.
 * Monsters that dodge or block magic bolts dodge or block a spirit's zap too.
 */
export class Familiar extends Entity {
  /** `index` of `count`: where on the circle round the owner this one flies. */
  constructor(owner, index, count) {
    super();
    this.owner = owner;
    this.index = index;
    this.count = count;
    this.cooldown = 0.6 + index * 0.5; // they don't all strike at the same moment
    this.target = null;
    this.model = createSpirit(owner.subclassDef?.color);
    this.object3d.add(this.model);
    this.object3d.position.copy(owner.object3d.position).setY(owner.object3d.position.y + 2);
  }

  onRemove() {
    disposeModel(this.model);
  }

  /** The closest monster to the owner that's near enough (and that a spirit can reach), or null. */
  findTarget(game, range) {
    const o = this.owner.object3d.position;
    let best = null;
    let bestDist = range;
    for (const m of game.monsters) {
      if (m.health <= 0 || m.hidden) continue;
      const mp = m.object3d.position;
      const d = Math.hypot(mp.x - o.x, mp.z - o.z) - m.radius;
      if (d < bestDist && Math.abs(mp.y - o.y) < 12) {
        best = m;
        bestDist = d;
      }
    }
    return best;
  }

  /** A Summoner's third cast calls the whole group to the marked foe. */
  command(target) {
    this.cooldown = 0;
    this.target = target;
  }

  update(dt, game) {
    const def = this.owner.summon;
    const pos = this.object3d.position;
    const o = this.owner.object3d.position;
    this.cooldown = Math.max(0, this.cooldown - dt);

    const fighting = def && !game.isUiOpen() && !this.owner.dead && !this.owner.boat;
    if (fighting && this.cooldown === 0 && (!this.target || this.target.health <= 0 || !game.monsters.includes(this.target))) {
      this.target = this.findTarget(game, def.range);
    }
    if (!fighting || this.cooldown > 0) this.target = null;

    if (this.target) {
      // Dart at the monster.
      const mp = this.target.object3d.position;
      _goal.set(mp.x, mp.y + this.target.radius, mp.z);
      const dist = pos.distanceTo(_goal);
      if (dist < this.target.radius + 0.5) this.zap(game, def);
      else pos.addScaledVector(_goal.sub(pos).normalize(), Math.min(dist, FLY_SPEED * dt));
    } else {
      // Circle the owner's head, bobbing a little.
      const a = game.elapsed * 1.3 + (this.index / this.count) * Math.PI * 2;
      _goal.set(o.x + Math.sin(a) * 1.2, o.y + 2.1 + Math.sin(game.elapsed * 2.4 + this.index * 2) * 0.15, o.z + Math.cos(a) * 1.2);
      if (pos.distanceTo(_goal) > 30) pos.copy(_goal); // the owner sailed off somewhere: go too
      else pos.lerp(_goal, 1 - Math.exp(-6 * dt));
    }
    // Look where we're going (at the monster, or along the circle).
    const look = this.target ? this.target.object3d.position : _goal;
    if (Math.hypot(look.x - pos.x, look.z - pos.z) > 0.05) this.model.rotation.y = Math.atan2(look.x - pos.x, look.z - pos.z);
  }

  zap(game, def) {
    const m = this.target;
    const pos = this.object3d.position;
    const mp = m.object3d.position;
    const d = Math.hypot(pos.x - mp.x, pos.z - mp.z) || 1;
    const before = m.health;
    m.hit(game, { x: (pos.x - mp.x) / d, z: (pos.z - mp.z) / d }, def.damage, { knockback: 2, bolt: true, summon: true, kind: 'spirit' });
    if (m.health < before) game.sound?.play(m.hitSound ?? 'thwack', { volume: 0.5 });
    const color = this.owner.subclassDef?.color ?? '#7dffb0';
    game.particles?.burst(pos.clone(), { count: 8, colors: [color, '#ffffff'], speed: 3, size: 0.1, life: 0.3, gravity: 0 });
    this.cooldown = def.every;
    this.target = null;
  }
}
