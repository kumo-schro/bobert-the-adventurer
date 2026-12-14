import { Entity } from '../core/Entity.js';
import { BUFFS, DREAM, MAGIC, PLACES, SEA } from '../config.js';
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
import { CUPS, awards, cupRecord, cupTime as time, featuredCup, winCup } from './echoCups.js';
import { EncoreMenu } from './EncoreMenu.js';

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
    this.encore = new EncoreMenu(this);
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
    game.add(this.encore);
    game.cameraBlockers.push(this.art.drum, this.art.stand);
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
    const choices = this.game.seasons.trials.choices();
    if (p.wardFreed) choices.push(this.encore.item());
    return choices.concat(practice);
  }

  startCup(cup = featuredCup(this.records)) {
    const p = this.game.player;
    if (!p.wardFreed || this.round || !CUPS.includes(cup)) return;
    // Everyone starts with fresh books and magic, an empty pack and no borrowed
    // buffs. Bank the adventure's cooldowns separately from the save fields.
    const timers = {};
    for (const key of ['secondWindTimer', 'burstCooldown', 'dodgeCooldown', 'shieldHits', 'shieldTimer',
      'invulnerable', 'regenTimer', 'sinceHurt']) {
      timers[key] = p[key];
      p[key] = 0;
    }
    p.endStarShield();
    const path = p.subclass ?? p.class;
    this.start(cup.foes[0], false, {
      cup, timers, path, best: cupRecord(this.records, cup, path),
      elapsed: 0, splits: [], flawless: true, unaided: true,
    });
  }

  nextAct(gift) {
    const r = this.round;
    if (!r?.intermission) return;
    const { run } = r, p = this.game.player;
    // One gift per act. The shield and Quick Feet also help if the matching
    // meter is already full when the fight ends.
    p.buffs = {};
    if (gift === 'mend') {
      p.health = p.maxHealth;
      p.shieldHits = DREAM.shieldHits;
      p.shieldTimer = DREAM.shieldTime;
      p.bubble.visible = true;
    }
    if (gift === 'charge') {
      p.combat.gain(100);
      p.buffs.quickFeet = BUFFS.seconds;
      if (p.hasConduit) p.magic = MAGIC.max;
      p.bookUse = {};
    }
    if (gift !== 'skip') run.unaided = false;
    this.round = null;
    this.start(run.cup.foes[run.splits.length], false, run);
  }

  start(id, trial = false, run = null) {
    if (this.round || (trial && !this.game.seasons.trials.ready)) return;
    const { game } = this;
    const p = game.player;
    const sea = atSea(id);
    const { x, z } = sea ? PLACES.echoBay : this.center;
    const spot = { x, y: game.heightAt(x, z), z };
    const boss = rivals[id] ? rivals[id](spot, game) : new SeasonBoss(id, spot);
    // The player's real supplies never enter the arena. Keep them for a loss, a
    // walk-out, a win, or a save in the middle of the round.
    const supplies = run?.supplies ?? { bookUse: p.bookUse, ultimateCharge: p.ultimateCharge, health: p.health, food: [...p.food], magic: p.magic,
      smiteReady: p.smiteReady, smiteKills: p.smiteKills };
    const round = this.round = {
      id, boss, trial, run, sea, x, z, supplies, path: p.subclass ?? p.class, elapsed: 0, flawless: true,
    };
    if (run) {
      const act = run.splits.length + 1;
      round.pace = `Act ${act}/${run.cup.foes.length}`;
      const split = run.best?.splits?.[act - 1], before = act === 1 ? 0 : run.best?.splits?.[act - 2];
      if (Number.isFinite(split) && Number.isFinite(before) && split > before) round.pace += ' · Aim ' + time(split - before);
      if (!run.supplies) {
        run.supplies = supplies;
        supplies.buffs = p.buffs;
        p.buffs = {};
        p.food = [];
        p.magic = p.hasConduit ? MAGIC.max : 0;
        p.smiteReady = false;
        p.smiteKills = 0;
      }
      p.sinceHurt = 0;
    } else if (!trial) {
      round.splits = [];
      round.record = this.records[round.path]?.[id];
      round.pace = round.record ? 'Best ' + time(round.record.best) : '';
    }
    this.art.sea.visible = sea;
    if (!run?.splits.length) {
      p.health = p.maxHealth;
      p.bookUse = {};
      p.ultimateCharge = 0;
    }
    p.stunTimer = p.invulnerable = 0;
    game.teleport(x, z - 8, { y: sea ? SEA.level - SEA.swimDepth : null, facing: 0 });
    p.swimming = sea;
    boss.echo = round;
    boss.aggro = true;
    if (trial || (run && run.splits.length === run.cup.foes.length - 1)) empowerEcho(boss);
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
    if (p.wardFreed && !this.art.stand.visible) {
      this.art.stand.visible = true;
      game.colliders.push(this.art.counter);
      this.showTrophies();
    }
    if (this.art.sea.visible) this.art.update(dt, game.elapsed);
    if (game.isUiOpen() || p.dead) return;
    const r = this.round;
    if (r) {
      if (r.intermission) return;
      r.elapsed += dt;
      if (r.run && (p.subclass ?? p.class) !== r.run.path) r.left = true;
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
    if (game.bossBar.boss) return;
    if (d < 3.6) game.dialog.offerInteraction(p.wardFreed ? 'Press T to play Encore or a rematch' :
      'Press T to play a boss rematch', d, () => this.menu.open());
    if (p.wardFreed) {
      const counter = this.art.counter;
      const near = Math.hypot(pos.x - counter.x, pos.z - counter.z);
      if (near < 3.5) game.dialog.offerInteraction('Press T to see the Encore trophies', near, () => this.encore.open());
    }
  }

  showTrophies() {
    this.art.trophies.forEach(({ cup, wings, star }, i) => {
      const earned = awards(this.records, CUPS[i]);
      cup.visible = earned.won;
      wings.visible = earned.wings;
      star.visible = earned.star;
    });
  }

  returnToDrum() {
    const { game, round } = this;
    this.round = null;
    const p = game.player;
    Object.assign(p, round.supplies);
    p.boat = null;
    p.stunTimer = 0;
    p.endStarShield();
    if (round.run) {
      Object.assign(p, round.run.timers);
      p.bubble.visible = p.shieldHits > 0;
      p.burstTimer = 0;
      p.burstRing.visible = false;
    }
    game.teleport(this.gate.x, this.gate.z, { facing: 0 });
  }

  clearAct(round) {
    const { game } = this;
    const { run } = round, p = game.player;
    run.elapsed += round.elapsed;
    run.flawless &&= round.flawless;
    run.splits.push(run.elapsed);
    game.sound.play('quest');
    if (run.splits.length < run.cup.foes.length) {
      // Keep the banked supplies and the round's interaction lock through
      // the break. A save at this point still belongs back at the drum.
      round.intermission = true;
      p.combat.clear();
      p.resetCombat();
      p.endStarShield();
      return this.encore.breakTime(run);
    }
    winCup(this.records, run);
    this.showTrophies();
    this.returnToDrum();
    game.particles.burst(p.object3d.position, { count: 64, colors: ['#ffce40', run.cup.color, '#fff9bd'], speed: 8 });
    this.encore.result(run);
  }

  // End only after every attacker has finished its update. A single hit can take
  // out several summons at once, or catch the boss on the same frame as Bobert.
  finishFrame() {
    const r = this.round;
    if (!r || r.intermission) return;
    if (!r.trial && !r.run) updatePace(r);
    if (!(r.won || r.left || r.lost)) return;
    const { game } = this;
    const p = game.player;
    // A bag or a pause opened on the last hit owns the screen until it closes.
    if (r.run && game.isUiOpen()) return;
    for (const entity of game.entities.filter(e => e.echo === r)) game.remove(entity);
    this.art.sea.visible = false;
    if (!r.trial && !r.run) this.lastRival = r.id;
    if (!r.won || r.lost || r.left) {
      this.returnToDrum();
      const page = FIELD_GUIDE[r.id];
      const tip = (r.boss.enraged && page?.later) || page?.tell || 'Good try!';
      if (r.run && !r.left) {
        r.run.elapsed += r.elapsed;
        return this.encore.result(r.run, tip);
      }
      game.questLog.toast(r.left ? 'You left the ring.' : tip, { icon: '🥁', seconds: r.left ? 3 : 6 });
      return;
    }
    if (r.run) return this.clearAct(r);
    this.returnToDrum();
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
