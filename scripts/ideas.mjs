#!/usr/bin/env node
// The owner's ideas list (ideas.json): what they'd like next, typed into the editor's Ideas tab
// (/editor.html, with `npm run dev`) whenever they think of something, even while Claude is busy.
//
// Every change goes through change() below: it reads the file, changes one idea and writes it back
// straight away, so the editor and Claude never overwrite each other's ideas. Claude: use the
// command line, never edit ideas.json by hand.
//
//   node scripts/ideas.mjs                      the ideas waiting to be built (and answered questions)
//   node scripts/ideas.mjs all                  every idea, done ones too
//   node scripts/ideas.mjs start <id>           you're building it now
//   node scripts/ideas.mjs done <id> "<what>"   built and checked: say what changed, in plain words
//   node scripts/ideas.mjs ask <id> "<question>"  you need the owner's answer before building it
//   node scripts/ideas.mjs later <id>           park it (the owner asked to wait)

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const STATUSES = ['new', 'question', 'building', 'done', 'later'];

const here = path.dirname(fileURLToPath(import.meta.url));
export const ideasFile = (root = path.join(here, '..')) => path.resolve(root, process.env.IDEAS_FILE ?? 'ideas.json');

const format = (data) => JSON.stringify(data, null, 2) + '\n';
const today = () => new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time

export function readIdeas(file = ideasFile()) {
  try {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(data.ideas) ? data : { ideas: [] };
  } catch (error) {
    if (error.code === 'ENOENT') return { ideas: [] };
    throw error;
  }
}

/**
 * Apply one change to the ideas on disk and write them back. `op` is one of:
 *   { op: 'add', text }                      a new idea (returns it)
 *   { op: 'edit', id, text }                 the owner rewrote it
 *   { op: 'status', id, status, note? }      new / question / building / done / later
 *   { op: 'reply', id, text }                the owner answered Claude's question (back to 'new')
 *   { op: 'delete', id }
 */
export function change(op, file = ideasFile()) {
  const data = readIdeas(file);
  const ideas = data.ideas;
  const find = () => {
    const idea = ideas.find((i) => i.id === Number(op.id));
    if (!idea) throw new Error(`There's no idea ${op.id}.`);
    return idea;
  };
  let result = null;
  if (op.op === 'add') {
    const text = String(op.text ?? '').trim();
    if (!text) throw new Error('An idea needs some words.');
    result = { id: ideas.reduce((n, i) => Math.max(n, i.id), 0) + 1, text, status: 'new', added: today() };
    ideas.push(result);
  } else if (op.op === 'edit') {
    result = find();
    result.text = String(op.text ?? '');
  } else if (op.op === 'status') {
    if (!STATUSES.includes(op.status)) throw new Error(`The status must be one of ${STATUSES.join(', ')}.`);
    result = find();
    result.status = op.status;
    if (op.note !== undefined) {
      if (op.note) result.note = String(op.note);
      else delete result.note;
    }
    if (op.status === 'done') result.done = today();
    else delete result.done;
  } else if (op.op === 'reply') {
    result = find();
    result.reply = String(op.text ?? '');
    if (result.status === 'question') result.status = 'new';
  } else if (op.op === 'delete') {
    result = find();
    ideas.splice(ideas.indexOf(result), 1);
  } else throw new Error(`Unknown change: ${op.op}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, format(data));
  return { result, data };
}

// ---------------------------------------------------------------- command line

function show(idea) {
  const mark = { new: '•', question: '?', building: '…', done: '✓', later: '–' }[idea.status] ?? '•';
  let out = `${mark} ${idea.id}. [${idea.status}] ${idea.text.replace(/\n/g, '\n     ')}`;
  if (idea.note) out += `\n     (${idea.status === 'done' ? 'done' : 'Claude asked'}: ${idea.note})`;
  if (idea.reply) out += `\n     (the owner answered: ${idea.reply})`;
  return out;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [cmd = 'list', id, ...rest] = process.argv.slice(2);
  const note = rest.join(' ');
  try {
    if (cmd === 'list' || cmd === 'all') {
      const { ideas } = readIdeas();
      const open = cmd === 'all' ? ideas : ideas.filter((i) => i.status === 'new' || i.status === 'building');
      console.log(open.length ? open.map(show).join('\n') : 'No ideas waiting.');
      const asked = ideas.filter((i) => i.status === 'question');
      if (cmd === 'list' && asked.length) console.log(`\nWaiting for the owner's answer:\n${asked.map(show).join('\n')}`);
    } else if (['start', 'done', 'ask', 'later', 'reopen'].includes(cmd)) {
      if (!id) throw new Error(`Which idea? node scripts/ideas.mjs ${cmd} <id>`);
      if ((cmd === 'done' || cmd === 'ask') && !note) throw new Error(`Say ${cmd === 'done' ? 'what you built' : 'what you need to know'}, in quotes after the id.`);
      const status = { start: 'building', done: 'done', ask: 'question', later: 'later', reopen: 'new' }[cmd];
      const { result } = change({ op: 'status', id, status, note: cmd === 'done' || cmd === 'ask' ? note : undefined });
      console.log(show(result));
    } else throw new Error(`Unknown command "${cmd}". Try: list, all, start, done, ask, later, reopen.`);
  } catch (error) {
    console.error(`✋ ${error.message}`);
    process.exit(1);
  }
}
