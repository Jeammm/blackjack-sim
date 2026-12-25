// JS side of one simulated ESP32 (shim/board.cpp). All times are virtual
// microseconds.
export const GLASS_WIDTH = 128;
export const GLASS_HEIGHT = 64;

export class Board {
  // factory: the default export of an Emscripten module, web/wasm/*.mjs
  // host: { radioSend(mac, data), random(), serial(bytes), servo(pin, degrees) }
  static async create(factory, mac, host) {
    const module = await factory({ host });
    return new Board(module, mac);
  }

  constructor(module, mac) {
    this.module = module;
    this.mac = Uint8Array.from(mac);
    this.scratch = module._malloc(256 + 6);
    module.HEAPU8.set(this.mac, this.scratch);
    module._board_boot(this.scratch);
    this.nextWake = 0;
  }

  run(now) {
    this.module._board_run(now);
    this.nextWake = this.module._board_next_wake();
  }

  setPin(now, pin, level) {
    this.module._board_set_pin(now, pin, level);
  }

  receive(now, mac, data) {
    this.#copy(mac, data);
    this.module._board_radio_receive(now, this.scratch, this.scratch + 6, data.length);
    this.nextWake = this.module._board_next_wake();
  }

  sent(now, mac, ok) {
    this.#copy(mac, []);
    this.module._board_radio_sent(now, this.scratch, ok ? 1 : 0);
    this.nextWake = this.module._board_next_wake();
  }

  // The 128x64 glass, one byte per pixel, or null if nothing changed.
  renderGlass() {
    return this.module._panel_render() ? this.glass : null;
  }

  get glass() {
    const start = this.module._panel_pixels();
    return this.module.HEAPU8.subarray(start, start + GLASS_WIDTH * GLASS_HEIGHT);
  }

  #copy(mac, data) {
    this.module.HEAPU8.set(mac, this.scratch);
    this.module.HEAPU8.set(data, this.scratch + 6);
  }
}
