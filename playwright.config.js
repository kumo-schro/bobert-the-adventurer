import { defineConfig } from '@playwright/test';

// The game's tests (npm test). See tests/README.md.
// Each copy of the game (another agent's worktree...) tests on its own port, so a test run never
// talks to another copy's server by mistake.
const here = import.meta.dirname;
const PORT = 5200 + ([...here].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 700);

export default defineConfig({
  testDir: 'tests',
  timeout: 90_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 6,
  reporter: [['list']],
  use: {
    baseURL: process.env.GAME_URL ?? `http://localhost:${PORT}`,
    viewport: { width: 1024, height: 640 },
    // WebGL without a graphics card.
    launchOptions: { args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] },
  },
  projects: [
    // Everything, against the game running locally (npm run dev).
    { name: 'game', testIgnore: /live\.spec/ },
    // Just the website (no cheats or test hooks there): npm run check:live checks the real site,
    // or a production build with GAME_URL.
    { name: 'live', testMatch: /live\.spec/ },
  ],
  // The game runs locally for the tests (or a production build of it, with LIVE=build).
  webServer: process.env.GAME_URL
    ? undefined
    : process.env.LIVE === 'build'
      ? { command: `npx vite preview --port ${PORT} --strictPort`, port: PORT, reuseExistingServer: false, timeout: 60_000 }
      : // (the editor's ideas go to a file of their own while testing, not the owner's ideas.json)
        { command: `npx vite --port ${PORT} --strictPort`, env: { IDEAS_FILE: 'test-results/ideas.json' }, port: PORT, reuseExistingServer: false, timeout: 60_000 },
});
