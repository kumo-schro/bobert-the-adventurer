import { test, expect } from './helpers.js';

test('inspect a weapon at a frame, slow it down, and switch cards without leaving a preview running', async ({ page }) => {
  await page.goto('/editor.html#/weapons/auroraBlade');
  const stage = page.locator('.model-stage');
  const canvas = stage.locator('canvas');
  await expect(canvas).toBeVisible();
  const context = () => stage.evaluate(el => el.reviewContext());
  await stage.getByRole('button', { name: 'Pause', exact: true }).click();
  await stage.getByLabel('Animation', { exact: true }).selectOption({ index: 1 });
  await stage.getByLabel('Playback speed').selectOption('0.25');
  await stage.getByLabel('Time in animation').fill('400');
  const frozen = await context();
  expect(frozen.playing).toBe(false);
  expect(frozen.speed).toBe(.25);
  expect(frozen.seconds).toBeGreaterThan(0);
  await stage.getByRole('button', { name: 'Next frame' }).click();
  expect((await context()).seconds).toBeGreaterThan(frozen.seconds);
  await canvas.press('ArrowRight');
  await stage.getByRole('button', { name: 'Zoom in' }).click();
  await stage.getByRole('button', { name: 'Reset view' }).click();
  await stage.getByRole('button', { name: 'Play', exact: true }).click();
  await stage.evaluate(el => window.oldPreview = el);
  await page.goto('/editor.html#/characters/Bobert');
  await expect(stage.getByLabel('Animation', { exact: true })).toContainText('Roll');
  expect(await page.evaluate(() => window.oldPreview.reviewContext())).toBeNull();
  await page.goto('/editor.html#/monsters/shadowWard');
  await expect(canvas).toBeVisible();
  await expect(stage.getByLabel('Animation', { exact: true })).toContainText('Run');
});

test('every creature, outfit and weapon can pose using real game assets', async ({ page }) => {
  await page.goto('/editor.html#/ideas');
  await page.evaluate(async () => {
    const { DB } = await import('/src/data/db.js');
    const { loadStudio, studioModel } = await import('/src/editor/studioModel.js');
    const { disposeModel } = await import('/src/models/character.js');
    await loadStudio();
    for (const file of ['monsters', 'characters', 'weapons']) {
      for (const [id, entry] of Object.entries(DB[file])) {
        if (id === 'all' || ['Any villager', 'Narrator', 'Message', 'A rune stone', 'Geef'].includes(id)) continue;
        try {
          const { object, clips } = studioModel(file, id, entry, () => DB.monsters);
          if (!clips.length) throw Error('No clips');
          for (const clip of clips) {
            if (clip.id?.startsWith('attack-')) continue; // The boss drills have their own tests.
            const duration = clip.duration();
            if (!(duration > 0 && Number.isFinite(duration))) throw Error(clip.label);
            for (const t of [.8, .2, 1]) {
              clip.sample(duration * t);
              object.updateMatrixWorld(true);
              object.traverseVisible(node => {
                if (!node.matrixWorld.elements.every(Number.isFinite)) throw Error('Invalid pose for ' + clip.label);
              });
            }
            if (file === 'monsters') {
              const matrices = () => {
                clip.sample(duration * .3);
                object.updateMatrixWorld(true);
                const result = [];
                object.traverseVisible(node => result.push(...node.matrixWorld.elements));
                return result;
              };
              const first = matrices();
              clip.sample(duration * .9);
              const second = matrices();
              if (first.some((v, i) => Math.abs(v - second[i]) > 1e-6)) throw Error('Seeking changed ' + clip.label);
            }
            clip.dispose?.();
          }
          disposeModel(object);
        } catch (error) {
          throw Error(file + '/' + id + ' ' + error.stack);
        }
      }
    }
  });
});
