import { fill } from '../data/db.js';
import { CLASSES } from '../config.js';
import { SCENES } from '../review/scenes.js';
import { h, put } from './dom.js';
import { draftIdea } from './ideas.js';
import { playButton } from './practice.js';
import { modelStage } from './modelStage.js';
import './review.css';

// The remaining grove pieces are body parts displayed on the monster cards.
const scenery = Object.fromEntries(['Orchard', 'Cedar', 'Outcrop', 'Waystone', 'Crystal', 'Meadow', 'Bloom']
  .map(name => [name, { name, area: 'Blender scenery' }]));

const groups = { review: 'Scenes', scenery: 'Scenery', monsters: 'Monsters', weapons: 'Weapons', characters: 'Characters', dialogue: 'Dialogue' };
const notes = new Map(); // unsent notes stay in this unlocked tab only
const options = values => values.map(value => h('option', { value }, value));
function href(file, id) {
  if (file === 'dialogue') return '#/dialogue?id=' + encodeURIComponent(id);
  if (file === 'scenery') return '#/review/art-' + id;
  return '#/' + file + '/' + encodeURIComponent(id);
}

function settings(entry) {
  return Object.entries(entry.stats ?? {}).map(([key, stat]) => key + '=' + stat.value).join(', ');
}

// A small change detector, not a copy of the owner's writing in localStorage.
function fingerprint(value) {
  const json = JSON.stringify(value);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++) hash = Math.imul(hash ^ json.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}

function reviewItem(db, file, id) {
  const scene = file === 'review' && SCENES.find(s => s.id === id);
  const entry = scene || (file === 'scenery' ? scenery : db[file].data)[id];
  const label = scene ? scene.label : file === 'dialogue' ? entry.speaker + ' · ' + id : entry.name || id;
  const key = 'bobert-reviewed-' + fingerprint([file, id]);
  const stamp = () => fingerprint([entry, __REVIEW_VERSIONS__[file],
    scene?.monster && db.monsters.data[scene.monster],
    scene?.character && db.characters.data[scene.character],
    (scene?.monster || file === 'monsters') && db.monsters.data.all.stats.attackSpeed.value,
  ]);
  const status = () => {
    let saved;
    try { saved = JSON.parse(localStorage.getItem(key)); } catch { /* unavailable */ }
    if (!saved) return 'Unreviewed';
    return saved.stamp === stamp() ? saved.status : 'Changed';
  };
  return { entry, label, file, id, key, stamp, status };
}

function reviewTools(item, context) {
  const { key, status, stamp, label, file, id } = item;
  const badge = h('span.review-status');
  const result = h('span.hint', { role: 'status' });
  const fallback = h('textarea', { hidden: true, readOnly: true, 'aria-label': 'Feedback to copy' });
  const note = h('textarea', { rows: 2, value: notes.get(key) || '', placeholder: 'What did you notice?', 'aria-label': 'Review note',
    oninput() { notes.set(key, note.value); result.textContent = ''; fallback.hidden = true; },
  });
  const message = () => {
    const { detail, query = '' } = context();
    return [
      note.value.trim() || 'Review feedback', groups[file] + ' · ' + label + (label.includes(id) ? '' : ' (' + id + ')'),
      detail, location.origin + '/editor.html' + href(file, id) + query,
    ].filter(Boolean).join('\n');
  };
  const refresh = () => {
    badge.textContent = status();
    badge.dataset.status = badge.textContent;
  };
  const mark = verdict => {
    try {
      if (verdict) localStorage.setItem(key, JSON.stringify({ stamp: stamp(), status: verdict }));
      else localStorage.removeItem(key);
      refresh();
    } catch { result.textContent = 'This browser blocked saving your review.'; }
  };
  const copy = async () => {
    const value = message();
    try {
      await navigator.clipboard.writeText(value);
      result.textContent = 'Feedback copied';
    } catch {
      fallback.value = value;
      fallback.hidden = false;
      fallback.select();
      result.textContent = 'Select and copy the feedback below.';
    }
  };
  const box = h('section.review-tools', { dataset: { watch: '' }, onrefresh: refresh },
    h('div.review-row', null, badge,
      h('button.ghost.small', { onclick: () => mark('Reviewed') }, 'Mark reviewed'),
      h('button.ghost.small', { onclick: () => mark('Needs work') }, 'Needs work'),
      h('button.ghost.small', { onclick: () => mark(null) }, 'Clear verdict')),
    h('details', { open: file === 'dialogue' || file === 'review' },
      h('summary', null, 'Give feedback'),
      h('div.review-row', null, ['Too fast', 'Looks odd', 'Love this'].map(text => h('button.ghost.small', {
        onclick() {
          note.value = [note.value.trim(), text].filter(Boolean).join(' · ');
          note.dispatchEvent(new Event('input'));
          note.focus();
        },
      }, text))),
      note,
      h('div.review-row', null,
        h('button.primary.small', { onclick: copy }, 'Copy feedback'),
        h('button.ghost.small', { onclick: () => draftIdea(message()) }, 'Draft idea'), result),
      fallback,
    ),
  );
  refresh();
  return box;
}

export function modelReview(db, file, id, stage) {
  const item = reviewItem(db, file, id);
  const scenes = SCENES.filter(scene => file === 'monsters' ? scene.monster === id : file === 'characters' && scene.character === id);
  return h('div.review-model', null, stage,
    scenes.length > 0 && h('div.review-row', null, scenes.map(s => h('a', { href: href('review', s.id) }, 'Practice · ' + s.label))),
    reviewTools(item, () => {
      const clip = stage?.reviewContext();
      const detail = [
        clip && [clip.action, clip.seconds + ' s', clip.speed + '×', clip.playing ? 'playing' : 'paused'].join(' · '),
        settings(item.entry),
        file === 'monsters' && id !== 'all' && 'attackSpeed=' + db.monsters.data.all.stats.attackSpeed.value,
      ].filter(Boolean).join('\n');
      return { detail, query: clip ? '?' + new URLSearchParams({ action: clip.action, at: clip.seconds, speed: clip.speed }) : '' };
    }));
}

export function previewDialogue(db, id) {
  const item = reviewItem(db, 'dialogue', id);
  const entry = item.entry;
  const pages = entry.lines ?? [entry.text];
  let page = 0;
  const line = h('p.review-speech', { 'aria-live': 'polite' });
  const count = h('span');
  const previous = h('button.ghost', { onclick: () => show(-1) }, 'Previous page');
  const next = h('button.primary', { onclick: () => show(1) }, 'Next page');
  const samples = Object.create(null);
  const fields = h('div.review-row');
  const renderLine = () => line.textContent = fill(pages[page], samples);
  function show(step) {
    page += step;
    count.textContent = 'Page ' + (page + 1) + ' of ' + pages.length;
    const keys = new Set(Array.from(pages[page].matchAll(/\{(\w+)\}/g), match => match[1]));
    put(fields, [...keys].map(key => h('label', null, 'Sample ' + key,
      h('input', { placeholder: '{' + key + '}', value: samples[key] ?? '', oninput(event) {
        if (event.target.value) samples[key] = event.target.value;
        else delete samples[key];
        renderLine();
      } }))));
    renderLine();
    previous.disabled = !page;
    next.disabled = page === pages.length - 1;
  }
  const dialog = h('dialog.review-dialog', { 'aria-label': 'Preview dialogue', onclose: () => dialog.remove() },
    h('div.review-row', null, h('b', null, entry.speaker), h('span.hint', null, entry.place),
      h('button.ghost.small', { onclick: () => dialog.close() }, 'Close preview')),
    line, fields, h('div.review-row', null, previous, count, next),
    reviewTools(item, () => ({ detail: count.textContent + '\n' + line.textContent })),
  );
  show(0);
  document.getElementById('content').append(dialog);
  dialog.showModal();
}

function sceneView(db, side, content, scene) {
  const item = reviewItem(db, 'review', scene.id);
  const cls = h('select', { 'aria-label': 'Practice class' },
    Object.entries(CLASSES).map(([value, def]) => h('option', { value }, def.name)));
  put(side, h('a.side-link', { href: '#/review' }, '← All reviews'), h('div.side-title', null, scene.group),
    SCENES.filter(s => s.group === scene.group).map(s =>
      h('a.side-link', { href: href('review', s.id), class: s === scene ? 'active' : '' }, s.label)));
  put(content, h('div.page-head', null, h('div.eyebrow', null, scene.group), h('h1', null, scene.label), h('p.lede', null, scene.hint)),
    h('section.panel', null,
      h('div.review-row', null, cls, playButton(scene.id, () => cls.value)),
      h('p.hint', null, 'Opens a new tab with your draft stats and words. Story saves stay untouched. Restart from Pause to try another edit.'),
      h('div.review-row', null,
        scene.monster && h('a', { href: href('monsters', scene.monster) }, 'Inspect ' + db.monsters.data[scene.monster].name),
        scene.character && h('a', { href: href('characters', scene.character) }, 'Meet ' + scene.character))),
    reviewTools(item, () => ({ detail: [
      'Practice · ' + cls.value + ' · ' + scene.hint,
      scene.monster && settings(db.monsters.data[scene.monster]),
      scene.monster && 'attackSpeed=' + db.monsters.data.all.stats.attackSpeed.value,
    ].filter(Boolean).join('\n') })));
}

export function reviewView(db, { id, params }, side, content) {
  const piece = id?.startsWith('art-') && id.slice(4);
  if (Object.hasOwn(scenery, piece)) {
    put(side, h('a.side-link', { href: '#/review?category=scenery' }, '← All scenery'),
      Object.keys(scenery).map(key => h('a.side-link', { href: href('scenery', key), class: key === piece ? 'active' : '' }, key)));
    const stage = modelStage('scenery', piece, scenery[piece]);
    return put(content, h('div.page-head', null, h('div.eyebrow', null, 'Blender scenery'), h('h1', null, piece)),
      modelReview(db, 'scenery', piece, stage));
  }
  const scene = SCENES.find(s => s.id === id);
  if (scene) return sceneView(db, side, content, scene);
  const list = h('div.review-list');
  const summary = h('p.hint');
  const search = h('input.search', { type: 'search', placeholder: 'Find a scene, name or line…', 'aria-label': 'Search reviews', oninput: render });
  const filter = h('select', { 'aria-label': 'Review status', onchange: render },
    options(['All', 'Unreviewed', 'Needs work', 'Changed', 'Reviewed']));
  const category = h('select', { 'aria-label': 'Review category', onchange: render },
    h('option', { value: '' }, 'All categories'),
    Object.entries(groups).map(([value, name]) => h('option', { value }, name)));
  search.value = params.get('q') || '';
  if (Object.hasOwn(groups, params.get('category'))) category.value = params.get('category');
  if (params.has('status')) filter.value = params.get('status');
  const items = Object.keys(groups).flatMap(file => (file === 'review' ? SCENES.map(s => s.id) : Object.keys(file === 'scenery' ? scenery : db[file].data))
    .map(id => reviewItem(db, file, id)));
  function render() {
    const query = search.value.trim().toLowerCase();
    const matches = items.filter(({ file, entry, status, label, id }) =>
      (!category.value || category.value === file) && (!filter.value || filter.value === 'All' || filter.value === status()) &&
      (!query || [label, id, entry.group, entry.place, entry.area, entry.hint, entry.text, ...(entry.lines ?? [])].join(' ').toLowerCase().includes(query)));
    history.replaceState(null, '', '#/review?' + new URLSearchParams({ q: search.value, category: category.value, status: filter.value }));
    summary.textContent = matches.length + ' of ' + items.length + ' items';
    const pageSize = 80;
    function more(start) {
      const batch = matches.slice(start, start + pageSize);
      list.append(...batch.map(({ file, id, label, entry, status }) => {
        const state = status();
        return h('a.review-item', { href: href(file, id) },
          h('span', null, h('small', null, [groups[file], entry.group || entry.place || entry.area].filter(Boolean).join(' · ')), h('b', null, label)),
          h('span.review-status', { dataset: { status: state } }, state));
      }));
      if (start + batch.length < matches.length) list.append(h('button.ghost', {
        onclick(event) { event.currentTarget.remove(); more(start + batch.length); },
      }, 'Show more'));
    }
    put(list, !matches.length && h('p.empty', null, 'No matching items.'));
    more(0);
  }
  put(side, h('div.side-title', null, 'Review list'), h('div.review-filters', null, search, category, filter, summary),
    h('p.hint', null, 'Verdicts stay in this browser. Changed means the entry or its game code or art has changed since your verdict.'));
  put(content, h('div.page-head', null, h('h1', null, 'Review'), h('p.lede', null,
    'Play a scene, inspect a move or read a conversation. Only you mark it reviewed.'),
    h('div.review-row.review-shortcuts', null, h('a', { href: '#/characters/Bobert' }, 'Inspect Bobert'), h('a', { href: '#/review/ward' }, 'Try Ward’s duel'), h('a', { href: '#/review/rain-lily' }, 'Find the Rain Lily'))), list);
  render();
}
