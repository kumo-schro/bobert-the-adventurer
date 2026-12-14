import { defineConfig } from 'vite';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { cleanRecommendation } from './server/recommendations.js';
import { gameDatabase, playerDatabase } from './scripts/gameDatabase.js';

const FILE = 'recommendations.json';
const SCREENSHOTS = 'recommendations';

/**
 * While playing locally (npm run dev), suggestions from the in-game "Suggest a change" tool are
 * saved straight into recommendations.json (screenshots go in recommendations/). On the live
 * site they go to the Vercel function in api/ instead.
 */
function localRecommendations() {
  const readAll = async () => JSON.parse(await readFile(FILE, 'utf8').catch(() => '[]'));
  return {
    name: 'local-recommendations',
    configureServer(server) {
      server.middlewares.use('/api/recommendations', async (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        if (req.method === 'GET') return res.end(JSON.stringify(await readAll(), null, 2));
        if (req.method !== 'POST') {
          res.statusCode = 405;
          return res.end(JSON.stringify({ error: 'Use GET or POST.' }));
        }
        let raw = '';
        for await (const chunk of req) raw += chunk;
        try {
          const { record, screenshot } = cleanRecommendation(JSON.parse(raw));
          if (screenshot) {
            await mkdir(SCREENSHOTS, { recursive: true });
            await writeFile(`${SCREENSHOTS}/${record.screenshot}`, screenshot);
          }
          const all = await readAll();
          all.push({ ...record, source: 'local' });
          await writeFile(FILE, `${JSON.stringify(all, null, 2)}\n`);
          res.end(JSON.stringify({ ok: true, id: record.id }));
        } catch (error) {
          res.statusCode = 400;
          res.end(JSON.stringify({ error: error.message }));
        }
      });
    },
  };
}

// Invalidate local verdicts when the implementation changes. JSON is tracked
// separately per entry, so editing one line doesn't reset the whole checklist.
function reviewVersions() {
  const scripts = dir => readdirSync(dir).filter(f => f.endsWith('.js')).sort().map(f => dir + '/' + f);
  function hash(files) {
    const digest = createHash('sha256');
    for (const path of files) digest.update(path).update(readFileSync(path));
    return digest.digest('hex').slice(0, 16);
  }
  const scenery = ['public/models/v2/world/grove.glb', 'src/models/worldArt.js'];
  const actors = ['public/models/v2/characters/bobert.glb', ...scripts('src/models'), 'src/editor/studioModel.js'];
  const moves = [...actors, ...scenery, ...scripts('src/entities'), 'src/config.js', 'src/editor/bossMoves.js'];
  return {
    scenery: hash(scenery), characters: hash(actors), monsters: hash(moves),
    weapons: hash([...actors, 'src/config.js', 'src/entities/Player.js', 'src/entities/combat.js', 'src/entities/swordMoves.js']),
    review: hash([...moves, ...scripts('src/world'), ...scripts('src/quest'), 'src/main.js', 'src/review/scenes.js', 'src/checkpoints.js']),
  };
}

// Local saves go through gameDatabase. The built editor uses the protected Vercel API.
export default defineConfig({
  define: { __REVIEW_VERSIONS__: JSON.stringify(reviewVersions()) },
  plugins: [localRecommendations(), gameDatabase(), playerDatabase(), {
    // Fetch the live game settings alongside the JS, before db.js needs them.
    name: 'preload-game-settings',
    apply: 'build',
    transformIndexHtml(_html, ctx) {
      if (ctx.path !== '/index.html') return;
      return [{ tag: 'link', attrs: { rel: 'preload', as: 'fetch', href: '/api/editor?view=game', crossorigin: 'anonymous' }, injectTo: 'head-prepend' }];
    },
  }],
  build: {
    chunkSizeWarningLimit: 950,
    rolldownOptions: {
      input: ['index.html', 'editor.html'],
      output: {
        keepNames: true, // the game and the suggestion tool look up entities by class name
        // Keep Three.js cacheable when a quest, line of dialogue or art asset changes.
        codeSplitting: { groups: [{ name: 'three', test: /\/node_modules\/three\// }] },
      },
    },
  },
  // Saving a recommendation writes these files: don't reload the page when that happens.
  server: { watch: { ignored: ['**/recommendations.json', '**/recommendations/**'] } },
});
