import { bindMenuKeys } from './menuKeys.js';
import { SCENES, sceneURL } from '../review/scenes.js';
import './DebugMenu.css';
import { Entity } from '../core/Entity.js';
import { CHECKPOINTS, applyCheckpoint } from '../checkpoints.js';
import { CLASSES, CHEATS } from '../config.js';

/**
 * The debug menu, for testing. It only exists when the game runs locally (`npm run dev`, see
 * CHEATS in config.js): on the website there's no way to open it. Locally, ` (the key above Tab)
 * opens it:
 *  - Search story checkpoints and playable scenes (starts a fresh practice game).
 *  - Cheats: switch class, coins, magic, healing, can't-get-hurt mode, day/night, and teleports.
 *  - A link to the game database editor (/editor.html, see src/editor/), opened in its own tab.
 * Locally, opening the page with ?checkpoint=<id> also jumps there. Lives at game.debugMenu.
 */
export class DebugMenu extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.enabled = CHEATS; // on the website, the ` key does nothing
    this.el = document.createElement('div');
    this.el.className = 'modal debug-menu hidden';
    document.body.append(this.el);
    bindMenuKeys(this);
    this.el.addEventListener('input', e => this.filter(e.target.value));
    this.el.addEventListener('keydown', e => {
      if (!e.target.matches('input')) return;
      if (e.key === 'Escape' || e.code === 'Backquote') {
        e.preventDefault();
        this.close();
      } else if (e.key === 'Enter' && e.target.value.trim()) {
        this.el.querySelector('details[open] a:not([hidden])')?.click();
      }
    });
    this.el.addEventListener('click', (e) => {
      const button = e.target.closest('button');
      if (button) this.pending = button.dataset;
    });
  }

  onAdd(game) {
    this.game = game;
    game.debugMenu = this;
    game.ui.push(this);
  }

  hasCheckpoint() {
    const id = new URLSearchParams(location.search).get('checkpoint');
    return this.enabled && CHECKPOINTS.some(c => c.id === id);
  }

  /** Called once everything is set up: jump to ?checkpoint=... if the URL asks for one. */
  start() {
    const id = new URLSearchParams(location.search).get('checkpoint');
    if (this.hasCheckpoint()) applyCheckpoint(this.game, id);
  }

  get cheats() {
    const game = this.game;
    const p = game.player;
    const place = (x, z, y) => () => game.teleport(x, z, { y });
    const tower = game.quests.crystal.island.crystalSpot;
    const gate = game.charibdisCave.gateSpot;
    const classes = Object.keys(CLASSES);
    const weather = { clear: 'rain', rain: 'lightning', lightning: 'clear' }[game.weather.today];
    const nextClass = classes[(classes.indexOf(p.class) + 1) % classes.length];
    const subclasses = [null, ...Object.keys(p.classDef.subclasses ?? {})];
    const nextSubclass = subclasses[(subclasses.indexOf(p.subclass) + 1) % subclasses.length];
    return [
      { id: 'class', label: `Class: ${p.classDef.name} (switch to ${CLASSES[nextClass].name})`, run: () => p.setClass(nextClass) },
      { id: 'subclass', label: `Subclass: ${p.subclassDef?.name ?? 'none'} (switch to ${p.classDef.subclasses?.[nextSubclass]?.name ?? 'none'})`, run: () => p.setSubclass(nextSubclass) },
      { id: 'level', label: `Level: ${p.level} (go up one)`, run: () => p.addXp(p.xpToNext - p.xp) },
      { id: 'coins', label: '+100 coins', run: () => p.addCoins(100) },
      { id: 'weapons', label: 'Get every weapon', run: () => Object.values(CLASSES).forEach((c) => c.weapons.forEach((w) => p.giveWeapon(w.id, { use: false }))) },
      { id: 'magic', label: 'Magic conduit, full of magic', run: () => ((p.hasConduit = true), (p.magic = 100)) },
      { id: 'ultimate', label: 'Charge ultimate', run: () => (p.ultimateCharge = 100) },
      { id: 'heal', label: 'Heal fully', run: () => (p.health = p.maxHealth) },
      { id: 'god', label: `Can't get hurt: ${p.godMode ? 'ON' : 'off'}`, run: () => (p.godMode = !p.godMode) },
      { id: 'weather', label: `Weather · ${game.weather.today} → ${weather}`, run: () => game.weather.set(weather) },
      { id: 'day', label: 'Make it day', run: () => (game.dayNight.time = 0.1) },
      { id: 'night', label: 'Make it night', run: () => (game.dayNight.time = 0.72) },
      { id: 'tp-village', label: 'Go: village', run: place(0, 0) },
      { id: 'tp-dock', label: 'Go: dock', run: place(game.dock.start + 4, game.dock.z) },
      { id: 'tp-tower', label: 'Go: tower top', run: place(tower.x + 2, tower.z, tower.y - 0.5) },
      { id: 'tp-cellar', label: "Go: Keegan's cellar", run: place(game.cellar.arrive.x, game.cellar.arrive.z) },
      { id: 'tp-charibdis', label: "Go: Charibdis's cave", run: place(gate.x, gate.z - 3) },
      ...['spring', 'summer', 'pathIsle', 'frost'].map(key => ({
        id: 'tp-' + key, label: 'Go: ' + (key === 'pathIsle' ? 'Amberfall' : game[key].name ?? 'Frostreach'),
        run: () => game[key].travel(game),
      })),
      { id: 'tp-jungle', label: 'Go: jungle', run: () => game.jungle.travel(game) },
      ...(game.dungeons ?? []).map((d) => ({ id: `tp-${d.id}`, label: `Go: ${d.name}`, run: () => d.enter(game) })),
    ];
  }

  open() {
    this.isOpen = true;
    this.render();
    this.el.classList.remove('hidden');
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
  }

  render() {
    const params = new URLSearchParams(location.search);
    const current = params.get('practice') ?? params.get('checkpoint');
    const groups = [...new Set(SCENES.map(s => s.group))];
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">Debug menu</div></div>
      <p class="modal-message">Practice opens a fresh game without saving. Cheats change this run.</p>
      <a class="debug-editor" href="/editor.html" target="bobert-editor">
        <span class="debug-editor-icon">🗂️</span>
        <span><b>Game database editor ↗</b><small>Preview content, review scenes and manage ideas.</small></span>
      </a>
      <input type="search" aria-label="Search practice scenes" placeholder="Find a boss, quest, place or story checkpoint…">
      <div class="debug-scenes">
        ${groups.map(group => {
          const rows = SCENES.filter(s => s.group === group);
          return `<details><summary>${group} <small>${rows.length}</small></summary>
            <div class="debug-list">${rows.map(s => {
              const url = sceneURL(s.id, this.game.player.class) + (params.has('test') ? '&test' : '');
              return `<a href="${url}" data-scene="${s.id}" ${s.id === current ? 'aria-current="page"' : ''}>${s.label}</a>`;
            }).join('')}</div></details>`;
        }).join('')}
        <p hidden>No scenes found.</p>
      </div>
      <div class="shop-section">Cheats</div>
      <div class="debug-cheats">
        ${this.cheats.map((c) => `<button class="debug-cheat" data-cheat="${c.id}">${c.label}</button>`).join('')}
      </div>
      <button class="ghost" data-close="1">Close (Esc or \`)</button>`;
  }

  filter(value) {
    const terms = value.toLowerCase().trim().split(/\s+/);
    let count = 0;
    for (const section of this.el.querySelectorAll('details')) {
      let matches = 0;
      for (const link of section.querySelectorAll('a')) {
        const s = SCENES.find(s => s.id === link.dataset.scene);
        const text = [s.group, s.label, s.hint, s.character, s.monster].join(' ').toLowerCase();
        link.hidden = !terms.every(term => text.includes(term));
        if (!link.hidden) matches++;
      }
      section.hidden = !matches;
      section.open = !!matches && !!value.trim();
      section.querySelector('small').textContent = matches;
      count += matches;
    }
    this.el.querySelector('.debug-scenes p').hidden = !!count;
  }

  update(_dt, game) {
    const { input } = game;
    if (!this.isOpen) {
      if (this.enabled && input.wasPressed('Backquote') && !game.isUiOpen()) this.open();
      return;
    }
    const pending = this.pending;
    this.pending = null;
    if (pending?.cheat) {
      const cheat = this.cheats.find((c) => c.id === pending.cheat);
      cheat?.run();
      game.questLog?.toast(`Debug: ${cheat?.label}`);
      if (pending.cheat.startsWith('tp-')) this.close();
      else {
        const search = this.el.querySelector('input').value;
        const open = [...this.el.querySelectorAll('details')].map(el => el.open);
        const scroll = this.el.scrollTop;
        this.render();
        this.el.querySelector('input').value = search;
        if (search) this.filter(search);
        this.el.querySelectorAll('details').forEach((el, i) => el.open = open[i]);
        this.el.scrollTop = scroll;
      }
      return;
    }
    if (pending?.close || input.wasPressed('Escape', 'Backquote')) this.close();
  }
}
