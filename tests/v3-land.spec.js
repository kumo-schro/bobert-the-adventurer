import { test, expect, openGame } from './helpers.js';

test('the merchant waves once, watches a jump and still offers the quest', async ({ page }) => {
  await openGame(page, { query: '&weather=clear' });
  const result = await page.evaluate(() => {
    const t = game.test, merchant = t.find('Merchant');
    const { x, z } = merchant.object3d.position;
    const { armR, head } = merchant.model;
    let wave = false;
    const watch = () => { if (armR.rotation.z < -Math.PI / 2) wave = true; };
    t.watchers.add(watch);
    t.walkTo(x, z, { within: 2.3 });
    t.step(1.5);
    t.watchers.delete(watch);
    const settled = Math.abs(armR.rotation.z) < .1;
    const before = head.rotation.x;
    t.press('jump');
    t.step(.3);
    const lookedUp = head.rotation.x < before - .1;
    t.step(1);
    const talked = !!t.talkTo(merchant);
    return { wave, settled, lookedUp, talked, markerHidden: !merchant.markers['!'].visible };
  });
  expect(result).toMatchObject({ wave: true, settled: true, lookedUp: true, talked: true, markerHidden: true });
});

test('a roadside pinwheel launches fish kites, waits for the map and packs away on travel', async ({ page }) => {
  await openGame(page, { query: '&weather=clear' });
  const result = await page.evaluate(() => {
    const t = game.test, land = game.livingLand;
    const { x, z } = land.wheels[0].position;
    const school = land.kites;
    const reached = t.walkTo(x, z, { within: 1.7 }).arrived;
    const grounded = !school.visible;
    t.press('jump');
    t.step(1.4);
    const flying = school.visible && school.children.some(k => k.visible && k.position.y > 2);
    const first = school.children[0];
    t.press('map');
    const before = first.position.clone();
    t.step(.7);
    const paused = game.map.isOpen && before.equals(first.position);
    t.press('map');
    t.step(.4);
    const resumed = !before.equals(first.position);
    t.press('jump');
    const rolled = t.step(1.2, () => Math.cos(first.rotation.x) < 0);
    const broken = t.brokenPositions();
    game.dreamPortal.enter(game);
    t.step(.15);
    const packed = !land.object3d.visible && !school.visible;
    t.teleport(x, z);
    return { reached, grounded, flying, paused, resumed, rolled, packed, stayedPacked: !school.visible, broken };
  });
  expect(result).toMatchObject({ reached: true, grounded: true, flying: true, paused: true,
    resumed: true, rolled: true, packed: true, stayedPacked: true, broken: [] });
});

test('wet steps splash, snow takes boot prints, and indoor ground stays clean', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle', query: '&weather=rain' });
  const result = await page.evaluate(() => {
    const t = game.test, land = game.livingLand;
    t.closeMenus();
    t.teleport(0, 4);
    t.walkTo(0, -2);
    const wet = land.tracks.some(s => s.kind === 'splash') && land.marks.visible;
    t.step(2);
    const dried = !land.marks.visible;
    game.frost.travel(game);
    t.step(.2);
    t.closeMenus();
    t.walkTo(game.frost.arrive.x, game.frost.arrive.z + 7);
    const prints = land.tracks.filter(s => s.kind === 'print');
    const snow = prints.length > 1 && prints.every(s => s.y === game.heightAt(s.x, s.z));
    game.dungeons[0].enter(game);
    t.step(.2);
    return { wet, dried, snow, cleared: !land.object3d.visible && !land.tracks.length };
  });
  expect(result).toEqual({ wet: true, dried: true, snow: true, cleared: true });
});

test('wind toys follow the terrain on each coast and reduced motion keeps the display still', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await openGame(page, { query: '&weather=lightning' });
  const result = await page.evaluate(() => {
    const t = game.test, land = game.livingLand;
    const grounded = land.wheels.every(({ position: p }) => game.isWalkable(p.x, p.z) && game.heightAt(p.x, p.z) === p.y);
    const places = [...new Set(land.wheels.map(w => w.place))].sort();
    const first = land.wheels[0], { x, z } = first.position;
    const start = first.rotor.rotation.z;
    t.walkTo(x, z, { within: 1.7 });
    t.press('jump');
    t.step(1.3);
    const kite = land.kites.children[0];
    const at = kite.position.clone();
    t.step(1);
    return { grounded, places, calm: start === first.rotor.rotation.z && land.kites.visible &&
      at.equals(kite.position) && !land.marks.visible };
  });
  expect(result.grounded).toBe(true);
  expect(result.places).toEqual(['coast', 'fire', 'frost', 'home', 'isle', 'jungle', 'spring', 'summer', 'tower', 'tulane']);
  expect(result.calm).toBe(true);
});

test('the morning light softens and Bloomwake and Sunspire reflect different colors', async ({ page }) => {
  await openGame(page, { checkpoint: 'isle', query: '&weather=clear' });
  const result = await page.evaluate(() => {
    const t = game.test, { sun, hemi } = game.lighting;
    t.closeMenus();
    game.spring.travel(game);
    t.step(.1);
    const dawn = sun.color.clone();
    t.step(18); // Watch the low sun give way to daytime.
    const gold = sun.color.b < sun.color.r && dawn.b < sun.color.b;
    const petals = hemi.groundColor.clone();
    t.walkTo(game.spring.arrive.x, game.spring.arrive.z + 7);
    const bloom = game.livingLand.tracks.some(s => s.kind === 'bloom');
    game.summer.travel(game);
    t.step(.2);
    t.walkTo(game.summer.arrive.x, game.summer.arrive.z + 7);
    const prints = game.livingLand.tracks.some(s => s.kind === 'print');
    const distinct = petals.b > hemi.groundColor.b;
    // Finn navigates by the sunrise. Check the visible sky and the shadow
    // light together, including the night after resting on a distant island.
    const sky = game.sky.uniforms;
    const east = sky.sunDirection.value.clone();
    const litFromEast = sun.position.x > sun.target.position.x;
    game.dayNight.time = .52;
    t.step(.1);
    const sunset = east.x > 0 && sky.sunDirection.value.x < 0 && litFromEast && sun.position.x < sun.target.position.x;
    game.dayNight.rest(false);
    t.step(.1);
    const moonrise = sky.sunDirection.value.y < 0 && sky.moonDirection.value.y > 0 && game.sky.stars.material.opacity > 0;
    game.dayNight.rest(true);
    t.step(.1);
    const morning = sky.sunDirection.value.y > 0 && sky.sunDirection.value.x > 0 && sky.moonDirection.value.y < 0;
    return { gold, distinct, bloom, prints, sunset, moonrise, morning };
  });
  expect(result).toEqual({ gold: true, distinct: true, bloom: true, prints: true, sunset: true, moonrise: true, morning: true });
});
