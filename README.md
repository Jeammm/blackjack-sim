# ESP32 Blackjack Machine simulator

Runs the original firmware of the
[blackjack machine](https://github.com/Jeammm/bid-leaw-ruay-suay-leaw-kunn) in the
browser: five boards, three unmodified sketches, compiled to WebAssembly. Only the
hardware layer is replaced.

## Run it

```sh
npm install
npm run build                       # builds the page into dist/
npm start                           # http://localhost:8000
npm start -- 8000 0.0.0.0           # also reachable from the network
npm run dev                         # while editing
npm test                            # whole-machine tests, about 3 seconds
npm run test:browser                # plays rounds in Chromium, saves test/screenshots/
```

`/` is the 3D machine, `/plain.html` the same machine as a flat page, and `/how.html` the
story of how it is made. A browser that cannot draw in 3D is sent to the flat page.
`?quality=low` draws fewer pixels and coarser shadows, as on phones.

To rebuild the WebAssembly (needs Docker) or the textures (Python with numpy, scipy
and Pillow): `npm run deps`, then `npm run build:wasm` or `npm run build:textures`.

## How it works

| Path | What it is |
|---|---|
| `firmware/` | The original repo, pinned and never edited |
| `vendor/` | Real Adafruit GFX and SSD1306, ezButton, ESP32RotaryEncoder, and the text and `random()` code of the ESP32 Arduino core |
| `shim/board.cpp` | One ESP32: tasks, time, GPIO, interrupts, ESP-NOW, I2C, servo |
| `shim/ssd1306_chip.cpp` | The display controller and its glass, fed by the library's I2C bytes |
| `scripts/sketch.mjs` | Joins `.ino` files and adds prototypes, like the Arduino builder |
| `web/sim/` | Clock, radio, buttons, knobs, coin slots and the bot, with no page code |
| `web/app/` | The 3D machine (react-three-fiber). `layout.js` has every measurement, in cm |
| `web/app/tour.js` | The parts explained in the look inside |
| `web/plain.*`, `web/how.*` | The flat page, and How it’s made |
| `scripts/textures.py` | Makes `web/public/tex/` from the photos in `firmware/info/images/` |

**Concurrency.** Each board is its own WebAssembly instance with three tasks, as on
the ESP32: `loop()`, the Wi-Fi task that runs ESP-NOW callbacks, and the timer task
the knob library uses. Each task is an Emscripten fiber with its own stack, so
`delay()` in a callback suspends only that callback. Workers with Atomics would also
work, but need cross-origin isolation headers, which get in the way of embeds such as
YouTube, and their timing is not repeatable.

**Time is virtual.** The page advances the clock by the time since the last frame.
Tests advance it as fast as they can, so runs with the same seed are identical. While
the tab is hidden, the machine pauses.

**Screens.** The firmware sets the display up as 128x32, but the modules have 64-row
glass, so the image is double height with every second row dark. The photos show the
same. The library's deprecated constructor also leaves the I2C bus at 100 kHz, so
screens redraw about 20 times a second.

**Differences from the hardware**
- Tasks switch only when one waits, not in the middle of a statement.
- A task keeps the I2C bus for a whole frame. The real driver locks each transfer, so
  two tasks drawing at once could mix frames.
- Short button taps are stretched to 420 ms (see below).
- Coins are fed in 1.6 s apart, because the firmware misses a coin that arrives while
  it is still busy with the last one. During a hand they are handed back.
- The coin boxes never run out of coins to pay out.

## The 3D model

Sizes and prints come from the photos of the machine, including the coin acceptors, the
honeycomb-board braces behind the controllers, and the inside. The coins on show are
scenery: a coin counts once it is in the slot, and coins come out when the simulated
servo pushes. The purses on the desk refill themselves.
The wiring inside follows `info/images/creditor_board.png`: `breadboard.js` has the holes,
and `creditorWires` in `Inside.jsx` says what is plugged in where. The dealer's ESP32 is on the
back of its panel (`DealerBoard.jsx`) and the players' hang under the lid (`PlayerBoards.jsx`). A 12 V socket on Player 2's side feeds the coin acceptors, and a
power bank on the floor feeds the ESP32s.

**Drawing costs nothing while nothing moves.** `loop.js` draws a frame only when a coin,
a part, the camera or a screen changes. Parts that never move are merged into one mesh
per material (`Merged.jsx`), shadows are redrawn only when something that casts them
moves, and if a computer still cannot keep up, `Driver.jsx` lowers the resolution.

## Firmware quirks, left as they are

- **One Hit can draw several cards.** If the button is let go within about 50 ms of the
  250 ms debounce ending, `isPressed()` stays true for 250 ms more. A Hit held for
  320 ms filled the hand to five cards.
- **You can still Hit after Stand**, until the other player stands.
- **The knob's counter stops at 10 and is never reset**, while the bet goes back to 0 each
  round. A knob left at 8 can only raise the next bet twice, and at 10 it must be turned
  back first. The first click after power-on also bets 200, not 100. The page avoids both
  by winding the knob back before each bet, as a careful player could
  (`windKnobs` in `web/sim/table.js`). So the most it can bet is 900.
- A coin inserted during a hand blanks the player's cards until the dealer's next message.
- A coin inserted within a second of the previous one is not counted.

## Deployment

Vercel builds each push to `main` with `npm run build` and serves `dist/`
(`vercel.json`). The WebAssembly and the textures are committed, so a build needs
only Node. To take up a firmware change, update its commit in `scripts/fetch-deps.sh`,
run `npm run deps` and `npm run build:wasm`, and commit `web/wasm/`.

The published site counts visits with Vercel Web Analytics, which uses no cookies
(`web/app/analytics.js`). It has to be turned on in the project's Analytics tab.

## Licences

Adafruit GFX and SSD1306 and ezButton are BSD, ESP32RotaryEncoder is MIT, and the ESP32
Arduino core parts are LGPL 2.1. The room photo (`newman_cafeteria`) and desk texture
(`oak_veneer_01`) are CC0, from Poly Haven. The coin sounds
(`web/app/coins.mp3`) are cut from CC0 recordings on freesound.org: 696745 by Krokulator, 369856 by
SpliceSound, 400116 by The-Sacha-Rush and 186391 by jeicob22. Everything in the published page is listed in
`web/public/THIRD_PARTY_NOTICES.txt`, written by `scripts/notices.py`.
