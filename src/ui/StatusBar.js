import { Entity } from '../core/Entity.js';
import { BOAT, HEART, BUFFS, MAGIC, DREAM, healthText } from '../config.js';
import { battleSong } from '../entities/songbook.js';
import { keyName } from '../controls.js';
import { icon } from './icons.js';

const HEART_SVG = '<svg viewBox="0 0 16 14"><path d="M8 13.5 1.6 7.2A3.9 3.9 0 0 1 8 2.4a3.9 3.9 0 0 1 6.4 4.8Z"/></svg>';

const SHAKE = [0, -5, 5, -3, 2, 0].map((x) => ({ transform: `translateX(${x}px)` }));

/** A persistent action slot. Most frames change nothing, even during a cooldown. */
class Slot {
  constructor(parent, id, action) {
    this.action = action;
    this.el = document.createElement('div');
    this.el.className = 'slot';
    this.el.dataset.id = id;
    this.el.innerHTML = '<div class="slot-icon"></div><span class="badge"></span><div class="cooldown hidden"></div><kbd></kbd><div class="slot-label"></div>';
    this.icon = this.el.querySelector('.slot-icon');
    this.badge = this.el.querySelector('.badge');
    this.cooldown = this.el.querySelector('.cooldown');
    this.key = this.el.querySelector('kbd');
    this.label = this.el.querySelector('.slot-label');
    parent.append(this.el);
  }

  update(bindings, name, label, { off = false, hot = false, badge = '', cooldown = 0, pad = '' } = {}) {
    this.el.classList.toggle('hidden', !name);
    if (!name) return;
    if (this.name !== name) {
      this.name = name;
      this.icon.innerHTML = icon(name);
    }
    const code = pad || bindings[this.action][0];
    if (this.code !== code) {
      this.code = code;
      this.key.textContent = pad || keyName(code);
    }
    if (this.caption !== label) {
      this.caption = label;
      this.label.textContent = label;
    }
    if (this.count !== badge) {
      this.count = badge;
      this.badge.textContent = badge;
    }
    this.el.classList.toggle('off', !!off);
    this.el.classList.toggle('hot', !!hot);
    const fraction = Math.round(cooldown * 20) / 20;
    if (fraction !== this.fraction) {
      this.fraction = fraction;
      this.cooldown.classList.toggle('hidden', fraction <= 0);
      this.cooldown.style.setProperty('--cd', fraction);
    }
  }
}

/**
 * The HUD. Top left: health, level and xp, magic (once you have a magic conduit), coins and buffs.
 * Bottom right: the action bar, one slot per thing you can do, with its key (slots appear as
 * you get the gear, and dim while they can't be used). Plus the power bow's charge, a red edge
 * when you get hurt (and a heartbeat when you're nearly out), and the "knocked out" message.
 * Lives at game.statusBar. Reads from game.player.
 */
export class StatusBar extends Entity {
  constructor() {
    super();
    this.el = document.createElement('div');
    this.el.className = 'hud';
    this.el.innerHTML = `
      <div class="hearts"></div>
      <div class="xp" title="Beat monsters to get xp and level up!"><span class="xp-level"></span><div class="xp-bar"><div class="xp-fill"></div></div></div>
      <div class="pill small smite hidden"></div>
      <div class="magic hidden"><div class="magic-fill"></div><div class="magic-ticks"></div></div>
      <div class="hud-row">
        <div class="pill coins"><span class="coin"></span><span class="coin-count">0</span></div>
      </div>
      <div class="buffs"></div>`;
    this.heartsEl = this.el.querySelector('.hearts');
    this.xpLevel = this.el.querySelector('.xp-level');
    this.xpFill = this.el.querySelector('.xp-fill');
    this.smiteEl = this.el.querySelector('.smite');
    this.magicEl = this.el.querySelector('.magic');
    this.magicFill = this.el.querySelector('.magic-fill');
    this.magicTicks = this.el.querySelector('.magic-ticks');
    this.coinsEl = this.el.querySelector('.coins');
    this.coinCount = this.el.querySelector('.coin-count');
    this.buffsEl = this.el.querySelector('.buffs');
    this.buffs = Object.entries(BUFFS).filter(([, buff]) => buff.icon).map(([id, buff]) => {
      const el = document.createElement('span');
      el.className = 'pill small hidden';
      el.title = buff.name;
      this.buffsEl.append(el);
      return { id, el, icon: buff.icon };
    });

    this.actionsEl = document.createElement('div');
    this.actionsEl.className = 'actions';
    this.roll = new Slot(this.actionsEl, 'roll', 'dodge');
    this.attack = new Slot(this.actionsEl, 'sword', 'swing');
    this.shield = new Slot(this.actionsEl, 'shield', 'shield');
    this.bow = new Slot(this.actionsEl, 'bow', 'bow');
    this.burst = new Slot(this.actionsEl, 'burst', 'power');
    this.food = new Slot(this.actionsEl, 'food', 'eat');

    this.follow = document.createElement('div');
    this.follow.className = 'follow-up hidden';
    this.follow.innerHTML = '<kbd></kbd><span></span>';
    this.followKey = this.follow.querySelector('kbd');
    this.followMove = this.follow.querySelector('span');
    this.chargeEl = document.createElement('div');
    this.chargeEl.className = 'charge hidden';
    this.chargeEl.innerHTML = '<div class="charge-pips"></div>';
    this.pips = this.chargeEl.firstElementChild;

    this.vignetteEl = document.createElement('div');
    this.vignetteEl.className = 'vignette';

    this.fadeEl = document.createElement('div');
    this.fadeEl.className = 'fade';

    this.defeatEl = document.createElement('div');
    this.defeatEl.className = 'defeated hidden';
    this.defeatEl.innerHTML = '<div class="defeated-title">Knocked out!</div><div class="defeated-sub">Getting back up...</div>';

    document.body.append(this.vignetteEl, this.el, this.actionsEl, this.fadeEl, this.defeatEl, this.chargeEl, this.follow);
    this.shown = {};
  }

  onAdd(game) {
    game.statusBar = this;
    this.effects = game.effects;
    this.el.append(game.meter.el);
  }

  hurt() {
    this.vignetteEl.animate([{ opacity: this.effects.reduced ? 0.4 : 1 }, { opacity: 0 }], { duration: 450, easing: 'ease-out' });
    if (!this.effects.reduced) this.heartsEl.animate(SHAKE, 350);
  }

  healed() {
    this.heartsEl.animate([{ filter: 'brightness(1.8)' }, { filter: 'none' }], 500);
  }

  coinPop() {
    if (!this.effects.reduced) this.coinsEl.animate([{ transform: 'scale(1.15)' }, { transform: 'none' }], 300);
  }

  needMagic() {
    this.magicEl.animate(this.effects.reduced ? [{ opacity: .45 }, { opacity: 1 }] : SHAKE, 350);
  }

  depart(destination, seconds) {
    this.transition?.cancel();
    this.fadeEl.textContent = destination;
    this.transition = this.fadeEl.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: seconds * 1000, easing: 'ease-in', fill: 'forwards',
    });
  }

  // Cancel any previous effect, including two moves in one frame on boat loads.
  fade() {
    this.transition?.cancel();
    this.transition = this.fadeEl.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: this.effects.reduced ? 150 : 450, easing: 'ease-out',
    });
    this.transition.onfinish = () => { this.fadeEl.textContent = ''; };
  }

  showDefeated(on, place) {
    if (on) this.defeatEl.querySelector('.defeated-sub').textContent = `Waking up at ${place}…`;
    this.defeatEl.classList.toggle('hidden', !on);
  }

  update(_dt, game) {
    const p = game.player;
    const hidden = document.body.classList.contains('in-cutscene') || document.body.classList.contains('title-open');
    this.el.classList.toggle('hidden', hidden);
    this.actionsEl.classList.toggle('hidden', hidden);

    // Health: a heart for every three points; each heart shows how many thirds of it are left.
    if (p.health !== this.shown.health || p.maxHealth !== this.shown.maxHealth) {
      if (this.shown.health !== undefined && p.health > this.shown.health) this.healed();
      if (p.maxHealth > 20 * HEART) {
        this.heartsEl.textContent = `♥ ${healthText(p.health)} / ${healthText(p.maxHealth)} health`;
      } else {
        if (p.maxHealth !== this.shown.maxHealth) {
          const base = HEART_SVG.replace('<svg', '<svg class="heart-base"');
          this.heartsEl.innerHTML = `<span class="heart">${base}<span class="heart-fill">${HEART_SVG}</span></span>`.repeat(Math.ceil(p.maxHealth / HEART));
          this.fills = this.heartsEl.querySelectorAll('.heart-fill');
        }
        this.fills.forEach((fill, i) => {
          const thirds = Math.max(0, Math.min(HEART, p.health - i * HEART));
          fill.style.width = `${thirds / HEART * 100}%`;
        });
      }
    }
    const low = !p.dead && p.health <= HEART && p.maxHealth > 2 * HEART; // one heart left (of more than two)
    this.vignetteEl.classList.toggle('low', low);

    // Magic: a bar, with a mark for every Star Burst's worth.
    const magic = p.hasConduit ? Math.floor(p.magic) : null;
    if (magic !== this.shown.magic) {
      this.magicEl.classList.toggle('hidden', magic === null);
      if (magic !== null) {
        this.magicFill.style.width = `${(magic / MAGIC.max) * 100}%`;
        this.magicEl.classList.toggle('ready', magic >= MAGIC.burstCost);
        if (this.shown.magic === undefined || this.shown.magic === null) {
          this.magicTicks.innerHTML = Array.from({ length: MAGIC.max / MAGIC.burstCost - 1 }, () => '<span></span>').join('');
        }
      }
    }

    // Level: a number, and a bar that fills up as monsters give xp.
    if (p.level !== this.shown.level || p.xp !== this.shown.xp) {
      this.xpLevel.textContent = `Level ${p.level}`;
      this.xpFill.style.width = `${(p.xp / p.xpToNext) * 100}%`;
    }

    // A paladin's Divine Smite: how many monsters until it's ready, then "ready!" until it's used.
    const smite = p.smite ? (p.smiteReady ? 'ready' : `${p.smiteKills}/${p.smite.every}`) : null;
    if (smite !== this.shown.smite) {
      this.smiteEl.classList.toggle('hidden', smite === null);
      this.smiteEl.classList.toggle('ready', smite === 'ready');
      this.smiteEl.textContent = smite === 'ready' ? '✨ Divine Smite ready!' : `✨ Smite ${smite}`;
    }

    if (p.coins !== this.shown.coins) {
      this.coinCount.textContent = p.coins;
      if (this.shown.coins !== undefined && p.coins > this.shown.coins) this.coinPop();
    }

    // Buffs from Barrett, Grayson and Pip, with the time they have left.
    for (const buff of this.buffs) {
      const s = p.buffs[buff.id];
      const left = !s ? '' : s >= 60 ? `${Math.ceil(s / 60)}m` : `${Math.ceil(s)}s`;
      if (left === buff.left) continue;
      buff.left = left;
      buff.el.classList.toggle('hidden', !left);
      if (left) buff.el.textContent = `${buff.icon} ${left}`;
    }

    this.updateCharge(game);
    const next = hidden || game.isUiOpen() || p.dead ? '' : p.boat ? p.boat.surf.hint : p.followUp;
    const beat = next && !p.boat ? p.beatRemaining : 0;
    if (beat) this.follow.style.setProperty('--beat', beat.toFixed(2));
    if (this.shownFollow !== next) {
      this.shownFollow = next;
      this.follow.classList.toggle('hidden', !next);
      this.follow.classList.toggle('beat', !!beat);
      this.follow.classList.toggle('tuned', !!beat && p.comboStep > 0);
      document.body.classList.toggle('follow-ready', !!next);
      if (next) {
        const bow = next === 'Volley';
        const action = p.boat ? 'shield' : bow ? 'bow' : 'swing';
        const key = keyName(game.input.bindings[action][0]);
        const label = p.boat ? 'Brace' : bow ? 'Bow' : 'Attack';
        this.followKey.textContent = game.touchControls ? label : p.boat && game.input.padConnected ? 'LB' : key;
        this.followMove.textContent = game.touchControls && p.boat?.surf.ready ? 'Now!' : beat ? '♪ ' + next : next;
        if (beat && !p.comboStep) game.sound.play('note', { pitch: battleSong(p.weapon).notes[0], volume: .38 });
      }
    }
    if (!game.touchControls && !hidden) this.updateActions(game);
    this.shown = { health: p.health, maxHealth: p.maxHealth, magic, coins: p.coins, level: p.level, xp: p.xp, smite };
  }

  /** The action bar: what you can do, and with which key. */
  updateActions(game) {
    const p = game.player;
    const keys = game.input.bindings;
    if (p.boat) {
      const surf = p.boat.surf;
      const pad = game.input.padConnected;
      this.roll.update(keys, 'sail', 'Sail · hold', { hot: surf.boost > 0, pad: pad && 'B' });
      this.attack.update(keys, 'wave', 'Bow wave', { cooldown: surf.waveCooldown / BOAT.waveDelay, pad: pad && 'X' });
      this.shield.update(keys, 'shield', 'Brace', { hot: surf.ready, pad: pad && 'LB' });
      for (const slot of [this.bow, this.burst, this.food]) slot.update(keys, null);
      return;
    }
    const volley = this.shownFollow === 'Volley';
    this.roll.update(keys, 'roll', p.hasDreamDash ? 'Dash' : 'Roll', { off: p.swimming || p.dodgeCooldown > 0 || p.rolling });
    const attack = p.casts && p.sparkOnly ? 'Spark' : p.classDef.attackLabel;
    const resting = p.casts && p.sparkOnly;
    this.attack.update(keys, p.classDef.weaponIcon, p.knowsSpin ? `${attack} · hold` : attack, {
      hot: p.counterTimer > 0 || (this.shownFollow && !volley),
      off: false,
      badge: p.casts && !resting ? p.castsLeft : '',
      cooldown: resting ? p.castCooldown / p.castRestTime : 0,
    });
    this.shield.update(keys, p.hasShield && 'shield', 'Block', { off: p.swimming, hot: p.shielding });
    this.bow.update(keys, p.hasBow && 'bow', p.bowTier >= 1 ? 'Bow · hold' : 'Bow', { hot: p.drawing || volley });
    this.burst.update(keys, p.hasConduit && 'burst', 'Star Burst', {
      off: p.magic < MAGIC.burstCost,
      cooldown: p.burstCooldown / DREAM.burstCooldown,
      hot: p.shieldHits > 0,
    });
    this.food.update(keys, p.food[0], 'Eat', { badge: p.food.length, off: p.health >= p.maxHealth });
  }

  /** The power bow's charge: one pip per heart's worth of damage (HEART points). */
  updateCharge(game) {
    const p = game.player;
    const charging = p.drawing && p.bowTier >= 1 && !game.isUiOpen();
    this.chargeEl.classList.toggle('hidden', !charging);
    if (!charging) return;
    const dmg = p.charge >= p.drawTime ? p.arrowDamage : 0;
    const full = p.maxArrowDamage;
    if (dmg === this.shownCharge && this.shownMax === full) return;
    this.shownCharge = dmg;
    this.shownMax = full;
    const count = Math.min(12, Math.ceil(full / HEART));
    const charged = dmg === full ? count : Math.min(count - 1, Math.ceil(dmg / full * count));
    if (this.pips.childElementCount !== count) this.pips.innerHTML = '<span></span>'.repeat(count);
    for (let i = 0; i < count; i++) this.pips.children[i].classList.toggle('on', i < charged);
  }
}
