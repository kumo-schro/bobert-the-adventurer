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

import { parseEnv } from 'node:util';
import { applyIdea, changeOnlineIdea } from '../server/ideas.js';
export { STATUSES } from '../server/ideas.js';

const here = path.dirname(fileURLToPath(import.meta.url));
export const ideasFile = (root = path.join(here, '..')) => path.resolve(root, process.env.IDEAS_FILE ?? 'ideas.json');

const format = (data) => JSON.stringify(data, null, 2) + '\n';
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
  const result = applyIdea(data, op);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, format(data));
  return { result, data };
}

// ---------------------------------------------------------------- command line

// Approved online ideas stay online. Use web- IDs so they never collide with
// local ones. A test file or a checkout without Blob access stays local.
async function onlineStore() {
  if (process.env.IDEAS_FILE) return null;
  const env = path.resolve(here, '../.env.local');
  if (!process.env.BLOB_READ_WRITE_TOKEN && fs.existsSync(env)) {
    const token = parseEnv(fs.readFileSync(env, 'utf8')).BLOB_READ_WRITE_TOKEN;
    if (token) process.env.BLOB_READ_WRITE_TOKEN = token;
  }
  if (process.env.BLOB_READ_WRITE_TOKEN) return import('../server/editorStore.js');
  return null;
}

function webIdea(idea) {
  return { ...idea, id: `web-${idea.id}` };
}

function show(idea) {
  const mark = { new: '•', question: '?', building: '…', done: '✓', later: '–' }[idea.status] ?? '•';
  let out = `${mark} ${idea.id}. [${idea.status}${idea.source === 'anonymous' ? ', anonymous' : ''}] ${idea.text.replace(/\n/g, '\n     ')}`;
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
      const online = await onlineStore();
      if (online) {
        try {
          const { data } = await online.editorStore.read('ideas');
          ideas.push(...(data.ideas ?? []).map(webIdea));
        } catch {
          console.error('Couldn’t check online ideas. Showing local ideas only.');
          process.exitCode = 1;
        }
      }
      const open = cmd === 'all' ? ideas : ideas.filter((i) => i.status === 'new' || i.status === 'building');
      console.log(open.length ? open.map(show).join('\n') : 'No ideas waiting.');
      const asked = ideas.filter((i) => i.status === 'question');
      if (cmd === 'list' && asked.length) console.log(`\nWaiting for the owner's answer:\n${asked.map(show).join('\n')}`);
    } else if (['start', 'done', 'ask', 'later', 'reopen'].includes(cmd)) {
      if (!id) throw new Error(`Which idea? node scripts/ideas.mjs ${cmd} <id>`);
      if ((cmd === 'done' || cmd === 'ask') && !note) throw new Error(`Say ${cmd === 'done' ? 'what you built' : 'what you need to know'}, in quotes after the id.`);
      const status = { start: 'building', done: 'done', ask: 'question', later: 'later', reopen: 'new' }[cmd];
      const op = { op: 'status', id, status, note: cmd === 'done' || cmd === 'ask' ? note : undefined };
      if (/^web-\d+$/.test(id)) {
        const online = await onlineStore();
        if (!online) throw new Error('Online ideas need BLOB_READ_WRITE_TOKEN.');
        op.id = Number(id.slice(4));
        const result = await online.update(online.editorStore, 'ideas', data => changeOnlineIdea(data, op));
        console.log(show(webIdea(result)));
      } else console.log(show(change(op).result));
    } else throw new Error(`Unknown command "${cmd}". Try: list, all, start, done, ask, later, reopen.`);
  } catch (error) {
    console.error(`✋ ${error.message}`);
    process.exit(1);
  }
}
