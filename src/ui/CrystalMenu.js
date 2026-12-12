import { ARENA } from '../world/EchoArena.js';
import { Shop } from './Shop.js';

// The crystal remembers a village when you reach it, even if you never overwrite a
// save there. Staying on this island keeps captains, boats and cave exits meaningful.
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

  visit(crystal) {
    if (!crystal.stop || this.visited.has(crystal.stop)) return;
    this.visited.add(crystal.stop);
    if (this.visited.size > 1) this.game.questLog.toast(`${crystal.stop} · Travel here from another Amberfall crystal.`, { icon: '💎' });
  }

  openAt(crystal) {
    this.here = crystal;
    this.open();
  }

  greetingForHere() {
    const { weather } = this.game;
    const rest = `Tomorrow at sea — ${weather.forecast(weather.day + 1)}.`;
    return this.here.stop ? `${this.here.stop} · Visit a crystal to unlock the trip. ${rest}` : rest;
  }

  choices() {
    const game = this.game;
    const rest = (morning) => {
      if (morning) game.weather.newDay();
      game.dayNight.time = morning ? .08 : .66;
      game.statusBar.fade();
      game.sound.play('magic', { pitch: morning ? 1.2 : .8 });
    };
    const list = [];
    if (!game.dayNight.isNight) list.push({
      name: 'Wait for dusk', description: 'See the stars and listen for bats.', icon: '🌙', action: true,
      price: 0, buttonLabel: 'Rest', buy: () => rest(false),
    });
    list.push({
      name: 'Sleep until morning', description: 'A new day and a fresh forecast.', icon: '☀️', action: true,
      price: 0, buttonLabel: 'Rest', buy: () => rest(true),
    });
    if (this.here.stop) for (const dest of this.stops) {
      if (dest === this.here) continue;
      const { x, z } = dest.object3d.position;
      const from = this.here.object3d.position;
      const arena = dest.stop === ARENA;
      list.push({
        name: dest.stop, description: arena ? 'Beat the drum to challenge a boss again.' : `${Math.round(Math.hypot(x - from.x, z - from.z))} m across Amberfall`,
        icon: '💎', action: true, price: 0, buttonLabel: 'Travel', locked: arena || this.visited.has(dest.stop) ? null : 'Visit first',
        lockedMessage: `Find the crystal at ${dest.stop} to open this route.`,
        buy: () => {
          // The crystal spots are chosen with room on either side. Arrive with
          // the crystal disarmed so a trip never overwrites a save mid-adventure.
          dest.armed = false;
          game.teleport(x + 1.25, z, { facing: arena ? Math.PI / 2 : Math.PI });
          game.sound.play('magic');
          game.questLog.toast(dest.stop, { icon: '💎' });
        },
      });
    }
    return list;
  }
}
