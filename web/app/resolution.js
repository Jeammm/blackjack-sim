// How many pixels to draw. Still pictures are always sharp. While things move, a computer
// that cannot keep up gets fewer pixels, as long as that makes it faster.
const LOWEST = 0.6;
const SLOW_MS = 22;
const SAMPLES = 12;
const MOVING_AFTER = 3; // drawn frames in a row
const STILL_AFTER = 8; // ticks without drawing

export class Resolution {
  #full;
  #moving;
  #drawn = 0;
  #quiet = 0;
  #times = [];
  #before = null; // the ratio and frame time before the last step down
  #settled = false; // fewer pixels do not help: something else is the limit

  constructor(full) {
    this.#full = this.#moving = this.ratio = full;
  }

  // Before a frame is drawn, `ms` after the last tick. Sets `ratio`.
  draw(ms) {
    this.#quiet = 0;
    this.#drawn++;
    if (this.#drawn <= MOVING_AFTER) return;
    if (this.ratio !== this.#moving) { // the first frame at a new size takes longer
      this.ratio = this.#moving;
      this.#times = [];
      this.#drawn = MOVING_AFTER - 1;
      return;
    }
    if (!this.#settled) this.#measure(ms);
  }

  // On a tick with nothing to draw. Returns true when a sharp frame is due.
  rest() {
    this.#drawn = 0;
    if (++this.#quiet !== STILL_AFTER || this.ratio === this.#full) return false;
    this.ratio = this.#full;
    return true;
  }

  #measure(ms) {
    if (this.#times.push(ms) < SAMPLES) return;
    const usual = this.#times.sort((a, b) => a - b)[SAMPLES / 2];
    this.#times = [];
    if (this.#before && usual > this.#before.usual * 0.95) {
      this.#moving = this.#before.ratio;
      this.#settled = true;
      return;
    }
    this.#before = null;
    const lowest = Math.min(LOWEST, this.#full);
    if (usual <= SLOW_MS || this.#moving === lowest) return;
    this.#before = { ratio: this.#moving, usual };
    this.#moving = Math.max(lowest, this.#moving * Math.max(0.65, Math.min(0.8, Math.sqrt(17 / usual))));
  }
}
