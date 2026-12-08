import { test as base, expect } from '@playwright/test';

/**
 * `test` with a page that fails on any error in the game (an exception, or a console.error),
 * and `openGame(page, ...)` to start it at a story checkpoint, ready to drive with game.test
 * (see src/testing/TestDriver.js).
 */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors = [];
    page.on('pageerror', (e) => errors.push(`${e.message}\n${(e.stack ?? '').split('\n').slice(1, 4).join('\n')}`));
    page.on('console', (m) => {
      if (m.type() === 'error' && !/favicon|Failed to load resource/.test(m.text())) errors.push(`console: ${m.text()}`);
    });
    // Any of the game's own files that doesn't load (a missing model, sound or script).
    const ours = (url) => new URL(url).origin === new URL(page.url() || url).origin && !/favicon/.test(url);
    page.on('response', (r) => r.status() >= 400 && ours(r.url()) && errors.push(`${r.status()} loading ${r.url()}`));
    page.on('requestfailed', (r) => ours(r.url()) && !/ERR_ABORTED/.test(r.failure()?.errorText ?? '') && errors.push(`couldn't load ${r.url()}: ${r.failure()?.errorText}`));
    page.errors = errors;
    await use(page);
    expect(errors, 'errors in the game').toEqual([]);
  },
});
export { expect };

/** The same "random" numbers every run, so a test that fails fails the same way again. */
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

/**
 * Open the game at a story checkpoint (see src/checkpoints.js) as `cls`, with time stopped:
 * it only moves when the test calls game.test.step(). Returns once the world is built.
 */
export async function openGame(page, { checkpoint = 'start', cls = 'warrior', seed = 1, query = '' } = {}) {
  await page.addInitScript(seedRandom, seed);
  await page.goto(`/?checkpoint=${checkpoint}&class=${cls}&test${query}`);
  await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
  await page.evaluate(() => game.test.step(0.1));
}

/** (In the page) what the player would notice about their game: see src/testing/describeSave.js. */
async function describe() {
  const { describeSave } = await import('/src/testing/describeSave.js');
  return describeSave(game);
}

/**
 * Save the game the way a save crystal does, load it again (the page reloads, as it does when
 * you load a game), and return what the save held before and what the game holds after. Also
 * checks the player would notice nothing different (their weapon, quests, gear...), which
 * catches something the save forgot altogether.
 */
export async function saveAndLoad(page) {
  const { before, seen } = await page.evaluate(async (describe) => {
    const { saveGame, loadSave } = await import('/src/saves.js');
    const snapshot = JSON.parse(JSON.stringify(game.test.snapshot()));
    const seen = await new Function(`return (${describe})`)()();
    // Fights that start again when you load (duels, bosses mid-fight) go back to the start.
    for (const q of game.entities.flatMap((e) => e.quests ?? [])) {
      if (q.restartsWhenLoaded && q.stage === 'active') {
        snapshot.quests[q.id] = { stage: 'offer' };
        seen.questsActive = seen.questsActive.filter((line) => !line.startsWith(`${q.id}:`));
      }
    }
    const save = saveGame(game, 'Test adventure');
    setTimeout(() => loadSave(save.id));
    return { before: snapshot, seen };
  }, describe.toString());
  await page.waitForURL(/\?test$/);
  await page.waitForFunction(() => window.game?.test, null, { timeout: 60_000 });
  const { after, seenAfter } = await page.evaluate(async (describe) => {
    game.test.step(0.1);
    return { after: JSON.parse(JSON.stringify(game.test.snapshot())), seenAfter: await new Function(`return (${describe})`)()() };
  }, describe.toString());
  expect(differences(seen, seenAfter), 'what the player sees changed after loading').toEqual([]);
  return { before, after };
}

/** The differences between two snapshots: [path, before, after], numbers within `tolerance` count as the same. */
export function differences(a, b, { tolerance = 0.1, ignore = [] } = {}, path = '') {
  if (ignore.includes(path)) return [];
  if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) <= tolerance ? [] : [[path, a, b]];
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) => differences(a[k], b[k], { tolerance, ignore }, path ? `${path}.${k}` : k));
  }
  return a === b ? [] : [[path, a, b]];
}
