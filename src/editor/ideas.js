// Local ideas live in ideas.json. The website has its own list and a private
// inbox for unreviewed submissions. Only the owner can open this tab.
import { request } from './access.js';
import { h, put, growingText } from './dom.js';

const SECTIONS = [
  ['pending', 'Anonymous ideas to review', 'Approve to add an idea to the waiting list. Reject to remove it.'],
  ['question', 'Claude has a question', 'Answer it, and the idea goes back on the list.'],
  ['new', 'Waiting to be built', 'Tell Claude “build the ideas” when you’re ready.'],
  ['building', 'Claude is building these', ''],
  ['later', 'Later', 'Parked for now: Claude leaves these alone.'],
  ['done', 'Done', ''],
];
const DONE_SHOWN = 12;

let ideas = null;
// Each request returns a full snapshot. Keep reads and writes in order even
// when a second edit, a focus event or a file notification arrives mid-save.
let queue = Promise.resolve();
function enqueue(task) {
  queue = queue.then(task, task);
  return queue;
}
let draft = '';
// Feedback is an editable draft. Preserve anything the owner already typed.
export function draftIdea(message) {
  draft = draft ? draft + '\n\n' + message : message;
  location.hash = '#/ideas';
}
let replies = {}; // id -> answer being typed
let showAllDone = false;
let problem = '';
const typing = new Map(); // id -> text typed but not saved yet
const timers = new Map();
let mounted = null; // { side, content } while the Ideas tab is showing
let countChanged = () => {};

export const waitingCount = () => (ideas ?? []).filter((i) => i.status === 'pending' || i.status === 'new' || i.status === 'question').length;

async function fetchIdeas() {
  const res = await request('ideas');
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
  if (import.meta.env.PROD) window.addEventListener('focus', refresh);
  import.meta.hot?.on('ideas:changed', refresh);
  window.addEventListener('beforeunload', flushAll);
}

function refresh() {
  return enqueue(reloadIdeas);
}

async function reloadIdeas() {
  try {
    ideas = await fetchIdeas();
    problem = '';
  } catch (error) {
    problem = error.message;
  }
  redraw();
}

function send(op) {
  return enqueue(() => post(op));
}

async function post(op) {
  try {
    const res = await request('ideas', { method: 'POST', body: op });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error ?? res.statusText);
    ideas = body.ideas;
    problem = '';
    return body.result;
  } catch (error) {
    problem = `Couldn't save: ${error.message}`;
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
  await enqueue(async () => {
    if (typing.get(id) !== text) return;
    const saved = await post({ op: 'edit', id, text });
    if (saved && typing.get(id) === text) typing.delete(id);
  });
}

export async function finishIdeas() {
  await Promise.all([...typing.keys()].map(flush));
  await queue;
  return !typing.size;
}

function flushAll() {
  for (const [id, text] of typing) request('ideas', { method: 'POST', body: { op: 'edit', id, text }, keepalive: true });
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
    h('div.page-head', null, h('h1', null, 'Ideas'), h('p.lede', null, import.meta.env.PROD ? 'Only ideas you write or approve go on the build list.' : 'Your list of what to build next.'),
      import.meta.env.PROD ? h('button.ghost.small', { onclick: refresh }, 'Refresh ideas') : null),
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
  if (idea.status === 'pending') {
    return h('article.idea.pending', null,
      h('div.idea-head', null,
        h('span.badge.soft', null, 'Anonymous'), h('span.idea-date', null, idea.added), h('span.spacer'),
        h('button.ghost.small.danger', { onclick: () => send({ op: 'reject', id: idea.id }) }, 'Reject'),
        h('button.primary.small', { onclick: () => send({ op: 'approve', id: idea.id }) }, 'Approve')),
      h('p', null, text));
  }
  const actions = [];
  const button = (label, op, title) => h('button.ghost.small', { onclick: () => send({ id: idea.id, ...op }), title }, label);
  if (idea.status === 'new' || idea.status === 'building') actions.push(button('Later', { op: 'status', status: 'later' }, 'Park it: Claude will leave it alone'));
  if (idea.status === 'later') actions.push(button('Back on the list', { op: 'status', status: 'new' }));
  if (done) actions.push(button('Not quite: build it again', { op: 'status', status: 'new' }, 'Put it back on the list (reword it to say what’s still wrong)'));
  actions.push(h('button.ghost.small.danger', { onclick: () => remove(idea), title: 'Delete this idea' }, 'Delete'));

  return h(`article.idea.${idea.status}`, null,
    h('div.idea-head', null,
      h('span.idea-num', null, import.meta.env.PROD ? `#web-${idea.id}` : `#${idea.id}`),
      idea.source === 'anonymous' ? h('span.badge.soft', null, 'Anonymous') : null,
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
