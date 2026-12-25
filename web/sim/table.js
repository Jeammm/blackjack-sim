// The whole machine with its controls, two seats and the bot.
import { Bot } from './bot.js';
import { Button, CoinSlot, Knob } from './controls.js';
import { Machine } from './machine.js';
import { PHASE } from './messages.js';
import { Seat } from './seat.js';

// The knob's counter runs from 1 to 10 and one step is 100 credits.
const STEP = 100;
const MAX_BET = 900;

// windKnobs: turn each knob back to its lowest step before every bet. The firmware
// clears the bet between rounds but not the knob's counter, which stops at 10, so
// on the real machine a knob left at 8 can only raise the next bet twice.
export async function createTable({ random, botRandom, windKnobs = true } = {}) {
  const machine = await Machine.create({ random });

  const makePlayer = (id) => {
    const player = `player${id}`;
    const creditor = `creditor${id}`;
    const seat = new Seat(machine, id);
    const eject = new Button(machine, creditor, 4);
    return {
      id,
      seat,
      // A page can replace dropCoin to show the coin on its way to the slot.
      dropCoin() {
        this.coinSlot.insert();
      },
      coinsInHand: 0,
      get isBetting() {
        return seat.phase === PHASE.BET && !seat.hasBet;
      },
      get maxBet() {
        return Math.min(seat.credit, MAX_BET);
      },
      // The bet on the player's screen. Before it is placed, the knob says what it is.
      get bet() {
        return this.isBetting ? (this.knob.position - 1) * STEP : seat.bet;
      },
      // Turns the knob, but not past a bet of nothing or everything. Returns the
      // clicks turned.
      turnKnob(clicks) {
        if (!this.isBetting) return 0;
        const now = this.bet / STEP;
        const turned = Math.min(this.maxBet / STEP, Math.max(0, now + clicks)) - now;
        this.knob.turn(turned);
        return turned;
      },
      button1: new Button(machine, player, 4), // Ready / Bet / Hit
      button2: new Button(machine, player, 5), // Leave / Stand
      knob: new Knob(machine, player, 34, 35),
      eject,
      coinSlot: new CoinSlot(machine, creditor, 23, {
        eject,
        isOpen: () => seat.phase === PHASE.READY,
      }),
    };
  };

  const players = { 1: makePlayer(1), 2: makePlayer(2) };
  if (windKnobs) {
    for (const { id, knob } of Object.values(players)) {
      // The firmware first hears of the knob when it is turned, and until then takes
      // its position to be 0, which would make the first click bet 200.
      machine.after(1000, () => {
        knob.turn(1);
        knob.wind();
      });
      machine.on('message', ({ to, data }) => {
        if (to !== `player${id}` || data.fromCoinBox) return;
        if (data.phase === PHASE.READY || data.phase === PHASE.BET) knob.wind();
      });
    }
  }
  const bot = new Bot(machine, {
    seat: players[2].seat,
    opponent: players[1].seat,
    controls: players[2],
    random: botRandom,
  });

  // A coin drops into the tray each time a servo swings from rest to 0 degrees.
  const servo = { creditor1: 75, creditor2: 75 };
  machine.on('servo', ({ board, degrees }) => {
    if (degrees === 0 && servo[board] !== 0) machine.emit('payout', { player: Number(board.at(-1)) });
    servo[board] = degrees;
  });

  return { machine, players, bot };
}
