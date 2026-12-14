import { Vector3 } from 'three';
import { Entity } from '../core/Entity.js';
import { colliderAt } from '../core/collision.js';
import { AURORA_BEATS, AURORA_PITCHES } from '../entities/songbook.js';
import { lines } from '../data/db.js';
import { playVerseArt, verseArt } from './verseArt.js';

// The 3 + 3 + 2 horn call that later guides Bobert through the owl and
// Ward fights. Leave room after it for a player to press Use on high D.
const BEATS = AURORA_BEATS.map(beat => beat * 1.6);
const LENGTH = 2.5;
function note(game, i) {
  game.sound.play('note', { pitch: AURORA_PITCHES[i], volume: .88 });
}

// Work outward from the landmark, leaving room for a running approach.
// Existing trees, buildings and the tower take precedence over decoration.
function clearing(game, from, dx, dz) {
  for (let r = 0; r <= 14; r++) for (let i = 0; i < Math.max(1, 6 * r); i++) {
    const a = i * Math.PI / (3 * r || 1);
    const x = from.x + dx + r * Math.cos(a), z = from.z + dz + r * Math.sin(a);
    if (!game.isWalkable(x, z, 3)) continue;
    const y = game.heightAt(x, z);
    if (y > 10) continue;
    let clear = true;
    for (let u = -2; clear && u <= 2; u++) for (let v = -3; v <= 3; v++) {
      if (Math.abs(game.heightAt(x + u, z + v) - y) > .35 ||
          colliderAt(x + u, z + v, game.colliders, c => c.moving || c.isMonster)) {
        clear = false;
        break;
      }
    }
    if (clear) return new Vector3(x, y, z);
  }
  throw new Error('No open ground by the instrument at ' + from.x + ', ' + from.z);
}

export class Refrain extends Entity {
  onAdd(game) {
    game.refrain = this;
    this.game = game;
    this.player = game.player;
    // One entry per discovered place. The player can leave after waking an
    // instrument and answer later, even after a knockout or save.
    this.player.verses = {};
    const ward = game.seasons.homeWard.object3d.position;
    this.sites = [
      {
        id: 'wood', region: 'home', pos: clearing(game, ward, 7, -2), color: '#ffac4e',
        name: 'The split log', clue: 'By Ward on the cave road', move: 'Land a Sky Strike inside the ring',
        can: () => this.player.knowsSkyStrike,
        gift: 'Rebound', help: 'Hold jump as Sky Strike lands to spring back into the air.',
      },
      {
        id: 'tide', region: 'home', pos: clearing(game, game.towerIsland.center, 0, 14), color: '#4fecff',
        name: 'The twin sails', clue: 'North of the sea tower', move: 'Dream Dash through the sails',
        can: () => this.player.hasDreamDash,
        gift: 'Tailwind', help: 'Keep running out of a Dream Dash for a burst of speed.',
      },
      {
        id: 'vine', region: 'jungle', pos: clearing(game, game.jungle.flowerSpot, 0, 0), color: '#62ff9a',
        name: 'The sleeping seed', clue: 'At the jungle temple', move: 'Use the flower to fly through the sun',
        can: () => game.quests.thornhart.stage === 'complete',
        gift: 'Spring step', help: 'Double Jump from a burst of leaves to reach higher.',
      },
      {
        id: 'frost', region: 'deep', pos: clearing(game, game.deep.wreckSpot, -15, -7), color: '#afa2ff',
        name: 'The broken mast', clue: 'West of the sunken ship', move: 'Hold jump to glide between the ribs',
        can: () => this.player.hasFeather,
        gift: 'Snow sail', help: 'Hold jump to drift farther on each glide.',
      },
    ];
    this.time = 0;
    this.playing = -1;
  }

  awake(site) {
    return ['listening', 'answered'].includes(this.player.verses[site.id]);
  }

  solved(site) {
    return this.player.verses[site.id] === 'answered';
  }

  get complete() {
    return this.sites.every(s => this.solved(s));
  }

  guide(site) {
    const log = this.game.questLog;
    if (!site) return;
    const id = 'verse-' + site.id;
    // The journal keeps every discovery, the compass follows one at a time.
    for (const other of this.sites) if (other !== site) log.remove('verse-' + other.id);
    log.set(id, { title: site.name, objective: this.awake(site) ? 'Answer on the fourth star' : site.move,
      target: { questPosition: site.pos } });
    log.track(id);
  }

  homecoming() {
    this.duet = { time: 0, beat: -1 };
  }

  playDuet(dt, game) {
    const ward = game.seasons.homeWard.object3d.position;
    const p = this.player;
    const d = ward.distanceTo(p.object3d.position);
    if (d > 4 || p.dead || p.stunTimer > 0 || p.isAttacking) {
      this.duet = null;
      return;
    }
    const duet = this.duet;
    duet.time = Math.min(duet.time + dt, BEATS[3]);
    const beat = BEATS.findLastIndex(b => b <= duet.time);
    if (beat !== duet.beat) {
      duet.beat = beat;
      if (beat < 3) {
        note(game, beat);
        game.particles.burst(ward.clone().setY(ward.y + 2), { count: 9, speed: 1.8, life: .5, colors: [this.sites[beat].color] });
      }
    }
    const ready = beat === 3;
    game.dialog.offerInteraction(ready ? 'play the last note with Ward' : 'listen to Ward', 0, () => {
      if (!ready) return;
      this.duet = null;
      note(game, 3);
      game.particles.burst(p.object3d.position.clone().setY(ward.y + 2), {
        count: 70, colors: this.sites.map(s => s.color), speed: 4, gravity: -1, life: 2,
      });
      game.questLog.toast('Four beats. Welcome home, Bobert.', { seconds: 6, icon: '♫' });
      p.verses.home = 'answered';
    }, { start: .93, end: 1, value: duet.time / BEATS[3], ready });
  }

  wake(site) {
    if (this.awake(site)) return;
    this.player.verses[site.id] = 'listening';
    const log = this.game.questLog;
    if (log.entries.has('verse-' + site.id)) {
      log.set('verse-' + site.id, { title: site.name, objective: 'Answer on the fourth star',
        target: { questPosition: site.pos }, focus: false });
    }
    this.reset();
    this.game.particles.burst(site.pos, { count: 26, colors: [site.color, '#ffef94'], speed: 3, life: .9 });
    this.game.questLog.toast('Three notes, then your turn. Press Use when the fourth star shines!', { icon: '♫', seconds: 5 });
  }

  onSkyStrike(game, pos) {
    const wood = this.sites[0];
    if (wood.can() && pos.distanceToSquared(wood.pos) < 2.2 ** 2) this.wake(wood);
    if (this.solved(wood) && game.input.held('jump') && !game.isUiOpen() && !this.player.dead) {
      this.lift(13);
    }
  }

  lift(speed) {
    const p = this.player;
    p.onGround = false;
    p.coyote = p.jumpBuffer = 0;
    p.velocity.y = speed;
    this.game.sound.play('boing', { volume: .65 });
  }

  answer(site) {
    const g = this.game;
    const first = !this.solved(site);
    this.player.verses[site.id] = 'answered';
    g.questLog.complete('verse-' + site.id);
    note(g, 3);
    g.particles.burst(site.pos.clone().setY(site.pos.y + 2), {
      count: 42, colors: [site.color, '#ffe178', '#fffbea'], speed: 4, size: .17, life: 1.4, gravity: -2,
    });
    g.dialog.show('Narrator', lines('refrain.' + site.id + '.answer'), { onClose: () => {
      if (!first) return;
      g.questLog.toast(site.gift + ' · ' + site.help, { icon: '♫', seconds: 7 });
      if (this.complete) g.questLog.toast('The song is whole. Play it with Ward when he’s home again.', { icon: '✦', seconds: 6 });
    } });
  }

  reset() {
    this.time = 0;
    this.playing = -1;
    this.misses = 0;
    this.launch = false;
  }

  update(dt, game) {
    const p = this.player, pos = p.object3d.position;
    if (this.duet && !game.isUiOpen() && !game.uiWasOpen) this.playDuet(dt, game);
    const site = this.sites.find(s => s.pos.distanceToSquared(pos) < 68 ** 2);
    if (site !== this.near) {
      if (this.near) this.near.art.group.visible = false;
      this.near = site;
      this.reset();
      if (site) {
        if (!site.art) {
          site.art = verseArt(game, site);
          this.object3d.add(site.art.group);
        }
        site.art.group.visible = true;
      }
    }
    if (!site || game.isUiOpen() || game.uiWasOpen) return;
    const d = Math.hypot(site.pos.x - pos.x, site.pos.z - pos.z);
    const close = d < 2.35 && Math.abs(pos.y - site.pos.y) < 4;
    const free = !p.boat && !p.swimming && !p.dead && p.stunTimer <= 0 && !game.bossBar.boss;
    const solved = this.solved(site);
    let ready = false;
    if (!free || !close) {
      this.reset();
    } else {
      p.verses[site.id] ??= 'heard';
      if (!this.awake(site) && site.can()) {
        if ((site.id === 'tide' && p.rolling) || (site.id === 'frost' && p.gliding) ||
            (site.id === 'vine' && this.launch && pos.y > site.pos.y + 2.6)) this.wake(site);
      }
      if (p.onGround && !p.rolling && !p.isAttacking && !p.usingBow) {
        const offer = (what, action, meter) => game.dialog.offerInteraction('Press T to ' + what, d, action, meter);
        if (solved) offer('remember ' + site.name.toLowerCase(), () => this.answer(site));
        else if (!this.awake(site)) {
          this.launch = false;
          if (site.id === 'vine' && site.can()) offer('ride the flower', () => {
            this.launch = true;
            this.lift(14);
          });
          else offer(site.can() ? 'read how to wake the instrument' : 'read the faded carving', () => {
            game.dialog.show('Narrator', lines('refrain.' + site.id + '.clue'));
          });
        } else {
          this.time = (this.time + dt) % LENGTH;
          const beat = BEATS.findLastIndex(b => b <= this.time);
          if (beat !== this.playing && beat < 3) note(game, beat);
          this.playing = beat;
          // The cue never requires hearing or reaction speed. Each miss
          // widens it, and after three tries the next press always lands.
          const window = .24 + this.misses * .13;
          ready = this.misses >= 3 || Math.abs(this.time - BEATS[3]) <= window;
          offer(ready ? 'answer now!' : 'answer on the fourth star', () => {
            if (ready) this.answer(site);
            else {
              this.misses++;
              game.sound.play('wood', { volume: .4 });
            }
          }, { start: this.misses >= 3 ? 0 : (BEATS[3] - window) / LENGTH,
            end: this.misses >= 3 ? 1 : (BEATS[3] + window) / LENGTH, value: this.time / LENGTH, ready });
        }
      }
    }
    playVerseArt(game, site, this.awake(site), solved, this.playing, ready);
  }
}
