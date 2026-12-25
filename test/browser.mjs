// Plays a full round in a real browser with real mouse input, reading the OLED
// canvases to decide what to do, and saves screenshots to test/screenshots/.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { serve } from '../scripts/serve.mjs';
import { Screen } from './screen.mjs';

const shots = fileURLToPath(new URL('./screenshots/', import.meta.url));
mkdirSync(shots, { recursive: true });

const server = await serve(0);
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 1000 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/plain.html`);

  const screen = async (board) => {
    const lit = await page.locator(`canvas[data-board=${board}]`).evaluate((canvas) => {
      const { data } = canvas.getContext('2d').getImageData(0, 0, 128, 64);
      return Array.from({ length: 128 * 64 }, (_, i) => (data[i * 4] > 100 ? 1 : 0));
    });
    return new Screen(lit);
  };
  const until = async (what, check, timeout = 5000) => {
    const deadline = Date.now() + timeout;
    while (!(await check())) {
      assert.ok(Date.now() < deadline, `timed out waiting for: ${what}`);
      await page.waitForTimeout(30);
    }
  };
  const shows = (board, text, timeout) =>
    until(`${board} shows "${text}"`, async () => (await screen(board)).has(text), timeout);
  const shot = async (name) => {
    await page.screenshot({ path: `${shots}${name}.png` });
    console.log(`  ${name}.png`);
  };
  const seat = page.locator('.seat[data-player="1"]');
  const press = (name) => seat.locator(`[data-button=${name}]`).click();

  await shows('dealer', 'BLACK JACK');
  for (let i = 0; i < 3; i++) await seat.locator('.slot').click();
  await shows('player1', '300 C', 10000);
  await shows('player2', '300 C', 10000); // the bot's own coins
  await shot('1-coins-in');

  await press('button1');
  await shows('player1', 'Place your bet', 10000);
  await seat.locator('.knob').hover();
  await page.mouse.wheel(0, -100);
  await until('the bet to change', async () => !(await screen('player1')).has('300 C'));
  await shot('2-betting');

  await press('button1');
  await shows('player1', 'HIT or STAND ?', 15000);
  await page.waitForTimeout(600);
  await shot('3-cards');
  await press('button1'); // hit once
  await until('a third card', () => page.evaluate(() => window.table.players[1].seat.cards.length === 3));
  await page.waitForTimeout(600);
  await shot('4-hit');
  await press('button2');

  let result;
  await until('a result', async () => {
    const s = await screen('player1');
    result = ['You Win', 'You Lose', 'You Draw'].find((text) => s.has(text));
    return result;
  }, 30000);
  await page.waitForTimeout(300);
  await shot('5-result');
  console.log(`  result: ${result}`);

  await shows('dealer', 'BLACK JACK', 12000);
  const expected = await page.evaluate(() => window.table.players[1].seat.credit);
  await shows('player1', `${expected} C`);

  // Top up so there is always something to pay out, then leave.
  for (let i = 0; i < 2; i++) await seat.locator('.slot').click();
  const total = expected + 200;
  await shows('player1', `${total} C`, 10000);
  await page.waitForTimeout(1300);
  await press('button2');
  const seen = [];
  await until('the payout', async () => {
    const s = await screen('creditor1');
    const n = s.has('Remaining ') ? s.number(': ') : null;
    if (n && seen.at(-1) !== n) seen.push(n);
    if (n === total / 100 - 1 && !seen.shot) {
      seen.shot = true;
      await shot('6-payout');
    }
    return seen.length > 0 && s.has('Coin : ');
  }, 15000);
  console.log(`  remaining: ${seen.join(', ')}`);
  assert.deepEqual([...seen], Array.from({ length: total / 100 }, (_, i) => total / 100 - i));
  await shows('player1', '0 C');

  // One person controlling both sides.
  await page.locator('.bot-toggle').click();
  await page.locator('.seat[data-player="2"] .slot').click();
  await until("Player 2's coin", () =>
    page.evaluate(() => window.table.players[2].seat.credit % 200 !== 0 || window.table.players[2].seat.credit > 0));
  await shot('7-bot-off');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390, 'no sideways scroll on a phone');
  await page.screenshot({ path: `${shots}8-phone.png`, fullPage: true });
  console.log('  8-phone.png');
  assert.deepEqual(errors, []);
  console.log('browser round passed');
} finally {
  await browser.close();
  server.close();
}
