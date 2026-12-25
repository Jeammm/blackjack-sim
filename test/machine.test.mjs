// Whole-machine tests: the original firmware on all five boards, driven only
// through buttons, knobs and coin slots, and checked by reading the screens.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { seededRandom } from '../web/sim/machine.js';
import { cardNames, describe } from '../web/sim/messages.js';
import { createTable } from '../web/sim/table.js';
import { Screen } from './screen.mjs';

// Knobs are left alone, as on the real machine, unless a test asks for the page's
// habit of winding them back.
async function start(seed, { windKnobs = false } = {}) {
  const table = await createTable({ random: seededRandom(seed), botRandom: seededFraction(seed), windKnobs });
  const { machine, players } = table;
  const log = [];
  const payouts = [];
  const refused = [];
  machine.on('message', (m) => log.push({ ...m, text: describe(m) }));
  machine.on('payout', ({ player }) => payouts.push({ player, ms: machine.ms }));
  machine.on('coin', (e) => e.status === 'refused' && refused.push(e));

  const screen = (board) => {
    machine.boards[board].renderGlass();
    return new Screen(machine.boards[board].glass);
  };
  // Runs until a screen shows what we expect. Screens redraw 20 times a second,
  // so a single look could catch one half drawn.
  const until = (what, check, timeout = 3000) => {
    const deadline = machine.ms + timeout;
    while (!check()) {
      assert.ok(machine.ms < deadline, `timed out waiting for: ${what}`);
      machine.advance(10);
    }
  };
  const shows = (board, text, timeout) =>
    until(`${board} shows "${text}"`, () => screen(board).has(text), timeout);
  const credit = (id, amount, timeout) =>
    shows(`player${id}`, `${amount} C`, timeout);

  machine.advance(500);
  return { ...table, machine, players, log, payouts, refused, screen, until, shows, credit };
}

function seededFraction(seed) {
  const next = seededRandom(seed);
  return () => next() / 2 ** 32;
}

// Both seats: coins in, ready, knob turned. Stops just before the bets are placed.
function dealIn(t, coins, clicks) {
  const both = [t.players[1], t.players[2]];
  for (const p of both) for (let i = 0; i < coins; i++) p.coinSlot.insert();
  t.credit(1, coins * 100, 10000);
  t.credit(2, coins * 100, 10000);
  for (const p of both) p.button1.tap();
  t.shows('player1', 'Place your bet');
  t.shows('player2', 'Place your bet');
  for (const p of both) p.knob.turn(clicks);
  t.until('bets on screen', () => both.every((p) => t.screen(`player${p.id}`).number(': ') !== null));
  t.machine.advance(300);
}

test('the display chip starts as 128x32 on 64-row glass, like the photos', async () => {
  const t = await start(1);
  t.shows('dealer', 'BLACK JACK');
  const { glass } = t.machine.boards.dealer;
  const litRows = new Set();
  glass.forEach((lit, i) => lit && litRows.add(Math.floor(i / 128)));
  assert.ok([...litRows].every((row) => row % 2 === 1), 'only every second row can light');
  assert.ok(Math.max(...litRows) > 50, 'the image fills the height of the glass');
});

test('each board finds its own ID from its MAC address', async () => {
  const t = await start(1);
  t.shows('player1', 'P1');
  t.shows('player2', 'P2');
  t.shows('creditor1', 'PLAYER1');
  t.shows('creditor2', 'PLAYER2');
});

test('coins become credit, and none are lost when dropped quickly', async () => {
  const t = await start(1);
  for (let i = 0; i < 5; i++) t.players[1].coinSlot.insert();
  t.players[2].coinSlot.insert();
  t.credit(1, 500, 10000);
  t.credit(2, 100);
  t.shows('creditor1', 'Coin : 5');
  t.shows('creditor2', 'Coin : 1');
  assert.equal(t.log.filter((m) => m.data.deposit && m.from === 'creditor1').length, 5);
});

test('a short tap registers exactly once', async () => {
  const t = await start(1);
  dealIn(t, 2, 1);
  t.players[1].button1.tap();
  t.players[2].button1.tap();
  t.shows('dealer', 'HIT or STAND ?');
  t.machine.advance(500);
  t.players[1].button1.tap();
  t.machine.advance(2000);
  assert.equal(t.log.filter((m) => m.from === 'player1' && m.text === 'Hit').length, 1);
});

// Seeds picked so that standing on two cards gives each result. The totals are
// worked out by hand from the cards.
for (const { seed, cards1, cards2, dealer, points, result1, result2, credit1, credit2 } of [
  // 6+10=16 loses and 10+10=20 wins against 3+10+4=17
  { seed: 8, cards1: '6 K', cards2: 'K 10', dealer: '3 Q 4', points: 17, result1: 'You Lose', result2: 'You Win', credit1: 100, credit2: 500 },
  // 10+7=17 draws and 5+10=15 loses against 7+10=17
  { seed: 12, cards1: 'Q 7', cards2: '5 Q', dealer: '7 J', points: 17, result1: 'You Draw', result2: 'You Lose', credit1: 300, credit2: 100 },
  // the dealer busts on 9+3+10=22, so both win
  { seed: 9, cards1: '4 3', cards2: 'A 4', dealer: '9 3 10', points: 22, result1: 'You Win', result2: 'You Win', credit1: 500, credit2: 500 },
]) {
  test(`full round, seed ${seed}: ${result1} / ${result2}`, async () => {
    const t = await start(seed);
    dealIn(t, 3, 1); // the first ever click bets 200, see README
    assert.equal(t.screen('player1').find('Bet amount') !== null, true);
    t.players[1].button1.tap();
    t.players[2].button1.tap();
    t.shows('player1', 'HIT or STAND ?', 5000);
    t.shows('player2', 'HIT or STAND ?');
    t.machine.advance(500);

    const deal = t.log.findLast((m) => m.to === 'player1').data;
    assert.equal(cardNames(deal.cards[1]), cards1);
    assert.equal(cardNames(deal.cards[2]), cards2);

    t.players[1].button2.tap();
    t.shows('player1', 'YOU PICKED STAND');
    t.players[2].button2.tap();
    t.shows('player1', result1, 5000);
    t.shows('player2', result2);
    t.until('dealer points', () => t.screen('dealer').number('Point: ') === points);
    const end = t.log.findLast((m) => m.to === 'player1');
    assert.equal(cardNames(end.data.dealerCards), dealer);

    // The dealer waits 10 seconds in delay(), then everything resets.
    t.machine.advance(9000);
    assert.ok(t.screen('player1').has(result1), 'result still shown after 9 s');
    t.shows('dealer', 'BLACK JACK');
    const reset = t.log.findLast((m) => m.to === 'player1');
    assert.ok(Math.abs(reset.ms - end.ms - 10000) < 150, 'reset 10 s after the result');
    t.credit(1, credit1);
    t.credit(2, credit2);
    assert.equal(t.players[1].seat.credit, credit1);
    assert.equal(t.players[2].seat.credit, credit2);
  });
}

test('hitting draws one card at a time and five cards stand by themselves', async () => {
  const t = await start(9);
  dealIn(t, 2, 1);
  t.players[1].button1.tap();
  t.players[2].button1.tap();
  t.shows('player1', 'HIT or STAND ?', 5000);
  t.machine.advance(500);
  for (const count of [3, 4, 5]) {
    t.players[1].button1.tap();
    t.until(`${count} cards`, () => t.players[1].seat.cards.length === count);
    t.machine.advance(900);
  }
  t.shows('player1', 'YOU PICKED STAND');
});

test('leaving pays out every coin while "Remaining" counts down', async () => {
  const t = await start(1);
  for (let i = 0; i < 4; i++) t.players[1].coinSlot.insert();
  t.credit(1, 400, 10000);
  t.machine.advance(1500);

  t.players[1].button2.tap();
  const seen = [];
  t.until('the payout to finish', () => {
    const s = t.screen('creditor1');
    // "Remaining : " wraps, so the number is on the second line after ": ".
    const n = s.has('Remaining ') ? s.number(': ') : null;
    if (n && seen.at(-1) !== n) seen.push(n);
    return t.payouts.length === 4 && s.has('Coin : 0');
  }, 8000);
  assert.deepEqual(seen, [4, 3, 2, 1]);
  assert.ok(t.payouts.every((p) => p.player === 1));
  t.credit(1, 0);
});

test('a coin dropped in during a payout still counts', async () => {
  const t = await start(1);
  for (let i = 0; i < 3; i++) t.players[1].coinSlot.insert();
  t.credit(1, 300, 10000);
  t.machine.advance(1500);
  t.players[1].button2.tap();
  t.until('the payout to start', () => t.payouts.length === 1);
  t.players[1].coinSlot.insert();
  t.credit(1, 100);
  t.until('all coins paid', () => t.payouts.length === 3, 5000);
});

test('the slot refuses coins during a hand, so cards are never blanked', async () => {
  const t = await start(8);
  dealIn(t, 2, 1);
  assert.equal(t.players[1].coinSlot.insert(), false);
  assert.equal(t.refused.length, 1);
  t.machine.advance(3000);
  assert.equal(t.players[1].seat.credit, 200);
});

test('coins still queued when a round starts are handed back', async () => {
  const t = await start(8);
  t.players[2].coinSlot.insert();
  for (let i = 0; i < 9; i++) t.players[1].coinSlot.insert();
  t.machine.advance(1000);
  t.players[1].button1.tap();
  t.players[2].button1.tap();
  t.shows('player1', 'Place your bet', 5000);
  t.machine.advance(5000);
  const kept = t.players[1].seat.credit / 100;
  assert.equal(kept + t.refused.reduce((n, e) => n + e.count, 0), 9);
  assert.equal(t.screen('player1').has(`${kept * 100} C`), true);
});

test('the manual eject button pushes out one coin per press', async () => {
  const t = await start(1);
  t.players[2].eject.tap();
  t.machine.advance(3000);
  assert.deepEqual(t.payouts.map((p) => p.player), [2]);
});

test('knob quirk: at 10 it cannot raise the bet until it is turned back', async () => {
  const t = await start(1);
  t.players[1].knob.turn(9); // to 10 before the round
  t.machine.advance(500);
  dealIn(t, 3, 0);
  t.players[1].knob.turn(1);
  t.machine.advance(500);
  assert.ok(t.screen('player1').has('300 C'), 'bet stays 0, so all 300 remain');
  t.players[1].knob.turn(-1);
  t.machine.advance(300);
  t.players[1].knob.turn(1);
  t.machine.advance(500);
  const bet = t.screen('player1');
  assert.ok(bet.has('200 C') && bet.has('100 C'), 'now 100 is bet and 200 remain');
});

test('with knobs wound back, every bet can be reached in every round', async () => {
  const t = await start(3, { windKnobs: true });
  const [p1, p2] = [t.players[1], t.players[2]];
  t.machine.advance(1500);
  for (const p of [p1, p2]) for (let i = 0; i < 9; i++) p.coinSlot.insert();
  t.until('the coins', () => p1.seat.credit === 900 && p2.seat.credit === 900, 20000);
  for (const [bet1, bet2] of [[100, 300], [900, 100], [200, 0], [100, 200]]) {
    for (const p of [p1, p2]) p.button1.tap();
    t.until('betting', () => p1.isBetting && p2.isBetting, 5000);
    assert.equal(p1.turnKnob(-3), 0, 'the bet starts at 0');
    const most = p1.maxBet;
    p1.turnKnob(50); // straight away and too far
    assert.equal(p1.bet, most);
    t.machine.advance(700);
    assert.ok(t.screen('player1').has(`${most} C`), `the screen shows a bet of ${most}`);
    const bet = Math.min(bet1, most);
    p1.turnKnob((bet - p1.bet) / 100);
    p2.turnKnob(Math.min(bet2, p2.maxBet) / 100);
    const expected2 = p2.bet;
    t.machine.advance(1000);
    for (const p of [p1, p2]) p.button1.tap();
    t.until('cards', () => p1.seat.phase === 2 && p2.seat.phase === 2, 5000);
    // seat.bet is what the firmware told the dealer.
    assert.deepEqual([p1.seat.bet, p2.seat.bet], [bet, expected2]);
    t.machine.advance(500);
    for (const p of [p1, p2]) p.button2.tap();
    t.until('the next round', () => p1.seat.phase === 0 && p1.seat.cards.length === 0, 20000);
    t.machine.advance(300);
    if (p1.seat.credit === 0) return;
  }
});

test('the bot plays Player 2 through several rounds', async () => {
  const t = await start(5, { windKnobs: true });
  t.bot.enabled = true;
  const p1 = t.players[1];
  for (let i = 0; i < 9; i++) p1.coinSlot.insert();
  t.until('nine coins', () => p1.seat.credit === 900, 20000);
  for (let round = 1; round <= 4; round++) {
    p1.button1.tap();
    t.until('betting', () => p1.seat.phase === 1, 15000);
    t.machine.advance(500);
    p1.button1.tap();
    t.until('playing', () => p1.seat.phase === 2, 15000);
    t.machine.advance(500);
    p1.button2.tap();
    t.until('result', () => p1.seat.phase === 3, 30000);
    t.until('next round', () => p1.seat.phase === 0, 11000);
    const bet = t.log.findLast((m) => m.from === 'player2' && m.data.state === 1).data.bet;
    assert.ok(bet >= 100, `bot bet ${bet} in round ${round}`);
    t.machine.advance(100);
    t.credit(2, t.players[2].seat.credit);
  }
});
