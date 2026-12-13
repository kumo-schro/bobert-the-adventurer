// The story can be played: four "acts", each one game played on from a story checkpoint (see
// src/checkpoints.js). At each checkpoint along the way: it starts cleanly and there's somewhere to
// go; where a big chapter starts, it's played through to the end (fights with the real attack
// keys; long trips are a hop to a few metres away, then walking: see game.test.playQuest). In
// between chapters, the next checkpoint fast-forwards the story the way the debug menu does.
import { test, expect, openGame } from './helpers.js';

// Where a big chapter starts: its quest (game.quests.<quest>, or a quest log line), who to talk
// to first (if it doesn't start by itself), and how to fight. Monsters can't hurt Bobert, except in
// a `fair` chapter: the first boss, which a new player has to be able to beat just swinging away.
const CHAPTERS = {
  start: { name: "the merchant's quest: the Gelationus Slime", quest: 'main', fair: true },
  'crystal-quest': { name: 'the mystery crystal on the tower', quest: 'crystal' },
  kraken: { name: "Keegan's quest: the Kraken's key, then Charibdis", quest: 'keegan' },
  jungle: { name: 'the giant fly traps in the jungle', quest: 'jungle' },
  oak: { name: "Master Oak's duel", quest: 'oak', talkFirst: 'Master Oak' },
  vine: { name: 'the Viniac', quest: 'vine' },
  thomage: { name: 'Thomage, in the dream', quest: 'thomage' },
  jackson: { name: "Master Jackson's duel (a spin attack)", quest: 'jacksonDuel', talkFirst: 'Master Jackson', attack: 'spin' },
  velizar: { name: 'Velizar the dragon', quest: 'velizar' },
  deep: { name: 'the Deep', quest: 'deep' },
  tulane: { name: 'King Stuart', quest: 'king', talkFirst: 'King Stuart' },
  isle: { name: 'Amberfall: choosing a path at the Hall', line: 'isle' },
};

// Each act: a class, and the checkpoints it goes through. (A checkpoint a chapter has already
// played through, like the ones in the middle of Keegan's quest, is left out.)
const ACTS = [
  { cls: 'warrior', checkpoints: ['start', 'merchant-done', 'geared-up', 'crystal-quest', 'crystal-done', 'keegan', 'kraken', 'charibdis-done'] },
  { cls: 'mage', checkpoints: ['jungle', 'boat', 'oak', 'sky-strike', 'vine', 'dream', 'dream-powers', 'thomage'] },
  { cls: 'monk', checkpoints: ['jackson', 'fire-island', 'velizar', 'deep', 'tulane', 'winston'] },
  { cls: 'warrior', checkpoints: ['spring', 'summer', 'isle', 'dungeons', 'fair', 'frost'] },
];

// Checkpoints that aren't in an act: the intro (start.spec.js), and ones a chapter plays through.
// The Aurora practice shortcut has its own combat check in moves.spec.js.
const LEFT_OUT = ['prophecy', 'aurora', 'intro', 'merchant-quest', 'slime-fight', 'tower-top', 'charibdis-gate', 'charibdis'];

ACTS.forEach((act, n) => {
  test(`act ${n + 1} (${act.cls}): ${act.checkpoints[0]} to ${act.checkpoints.at(-1)}`, async ({ page }) => {
    test.setTimeout(240_000);
    await openGame(page, { checkpoint: act.checkpoints[0], cls: act.cls });
    if (n === 0) {
      // Every checkpoint is in an act (or left out on purpose).
      const ids = await page.evaluate(async () => (await import('/src/checkpoints.js')).CHECKPOINTS.map((c) => c.id));
      const played = ACTS.flatMap((a) => a.checkpoints);
      expect(ids.filter((id) => !played.includes(id) && !LEFT_OUT.includes(id)), 'checkpoints no act plays').toEqual([]);
      expect([...played, ...LEFT_OUT].filter((id) => !ids.includes(id)), 'checkpoints that are gone').toEqual([]);
    }
    await page.evaluate(() => (game.player.godMode = true)); // (this checks the story works, not how hard the fights are)
    for (const [i, id] of act.checkpoints.entries()) {
      const chapter = CHAPTERS[id];
      const r = await page.evaluate(async ([id, fastForward]) => {
        const t = game.test;
        if (fastForward) {
          const { CHECKPOINTS } = await import('/src/checkpoints.js');
          const checkpoint = CHECKPOINTS.find((c) => c.id === id);
          checkpoint.setup(game);
          checkpoint.place(game);
        }
        t.step(3);
        t.closeMenus();
        t.step(1);
        t.render();
        const p = game.player;
        return { next: t.whatNext(), menu: t.openMenu(), dead: p.dead, off: t.offGround().filter((o) => o.what === 'player'), broken: t.brokenPositions() };
      }, [id, i > 0]);
      const at = `at checkpoint ${id}`;
      expect(r.menu, at).toBe(null);
      expect(r.dead, at).toBe(false);
      expect(r.off, at).toEqual([]);
      expect(r.broken, at).toEqual([]);
      expect(r.next.lines.length + r.next.offers.length, `${at}: nothing to do!`).toBeGreaterThan(0);
      for (const line of r.next.lines) expect(line.target, `${at}: "${line.objective}" has no arrow`).toBe(true);
      if (id === 'crystal-done') {
        const route = await page.evaluate(() => {
          const t = game.test;
          const finn = game.quests.crystal.giver;
          t.hopNear(finn.object3d.position);
          const heard = t.talkTo(finn);
          t.closeDialog();
          return { heard, directions: game.quests.crystal.text.complete };
        });
        expect(route.heard, 'Finn points to the next step while the jungle trip is locked').toEqual(route.directions);
      }
      if (!chapter) continue;

      // Play the chapter through.
      const played = await page.evaluate((ch) => {
        const t = game.test;
        const quest = ch.line ?? game.quests[ch.quest];
        const p = game.player;
        if (ch.fair) p.godMode = false;
        let knockedOut = false;
        const watch = () => (knockedOut ||= p.dead);
        t.watchers.add(watch);
        const result = t.playQuest(quest, { talkFirst: ch.talkFirst && t.find(ch.talkFirst), attack: ch.attack });
        t.watchers.delete(watch);
        p.godMode = true;
        result.knockedOut = knockedOut;
        t.step(2);
        t.closeMenus();
        t.render();
        return { ...result, menu: t.openMenu(), broken: t.brokenPositions(), next: t.whatNext() };
      }, chapter);
      const during = `playing ${chapter.name}`;
      expect(played.done, `${during}:\n${played.steps.join('\n')}`).toBe(true);
      expect(played.knockedOut, `${during}: knocked out`).toBe(false);
      expect(played.menu, during).toBe(null);
      expect(played.broken, during).toEqual([]);
      expect(played.detours, `${during}: the arrow pointed the way, but nothing there took you on:\n${played.steps.join('\n')}`).toEqual([]);
      // Then there's something to do next, with an arrow (before the next checkpoint sets anything up).
      expect(played.next.lines.length + played.next.offers.length, `after ${chapter.name}: nothing to do!`).toBeGreaterThan(0);
      for (const line of played.next.lines) expect(line.target, `after ${chapter.name}: "${line.objective}" has no arrow`).toBe(true);
    }
  });
});

test('Amberfall: Bram asks you to stop the Amber Colossus straight away', async ({ page }) => {
  test.setTimeout(120_000);
  await openGame(page, { checkpoint: 'isle', cls: 'warrior' });
  const r = await page.evaluate(() => {
    const t = game.test;
    game.player.godMode = true; // (this checks the quest is there, not how hard the fight is)
    t.closeMenus();
    const bram = t.find('Bram');
    const colossus = bram.quests.find((q) => q.id === 'colossus');
    const out = { markerBefore: bram.quest?.marker, offered: bram.quest?.id };
    const played = t.playQuest(colossus, { talkFirst: bram });
    out.done = played.done;
    out.steps = played.steps;
    out.next = bram.quest?.id;
    out.markerAfter = bram.quest?.marker;
    return out;
  });
  expect(r.offered, 'his first quest').toBe('colossus');
  expect(r.markerBefore).toBe('!');
  expect(r.done, r.steps.join('\n')).toBe(true);
  expect(r.next, 'then the acorns').toBe('goldenAcorns');
  expect(r.markerAfter).toBe('!');
});
