import { healthText } from '../config.js';
import { battleSong } from '../entities/songbook.js';
import { COMBOS, MOVE_BOOK, comboIds, finisherFor, optionsFor, setCombo } from '../entities/combat.js';
import './combo.css';

const tips = {
  thrust: 'Long reach', slash: 'Close up', sweep: 'Wide arc', back: 'Backhand', chop: 'Overhead',
  wheel: 'Full circle', stab: 'Quick stab', lance: 'Longest reach', lift: 'Rising blow',
  jab: 'Long punch', cross: 'Left hand', kick: 'Wide arc', round: 'Full circle', side: 'Long reach', palm: 'Heavy hit',
  bolt: 'Single shot', blast: 'High cast', pierce: 'Through foes', beam: 'Piercing beam',
  fan: 'Three rays', spray: 'Three rays', wave: 'Piercing fan', pop: 'Small blast', nova: 'Burst of light', scatter: 'Exploding fan',
};

// A draft lives only for this visit to the bag. No attacks or inventory
// changes are made until Save, including when editing an unequipped item.
export class ComboEditor {
  constructor(shop, weapon) {
    this.shop = shop;
    this.weapon = weapon;
    this.player = shop.game.player;
    this.slot = 0;
    this.scroll = shop.el.querySelector('.shop-items').scrollTop;
    this.ids = comboIds(this.player.combos[weapon.id] ?? COMBOS[weapon.id]);
    this.options = comboIds(optionsFor(weapon));
    this.render();
    shop.el.querySelector('[data-slot="0"]').focus({ preventScroll: true });
  }

  render() {
    const { weapon, player, ids, slot, options } = this;
    const panel = this.shop.el.querySelector('.combo-editor');
    const scroll = panel?.scrollTop ?? 0;
    const selected = ids[slot];
    const song = battleSong(weapon);
    const power = weapon.ultimate || (player.subclass === 'berserker' ? 'Your last move spins all the way around.'
      : player.subclass === 'fire' ? 'Your last spell always fans out.' : '');
    this.shop.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">Edit combo</div>
        <button class="ghost" data-combo-reset>Reset</button></div>
      <div class="combo-editor">
        <div class="combo-head"><b>${weapon.icon} ${weapon.name}</b>
          <div class="combo-slots">${ids.map((id, i) => `
            <button data-slot="${i}" aria-pressed="${i === slot}">
              <small>${i === ids.length - 1 ? 'Finish' : 'Tap ' + (i + 1)}</small>${MOVE_BOOK[id].name}
            </button>`).join('')}</div>
          ${power ? `<p>✦ ${power}</p>` : ''}
          <p>♪ ${song.name} · ${song.hint} Tap once, wait for gold, then finish the combo.</p>
        </div>
        <p class="combo-prompt">Pick a move for tap ${slot + 1}</p>
        <div class="combo-options">${options.map(id => {
          const move = slot === ids.length - 1 ? finisherFor(MOVE_BOOK[id], player.subclass, weapon) : MOVE_BOOK[id];
          const damage = healthText(Math.max(1, player.damageWith(weapon) + (move.bonus ?? 0)));
          const reach = Math.round((weapon.reach + (player.subclassDef?.reach ?? 0) + player.fx.reach + (move.extend ?? 0) + .9) * 100) / 100;
          return `<button data-move="${id}" aria-pressed="${selected === id}">
              <b>${move.name}</b><span>${tips[id]}</span>
              ${player.casts ? '' : `<small>${damage} damage<br>${reach} reach</small>`}
            </button>`;
        }).join('')}</div>
        <p class="combo-hint">Pick any tap above to change it. Repeat a move as often as you like.</p>
      </div>
      <div class="modal-footer combo-actions">
        <button class="ghost" data-combo-cancel>Back</button>
        <button class="primary" data-combo-save>Save combo</button>
      </div>`;
    this.shop.el.querySelector('.combo-editor').scrollTop = scroll;
  }

  click(button) {
    const d = button.dataset;
    if ('comboCancel' in d || 'comboSave' in d) return this.finish('comboSave' in d);
    if ('comboReset' in d) {
      this.ids = comboIds(COMBOS[this.weapon.id]);
      this.slot = 0;
    } else if ('slot' in d) this.slot = Number(d.slot);
    else if ('move' in d) this.ids[this.slot] = d.move;
    else return;
    this.shop.game.sound.play('note', { pitch: 1 + this.slot * .2, volume: .6 });
    this.render();
    const selector = d.move ? `[data-move="${d.move}"]` : `[data-slot="${this.slot}"]`;
    this.shop.el.querySelector(selector).focus({ preventScroll: true });
  }

  finish(save) {
    const { shop, weapon, player } = this;
    if (save) {
      setCombo(player, weapon, this.ids);
      shop.message = `Combo saved for ${weapon.name}.`;
      shop.mood = 'yes';
    }
    shop.editor = null;
    shop.game.sound.play(save ? 'buy' : 'close');
    shop.render(true);
    shop.el.querySelector('.shop-items').scrollTop = this.scroll;
    shop.el.querySelector(`[data-edit-combo="${weapon.id}"]`)?.focus({ preventScroll: true });
  }
}
