// The riskiest part of the simulator, tested on one board alone: the creditor
// pays out coins from inside its receive callback, waiting in delay(), while its
// loop() keeps drawing the number of coins remaining.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board } from '../web/sim/board.js';
import creditor from '../web/wasm/creditor.mjs';
import { Screen } from './screen.mjs';

const CREDITOR_1 = [0x3c, 0x61, 0x05, 0x03, 0xb4, 0x50];
const PLAYER_1 = [0x3c, 0x71, 0xbf, 0x10, 0x5c, 0x3c];

function withdrawMessage(id, credit) {
  const view = new DataView(new ArrayBuffer(56)); // struct game_state_message
  view.setInt32(4, id, true);
  view.setInt32(52, credit, true);
  return new Uint8Array(view.buffer);
}

test('the screen counts down while the receive callback is paying out', async () => {
  let now = 0;
  const servo = [];
  const board = await Board.create(creditor, CREDITOR_1, {
    radioSend() {},
    random: () => 0,
    serial() {},
    servo: (_pin, degrees) => servo.push({ ms: Math.round(now / 1000), degrees }),
  });
  const runUntil = (ms, each = () => {}) => {
    while (board.nextWake <= ms * 1000) {
      now = board.nextWake;
      board.run(now);
      each();
    }
    now = ms * 1000;
  };

  runUntil(500);
  board.renderGlass();
  assert.ok(new Screen(board.glass).has('PLAYER1'), 'idle screen');
  assert.deepEqual(servo.splice(0).map((s) => s.degrees), [75]);

  board.receive(now, PLAYER_1, withdrawMessage(1, 400));
  const seen = [];
  runUntil(5500, () => {
    if (!board.renderGlass()) return;
    const n = new Screen(board.glass).number(': ');
    if (n !== null && n !== seen.at(-1)?.n) seen.push({ n, ms: Math.round(now / 1000) });
  });
  console.log('screen', JSON.stringify(seen));
  console.log('servo ', JSON.stringify(servo));

  assert.deepEqual(servo.map((s) => s.degrees), [0, 75, 0, 75, 0, 75, 0, 75]);
  // Each remaining count is drawn while that coin is still being pushed out.
  for (const [i, n] of [4, 3, 2, 1].entries()) {
    const drawn = seen.find((s) => s.n === n);
    assert.ok(drawn, `"Remaining : ${n}" was shown`);
    assert.ok(drawn.ms >= servo[i * 2].ms && drawn.ms < servo[i * 2 + 1].ms,
      `${n} was drawn mid-push`);
  }
});
