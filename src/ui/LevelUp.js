import { Entity } from '../core/Entity.js';
import { levelKind, pendingChoice } from '../leveling.js';

/**
 * The level-up menu. When a monster's xp is enough for a new level (Player.addXp), a little
 * celebration pops up (`reached`), and a moment later this menu opens:
 *   - a choice level: two boosts to pick from (click one, or press 1 or 2)
 *   - an ability level: the subclass's new special ability (click the button, or press Enter)
 * The game waits while it's open. If several levels come at once they're shown one after another,
 * and a choice that was never made (a saved game, say) is asked again. See leveling.js.
 * Lives at game.levelUp.
 */
export class LevelUp extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.level = null; // the level being shown
    this.wait = 0; // seconds before the menu opens (so the celebration gets seen first)
    this.settle = 0; // seconds before a click counts (so a frantic attack button doesn't pick for you)
    this.el = document.createElement('div');
    this.el.className = 'modal level-up hidden';
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button && this.settle <= 0) this.pending = button.dataset.slot ?? 'ok';
    });
    document.body.append(this.el);
  }

  onAdd(game) {
    this.game = game;
    game.levelUp = this;
    game.ui.push(this);
  }

  /** A new level was reached: a sparkle and "Level 3!" over Bobert (the menu opens a moment later). */
  reached(player) {
    const game = this.game;
    const pos = player.object3d.position;
    game.floatText?.(pos.clone().setY(pos.y + 2.8), `Level ${player.level}!`, 'level');
    game.particles?.burst(pos.clone().setY(pos.y + 1.2), { count: 36, colors: ['#ffd23f', '#ffffff', '#7af0ff'], speed: 6, size: 0.16, life: 1, gravity: -2 });
    game.sound?.play('charged');
    this.wait = 0.9;
  }

  /** The level to show next: a choice not made yet, or an ability not shown yet. Null if there's nothing to show. */
  nextLevel(player) {
    // The effects object is replaced when levels, picks or paths change. No scan on quiet frames.
    if (this.checked === player.fx) return null;
    const choice = pendingChoice(player);
    for (let l = player.shownLevel + 1; l <= (choice ?? player.level); l++) {
      if (levelKind(player, l)?.kind === 'ability') return l;
    }
    if (choice) return choice;
    this.checked = player.fx;
    player.shownLevel = player.level;
    return null;
  }

  open(level) {
    this.level = level;
    this.isOpen = true;
    this.pending = null;
    this.settle = 0.7;
    this.render();
    this.el.classList.remove('hidden');
    this.game.sound?.play('magic');
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
  }

  render() {
    const p = this.game.player;
    const kind = levelKind(p, this.level);
    if (kind.kind === 'ability') {
      const a = kind.ability;
      this.el.innerHTML = `
        <div class="modal-header"><div class="modal-title">⭐ Level ${this.level}!</div></div>
        <p class="modal-message">Bobert the ${p.className} learned a special ability!</p>
        <div class="level-cards"><div class="class-card level-card ability">
          <span class="class-icon">${a.icon}</span>
          <span class="class-name">${a.name}</span>
          <span class="class-tagline">${a.about}</span>
        </div></div>
        <div class="modal-footer"><button class="primary" data-slot="ok">Awesome! <kbd>Enter</kbd></button></div>`;
      return;
    }
    const card = (boost, i) => `
        <button class="class-card level-card" data-slot="${i}">
          <span class="class-icon">${boost.icon}</span>
          <span class="class-name">${boost.name}</span>
          <span class="class-tagline">${boost.about}</span>
          <kbd>${i + 1}</kbd>
        </button>`;
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">⭐ Level ${this.level}!</div></div>
      <p class="modal-message">Bobert the ${p.className} got stronger! Pick one boost:</p>
      <div class="level-cards">${kind.options.map(card).join('')}</div>`;
  }

  /** Done with this level: save the choice (if it was one), and carry on. */
  answer(slot) {
    const p = this.game.player;
    const kind = levelKind(p, this.level);
    if (kind.kind === 'choice') {
      if (slot !== 0 && slot !== 1) return;
      p.chooseBoost(this.level, slot);
      const boost = kind.options[slot];
      this.game.floatText?.(p.object3d.position.clone().setY(p.object3d.position.y + 2.4), boost.name, 'perfect');
    }
    p.shownLevel = Math.max(p.shownLevel, this.level);
    this.game.sound?.play('click');
    this.close();
    this.wait = 0.5; // (the next level, if there is one)
  }

  update(dt, game) {
    const p = game.player;
    const { input } = game;
    if (this.isOpen) {
      this.settle -= dt;
      const kind = levelKind(p, this.level);
      let slot = this.pending;
      if (this.settle > 0) slot = null;
      else if (kind.kind === 'choice') {
        if (input.wasPressed('Digit1', 'Numpad1')) slot = '0';
        else if (input.wasPressed('Digit2', 'Numpad2')) slot = '1';
      } else if (input.wasPressed('Enter', 'NumpadEnter')) slot = 'ok';
      this.pending = null;
      if (slot !== null) this.answer(slot === 'ok' ? 'ok' : Number(slot));
      return;
    }
    // Not while Bobert is knocked out, or something else is on screen (and a moment after it closes).
    const busy = p.dead || game.isUiOpen() || document.body.classList.contains('in-cutscene') || document.body.classList.contains('title-open');
    if (busy) {
      this.wait = Math.max(this.wait, 0.5);
      return;
    }
    const next = this.nextLevel(p);
    if (next === null) return;
    this.wait -= dt;
    if (this.wait <= 0) this.open(next);
  }
}
