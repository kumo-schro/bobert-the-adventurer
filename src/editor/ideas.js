// The Ideas tab: the owner's list of what they'd like next (ideas.json at the top of the project).
// Type ideas any time, even while Claude is busy with something else: each one is saved the moment
// it's added or changed, one small change at a time (scripts/ideas.mjs), so the editor and Claude
// never overwrite each other. When Claude builds them it marks them done, with a note.

import { h, put, growingText } from './dom.js';

const SECTIONS = [
  ['question', 'Claude has a question', 'Answer it, and the idea goes back on the list.'],
  ['new', 'Waiting to be built', 'Tell Claude “build the ideas” when you’re ready.'],
  ['building', 'Claude is building these', ''],
  ['later', 'Later', 'Parked for now: Claude leaves these alone.'],
  ['done', 'Done', ''],
];
const DONE_SHOWN = 12;

let ideas = null; // what's on disk, from the dev server
let draft = '';
let replies = {}; // id -> answer being typed
let showAllDone = false;
let problem = '';
const typing = new Map(); // id -> text typed but not saved yet
const timers = new Map();
let mounted = null; // { side, content } while the Ideas tab is showing
let countChanged = () => {};

export const waitingCount = () => (ideas ?? []).filter((i) => i.status === 'new' || i.status === 'question').length;

async function fetchIdeas() {
  const res = await fetch('/__ideas');
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? res.statusText);
  return (await res.json()).ideas;
}

/** Load the ideas, and keep them up to date when the file changes (Claude marked one done...). */
export async function startIdeas(onCount) {
  countChanged = onCount;
  ideas = await fetchIdeas().catch((error) => {
    problem = `Couldn't load the ideas: ${error.message}`;
    return [];
  });
  import.meta.hot?.on('ideas:changed', async () => {
    const fresh = await fetchIdeas().catch(() => null);
    if (!fresh) return;
    ideas = fresh;
    redraw();
  });
  window.addEventListener('beforeunload', flushAll);
}

async function send(op) {
  try {
    const res = await fetch('/__ideas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(op) });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? res.statusText);
    ideas = body.ideas;
    problem = '';
    return body.result;
  } catch (error) {
    problem = `Couldn't save: ${error.message}. Is the game still running (npm run dev)?`;
    return null;
  } finally {
    redraw();
  }
}

// Rewording an idea saves a moment after you stop typing.
function typed(id, text) {
  typing.set(id, text);
  clearTimeout(timers.get(id));
  timers.set(id, setTimeout(() => flush(id), 600));
}

async function flush(id) {
  clearTimeout(timers.get(id));
  timers.delete(id);
  if (!typing.has(id)) return;
  const text = typing.get(id);
  await send({ op: 'edit', id, text });
  if (typing.get(id) === text) typing.delete(id);
}

function flushAll() {
  for (const [id, text] of typing) navigator.sendBeacon('/__ideas', JSON.stringify({ op: 'edit', id, text }));
  typing.clear();
}

async function add() {
  const text = draft.trim();
  if (!text) return;
  draft = '';
  const idea = await send({ op: 'add', text });
  if (!idea) draft = text; // (not saved: keep it in the box)
  redraw();
  mounted?.content.querySelector('[data-key="draft"]')?.focus();
}

async function remove(idea) {
  if (idea.text.trim() && !confirm(`Delete this idea?\n\n${idea.text}`)) return;
  typing.delete(idea.id);
  await send({ op: 'delete', id: idea.id });
}

// ---------------------------------------------------------------- drawing

/** Draw again, keeping the cursor where it was (ideas can change while you type). */
function redraw() {
  countChanged();
  if (!mounted) return;
  if (!mounted.content.isConnected || !location.hash.startsWith('#/ideas')) {
    mounted = null;
    return;
  }
  const active = document.activeElement;
  const key = mounted.content.contains(active) ? active.dataset.key : null;
  const selection = key && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const scroll = mounted.content.scrollTop;
  draw();
  mounted.content.scrollTop = scroll;
  const again = key && mounted.content.querySelector(`[data-key="${key}"]`);
  if (again) {
    again.focus();
    if (selection) again.setSelectionRange(...selection);
  }
}

export function ideasView(_, side, content) {
  mounted = { side, content };
  draw();
}

function draw() {
  const { side, content } = mounted;
  const all = ideas ?? [];
  const by = (status) => all.filter((i) => i.status === status);

  put(side,
    h('div.side-title', null, 'Ideas'),
    h('p.hint', null, 'Write down anything you’d like next, whenever you think of it, even while Claude is busy with something else. Every idea is saved the moment you add it.'),
    h('p.hint', null, 'When you’re ready, tell Claude “build the ideas”. Claude builds them, then moves them to Done with a note on what changed.'),
    h('div.side-group', null,
      SECTIONS.map(([status, title]) => {
        const n = by(status).length;
        return n ? h('a.side-link', { href: `#/ideas`, onclick: (e) => (e.preventDefault(), content.querySelector(`#ideas-${status}`)?.scrollIntoView({ behavior: 'smooth' })) }, h('span', null, title), h('span.n', null, n)) : null;
      }),
    ),
  );

  put(content,
    h('div.page-head', null, h('h1', null, 'Ideas'), h('p.lede', null, 'Your list of what to build next. It replaces typing into theme.md.')),
    problem ? h('div.banner', null, h('span', null, problem)) : null,
    h('section.panel.new-idea', null,
      growingText(draft, (value) => (draft = value), {
        placeholder: 'What would you like next? Press Enter to add it (Shift+Enter for a new line).',
        dataset: { key: 'draft' },
        onkeydown: (event) => {
          if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
            event.preventDefault();
            add();
          }
        },
      }),
      h('div.new-idea-actions', null, h('button.primary', { onclick: add }, 'Add idea')),
    ),
    SECTIONS.map(([status, title, hint]) => section(status, title, hint, by(status))),
    all.length ? null : h('p.empty', null, 'No ideas yet. Type one above!'),
  );
}

function section(status, title, hint, list) {
  if (!list.length) return null;
  let shown = list;
  let more = null;
  if (status === 'done') {
    shown = [...list].sort((a, b) => (b.done ?? '').localeCompare(a.done ?? '') || b.id - a.id);
    if (!showAllDone && shown.length > DONE_SHOWN) {
      more = h('button.ghost', { onclick: () => ((showAllDone = true), redraw()) }, `Show all ${shown.length}`);
      shown = shown.slice(0, DONE_SHOWN);
    }
  }
  return h(`section.ideas-section.${status}`, { id: `ideas-${status}` },
    h('h2.group-title', null, title, h('span.count', null, list.length)),
    hint ? h('p.hint', null, hint) : null,
    h('div.ideas', null, shown.map(ideaCard)),
    more,
  );
}

function ideaCard(idea) {
  const text = typing.get(idea.id) ?? idea.text;
  const done = idea.status === 'done';
  const actions = [];
  const button = (label, op, title) => h('button.ghost.small', { onclick: () => send({ id: idea.id, ...op }), title }, label);
  if (idea.status === 'new' || idea.status === 'building') actions.push(button('Later', { op: 'status', status: 'later' }, 'Park it: Claude will leave it alone'));
  if (idea.status === 'later') actions.push(button('Back on the list', { op: 'status', status: 'new' }));
  if (done) actions.push(button('Not quite: build it again', { op: 'status', status: 'new' }, 'Put it back on the list (reword it to say what’s still wrong)'));
  actions.push(h('button.ghost.small.danger', { onclick: () => remove(idea), title: 'Delete this idea' }, 'Delete'));

  return h(`article.idea.${idea.status}`, null,
    h('div.idea-head', null,
      h('span.idea-num', null, `#${idea.id}`),
      h('span.idea-date', null, done && idea.done ? `added ${idea.added}, done ${idea.done}` : `added ${idea.added}`),
      idea.status === 'building' ? h('span.badge.soft', null, 'Claude is on it') : null,
      h('span.spacer'),
      actions,
    ),
    growingText(text, (value) => typed(idea.id, value), { dataset: { key: `idea-${idea.id}` }, onblur: () => flush(idea.id), class: done ? 'quiet' : '' }),
    idea.note && idea.status === 'question' ? h('div.idea-note.ask', null, h('b', null, 'Claude asks: '), idea.note) : null,
    idea.note && idea.status !== 'question' ? h('div.idea-note', null, h('b', null, done ? 'What Claude did: ' : idea.reply ? 'Claude asked: ' : 'Claude’s note: '), idea.note) : null,
    idea.reply && idea.status !== 'question' ? h('div.idea-note.reply', null, h('b', null, 'Your answer: '), idea.reply) : null,
    idea.status === 'question' ? answerBox(idea) : null,
  );
}

function answerBox(idea) {
  const sendAnswer = () => {
    const text = (replies[idea.id] ?? '').trim();
    if (!text) return;
    delete replies[idea.id];
    send({ op: 'reply', id: idea.id, text });
  };
  return h('div.answer', null,
    growingText(replies[idea.id] ?? '', (value) => (replies[idea.id] = value), {
      placeholder: 'Your answer',
      dataset: { key: `reply-${idea.id}` },
      onkeydown: (event) => {
        if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
          event.preventDefault();
          sendAnswer();
        }
      },
    }),
    h('button.primary.small', { onclick: sendAnswer }, 'Send answer'),
  );
}
