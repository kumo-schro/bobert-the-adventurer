import { bindMenuKeys } from './menuKeys.js';
import { ComboEditor } from './ComboEditor.js';
import { Entity } from '../core/Entity.js';

const NUMBER_KEYS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9'];

/**
 * A shop menu. Open it with shop.open() (an Npc's onInteract usually does this).
 * Click an item's button, or press its number key. Esc or T closes it.
 *
 *   new Shop({ title: "Blacksmith's Forge", greeting: 'Welcome!', items: (player) => [...] })
 *
 * `priceScale`: every price is this many times what `items` says (Amberfall's shops charge more).
 *
 * `greeting` and `title` can be functions of the player too. `key`: a control (from controls.js) that opens
 * and closes this menu from anywhere (the weapons bag).
 *
 * `items(player)` returns what's for sale right now (see shops.js):
 *   { name, icon, description, price, owned, locked, buy, bought, section }
 *   price:  coins
 *   section: a heading to show above this item (like "Upgrades")
 *   action: true for menu choices that aren't things you buy (like "Sail to the jungle"):
 *           the button shows `buttonLabel` and the menu closes after
 *   owned:  already bought (shows "Owned")
 *   use():  for something you own and can switch to (a weapon): the button says "Use" and calls
 *           this; `using: true` on the one in use (it says "Using")
 *   locked: a short reason it can't be bought yet (shown on the button), or null
 *   lockedMessage: what the shopkeeper says if you try anyway (optional)
 *   buy():  give the item to the player
 *   bought: what the shopkeeper says afterward (optional)
 */
export class Shop extends Entity {
  constructor(config) {
    super();
    this.config = config; // { title, greeting, items(player) } (items is called on the config)
    this.title = config.title;
    this.greeting = config.greeting;
    this.el = document.createElement('div');
    this.el.className = 'modal shop hidden';
    this.el.setAttribute('role', 'dialog');
    document.body.append(this.el);
    this.isOpen = false;
    // A finger can start scrolling on a buy button. Wait for a completed tap.
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (!button || !this.isOpen) return;
      if (this.editor) return this.editor.click(button);
      if (button.dataset.editCombo) {
        const weapon = this.game.player.ownedWeapons.find(w => w.id === button.dataset.editCombo);
        if (weapon) this.editor = new ComboEditor(this, weapon);
        return;
      }
      if (button.dataset.equipped) {
        const row = this.el.querySelector('.using');
        row?.scrollIntoView({ block: 'center' });
        row?.querySelector('.edit-combo')?.focus({ preventScroll: true });
      }
      if (button.dataset.index) this.pendingBuy = Number(button.dataset.index);
      if (button.dataset.close) this.pendingClose = true;
    });
    bindMenuKeys(this);
  }

  onAdd(game) {
    game.ui.push(this);
    this.game = game;
  }

  items() {
    const items = this.config.items(this.game.player);
    const scale = this.config.priceScale ?? 1;
    return scale === 1 ? items : items.map((item) => (item.price ? { ...item, price: Math.round(item.price * scale) } : item));
  }

  open() {
    this.isOpen = true;
    this.openedFrame = true;
    this.message = typeof this.greeting === 'function' ? this.greeting.call(this.config, this.game.player) : this.greeting;
    this.titleText = typeof this.title === 'function' ? this.title.call(this.config, this.game.player) : this.title;
    this.mood = '';
    this.render(true);
    this.el.classList.remove('hidden');
    this.game.sound?.play('open');
  }

  close() {
    this.editor = null;
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.game.sound?.play('close');
  }

  buy(index) {
    const item = this.items()[index];
    const player = this.game.player;
    if (!item || item.preview) return;
    if (item.owned) {
      // Something we own and can switch to (a weapon).
      if (!item.use || item.using) return;
      item.use();
      this.message = item.used ?? `The ${item.name} is in your hand now.`;
      this.mood = 'yes';
      this.game.sound?.play('click');
      this.render();
      return;
    }
    if (item.locked) {
      this.message = item.lockedMessage ?? `Sorry, you can't buy that yet: ${item.locked}.`;
      this.mood = 'no';
      this.game.sound?.play('deny');
    } else if (player.coins < item.price) {
      this.message = `You need ${item.price - player.coins} more coins for that. Monsters, quests and treasure chests all have coins!`;
      this.mood = 'no';
      this.game.sound?.play('deny');
    } else {
      player.coins -= item.price;
      item.buy();
      if (item.action) {
        this.close();
        return;
      }
      this.message = item.bought ?? `Here's your ${item.name}! Use it well.`;
      this.mood = 'yes';
      this.game.sound?.play('buy');
      const article = item.article === 'a' && /^[aeiou]/i.test(item.name) ? 'an' : (item.article ?? 'the');
      this.game.questLog?.toast(`You bought ${article ? `${article} ` : ''}${item.name}!`, { icon: item.icon });
      this.game.particles?.burst(player.object3d.position.clone().setY(player.object3d.position.y + 1.5), {
        count: 30,
        colors: ['#ffc93c', '#ffffff', '#7fc4ff'],
        speed: 5,
        size: 0.14,
      });
    }
    this.render();
  }

  render(opening = false) {
    if (this.editor) return this.editor.render(); // live stat update during an edit
    const scroll = opening ? 0 : this.el.querySelector('.shop-items').scrollTop;
    const focused = this.el.querySelector('.buy:focus')?.dataset.index;
    const { coins } = this.game.player;
    const button = (item) => {
      if (item.using) return 'Using';
      if (item.owned) return item.use ? 'Use' : 'Owned';
      if (item.locked) return item.locked;
      if (item.action) return item.buttonLabel ?? 'Go';
      return `<span class="coin"></span>${item.price}`;
    };
    const buyButton = (item, i) => {
      if (item.preview) return '';
      const action = item.action || (item.owned && item.use && !item.using);
      const locked = !item.action && !item.owned && (coins < item.price || item.locked);
      const disabled = item.owned && (!item.use || item.using);
      return `<button data-index="${i}" class="buy${action ? ' action' : ''}${locked ? ' cant-afford' : ''}" ${disabled ? 'disabled' : ''}>
        ${i < NUMBER_KEYS.length ? `<kbd>${i + 1}</kbd>` : ''}${button(item)}
      </button>`;
    };
    const items = this.items();
    const bag = this.config.key === 'weapons';
    const anyPrices = !bag && items.some((item) => !item.action);
    const jump = bag && items.length > 3 && items.some(item => item.using);
    this.el.innerHTML = `
      <div class="modal-header">
        <div class="modal-title"></div>
        ${anyPrices ? `<div class="wallet"><span class="coin"></span>${coins}</div>` : ''}
      </div>
      <p class="modal-message ${this.mood}" role="status"></p>
      <div class="shop-items">
      ${items
        .map(
          (item, i) => `${item.section ? `<div class="shop-section">${item.section}</div>` : ''}
        <div class="shop-item${item.ultimate ? ' aurora' : ''}${item.owned && !item.use ? ' owned' : ''}${item.using ? ' using' : ''}${item.locked && !item.owned ? ' locked' : ''}">
          <div class="shop-icon">${item.icon}</div>
          <div class="shop-info">
            <div class="shop-name">${item.ultimate ? '<small>Ultimate weapon</small>' : ''}${item.name}</div>
            <div class="shop-desc">${item.description}</div>
            ${item.editCombo ? `<button class="edit-combo" data-edit-combo="${item.editCombo}">Edit combo</button>` : ''}
          </div>
          ${buyButton(item, i)}
        </div>`,
        )
        .join('')}
      </div>
      <div class="modal-footer">
        ${jump ? '<button data-equipped="1">Find equipped</button>' : ''}
        <button class="ghost" data-close="1"><kbd>Esc</kbd> Close</button>
      </div>`;
    this.el.querySelector('.modal-title').textContent = this.titleText ?? this.title;
    this.el.setAttribute('aria-label', this.titleText ?? this.title);
    this.el.querySelector('.modal-message').textContent = this.message;
    if (scroll) this.el.querySelector('.shop-items').scrollTop = scroll;
    // Preserve keyboard/controller position after buying. A newly equipped
    // item no longer has an enabled Use button, but its combo can be edited.
    if (focused !== undefined) {
      const button = this.el.querySelector(`[data-index="${focused}"]`);
      const next = button?.disabled ? button.closest('.shop-item').querySelector('.edit-combo') : button;
      const target = next ?? [...this.el.querySelectorAll('.buy:enabled')].find(b => +b.dataset.index > +focused)
        ?? this.el.querySelector('[data-close]');
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'nearest' });
    }
  }

  update(_dt, game) {
    const { input } = game;
    const hotKey = this.config.key && input.hit(this.config.key);
    if (!this.isOpen) {
      if (hotKey && !game.isUiOpen() && !game.player.dead && !document.body.classList.contains('title-open') && !document.body.classList.contains('in-cutscene')) this.open();
      return;
    }
    if (this.editor) {
      if (input.wasPressed('Escape') || input.hit('interact') || hotKey) this.editor.finish(false);
      return;
    }
    if (this.pendingBuy !== undefined) {
      this.buy(this.pendingBuy);
      this.pendingBuy = undefined;
    }
    // Ignore the keys on the frame the shop opened (that same press opened it, maybe from another menu).
    if (!this.openedFrame) {
      NUMBER_KEYS.forEach((code, i) => {
        if (input.wasPressed(code, `Numpad${i + 1}`)) this.buy(i);
      });
    }
    const closeKey = input.wasPressed('Escape') || (!this.openedFrame && (input.hit('interact') || hotKey));
    if (this.isOpen && (this.pendingClose || closeKey)) this.close();
    this.pendingClose = false;
    this.openedFrame = false;
  }
}
