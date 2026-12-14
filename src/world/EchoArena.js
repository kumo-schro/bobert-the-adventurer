import { Entity } from '../core/Entity.js';
import { PLACES, SEA } from '../config.js';
import { Shop } from '../ui/Shop.js';
import { guidePortrait } from '../ui/FieldGuide.js';
import { FIELD_GUIDE } from '../data/fieldGuide.js';
import { DB } from '../data/db.js';
import { empowerEcho } from '../quest/forgeTrials.js';
import { SeasonBoss } from '../entities/SeasonBoss.js';
import { Slime } from '../entities/Slime.js';
import { Kraken } from '../entities/Kraken.js';
import { Eel } from '../entities/Eel.js';
import { Charibdis } from '../entities/Charibdis.js';
import { Vine } from '../entities/JungleMonsters.js';
import { Velizar } from '../entities/Velizar.js';
import { Thomage } from '../entities/Thomage.js';
import { GiantCrab } from '../entities/DeepMonsters.js';
import { KingStuart } from '../entities/KingStuart.js';
import { SlimeKing, BatQueen, AmberColossus } from '../entities/IsleBosses.js';
import { OldRumble, QueenSkitter, Goldfang } from '../entities/DungeonMonsters.js';
import { TheHush } from '../entities/FrostMonsters.js';
import { echoScenery } from './echoScenery.js';

// Reuse the original fights. No clones of a live quest or its completion callbacks.
const rivals = {
  gelationusSlime: at => Slime.boss(at),
  kraken: at => new Kraken(at),
  seaSerpent: at => new Eel(at, { kind: 'serpent' }),
  charibdis: at => new Charibdis(at),
  masterOak: (at, game) => game.quests.oak.makeFighter(at),
  viniac: at => new Vine(at),
  thomage: at => new Thomage(at),
  masterJackson: (at, game) => game.quests.jacksonDuel.makeFighter(at),
  velizar: at => new Velizar(at),
  clawdia: at => new GiantCrab(at),
  kingStuart: at => new KingStuart(at),
  slimeKing: at => new SlimeKing(at),
  batQueen: at => new BatQueen(at),
  amberColossus: at => new AmberColossus(at),
  oldRumble: at => new OldRumble(at),
  queenSkitter: at => new QueenSkitter(at),
  goldfang: at => new Goldfang(at),
  theHush: at => new TheHush(at),
};
const atSea = id => ['kraken', 'seaSerpent', 'charibdis'].includes(id);
// The first time we cross each quarter of the rival's health, compare
// against the same moment in this path's best completed run.
const splits = [.75, .5, .25];
function updatePace(round) {
  const { boss, elapsed, record } = round;
  if (round.paceUntil && elapsed >= round.paceUntil) {
    round.pace = 'Best ' + time(record.best);
    round.paceUntil = 0;
    round.ahead = false;
  }
  while (round.splits.length < splits.length && boss.health <= boss.maxHealth * splits[round.splits.length]) {
    const previous = record?.splits?.[round.splits.length];
    round.splits.push(elapsed);
    if (previous == null) continue;
    const delta = elapsed - previous;
    round.pace = Math.abs(delta) < .05 ? 'On pace' : time(Math.abs(delta)) + (delta > 0 ? ' behind' : ' ahead');
    round.ahead = delta < -.05;
    // A past split should never claim we're still ahead after the record.
    round.paceUntil = round.ahead ? Math.min(elapsed + 2, record.best) : elapsed + 2;
  }
}

const time = seconds => `${seconds.toFixed(1)} s`;
export const ARENA = 'Echo Arena';

export class EchoArena extends Entity {
  constructor(isle) {
    super();
    this.gate = isle.arenaGate;
    this.center = isle.arena;
    this.art = echoScenery(isle);
    this.art.sea.position.set(PLACES.echoBay.x, 0, PLACES.echoBay.z);
    this.art.sea.visible = false;
    this.object3d.add(this.art.land, this.art.sea);
    this.records = {};
    this.round = null;
    this.menu = new Shop({
      title: ARENA,
      greeting: p => `${p.className} · Fight at full health. Step outside the ring to stop. You’ll get your food and magic back.`,
      items: p => this.choices(p),
    });
  }

  onAdd(game) {
    game.arena = this;
    this.game = game;
    game.add(this.menu);
    game.cameraBlockers.push(this.art.drum);
    game.colliders.push(...this.art.posts,
      { x: this.gate.x, z: this.gate.z + 2, halfX: 1.45, halfZ: .86, sound: 'wood' });
  }

  choices(p) {
    const { stars } = this.game.guide.pages();
    const ids = Object.keys(rivals).filter(id => stars.has(id) || this.game.practice?.monster === id ||
      // Only one of these two ever needed to drop a key. Both can still be challenged.
      (stars.has('charibdis') && atSea(id)));
    // Keep the Yore trial shortcuts stable. Promote the last regular rival
    // within the rematch list, with no duplicate entry.
    const last = ids.indexOf(this.lastRival);
    if (last > 0) ids.unshift(...ids.splice(last, 1));
    const practice = ids.map(id => {
      const record = this.records[p.subclass ?? p.class]?.[id];
      const best = record ? `Best ${time(record.best)}${record.flawless ? ' · No-hit win ★' : ''}` : 'Set a first time';
      return {
        name: DB.monsters[id].name.replace(/ \(.*\)$/, ''),
        description: atSea(id) ? 'At sea · ' + best : best, icon: guidePortrait(id),
        action: true, price: 0, buttonLabel: id === this.lastRival ? 'Again' : 'Fight', buy: () => this.start(id),
      };
    });
    return this.game.seasons.trials.choices().concat(practice);
  }

  start(id, trial = false) {
    if (this.round || (trial && !this.game.seasons.trials.ready)) return;
    const { game } = this;
    const p = game.player;
    const sea = atSea(id);
    const { x, z } = sea ? PLACES.echoBay : this.center;
    const spot = { x, y: game.heightAt(x, z), z };
    const boss = rivals[id] ? rivals[id](spot, game) : new SeasonBoss(id, spot);
    // The player's real supplies never enter the arena. Keep them for a loss, a
    // walk-out, a win, or a save in the middle of the round.
    const supplies = { bookUse: p.bookUse, ultimateCharge: p.ultimateCharge, health: p.health, food: [...p.food], magic: p.magic,
      smiteReady: p.smiteReady, smiteKills: p.smiteKills };
    const round = this.round = {
      id, boss, trial, sea, x, z, supplies, path: p.subclass ?? p.class, elapsed: 0, flawless: true,
    };
    if (!trial) {
      round.splits = [];
      round.record = this.records[round.path]?.[id];
      round.pace = round.record ? 'Best ' + time(round.record.best) : '';
    }
    this.art.sea.visible = sea;
    p.health = p.maxHealth;
    p.bookUse = {};
    p.ultimateCharge = 0;
    p.stunTimer = p.invulnerable = 0;
    game.teleport(x, z - 8, { y: sea ? SEA.level - SEA.swimDepth : null, facing: 0 });
    p.swimming = sea;
    boss.echo = round;
    boss.aggro = true;
    if (trial) empowerEcho(boss);
    else boss.setMaxHealth(boss.stats.health);
    boss.onDefeated = () => { round.won = true; };
    game.add(boss);
    game.sound.play('thump');
  }

  // Keep lunges and evasive hops in the marked area, even on open water.
  contain(monster) {
    const { object3d, radius, echo } = monster;
    const p = object3d.position;
    const dx = p.x - echo.x, dz = p.z - echo.z;
    const limit = this.center.radius - radius - 1;
    const length = Math.hypot(dx, dz);
    if (length <= limit) return;
    p.x = echo.x + dx * limit / length;
    p.z = echo.z + dz * limit / length;
  }

  // Save and Continue at the drum, including during a sea battle.
  prepareSave(player) {
    if (!this.round) return;
    const { x, z } = this.gate;
    Object.assign(player, structuredClone(this.round.supplies), {
      position: { x, y: this.game.heightAt(x, z), z }, facing: 0, swimming: false, inBoat: false,
    });
  }

  hurt() {
    this.round.flawless = false;
    if (this.game.player.health === 0) this.round.lost = true;
  }

  update(dt, game) {
    const p = game.player;
    const pos = p.object3d.position;
    this.art.land.visible = Math.abs(pos.x - this.center.x) < 130 && Math.abs(pos.z - this.center.z) < 130;
    if (this.art.sea.visible) this.art.update(dt, game.elapsed);
    if (game.isUiOpen() || p.dead) return;
    const r = this.round;
    if (r) {
      r.elapsed += dt;
      if (r.boss instanceof QueenSkitter) {
        r.boss.callSpiders(dt, game, this.center, this.center.radius / 2, spider => r.boss.summon(game, spider));
      }
      // A knockback across the line shouldn't count as giving up.
      const beyond = Math.hypot(pos.x - r.x, pos.z - r.z) - this.center.radius;
      if (beyond > 0) {
        // Swimming takes longer to turn around. Start the grace period only
        // after Bobert can steer again, with a little more time after a shove.
        if (!r.returnBy || p.stunTimer > 0) {
          const seconds = p.stunTimer > 0 ? 2.5 : 1.5;
          if (!r.returnBy) game.questLog.toast('Step back inside to keep fighting!', { seconds });
          r.returnBy = r.elapsed + seconds;
        }
        if (r.elapsed > r.returnBy) r.left = true;
      } else r.returnBy = 0;
      return;
    }
    const d = Math.hypot(pos.x - this.gate.x, pos.z - this.gate.z - 2);
    if (d < 3.6 && !game.bossBar.boss) game.dialog.offerInteraction('Press T to play a boss rematch', d, () => this.menu.open());
  }

  // End only after every attacker has finished its update. A single hit can take
  // out several summons at once, or catch the boss on the same frame as Bobert.
  finishFrame() {
    const r = this.round;
    if (!r) return;
    if (!r.trial) updatePace(r);
    if (!(r.won || r.left || r.lost)) return;
    if (!r.trial) this.lastRival = r.id;
    this.round = null;
    const { game } = this;
    const p = game.player;
    for (const entity of game.entities.filter(e => e.echo === r)) game.remove(entity);
    this.art.sea.visible = false;
    Object.assign(p, r.supplies);
    p.boat = null;
    p.stunTimer = 0;
    p.endStarShield();
    game.teleport(this.gate.x, this.gate.z, { facing: 0 });
    if (!r.won || r.lost || r.left) {
      const page = FIELD_GUIDE[r.id];
      const tip = (r.boss.enraged && page?.later) || page?.tell;
      game.questLog.toast(r.left ? 'You left the ring.' : tip || 'Good try!', { icon: '🥁', seconds: r.left ? 3 : 6 });
      return;
    }
    if (r.trial) return game.seasons.trials.win(r.id);
    const path = this.records[r.path] ??= {};
    const prev = path[r.id];
    const best = !prev || r.elapsed < prev.best;
    path[r.id] = {
      best: best ? r.elapsed : prev.best,
      splits: best ? r.splits : prev.splits,
      flawless: r.flawless || !!prev?.flawless,
    };
    const result = [r.boss.boss, time(r.elapsed), best && 'New best!', r.flawless && 'No hits!'].filter(Boolean);
    if (prev && best && prev.best - r.elapsed >= .05) result.push(time(prev.best - r.elapsed) + ' faster');
    game.questLog.toast(result.join(' · '), { icon: '🏆', seconds: 5 });
    game.sound.play('quest');
    game.particles.burst(p.object3d.position, { count: 42, colors: ['#ffce40', '#73f5e1', '#fff9bd'], speed: 7 });
  }
}
