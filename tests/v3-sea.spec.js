import { test, expect, openGame, saveAndLoad } from './helpers.js';

test('a swim from the pier plays the coral organ, speeds up and finishes the song after Continue', async ({ page }) => {
  await openGame(page, { checkpoint: 'crystal-quest', query: '&weather=rain' });
  const start = await page.evaluate(() => {
    const { test: t, seaWays: s, player: p } = game;
    t.closeMenus();
    const route = s.routes[0];
    const open = s.routes.every(r => r.points.every(a => game.boat.canSail(game, a.x, a.z)));
    const speed = () => Math.hypot(p.velocity.x, p.velocity.z);
    t.aimAt(route.points[0].x, route.points[0].z);
    t.hold('forward');
    t.step(.85);
    const normal = speed();
    const coins = p.coins;
    t.step(2, () => !!s.song);
    t.step(1); // clear the shallows beside the dock
    const boosted = speed() > normal;
    t.release('forward');
    t.step(.5);
    const storm = game.weather.precipitation.visible && game.weather.object3d.visible;
    t.press('map');
    t.step(.2);
    const held = game.map.isOpen && s.song?.id === route.id;
    t.press('map');
    t.step(.1);
    return { open, boosted, storm, held, coins, swimming: p.swimming, song: s.song };
  });
  expect(start).toMatchObject({ open: true, boosted: true, storm: true, held: true, swimming: true });
  await saveAndLoad(page);
  const finish = await page.evaluate(() => {
    const { test: t, seaWays: s, player: p } = game;
    const loaded = s.song && { ...s.song };
    const route = s.routes[0];
    for (const point of route.points.slice(1)) t.walkTo(point.x, point.z);
    const coins = p.coins;
    const charted = s.charted.has(route.id);
    t.walkTo(game.dock.end - 1, game.dock.z, { seconds: 16 });
    return { loaded, coins, charted, returned: !p.swimming && s.speed === 1 && !s.song, after: p.coins };
  });
  expect(finish.loaded).toEqual(start.song);
  expect(finish.charted).toBe(true);
  expect(finish.coins).toBeGreaterThan(start.coins);
  expect(finish.after).toBe(finish.coins);
  expect(finish.returned).toBe(true);
});

test('free the ghost ship during rain, with a wrong turn and a save between moorings', async ({ page }) => {
  await openGame(page, { checkpoint: 'boat', query: '&weather=rain' });
  const start = await page.evaluate(() => {
    const { test: t, seaWays: s } = game;
    t.press('interact');
    t.press('interact');
    const [a] = s.ship.knots;
    t.walkTo(a.x, a.z, { within: 2.8 });
    const loosened = s.knots > 0;
    const before = s.knots;
    const wrong = s.ship.knots.at(-1);
    t.walkTo(wrong.x, wrong.z, { within: 2.8 });
    return { boarded: !!game.player.boat, daylight: !game.dayNight.isNight, haunted: s.haunted, loosened, held: s.knots === before && !s.moonwake };
  });
  expect(start).toMatchObject({ boarded: true, daylight: true, haunted: true, loosened: true, held: true });
  await saveAndLoad(page);
  const result = await page.evaluate(() => {
    const { test: t, seaWays: s } = game;
    const resumed = s.knots > 0;
    for (const knot of s.ship.knots.slice(1)) t.walkTo(knot.x, knot.z, { within: 2.7 });
    const free = s.moonwake && !s.haunted && !!game.player.buffs.fastFins;
    t.step(6);
    const gone = !s.art.ship.visible;
    game.dayNight.rest(true);
    game.dayNight.rest(false);
    t.step(.2);
    return { resumed, free, gone, replay: s.haunted && s.art.ship.visible && s.moonwake };
  });
  expect(result).toEqual({ resumed: true, free: true, gone: true, replay: true });
});

test('a boat trip leaves the current and brings the seabed to the jungle', async ({ page }) => {
  await openGame(page, { checkpoint: 'boat', query: '&weather=clear' });
  const result = await page.evaluate(() => {
    const { test: t, seaWays: s, boat, jungle } = game;
    const dry = !s.haunted;
    t.press('interact');
    t.press('interact');
    const point = s.routes[0].points[0];
    t.walkTo(point.x, point.z, { within: 2.5 });
    const boosted = s.speed > 1;
    t.press('interact');
    const menu = boat.menu.isOpen;
    const items = boat.menu.items();
    const index = items.findIndex(i => i.name.toLowerCase().includes('jungle'));
    t.pressKey('Digit' + (index + 1));
    t.step(.8);
    const floor = game.underwater.floor;
    const overSand = Math.abs(boat.object3d.position.z - floor.position.z) < floor.geometry.parameters.height / 2;
    const arrived = Math.abs(boat.object3d.position.z - jungle.center.z) < jungle.radius * 2;
    return { dry, boosted, menu, arrived, overSand, ended: !s.song };
  });
  expect(result).toEqual({ dry: true, boosted: true, menu: true, arrived: true, overSand: true, ended: true });
});
