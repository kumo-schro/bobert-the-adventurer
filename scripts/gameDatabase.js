// The dev server's side of the game database editor (/editor.html). Only runs with `npm run dev`.
//
//   GET /__db              every database file: what's on disk now, and what's in the last git commit
//   PUT /__db/<file>       save one file. The body is { data, base }: `base` is the version the editor
//                          started from; if the file has changed on disk since (someone else saved,
//                          or Claude edited it), nothing is written and the answer is 409.
//
// Saving writes the JSON file, Vite notices, and the running game copies the new values in (see
// src/data/db.js). Whenever a file changes on disk, open editors hear about it ('gamedata:changed').
//
// The owner's ideas list (ideas.json, the editor's Ideas tab) isn't game data: each change is one
// small step applied to what's on disk right away (scripts/ideas.mjs), so nobody's ideas get lost.
//
//   GET  /__ideas          { ideas }
//   POST /__ideas          one change, e.g. { op: 'add', text }: answers { result, ideas }

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { readIdeas, change, ideasFile } from './ideas.mjs';

const FILES = ['monsters', 'weapons', 'dialogue', 'characters'];
const DIR = 'src/data';

const format = (data) => JSON.stringify(data, null, 2) + '\n';
const hash = (text) => crypto.createHash('sha1').update(text).digest('hex');

function committed(root, rel) {
  try {
    return JSON.parse(execFileSync('git', ['show', `HEAD:${rel}`], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  } catch {
    return null; // not committed yet (or not a git checkout)
  }
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.setEncoding('utf8');
    req.on('data', (chunk) => (body += chunk));
    req.on('end', () => resolve(body));
    req.on('error', reject);
  });
}

function send(res, status, value) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(value));
}

export function gameDatabase() {
  let root;
  const fileFor = (name) => path.join(root, DIR, `${name}.json`);

  return {
    name: 'game-database',
    apply: 'serve',
    configResolved(config) {
      root = config.root;
    },
    configureServer(server) {
      const changed = (file) => {
        const name = FILES.find((n) => path.resolve(file) === fileFor(n));
        if (name) server.ws.send({ type: 'custom', event: 'gamedata:changed', data: { file: name } });
        if (path.resolve(file) === ideasFile(root)) server.ws.send({ type: 'custom', event: 'ideas:changed', data: {} });
      };
      server.watcher.on('change', changed);
      server.watcher.on('add', changed);
      // ideas.json may not exist yet (or be ignored by the watcher's defaults): watch it anyway.
      server.watcher.add(ideasFile(root));

      server.middlewares.use('/__ideas', async (req, res) => {
        try {
          if (req.method === 'GET') return send(res, 200, readIdeas(ideasFile(root)));
          if (req.method === 'POST') {
            const { result, data } = change(JSON.parse(await readBody(req)), ideasFile(root));
            // (Other open editors hear about it straight away, without waiting for the file watcher.)
            server.ws.send({ type: 'custom', event: 'ideas:changed', data: {} });
            return send(res, 200, { result, ideas: data.ideas });
          }
          send(res, 405, { error: 'Use GET or POST.' });
        } catch (error) {
          send(res, 400, { error: String(error?.message ?? error) });
        }
      });

      server.middlewares.use('/__db', async (req, res) => {
        try {
          const name = decodeURIComponent((req.url ?? '/').split('?')[0].replace(/^\//, ''));
          if (req.method === 'GET' && name === '') {
            const files = {};
            for (const n of FILES) {
              const raw = fs.readFileSync(fileFor(n), 'utf8');
              files[n] = { data: JSON.parse(raw), version: hash(raw), committed: committed(root, `${DIR}/${n}.json`) };
            }
            return send(res, 200, { files });
          }
          if (req.method === 'PUT' && FILES.includes(name)) {
            const { data, base } = JSON.parse(await readBody(req));
            if (!data || typeof data !== 'object' || Array.isArray(data)) return send(res, 400, { error: 'The data must be an object.' });
            const onDisk = fs.readFileSync(fileFor(name), 'utf8');
            if (base !== hash(onDisk)) {
              return send(res, 409, { error: `${name}.json changed on disk since you opened it.`, data: JSON.parse(onDisk), version: hash(onDisk) });
            }
            const text = format(data);
            fs.writeFileSync(fileFor(name), text);
            return send(res, 200, { version: hash(text) });
          }
          send(res, 404, { error: 'Not found' });
        } catch (error) {
          send(res, 500, { error: String(error?.message ?? error) });
        }
      });
    },
  };
}

// In development the editor needs every field. The website only reads dialogue,
// stat values and weapon names. Don't publish the owner's notes or backstories.
export function playerDatabase() {
  return {
    name: 'bobert-player-database',
    apply: 'build',
    enforce: 'pre',
    transform(source, id) {
      const file = id.match(/\/src\/data\/(weapons|monsters|dialogue|characters)\.json$/)?.[1];
      if (!file) return;
      if (file === 'characters') return '{}';
      const data = JSON.parse(source);
      for (const [key, item] of Object.entries(data)) {
        if (file === 'dialogue') data[key] = { text: item.text, lines: item.lines };
        else {
          const stats = {};
          for (const [name, stat] of Object.entries(item.stats)) stats[name] = { value: stat.value };
          data[key] = { name: item.name, stats };
        }
      }
      return JSON.stringify(data);
    },
  };
}
