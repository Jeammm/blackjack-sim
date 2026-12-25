// The physical parts a person touches. They only ever move pins, with the timing
// the firmware needs.

// The firmware ignores a button until it has been stable for 250 ms. It must then
// stay down for one more loop() (about 50 ms), or ezButton repeats the press, and
// one Hit could draw two cards. Shorter taps are stretched to a clean press.
const HOLD_MS = 420;

export class Button {
  isDown = false;
  #lowAt = 0;
  #freeAt = 0;
  #held = false;

  constructor(machine, board, pin) {
    Object.assign(this, { machine, board, pin });
  }

  down() {
    const { machine } = this;
    if (this.#held || this.#freeAt - machine.ms > HOLD_MS) return; // one press may wait
    this.#held = true;
    this.#lowAt = Math.max(machine.ms, this.#freeAt);
    machine.after(this.#lowAt - machine.ms, () => this.#set(true));
  }

  up() {
    if (!this.#held) return;
    this.#held = false;
    const { machine } = this;
    const highAt = Math.max(machine.ms, this.#lowAt + HOLD_MS);
    machine.after(highAt - machine.ms, () => this.#set(false));
    this.#freeAt = highAt + HOLD_MS;
  }

  // Whether a press now would have to wait for the last one.
  get isBusy() {
    return this.#held || this.machine.ms < this.#freeAt;
  }

  tap() {
    this.down();
    this.up();
  }

  #set(isDown) {
    this.isDown = isDown;
    this.machine.setPin(this.board, this.pin, isDown ? 0 : 1);
  }
}

// A quadrature encoder: one detent is four pin changes.
const DETENT_MS = 24;
// The knob library reports the counter every 100 ms, so two turns within that time
// look like one. After winding back, wait for the firmware to notice.
const SETTLE_MS = 220;

export class Knob {
  clicks = 0; // total turn of the shaft, which has no end stops
  position = 1; // where the firmware's 1-10 counter is, worked out from the clicks
  #freeAt = 0;

  constructor(machine, board, pinA, pinB) {
    Object.assign(this, { machine, board, pinA, pinB });
  }

  // Turns back to 1, the counter's lowest step, so there is room to turn right.
  wind() {
    if (this.position === 1) return;
    this.turn(1 - this.position);
    this.#freeAt += SETTLE_MS;
  }

  // steps > 0 turns right and raises the value.
  turn(steps) {
    const { machine } = this;
    const direction = Math.sign(steps);
    const [first, second] = direction > 0 ? [this.pinA, this.pinB] : [this.pinB, this.pinA];
    for (let i = 0; i < Math.abs(steps); i++) {
      const start = Math.max(machine.ms, this.#freeAt) - machine.ms;
      [[first, 0], [second, 0], [first, 1], [second, 1]].forEach(([pin, level], step) =>
        machine.after(start + (step * DETENT_MS) / 4, () => machine.setPin(this.board, pin, level)));
      this.#freeAt = machine.ms + start + DETENT_MS;
      this.clicks += direction;
      this.position = Math.min(10, Math.max(1, this.position + direction));
    }
  }
}

// The coin acceptor sends two pulses per coin. loop() takes about 50 ms, needs to
// see each pulse in its own pass and allows 150 ms between them. After a coin it
// waits a second and would miss the next one, so coins go in one at a time.
const COIN_FALL_MS = 300;
const PULSE_MS = 50;
const COIN_GAP_MS = 1300;
const EJECT_WAIT_MS = 1100; // loop() is busy this long after the eject button

export class CoinSlot {
  waiting = 0;
  #busy = false;
  #ejectedAt = -Infinity;

  // isOpen: whether coins are accepted now. A coin during a hand would blank the
  // player's cards, so the slot hands coins back until the round is over.
  constructor(machine, board, pin, { eject, isOpen }) {
    Object.assign(this, { machine, board, pin, eject, isOpen });
  }

  insert() {
    if (!this.isOpen()) {
      this.machine.emit('coin', { board: this.board, status: 'refused', count: 1 });
      return false;
    }
    this.waiting++;
    this.machine.emit('coin', { board: this.board, status: 'inserted', count: 1 });
    if (!this.#busy) this.#next();
    return true;
  }

  #next() {
    const { machine } = this;
    this.#busy = this.waiting > 0;
    if (!this.#busy) return;
    if (!this.isOpen()) {
      machine.emit('coin', { board: this.board, status: 'refused', count: this.waiting });
      this.waiting = 0;
      this.#busy = false;
      return;
    }
    if (this.eject.isDown) this.#ejectedAt = machine.ms;
    if (machine.ms - this.#ejectedAt < EJECT_WAIT_MS) {
      machine.after(100, () => this.#next());
      return;
    }
    machine.after(COIN_FALL_MS, () => {
      this.waiting--;
      for (const [at, level] of [[0, 0], [1, 1], [2, 0], [3, 1]])
        machine.after(at * PULSE_MS, () => machine.setPin(this.board, this.pin, level));
      machine.after(COIN_GAP_MS, () => this.#next());
    });
  }
}
