import { Vector3 } from 'three';
import { DB, monsterStats, text } from '../data/db.js';
import { Shop } from '../ui/Shop.js';
import { fragmentNear } from './fragments.js';

const guardians = ['thornhart', 'sunscale', 'amberColossus', 'theHush'];
const icons = ['🌸', '☀️', '🍁', '❄️'];
const steelPrice = 10000;
const firstBounty = steelPrice / guardians.length;
const repeatBounty = 1000;

// Use live stats, including editor changes, without changing the ordinary
// encounters or practice fights. Keep dodge windows readable at full speed.
export function empowerEcho(boss) {
  const all = monsterStats('all');
  boss.stats = new Proxy(boss.stats, {
    get(stats, key) {
      const value = stats[key];
      switch (key) {
        case 'health': return Math.round(Math.max(all.echoHealth, value) * all.forgeHealth);
        case 'damage': return Math.round(value * all.forgeDamage);
        case 'speed': return value * all.forgeTempo;
        case 'poundCooldown':
        case 'specialCooldown': return value / all.forgeTempo;
        default: return value;
      }
    },
  });
  boss.refreshStats();
}

// One ritual across all classes. Save stable piece numbers and guardian IDs,
// never meshes or an unfinished round. Existing reforged weapons stay whole.
export class ForgeTrials {
  constructor(game) {
    this.game = game;
  }

  openShop() {
    if (this.shop) return this.shop.open();
    const game = this.game;
    this.shop = game.add(new Shop({
      title: 'Master Cinder’s forge',
      greeting: () => text('aurora.steel'),
      items: p => [{
        name: 'Starsteel', icon: '🌠', price: steelPrice,
        description: 'Binds the four seasons into the Aurora.',
        owned: p.auroraTrials.paid,
        bought: text('aurora.paid'),
        buy: () => {
          p.auroraTrials.paid = true;
          game.onStoryStep();
        },
      }],
    }));
    this.shop.open();
  }

  get state() {
    return this.game.player.auroraTrials;
  }

  get ready() {
    return !!this.sparks && this.state.found.length === this.sparks.length && !this.state.paid;
  }

  get won() {
    return guardians.every(id => this.state?.wins.includes(id));
  }

  prepare() {
    if (this.sparks) return;
    const g = this.game;
    g.player.auroraTrials ??= { found: [], wins: [], paid: false };
    // The same landmarks the villagers taught us to find on the first visit.
    const trails = [
      [g.spring.name, '#6cff9a', g.spring.stations],
      [g.summer.name, '#ffd430', g.summer.stations],
      // Keep away from the key pieces if Ida's quest is also active.
      ['Amberfall', '#ff7950', g.pathIsle.villages.map(v => ({ x: v.puzzleSpot.x, z: v.puzzleSpot.z - 7 }))],
      ['Frostreach', '#8deaff', g.frost.trails],
    ];
    this.sparks = [];
    for (const [island, color, spots] of trails) {
      for (const spot of spots) {
        const index = this.sparks.length;
        const item = this.state.found.includes(index) ? null : fragmentNear(g, spot, color, () => {
          this.state.found.push(index);
          this.sparks[index].item = null;
          g.onStoryStep();
        });
        this.sparks.push({ island, item });
      }
    }
  }

  checkWallet() {
    if (this.watchPrice === undefined || this.watchPrice === (this.game.player.coins >= steelPrice)) return;
    this.game.onStoryStep();
  }

  next(master) {
    this.prepare();
    const g = this.game;
    const { found, wins, paid } = this.state;
    this.watchPrice = this.won && !paid ? g.player.coins >= steelPrice : undefined;
    const spark = this.sparks.find(s => s.item);
    if (spark) return {
      objective: `Find the sparks of Yore on ${spark.island} · ${found.length}/${this.sparks.length}`,
      target: spark.item,
    };
    if (!this.won || (!paid && g.player.coins < steelPrice)) {
      const { x, z } = g.arena.gate;
      return {
        objective: this.won ? 'Earn more gold at the Echo Arena for Starsteel' :
          `Win the trials of Yore at Amberfall’s Echo Arena · ${wins.length}/${guardians.length}`,
        target: { questPosition: new Vector3(x, g.heightAt(x, z), z) },
      };
    }
    return { objective: paid ? 'Reforge the Aurora with Master Cinder on Sunspire' :
      'Buy Starsteel from Master Cinder on Sunspire · 10,000 gold', target: master };
  }

  choices() {
    if (!this.ready) return [];
    return guardians.map((id, index) => {
      const won = this.state.wins.includes(id);
      return {
        name: `Yore · ${DB.monsters[id].name}`, icon: icons[index],
        description: `${won ? 'Won ★' : 'Hard trial'} · ${won ? repeatBounty : firstBounty} gold`,
        action: true, price: 0, buttonLabel: 'Fight', buy: () => this.game.arena.start(id, true),
      };
    });
  }

  win(id) {
    if (!this.ready || !guardians.includes(id)) return;
    const first = !this.state.wins.includes(id);
    if (first) this.state.wins.push(id);
    const gold = first ? firstBounty : repeatBounty;
    this.game.player.addCoins(gold);
    this.game.questLog.toast(`${DB.monsters[id].name} · +${gold} gold`, { icon: '🏆', seconds: 5 });
    this.game.sound.play('quest');
    this.game.onStoryStep();
  }
}
