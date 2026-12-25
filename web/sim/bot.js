// Plays Player 2 by pressing buttons, turning the knob and dropping coins. It
// knows only its own seat and whether Player 1 has pressed Ready, which the
// dealer's screen shows.
import { PHASE } from './messages.js';

const THINK_MS = 900;
const START_COINS = 3;
const CASH_OUT_AT = 1000;

export function handTotal(cards) {
  const hard = cards.reduce((sum, c) => sum + Math.min(c, 10), 0);
  return cards.includes(1) && hard + 10 <= 21 ? hard + 10 : hard;
}

export class Bot {
  #enabled = false;
  #target = null; // knob clicks still to turn for this bet
  #actedOn = null; // the situation the bot last pressed a button for

  constructor(machine, { seat, opponent, controls, random = Math.random }) {
    Object.assign(this, { machine, seat, opponent, controls, random });
    this.#think();
  }

  get enabled() {
    return this.#enabled;
  }

  set enabled(value) {
    this.#enabled = value;
    this.#target = null;
    this.#actedOn = null; // someone else may have played since
  }

  #think() {
    if (this.#enabled) this.#act();
    this.machine.after(THINK_MS, () => this.#think());
  }

  // Presses once per situation, then waits for the machine to react.
  #press(button, situation) {
    if (this.#actedOn === situation) return;
    this.#actedOn = situation;
    button.tap();
  }

  #act() {
    const { seat, controls } = this;
    const { button1, button2 } = controls;
    const coinsPending = controls.coinSlot.waiting > 0 || controls.coinsInHand > 0;

    if (seat.phase === PHASE.READY) {
      this.#target = null;
      if (seat.isReady) return;
      if (seat.credit >= CASH_OUT_AT) this.#press(button2, 'leave');
      else if (seat.credit === 0) {
        if (!coinsPending && this.#actedOn !== 'coins') {
          this.#actedOn = 'coins';
          for (let i = 0; i < START_COINS; i++) controls.dropCoin();
        }
      } else if (!coinsPending && this.opponent.isReady) this.#press(button1, 'ready');
    } else if (seat.phase === PHASE.BET && !seat.hasBet) {
      this.#target ??= 1 + Math.floor(this.random() * 3);
      if (this.#target > 0) {
        controls.turnKnob(1);
        this.#target--;
      } else this.#press(button1, 'bet');
    } else if (seat.phase === PHASE.PLAY && !seat.hasStood) {
      const hit = handTotal(seat.cards) < 17;
      this.#press(hit ? button1 : button2, `cards ${seat.cards.length}`);
    }
  }
}
