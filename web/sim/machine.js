// The five boards, the radio between them and the virtual clock they share.
import dealer from '../wasm/dealer.mjs';
import player from '../wasm/player.mjs';
import creditor from '../wasm/creditor.mjs';
import { Board } from './board.js';
import { decode } from './messages.js';

const BOARDS = {
  dealer: { sketch: dealer, mac: [0x3c, 0x61, 0x05, 0x03, 0x69, 0x64] },
  player1: { sketch: player, mac: [0x3c, 0x71, 0xbf, 0x10, 0x5c, 0x3c] },
  player2: { sketch: player, mac: [0x3c, 0x61, 0x05, 0x04, 0x3f, 0x18] },
  creditor1: { sketch: creditor, mac: [0x3c, 0x61, 0x05, 0x03, 0xb4, 0x50] },
  creditor2: { sketch: creditor, mac: [0x24, 0x6f, 0x28, 0x50, 0xa6, 0x78] },
};

const RADIO_DELAY_US = 2000;

const hardwareRandom = () => crypto.getRandomValues(new Uint32Array(1))[0];

export function seededRandom(seed) {
  let a = seed >>> 0; // mulberry32
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
}

// Events: 'message' { ms, from, to, data }, 'servo' { board, degrees },
// 'serial' { board, text }.
export class Machine {
  now = 0; // microseconds
  boards = {};
  #events = []; // pending { time, seq, run }, sorted
  #seq = 0;
  #listeners = {};

  static async create({ random = hardwareRandom } = {}) {
    const machine = new Machine();
    const decoder = new TextDecoder();
    await Promise.all(Object.entries(BOARDS).map(async ([name, { sketch, mac }]) => {
      machine.boards[name] = await Board.create(sketch, mac, {
        random,
        radioSend: (to, data) => machine.#send(name, to, data),
        servo: (_pin, degrees) => machine.emit('servo', { board: name, degrees }),
        serial: (bytes) => machine.emit('serial', { board: name, text: decoder.decode(bytes) }),
      });
    }));
    return machine;
  }

  get ms() {
    return this.now / 1000;
  }

  // Returns a function that stops listening.
  on(type, listener) {
    const list = (this.#listeners[type] ??= []);
    list.push(listener);
    return () => list.splice(list.indexOf(listener), 1);
  }

  emit(type, event) {
    for (const listener of this.#listeners[type] ?? []) listener(event);
  }

  // Runs a function at a point in virtual time.
  after(ms, run) {
    const event = { time: this.now + ms * 1000, seq: this.#seq++, run };
    const i = this.#events.findLastIndex((e) => e.time <= event.time);
    this.#events.splice(i + 1, 0, event);
  }

  setPin(board, pin, level) {
    this.boards[board].setPin(this.now, pin, level);
  }

  // Runs everything due in the next stretch of virtual time, in order.
  advance(ms) {
    const end = this.now + ms * 1000;
    const boards = Object.values(this.boards);
    for (;;) {
      let board = boards[0];
      for (const b of boards) if (b.nextWake < board.nextWake) board = b;
      const event = this.#events[0];
      const eventFirst = event && event.time <= board.nextWake;
      const time = eventFirst ? event.time : board.nextWake;
      if (time > end) break;
      this.now = Math.max(this.now, time);
      if (eventFirst) {
        this.#events.shift();
        event.run();
      } else {
        board.run(this.now);
      }
    }
    this.now = end;
  }

  #send(from, mac, bytes) {
    const to = Object.keys(BOARDS).find((name) => BOARDS[name].mac.every((b, i) => b === mac[i]));
    if (to) this.emit('message', { ms: this.ms, from, to, data: decode(from, bytes) });
    this.after(RADIO_DELAY_US / 1000, () => {
      if (to) this.boards[to].receive(this.now, BOARDS[from].mac, bytes);
      this.boards[from].sent(this.now, mac, Boolean(to));
    });
  }
}
