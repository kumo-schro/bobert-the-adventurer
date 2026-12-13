import { test, expect, openGame } from './helpers.js';

test('the escort keeps formation to the plaza, with one surface per paving stone', async ({page}) => {
  await openGame(page);
  const result = await page.evaluate(() => {
    const {test:t, village, intro} = game;
    const stones = new Set(village.paving.items.map(b => b.x + ',' + b.z));
    const overlap = village.floor.items.some(b => stones.has(b.x + ',' + b.z));
    intro.queue();
    t.step(.2);
    let closest = Infinity, jump = 0, previous = null;
    const arrived = t.step(60, () => {
      if (game.dialog.isOpen && intro.phase === 'court') t.closeDialog();
      if (intro.phase !== 'march' && intro.phase !== 'arrive') return false;
      const [left,right] = intro.soldiers.map(s => s.root.position);
      closest = Math.min(closest, left.distanceTo(right));
      if (previous) jump = Math.max(jump,previous.distanceTo(left));
      previous = left.clone();
      return intro.phase === 'arrive';
    });
    return { arrived, closest, jump, overlap };
  });
  expect.soft(result.overlap).toBe(false);
  expect(result.arrived).toBe(true);
  expect.soft(result.closest).toBeGreaterThan(2);
  expect(result.jump).toBeLessThan(.3);
});

test('swimmers surface before the beach and eels turn back into open water', async ({page}) => {
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { Eel } = await import('/src/entities/Eel.js');
    const {test:t, player:p, terrain} = game;
    const z = 0;
    let x = -100;
    while (terrain.isInside(x,z)) x -= .25;
    t.teleport(x - 10,z);
    t.step(.8);
    p.godMode = true;
    const eel = t.spawn(Eel,{at:{x:x-7,z}});
    let safe = true, tailJump = 0;
    const tail = eel.segments.at(-1).position;
    t.step(.1);
    let last = tail.x;
    t.watchers.add(() => {
      if (game.isWalkable(eel.object3d.position.x,eel.object3d.position.z,-3)) safe = false;
      tailJump = Math.max(tailJump,Math.abs(tail.x-last));
      last = tail.x;
    });
    t.walkTo(x-1,z,{within:.2});
    t.step(5);
    const surfaced = p.object3d.position.y;

    const steps = [];
    let y = surfaced;
    t.watchers.add(() => {
      steps.push(Math.abs(p.object3d.position.y - y));
      y = p.object3d.position.y;
    });
    t.walkTo(x+3,z,{within:.5});
    return {surfaced, safe, tailJump, jump: Math.max(...steps), dry: !p.swimming};
  });
  expect.soft(result.tailJump).toBeLessThan(.1);
  expect.soft(result.safe).toBe(true);
  expect.soft(result.surfaced).toBeGreaterThan(-1);
  expect.soft(result.jump).toBeLessThan(.5);
  expect(result.dry).toBe(true);
});
