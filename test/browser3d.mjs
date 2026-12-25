// Plays the 3D machine in a real browser with real mouse input on the 3D parts,
// and saves screenshots to test/screenshots/. Without a graphics card a frame can
// take a second, so this waits for states, not times.
import assert from 'node:assert/strict';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { serve } from '../scripts/serve.mjs';

const part = process.argv[2]; // 'desktop' or 'phone' runs only that half

const shots = fileURLToPath(new URL('./screenshots/', import.meta.url));
mkdirSync(shots, { recursive: true });

const server = await serve(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const errors = [];

async function open(options, query) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(`http://127.0.0.1:${server.address().port}/?${query}`);
  await page.locator('.loading.done').waitFor({ state: 'attached' });
  return page;
}

try {
  const shot = async (name, on) => {
    await on.screenshot({ path: `${shots}${name}.png` });
    console.log(`  ${name}.png`);
  };
  if (part !== 'phone') {
    const page = await open({ viewport: { width: 1280, height: 800 } }, 'quality=low&dpr=0.6');
    const you = () => page.evaluate(() => {
      const { table, coins } = window.game;
      const { seat, knob, coinsInHand } = table.players[1];
      return { ...seat, credit: seat.credit, bet: seat.bet, cards: seat.cards.length, hasBet: seat.hasBet, result: seat.result,
        phase: seat.phase, clicks: knob.clicks, coinsInHand, purse: coins.count('purse', 1), tray: coins.count('tray', 1) };
    });
    const until = async (what, check, timeout = 90000) => {
      const deadline = Date.now() + timeout;
      let state;
      while (!check((state = await you()))) {
        assert.ok(Date.now() < deadline, `timed out waiting for: ${what}, at ${JSON.stringify(state)}`);
        await page.waitForTimeout(100);
      }
      return state;
    };
    const look = async (position, target) => {
      await page.evaluate((a) => window.game.controls.current.setLookAt(...a, false), [...position, ...target]);
      // On a slow computer the next frame, which moves the camera, can take a while.
      await page.waitForFunction(([x, y, z]) => {
        const { position: p } = window.game.controls.current.camera;
        return Math.hypot(p.x - x, p.y - y, p.z - z) < 0.01;
      }, position, { polling: 100 });
      await page.waitForTimeout(800);
    };
    // Where a point of the machine is on the page.
    const at = (point) => page.evaluate((p) => {
      const { camera } = window.game.controls.current;
      camera.updateMatrixWorld();
      const v = camera.position.clone().set(...p).project(camera);
      return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
    }, point);
    const click = async (point, hold = 0) => {
      await page.mouse.move(...(await at(point)));
      await page.mouse.down();
      await page.waitForTimeout(hold);
      await page.mouse.up();
    };
    const COIN_SLOT = [-10.1, 21.2, 13.3];
    const HIT = [-2.4, 31.9, 5.0], STAND = [-2.9, 32.0, 0.6], KNOB = [-11.4, 33.2, 3.5];
    const atSeat = () => look([-3.2, 78, 50], [-1.8, 33, -5]);
    const inFront = () => look([-22, 26, 62], [-10, 14, 12]);
    const button = (name) => page.getByRole('button', { name, exact: true });
    const frames = () => page.evaluate(() => window.frames3d ?? 0);
    await page.evaluate(() => {
      window.frames3d = 0;
      window.game.loop.onFrame(() => window.frames3d++);
    });

    await page.getByRole('heading', { name: 'How to play' }).waitFor();
    await shot('3d-0-how-to-play', page);
    await button('Start playing').click();
    await page.locator('dialog').waitFor({ state: 'detached' });

    // Nothing moves, so nothing is drawn (once the bot has put its coins in).
    await page.waitForFunction(() => window.game.table.players[2].seat.credit === 300);
    await page.waitForTimeout(3000);
    const still = await frames();
    await page.waitForTimeout(3000);
    assert.equal(await frames(), still, 'no frames are drawn while nothing changes');

    // Turning the view: dragging the background orbits and presses nothing.
    const angle = () => page.evaluate(() => window.game.controls.current.azimuthAngle);
    const before = await angle();
    await page.mouse.move(60, 460);
    await page.mouse.down();
    for (let x = 60; x <= 360; x += 60) await page.mouse.move(x, 460);
    await page.mouse.up();
    await page.waitForTimeout(1500);
    assert.ok(Math.abs((await angle()) - before) > 0.5, 'dragging turns the view');
    assert.equal((await you()).coinsInHand, 0);
    await shot('3d-1-turned', page);

    await inFront();
    for (let coins = 1; coins <= 3; coins++) {
      await click(COIN_SLOT);
      await until(`${coins * 100} credits`, (s) => s.credit === coins * 100);
    }
    await shot('3d-2-paid-in', page);

    // Betting: the knob by hand, then the slider and buttons, which turn it too.
    await atSeat();
    await click(HIT);
    await until('betting', (s) => s.phase === 1);
    const start = await angle();
    const drag = async (pixels) => {
      const [x, y] = await at(KNOB);
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + pixels, y, { steps: 5 });
      await page.mouse.up();
    };
    const bet = () => page.evaluate(() => window.game.table.players[1].bet);
    await drag(400);
    assert.equal(await bet(), 300, 'the knob stops at everything');
    await drag(-21);
    assert.equal(await bet(), 200, 'and answers at once when turned back');
    assert.equal(await angle(), start, 'and does not turn the view');
    await button('Bet 100 less').click();
    assert.equal(await bet(), 100);
    await page.getByRole('slider', { name: 'Bet' }).fill('300');
    assert.equal(await bet(), 300);
    await button('100').click();
    assert.equal(await bet(), 100);
    await page.waitForTimeout(1500);
    await shot('3d-3-betting', page);
    await button('Bet 100').click();
    await until('the cards', (s) => s.cards >= 2);
    assert.equal((await you()).bet, 100, 'the firmware took the bet that was shown');
    await page.waitForTimeout(1500);
    await shot('3d-4-cards', page);
    await click(STAND);
    const { result } = await until('a result', (s) => s.result);
    console.log(`  result: ${result}`);
    await page.locator(`.marker.result.${result}`).first().waitFor({ state: 'attached', timeout: 3000 });
    assert.equal(await page.locator('.marker.result').count(), 2, 'for both players');
    await page.waitForTimeout(1000);
    await shot('3d-5-result', page);
    await until('the next round', (s) => s.phase === 0);

    // Cash out with the panel, take the coins from the machine.
    const total = (await you()).credit;
    await button('Cash out').click();
    await look([-22, 20, 44], [-11, 4, 10]);
    await until('the payout', (s) => s.tray === total / 100);
    await shot('3d-6-paid-out', page);
    const { purse } = await you();
    await click([-10.9, 3.4, 11.5]);
    await until('the coins back in the pile', (s) => s.tray === 0 && s.purse === purse + total / 100);

    // Two players each get a panel and a big screen.
    await button('Two players').click();
    await page.locator('.console[data-player="2"]').waitFor();
    assert.equal(await page.locator('.big-screen canvas').count(), 3);
    await button('Follow the game').click();
    await page.waitForTimeout(6000);
    await shot('3d-7-two-players', page);

    await button('Inside').click();
    const settled = async () => {
      for (let last = -1; last !== (last = await frames()); ) await page.waitForTimeout(1500);
    };
    await settled();
    await shot('3d-8-inside', page);
    // The look inside: a card for every part, then back out.
    await page.getByRole('button', { name: 'Coin acceptor, Player 2' }).click();
    const card = page.locator('.tour-card');
    await card.getByRole('heading', { name: 'Coin acceptor' }).waitFor();
    for (let stops = 2; stops <= 9; stops++) {
      await card.getByRole('button', { name: /^Next/ }).click();
      await card.getByText(`${stops} of 9`).waitFor();
      if (stops <= 6) await card.getByRole('button', { name: 'Player 2', pressed: true }).waitFor(); // still on that side
    }
    await settled();
    await shot('3d-8-tour', page);
    await page.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });
    await button('Under the lid').click();
    await settled();
    await shot('3d-8-under', page);

    // Everything in About can be pressed.
    await button('About').click();
    const [popup] = await Promise.all([page.waitForEvent('popup'), page.getByRole('link', { name: 'Firmware and build notes' }).click()]);
    await popup.close();
    await shot('3d-9-about', page);
    await page.getByRole('button', { name: /Play the video/ }).click();
    await page.locator('dialog iframe').waitFor();
    await button('Close').click();
    await page.locator('dialog').waitFor({ state: 'detached' });
    await page.close();
  }

  if (part !== 'desktop') {
    const phone = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 'dpr=1');
    await phone.getByRole('button', { name: 'Start playing' }).tap();
    await phone.waitForTimeout(3000);
    assert.equal(await phone.evaluate(() => document.documentElement.scrollWidth), 390, 'no sideways scroll on a phone');
    await shot('3d-10-phone', phone);
    await phone.getByRole('button', { name: 'Insert coin' }).tap();
    await phone.waitForFunction(() => window.game.table.players[1].seat.credit === 100);
    await phone.getByRole('button', { name: 'Ready', exact: true }).tap();
    await phone.waitForFunction(() => window.game.table.players[1].isBetting);
    await phone.waitForTimeout(6000);
    await shot('3d-11-phone-bet', phone);
  }
  // YouTube's own player may log errors on a machine without a video decoder.
  assert.deepEqual(errors.filter((e) => !/youtube|google|net::ERR/i.test(e)), []);
  console.log('3D round passed');
} finally {
  await browser.close();
  server.close();
}
