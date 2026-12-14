import { test, expect } from './helpers.js';

test('review follows the current draft, remembers a verdict and carries the exact page into Ideas', async ({ page }) => {
  await page.goto('/editor.html#/dialogue?id=aurora.challenge');
  const preview = page.getByRole('button', { name: 'Preview dialogue' });
  await preview.click({ timeout: 5000 });
  const dialog = page.getByRole('dialog');
  await dialog.getByText('Next page').click();
  const line = page.locator('textarea.line').nth(1);
  await expect(dialog).toContainText(await line.inputValue());
  await dialog.getByLabel('Sample damage').fill('six', { timeout: 3000 });
  await expect(dialog).toContainText('six damage');
  await expect(line).toHaveValue(/\{damage\}/);
  await dialog.getByText('Mark reviewed').click();
  await dialog.getByText('Close preview').click();
  await page.reload();
  await preview.click();
  await expect(dialog.locator('.review-status')).toHaveText('Reviewed');
  await dialog.getByText('Close preview').click();
  await line.fill('Watch <img src=x> and dodge.');
  await preview.click();
  await expect(dialog.locator('.review-status')).toHaveText('Changed');
  await dialog.getByText('Next page').click();
  await expect(dialog.locator('img')).toHaveCount(0);
  await dialog.getByText('Too fast').click();
  await dialog.getByText('Draft idea').click();
  const idea = page.locator('.new-idea textarea');
  await expect(idea).toHaveValue(/Too fast.*aurora\.challenge.*Page 2.*Watch <img src=x>/s);
  await page.locator('.tab', { hasText: 'Review' }).click();
  await page.getByLabel('Review status').selectOption('Changed');
  const entry = page.locator('.review-list a').filter({ hasText: 'aurora.challenge' });
  await expect(entry).toHaveCount(1);
  await entry.click();
  await expect(page.locator('.line-card')).toHaveCount(1);
});

test('practice leaves pending loads, saved games and crystal saves alone', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('bobert-saves', '[{"name":"Keep"}]');
    sessionStorage.setItem('bobert-load-save', 'pending');
  });
  await page.goto('/?test&practice=aurora');
  await page.waitForFunction(() => window.game?.test);
  const result = await page.evaluate(async () => {
    const { saveGame } = await import('/src/saves.js');
    const crystal = game.entities.find(e => e.crystal && e.armed);
    game.player.object3d.position.copy(crystal.object3d.position);
    crystal.update(.1, game);
    saveGame(game, 'Keep');
    return [game.practice?.id, game.saveMenu.isOpen, localStorage.getItem('bobert-saves'), sessionStorage.getItem('bobert-load-save')];
  });
  expect(result).toEqual(['aurora', false, '[{"name":"Keep"}]', 'pending']);
});

test('landscape art and exact animation moments are reviewable without changing a file', async ({ page }) => {
  await page.goto('/editor.html#/review');
  await page.getByLabel('Review category').selectOption('scenery', { timeout: 5000 });
  await page.getByRole('link', { name: /Waystone/ }).click();
  await expect(page.locator('.model-stage canvas')).toBeVisible();
  await page.goto('/editor.html#/monsters/shadowWard');
  const stage = page.locator('.model-stage');
  await stage.getByLabel('Animation', { exact: true }).selectOption({ label: 'Double cut' });
  await stage.getByLabel('Time in animation').fill('530');
  const frozen = await stage.evaluate(el => el.reviewContext());
  await page.getByText('Give feedback').click();
  await page.getByText('Looks odd').click();
  await page.getByText('Draft idea').click();
  const note = await page.locator('.new-idea textarea').inputValue();
  expect(note).toContain('Double cut');
  expect(note).toContain('attackSpeed=');
  await page.goto(note.split('\n').at(-1));
  await expect(stage.locator('canvas')).toBeVisible();
  await expect.poll(() => stage.evaluate(el => el.reviewContext())).toEqual(frozen);
});

test('a windmill practice run uses draft numbers only in its own tab', async ({ page }) => {
  await page.goto('/editor.html#/weapons/auroraStaff');
  const damage = page.locator('.stats input').first();
  const before = Number(await damage.inputValue());
  await damage.fill(String(before + 1));
  const popup = page.waitForEvent('popup');
  await page.getByRole('button', { name: /Try at the windmill/ }).click();
  const practice = await popup;
  await practice.goto('/?practice=aurora&class=mage&test');
  await practice.waitForFunction(() => window.game?.test);
  expect(await practice.evaluate(() => [game.player.class, game.player.weapon.id, game.player.weapon.damage])).toEqual(['mage', 'auroraStaff', before + 1]);
  await practice.close();
  await page.getByRole('button', { name: 'Undo stat edits' }).click({ timeout: 4000 });
  await expect(damage).toHaveValue(String(before));
  await expect(page.locator('.status')).toHaveText('All saved');
});
