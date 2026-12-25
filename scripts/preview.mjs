// Takes the picture that is shown when the link is shared: web/public/preview.jpg.
// Run after a build: node scripts/preview.mjs
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';
import { serve } from './serve.mjs';

const file = fileURLToPath(new URL('../web/public/preview.jpg', import.meta.url));
const server = await serve(0);
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  page.setDefaultTimeout(90000);
  await page.addInitScript(() => localStorage.setItem('blackjack-how-to-play', '1'));
  await page.goto(`http://127.0.0.1:${server.address().port}/?quality=high&dpr=2`);
  await page.locator('.loading.done').waitFor({ state: 'attached' });
  await page.addStyleTag({ content: `
    .top, .consoles, .hover-label { visibility: hidden !important; }
    .share { position: fixed; inset: 0; z-index: 9; display: flex; flex-direction: column; justify-content: center; padding-left: 64px;
      color: #fff6e6; background: linear-gradient(90deg, rgba(20, 16, 30, .88), rgba(20, 16, 30, .6) 34%, transparent 56%); }
    .share img { width: 92px; margin-bottom: 26px; }
    .share b { font-size: 74px; line-height: .98; font-weight: 700; }
    .share span { margin-top: 24px; font-size: 30px; line-height: 1.25; font-weight: 500; }` });
  await page.evaluate(() => {
    document.body.insertAdjacentHTML('beforeend', `<div class="share"><img src="favicon.svg" alt="">
      <b>Cardboard<br>Blackjack<br>Machine</b><span>Five ESP32 boards, one cardboard box.<br>Play it in 3D.</span></div>`);
    const { camera } = window.game.controls.current;
    camera.setViewOffset(1200, 630, -255, 0, 1200, 630); // the machine to the right
    window.game.controls.current.setLookAt(-46, 66, 112, 0, 20, 0, false);
  });
  await page.waitForTimeout(6000);
  await page.screenshot({ path: file, type: 'jpeg', quality: 88 });
} finally {
  await browser.close();
  server.close();
}
