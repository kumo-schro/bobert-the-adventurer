import './FieldGuide.css';
import { DB } from '../data/db.js';
import { FIELD_GUIDE, attacks } from '../data/fieldGuide.js';
import { fieldAdvice } from '../entities/combat.js';
import { bindMenuKeys } from './menuKeys.js';

const ids = Object.keys(FIELD_GUIDE);
const regions = new Map();
for (const id of ids) {
  const { region } = FIELD_GUIDE[id];
  if (!regions.has(region)) regions.set(region, []);
  regions.get(region).push(id);
}
const order = [...regions.values()].flat();
// A finished job can stand in for a past encounter in older adventures. A
// quest may also describe other creatures, even if Bobert never fought them.
const victories = {
  main: 'gelationusSlime', hunt: 'blueSlime', charibdis: 'charibdis', jungle: 'flyTrap',
  oak: 'masterOak', vine: 'viniac', jackson: 'masterJackson', wisps: 'wisp', thomage: 'thomage',
  velizar: 'velizar', deep: 'clawdia', king: 'kingStuart', royalSlimes: 'royalSlime',
  amberSlimes: 'amberSlime', nightBats: 'nightBat', slimeKing: 'slimeKing', batQueen: 'batQueen',
  colossus: 'amberColossus', 'dungeon-mine': 'oldRumble', 'dungeon-caves': 'queenSkitter',
  'dungeon-vault': 'goldfang', hush: 'theHush', thornhart: 'thornhart', sunscale: 'sunscale',
};
const reports = {
  charibdis: ['kraken', 'seaSerpent'], king: ['tulaneGuard'], slimeKing: ['slimeKingSlime'],
};
const clues = {
  Bloomwake: 'Ask Winston about the spring orchard after you free him.',
  Sunspire: 'Help Briar in spring, then sail with Winston to summer.',
  Crestview: 'Ask the merchant about the mountain cave, or visit the farmer among the fields.',
  'Open sea': 'Sail out to the tower and swim among the rocks. Ask Keegan what lives farther out.',
  Jungle: 'Find Captain Finn at the dock. His boat can take you to the jungle.',
  'Fire Island': 'Ask Finn to take you to the volcano. Watch where you step!',
  'The Deep': 'Look for the bubbles above a sunken ship. The merchant knows the way down.',
  Tulane: 'Visit the royal gardens and the castle beyond the gates.',
  Amberfall: 'Follow a road out of the Hall of Paths. Come back after dark to meet the night flyers.',
  Underground: 'Ida knows what lies behind the stone doors outside Amberfall’s villages.',
  'The Dream': 'Look for a portal in the jungle after you’ve beaten the big flower.',
  Frostreach: 'Help a village in Amberfall or finish an expedition for Ida. Then visit Winston on the south beach.',
};
const nameOf = id => DB.monsters[id].name.replace(/ \(.*\)$/, '');
export const guidePortrait = id => {
  const i = ids.indexOf(id);
  return `<span class="guide-portrait" style="background-position: ${(i % 8) / 7 * 100}% ${Math.floor(i / 8) / 6 * 100}%"></span>`;
};

/** A pause-menu page. The portrait sheet is only fetched when the book opens. */
export class FieldGuide {
  constructor(game) {
    this.game = game;
    this.isOpen = false;
    this.el = document.createElement('div');
    this.el.className = 'guide hidden';
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', 'Field guide');
    this.load();
    game.ui.push(this);
    document.body.append(this.el);
    bindMenuKeys(this);
    this.el.addEventListener('click', event => {
      const button = event.target.closest('button');
      if (button?.dataset.foe) this.show(button.dataset.foe);
      if (button?.hasAttribute('data-back')) this.close();
    });
    this.el.addEventListener('keydown', event => {
      const detail = this.el.querySelector('.guide-detail');
      const y = { PageUp: -detail.clientHeight * .8, PageDown: detail.clientHeight * .8,
        Home: -detail.scrollHeight, End: detail.scrollHeight }[event.code];
      if (y !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        detail.scrollTop += y;
        return;
      }
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowUp: -1, ArrowDown: 1 }[event.code];
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      this.show(order[(order.indexOf(this.selected) + step + order.length) % order.length]);
      this.button.focus({ preventScroll: true });
    });
  }

  record(monster, victory = false) {
    const id = monster.species;
    if (!FIELD_GUIDE[id]) return;
    this.last = id;
    this.seen.add(id);
    if (victory) this.won.add(id);
  }

  // Meeting a foe unlocks its page. Reading that page (or hearing a
  // villager's advice) is what makes its weaknesses appear in battle.
  learn(id) {
    this.seen.add(id);
    this.studied.add(id);
  }

  save() {
    return { studied: [...this.studied], seen: [...this.seen], won: [...this.won], last: this.last };
  }

  load(data) {
    this.studied = new Set(data?.studied ?? []);
    this.seen = new Set(data?.seen?.filter(id => ids.includes(id)));
    this.won = new Set(data?.won?.filter(id => ids.includes(id)));
    this.last = this.seen.has(data?.last) ? data.last : null;
  }

  // Older saves record cleared rooms and quests rather than individual victories.
  // Some of these opponents don't respawn. Only award a star when the save proves a win.
  pages() {
    const stars = new Set(this.won);
    const known = new Set(this.seen);
    for (const { id, stage } of this.game.entities.flatMap(e => e.quests ?? [])) {
      if (stage !== 'complete' && stage !== 'turnIn') continue;
      if (victories[id]) stars.add(victories[id]);
      for (const other of reports[id] ?? []) known.add(other);
    }
    if (this.game.quests.deep.crabBeaten) stars.add('clawdia');
    const rooms = { amberGolem: 'dungeonGolem', spider: 'amberSpider', panther: 'amberPanther',
      amberSlime: 'amberSlime', rumble: 'oldRumble', skitter: 'queenSkitter', goldfang: 'goldfang' };
    for (const dungeon of this.game.dungeons) {
      for (const room of dungeon.rooms) {
        if (!room.isDone()) continue;
        if (room.kind === 'guardian') stars.add(rooms[room.def.guardian]);
        if (room.kind === 'fight') for (const type of room.def.monsters) stars.add(rooms[type]);
      }
    }
    for (const id of stars) known.add(id);
    return { known, stars };
  }

  open() {
    this.isOpen = true;
    const { known, stars } = this.pages();
    this.known = known;
    this.stars = stars;
    this.el.innerHTML = `
      <section class="guide-book">
        <header><h2>Field guide</h2>
          <strong>${this.known.size} / ${ids.length} pages</strong>
          <button data-back>‹ Back</button>
        </header>
        <div class="guide-index" aria-label="Monsters"></div>
        <article class="guide-detail" aria-live="polite"></article>
      </section>`;
    const index = this.el.querySelector('.guide-index');
    for (const [region, members] of regions) {
      const section = document.createElement('section');
      section.innerHTML = `<h3>${region}</h3>`;
      for (const id of members) {
        const known = this.known.has(id);
        const tile = document.createElement('button');
        tile.dataset.foe = id;
        tile.title = known ? nameOf(id) : 'Where to look';
        tile.setAttribute('aria-label', `${region} · ${tile.title}${this.stars.has(id) ? ' · Victory' : ''}`);
        tile.innerHTML = known ? guidePortrait(id) + (this.stars.has(id) ? '<b>★</b>' : '') : '?';
        section.append(tile);
      }
      index.append(section);
    }
    this.el.classList.remove('hidden');
    this.show(this.game.bossBar.boss?.species ?? this.last ?? [...this.known].at(-1) ?? ids[0]);
    this.button.focus({ preventScroll: true });
  }

  show(id) {
    this.selected = id;
    this.button?.removeAttribute('aria-current');
    this.button = this.el.querySelector(`[data-foe="${id}"]`);
    this.button.setAttribute('aria-current', 'true');
    this.button.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const page = this.el.querySelector('.guide-detail');
    const { region, weakTo, tell, later } = FIELD_GUIDE[id];
    const known = this.known.has(id);
    if (known) this.learn(id);
    page.dataset.region = region;
    page.innerHTML = `
      <div class="guide-view">
        <span>${region}</span>${this.stars.has(id) ? '<b>★ Victory</b>' : ''}
        ${known ? guidePortrait(id) : '<i>?</i>'}
      </div>
      <div class="guide-notes">
        <h3></h3>
        ${known ? `
          <div class="guide-weak">Weak to ${weakTo.map(w => `<strong>${attacks[w]}</strong>`).join('')}</div>
          <p>${tell}</p>
          ${later ? `<p><b>Later in the fight</b> · ${later}</p>` : ''}
          <aside><b></b> ${fieldAdvice(this.game.player, weakTo)}</aside>`
        : `<p>${clues[region]}</p><aside>Meet a monster, then read its page to see its weaknesses in battle. Win the fight to earn a gold star.</aside>`}
      </div>`;
    page.querySelector('h3').textContent = known ? nameOf(id) : 'Where to look';
    if (known) page.querySelector('aside b').textContent = this.game.player.weapon.name;
    page.scrollTop = 0;
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
  }

  update(_dt, game) {
    if (game.input.wasPressed('Escape')) this.close();
  }
}
