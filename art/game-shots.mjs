// Screenshots of the real game from the same views every time, to compare art directions
// (each art/* branch runs this and gets the same eight pictures).
//
//   node art/game-shots.mjs [label] [view...]
//
// Starts its own dev server (on a port of its own, so worktrees don't clash), opens the game with
// the test driver (?test: time only moves when we step it, random numbers are seeded) and the
// real graphics card, and saves art/game-shots/<label>/<view>.jpg at 1600x900 (HUD hidden: it's
// about the graphics).
// label defaults to the git branch name without "art/". Uses the Chromium Playwright installed
// (set CHROME to use another one).
import { chromium } from 'playwright';
import { spawn, execSync } from 'node:child_process';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const branch = execSync('git rev-parse --abbrev-ref HEAD', { cwd: root }).toString().trim();
const [label = branch.replace(/^(art|t3)\//, ''), ...only] = process.argv.slice(2);
const PORT = 6100 + ([...root].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7) % 700);
const out = path.join(root, 'art', 'game-shots', label);

// Each view: the story checkpoint to start from, then what to do in the page (game is window.game).
// The camera rig: yaw = angle round Bobert (his facing + PI = from behind), pitch, distance.
const VIEWS = {
  // The normal gameplay camera at home, in the morning
  village: { checkpoint: 'start', setup: async (game) => game.test.step(1) },
  // Up close and from the front: Bobert, his sword and the blocks around him
  closeup: {
    checkpoint: 'start',
    setup: async (game) => {
      const rig = game.cameraRig;
      rig.yaw = game.player.model.root.rotation.y + 0.5;
      rig.pitch = rig.tilt = 0.18;
      rig.distance = rig.zoom = 4.2;
      game.test.step(0.6);
    },
  },
  // High and far: the whole home island
  wide: {
    checkpoint: 'start',
    setup: async (game) => {
      const rig = game.cameraRig;
      rig.pitch = rig.tilt = 0.75;
      rig.distance = rig.zoom = 45;
      game.test.step(0.6);
    },
  },
  // A slime fight, mid-swing
  fight: {
    checkpoint: 'start',
    setup: async (game) => {
      const { Slime } = await import('/src/entities/Slime.js');
      game.test.spawn(Slime, { distance: 2.6 });
      game.test.step(0.4);
      const rig = game.cameraRig;
      rig.yaw = game.player.model.root.rotation.y + Math.PI + 0.7;
      rig.distance = rig.zoom = 7;
      game.test.press('swing');
      game.test.step(0.12);
    },
  },
  // Sunset at home
  sunset: {
    checkpoint: 'start',
    setup: async (game) => {
      game.dayNight.time = 0.54;
      game.test.step(0.6);
    },
  },
  // Night at home
  night: {
    checkpoint: 'start',
    setup: async (game) => {
      game.dayNight.time = 0.72;
      game.test.step(0.6);
    },
  },
  // Another island: the jungle
  jungle: {
    checkpoint: 'jungle',
    setup: async (game) => {
      const rig = game.cameraRig;
      rig.pitch = rig.tilt = 0.42;
      rig.distance = rig.zoom = 16;
      game.test.step(1);
    },
  },
  // And the fire island, from higher up
  fire: {
    checkpoint: 'fire-island',
    setup: async (game) => {
      const rig = game.cameraRig;
      rig.pitch = rig.tilt = 0.55;
      rig.distance = rig.zoom = 24;
      game.test.step(1);
    },
  },
  // Up in the dream dimension
  dream: {
    checkpoint: 'dream',
    setup: async (game) => {
      const rig = game.cameraRig;
      rig.pitch = rig.tilt = 0.4;
      rig.distance = rig.zoom = 14;
      game.test.step(1);
    },
  },
};

function seedRandom(seed) {
  let a = seed >>> 0;
  Math.random = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const server = spawn('npx', ['vite', '--port', String(PORT), '--strictPort'], { cwd: root, stdio: 'pipe' });
try {
  for (let i = 0; ; i++) {
    try {
      if ((await fetch(`http://localhost:${PORT}/`)).ok) break;
    } catch {}
    if (i > 120) throw new Error('the dev server did not start');
    await new Promise((r) => setTimeout(r, 250));
  }
  await mkdir(out, { recursive: true });
  const browser = await chromium.launch({
    headless: true,
    channel: 'chromium', // real graphics card, not the software renderer
    ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
    args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'],
  });
  let failed = false;
  for (const [name, view] of Object.entries(VIEWS)) {
    if (only.length && !only.includes(name)) continue;
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text()) && errors.push(m.text()));
    await page.addInitScript(seedRandom, 1);
    const start = Date.now();
    try {
      await page.goto(`http://localhost:${PORT}/?checkpoint=${view.checkpoint}&class=warrior&test${process.env.SHOT_QUERY ?? ''}`); // SHOT_QUERY: extra URL parameters
      await page.waitForFunction(() => window.game?.test, null, { timeout: 90_000 });
      await page.evaluate(async (setup) => {
        const game = window.game;
        if (game.reliefReady) await game.reliefReady; // the relief blocks' textures are baked in a worker
        game.test.step(0.1);
        game.test.closeMenus();
        await new Function(`return (${setup})`)()(game);
        // Hide the HUD, menus and toasts: everything but the game's canvas
        const canvas = game.renderer.domElement;
        for (const el of document.querySelectorAll('body *')) {
          if (el !== canvas && !el.contains(canvas)) el.style.visibility = 'hidden';
        }
        // Draw a few frames (anything that builds up over frames, like temporal effects, settles)
        for (let i = 0; i < 4; i++) {
          game.test.render();
          await new Promise(requestAnimationFrame);
        }
      }, view.setup.toString());
      await page.screenshot({ path: path.join(out, `${name}.jpg`), type: 'jpeg', quality: 88 });
      console.log(`${label}/${name}.jpg  ${((Date.now() - start) / 1000).toFixed(1)}s`);
    } catch (e) {
      failed = true;
      console.log(`${name}: FAILED: ${e.message.split('\n')[0]}`);
    }
    if (errors.length) {
      failed = true;
      console.log(errors.slice(0, 6).map((e) => `  error: ${e.slice(0, 300)}`).join('\n'));
    }
    await page.close();
  }
  await browser.close();
  process.exitCode = failed ? 1 : 0;
} finally {
  server.kill();
}
