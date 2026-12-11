// The game database (src/data/) and its editor (/editor.html): every page of the editor works, the
// game picks up changed numbers straight away (monsters already out too), and ideas typed into the
// Ideas tab are saved at once and keep up with changes made from the command line.
import { test, expect, openGame } from './helpers.js';

test('live edits update monster and weapon stats and can be undone', async ({ page }) => {
  await openGame(page);
  await test.step('existing and newly spawned spiders', async () => {
    const r = await page.evaluate(async () => {
      const { DB } = await import('/src/data/db.js');
      const { Spider } = await import('/src/entities/Spider.js');
      const spider = game.test.spawn(Spider, { distance: 8 });
      const before = { health: spider.maxHealth, damage: spider.damage };
      const stats = DB.monsters.spider.stats;
      const old = { health: stats.health.value, damage: stats.damage.value };
      // What saving in the editor does in the game (see the import.meta.hot block in db.js).
      stats.health.value = old.health * 3;
      stats.damage.value = old.damage + 2;
      window.dispatchEvent(new CustomEvent('gamedata', { detail: { changed: ['monsters'] } }));
      const after = { health: spider.maxHealth, damage: spider.damage };
      const fresh = game.test.spawn(Spider, { distance: 8 });
      const newOne = { health: fresh.maxHealth, damage: fresh.damage };
      stats.health.value = old.health;
      stats.damage.value = old.damage;
      window.dispatchEvent(new CustomEvent('gamedata', { detail: { changed: ['monsters'] } }));
      return { before, after, newOne, back: { health: spider.maxHealth, damage: spider.damage } };
    });
    expect.soft(r.after.health, 'the spider already out got tougher').toBeGreaterThan(r.before.health);
    expect.soft(r.after.damage, 'and hits harder').toBeGreaterThan(r.before.damage);
    expect.soft(r.newOne.health, 'a new spider is tougher too').toBeGreaterThan(r.before.health);
    expect.soft(r.back, 'and back to normal when changed back').toEqual(r.before);
  });
  await test.step('the weapon in hand and arrows', async () => {
    const r = await page.evaluate(async () => {
      const { DB } = await import('/src/data/db.js');
      const p = game.player;
      p.giveBow();
      const { healthText, BOW } = await import('/src/config.js');
      const { FORGE_SHOP } = await import('/src/shops.js');
      const read = () => {
        const items = FORGE_SHOP.items.call({ ...FORGE_SHOP, forgeBuilt: true }, p);
        const shows = (name, damage) => items.find(item => item.name === name)?.description.includes(` ${healthText(damage)} damage`);
        return { weapon: p.attackDamage, arrow: p.arrowDamage,
          bow: shows('Bow', p.arrowDamage), charged: shows('Power Bow', Math.max(BOW.damage, BOW.maxDamage) + p.arrowBonus) };
      };
      const before = read();
      const stats = [p.weapon.id, 'bow'].map(id => DB.weapons[id].stats.damage);
      for (const stat of stats) stat.value++;
      const after = read();
      for (const stat of stats) stat.value--;
      return { before, after, back: read() };
    });
    expect.soft(r.after, 'the forge uses the same units as battle').toMatchObject({ bow: true, charged: true });
    expect.soft(r.after.weapon, 'weapon damage').toBeGreaterThan(r.before.weapon);
    expect.soft(r.after.arrow, 'arrow damage').toBeGreaterThan(r.before.arrow);
    expect.soft(r.back).toEqual(r.before);
  });
});

test('the debug menu (only when playing locally) links to the editor', async ({ page }) => {
  await openGame(page);
  await page.keyboard.press('Backquote');
  await page.evaluate(() => game.test.step(0.1));
  const link = page.locator('.debug-menu a.debug-editor');
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute('href', '/editor.html');
});

test('every page of the editor opens', async ({ page }) => {
  await page.goto('/editor.html');
  await expect(page.locator('.tab.active')).toHaveText(/Monsters/);
  // The overview lists monsters, and one opens.
  await page.locator('.grid td.name a').first().click();
  await expect(page.locator('.stats td.stat').first()).toBeVisible();
  for (const [tab, what] of [
    ['Dialogue', '.card textarea.line'],
    ['Characters', '.content a'],
    ['Ideas', '.new-idea textarea'],
    ['Changes', '.page-head h1'],
  ]) {
    await page.locator('.tab', { hasText: tab }).click();
    await expect(page.locator(what).first(), `the ${tab} page`).toBeVisible();
  }
});

test('ideas are saved as soon as they are typed, and keep up with changes from the command line', async ({ page, request }) => {
  const word = `Idea ${Date.now()}`;
  await page.goto('/editor.html#/ideas');
  const box = page.locator('.new-idea textarea');
  await box.click();
  await page.keyboard.type(`${word}: dragons that sneeze glitter`);
  await page.keyboard.press('Enter');
  // (An idea's words are in a text box, so look at the boxes' values.)
  const wordsIn = (where) => page.locator(`${where} .idea textarea`).evaluateAll((boxes) => boxes.map((b) => b.value).join('\n'));
  await expect.poll(() => wordsIn('#ideas-new'), 'it shows up, waiting to be built').toContain(word);
  await expect(box, 'the box is ready for the next idea').toHaveValue('');

  const saved = async () => (await (await request.get('/__ideas')).json()).ideas.find((i) => i.text.startsWith(word));
  const idea = await saved();
  expect(idea?.status, 'saved straight away').toBe('new');

  // Claude marks it done from the command line (scripts/ideas.mjs) while the owner is typing the next one.
  await box.click();
  await page.keyboard.type('half an ide');
  await request.post('/__ideas', { data: { op: 'status', id: idea.id, status: 'done', note: 'Built it.' } });
  await expect.poll(() => wordsIn('#ideas-done'), 'it moves to Done').toContain(word);
  await expect(page.locator('#ideas-done .idea-note').first()).toContainText('Built it.');
  await page.keyboard.type('a');
  await expect(box, 'what was being typed is still there').toHaveValue('half an idea');

  // Rewording an idea saves it too.
  const index = await page.locator('#ideas-done .idea textarea').evaluateAll((boxes, w) => boxes.findIndex((b) => b.value.startsWith(w)), word);
  await page.locator('#ideas-done .idea textarea').nth(index).fill(`${word}: dragons that sneeze confetti`);
  await expect.poll(async () => (await saved())?.text, 'the new words are saved').toContain('confetti');

  await request.post('/__ideas', { data: { op: 'delete', id: idea.id } });
  await expect.poll(() => wordsIn(''), 'deleted').not.toContain(word);
});
