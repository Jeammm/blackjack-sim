// What someone sitting at the machine knows: worked out from the messages to and
// from their own controller, which are also what its screen shows.
import { PHASE, RESULTS } from './messages.js';

export class Seat {
  phase = PHASE.READY;
  credit = 0;
  bet = 0;
  isReady = false;
  hasBet = false;
  hasStood = false;
  cards = [];
  dealerCards = [];
  result = null;

  constructor(machine, id) {
    const player = `player${id}`;
    machine.on('message', ({ from, to, data }) => {
      if (from === player) this.#sent(to, data);
      else if (to === player) this.#received(id, data);
    });
  }

  #sent(to, data) {
    if (to !== 'dealer') this.credit = 0; // Leave: everything is paid out
    else if (data.state === PHASE.READY) this.isReady = true;
    else if (data.state === PHASE.BET) {
      this.hasBet = true;
      this.bet = data.bet;
    } else if (!data.hit) this.hasStood = true;
  }

  #received(id, data) {
    if (data.fromCoinBox) {
      this.credit += data.deposit;
      return;
    }
    this.phase = data.phase;
    this.cards = data.cards[id];
    this.dealerCards = data.dealerCards;
    if (this.cards.length === 5) this.hasStood = true; // the firmware stands for you
    if (data.phase === PHASE.READY) {
      Object.assign(this, { isReady: false, hasBet: false, hasStood: false, bet: 0, result: null });
    } else if (data.phase === PHASE.RESULT) {
      this.result = RESULTS[data.results[id]];
      if (this.result === 'win') this.credit += this.bet;
      if (this.result === 'lose') this.credit -= this.bet;
    }
  }
}
