// Reads text off a simulated OLED by matching pixels against the real Adafruit
// font, so tests check what a visitor sees rather than firmware variables.
import { readFileSync } from 'node:fs';

const source = readFileSync(new URL('../vendor/gfx/glcdfont.c', import.meta.url), 'utf8');
const FONT = source
  .slice(source.indexOf('{') + 1, source.indexOf('};'))
  .replace(/\/\/.*|\/\*[\s\S]*?\*\//g, '')
  .match(/0x[0-9A-Fa-f]{2}/g)
  .map(Number);

const W = 128, H = 32;

const glyphLit = (code, x, y) => x < 5 && ((FONT[code * 5 + x] >> y) & 1) === 1;

export class Screen {
  // glass: 128x64 bytes. The firmware's 32 rows are on the odd glass rows.
  constructor(glass) {
    this.pixels = new Uint8Array(W * H);
    for (let y = 0; y < H; y++)
      for (let x = 0; x < W; x++) this.pixels[y * W + x] = glass[(y * 2 + 1) * W + x];
  }

  #cell(code, x0, y0, size, inverse) {
    if (x0 + 5 * size > W || y0 + 8 * size > H) return false;
    for (let y = 0; y < 8 * size; y++)
      for (let x = 0; x < 6 * size && x0 + x < W; x++) {
        const lit = glyphLit(code, Math.floor(x / size), Math.floor(y / size)) !== inverse;
        if ((this.pixels[(y0 + y) * W + x0 + x] === 1) !== lit) return false;
      }
    return true;
  }

  // Finds text at any position, size and polarity.
  find(text) {
    const codes = [...text].map((c) => c.charCodeAt(0));
    for (const size of [1, 2, 3])
      for (const inverse of [false, true])
        for (let y = 0; y + 8 * size <= H; y++)
          for (let x = 0; x + codes.length * 6 * size - size <= W; x++)
            if (codes.every((c, i) => this.#cell(c, x + i * 6 * size, y, size, inverse)))
              return { x, y, size, inverse };
    return null;
  }

  has(text) {
    return this.find(text) !== null;
  }

  // The number printed straight after a label, or null.
  number(label) {
    const at = this.find(label);
    if (!at) return null;
    let digits = '';
    for (let x = at.x + label.length * 6 * at.size; ; x += 6 * at.size) {
      const c = [...'-0123456789'].find((d) =>
        this.#cell(d.charCodeAt(0), x, at.y, at.size, at.inverse));
      if (c === undefined) break;
      digits += c;
    }
    return digits === '' ? null : Number(digits);
  }
}
