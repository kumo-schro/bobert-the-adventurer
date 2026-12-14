import { test, expect } from './helpers.js';

test('boss review can seek through chained warnings and preview drafts without saving', async ({ page }) => {
  await page.goto('/editor.html');
  const result = await page.evaluate(async () => {
    const { DB } = await import('/src/data/db.js');
    const { SeasonBoss } = await import('/src/entities/SeasonBoss.js');
    const { TheHush } = await import('/src/entities/FrostMonsters.js');
    const { AmberColossus, SlimeKing } = await import('/src/entities/IsleBosses.js');
    const { Slime } = await import('/src/entities/Slime.js');
    const { bossMoves } = await import('/src/editor/bossMoves.js');
    const origin = { x: 0, z: 0 };
    const draft = structuredClone(DB.monsters);
    const clips = monster => bossMoves(monster, () => draft);
    const warnings = monster => {
      const marks = [];
      monster.object3d.traverseVisible(o => {
        if (o.material?.uniforms?.progress) marks.push(o.material.uniforms.progress.value);
      });
      return marks;
    };
    const ward = new SeasonBoss('shadowWard', origin);
    const finale = clips(ward).at(-1);
    const duration = finale.duration();
    const saved = ward.stats.returnWindup;
    draft.shadowWard.stats.returnWindup.value *= 2;
    const longer = finale.duration();
    const beforeImpact = longer - ward.stats.stuckTime / draft.all.stats.attackSpeed.value;
    finale.sample(beforeImpact / 2);
    const cross = warnings(ward);
    finale.sample(longer * .98);
    const stuck = ward.planted.visible;
    finale.sample(.1);
    const first = warnings(ward);
    const held = ward.model.handR.visible;
    finale.dispose();

    const stag = new SeasonBoss('thornhart', origin);
    const charge = clips(stag).at(-1);
    charge.sample(charge.duration() * .98);
    const travelled = stag.object3d.position.z;
    charge.dispose();

    const counts = {};
    for (const m of [new TheHush(origin), new AmberColossus(origin), new SlimeKing(origin),
      new SeasonBoss('sunscale', origin), Slime.boss(origin)]) {
      counts[m.species] = clips(m).map(clip => {
        if (m.species === 'sunscale' && clip.centerZ <= 0) throw Error('Camera missed the landing spot');
        clip.sample(clip.duration() * .1);
        const count = warnings(m).length;
        clip.dispose();
        if (warnings(m).length) throw Error('leaked warning on ' + clip.label);
        return count;
      });
    }
    return { counts, cross, first, stuck, held, travelled, back: stag.object3d.position.z,
      longer: longer > duration, saved: ward.stats.returnWindup === saved, left: warnings(ward) };
  });
  expect(result).toMatchObject({ longer: true, saved: true, stuck: true, held: true, back: 0, left: [] });
  expect(result.first).toHaveLength(1);
  expect(result.cross).toHaveLength(2);
  expect(result.travelled).toBeGreaterThan(0);
  expect(result.counts.theHush).toEqual([1, 1, 2, 2, 3, 3]);
  expect(result.counts.amberColossus).toEqual([1, 1, 2]);
  expect(result.counts.slimeKing).toEqual([1, 2]);
  expect(result.counts.gelationusSlime).toEqual([1, 1]);
  expect(result.counts.sunscale).toEqual([1, 1]);
});

test('every creature with a marked attack can show it, rewind it and put it away', async ({ page }) => {
  await page.goto('/editor.html#/ideas');
  await page.evaluate(async () => {
    const { DB } = await import('/src/data/db.js');
    const { loadStudio, studioModel } = await import('/src/editor/studioModel.js');
    const { disposeModel } = await import('/src/models/character.js');
    await loadStudio();
    const missing = [];
    for (const [id, entry] of Object.entries(DB.monsters)) {
      if (!entry.boss && !entry.stats.specialRange && !entry.stats.poundRadius) continue;
      const { object, clips } = studioModel('monsters', id, entry, () => DB.monsters);
      const attacks = clips.filter(clip => clip.id?.startsWith('attack-'));
      if (!attacks.length) missing.push(id);
      const children = object.children.length;
      for (const clip of attacks) {
        const label = id + ' / ' + clip.label;
        if (!(clip.span > 0 && Number.isFinite(clip.centerZ))) throw Error('Invalid framing for ' + label);
        const duration = clip.duration();
        if (!(duration > 0 && Number.isFinite(duration))) throw Error('Invalid duration for ' + label);
        for (const t of [.08, .6, .97, .25]) {
          clip.sample(duration * t);
          object.updateMatrixWorld(true);
          object.traverseVisible(node => {
            if (!node.matrixWorld.elements.every(Number.isFinite)) throw Error('Invalid pose for ' + label);
          });
        }
        clip.dispose();
        if (object.children.length !== children || object.position.lengthSq() > 0) throw Error('Leaked pose for ' + label);
      }
      disposeModel(object);
    }
    if (missing.length) throw Error('Missing clips for ' + missing.join(', '));
  });
});

test('the editor shows Ward’s attack, opening and unsaved timing at the selected frame', async ({ page }) => {
  await page.goto('/editor.html#/monsters/shadowWard');
  const stage = page.locator('.model-stage');
  const animation = stage.getByLabel('Animation', { exact: true });
  const scrub = stage.getByLabel('Time in animation');
  await animation.selectOption({ label: 'Double cut' });
  await scrub.fill('950');
  await expect(stage.locator('.stage-hint')).toContainText('seal');
  await scrub.fill('50');
  await expect(stage.locator('.stage-hint')).toContainText('stripe');
  const before = await stage.locator('output').textContent();
  const timing = page.getByLabel('Second cut warning', { exact: true });
  const original = await timing.inputValue();
  await timing.fill(String(Number(original) + 1));
  await expect(stage.locator('output')).not.toHaveText(before);
  await timing.fill(original);
  await expect(stage.locator('output')).toHaveText(before);
  await animation.selectOption({ label: 'Run' });
  await expect(stage.locator('.stage-hint')).toBeEmpty();
});
