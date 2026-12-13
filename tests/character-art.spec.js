import { test, expect, openGame } from './helpers.js';

test('the Blender rig shares geometry but keeps dyes, gear and hair independent', async ({ page }) => {
  // Hold back the character file while the world builds. A slow download
  // must not leave a classic character wearing Blender equipment.
  await page.route('**/models/v2/characters/bobert.glb', async route => {
    const response = await route.fetch();
    await new Promise(resolve => setTimeout(resolve, 1500));
    await route.fulfill({ response });
  });
  await openGame(page);
  const result = await page.evaluate(async () => {
    const { applyLook, createCharacter, disposeModel, poseWalk } = await import('/src/models/character.js');
    const actor = game.player.model;
    const villager = game.entities.find(e => e.constructor.name === 'Npc' && e.model.palette)?.model;
    const hat = actor.head.children.find(c => c.name === 'Hair');
    if (!actor.palette || !villager || !hat) return null;
    const previous = villager.palette.map(c => c.getHex());
    const outfit = actor.palette.map(c => c.getHex());
    const oldHair = hat.geometry;
    const equipment = actor.handR.children.slice();
    applyLook(actor, { shirt: '#00ff44', hairStyle: 'long', hair: '#ff11aa' });
    const copy = createCharacter();
    let disposed = false;
    const face = model => model.head.getObjectByName('Head').geometry;
    face(copy).addEventListener('dispose', () => disposed = true);
    poseWalk(copy, .5, .8);
    disposeModel(copy.root);
    game.test.render();
    return {
      shared: face(actor) === face(villager) && !disposed,
      individual: villager.palette.every((c, i) => c.getHex() === previous[i]) &&
        actor.palette.some((c, i) => c.getHex() !== outfit[i]),
      hair: actor.hairStyle === 'long' && hat.geometry !== oldHair,
      gear: equipment.length > 0 && equipment.every(item => item.parent === actor.handR),
      pose: copy.legL.rotation.x > 0 && copy.armL.rotation.x < 0 && copy.handR.parent === copy.armR,
      pack: !!actor.root.getObjectByName('Pack') && !villager.root.getObjectByName('Pack'),
    };
  });
  expect(result).toEqual({ shared: true, individual: true, hair: true, gear: true, pose: true, pack: true });
});

test('a damaged character file still allows a classic adventure', async ({ page }) => {
  let loads = 0;
  await page.route('**/models/v2/characters/bobert.glb', route => {
    loads++;
    return route.fulfill({ contentType: 'model/gltf-binary', body: 'interrupted' });
  });
  await openGame(page);
  expect(loads).toBe(1);
  expect(await page.evaluate(() => {
    const { model } = game.player;
    game.test.render();
    return !model.palette && model.handR.parent === model.armR && !!model.hair.children.length;
  })).toBe(true);
});
