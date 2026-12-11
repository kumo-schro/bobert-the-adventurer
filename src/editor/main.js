// The game database editor (/editor.html, with `npm run dev`). It edits src/data/*.json through the
// dev server (scripts/gameDatabase.js). Saving writes the files, and a game running in another tab
// picks the new values up straight away (src/data/db.js).

import { COINS, LEVELING } from '../config.js';

const FILES = ['monsters', 'dialogue', 'characters'];
const TABS = [
  ['monsters', 'Monsters'],
  ['dialogue', 'Dialogue'],
  ['characters', 'Characters'],
  ['changes', 'Changes'],
];
// Help for the stats most monsters have (a stat's own `help` in monsters.json wins).
const STAT_HELP = {
  health: 'Hits it takes to beat it with a 1-damage weapon.',
  damage: 'Health one touch or basic attack takes from you (a warrior starts with 6, a monk 5, a mage 3). +1 at night.',
  speed: 'Blocks per second when it comes after you. You walk at 6.5, run at 11 and swim at 4.5. 20% faster at night.',
  notice: 'How close you can get before it comes after you.',
  size: 'How big it is (1 = normal).',
};
const OVERVIEW_STATS = [
  ['health', 'Health'],
  ['damage', 'Damage'],
  ['speed', 'Speed'],
  ['notice', 'Notices you at'],
];
const KINDS = { speech: 'Speech', title: 'Title', message: 'Message', narration: 'Narration', shop: 'Shop' };

/** name -> { data (being edited), saved (what's on disk), version (of the file on disk), committed (in git HEAD, or null) } */
const db = {};
let saving = false;
let loaded = false; // (file and focus events are ignored until the first load is done)
let banner = null; // { text, actions: [[label, fn]] }
let flash = '';
let flashTimer = 0;

const root = document.getElementById('editor');
const clone = (value) => structuredClone(value);
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const isDirty = (name) => !same(db[name].data, db[name].saved);
const anyDirty = () => FILES.some(isDirty);

// ---------------------------------------------------------------- DOM helpers

function h(tag, props, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value == null || value === false) continue;
    if (key === 'class') el.classList.add(...String(value).split(' ').filter(Boolean));
    else if (key === 'dataset') Object.assign(el.dataset, value);
    else if (key.startsWith('on')) el.addEventListener(key.slice(2).toLowerCase(), value);
    else if (key in el && typeof value !== 'string') el[key] = value;
    else if (key === 'value') el.value = value;
    else el.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat(Infinity)) if (child != null && child !== false) el.append(child instanceof Node ? child : String(child));
  return el;
}

/** Replace el's children (arrays are flattened; null, false and '' are skipped). */
function put(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c != null && c !== false && c !== ''));
}

/** A textarea that grows to fit its text. */
function growingText(value, onInput, props = {}) {
  const area = h('textarea', { rows: 1, spellcheck: true, ...props, value });
  const fit = () => {
    area.style.height = 'auto';
    area.style.height = `${area.scrollHeight + 2}px`;
  };
  area.addEventListener('input', () => {
    onInput(area.value);
    fit();
  });
  requestAnimationFrame(fit);
  return area;
}

function numberField(value, onValue, props = {}) {
  const input = h('input', { type: 'number', step: 'any', value: String(value), ...props });
  input.addEventListener('input', () => {
    const n = Number(input.value);
    const ok = input.value.trim() !== '' && Number.isFinite(n);
    input.classList.toggle('invalid', !ok);
    if (ok) onValue(n);
  });
  return input;
}

const fmt = (n) => (typeof n === 'number' ? String(Math.round(n * 100) / 100) : n === undefined ? '—' : String(n));

// ---------------------------------------------------------------- routes: #/tab/id?query

function route() {
  const [path, query = ''] = location.hash.replace(/^#\/?/, '').split('?');
  const [tab, ...rest] = path.split('/');
  return {
    tab: TABS.some(([t]) => t === tab) ? tab : 'monsters',
    id: rest.length ? decodeURIComponent(rest.join('/')) : null,
    params: new URLSearchParams(query),
  };
}

const link = (tab, id = null, params = null) => {
  let hash = `#/${tab}${id != null ? `/${encodeURIComponent(id)}` : ''}`;
  const q = params && new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return q ? `${hash}?${q}` : hash;
};

/** Change the query without re-rendering (so the search box keeps focus). */
function setParams(params) {
  const { tab, id } = route();
  history.replaceState(null, '', link(tab, id, params));
}

// ---------------------------------------------------------------- loading and saving

async function fetchFiles() {
  const res = await fetch('/__db');
  if (!res.ok) throw new Error((await res.json()).error ?? res.statusText);
  return (await res.json()).files;
}

async function load() {
  const files = await fetchFiles();
  for (const name of FILES) {
    const f = files[name];
    db[name] = { data: clone(f.data), saved: f.data, version: f.version, committed: f.committed };
  }
  loaded = true;
}

async function save() {
  if (!loaded || saving || !anyDirty()) return;
  saving = true;
  renderHeader();
  try {
    for (const name of FILES) {
      if (!isDirty(name)) continue;
      const file = db[name];
      const res = await fetch(`/__db/${name}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ data: file.data, base: file.version }) });
      const body = await res.json();
      if (res.status === 409) {
        conflict(name, body);
        continue;
      }
      if (!res.ok) throw new Error(body.error ?? res.statusText);
      file.version = body.version;
      file.saved = clone(file.data);
    }
    if (!banner) say('Saved. The game has the new values.');
  } catch (error) {
    banner = { text: `Couldn't save: ${error.message}`, actions: [['OK', () => (banner = null)]] };
  } finally {
    saving = false;
    renderHeader();
    renderView();
  }
}

/** Someone else changed a file on disk while we have unsaved changes to it. */
function conflict(name, disk) {
  banner = {
    text: `${name}.json was changed outside the editor (maybe by Claude) while you had unsaved changes to it.`,
    actions: [
      [
        'Load the new file (drop my unsaved changes to it)',
        () => {
          db[name].data = clone(disk.data);
          db[name].saved = disk.data;
          db[name].version = disk.version;
        },
      ],
      [
        'Keep mine (Save will overwrite it)',
        () => {
          db[name].version = disk.version;
        },
      ],
    ],
  };
  renderAll();
}

function say(text) {
  flash = text;
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    flash = '';
    renderHeader();
  }, 3500);
  renderHeader();
}

// A database file changed on disk: our own save, or an edit from somewhere else.
import.meta.hot?.on('gamedata:changed', async ({ file }) => {
  if (!loaded || saving || !db[file]) return;
  const files = await fetchFiles().catch(() => null);
  if (!files?.[file] || saving) return;
  for (const name of FILES) db[name].committed = files[name].committed;
  const disk = files[file];
  const mine = db[file];
  if (disk.version === mine.version) return;
  if (same(disk.data, mine.data)) {
    mine.saved = disk.data;
    mine.version = disk.version;
  } else if (!isDirty(file)) {
    mine.data = clone(disk.data);
    mine.saved = disk.data;
    mine.version = disk.version;
    say(`${file}.json changed on disk, so the editor loaded it.`);
    renderView();
  } else conflict(file, disk);
  renderHeader();
});

// Commits happen outside the editor: check the git version again when the tab comes back.
window.addEventListener('focus', async () => {
  if (!loaded) return;
  const files = await fetchFiles().catch(() => null);
  if (!files) return;
  let changed = false;
  for (const name of FILES) {
    if (!same(db[name].committed, files[name].committed)) {
      db[name].committed = files[name].committed;
      changed = true;
    }
  }
  if (changed) renderAll();
});

window.addEventListener('beforeunload', (event) => {
  if (loaded && anyDirty()) event.preventDefault();
});

window.addEventListener('keydown', (event) => {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') {
    event.preventDefault();
    save();
  }
});

/** Note that something was edited: refresh the save button and the little "changed" markers. */
function edited() {
  flash = '';
  renderHeader();
  for (const el of root.querySelectorAll('[data-watch]')) el.dispatchEvent(new Event('refresh'));
}

/** Mark `el` as changed whenever check() says so (re-checked after every edit). */
function watch(el, check) {
  el.dataset.watch = '';
  const refresh = () => {
    const state = check();
    el.classList.toggle('unsaved', state.unsaved);
    el.classList.toggle('differs', !!state.differs);
  };
  el.addEventListener('refresh', refresh);
  refresh();
  return el;
}

// ---------------------------------------------------------------- the page frame

function renderAll() {
  put(root,
    h('header.top', null, h('div.header-inner', { id: 'header' })),
    h('div', { id: 'banner' }),
    h('main.layout', null, h('aside.side', { id: 'side' }), h('section.content', { id: 'content' })),
  );
  renderHeader();
  renderView();
}

function unsavedCount() {
  let n = 0;
  for (const name of FILES) {
    const { data, saved } = db[name];
    const keys = new Set([...Object.keys(data), ...Object.keys(saved)]);
    for (const key of keys) if (!same(data[key], saved[key])) n++;
  }
  return n;
}

function renderHeader() {
  const header = document.getElementById('header');
  if (!header) return;
  const { tab } = route();
  const count = unsavedCount();
  const changes = listChanges().length;
  put(header,
    h('div.brand', null, h('span.brand-mark', null, '🗡️'), h('span', null, 'Bobert', h('small', null, 'Game Database'))),
    h(
      'nav.tabs',
      null,
      TABS.map(([t, label]) => h('a.tab', { href: link(t), class: t === tab ? 'active' : '' }, label, t === 'changes' && changes ? h('span.count', null, changes) : null)),
    ),
    h(
      'div.actions',
      null,
      h('span.status', { class: flash ? 'show' : '' }, flash || (count ? `${count} unsaved` : 'All saved')),
      count ? h('button.ghost', { onclick: revertUnsaved, title: 'Throw away the changes you haven’t saved' }, 'Undo unsaved') : null,
      h('button.primary', { onclick: save, disabled: !count || saving, title: 'Save (⌘S / Ctrl+S)' }, saving ? 'Saving…' : 'Save'),
      h('a.ghost.button', { href: '/', target: 'bobert-game', title: 'Open the game in another tab: saves show up there straight away' }, 'Open the game ↗'),
    ),
  );
  const bannerEl = document.getElementById('banner');
  put(bannerEl,
    banner
      ? h(
          'div.banner',
          null,
          h('span', null, banner.text),
          banner.actions.map(([label, fn]) =>
            h('button', {
              onclick: () => {
                banner = null;
                fn();
                renderAll();
              },
            }, label),
          ),
        )
      : '',
  );
}

function revertUnsaved() {
  if (!confirm('Throw away every change you haven’t saved?')) return;
  for (const name of FILES) db[name].data = clone(db[name].saved);
  renderAll();
}

function renderView() {
  const side = document.getElementById('side');
  const content = document.getElementById('content');
  if (!side) return;
  const r = route();
  const view = { monsters: monstersView, dialogue: dialogueView, characters: charactersView, changes: changesView }[r.tab];
  view(r, side, content);
  root.querySelectorAll('nav.tabs a').forEach((a) => a.classList.toggle('active', a.getAttribute('href') === link(r.tab)));
}

window.addEventListener('hashchange', () => {
  if (!loaded) return;
  renderView();
  document.getElementById('content')?.scrollTo(0, 0);
});

// ---------------------------------------------------------------- monsters

const monsters = () => db.monsters.data;
const baseMonster = (id) => db.monsters.committed?.[id];
const savedMonster = (id) => db.monsters.saved[id];

function groupBy(entries, key) {
  const groups = new Map();
  for (const entry of entries) {
    const k = key(entry) || 'Other';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(entry);
  }
  return groups;
}

/** The numbers worked out from a monster's stats, the same way the game does (Monster.js). */
function derived(id) {
  const m = monsters()[id];
  const s = m?.stats ?? {};
  if (id === 'all' || s.health?.value == null) return null;
  const all = monsters().all?.stats ?? {};
  const rule = (keys, fallback) => {
    for (const key of keys) if (typeof all[key]?.value === 'number') return all[key].value;
    return fallback;
  };
  const attackSpeed = rule(['attackSpeed'], 1.25);
  const seconds = (ref) => {
    if (typeof ref === 'number') return ref;
    const stat = s[ref];
    if (!stat) return 0;
    return stat.timer ? stat.value / attackSpeed : stat.value;
  };
  const health = s.health.value;
  const damage = s.damage?.value ?? 1;
  const attack = m.attack
    ? { damage: typeof m.attack.damage === 'number' ? m.attack.damage : s[m.attack.damage]?.value ?? damage, cooldown: seconds(m.attack.cooldown), windup: seconds(m.attack.windup) }
    : { damage, cooldown: rule(['contactCooldown', 'touchCooldown'], 1) / attackSpeed, windup: 0 };
  const noReward = m.noCoins || m.duel;
  const xp = noReward ? 0 : Math.max(1, Math.round(health + attack.damage / Math.max(0.1, attack.cooldown + attack.windup) + (m.boss ? LEVELING.bossBonus : 0)));
  const coins = noReward ? 0 : Math.max(1, health + damage) * COINS.earn;
  const respawn = m.wild ? Math.max(rule(['respawnMin'], 30), xp * rule(['respawnPerXp'], 2)) : null;
  return { xp, coins, respawn };
}

function monsterSide(side, current) {
  const ids = Object.keys(monsters());
  const groups = groupBy(ids.filter((id) => id !== 'all'), (id) => monsters()[id].area);
  put(side,
    h('div.side-title', null, 'Monsters'),
    h('a.side-link', { href: link('monsters'), class: current == null ? 'active' : '' }, '📊 All at a glance'),
    monsters().all ? h('a.side-link', { href: link('monsters', 'all'), class: current === 'all' ? 'active' : '' }, '📜 Rules for every monster') : null,
    [...groups].map(([area, list]) => [
      h('div.side-group', null, area),
      list.map((id) =>
        watch(h('a.side-link', { href: link('monsters', id), class: current === id ? 'active' : '' }, monsters()[id].name, monsters()[id].boss ? h('span.badge', null, 'boss') : null), () => ({
          unsaved: !same(monsters()[id], savedMonster(id)),
          differs: baseMonster(id) && !same(monsters()[id], baseMonster(id)),
        })),
      ),
    ]),
  );
}

function monstersView({ id }, side, content) {
  monsterSide(side, id);
  if (id != null && monsters()[id]) return monsterDetail(id, content);
  monsterOverview(content);
}

function statCell(id, key) {
  const m = monsters()[id];
  const stat = m.stats?.[key];
  if (!stat || typeof stat.value !== 'number') return h('td.na', null, '—');
  const base = baseMonster(id)?.stats?.[key]?.value;
  const td = h('td.num');
  const was = h('div.was');
  const refreshWas = () => (was.textContent = base !== undefined && base !== stat.value ? `was ${fmt(base)}` : '');
  td.append(
    numberField(stat.value, (n) => {
      stat.value = n;
      refreshWas();
      edited();
    }),
    was,
  );
  refreshWas();
  return watch(td, () => ({ unsaved: stat.value !== savedMonster(id)?.stats?.[key]?.value, differs: base !== undefined && base !== stat.value }));
}

function monsterOverview(content) {
  const ids = Object.keys(monsters()).filter((id) => id !== 'all');
  const groups = groupBy(ids, (id) => monsters()[id].area);
  const derivedCells = (id) => {
    const cells = [h('td.num.derived'), h('td.num.derived')];
    const refresh = () => {
      const d = derived(id);
      cells[0].textContent = d ? fmt(d.xp) : '—';
      cells[1].textContent = d ? fmt(d.coins) : '—';
    };
    cells.forEach((c) => watch(c, () => (refresh(), { unsaved: false })));
    return cells;
  };
  put(content,
    h('div.page-head', null, h('h1', null, 'Monsters at a glance'), h('p.lede', null, 'Change a number and press Save: the game updates straight away (monsters already out change too). "was" is the number in the last commit. XP and coins are worked out from the other numbers, the same way the game does.')),
    h(
      'table.grid',
      null,
      h('thead', null, h('tr', null, h('th', null, 'Monster'), OVERVIEW_STATS.map(([, label]) => h('th.num', null, label)), h('th.num', { title: 'XP for beating it' }, 'XP'), h('th.num', { title: 'Coins it drops' }, 'Coins'))),
      [...groups].map(([area, list]) =>
        h(
          'tbody',
          null,
          h('tr.group', null, h('td', { colSpan: OVERVIEW_STATS.length + 3 }, area)),
          list.map((id) =>
            h(
              'tr',
              null,
              h('td.name', null, h('a', { href: link('monsters', id) }, monsters()[id].name), monsters()[id].boss ? h('span.badge', null, 'boss') : null),
              OVERVIEW_STATS.map(([key]) => statCell(id, key)),
              derivedCells(id),
            ),
          ),
        ),
      ),
    ),
  );
}

function monsterDetail(id, content) {
  const m = monsters()[id];
  const all = monsters().all?.stats ?? {};
  const attackSpeed = all.attackSpeed?.value ?? 1.25;
  const chips = h('div.chips');
  const refreshChips = () => {
    const d = derived(id);
    put(chips,
      ...(d
        ? [
            h('span.chip', { title: 'XP for beating it (worked out from its health and its strongest attack)' }, `⭐ ${d.xp} XP`),
            h('span.chip', { title: '(health + damage) × ' + COINS.earn }, `🪙 ${d.coins} coins`),
            d.respawn != null ? h('span.chip', { title: 'How long before a new one comes back' }, `⏱ comes back after ${fmt(d.respawn)} s`) : null,
          ].filter(Boolean)
        : []),
    );
  };
  watch(chips, () => (refreshChips(), { unsaved: false }));

  const rows = Object.entries(m.stats ?? {}).map(([key, stat]) => {
    const base = baseMonster(id)?.stats?.[key]?.value;
    const help = stat.help ?? STAT_HELP[key];
    const realTime = h('div.real');
    const was = h('td.base');
    const reset = h('button.reset', {
      title: 'Put back the number from the last commit',
      onclick: () => {
        stat.value = base;
        if (input.type === 'checkbox') input.checked = base;
        else input.value = String(base);
        input.classList.remove('invalid');
        refresh();
        edited();
      },
    }, '↺');
    const refresh = () => {
      realTime.textContent = stat.timer && typeof stat.value === 'number' ? `${fmt(stat.value / attackSpeed)} s in the game (attacks are ×${attackSpeed} faster)` : '';
      was.textContent = base === undefined ? '' : fmt(base);
      reset.hidden = base === undefined || base === stat.value;
    };
    const onValue = (v) => {
      stat.value = v;
      refresh();
      edited();
    };
    const input =
      typeof stat.value === 'boolean'
        ? h('input', { type: 'checkbox', checked: stat.value, onchange: (e) => onValue(e.target.checked) })
        : numberField(stat.value, onValue);
    refresh();
    return watch(
      h('tr', null, h('td.stat', null, h('div.stat-label', null, stat.label ?? key), help ? h('div.help', null, help) : null), h('td.value', null, input, realTime), was, h('td.reset-cell', null, reset)),
      () => ({ unsaved: !same(stat.value, savedMonster(id)?.stats?.[key]?.value), differs: base !== undefined && base !== stat.value }),
    );
  });

  put(content,
    h(
      'div.page-head',
      null,
      h('div.eyebrow', null, m.area),
      h('h1', null, m.name, m.boss ? h('span.badge.big', null, 'boss') : null, m.wild ? h('span.badge.big.soft', null, 'comes back') : null),
      m.about ? h('p.lede', null, m.about) : null,
      chips,
      m.code ? h('div.code', { title: 'Where it lives in the code' }, m.code) : null,
    ),
    h(
      'section.panel',
      null,
      h('h2', null, 'Notes'),
      h('p.hint', null, 'Anything you like: its personality, ideas, things to change. The game doesn’t read this.'),
      watch(
        h('div', null, growingText(m.notes ?? '', (v) => ((m.notes = v), edited()), { class: 'notes', placeholder: 'Personality, ideas…' })),
        () => ({ unsaved: (m.notes ?? '') !== (savedMonster(id)?.notes ?? '') }),
      ),
    ),
    h(
      'section.panel',
      null,
      h('h2', null, 'Stats'),
      h('table.stats', null, h('thead', null, h('tr', null, h('th', null, 'Stat'), h('th', null, 'Value'), h('th', { title: 'The number in the last commit' }, 'Was'), h('th'))), h('tbody', null, rows)),
    ),
  );
}

// ---------------------------------------------------------------- dialogue

const dialogue = () => db.dialogue.data;
const characters = () => db.characters.data;

function lintText(textValue, entry) {
  const problems = [];
  if (/heart/i.test(textValue)) problems.push('Say "health" or "hits", not "hearts".');
  if (!textValue.trim()) problems.push('This is empty.');
  if (textValue.length > 300) problems.push(`Long (${textValue.length} letters): it may not fit in the speech box. Split it into two pages?`);
  for (const [, key] of textValue.matchAll(/\{(\w+)\}/g)) if (!entry.placeholders?.[key]) problems.push(`{${key}} isn't a placeholder this line can use.`);
  return problems;
}

/** One page of dialogue: the words, with warnings under them. */
function pageRow(entry, number, getText, setText, onRemove) {
  const lint = h('div.lint');
  const relint = () => put(lint, ...lintText(getText(), entry).map((p) => h('div', null, '⚠️ ', p)));
  relint();
  return h(
    'div.page',
    null,
    h('div.page-num', null, number),
    h('div.page-text', null, growingText(getText(), (v) => (setText(v), relint(), edited()), { class: 'line' }), lint),
    onRemove ? h('button.icon', { title: 'Remove this page', onclick: onRemove }, '×') : h('span.icon-space'),
  );
}

function dialogueCard(id, { showSpeaker = true } = {}) {
  const entry = dialogue()[id];
  const card = h('article.card.line-card');
  const actions = h('div.card-actions');
  const restore = (from) => {
    for (const key of Object.keys(entry)) delete entry[key];
    Object.assign(entry, clone(from));
    draw();
    edited();
  };
  const refreshActions = () => {
    const saved = db.dialogue.saved[id];
    const base = db.dialogue.committed?.[id];
    const unsaved = !same(entry, saved);
    const differs = !!base && !same(entry, base);
    put(actions,
      unsaved && saved ? h('button.ghost.small', { onclick: () => restore(saved) }, 'Undo unsaved changes') : '',
      differs ? h('button.ghost.small', { title: `In the last commit: ${JSON.stringify(base.lines ?? base.text)}`, onclick: () => restore(base) }, 'Put back the last commit') : '',
    );
    return { unsaved, differs };
  };
  const draw = () => {
    const who = characters()[entry.speaker];
    const body = [];
    if (Array.isArray(entry.lines)) {
      const many = entry.lines.length > 1;
      entry.lines.forEach((_, i) => {
        body.push(
          pageRow(
            entry,
            many ? String(i + 1) : '',
            () => entry.lines[i] ?? '',
            (v) => (entry.lines[i] = v),
            many ? () => (entry.lines.splice(i, 1), draw(), edited()) : null,
          ),
        );
      });
      body.push(
        h('button.add', {
          onclick: () => {
            entry.lines.push('');
            draw();
            edited();
            [...card.querySelectorAll('textarea.line')].at(-1)?.focus();
          },
        }, '+ Add a page'),
      );
    } else {
      body.push(pageRow(entry, '', () => entry.text ?? '', (v) => (entry.text = v), null));
    }
    const placeholders = Object.entries(entry.placeholders ?? {});
    put(card,
      h(
        'div.card-head',
        null,
        showSpeaker ? h('a.speaker', { href: link('dialogue', null, { who: entry.speaker }), title: who?.personality ?? '' }, entry.speaker) : null,
        h('span.kind', null, KINDS[entry.kind] ?? entry.kind),
        h('span.place', null, entry.place),
        h('span.spacer'),
        h('code.id', { title: 'Its id in dialogue.json (and in the code)' }, id),
      ),
      growingText(entry.when ?? '', (v) => ((entry.when = v), edited()), { class: 'when', title: 'When this shows up (a note for you: the game doesn\u2019t read it)' }),
      body,
      placeholders.length ? h('div.placeholders', null, 'You can use: ', placeholders.map(([k, v]) => h('span', null, h('code', null, `{${k}}`), ` ${v}`))) : null,
      actions,
    );
    refreshActions();
  };
  draw();
  return watch(card, refreshActions);
}

function matches(id, entry, q) {
  if (!q) return true;
  const hay = [id, entry.speaker, entry.place, entry.when, entry.text, ...(entry.lines ?? [])].join('\n').toLowerCase();
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => hay.includes(word));
}

function counts(key) {
  const map = new Map();
  for (const entry of Object.values(dialogue())) map.set(entry[key], (map.get(entry[key]) ?? 0) + 1);
  return map;
}

function dialogueView({ params }, side, content) {
  const state = { q: params.get('q') ?? '', who: params.get('who') ?? '', where: params.get('where') ?? '', kind: params.get('kind') ?? '', id: params.get('id') ?? '' };
  const list = h('div.cards');
  const summary = h('p.lede');
  const update = () => {
    setParams(state);
    const ids = Object.keys(dialogue()).filter((id) => {
      const e = dialogue()[id];
      return (!state.id || id === state.id) && (!state.who || e.speaker === state.who) && (!state.where || e.place === state.where) && (!state.kind || e.kind === state.kind) && matches(id, e, state.q);
    });
    summary.textContent = `${ids.length} of ${Object.keys(dialogue()).length} pieces of dialogue. Edit the words and press Save. The grey "when" note under each is just for you.`;
    const groups = groupBy(ids, (id) => dialogue()[id].place);
    put(list,
      ...(ids.length ? [] : [h('p.empty', null, 'Nothing matches.')]),
      ...[...groups].flatMap(([place, group]) => [h('h2.group-title', null, place), ...group.map((id) => dialogueCard(id))]),
    );
    for (const a of side.querySelectorAll('[data-filter]')) a.classList.toggle('active', state[a.dataset.filter] === a.dataset.value);
    clear.hidden = !(state.who || state.where || state.kind || state.id || state.q);
    renderWho();
  };
  const choose = (key, value) => () => {
    state[key] = state[key] === value ? '' : value;
    state.id = '';
    update();
  };
  const filterList = (key, map, label = (v) => v) =>
    [...map].map(([value, n]) => h('button.side-link', { dataset: { filter: key, value }, onclick: choose(key, value) }, label(value), h('span.n', null, n)));

  const search = h('input.search', {
    type: 'search',
    placeholder: 'Search words, names, ids…',
    value: state.q,
    oninput: (e) => {
      state.q = e.target.value;
      update();
    },
  });
  const clear = h('button.ghost.small', { onclick: () => (Object.assign(state, { q: '', who: '', where: '', kind: '', id: '' }), (search.value = ''), update()) }, 'Clear filters');

  put(side,
    h('div.side-title', null, 'Dialogue'),
    search,
    clear,
    h('div.side-group', null, 'Kind'),
    filterList('kind', counts('kind'), (k) => KINDS[k] ?? k),
    h('div.side-group', null, 'Who says it'),
    filterList('who', counts('speaker')),
    h('div.side-group', null, 'Where'),
    filterList('where', counts('place')),
  );

  const whoBox = h('div');
  const renderWho = () => {
    const who = state.who && characters()[state.who];
    put(whoBox,
      who
        ? h(
            'div.who-card',
            null,
            h('div.who-head', null, h('strong', null, state.who), who.role ? h('span', null, ` · ${who.role}`) : null, h('a.small-link', { href: link('characters', state.who) }, 'Edit their card →')),
            who.personality ? h('p', null, h('b', null, 'Personality: '), who.personality) : null,
            who.backstory ? h('p', null, h('b', null, 'Backstory: '), who.backstory) : null,
          )
        : '',
    );
  };
  put(content, h('div.page-head', null, h('h1', null, 'Dialogue'), summary), whoBox, list);
  update();
}

// ---------------------------------------------------------------- characters

const CHARACTER_FIELDS = [
  ['role', 'Role', 'input', 'Who they are, in a few words'],
  ['place', 'Where they live', 'input', ''],
  ['look', 'Look', 'input', 'Their look in the game (models/people.js)'],
  ['personality', 'Personality', 'text', 'How they talk and act: their voice, favourite words, quirks'],
  ['backstory', 'Backstory', 'text', 'Where they come from and what they want'],
  ['notes', 'Notes', 'text', 'Anything else'],
];

function lineCount(name) {
  return Object.values(dialogue()).filter((e) => e.speaker === name).length;
}

function charactersSide(side, current) {
  const names = Object.keys(characters());
  const groups = groupBy(names, (n) => characters()[n].place);
  put(side,
    h('div.side-title', null, 'Characters'),
    h('a.side-link', { href: link('characters'), class: current == null ? 'active' : '' }, '👥 Everyone'),
    h('button.ghost.small.wide', { onclick: newCharacter }, '+ New character'),
    [...groups].map(([place, list]) => [
      h('div.side-group', null, place),
      list.map((name) =>
        watch(h('a.side-link', { href: link('characters', name), class: current === name ? 'active' : '' }, name), () => ({
          unsaved: !same(characters()[name], db.characters.saved[name]),
          differs: db.characters.committed && !same(characters()[name], db.characters.committed[name]),
        })),
      ),
    ]),
  );
}

function newCharacter() {
  const name = prompt('Their name, exactly as it shows in the speech box:')?.trim();
  if (!name) return;
  if (characters()[name]) return (location.hash = link('characters', name));
  characters()[name] = { role: '', place: '', look: '', personality: '', backstory: '', notes: '' };
  edited();
  location.hash = link('characters', name);
}

function charactersView({ id }, side, content) {
  charactersSide(side, id);
  if (id != null && characters()[id]) return characterDetail(id, content);
  const names = Object.keys(characters());
  put(content,
    h('div.page-head', null, h('h1', null, 'Characters'), h('p.lede', null, 'Who everyone is. The game doesn’t read these: they’re here so new lines (yours or Claude’s) stay in character.')),
    h(
      'div.char-grid',
      null,
      names.map((name) => {
        const c = characters()[name];
        return h('a.card.char-card', { href: link('characters', name) }, h('div.char-name', null, name), h('div.char-role', null, c.role), h('p', null, c.personality), h('div.char-meta', null, c.place, ' · ', `${lineCount(name)} lines`));
      }),
    ),
  );
}

function characterDetail(name, content) {
  const c = characters()[name];
  const ids = Object.keys(dialogue()).filter((id) => dialogue()[id].speaker === name);
  const fields = CHARACTER_FIELDS.map(([key, label, type, hint]) => {
    const onInput = (v) => {
      c[key] = v;
      edited();
    };
    const input = type === 'input' ? h('input', { type: 'text', value: c[key] ?? '', placeholder: hint, oninput: (e) => onInput(e.target.value) }) : growingText(c[key] ?? '', onInput, { placeholder: hint });
    return watch(h('label.field', null, h('span.field-label', null, label), input), () => ({ unsaved: (c[key] ?? '') !== (db.characters.saved[name]?.[key] ?? '') }));
  });
  put(content,
    h(
      'div.page-head',
      null,
      h('div.eyebrow', null, c.place),
      h('h1', null, name),
      ids.length === 0
        ? h('button.ghost.small', {
            onclick: () => {
              if (!confirm(`Delete ${name}'s card?`)) return;
              delete characters()[name];
              edited();
              location.hash = link('characters');
            },
          }, 'Delete this card')
        : null,
    ),
    h('section.panel', null, fields),
    h('h2.group-title', null, ids.length ? `Everything ${name} says (${ids.length})` : `${name} has no lines yet`),
    h('div.cards', null, ids.map((id) => dialogueCard(id, { showSpeaker: false }))),
  );
}

// ---------------------------------------------------------------- changes since the last commit

function listChanges() {
  const out = [];
  if (!db.monsters) return out;
  const base = (name) => db[name].committed ?? {};
  const m = monsters();
  const mb = base('monsters');
  if (db.monsters.committed) {
    for (const id of new Set([...Object.keys(m), ...Object.keys(mb)])) {
      const now = m[id];
      const was = mb[id];
      const name = now?.name ?? was?.name ?? id;
      if (!now || !was) {
        out.push({ file: 'monsters', href: link('monsters', id), what: name, detail: now ? 'new' : 'removed' });
        continue;
      }
      for (const key of new Set([...Object.keys(now.stats ?? {}), ...Object.keys(was.stats ?? {})])) {
        const a = was.stats?.[key]?.value;
        const b = now.stats?.[key]?.value;
        if (a !== b) out.push({ file: 'monsters', href: link('monsters', id), what: `${name}: ${now.stats?.[key]?.label ?? was.stats?.[key]?.label ?? key}`, detail: `${fmt(a)} → ${fmt(b)}` });
      }
      for (const key of Object.keys({ ...now, ...was })) {
        if (key !== 'stats' && !same(now[key], was[key])) out.push({ file: 'monsters', href: link('monsters', id), what: `${name}: ${key}`, detail: 'changed' });
      }
    }
  }
  if (db.dialogue.committed) {
    const d = dialogue();
    const db0 = base('dialogue');
    for (const id of new Set([...Object.keys(d), ...Object.keys(db0)])) {
      const now = d[id];
      const was = db0[id];
      if (same(now, was)) continue;
      const fields = !now || !was ? [now ? 'new' : 'removed'] : Object.keys({ ...now, ...was }).filter((k) => !same(now[k], was[k]));
      out.push({ file: 'dialogue', href: link('dialogue', null, { id }), what: `${(now ?? was).speaker}: ${id}`, detail: fields.join(', ') });
    }
  }
  if (db.characters.committed) {
    const c = characters();
    const cb = base('characters');
    for (const name of new Set([...Object.keys(c), ...Object.keys(cb)])) {
      const now = c[name];
      const was = cb[name];
      if (same(now, was)) continue;
      const fields = !now || !was ? [now ? 'new' : 'removed'] : Object.keys({ ...now, ...was }).filter((k) => !same(now[k], was[k]));
      out.push({ file: 'characters', href: link('characters', name), what: name, detail: fields.join(', ') });
    }
  }
  return out;
}

function changesView(_, side, content) {
  put(side, h('div.side-title', null, 'Changes'), h('p.hint', null, 'Everything that’s different from the last commit, saved or not. To put your changes on the website, ask Claude to commit and deploy them.'));
  const changes = listChanges();
  const groups = groupBy(changes, (c) => ({ monsters: 'Monsters', dialogue: 'Dialogue', characters: 'Characters' })[c.file]);
  put(content,
    h('div.page-head', null, h('h1', null, 'Changes since the last commit'), h('p.lede', null, changes.length
          ? `${changes.length} changes. Unsaved ones are in the count by the Save button too.`
          : FILES.some((n) => !db[n].committed)
            ? 'The database hasn\u2019t been committed to git yet, so there\u2019s nothing to compare with.'
            : 'Nothing has changed since the last commit.')),
    [...groups].map(([title, list]) => h('section.panel', null, h('h2', null, title), h('ul.changes', null, list.map((c) => h('li', null, h('a', { href: c.href }, c.what), h('span.detail', null, c.detail)))))),
  );
}

// ---------------------------------------------------------------- start

load()
  .then(renderAll)
  .catch((error) => {
    put(root,
      h(
        'div.fatal',
        null,
        h('h1', null, 'The editor couldn’t load the database'),
        h('p', null, String(error.message ?? error)),
        h('p', null, 'The editor only works while the game runs locally: start it with ', h('code', null, 'npm run dev'), ' and open /editor.html.'),
      ),
    );
  });
