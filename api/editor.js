// The only public operations are loading game values and submitting plain text.
// All other requests require the owner password, including reads and moderation.
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { editorStore, update } from '../server/editorStore.js';
import { editorFiles, playerEdits, release, saveFile } from '../server/editorDatabase.js';
import { changeOnlineIdea, onlineIdeas, submitIdea } from '../server/ideas.js';

const digest = (value) => createHash('sha256').update(value).digest();

export function editorHandler(store, password) {
  // Bound repeated guesses on each warm instance without writing failed logins
  // to storage. The production password itself is a random 144-bit secret.
  const failures = new Map();
  return async (req, res) => {
    res.setHeader('Cache-Control', 'private, no-store');
    const { view, file } = req.query;
    const send = (status, body) => res.status(status).json(body);
    const fail = (status, error) => send(status, { error });
    try {
      if (!password) return fail(503, 'Online editing is unavailable.');
      if (view === 'game' && req.method === 'GET') {
        return send(200, playerEdits((await store.read('database')).data));
      }
      const submitting = view === 'submit' && req.method === 'POST';
      const ip = req.headers['x-vercel-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown';
      if (!submitting) {
        if (!req.headers.authorization) return fail(401, 'Enter the editor password.');
        const now = Date.now();
        const attempts = failures.get(ip);
        if (attempts?.until > now && attempts.count >= 8) return fail(429, 'Too many attempts. Try again in a minute.');
        if (!timingSafeEqual(digest(req.headers.authorization), digest(`Bearer ${password}`))) {
          if (attempts?.until > now) attempts.count++;
          else {
            if (failures.size >= 1024) failures.delete(failures.keys().next().value);
            failures.set(ip, { count: 1, until: now + 60_000 });
          }
          return fail(401, 'Incorrect editor password.');
        }
        failures.delete(ip);
      }
      if (req.method === 'GET') {
        if (view === 'db') return send(200, { files: editorFiles((await store.read('database')).data) });
        if (view === 'ideas') return send(200, { ideas: onlineIdeas((await store.read('ideas')).data) });
        return fail(404, 'Unknown view.');
      }
      if (req.headers['content-type']?.split(';')[0] !== 'application/json') return fail(415, 'Send JSON.');
      const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
      if (!body || typeof body !== 'object' || Array.isArray(body)) return fail(400, 'Invalid request.');
      if (submitting) {
        const text = typeof body.text === 'string' && body.text.trim();
        if (!text || text.length > 1000) return fail(400, 'Write an idea in 1 to 1,000 characters.');
        const sender = createHmac('sha256', password).update(ip).digest('hex');
        const response = await update(store, 'ideas', data => {
          const error = submitIdea(data, text, sender);
          return error ? { status: 429, body: { error } } : { status: 201, body: { ok: true } };
        });
        return send(response.status, response.body);
      }
      if (view === 'ideas' && req.method === 'POST') {
        const response = await update(store, 'ideas', data => {
          try {
            const result = changeOnlineIdea(data, body);
            return { result, ideas: onlineIdeas(data) };
          } catch (error) {
            throw new TypeError(error.message);
          }
        });
        return send(200, response);
      }
      if (view === 'db' && req.method === 'PUT' && typeof file === 'string' && Object.hasOwn(release, file)) {
        if (!body.data || typeof body.data !== 'object' || Array.isArray(body.data)) return fail(400, 'Invalid database.');
        const response = await update(store, 'database', data => saveFile(data, file, body));
        return send(response.status, response.body);
      }
      return fail(405, 'Unsupported operation.');
    } catch (error) {
      if (error instanceof SyntaxError || error instanceof TypeError) return fail(400, 'Invalid change. Refresh and try again.');
      console.error('Editor storage failure', error.name);
      return fail(503, 'Couldn’t reach the editor storage. Try again.');
    }
  };
}

export default editorHandler(editorStore, process.env.EDITOR_PASSWORD);
