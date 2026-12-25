// Checks the other pages, and what a browser without 3D gets. Needs a build.
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { serve } from '../scripts/serve.mjs';

const server = await serve(0);
const url = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--disable-gpu', '--disable-3d-apis'],
});
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 800 } });
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('response', (r) => r.status() >= 400 && errors.push(`${r.status()} ${r.url()}`));

  await page.goto(url);
  await page.getByRole('link', { name: 'Play the flat version' }).click();
  await page.locator('.oled').first().waitFor();

  await page.goto(`${url}how.html`);
  for (const image of await page.locator('img').all()) {
    await image.scrollIntoViewIfNeeded();
    await image.evaluate((img) => img.decode());
  }
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, 'no sideways scroll on a phone');
  await page.getByRole('link', { name: 'Play it in 3D' }).first().click();
  await page.getByRole('heading', { name: 'Cardboard Blackjack Machine' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('pages passed');
} finally {
  await browser.close();
  server.close();
}
