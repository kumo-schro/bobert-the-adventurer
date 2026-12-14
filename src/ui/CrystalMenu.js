import { PLAYER_RADIUS } from '../entities/Player.js';
import { ARENA } from '../world/EchoArena.js';
import { pushOut } from '../core/collision.js';
import { Shop } from './Shop.js';

export class CrystalMenu extends Shop {
  constructor() {
    super({
      title: '💎 Save crystal',
      greeting: () => this.greetingForHere(),
      items: () => this.choices(),
    });
    this.visited = new Set();
  }

  onAdd(game) {
    super.onAdd(game);
    game.crystals = this;
    this.stops = game.savePoints.filter(c => c.stop);
  }

  get anchorPoint() {
    const pos = this.game.player.spawn;
    return this.game.savePoints.find(s => s.object3d.position.distanceToSquared(pos) < 2.5 ** 2);
  }

  get anchorName() {
    return this.anchorPoint?.route ?? 'Crestview';
  }

  // Never store an airborne position or the deck of a passing boat.
  anchor(point) {
    const p = this.game.player;
    p.spawn.copy(p.object3d.position);
    p.spawn.y = this.game.heightAt(p.spawn.x, p.spawn.z);
    this.visited.add(point.route);
    point.armed = false;
  }

  visit(crystal) {
    const { route } = crystal;
    if (this.visited.has(route)) return;
    this.visited.add(route);
    if (this.game.player.hasCrystal && route !== 'Crestview') {
      this.game.questLog.toast(`${route} · A new fast travel stop!`, { icon: '💎' });
    }
  }

  openAt(crystal) {
    this.here = crystal;
    this.open();
  }

  greetingForHere() {
    const { weather, player } = this.game;
    const hint = player.hasCrystal ? 'Travel to stones you’ve visited.' : 'Help Captain Finn to unlock fast travel.';
    return `${this.here.route} · ${hint} Tomorrow at sea — ${weather.forecast(weather.day + 1)}.`;
  }

  travel(dest) {
    const game = this.game;
    const spot = dest.object3d.position;
    const at = spot.clone();
    // Reserve the same clear spot a walker would use. NPCs can wander
    // through a landing between visits, so try the other sides too.
    let clear = false;
    for (let i = 0; i < 8; i++) {
      const a = (dest.stop === ARENA ? 0 : Math.PI) + i * Math.PI / 4;
      at.set(spot.x + 1.4 * Math.cos(a), spot.y, spot.z + 1.4 * Math.sin(a));
      pushOut(at, PLAYER_RADIUS, game.colliders);
      if (game.isWalkable(at.x, at.z) && at.distanceTo(spot) < 1.78 && Math.abs(game.heightAt(at.x, at.z) - spot.y) < .6) {
        clear = true;
        break;
      }
    }
    if (!clear) {
      game.questLog.toast(dest.route + ' · There’s no room to land yet. Try again in a moment.');
      return;
    }
    game.teleport(at.x, at.z, { facing: dest.stop === ARENA ? Math.PI / 2 : Math.PI });
    // This is a new recovery point, but a trip never overwrites a manual save.
    this.anchor(dest);
    game.sound.play('magic');
    game.particles.burst(spot.clone().setY(spot.y + 1), {
      count: 28, colors: ['#fff1b5', '#9affed', '#97caff'], speed: 3, gravity: -3,
    });
    game.questLog.toast(dest.route + ' · You’ll wake up here.', { icon: '💎' });
  }

  choices() {
    const game = this.game;
    const list = [];
    if (!game.dayNight.isNight) list.push({
      name: 'Wait for dusk', description: 'See the stars and listen for bats.', icon: '🌙', action: true,
      price: 0, buttonLabel: 'Rest', buy: () => game.dayNight.rest(false),
    });
    list.push({
      name: 'Sleep until morning', description: 'A new day and a fresh forecast.', icon: '☀️', action: true,
      price: 0, buttonLabel: 'Rest', buy: () => game.dayNight.rest(true),
    });
    // Keep the numbered local shortcuts and discovery clues on Amberfall.
    // Elsewhere the network shows only known places, to avoid story spoilers.
    const local = this.here.stop ? this.stops : [];
    const distant = game.player.hasCrystal ? game.savePoints.filter(s =>
      !local.includes(s) && (s.route === 'Crestview' || this.visited.has(s.route))) : [];
    for (const group of [local, distant]) {
      let section = group === local ? 'Amberfall' : 'Fast travel';
      for (const dest of group) {
        if (dest === this.here) continue;
        const { x, z } = dest.object3d.position;
        const from = this.here.object3d.position;
        const arena = dest.stop === ARENA;
        const description = arena ? 'Beat the drum to challenge a boss again.' : group === local
          ? `${Math.round(Math.hypot(x - from.x, z - from.z))} m across Amberfall`
          : dest.stop ? 'Amberfall' : dest.route.endsWith(' Islet') ? `Home sea · ${z > 0 ? 'north' : 'south'}${x > 0 ? 'east' : 'west'}` : 'Wake up here if you fall.';
        list.push({
          section, name: dest.route, description, icon: '💎', action: true, price: 0, buttonLabel: 'Travel',
          locked: group === local && !arena && !this.visited.has(dest.route) ? 'Visit first' : null,
          lockedMessage: `Find the crystal at ${dest.route} to open this route.`,
          buy: () => this.travel(dest),
        });
        section = null;
      }
    }
    return list;
  }
}
