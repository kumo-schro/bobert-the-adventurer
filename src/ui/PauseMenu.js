import { Entity } from '../core/Entity.js';
import { moveHint, weaponHint } from '../entities/combat.js';
import { keyName } from '../controls.js';
import { levelKind, pickedBoost } from '../leveling.js';
import { performancePanel } from './performance.js';
import { bindMenuKeys } from './menuKeys.js';

/**
 * Esc: the pause menu (it also opens by itself when you switch to another window). The world
 * stops while it's open. From here you can save or load, change how Bobert looks, change the
 * keys, turn the sound and music on or off and suggest a change; closing one of those brings you back
 * here. It also shows how to play. Lives at game.pauseMenu.
 */
export class PauseMenu extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.child = null; // the menu we opened from here (we come back when it closes)
    this.el = document.createElement('div');
    this.el.className = 'pause hidden';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Paused');
    bindMenuKeys(this);
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button?.dataset.choice) this.pending = button.dataset.choice;
    });
    document.body.append(this.el);
    // Switching to another window or tab pauses the game.
    window.addEventListener('blur', () => (this.autoPause = true));
    document.addEventListener('visibilitychange', () => document.hidden && (this.autoPause = true));
  }

  onAdd(game) {
    this.game = game;
    game.pauseMenu = this;
    game.ui.push(this);
  }

  open() {
    this.performance = false;
    this.isOpen = true;
    // The world stops updating immediately, including TouchControls.
    this.game.touchControls?.suspend();
    this.render();
    this.el.classList.remove('hidden');
    document.body.classList.add('paused');
    this.game.sound?.play('open');
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    document.body.classList.remove('paused');
  }

  /** Open another menu on top; when it closes, the pause menu comes back. */
  openChild(menu) {
    this.returnChoice = this.el.querySelector(':focus')?.dataset.choice;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.child = menu;
    menu.open();
  }

  render(focus = this.el.querySelector(':focus')?.dataset.choice) {
    this.el.setAttribute('aria-label', this.performance ? 'Performance' : 'Paused');
    this.el.innerHTML = this.performance ? performancePanel(this.game) : this.mainPanel();
    if (focus) this.el.querySelector(`[data-choice="${focus}"]`)?.focus();
  }

  mainPanel() {
    const game = this.game;
    const p = game.player;
    const touch = !!game.touchControls;
    const touchLabels = {
      jump: 'Jump', dodge: 'Swirl', swing: p.casts && p.sparkOnly ? 'Spark' : p.classDef.attackLabel, shield: 'Shield',
      bow: 'Bow', power: 'Star', eat: 'Apple', interact: 'Use', quests: 'Quests',
      lock: 'Lock', cycleTarget: 'Next', ultimate: 'Ult',
    };
    const key = (action) => `<kbd>${touch ? touchLabels[action] : keyName(game.input.bindings[action][0])}</kbd>`;
    // Level, xp, and everything levelling up has given Bobert so far: boosts, and abilities (in gold).
    const earned = new Map();
    for (let l = 2; l <= p.level; l++) {
      const kind = levelKind(p, l);
      const thing = kind?.kind === 'ability' ? kind.ability : pickedBoost(p, l);
      if (!thing) continue;
      const chip = earned.get(thing.name);
      if (chip) chip.count++;
      else earned.set(thing.name, { thing, kind: kind.kind, count: 1 });
    }
    const chips = [...earned.values()].map(({ thing, kind, count }) =>
      `<span class="${kind === 'ability' ? 'ability' : ''}" title="${thing.about}">${thing.icon} ${thing.name}${count > 1 ? ` ×${count}` : ''}</span>`);
    const charm = game.fair.stage === 'complete'
      ? `<span class="ability">🏮 Lantern charm · ${game.fair.spentDay === game.weather.day ? 'Recharges at dawn' : 'Ready to catch you'}</span>`
      : '';
    const levelBlock = `
        <div class="pause-level">
          <div class="xp"><span class="xp-level">Level ${p.level} · ${p.xp} / ${p.xpToNext} xp</span><div class="xp-bar"><div class="xp-fill" style="width:${(p.xp / p.xpToNext) * 100}%"></div></div></div>
          ${chips.length || charm ? `<div class="pause-chips">${charm}${chips.join('')}</div>` : ''}
        </div>`;
    const moveKeys = ['forward', 'left', 'back', 'right'].map((a) => keyName(game.input.bindings[a]?.[0] ?? '?')).join(' ');
    const help = [
      [touch ? '<kbd>Stick</kbd>' : `<kbd>${moveKeys}</kbd>`, 'Move'],
      p.hasFeather && [key('jump'), 'Hold while falling to glide'],
      [key('jump'), p.hasDoubleJump ? 'Jump (again in the air!)' : 'Jump'],
      [key('dodge'), p.hasDreamDash ? 'Dream Dash · hold to run' : 'Roll · hold to run'],
      p.knowsPerfectDodge && [key('dodge'), 'Roll through a hit: Perfect Dodge!'],
      [touch ? key('swing') : `${key('swing')} <kbd>Click</kbd>`, `Tap ${p.moves.length} times for a combo`],
      [key('lock'), 'Lock on or release'],
      [key('cycleTarget'), 'Switch targets while locked on'],
      [key('ultimate'), 'Ultimate move when charged'],
      p.ownedWeapons.length > 1 && [touch ? '<kbd>‹ Gear ›</kbd>' : `${key('quickPrev')} ${key('quickNext')}`, 'Change gear'],
      p.knowsSpin && [key('swing'), 'Hold, then let go: spin attack'],
      p.knowsSkyStrike && [key('swing'), 'In the air: Sky Strike'],
      p.hasShield && [key('shield'), 'Hold to block'],
      p.hasBow && [key('bow'), p.bowTier >= 1 ? 'Bow · hold to power up' : 'Bow'],
      p.hasConduit && [key('power'), 'Star Burst'],
      [key('eat'), 'Eat food'],
      [key('interact'), 'Talk · open · use'],
      !touch && [key('weapons'), 'Pick your weapon'],
      ['<kbd>Drag</kbd>', 'Look around'],
      !touch && [`${key('camLeft')} ${key('camRight')}`, 'Turn left or right'],
      !touch && [`${key('tiltUp')} ${key('tiltDown')}`, 'Tilt up or down'],
      !touch && [`${key('zoomOut')} ${key('zoomIn')}`, 'Zoom out or in'],
      !touch && [key('camBehind'), 'Center the camera'],
      touch && ['<kbd>Pinch</kbd>', 'Zoom in or out'],
      touch && ['<kbd>2 fingers</kbd>', 'Tap to look ahead of Bobert'],
      [key('quests'), 'All your quests'],
      !touch && [key('map'), 'Map'],
    ].filter(Boolean);
    const sound = game.sound?.muted ? 'Off' : 'On';
    return `
      <div class="pause-card">
        <div class="pause-main">
          <div class="pause-header">
            <div class="pause-title">Paused</div>
            <div class="pause-class">${(p.subclassDef ?? p.classDef).icon} Bobert the ${p.className}</div>
          </div>
          <div class="pause-buttons">
            <button class="primary" data-choice="resume">Resume</button>
            ${game.practice ? '<button data-choice="retry">Restart practice</button>' : '<button data-choice="save">Save &amp; load</button>'}
            <button data-choice="map">Map</button>
            <button data-choice="weapons">Weapons</button>
            <button data-choice="guide">Field guide</button>
            <button data-choice="look">Customize Bobert</button>
            <button data-choice="controls">Controls</button>
            <button data-choice="sound">Sound: ${sound}</button>
            <button data-choice="music">Music: ${game.music?.enabled ? 'On' : 'Off'}</button>
            <button data-choice="graphics">Graphics: ${game.graphics?.qualityLabel ?? 'Auto'}</button>
            <button data-choice="performance">Performance</button>
            <button data-choice="suggest">Suggest a change</button>
          </div>
          <a class="game-editor-link" href="/editor.html" target="_blank" rel="noopener">Editor &amp; ideas ↗</a>
          ${levelBlock}
          <div class="pause-technique">
            <strong>${p.weapon.name}</strong>
            <span>${weaponHint(p.weapon, p)}</span>
            ${moveHint(p)}
          </div>
        </div>
        <div class="pause-help">
          <div class="pause-subtitle">How to play</div>
          <ul>${help.map(([k, what]) => `<li><span class="keys">${k}</span><span>${what}</span></li>`).join('')}</ul>
        </div>
      </div>`;
  }

  choose(choice) {
    const game = this.game;
    game.sound?.play('click');
    if (choice === 'resume') this.close();
    else if (choice === 'map') this.openChild(game.map);
    else if (choice === 'guide') this.openChild(game.guide);
    else if (choice === 'weapons') this.openChild(game.weaponBag);
    else if (choice === 'retry') location.reload();
    else if (choice === 'save') this.openChild(game.saveMenu);
    else if (choice === 'look') this.openChild(game.customizer);
    else if (choice === 'controls') this.openChild(game.controlsMenu);
    else if (choice === 'sound') {
      game.sound?.toggle(game);
      this.render();
    } else if (choice === 'music') {
      game.music?.toggle();
      this.render();
    } else if (choice === 'performance' || choice === 'back') {
      this.performance = choice === 'performance';
      this.render(this.performance ? 'back' : 'performance');
    } else if (choice === 'graphics') {
      game.graphics?.cycleQuality();
      this.render(choice);
    } else if (choice === 'meter') {
      game.meter.cycle();
      this.render(choice);
    } else if (choice === 'motion') {
      game.effects.toggleMotion();
      this.render(choice);
    } else if (choice === 'impact') {
      game.effects.toggleImpact();
      this.render(choice);
    } else if (choice === 'suggest') {
      this.close();
      game.suggestions?.startPicking();
    }
  }

  update(_dt, game) {
    const { input } = game;
    if (this.child && !this.child.isOpen) {
      this.child = null;
      this.open();
      if (this.returnChoice) this.el.querySelector(`[data-choice="${this.returnChoice}"]`)?.focus();
      return;
    }
    if (this.isOpen) {
      if (this.pending) this.choose(this.pending);
      else if (input.wasPressed('Escape')) this.performance ? this.choose('back') : this.close();
      this.pending = null;
      return;
    }
    // Only an Esc that didn't just close something else opens the menu.
    if (input.wasPressed('Escape') && !game.uiWasOpen && !game.isUiOpen()) this.open();
    if (this.autoPause) {
      this.autoPause = false;
      if (!game.isUiOpen() && !game.player.dead) this.open();
    }
  }
}
