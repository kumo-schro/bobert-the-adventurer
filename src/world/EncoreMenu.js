import { Entity } from '../core/Entity.js';
import { DB } from '../data/db.js';
import { healthText } from '../config.js';
import { guidePortrait } from '../ui/FieldGuide.js';
import { bindMenuKeys } from '../ui/menuKeys.js';
import { CUPS, awards, cupRecord, cupTime, featuredCup } from './echoCups.js';
import './encore.css';

// Match the stepped bowls, wing handles and compass stars at the drum.
function trophy(color, { won, wings, star }) {
  return `<svg class="encore-cup" viewBox="0 0 32 32" aria-hidden="true">
    ${star ? '<path fill="#fff6bd" d="M15 0h2v3h3v2h-3v3h-2V5h-3V3h3z"/>' : ''}
    ${wings ? `<path fill="${color}" d="M0 6h2v3h3v3h3v9H5v-3H2v-4H0zM32 6h-2v3h-3v3h-3v9h3v-3h3v-4h2z"/>` : ''}
    <path fill="${won ? '#e68826' : '#607393'}" d="M4 11h24v7h-3v2h-5v3h-2v4h4v3H10v-3h4v-4h-2v-3H7v-2H4zM6 13v3h2v2h16v-2h2v-3z" fill-rule="evenodd"/>
    <path fill="${won ? '#ffbd26' : '#91a6c3'}" d="M9 10h14v8h-2v3h-3v2h-4v-2h-3v-3H9zM10 26h12v3H10z"/>
    <path fill="${won ? '#fff1a2' : '#c3d3e8'}" d="M8 8h16v3H8zM11 12h2v5h-2zM9 29h14v2H9z"/>
    <path fill="${color}" stroke="#172540" stroke-width="1.5" d="M16 12l4 4-4 4-4-4z"/>
  </svg>`;
}

function pace(run) {
  const target = run.best?.splits?.[run.splits.length - 1];
  if (!Number.isFinite(target)) return '';
  const gap = run.elapsed - target;
  return Math.abs(gap) < .05 ? 'On pace' : cupTime(Math.abs(gap)) + (gap < 0 ? ' ahead' : ' behind');
}

function lineup(cup, run) {
  const splits = run?.splits ?? [];
  return cup.foes.map((id, i) => {
    const label = i === cup.foes.length - 1 ? 'Yore finale' : id === 'kraken' ? 'Act 1 · Sea' : 'Act ' + (i + 1);
    const done = i < splits.length;
    return `<div class="encore-act${done ? ' done' : run && i === splits.length ? ' current' : ''}">
      <small>${done ? '✓ ' + cupTime(splits[i] - (splits[i - 1] ?? 0)) : label}</small>
      <div>${guidePortrait(id)}</div><strong data-name="${id}"></strong>
    </div>`;
  }).join('');
}

export class EncoreMenu extends Entity {
  constructor(arena) {
    super();
    this.arena = arena;
    this.isOpen = false;
    this.el = document.createElement('section');
    this.el.className = 'encore hidden';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Echo Encore');
    this.el.setAttribute('aria-modal', 'true');
    document.body.append(this.el);
    bindMenuKeys(this);
    this.el.addEventListener('click', e => {
      const button = e.target.closest('button');
      if (!button || !this.isOpen) return;
      if (button.dataset.cup) this.choose(CUPS.find(c => c.id === button.dataset.cup));
      else this.pending = button.dataset.action;
    });
  }

  onAdd(game) {
    this.game = game;
    game.ui.push(this);
  }

  item() {
    const { records } = this.arena;
    const cup = featuredCup(records);
    const count = CUPS.filter(c => awards(records, c).won).length;
    return {
      name: 'Echo Encore', description: `${cup.name} · 3 bosses · ${count}/${CUPS.length} trophies`,
      icon: trophy(cup.color, { won: true }), price: 0, action: true, buttonLabel: 'Cups', buy: () => this.open(),
    };
  }

  open() {
    if (!this.game.player.wardFreed || this.arena.round) return;
    this.cup = featuredCup(this.arena.records);
    this.show('choose');
  }

  choose(cup) {
    this.cup = cup;
    this.render();
    this.el.querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    this.game.sound.play('click');
  }

  breakTime(run) { this.show('gift', run); }
  result(run, tip) { this.show(tip ? 'loss' : 'win', run, tip); }

  show(screen, run, tip) {
    this.isOpen = true;
    this.pending = null;
    this.screen = screen;
    this.tip = tip;
    this.run = run;
    if (run) this.cup = run.cup;
    this.openedAt = this.game.elapsed;
    this.el.classList.remove('hidden');
    this.render();
    this.el.querySelector('[data-key="1"]').focus({ preventScroll: true });
  }

  close() {
    this.el.classList.add('hidden');
    this.isOpen = false;
    this.run = this.pending = null;
  }

  act(action) {
    const arena = this.arena;
    if (action === 'cups') return this.open();
    this.close();
    if (action === 'close') {
      if (arena.round?.intermission) arena.returnToDrum();
      this.game.sound.play('close');
    } else if (action === 'start') arena.startCup(this.cup);
    else arena.nextAct(action);
  }

  update(_dt, game) {
    if (!this.isOpen || game.elapsed === this.openedAt) return;
    const input = game.input;
    if (input.wasPressed('Escape')) return this.act('close');
    if (this.pending) return this.act(this.pending);
    if (this.screen === 'choose') {
      const step = Number(input.wasPressed('ArrowRight')) - Number(input.wasPressed('ArrowLeft'));
      if (step) return this.choose(CUPS[(CUPS.indexOf(this.cup) + step + CUPS.length) % CUPS.length]);
    }
    for (let i = 1; i <= 3; i++) {
      if (input.wasPressed('Digit' + i, 'Numpad' + i)) {
        const action = this.el.querySelector(`[data-key="${i}"]`)?.dataset.action;
        if (action) return this.act(action);
      }
    }
  }

  render() {
    const { cup, run, screen, game } = this;
    const p = game.player, { records } = this.arena;
    const choose = screen === 'choose', gift = screen === 'gift', won = screen === 'win';
    const best = cupRecord(records, cup, p.subclass ?? p.class);
    const badges = awards(records, cup);
    const title = choose ? 'Echo Encore' : gift ? 'Choose a gift' : won ? cup.name + ' won!' : 'Try again';
    const heading = choose ? 'Echo Arena' : gift ? cup.name + ' · Act ' + run.splits.length + ' clear' :
      won ? 'Echo Encore' : cup.name + ' · Act ' + (run.splits.length + 1);
    const button = (key, action, label, detail = '') =>
      `<button data-key="${key}" data-action="${action}"><span><kbd>${key}</kbd>${label}</span>${detail ? `<small>${detail}</small>` : ''}</button>`;
    const tabs = choose && CUPS.map(c => {
      const earned = awards(records, c);
      return `<button data-cup="${c.id}" aria-pressed="${c === cup}" style="--gem:${c.color}">
        ${trophy(c.color, earned)}<span>${c.name}<small>${earned.won ? 'Won' : 'Unclaimed'}</small></span>
      </button>`;
    }).join('');
    const achievements = `<div class="encore-awards">
      <span class="${badges.wings ? 'earned' : ''}">${badges.wings ? '✓ ' : ''}No gifts → Wings</span>
      <span class="${badges.star ? 'earned' : ''}">${badges.star ? '✓ ' : ''}No hits → Star</span>
    </div>`;
    let summary, actions;
    if (choose) {
      summary = best ? `Best ${cupTime(best.best)} · ${best.wins} ${best.wins === 1 ? 'win' : 'wins'}` : 'Set your first time';
      actions = button(1, 'start', 'Start cup');
    } else if (gift) {
      summary = [cupTime(run.elapsed), pace(run), `${healthText(p.health)} / ${healthText(p.maxHealth)} health`].filter(Boolean).join(' · ');
      const charge = ['ultimate', p.hasConduit && 'magic', p.casts && 'books'].filter(Boolean);
      actions = button(1, 'mend', 'Mend', 'Full health + star shield') +
        button(2, 'charge', 'Charge', 'Quick Feet + refill ' + charge.join(', ')) +
        button(3, 'skip', 'No gift', run.unaided ? 'Skip both for wings' : 'Keep going as you are');
    } else {
      const pb = !run.best || run.elapsed < run.best.best;
      summary = won ? [cupTime(run.elapsed), pb && 'New best!', pace(run)].filter(Boolean).join(' · ') :
        `${run.splits.length} / ${cup.foes.length} cleared · ${cupTime(run.elapsed)}`;
      actions = button(1, 'start', 'Retry') + button(2, 'cups', won ? 'Next cup' : 'Choose cup');
    }
    this.el.style.setProperty('--gem', cup.color);
    this.el.innerHTML = `<div class="encore-board" data-screen="${screen}">
      <header>
        ${won ? trophy(cup.color, badges) : ''}
        <div><small>${heading} · ${p.className}</small><h2>${title}</h2></div>
        <button data-action="close"><kbd>Esc</kbd>${gift ? 'Leave cup' : 'Close'}</button>
      </header>
      ${choose ? `<div class="encore-tabs">${tabs}</div>` : ''}
      <div class="encore-lineup">${lineup(cup, run)}</div>
      <div class="encore-details">
        <strong role="status">${summary}</strong>
        ${choose || won ? achievements : ''}
        ${choose ? '<p>Beat all three to win the cup. Start at full health with no food. Choose a gift between fights or go without.</p>' : ''}
        ${won && !game.practice ? '<p>Save at the crystal by the drum to keep your trophy.</p>' : ''}
        ${this.tip ? '<p></p>' : ''}
      </div>
      <footer>${actions}</footer>
    </div>`;
    for (const name of this.el.querySelectorAll('[data-name]')) name.textContent = DB.monsters[name.dataset.name].name;
    if (this.tip) this.el.querySelector('p').textContent = this.tip;
  }
}
