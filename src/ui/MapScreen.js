import { Entity } from '../core/Entity.js';
import { PLACES, SEA } from '../config.js';
import { bindMenuKeys } from './menuKeys.js';
import './Verses.css';
import { keyName } from '../controls.js';

const SIZE = 560; // the map's size in pixels
const GRID = 140; // how many land samples across

// The places that have a map, and how much of the world each one shows (half its width).
const REGIONS = [
  { id: 'home', name: 'The home sea', x: 0, z: 0, half: 400 },
  { id: 'jungle', name: 'The jungle island', ...PLACES.jungle, half: 125 },
  { id: 'fire', name: 'The fire island', ...PLACES.fireIsland, half: 112 },
  { id: 'tulane', name: 'Tulane Kingdom', ...PLACES.tulane, half: 150 },
  { id: 'spring', name: 'Bloomwake', ...PLACES.spring, half: 76 },
  { id: 'summer', name: 'Sunspire', ...PLACES.summer, half: 76 },
  { id: 'frost', name: 'Frostreach', ...PLACES.frost, half: 122 },
  { id: 'isle', name: 'Amberfall', ...PLACES.pathIsle, half: 300 },
  { id: 'dream', name: 'The dream', x: PLACES.dream.x, z: PLACES.dream.z, half: 60 },
  { id: 'deep', name: 'The Deep', x: PLACES.deep.x, z: PLACES.deep.z, half: 70 },
];

/**
 * The map (M, or from the pause menu): a top-down view of wherever you are (the home sea and
 * its islands, or the far-off island you've sailed to), with you, your quest and the landmarks.
 * North is up. The land is worked out by asking the game where you can walk, so it always matches
 * the world. Lives at game.map.
 */
export class MapScreen extends Entity {
  constructor() {
    super();
    this.isOpen = false;
    this.el = document.createElement('div');
    this.el.className = 'map-screen hidden';
    this.el.innerHTML = `
      <div class="map-card">
        <div class="map-header"><div class="map-title"></div><div class="map-hint"></div></div>
        <canvas width="${SIZE}" height="${SIZE}"></canvas>
        <div class="map-legend"><span><i class="you"></i>You</span><span><i class="goal"></i>Quest</span><span class="map-key"><i class="save"></i>Save crystal</span><button class="open-verses">♫ Fourth beat</button></div>
        <div class="map-trail"></div>
      </div>
      <section class="verses hidden" aria-label="The fourth beat"></section>`;
    this.canvas = this.el.querySelector('canvas');
    this.ctx = this.canvas.getContext('2d');
    this.journal = this.el.querySelector('.verses');
    this.card = this.el.querySelector('.map-card');
    this.bookButton = this.el.querySelector('.open-verses');
    bindMenuKeys(this);
    this.el.addEventListener('pointerdown', e => {
      if (!e.target.closest('button, .verses')) this.pendingClose = true;
    });
    this.el.addEventListener('click', e => {
      if (!this.isOpen) return;
      const button = e.target.closest('button');
      if (!button) return;
      if (button.dataset.verse) {
        const refrain = this.game.refrain;
        refrain.guide(refrain.sites.find(s => s.id === button.dataset.verse));
        this.close();
      } else this.showJournal(button === this.bookButton);
    });
    document.body.append(this.el);
    this.land = new Map(); // region id -> a canvas with the land drawn on it
  }

  onAdd(game) {
    this.game = game;
    game.map = this;
    game.ui.push(this);
  }

  open() {
    this.isOpen = true;
    this.openedFrame = true;
    this.el.classList.remove('hidden');
    this.game.sound?.play('open');
    this.card.classList.remove('hidden');
    this.journal.classList.add('hidden');
    const refrain = this.game.refrain;
    this.bookButton.textContent = '♫ Fourth beat · ' + refrain.sites.filter(s => refrain.solved(s)).length + '/' + refrain.sites.length;
    this.draw();
  }

  showJournal(show) {
    this.game.sound.play('click');
    this.journal.classList.toggle('hidden', !show);
    this.card.classList.toggle('hidden', show);
    if (!show) return this.bookButton.focus();
    const { player, refrain, seaWays } = this.game;
    const rows = refrain.sites.map(s => {
      const solved = refrain.solved(s);
      const discovered = !!player.verses[s.id] || s.id === 'wood' ||
        (s.id === 'tide' && player.hasCrystal) || (s.id === 'vine' && player.visitedJungle) ||
        (s.id === 'frost' && this.game.quests.deep.stage !== 'offer');
      if (!discovered) return '<div class="verse-row missing"><b>?</b><span>A verse still out of earshot</span></div>';
      const hint = refrain.awake(s) ? 'Answer the fourth star' : s.move;
      return `<div class="verse-row"><b style="--note:${s.color}">${solved ? '✦' : '♪'}</b>
        <span><strong>${s.name}</strong>${solved ? `<em>${s.gift}</em> · ${s.help}` : s.clue + (s.can() ? ' · ' + hint : '')}</span>
        ${!solved && s.can() ? `<button data-verse="${s.id}" aria-label="Track ${s.name}">Track</button>` : ''}</div>`;
    });
    const intro = player.verses.home ? 'Ward’s duet · Four beats. Welcome home, Bobert.' :
      refrain.complete ? 'The song is whole. Find Ward when he’s back on the cave road.' :
      'The prince clapped three times. Find where the song breaks off. You can play the last note.';
    this.journal.innerHTML = `<div class="verse-cover"><div><small>CRESTVIEW ARCHIVES</small>The fourth beat</div>
      <button>Back to map</button></div><p>${intro}</p>${rows.join('')}
      ${player.wardFreed ? '<p>🏆 Echo Encore · Visit the drum at Amberfall’s Echo Arena to try three boss cups.</p>' : ''}
      <p>💎 Wake at ${this.game.crystals.anchorName}${player.hasCrystal ? ' · Reef songs ' + seaWays.charted.size + '/' + seaWays.routes.length : ''}</p>`;
    this.journal.scrollTop = 0;
    this.journal.querySelector('button').focus({ preventScroll: true });
  }

  close() {
    this.isOpen = false;
    this.el.classList.add('hidden');
    this.game.sound?.play('close');
  }

  /** The region the player is in (or null somewhere with no map, like Keegan's cellar). */
  region() {
    const p = this.game.player.object3d.position;
    const c = this.game.cave;
    if (this.game.areaOf(p.x, p.z) === 'cave') {
      const top = c.entrance.z, bottom = c.bossSpot.z - 4;
      return { id: 'cave', name: 'Mountain cave', x: c.center.x, z: (top + bottom) / 2, half: (top - bottom) / 2 + 3 };
    }
    const d = this.game.dungeons?.find((d) => d.contains(p.x, p.z));
    if (d) return { id: d.id, name: d.name, x: d.x, z: (d.north + d.south) / 2, half: (d.north - d.south) / 2 + 10, dungeon: d };
    return REGIONS.find((r) => Math.hypot(p.x - r.x, p.z - r.z) < r.half * 1.4) ?? null;
  }

  /** World (x, z) to map pixels. North (+z) is up. */
  toMap(r, x, z) {
    return [((x - r.x) / (r.half * 2) + 0.5) * SIZE, (0.5 - (z - r.z) / (r.half * 2)) * SIZE];
  }

  /** The land of a region, sampled once from where you can walk. */
  landFor(r) {
    if (this.land.has(r.id)) return this.land.get(r.id);
    const game = this.game;
    const c = document.createElement('canvas');
    c.width = c.height = GRID;
    const ctx = c.getContext('2d');
    const cell = (r.half * 2) / GRID;
    for (let iy = 0; iy < GRID; iy++) {
      for (let ix = 0; ix < GRID; ix++) {
        const x = r.x - r.half + (ix + 0.5) * cell;
        const z = r.z + r.half - (iy + 0.5) * cell;
        if (!game.isWalkable(x, z, -1)) continue;
        const beach = r.id === 'home' && game.terrain && !game.terrain.isGrass(x, z) && game.terrain.isInside(x, z, -2);
        ctx.fillStyle = beach ? '#f3dca0' : r.id === 'fire' ? '#5b4a46' : r.id === 'dream' ? '#d9c7ff' : r.id === 'deep' ? '#a39c78' : r.id === 'isle' ? '#d89748' : '#86cf63';
        if (r.id === 'summer' && !beach) ctx.fillStyle = '#e9b767';
        if (r.id === 'frost') ctx.fillStyle = game.frost.onIce(x, z) ? '#6ab2dd' : '#c5dfed';
        ctx.fillRect(ix, iy, 1, 1);
        // Hills are paler the higher they go.
        const h = r.id === 'dream' || r.id === 'deep' ? 0 : Math.min(7, game.heightAt(x, z));
        if (h > 0) {
          ctx.fillStyle = `rgba(255, 255, 255, ${(h * 0.035).toFixed(3)})`;
          ctx.fillRect(ix, iy, 1, 1);
        }
      }
    }
    this.land.set(r.id, c);
    return c;
  }

  draw() {
    const game = this.game;
    const ctx = this.ctx;
    const r = this.region();
    this.el.querySelector('.map-key').innerHTML = r?.id === 'cave'
      ? '<i class="map-chest"></i>Treasure' : '<i class="save"></i>Save crystal';
    const trail = this.el.querySelector('.map-trail');
    trail.textContent = r?.dungeon ? 'The gold bars are closed gates. Green rooms are clear.' : game.trail.hint(r?.id);
    const memory = game.constellation.hint(r?.id);
    if (memory) trail.append(document.createElement('br'), memory);
    this.el.querySelector('.map-title').textContent = r ? r.name : 'No map down here!';
    this.el.querySelector('.map-hint').innerHTML = game.touchControls ? 'Tap to close' : `<kbd>${keyName(game.input.bindings.map?.[0] ?? 'KeyM')}</kbd> or <kbd>Esc</kbd> close`;
    ctx.clearRect(0, 0, SIZE, SIZE);
    if (!r) return;
    this.labels = [];
    const player = game.player.object3d.position;
    this.symbols = [this.toMap(r, player.x, player.z)];
    for (const s of game.savePoints ?? []) {
      const { x, z } = s.object3d.position;
      this.symbols.push(this.toMap(r, x, z));
    }
    if (r.id === 'cave') this.drawCave(r);
    else if (r.dungeon) this.drawDungeon(r);
    else this.drawRegion(r);
    for (const s of game.savePoints ?? []) {
      const [x, y] = this.toMap(r, s.object3d.position.x, s.object3d.position.z);
      if (x < 0 || y < 0 || x > SIZE || y > SIZE) continue;
      this.diamond(x, y, 6, '#7af0ff');
    }
    this.drawQuest(r);
    this.drawPlayer(r);
    // Compass
    ctx.fillStyle = 'rgba(16, 20, 38, 0.6)';
    ctx.beginPath();
    ctx.arc(SIZE - 34, 34, 20, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 16px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', SIZE - 34, 35);
  }

  drawCave(r) {
    const { ctx } = this;
    const { cells, trail, chests, entrance, bossSpot } = this.game.cave;
    const scale = SIZE / (2 * r.half);
    const found = chests.filter(c => c.opened).length;
    this.el.querySelector('.map-trail').textContent = `Follow the green trail. You’ve opened ${found} of ${chests.length} chests.`;
    ctx.save();
    ctx.fillStyle = '#1e203d';
    ctx.fillRect(0, 0, SIZE, SIZE);
    const tiles = [];
    for (const [key, cell] of cells) {
      const [ix, iz] = key.split(',').map(Number);
      const [x, y] = this.toMap(r, ix, iz + 1);
      tiles.push({ x, y, chamber: cell.chamber });
      ctx.fillStyle = '#6e75a3';
      ctx.fillRect(x - 3, y - 3, scale + 6, scale + 6);
    }
    for (const { x, y, chamber } of tiles) {
      ctx.fillStyle = chamber ? '#345f5b' : '#434e74';
      ctx.fillRect(x, y, scale + .6, scale + .6);
    }
    ctx.strokeStyle = '#88f1ad';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 5;
    ctx.setLineDash([2, 10]);
    ctx.beginPath();
    for (const point of trail) ctx.lineTo(...this.toMap(r, point.x, point.z));
    ctx.stroke();
    ctx.restore();
    for (const chest of chests) {
      const p = chest.object3d.position;
      const [x, y] = this.toMap(r, p.x, p.z);
      this.symbols.push([x, y]);
      ctx.fillStyle = '#241c36';
      ctx.fillRect(x - 12, y - 10, 24, 20);
      ctx.fillStyle = chest.opened ? '#66718e' : '#f59430';
      ctx.fillRect(x - 10, y - 8, 20, 6);
      ctx.fillRect(x - 10, y, 20, 8);
      ctx.fillStyle = chest.opened ? '#ace8cb' : '#ffe772';
      ctx.fillRect(x - 3, y - 4, 6, 7);
    }
    this.label(r, entrance.x, entrance.z - .4, 'Way out');
    this.label(r, bossSpot.x + 3.5, bossSpot.z, 'Slime pool', '#88f1ad');
  }

  drawDungeon(r) {
    const ctx = this.ctx;
    const d = r.dungeon;
    const scale = SIZE / (r.half * 2);
    const color = { mine: '#eb9641', caves: '#8bc3ff', vault: '#be88ec' }[d.id];
    const names = { entry: 'Stairs up', fight: 'Monsters', guardian: 'Guardian', blocks: 'Sliding blocks', braziers: 'Braziers', beams: 'Mirrors', vault: d.cleared ? 'Rope up' : 'Treasure' };
    ctx.fillStyle = '#172538';
    ctx.fillRect(0, 0, SIZE, SIZE);
    for (const rect of d.rects) {
      const [x, y] = this.toMap(r, rect.x - rect.hx, rect.z + rect.hz);
      ctx.fillStyle = '#465a76';
      ctx.fillRect(x, y, 2 * scale * rect.hx, 2 * scale * rect.hz);
    }
    for (const gate of d.gates) {
      if (gate.open) continue;
      const [x, y] = this.toMap(r, d.x, gate.z);
      ctx.fillStyle = '#ffcf66';
      ctx.fillRect(x - 11, y - 2, 22, 4);
    }
    for (const room of d.rooms) {
      const [x, y] = this.toMap(r, room.center.x, room.center.z);
      const radius = room.half * scale;
      const done = room === d.vault ? d.cleared : room.savable && room.isDone();
      const here = room.contains(this.game.player.object3d.position);
      ctx.fillStyle = done ? '#277c70' : '#466187';
      ctx.fillRect(x - radius, y - radius, 2 * radius, 2 * radius);
      ctx.lineWidth = here ? 3 : 1.5;
      ctx.strokeStyle = here ? '#fff' : done ? '#76f1c7' : color;
      ctx.strokeRect(x - radius, y - radius, 2 * radius, 2 * radius);
      const side = room.index % 2 ? -1 : 1;
      ctx.textAlign = side > 0 ? 'left' : 'right';
      ctx.font = '700 18px Nunito, sans-serif';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = done ? '#a7ffda' : '#fff';
      ctx.fillText((done ? '✓ ' : '') + names[room.kind], x + side * (radius + 15), y);
    }
  }

  drawRegion(r) {
    const game = this.game;
    const ctx = this.ctx;
    // Sea, then land (drawn small and scaled up, with soft edges).
    const sea = ctx.createRadialGradient(SIZE / 2, SIZE / 2, SIZE * 0.1, SIZE / 2, SIZE / 2, SIZE * 0.75);
    sea.addColorStop(0, r.id === 'dream' ? '#5b3fa8' : r.id === 'deep' ? '#1f5f73' : '#4aa3e8');
    sea.addColorStop(1, r.id === 'dream' ? '#2a1b5c' : r.id === 'deep' ? '#0b2a38' : '#2d6fb8');
    ctx.fillStyle = sea;
    ctx.fillRect(0, 0, SIZE, SIZE);
    ctx.imageSmoothingEnabled = true;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.shadowBlur = 6;
    ctx.drawImage(this.landFor(r), 0, 0, SIZE, SIZE);
    ctx.restore();

    game.seaWays.drawMap(this, r);
    if (r.id === 'home') this.drawHomeLandmarks(r);
    if (r.id === 'isle') this.drawIsleLandmarks(r);
    if (r.id === 'tulane' && game.tulane) {
      this.label(r, game.tulane.courtyard.x, game.tulane.courtyard.z, 'Castle');
      for (const t of game.tulane.towns) this.label(r, t.center.x, t.center.z, t.name);
    }
    if (r.id === 'spring' || r.id === 'summer') {
      const land = game[r.id];
      this.label(r, land.arena.x, land.arena.z, 'Clearing');
      this.label(r, land.winstonSpot.x, land.winstonSpot.z, 'Winston');
      this.label(r, land.giverSpot.x, land.giverSpot.z, land.giver.name);
      if (r.id === 'summer') this.label(r, land.forge.x, land.forge.z, 'Forge');
      for (const s of land.giver.quests[0].stations) this.label(r, s.questPosition.x, s.questPosition.z, s.name);
    }
    if (r.id === 'frost') {
      const f = game.frost;
      this.label(r, f.harbor.x, f.harbor.z, 'Starhaven');
      this.label(r, f.taviSpot.x, f.taviSpot.z, 'Tavi');
      this.label(r, f.winstonSpot.x, f.winstonSpot.z, 'Winston');
      this.label(r, f.roost.x, f.roost.z, 'Owl roost');
      for (const b of f.trails) this.label(r, b.x, b.z, b.name, b.color);
    }
    if (r.id === 'deep' && game.deep) {
      this.label(r, game.deep.wreckSpot.x, game.deep.wreckSpot.z, 'Sunken ship');
      this.label(r, game.deep.liftSpot.x, game.deep.liftSpot.z, 'Way up');
    }
    const places = {
      jungle: [['finnSpot', 'Finn'], ['oakSpot', 'Master Oak'], ['barrettSpot', 'Barrett'], ['vineSpot', 'The Vine'], ['portalSpot', 'Dream gate'], ['templeSpot', 'Temple']],
      fire: [['finnSpot', 'Finn'], ['emberSpot', 'Ani'], ['volcano', 'Volcano'], ['lairSpot', 'Dragon’s lair']],
      dream: [['wakeSpot', 'Wake up'], ['keeperSpot', 'Keeper'], ['shrineSpot', 'Shrine'], ['summitSpot', 'Summit']],
    }[r.id];
    const island = r.id === 'fire' ? game.fireIsland : game[r.id];
    for (const [id, name] of places ?? []) this.label(r, island[id].x, island[id].z, name);
  }

  /** Amberfall: the Hall in the middle, the shrines round it, and the three villages. */
  drawIsleLandmarks(r) {
    const isle = this.game.pathIsle;
    if (!isle) return;
    const ctx = this.ctx;
    for (const s of isle.shrines) this.symbols.push(this.toMap(r, s.x, s.z));
    for (const [a, b] of isle.roads) {
      ctx.beginPath();
      ctx.moveTo(...this.toMap(r, ...a));
      ctx.lineTo(...this.toMap(r, ...b));
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#ffe1a3';
      ctx.stroke();
    }
    this.label(r, isle.hall.x, isle.hall.z, 'Hall of Paths');
    this.label(r, isle.arenaGate.x, isle.arenaGate.z, 'Echo Arena');
    this.label(r, isle.winstonSpot.x, isle.winstonSpot.z, 'Winston');
    for (const [i, door] of isle.dungeonDoors.entries()) {
      const name = this.game.dungeons[i].name.replace(/^the /i, '');
      this.label(r, door.x, door.z, name);
    }
    for (const v of isle.villages) this.label(r, v.center.x, v.center.z, v.name);
    for (const s of isle.shrines) {
      if (s.owner === this.game.player.classDef) this.label(r, s.x, s.z, s.short, s.color);
      else this.diamond(...this.toMap(r, s.x, s.z), 4, s.color);
    }
  }

  drawHomeLandmarks(r) {
    const game = this.game;
    const p = game.player;
    const marks = [
      { x: 0, z: 0, label: 'Crestview & Inn' },
      { ...PLACES.hamlet, label: 'Willowby' },
      game.dock && { x: game.dock.end, z: game.dock.z, label: 'Dock' },
      { ...PLACES.cave, label: 'Cave' },
      { ...PLACES.stoneCircle, label: 'Stones' },
      { ...PLACES.slimeMeadow, label: 'Cabbage patch' },
      { ...PLACES.towerIsland, label: 'Tower' },
      { ...PLACES.charibdisCave, label: 'Sea cave' },
      game.quests?.deep && game.quests.deep.stage !== 'offer' && { ...PLACES.deepDive, label: 'The Deep' },
    ].filter(Boolean);
    for (const m of marks) this.label(r, m.x, m.z, m.label);
    // Far-off lands you've been to, as arrows at the edge of the map.
    const far = [
      p.visitedJungle && { ...PLACES.jungle, label: 'Jungle' },
      p.visitedFire && { ...PLACES.fireIsland, label: 'Fire island' },
      p.visitedTulane && { ...PLACES.tulane, label: 'Tulane' },
      p.visitedSpring && { ...PLACES.spring, label: 'Bloomwake' },
      p.visitedSummer && { ...PLACES.summer, label: 'Sunspire' },
      p.visitedFrost && { ...PLACES.frost, label: 'Frostreach' },
      p.visitedIsle && { ...PLACES.pathIsle, label: 'Amberfall' },
    ].filter(Boolean);
    for (const f of far) this.edgeArrow(r, f.x, f.z, f.label, '#ffffff');
    // How far out you can swim
    const ctx = this.ctx;
    const [cx, cy] = this.toMap(r, 0, 0);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.setLineDash([6, 8]);
    ctx.beginPath();
    ctx.arc(cx, cy, (SEA.radius / (r.half * 2)) * SIZE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  /** The tracked quest's goal: a star on the map, or an arrow at the edge if it's somewhere else. */
  drawQuest(r) {
    const log = this.game.questLog;
    const entry = log?.entries.get(log.tracked);
    const target = typeof entry?.target === 'function' ? entry.target() : entry?.target;
    const goal = target?.questPosition ?? target?.object3d?.position;
    const next = goal && this.game.route(goal);
    const to = next?.destination ?? next;
    if (!to) return;
    const [x, y] = this.toMap(r, to.x, to.z);
    if (x >= 8 && y >= 8 && x <= SIZE - 8 && y <= SIZE - 8) this.star(x, y, 11, '#ffc93c');
    else this.edgeArrow(r, to.x, to.z, entry.title, '#ffc93c');
  }

  drawPlayer(r) {
    const ctx = this.ctx;
    const p = this.game.player;
    const pos = p.object3d.position;
    const [x, y] = this.toMap(r, pos.x, pos.z);
    const facing = p.boat ? p.boat.heading : p.model.root.rotation.y;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(facing + Math.PI); // facing 0 is +z (north, up the map)
    ctx.fillStyle = '#ff4d6d';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 12);
    ctx.lineTo(9, -9);
    ctx.lineTo(0, -4);
    ctx.lineTo(-9, -9);
    ctx.closePath();
    ctx.stroke();
    ctx.fill();
    ctx.restore();
  }

  label(r, wx, wz, text, tint = null) {
    const ctx = this.ctx;
    const [x, y] = this.toMap(r, wx, wz);
    ctx.font = '800 14px Nunito, sans-serif';
    const w = ctx.measureText(text).width + 10;
    // Labels nearest their mark first. Try a new row where next-door shrines meet.
    const left = Math.max(3, Math.min(x - w / 2, SIZE - w - 3));
    let top;
    for (const dy of [-29, 9, -52, 32, -75, 55]) {
      top = Math.max(3, Math.min(y + dy, SIZE - 23));
      if (this.symbols.some(([sx, sy]) => sx > left - 9 && sx < left + w + 9 && sy > top - 10 && sy < top + 30)) continue;
      if (!this.labels.some((b) => b.left < left + w + 1 && b.right > left - 1 && Math.abs(b.top - top) < 21)) break;
    }
    this.labels.push({ left, right: left + w, top });
    const ink = '#162039';
    ctx.strokeStyle = ink;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(left + w / 2, top + 10);
    ctx.stroke();
    this.diamond(x, y, 4, tint ?? '#fff1ba');
    ctx.fillStyle = ink;
    ctx.beginPath();
    ctx.roundRect(left, top, w, 20, 5);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(text, left + w / 2, top + 10);
  }

  /** An arrow at the edge of the map pointing toward something off it. */
  edgeArrow(r, wx, wz, text, color) {
    const ctx = this.ctx;
    const a = Math.atan2(-(wz - r.z), wx - r.x); // screen angle (y down)
    const reach = SIZE / 2 - 26;
    const s = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a)));
    const x = SIZE / 2 + (Math.cos(a) / s) * reach;
    const y = SIZE / 2 + (Math.sin(a) / s) * reach;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-6, -9);
    ctx.lineTo(-6, 9);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.font = '700 13px Nunito, sans-serif';
    ctx.textAlign = x < SIZE / 3 ? 'left' : x > (SIZE * 2) / 3 ? 'right' : 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(16, 20, 38, 0.8)';
    const tx = x - Math.cos(a) * 22 + (Math.abs(Math.cos(a)) < 0.2 ? 80 : 0);
    const ty = y - Math.sin(a) * 18;
    ctx.strokeText(text, tx, ty);
    ctx.fillStyle = color;
    ctx.fillText(text, tx, ty);
  }

  diamond(x, y, r, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(16, 20, 38, 0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.lineTo(x + r, y);
    ctx.lineTo(x, y + r);
    ctx.lineTo(x - r, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  star(x, y, r, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.strokeStyle = 'rgba(16, 20, 38, 0.85)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      const d = i % 2 ? r * 0.45 : r;
      ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  update(_dt, game) {
    const { input } = game;
    if (this.isOpen) {
      if (this.pendingClose || input.wasPressed('Escape') || (!this.openedFrame && input.hit('map'))) this.close();
      this.pendingClose = false;
      this.openedFrame = false;
      return;
    }
    if (input.hit('map') && !game.isUiOpen() && !game.player.dead) this.open();
  }
}
