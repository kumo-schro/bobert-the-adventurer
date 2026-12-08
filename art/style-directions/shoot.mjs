// Takes a 1600x900 screenshot of each art-direction page into shots/.
//
//   npm i --no-save playwright      (once)
//   npx vite --port 5199 &          (from the repo root)
//   node art/style-directions/shoot.mjs [filter]
//
// A page signals it's done drawing by setting window.__ready = true.
import { chromium } from 'playwright';
import { readdir, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const base = process.env.BASE ?? 'http://localhost:5199/art/style-directions/';
const filter = process.argv[2] ?? '';
const pages = (await readdir(here)).filter((f) => /^\d\d-.*\.html$/.test(f) && f.includes(filter)).sort();
await mkdir(path.join(here, 'shots'), { recursive: true });

const browser = await chromium.launch({
  headless: true,
  channel: 'chromium', // full Chromium in new headless mode: real GPU, not SwiftShader
  ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}),
  args: ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist', '--enable-unsafe-webgpu'],
});
for (const file of pages) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  const errors = [];
  page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push(e.message));
  const start = Date.now();
  await page.goto(base + file);
  try {
    await page.waitForFunction(() => window.__ready === true, null, { timeout: 240000, polling: 250 });
    const out = path.join(here, 'shots', file.replace('.html', '.jpg'));
    await page.locator('canvas').first().screenshot({ path: out, type: 'jpeg', quality: 88 });
    console.log(`${file}: ${((Date.now() - start) / 1000).toFixed(1)}s`);
  } catch (e) {
    console.log(`${file}: FAILED (${e.message.split('\n')[0]})`);
  }
  if (errors.length) console.log(errors.slice(0, 8).map((e) => `  ${e.slice(0, 400)}`).join('\n'));
  await page.close();
}
await browser.close();
