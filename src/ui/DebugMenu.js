import { Entity } from '../core/Entity.js';
import { CHECKPOINTS, applyCheckpoint } from '../checkpoints.js';
import { CLASSES, CHEATS } from '../config.js';

/**
 * The debug menu, for testing. It only exists when the game runs locally (`npm run dev`, see
 * CHEATS in config.js): on the website there's no way to open it. Locally, ` (the key above Tab)
 * opens it:
 *  - Jump to any point in the story (reloads the page at that checkpoint, see checkpoints.js).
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
    this.el.addEventListener('pointerdown', (e) => {
      const button = e.target.closest('button');
      if (button) this.pending = button.dataset;
    });
  }

  onAdd(game) {
    this.game = game;
    game.debugMenu = this;
    game.ui.push(this);
  }

  /** Called once everything is set up: jump to ?checkpoint=... if the URL asks for one. */
  start() {
    const id = new URLSearchParams(location.search).get('checkpoint');
    if (id && this.enabled && CHECKPOINTS.some((c) => c.id === id)) applyCheckpoint(this.game, id);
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
      { id: 'tp-frost', label: 'Go: Frostreach', run: () => game.frost.travel(game) },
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
    const current = new URLSearchParams(location.search).get('checkpoint') ?? 'start';
    this.el.innerHTML = `
      <div class="modal-header"><div class="modal-title">Debug menu</div></div>
      <p class="modal-message">Jump to a part of the story (the game restarts there), or use a cheat.</p>
      <a class="debug-editor" href="/editor.html" target="bobert-editor">
        <span class="debug-editor-icon">🗂️</span>
        <span><b>Game database editor ↗</b><small>Monster stats, dialogue, characters and ideas. Saves show up in the game straight away.</small></span>
      </a>
      <div class="shop-section">Story checkpoints</div>
      <div class="debug-list">
        ${CHECKPOINTS.map((c) => `<button class="debug-row${c.id === current ? ' current' : ''}" data-checkpoint="${c.id}">${c.label}</button>`).join('')}
      </div>
      <div class="shop-section">Cheats</div>
      <div class="debug-cheats">
        ${this.cheats.map((c) => `<button class="debug-cheat" data-cheat="${c.id}">${c.label}</button>`).join('')}
      </div>
      <button class="ghost" data-close="1">Close (Esc or \`)</button>`;
  }

  update(_dt, game) {
    const { input } = game;
    if (!this.isOpen) {
      if (this.enabled && input.wasPressed('Backquote') && !game.isUiOpen()) this.open();
      return;
    }
    const pending = this.pending;
    this.pending = null;
    if (pending?.checkpoint) {
      const url = new URL(location.href);
      url.searchParams.set('checkpoint', pending.checkpoint);
      location.href = url.toString(); // restart the game at that point
      return;
    }
    if (pending?.cheat) {
      const cheat = this.cheats.find((c) => c.id === pending.cheat);
      cheat?.run();
      game.questLog?.toast(`Debug: ${cheat?.label}`);
      if (pending.cheat.startsWith('tp-')) this.close();
      else this.render();
      return;
    }
    if (pending?.close || input.wasPressed('Escape', 'Backquote')) this.close();
  }
}
