import { Npc } from '../entities/Npc.js';
import { Chest } from '../entities/Chest.js';
import { SavePoint } from '../entities/SavePoint.js';
import { saveData } from '../saves.js';
import { colliderAt } from '../core/collision.js';

/**
 * Drives the game for the tests in tests/ (and from the browser console when running locally:
 * game.test). The game only gets one when running locally (CHEATS), and with ?test in the URL
 * it doesn't run by itself: time only moves when a test calls step(), in fixed frames, so
 * every run plays out the same way (the tests also fix Math.random, see tests/helpers.js).
 *
 * Everything goes through the same controls a player uses (press, hold, walkTo...), so a test
 * checks what really happens when you play, not just what one function returns.
 */
/** A key event, sent where the keyboard would send it: to whatever has focus (a text box...). */
function sendKey(type, code) {
  const key = code === 'Space' ? ' ' : /^(Key|Digit)./.test(code) ? code.slice(-1).toLowerCase() : code;
  (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code, key, bubbles: true, cancelable: true }));
}

export class TestDriver {
  constructor(game) {
    this.game = game;
    this.held = new Set();
    this.watchers = new Set();
  }

  get player() {
    return this.game.player;
  }

  // ---- Time ----

  /** Run the game for `seconds` of game time, in fixed 1/60 s frames. `until()` stops it early (returns true if it did). */
  step(seconds = 1 / 60, until = null) {
    const frames = Math.max(1, Math.round(seconds * 60));
    for (let i = 0; i < frames; i++) {
      this.frame();
      if (until?.()) return true;
    }
    return false;
  }

  frame() {
    this.game.advance(1 / 60);
    for (const watch of this.watchers) watch();
  }

  /**
   * Keep an eye on Bobert's feet from now on: returns a report() of the furthest he's been below
   * the ground (sunk into a hill) and above it while standing (floating), and stop() to finish.
   */
  watchGround() {
    const game = this.game;
    const p = this.player;
    const worst = { below: 0, above: 0, at: null };
    const watch = () => {
      const pos = p.object3d.position;
      if (p.boat || p.swimming || p.dead || !game.isWalkable(pos.x, pos.z)) return;
      const off = pos.y - game.heightAt(pos.x, pos.z);
      if (-off > worst.below) Object.assign(worst, { below: +(-off).toFixed(2), at: { x: +pos.x.toFixed(1), z: +pos.z.toFixed(1) } });
      if (p.onGround && off > worst.above) worst.above = +off.toFixed(2);
    };
    this.watchers.add(watch);
    return { report: () => ({ ...worst }), stop: () => this.watchers.delete(watch) };
  }

  // ---- Controls (action names from controls.js) ----

  keyOf(action) {
    return this.game.input.bindings[action][0];
  }

  /** Press and let go of a control (it counts as "pressed" for one frame). */
  press(action, frames = 2) {
    this.hold(action);
    this.step(frames / 60);
    this.release(action);
  }

  /**
   * Hold a control down. (Keys go through the browser's real keyboard events, the same way the
   * keyboard sends them, so a test also checks the game is listening.)
   */
  hold(action) {
    this.keyDown(this.keyOf(action));
  }

  release(action) {
    this.keyUp(this.keyOf(action));
  }

  releaseAll() {
    for (const code of [...this.held]) this.keyUp(code);
  }

  keyDown(code) {
    if (this.held.has(code)) return;
    this.held.add(code);
    sendKey('keydown', code);
  }

  keyUp(code) {
    this.held.delete(code);
    sendKey('keyup', code);
  }

  // ---- Moving around ----

  /** Turn the camera so "forward" heads for (x, z) (Bobert walks where the camera looks). */
  aimAt(x, z) {
    const p = this.player.object3d.position;
    const rig = this.game.cameraRig;
    rig.yaw = Math.atan2(p.x - x, p.z - z);
    rig.recenter = false;
  }

  /**
   * Walk (or run) to (x, z) the way a player would: hold forward, steering every frame.
   * Returns { arrived, distance, seconds }.
   */
  walkTo(x, z, { within = 1.2, seconds = 30, run = false } = {}) {
    const p = this.player.object3d.position;
    const dist = () => Math.hypot(p.x - x, p.z - z);
    if (run) this.hold('dodge');
    this.hold('forward');
    let t = 0;
    while (t < seconds && dist() > within && !this.game.isUiOpen()) {
      this.aimAt(x, z);
      this.frame();
      t += 1 / 60;
    }
    this.release('forward');
    if (run) this.release('dodge');
    const menu = this.openMenu();
    if (!menu) this.step(0.3); // come to a stop
    return { arrived: dist() <= within + 0.5, distance: +dist().toFixed(2), seconds: +t.toFixed(2), ...(menu && { stoppedBy: menu }) };
  }

  /** Turn Bobert to face (x, z) (tap forward towards it, then stop). */
  face(x, z) {
    this.aimAt(x, z);
    this.step(1 / 60);
    const p = this.player.object3d.position;
    this.player.model.root.rotation.y = Math.atan2(x - p.x, z - p.z);
  }

  teleport(x, z, options) {
    this.game.teleport(x, z, options);
    this.step(0.1);
  }

  /** The menu or dialog that's open (its class name, and who's talking), or null. */
  openMenu() {
    const ui = this.game.ui.find((u) => u.isOpen);
    if (!ui) return null;
    return ui === this.game.dialog ? `dialog: ${ui.nameEl?.textContent ?? ''}: "${ui.pages?.[ui.page] ?? ''}"` : ui.constructor.name;
  }

  // ---- Finding things ----

  find(name) {
    return this.game.entities.find((e) => e.name === name);
  }

  npcs() {
    return this.game.entities.filter((e) => e instanceof Npc);
  }

  /** Monsters nearest first (optionally only ones matching `test`). */
  monstersNear(range = Infinity, test = () => true) {
    const p = this.player.object3d.position;
    const d = (m) => Math.hypot(m.object3d.position.x - p.x, m.object3d.position.z - p.z);
    return this.game.monsters.filter((m) => m.health > 0 && d(m) < range && test(m)).sort((a, b) => d(a) - d(b));
  }

  /** Put a monster of class `Kind` `distance` ahead of Bobert (or at { x, z }). */
  spawn(Kind, { distance = 3, at = null, health = null, ...options } = {}) {
    const p = this.player.object3d.position;
    const facing = this.player.model.root.rotation.y;
    const spot = at ?? { x: p.x + Math.sin(facing) * distance, z: p.z + Math.cos(facing) * distance };
    // (Only pass options if there are some: many monsters' second argument is their stats.)
    const m = this.game.add(Object.keys(options).length ? new Kind(spot, options) : new Kind(spot));
    if (health) m.health = m.maxHealth = health;
    return m;
  }

  // ---- Talking ----

  /**
   * Walk up to someone and press T. If someone else answers (they were nearer), step round to the
   * far side of who we want and try again. Returns the dialog's pages (or null if they didn't talk).
   */
  talkTo(who) {
    const game = this.game;
    const npc = typeof who === 'string' ? this.find(who) : who;
    const n = npc.object3d.position;
    let side = null;
    for (let attempt = 0; attempt < 4; attempt++) {
      const spot = side ? { x: n.x + side.x * 1.4, z: n.z + side.z * 1.4 } : n;
      this.walkTo(spot.x, spot.z, { within: side ? 0.4 : 1.6, seconds: 10 });
      this.face(n.x, n.z);
      this.press('interact');
      this.step(0.1);
      if (!game.dialog.isOpen) return null;
      if (game.dialog.nameEl.textContent === npc.name) return [...game.dialog.pages];
      // Someone else was nearer: away from them, round the other side.
      this.closeDialog();
      const other = this.npcs().filter((o) => o !== npc).sort((a, b) => a.object3d.position.distanceTo(n) - b.object3d.position.distanceTo(n))[0];
      const o = other?.object3d.position ?? this.player.object3d.position;
      const d = Math.hypot(n.x - o.x, n.z - o.z) || 1;
      side = { x: (n.x - o.x) / d, z: (n.z - o.z) / d };
      this.step(0.5);
    }
    return null;
  }

  /** Click through every page of the open dialog. */
  closeDialog(maxPages = 40) {
    const dialog = this.game.dialog;
    for (let i = 0; i < maxPages * 2 && dialog.isOpen; i++) {
      this.press('swing');
      this.step(0.05);
    }
    return !dialog.isOpen;
  }

  /** Press a key by its code ('Escape'...), for the menus that use keys directly. */
  pressKey(code) {
    this.keyDown(code);
    this.step(2 / 60);
    this.keyUp(code);
  }

  /**
   * Get every menu out of the way: click through dialogs, take the first boost when levelling up,
   * keep the first choice in the class picker, and close anything else with Esc. Returns what was open.
   */
  closeMenus() {
    const game = this.game;
    const closed = [];
    for (let i = 0; i < 10 && game.isUiOpen(); i++) {
      closed.push(this.openMenu());
      if (game.dialog.isOpen) this.closeDialog();
      else if (game.levelUp?.isOpen) {
        this.step(0.8); // (it ignores keys for a moment)
        this.pressKey('Digit1'); // a choice: the first one
        this.pressKey('Enter'); // an ability: OK
      } else if (game.classPicker?.isOpen) this.pick();
      else this.pressKey('Escape');
      this.step(0.1);
    }
    return closed;
  }

  /**
   * In the class picker (a new adventure, or a path at the Hall): click the card for `id` (or
   * the first one), then the button to keep it, the way a player does.
   */
  pick(id = null) {
    const picker = this.game.classPicker;
    if (!picker.isOpen) throw new Error('the class picker is not open');
    const card = picker.el.querySelector(id ? `[data-class="${id}"]` : '[data-class]');
    if (!card) throw new Error(`no card for ${id} in the class picker`);
    card.click();
    this.step(0.1);
    picker.el.querySelector('[data-done]').click();
    this.step(0.2);
    return !picker.isOpen;
  }

  // ---- Fighting ----

  /**
   * Fight `monster` with the attack button until it's beaten (or `seconds` run out): walk up,
   * face it, attack. Returns { beaten, seconds } (and wentAway: it left with health to spare).
   */
  fight(monster, { seconds = 30, reach = 1.8, attack = 'swing' } = {}) {
    const p = this.player.object3d.position;
    let t = 0;
    let charged = 0; // (a spin: how long the attack button's been held)
    const beaten = () => monster.health <= 0 || !this.game.monsters.includes(monster);
    while (t < seconds && !beaten()) {
      if (this.game.isUiOpen()) {
        this.releaseAll();
        this.closeMenus(); // (levelled up mid-fight: pick a boost)
      }
      const m = monster.object3d.position;
      const near = Math.hypot(m.x - p.x, m.z - p.z) <= (attack === 'spin' ? Math.max(reach, 2.6) : reach) + (monster.radius ?? 0.5);
      if (attack === 'spin') {
        // Hold the attack button to charge a spin (walking up until it's charged, then waiting for
        // the monster to come in), and let go once it's close.
        this.hold('swing');
        if (near || charged > 1) this.release('forward');
        else this.hold('forward');
        this.aimAt(m.x, m.z);
        this.frame();
        t += 1 / 60;
        charged += 1 / 60;
        if (charged > 1 && near) {
          this.releaseAll();
          this.step(0.7);
          t += 0.7;
          charged = 0;
        }
      } else if (!near) {
        this.hold('forward');
        this.aimAt(m.x, m.z);
        this.frame();
        this.release('forward');
        t += 1 / 60;
      } else {
        this.face(m.x, m.z);
        this.press(attack);
        this.step(0.25);
        t += 0.3;
      }
    }
    this.releaseAll();
    // (Gone with health left: it ran off, or a duel ended. The quest says whether that counts.)
    return { beaten: beaten(), ...(monster.health > 0 && { wentAway: true }), seconds: +t.toFixed(1) };
  }

  // ---- Dungeons (see world/Dungeon.js) ----

  /**
   * Walk to (x, z) round whatever's in the way (puzzle blocks, braziers...): finds a way over a
   * half-metre grid of the ground you can walk on, then walks it. Returns walkTo's result for the last bit.
   */
  walkAround(x, z, { within = 0.5, seconds = 20, run = false } = {}) {
    const game = this.game;
    const p = this.player.object3d.position;
    const STEP = 0.5;
    const [si, sj] = [Math.round(p.x / STEP), Math.round(p.z / STEP)];
    const [gi, gj] = [Math.round(x / STEP), Math.round(z / STEP)];
    const span = Math.max(Math.abs(gi - si), Math.abs(gj - sj)) + 30;
    const reach = span * STEP + 3;
    const solid = game.colliders.filter((c) => !c.isMonster && (c.isSolid || (Math.abs(c.x - p.x) < reach && Math.abs(c.z - p.z) < reach))); // (just the ones round here)
    const free = (cx, cz) => game.isWalkable(cx, cz, 0.3) && [[0, 0], [0.45, 0], [-0.45, 0], [0, 0.45], [0, -0.45]].every(([ox, oz]) => !colliderAt(cx + ox, cz + oz, solid));
    const from = new Map([[`${si},${sj}`, null]]);
    const queue = [[si, sj]];
    let end = null;
    while (queue.length && !end) {
      const [i, j] = queue.shift();
      if (Math.abs(i - gi) <= 1 && Math.abs(j - gj) <= 1) end = [i, j];
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const [ni, nj] = [i + di, j + dj];
        const k = `${ni},${nj}`;
        if (from.has(k) || Math.abs(ni - si) > span || Math.abs(nj - sj) > span) continue;
        if (!free(ni * STEP, nj * STEP) || (di && dj && (!free(ni * STEP, j * STEP) || !free(i * STEP, nj * STEP)))) continue;
        from.set(k, [i, j]);
        queue.push([ni, nj]);
      }
    }
    const path = [];
    for (let c = end; c; c = from.get(`${c[0]},${c[1]}`)) path.unshift(c);
    // Only the corners of the way (where it turns).
    const corners = path.filter((c, n) => {
      const a = path[n - 1];
      const b = path[n + 1];
      return a && b && (c[0] - a[0] !== b[0] - c[0] || c[1] - a[1] !== b[1] - c[1]);
    });
    for (const [i, j] of corners) this.walkTo(i * STEP, j * STEP, { within: 0.35, seconds: 5, run });
    return this.walkTo(x, z, { within, seconds, run });
  }

  /**
   * Get through a dungeon room the way a player would: walk in from the south door, then fight
   * its monsters, or solve its puzzle with T. Returns { done, steps }.
   */
  playRoom(room, { attack = 'swing' } = {}) {
    const game = this.game;
    const steps = [];
    const { x, z } = room.center;
    const walk = this.walkAround(x, z - room.half + 2.5);
    steps.push(`walk into the ${room.kind} room: ${walk.arrived ? 'ok' : `stopped ${walk.distance} m away`}`);
    this.closeMenus();
    if (room.kind === 'fight' || room.kind === 'guardian') {
      this.step(0.5);
      for (let i = 0; i < 40 && room.fighting; i++) {
        const m = room.monsters.find((m) => m.health > 0 && game.monsters.includes(m));
        if (!m) {
          this.step(0.5);
          continue;
        }
        const fight = this.fight(m, { seconds: 90, attack });
        steps.push(`fight ${m.constructor.name}: ${fight.beaten ? 'won' : 'lost'} (${fight.seconds} s)`);
        this.closeMenus();
      }
      this.step(1);
    } else if (room.kind === 'blocks') steps.push(...this.pushBlocks(room.puzzle));
    else if (room.kind === 'braziers') steps.push(...this.lightBraziers(room.puzzle));
    else if (room.kind === 'beams') steps.push(...this.turnMirrors(room.puzzle));
    this.closeMenus();
    return { done: room.isDone(), steps };
  }

  /** Push the blocks onto the plates (working out the pushes first, like a player thinking it through). */
  pushBlocks(puzzle) {
    const steps = [];
    const T = 2;
    const solved = (s) => puzzle.plates.every((p) => s.some(([x, z]) => x === p.x && z === p.z));
    const taken = (s, x, z) => s.some(([bx, bz]) => bx === x && bz === z);
    const start = puzzle.blocks.map((b) => [b.x, b.z]);
    const seen = new Set([JSON.stringify(start)]);
    const queue = [[start, []]];
    let plan = null;
    while (queue.length && !plan) {
      const [s, moves] = queue.shift();
      if (solved(s)) plan = moves;
      s.forEach(([bx, bz], i) => {
        for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const [nx, nz] = [bx + dx * T, bz + dz * T]; // where it goes
          const [px, pz] = [bx - dx * T, bz - dz * T]; // where you stand to push it
          if (!puzzle.open(nx, nz) || taken(s, nx, nz) || !puzzle.inRoom(px, pz) || taken(s, px, pz)) continue;
          const next = s.map((b, j) => (j === i ? [nx, nz] : b));
          const key = JSON.stringify(next);
          if (seen.has(key)) continue;
          seen.add(key);
          queue.push([next, [...moves, { i, dx, dz }]]);
        }
      });
    }
    if (!plan) return ['NO WAY TO SOLVE IT'];
    for (const { i, dx, dz } of plan) {
      const b = puzzle.blocks[i];
      const w = puzzle.at(b.x, b.z);
      const walk = this.walkAround(w.x - dx * 1.5, w.z - dz * 1.5, { within: 0.3 });
      this.face(w.x, w.z);
      const was = `${b.x},${b.z}`;
      this.press('interact');
      this.step(0.5);
      const moved = `${b.x},${b.z}` !== was;
      steps.push(`push block ${i} (${dx}, ${dz}): ${moved ? 'it slid' : `IT DID NOT MOVE${walk.arrived ? '' : ` (stopped ${walk.distance} m away)`}`}`);
      if (!moved) break;
    }
    return steps;
  }

  /** Run round lighting every brazier (nearest first). */
  lightBraziers(puzzle) {
    const steps = [];
    const { x: cx, z: cz } = puzzle.center;
    const left = [...puzzle.braziers];
    while (left.length && !puzzle.solved) {
      const p = this.player.object3d.position;
      left.sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z));
      const b = left.shift();
      const d = Math.hypot(cx - b.x, cz - b.z) || 1;
      const t0 = this.game.elapsed;
      const walk = this.walkAround(b.x + ((cx - b.x) / d) * 1.3, b.z + ((cz - b.z) / d) * 1.3, { within: 0.4, run: true });
      this.face(b.x, b.z);
      this.press('interact');
      const took = `${(this.game.elapsed - t0).toFixed(1)} s`;
      steps.push(`light a brazier: ${b.left > 0 ? `lit (${puzzle.lit} burning, ${took})` : `NOT LIT (${took}${walk.arrived ? '' : `, stopped ${walk.distance} m away`}${this.game.isUiOpen() ? ', a menu is open' : ''})`}`);
    }
    this.step(0.5);
    return steps;
  }

  /** Turn the mirrors that send the beam the wrong way (the player works out which, too). */
  turnMirrors(puzzle) {
    const steps = [];
    const n = puzzle.mirrors.length;
    let want = null;
    for (let mask = 0; mask < 1 << n && !want; mask++) {
      const turns = puzzle.mirrors.map((_, i) => (mask & (1 << i) ? '\\' : '/'));
      if (puzzle.trace(turns).hit) want = turns;
    }
    if (!want) return ['NO WAY TO SOLVE IT'];
    puzzle.mirrors.forEach((m, i) => {
      if (m.turn === want[i] || puzzle.solved) return;
      // Stand on whichever side of it is furthest from the other mirrors (so T turns this one).
      const others = puzzle.mirrors.filter((o) => o !== m);
      const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .map(([dx, dz]) => ({ x: m.wx + dx * 1.2, z: m.wz + dz * 1.2 }))
        .filter((s) => this.game.isWalkable(s.x, s.z, 0.6))
        .map((s) => ({ ...s, clear: Math.min(9, ...others.map((o) => Math.hypot(o.wx - s.x, o.wz - s.z))) }))
        .sort((a, b) => b.clear - a.clear);
      const spot = spots[0] ?? { x: m.wx, z: m.wz - 1.2 };
      this.walkAround(spot.x, spot.z, { within: 0.4 });
      this.face(m.wx, m.wz);
      this.press('interact');
      this.step(0.3);
      steps.push(`turn mirror ${i}: ${m.turn === want[i] ? 'turned' : 'DID NOT TURN'}`);
    });
    return steps;
  }

  // ---- Quests ----

  /**
   * Play quest `id` (by its id in the quest log) until it's finished, doing whatever its line
   * asks: fight the monster its arrow points at, talk to the person, or go to the spot and press
   * T there. Long trips are a hop (a teleport to a few metres away), then walking. `talkFirst`:
   * someone to talk to first, to start it. Returns { done, steps: [what it did...] }.
   */
  playQuest(quest, { maxSteps = 12, attack = 'swing', talkFirst = null } = {}) {
    const game = this.game;
    if (typeof quest === 'string') quest = { id: quest, get stage() { return game.questLog.entries.get(this.id)?.done ? 'complete' : 'active'; } }; // (just a quest log line)
    const steps = [];
    const detours = []; // where the arrow pointed the way (a dock, a portal...) and nothing there took us on
    if (talkFirst) {
      this.hopNear(targetPosition(talkFirst));
      steps.push(`talk to ${talkFirst.name}: ${this.talkTo(talkFirst) ? 'ok' : 'nothing to say'}`);
      this.closeDialog();
    }
    for (let i = 0; i < maxSteps && quest.stage !== 'complete'; i++) {
      this.closeMenus();
      const entry = this.game.questLog.entries.get(quest.id);
      const target = entry && !entry.done ? (typeof entry.target === 'function' ? entry.target() : entry.target) : null;
      const pos = targetPosition(target);
      const objective = entry?.objective;
      if (!pos) {
        steps.push(`stuck: "${objective}" has nowhere to go`);
        break;
      }
      // Somewhere else (across the sea, in the dream...)? The arrow points the way first: going
      // there and pressing T should take us on (a trip menu opens, or we're somewhere new).
      const way = game.route?.(pos);
      if (way && way !== pos && Math.hypot(way.x - pos.x, way.z - pos.z) > 2) {
        const label = `the way to "${objective}" (${way.x.toFixed(0)}, ${way.z.toFixed(0)})`;
        this.hopNear(way, 2.5);
        const from = this.player.object3d.position.clone();
        const before = from.clone();
        // (Took us on: we're somewhere new, or a menu of places to go opened. Someone just saying hello doesn't count.)
        const movedOn = () => game.route(pos) !== way || this.player.object3d.position.distanceTo(before) > 20 || game.ui.some((u) => u.isOpen && u.constructor.name === 'Shop');
        this.walkTo(way.x, way.z, { within: 1.4, seconds: 6 });
        // Walk on through it (into a cave...), or press T there (a dock keeper, a portal...).
        const d = Math.hypot(way.x - from.x, way.z - from.z) || 1;
        if (!movedOn()) this.walkTo(way.x + ((way.x - from.x) / d) * 3, way.z + ((way.z - from.z) / d) * 3, { within: 0.8, seconds: 3 });
        if (!movedOn()) {
          this.press('interact');
          this.step(1);
        }
        const tookUsOn = movedOn();
        steps.push(`${label}: ${tookUsOn ? (this.openMenu() ?? 'went on') : 'NOTHING HAPPENED'}`);
        if (!tookUsOn) detours.push(label);
        this.closeMenus();
      }
      if (target.object3d && this.game.monsters.includes(target)) {
        this.hopNear(pos, 6);
        const fight = this.fight(target, { seconds: 120, attack });
        steps.push(`fight ${target.constructor.name}: ${fight.wentAway ? 'it went away' : fight.beaten ? 'won' : 'lost'} (${fight.seconds} s)`);
        if (!fight.beaten) break;
        this.step(2); // (bosses take a moment to fall)
      } else if (target instanceof Npc) {
        this.hopNear(pos);
        steps.push(`talk to ${target.name}: ${this.talkTo(target) ? 'ok' : 'nothing to say'}`);
        this.closeDialog();
      } else {
        this.hopNear(pos);
        const walk = this.walkTo(pos.x, pos.z, { within: 0.6, seconds: 8 });
        this.press('interact');
        this.step(1);
        steps.push(`go to "${objective}" (${walk.arrived ? 'got there' : `stopped ${walk.distance} m away${walk.stoppedBy ? ` by ${walk.stoppedBy}` : ''}`})`);
      }
    }
    this.closeMenus();
    return { done: quest.stage === 'complete', stage: quest.stage, steps, detours };
  }

  /**
   * Is there anything to do? The quest log's lines (with where their arrows point), and the
   * people with a quest to give ("!" over their heads).
   */
  whatNext() {
    return {
      lines: this.questLines().map((l) => ({ id: l.id, objective: l.objective, target: !!l.target })),
      offers: this.npcs().filter((n) => !n.hidden && n.quests?.some((q) => q.marker === '!')).map((n) => n.name),
    };
  }

  /**
   * Teleport to a spot about `distance` from `pos` that you can stand on, at the same height
   * (not up on a roof), with nothing in the way between there and `pos`.
   */
  hopNear(pos, distance = 3.5) {
    const game = this.game;
    const here = this.player.object3d.position;
    if (Math.hypot(here.x - pos.x, here.z - pos.z) <= distance + 1) return;
    const ground = game.isWalkable(pos.x, pos.z) ? game.heightAt(pos.x, pos.z) : 0;
    const near = (c) => colliderAt(pos.x, pos.z, [c]) || (c.radius && Math.hypot(c.x - pos.x, c.z - pos.z) < c.radius + 0.5); // (whatever's there itself)
    const blocked = (x, z) => colliderAt(x, z, game.colliders, near);
    const clearTo = (x, z) => {
      const d = Math.hypot(pos.x - x, pos.z - z);
      for (let k = 0; k <= d - 1.2; k += 0.4) {
        const sx = x + ((pos.x - x) / d) * k;
        const sz = z + ((pos.z - z) / d) * k;
        if (!game.isWalkable(sx, sz) || Math.abs(game.heightAt(sx, sz) - ground) > 1 || blocked(sx, sz)) return false;
      }
      return true;
    };
    for (let r = distance; r < distance + 8; r += 1) {
      for (let a = 0; a < 24; a++) {
        const x = pos.x + Math.sin((a / 24) * Math.PI * 2) * r;
        const z = pos.z + Math.cos((a / 24) * Math.PI * 2) * r;
        if (!game.isWalkable(x, z, 0.5) || Math.abs(game.heightAt(x, z) - ground) > 1) continue;
        if (blocked(x, z) || blocked(x + 0.6, z) || blocked(x - 0.6, z) || blocked(x, z + 0.6) || blocked(x, z - 0.6) || !clearTo(x, z)) continue;
        this.teleport(x, z);
        this.aimAt(pos.x, pos.z);
        return;
      }
    }
    this.teleport(pos.x, pos.z); // (nowhere better: right there)
  }

  // ---- Checks ----

  /**
   * Everything that should stand on the ground but doesn't: the player, people (who also
   * mustn't be out in the sea), monsters that walk, chests and save crystals, more than
   * `tolerance` above or below it.
   */
  offGround(tolerance = 0.15) {
    const game = this.game;
    const out = [];
    const check = (what, e, { below = true, above = true, land = false } = {}) => {
      const pos = e.object3d.position;
      if (!game.isWalkable(pos.x, pos.z)) {
        if (land) out.push({ what: `${what} (in the sea)`, x: +pos.x.toFixed(1), z: +pos.z.toFixed(1) });
        return;
      }
      const ground = game.heightAt(pos.x, pos.z);
      const off = pos.y - ground;
      if ((below && off < -tolerance) || (above && off > tolerance)) out.push({ what, x: +pos.x.toFixed(1), z: +pos.z.toFixed(1), y: +pos.y.toFixed(2), ground: +ground.toFixed(2) });
    };
    const p = this.player;
    if (!p.boat && !p.swimming && p.onGround) check('player', p);
    // Include people on distant islands even when the camera has culled their models.
    for (const npc of this.npcs()) if (!npc.asleep && !npc.hidden && !npc.seated) check(`npc ${npc.name}`, npc, { land: !npc.swims, above: !npc.swims });
    for (const m of game.monsters) {
      // Flyers, swimmers, and monsters that hop or are knocked into the air only mustn't be under the ground.
      const free = m.flying || m.aquatic || !m.onGround;
      check(`monster ${m.constructor.name}`, m, { above: !free });
    }
    for (const e of game.entities) {
      if (e instanceof Chest) check('chest', e);
      if (e instanceof SavePoint) check('save crystal', e, { above: false });
    }
    return out;
  }

  /**
   * Anything in the world (the camera too) whose position or turn isn't a number: who it belongs
   * to. (Three.js quietly draws nothing for those, so they're easy to miss.)
   */
  brokenPositions() {
    const game = this.game;
    const owners = new Map();
    for (const e of game.entities) owners.set(e.object3d, e.name ?? e.constructor.name);
    const broken = new Set();
    const finite = (v) => Number.isFinite(v.x) && Number.isFinite(v.y) && Number.isFinite(v.z);
    if (!finite(game.camera.position) || !game.camera.matrixWorld.elements.every(Number.isFinite)) broken.add('the camera');
    game.scene.traverse((o) => {
      if (finite(o.position) && finite(o.rotation) && finite(o.scale)) return;
      let owner = o;
      while (owner && !owners.has(owner)) owner = owner.parent;
      broken.add(owner ? owners.get(owner) : o.name || o.type);
    });
    return [...broken];
  }

  /** Draw a frame (the tests don't, to be quick): some things only go wrong while drawing. */
  render() {
    this.game.render();
  }

  /** What a save would hold right now (see saves.js), for comparing before and after loading. */
  snapshot() {
    return saveData(this.game);
  }

  /** The quest log's lines that aren't done: { id, title, objective, target } (where its arrow points: the way there). */
  questLines() {
    const game = this.game;
    return [...game.questLog.entries.entries()]
      .filter(([, e]) => !e.done)
      .map(([id, e]) => {
        const goal = targetPosition(e.target);
        const way = goal && (game.route?.(goal) ?? goal);
        return { id, title: e.title, objective: e.objective, target: goal, way: way && { x: +way.x.toFixed(1), z: +way.z.toFixed(1) } };
      });
  }
}

/** Where a quest target is: an entity, a { x, z } spot, or a function returning one of those. */
export function targetPosition(target) {
  const t = typeof target === 'function' ? target() : target;
  if (!t) return null;
  const pos = t.questPosition ?? t.object3d?.position;
  if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.z)) return null;
  return pos;
}
