// Run the actual production editor and function with an isolated store. Never
// submit test ideas or change the real game during the post-deploy smoke check.
import { test, expect } from '@playwright/test';
import { editorHandler } from '../api/editor.js';

const password = 'a test password';

function site() {
  const docs = {};
  const handler = editorHandler({
    async read(key) { return structuredClone(docs[key] ?? { data: {} }); },
    async write(key, data, version) {
      if (docs[key]?.version !== version) return false;
      docs[key] = { data: structuredClone(data), version: (version ?? 0) + 1 };
      return true;
    },
  }, password);
  async function call(query, method = 'GET', body, authorization, ip = 'visitor') {
    const response = { headers: {} };
    await handler({
      method, body, query: Object.fromEntries(new URLSearchParams(query)),
      headers: { authorization, 'content-type': 'application/json', 'x-vercel-forwarded-for': ip },
    }, {
      setHeader(key, value) { response.headers[key] = value; },
      status(status) { response.status = status; return this; },
      json(json) { response.json = json; },
    });
    return response;
  }
  async function connect(page) {
    await page.route('**/api/editor?*', async route => {
      const req = route.request();
      const result = await call(new URL(req.url()).search, req.method(), req.postDataJSON(), req.headers().authorization);
      await route.fulfill(result);
    });
  }
  return { call, connect, docs };
}

test('the deployed editor accepts ideas and keeps private data locked', async ({ page, request }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto('/editor.html#/monsters');
  await expect(page.getByLabel('Your idea')).toBeVisible();
  await expect(page.getByLabel('Editor password')).toBeVisible();
  await expect(page.locator('.tabs')).toHaveCount(0);
  expect(await page.evaluate(() => document.body.scrollWidth <= innerWidth)).toBeTruthy();
  if (process.env.GAME_URL) {
    for (const view of ['db', 'ideas']) expect((await request.get('/api/editor?view=' + view)).status()).toBe(401);
    expect((await request.get('/api/editor?view=game')).status()).toBe(200);
  }
});

test('only the owner can read, edit or review, even on direct requests', async () => {
  const { call, docs } = site();
  const owner = 'Bearer ' + password;
  for (const credential of [undefined, 'Bearer wrong']) {
    expect((await call('view=db', 'GET', null, credential)).status).toBe(401);
    expect((await call('view=ideas', 'GET', null, credential)).status).toBe(401);
    expect((await call('view=db&file=monsters', 'PUT', {}, credential)).status).toBe(401);
    expect((await call('view=ideas', 'POST', { op: 'approve', id: 1 }, credential)).status).toBe(401);
  }
  for (const text of [' ', 'a'.repeat(1001), {}]) {
    expect((await call('view=submit', 'POST', { text })).status).toBe(400);
  }
  const submissions = await Promise.all(['abc', 'def'].map(text =>
    call('view=submit', 'POST', { text, source: 'owner', status: 'new', op: 'add' }, undefined, text)));
  for (const r of submissions) expect(r.json).toEqual({ ok: true });
  expect(docs.ideas.data.ideas ?? []).toEqual([]);
  expect(docs.ideas.data.pending).toHaveLength(2);
  expect((await call('view=submit', 'POST', { text: 'more' }, undefined, 'abc')).status).toBe(429);
  const { files } = (await call('view=db', 'GET', null, owner)).json;
  const { data, version: base } = files.monsters;
  data.all.notes = 'private note';
  data.all.stats.attackSpeed.value *= 2;
  const save = () => call('view=db&file=monsters', 'PUT', { data, base }, owner);
  expect((await save()).status).toBe(200);
  expect((await save()).status).toBe(409);
  const game = (await call('view=game')).json;
  expect(game.monsters.stats).toEqual([['all', 'attackSpeed', data.all.stats.attackSpeed.value]]);
  expect(JSON.stringify(game)).not.toContain('private note');
  expect((await call('view=db', 'GET', null, owner)).json.files.monsters.data.all.notes).toBe('private note');
  const cards = files.characters;
  const name = Object.keys(cards.data)[0];
  cards.data[name].notes = 'private card';
  expect((await call('view=db&file=characters', 'PUT', { data: cards.data, base: cards.version }, owner)).status).toBe(200);
  expect(docs.database.data.characters).toEqual([[name, { notes: 'private card' }]]);
  expect(JSON.stringify((await call('view=game')).json)).not.toContain('private card');
  for (let i = 0; i < 10; i++) await call('view=db', 'GET', null, 'Bearer wrong');
  expect((await call('view=db', 'GET', null, 'Bearer wrong')).status).toBe(429);
});

test('submit, review, approve or reject, save and lock again', async ({ page }) => {
  test.skip(!!process.env.GAME_URL, 'Only run mutations against the isolated build.');
  const { connect, call, docs } = site();
  await connect(page);
  await page.goto('/editor.html');
  const text = 'Add a flying <img src=x> to the village';
  await page.getByLabel('Your idea').fill(text);
  await page.getByText('Send idea').click();
  await expect(page.getByText(/waiting for review/)).toBeVisible();
  await call('view=submit', 'POST', { text: 'Reject me' }, undefined, 'another');
  const unlock = async value => {
    await page.getByLabel('Editor password').fill(value);
    await page.getByText('Unlock editor').click();
  };
  await unlock('wrong');
  await expect(page.getByText('Incorrect editor password.')).toBeVisible();
  await unlock(password);
  const pending = page.locator('#ideas-pending .idea').filter({ hasText: text });
  await expect(pending).toContainText('Anonymous');
  await expect(page.locator('#ideas-new')).toHaveCount(0);
  await pending.getByText('Approve').click();
  await expect(page.locator('#ideas-new textarea')).toHaveValue(text);
  await expect(page.locator('#ideas-new')).toContainText('Anonymous');
  await page.getByText('Reject', { exact: true }).click();
  await expect(page.locator('#ideas-pending')).toHaveCount(0);
  expect(docs.ideas.data.ideas.map(i => i.text)).toEqual([text]);
  await page.locator('.tab', { hasText: 'Dialogue' }).click();
  const caption = page.locator('.line-card').filter({ hasText: 'intro.caption.kingdom' }).locator('textarea.line');
  await caption.fill('The hidden kingdom');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await expect(page.locator('.status')).toContainText('Saved.');
  await page.getByText('Lock editor').click();
  await expect(page.getByLabel('Editor password')).toHaveValue('');
  await unlock(password);
  await expect(caption).toHaveValue('The hidden kingdom');
  await page.setViewportSize({ width: 640, height: 400 });
  await page.goto('/');
  await page.locator('[data-choice="new"]').click();
  await page.locator('.class-card[data-class="warrior"]').click();
  await page.locator('[data-done]').filter({ visible: true }).first().click();
  await page.locator('.customizer [data-done]').click();
  await expect(page.locator('.intro .cutscene-caption')).toHaveText('The hidden kingdom');
});

test('a slow autosave cannot replace the next edit', async ({ page }) => {
  test.skip(!!process.env.GAME_URL, 'Only run mutations against the isolated build.');
  const { connect, call, docs } = site();
  await connect(page);
  await call('view=ideas', 'POST', { op: 'add', text: 'Original' }, 'Bearer ' + password);
  await page.goto('/editor.html');
  await page.getByLabel('Editor password').fill(password);
  await page.getByText('Unlock editor').click();
  const box = page.locator('#ideas-new textarea');
  await expect(box).toHaveValue('Original');
  let release;
  const delay = new Promise(resolve => { release = resolve; });
  const edits = [];
  await page.route('**/api/editor?view=ideas', async route => {
    const text = route.request().postDataJSON()?.text;
    edits.push(text);
    if (text === 'First') await delay;
    await route.fallback();
  });
  await box.fill('First');
  await box.blur();
  await expect.poll(() => edits.length).toBe(1);
  await box.fill('Latest');
  await box.blur();
  await page.waitForTimeout(200);
  const overlapping = edits.length > 1;
  release();
  expect(overlapping).toBe(false);
  await expect.poll(() => docs.ideas.data.ideas[0].text).toBe('Latest');
  await expect(box).toHaveValue('Latest');
  expect(edits).toEqual(['First', 'Latest']);
});

test('practice opens only from the unlocked editor and never exposes game debug tools', async ({ page }) => {
  test.skip(!!process.env.GAME_URL, 'Isolated production build only.');
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 640, height: 400 });
  await page.goto('/?practice=aurora&class=monk&test&checkpoint=aurora');
  await expect(page.getByText(/Practice ended/)).toBeVisible({ timeout: 10000 });
  const { connect } = site();
  await connect(page);
  await page.goto('/editor.html#/review/aurora');
  await page.getByLabel('Editor password').fill(password);
  await page.getByText('Unlock editor').click();
  await page.getByLabel('Practice class').selectOption('monk', { timeout: 5000 });
  const popup = page.waitForEvent('popup');
  await page.getByText('Play scene').click();
  const practice = await popup;
  await expect(practice.locator('.practice-label')).toContainText(/windmill/i, { timeout: 60000 });
  await expect(practice.locator('body')).not.toHaveClass(/title-open/);
  await expect(practice.locator('.debug-menu')).toHaveCount(0);
  expect(await practice.evaluate(() => !!window.game)).toBe(false);
  expect(practice.url()).toContain('class=monk');
  await page.reload();
  await practice.reload();
  await expect(practice.getByText(/Practice ended/)).toBeVisible();
  await expect(practice.locator('.title')).toHaveCount(0);
  await practice.close();
});
