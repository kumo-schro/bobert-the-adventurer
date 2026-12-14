import * as THREE from 'three';
import { Entity } from '../core/Entity.js';
import { BUFFS, CRYSTALS, PLACES, SEA } from '../config.js';
import { SeaLife } from './seaLife.js';

const PRIZE = 18;
// Play the same tune backwards on the way home.
const TUNES = {
  tower: [0, 4, 7], grotto: [7, 4, 0, -3, -5, 0], serpent: [9, 12, 9, 4, 7, 2],
  kraken: [-5, 0, 2, 4, 0, 7], trench: [12, 9, 7, 4, 2, 0, -5, -12],
  islet0: [2, 7, 4, 9], islet1: [7, 9, 4], islet2: [4, 2, 7, 4, 0],
  islet3: [0, 7, 12], islet4: [2, 7, 9, 7, 12, 9], islet5: [7, 4, 2, 0, 4, 7, 9, 12],
};
const FOAM = ['#fffad3', '#9affdf', '#63cbff'];
const near = (a, b, radius) => (a.x - b.x) ** 2 + (a.z - b.z) ** 2 < radius ** 2;

// Leave clear water on either side of the channel, including the sailboat's
// turning circle. Each tune starts at the actual beach facing its destination.
function current(game, id, name, to, clearance, dock = false) {
  const from = dock ? { x: game.dock.end, z: game.dock.z } : { x: 0, z: 0 };
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const dx = (to.x - from.x) / length, dz = (to.z - from.z) / length;
  const start = dock ? 10 : game.terrain.edgeRadius(dx, dz) + 10;
  const end = length - clearance;
  const count = TUNES[id].length;
  const points = [];
  const yaw = Math.atan2(dx, dz);
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const d = start + t * (end - start);
    // The tower is a beginner's swim. Later routes weave between reef heads.
    const bend = dock ? 0 : Math.sin(t * Math.PI * 2) * 6;
    const x = from.x + dx * d + dz * bend, z = from.z + dz * d - dx * bend;
    points.push({ x, z, yaw });
  }
  return { id, name, points };
}

function chart(game) {
  const tower = game.towerIsland;
  const names = ['Sunfish', 'Sunset', 'Orchid', 'Starfish', 'Moonfin', 'Kingfisher'];
  return [
    current(game, 'tower', 'Tower', tower.center, tower.radius + 11, true),
    ...SEA.islands.map((isle, i) => current(game, 'islet' + i, names[i], isle, isle.radius * 1.55 + 9)),
    current(game, 'grotto', 'Whirlpool', game.charibdisCave.gateSpot, 15),
    current(game, 'serpent', 'Thunder', PLACES.seaSerpent, 37),
    current(game, 'kraken', 'Ink', PLACES.kraken, 37),
    current(game, 'trench', 'Midnight', PLACES.deepDive, 14),
  ];
}

/** Swim or sail through a reef. The whole channel gives speed in either direction.
 * Playing the organ pipes from end to end charts the passage, even across saves.
 * This never takes the quest compass or the boat's interact button. */
export class SeaWays extends Entity {
  onAdd(game) {
    game.seaWays = this;
    this.game = game;
    this.routes = chart(game);
    this.charted = new Set();
    this.song = null;
    this.speed = 1;
    this.stride = this.spray = this.depart = 0;
    this.object3d.visible = false;
    const x = game.dock.end + 36, z = game.dock.z - 34;
    this.ship = { x, z, knots: [{ x: x - 12, z: z + 9 }, { x: x + 12, z: z + 5 }, { x: x - 3, z: z - 13 }] };
    this.knots = 0;
    this.freedDay = null;
  }

  get moonwake() { return this.freedDay !== null; }

  get haunted() {
    const { weather, dayNight } = this.game;
    return this.freedDay !== weather.day && (dayNight.isNight || weather.today === 'rain' || weather.today === 'lightning');
  }

  save() {
    return { charted: [...this.charted], song: this.song && { ...this.song }, knots: this.knots, freedDay: this.freedDay };
  }

  load(saved) {
    if (!saved) return;
    this.charted = new Set(saved.charted);
    this.song = saved.song && { ...saved.song };
    // Loading inside a gate must not begin the reverse melody or play its note again.
    this.resume = true;
    this.knots = saved.knots;
    this.freedDay = saved.freedDay;
  }

  drawMap(map, region) {
    if (region.id !== 'home' || this.game.quests.crystal.stage === 'offer') return;
    const { ctx } = map;
    ctx.save();
    for (const { id, points } of this.routes) {
      ctx.strokeStyle = this.charted.has(id) ? '#ffdf87' : '#a5f3f9';
      ctx.setLineDash([3, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (const p of points) ctx.lineTo(...map.toMap(region, p.x, p.z));
      ctx.stroke();
      if (this.song?.id === id) {
        const point = points[this.song.next];
        ctx.fillStyle = '#fff6af';
        ctx.beginPath();
        ctx.arc(...map.toMap(region, point.x, point.z), 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
    SEA.islands.forEach(({ x, z }, i) => {
      const route = this.routes.find(r => r.id === 'islet' + i);
      map.label(region, x, z, route.name, '#b9fef0');
    });
    if (this.haunted) map.label(region, this.ship.x, this.ship.z, 'Ghost ship', '#fff1a3');
  }

  cross(game, route, index) {
    const { id, name, points } = route;
    const last = points.length - 1;
    if (this.song?.id !== id || this.song.next !== index) {
      if (index !== 0 && index !== last) return;
      this.song = { id, next: index, direction: index === 0 ? 1 : -1 };
    }
    const part = (this.song.direction === 1 ? index : last - index) + 1;
    const pitch = 2 ** (TUNES[id][index] / 12);
    game.sound.play('note', { pitch, volume: .85 });
    const p = game.player.object3d.position.clone();
    p.y += 1.4;
    if (!game.effects.reduced) game.particles.burst(p, { count: 15, speed: 3, size: .12, gravity: -3, life: .7, colors: FOAM });
    if (part === points.length) {
      this.song = null;
      game.sound.play('note', { pitch: pitch * .5, volume: .85 });
      if (this.charted.has(id)) return;
      this.charted.add(id);
      game.player.addCoins(PRIZE);
      const hint = this.charted.size === 1 ? ' Look south of the dock at night for a ghost ship.' : '';
      game.questLog.toast(`${name} Current · +${PRIZE} coins · ${this.charted.size}/${this.routes.length} charted!${hint}`, { icon: '🌊', seconds: 6 });
      return;
    }
    this.song.next += this.song.direction;
    if (part === last && !game.effects.reduced) {
      this.leap = { from: points[index], to: points[this.song.next], start: game.elapsed };
    }
    game.floatText?.(p, `♫ ${part}/${points.length}`, 'perfect');
    if (!this.charted.size && part === 1) {
      game.questLog.toast('Ride the current! Pass between each pair of coral pipes to play the whole tune.', { icon: '🌊' });
    }
  }

  follow(game, p) {
    let inCurrent = false, touch = null;
    for (const route of this.routes) {
      for (let i = 0; i < route.points.length; i++) {
        const point = route.points[i];
        if (!near(point, p, 18)) continue;
        inCurrent = true;
        if (!near(point, p, 4.5)) continue;
        touch = point;
        if (!this.resume && this.last !== point) this.cross(game, route, i);
      }
    }
    if (this.song && !inCurrent) {
      const route = this.routes.find(r => r.id === this.song.id);
      if (!near(p, route.points[this.song.next], 56)) this.song = null;
    }
    this.resume = false;
    this.last = touch;
    return inCurrent;
  }

  // Take out the glowing mooring, then look for the next. The loose chains
  // stay loose after sunrise. Returning later resumes the same rescue.
  rescue(game, p) {
    if (!this.haunted || !near(p, this.ship, 36)) {
      this.hinted = false;
      return;
    }
    if (!this.hinted) {
      this.hinted = true;
      game.questLog.toast('A ship caught in the tide! Steer through the gold knot on each chain to free it.', { icon: '⚓', seconds: 6 });
    }
    const knot = this.ship.knots[this.knots];
    if (!near(p, knot, 4)) return;
    const sparks = game.player.object3d.position.clone();
    sparks.y += 1;
    if (!game.effects.reduced) game.particles.burst(sparks, { count: 28, speed: 4, size: .15, gravity: -2, life: 1, colors: ['#ffc154', '#fff7b0', '#79ffef'] });
    game.sound.play('splash', { pitch: .7 });
    game.sound.play('note', { pitch: [1, 1.5, 2][this.knots] });
    if (++this.knots < this.ship.knots.length) {
      game.floatText?.(sparks, `${this.knots}/${this.ship.knots.length} loose`, 'perfect');
      return;
    }
    this.knots = 0;
    this.depart = game.effects.reduced ? 0 : 5;
    const first = !this.moonwake;
    this.freedDay = game.weather.day;
    game.player.buffs.fastFins = BUFFS.seconds;
    game.questLog.toast(first ? 'Moonwake! You always pick up speed right away in open water. Fast Fins for this voyage, too!' :
      'The ship sails free! Fast Fins refreshed.', { icon: '🌙', seconds: 7 });
  }

  update(dt, game) {
    const { player } = game;
    const p = player.object3d.position;
    const afloat = (player.boat || player.swimming) && !game.arena.round && !player.dead && !game.charibdisCave.inside;
    // See a launch point from shore, without ticking every shoal from town.
    this.object3d.visible = !!afloat || (!game.arena.round && !game.charibdisCave.inside &&
      (near(p, this.ship, 95) || this.routes.some(r => near(p, r.points[0], 56) || near(p, r.points.at(-1), 56))));
    if (!afloat) {
      this.speed = 1;
      this.stride = 0;
      this.resume = false;
      this.last = this.song = this.leap = null;
      this.hinted = false;
    }
    if (game.isUiOpen() || game.uiWasOpen) return;
    this.depart = Math.max(0, this.depart - dt);
    if (!this.object3d.visible) return;
    if (afloat) {
      const current = this.follow(game, p);
      this.rescue(game, p);
      const v = player.boat?.velocity ?? player.velocity;
      const sailing = Math.hypot(v.x, v.z) > 2;
      this.stride = sailing ? this.stride + dt : 0;
      // Do not change boss balance, aiming or the speed of wading onto land.
      if (game.bossBar.boss || player.stunTimer > 0 || game.isWalkable(p.x, p.z, -7)) {
        this.speed = 1;
      } else {
        const open = this.moonwake ? .58 : THREE.MathUtils.smoothstep(this.stride, .8, 2.3) * .35;
        const boost = current ? (game.weather.today === 'clear' ? 1.25 : 1.5) : open;
        // Equipment keeps its advantage without multiplying the current itself.
        const gear = (player.buffs.fastFins ? BUFFS.fastFins.swim : 1) * (player.seaCrystal ? CRYSTALS.sea.swim : 1);
        this.speed = 1 + boost * (player.boat ? .5 : 1 / gear);
      }
      if (this.speed > 1 && sailing && !game.effects.reduced && (this.spray -= dt) <= 0) {
        this.spray = .085;
        const trail = p.clone().addScaledVector(v, -.14);
        trail.y = player.boat ? SEA.level + .1 : p.y + .65;
        game.particles.burst(trail, { count: 3, speed: 1.8, size: .1, life: .45, gravity: -2, colors: FOAM });
      }
    }
    this.art ??= new SeaLife(this);
    this.art.update(game, this, p);
  }
}
