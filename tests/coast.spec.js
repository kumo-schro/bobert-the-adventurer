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

test('shore jumps, a steady camera at the waterline, and wading back to dry land', async ({ page }) => {
  await openGame(page, { checkpoint: 'crystal-quest' });
  const trips = await page.evaluate(async () => {
    const { SEA } = await import('/src/config.js');
    const { test: t, player, camera, cameraRig: rig, dock, towerIsland, jungle, fireIsland } = game;
    const pos = player.object3d.position;
    player.godMode = true;
    const trips = [];
    for (const shore of [dock, towerIsland, jungle, fireIsland]) {
      const z = shore.center?.z ?? dock.z;
      let edge = shore.center?.x ?? dock.end;
      while (shore.isInside(edge, z)) edge += .04;
      rig.pitch = .06;
      t.teleport(edge - 2, z, { facing: Math.PI / 2 });
      t.step(1);
      const before = player.splashes ?? 0;
      t.hold('forward');
      t.step(.5, () => pos.x > edge - 1);
      t.press('jump');
      const last = camera.position.clone();
      let cleared = false, splash, jump = 0;
      const follow = () => {
        jump = Math.max(jump, last.distanceTo(camera.position));
        last.copy(camera.position);
      };
      t.step(5, () => {
        if (pos.x > edge + .3 && pos.y > 1) cleared = true;
        if (player.splashes > before) splash ??= pos.y - SEA.level;
        follow();
        return pos.x > edge + 17;
      });
      t.releaseAll();
      const swam = player.swimming && pos.y < SEA.level - 2;
      // Keep looking out to sea. The camera now reaches the coast first.
      t.hold('back');
      const back = t.step(6, () => {
        follow();
        return pos.x < edge - 1 && player.onGround;
      });
      t.releaseAll();
      trips.push({ cleared, splash, count: player.splashes - before, jump, swam, back });
    }
    return trips;
  });
  for (const trip of trips) {
    expect.soft(trip.cleared, JSON.stringify(trip)).toBe(true);
    expect.soft(Math.abs(trip.splash)).toBeLessThan(.3);
    expect.soft(trip.count).toBe(1);
    expect.soft(trip.swam).toBe(true);
    expect.soft(trip.back).toBe(true);
    expect.soft(trip.jump, JSON.stringify(trip)).toBeLessThan(.6);
  }

  const result = await page.evaluate(async () => {
    const { SEA } = await import('/src/config.js');
    const { test: t, player, terrain, cameraRig: rig, underwater, water } = game;
    const pos = player.object3d.position;
    let x = -100;
    while (terrain.isInside(x, 0)) x -= .04;
    t.teleport(x - 12, 0, { facing: Math.PI / 2 });
    player.godMode = true;
    t.step(1.5);
    // Aim along the waterline, where even the small swell crosses the lens.
    rig.pitch = Math.asin((SEA.level - rig.focus.y) / rig.zoom);
    t.step(2);
    const modes = new Set();
    let frame = 0;
    t.step(8, () => {
      // Big hits shake the view. A wave at the same instant shouldn't
      // flip from open sky to the undersea view for a single frame.
      if (++frame % 15 === 0) rig.shake(.35);
      modes.add(underwater.mode);
    });
    rig.pitch = .05;
    t.step(1);
    const skyline = [game.sky, game.mountains, game.clouds];
    const below = underwater.under && skyline.every(e => !e.object3d.visible);
    t.hold('forward');
    let stride, wading = false, fade = false, ripples = false;
    t.step(5, () => {
      if (pos.x > x - 1.8 && pos.x < x - .8 && pos.y < SEA.level) {
        stride ??= player.walkPhase;
        if (player.walkPhase > stride) wading = true;
      }
      if (water.swimmer.value.z > 0 && water.swimmer.value.z < 1) fade = true;
      if (game.livingLand.tracks.some(s => s.sea && Math.abs(s.y - water.mesh.position.y) < .1)) ripples = true;
      return pos.x > x + 2;
    });
    t.releaseAll();
    t.step(.4);
    const landed = player.onGround && !player.swimming && skyline.every(e => e.object3d.visible);
    t.teleport(x - 1.7, 0);
    t.step(.6);
    t.press('jump');
    t.step(.3);
    return { modes: modes.size, below, wading, fade, ripples, landed, hopped: pos.y > SEA.level };
  });
  expect(result).toEqual({ modes: 1, below: true, wading: true, fade: true, ripples: true, landed: true, hopped: true });
});
