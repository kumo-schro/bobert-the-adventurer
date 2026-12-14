// One local Playwright run for the areas being changed. Release checks still run every spec.
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';

const areas = {
  smoke: ['simulation', 'v2'],
  input: ['controls', 'laptop'],
  combat: ['abilities', 'moves', 'v2', 'v3-combat'],
  bosses: ['foes', 'frost-monsters', 'v3-encounters'],
  arena: ['arena-pace', 'v3-encore'],
  menus: ['start', 'laptop', 'saves'],
  camps: ['wayfarer', 'v3-camps', 'v3-cascade'],
  travel: ['coast', 'v3-travel', 'v3-sea', 'v3-sail', 'v3-crossings'],
  graphics: ['simulation', 'rendering', 'streaming', 'v3-land'],
  studio: ['editor', 'editor-review', 'editor-boss', 'model-stage', 'practice'],
};
const { values, positionals } = parseArgs({ allowPositionals: true, options: {
  help: { type: 'boolean', short: 'h' },
  list: { type: 'boolean' },
  grep: { type: 'string', short: 'g' },
  port: { type: 'string' },
} });

const specs = readdirSync('tests')
  .filter(file => /^[\w-]+\.spec\.js$/.test(file) && !file.endsWith('live.spec.js'))
  .map(file => file.split('.')[0]);
if (values.help) {
  console.log('npm run test:quick -- [area or spec ...] [-g "title regex"] [--list] [--port N]');
  console.log('Defaults to smoke. --list shows the selected cases without running them.\n');
  for (const [area, names] of Object.entries(areas)) console.log(area.padEnd(12), names.join(' '));
  console.log('\nIndividual specs (also accepts tests/name.spec.js)\n' + specs.sort().join(' '));
  console.log('\nUse npm run check for the full suite including production.');
  process.exit(0);
}

const port = Number(values.port ?? 0);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error('Use a port from 1 to 65535 or omit --port for an available port.');
  process.exit(1);
}

const selected = new Set();
for (const arg of positionals.length ? positionals : ['smoke']) {
  const names = Object.hasOwn(areas, arg) ? areas[arg] : [arg.replace(/^(?:\.\/)?tests\//, '').replace(/\.spec\.js$/, '')];
  for (const name of names) {
    if (!specs.includes(name)) {
      console.error(`Unknown local area or spec "${name}". See npm run test:quick -- --help or use npm run check for production tests.`);
      process.exit(1);
    }
    selected.add(name);
  }
}
console.log('Selected local specs:', [...selected].join(' '));

const temp = mkdtempSync(join(tmpdir(), 'bobert-quick-'));
const nodeOnly = selected.size === 1 && selected.has('simulation');
let server;
try {
  // Keep concurrent runs separate, including the editor's Ideas tab. Import the config
  // directly because Vite's config merge would ignore watch: null over its watch options.
  process.env.IDEAS_FILE = join(temp, 'ideas.json');
  if (!values.list && !nodeOnly) {
    const { createServer } = await import('vite');
    const { default: config } = await import('../vite.config.js');
    server = await createServer({
      ...config, configFile: false, cacheDir: join(temp, 'vite'),
      server: { ...config.server, host: '127.0.0.1', port, strictPort: true, hmr: false, watch: null },
    });
    await server.listen();
  }

  // GAME_URL suppresses Playwright's normal shared-output dev server. Never inherit a
  // deployed URL or enable the fixture writer, even if set in the caller's environment.
  const args = ['test', '--project=game', '--output', join(temp, 'results'), '--workers', nodeOnly ? '1' : '2'];
  if (values.list) args.push('--list');
  if (values.grep !== undefined) args.push('--grep', values.grep);
  for (const name of selected) args.push(`[/\\\\]${name}\\.spec\\.js$`);
  const cli = fileURLToPath(import.meta.resolve('@playwright/test/cli'));
  const child = spawn(process.execPath, [cli, ...args], {
    stdio: 'inherit',
    env: { ...process.env, GAME_URL: server?.resolvedUrls.local[0] ?? 'http://127.0.0.1:0', MAKE_SAVES: '0' },
  });
  // Let Playwright finish shutting down before removing the run's files on Ctrl+C.
  process.once('SIGINT', () => child.kill('SIGINT'));
  const [code] = await once(child, 'exit');
  process.exitCode = code ?? 1;
} finally {
  await server?.close();
  rmSync(temp, { recursive: true, force: true });
}
