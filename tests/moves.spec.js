import { test, expect, openGame } from './helpers.js';

test('the Weapons tab lists each class and lets us change stats without losing them between pages', async ({ page }) => {
  await page.goto('/editor.html#/weapons');
  await expect(page.locator('.tab.active')).toHaveText('Weapons');
  for (const weapon of ['Book of Sparks', 'Open Hand', 'Bow', 'Wooden-Handled Sword']) {
    await page.locator('.grid td.name a', { hasText: weapon }).first().click();
    await expect(page.locator('.stats td.stat').first()).toBeVisible();
    await page.locator('.tab', { hasText: 'Weapons' }).click();
  }
  const first = page.locator('.grid td.num input').first();
  const before = Number(await first.inputValue());
  await first.fill(String(before + 1));
  await page.locator('.grid td.name a').first().click();
  await expect(page.locator('.stats input').first()).toHaveValue(String(before + 1));
  await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeEnabled();
});

test('changing a weapon stat reaches the weapon in hand and the arrows we fire', async ({ page }) => {
  await openGame(page);
  const r = await page.evaluate(async () => {
    const { DB } = await import('/src/data/db.js');
    const p = game.player;
    p.giveBow();
    const read = () => [p.attackDamage, p.arrowDamage];
    const before = read();
    const stats = [p.weapon.id, 'bow'].map(id => DB.weapons[id].stats.damage);
    for (const stat of stats) stat.value++;
    const after = read();
    for (const stat of stats) stat.value--;
    return { before, after, back: read() };
  });
  expect(r.after.every((n, i) => n > r.before[i])).toBe(true);
  expect(r.back).toEqual(r.before);
});
