// A full-size breadboard, 63 rows of holes 2.54 mm apart, in cm from its centre:
// x across, z along it. Where the holes are, and the picture of its top.
export const BOARD = { w: 5.5, h: 0.85, d: 16.5 };
const PITCH = 0.254;
const ROWS = 31; // on each side of the middle one

// Columns 1-5 are right of the channel, counted from it, and -1 to -5 left of it.
const RAILS = { '-blue': -2.3, '-red': -2.046, '+blue': 2.046, '+red': 2.3 };
export const railHasHole = (row) => (row + ROWS) % 6 !== 5 && Math.abs(row) < 30; // in groups of five
const columnX = (column) => RAILS[column] ?? Math.sign(column) * (0.381 + (Math.abs(column) - 1) * PITCH);
export function hole(column, row) {
  if (Math.abs(row) > ROWS || (column in RAILS && !railHasHole(row))) throw new Error(`No hole at ${column}, ${row}`);
  return [columnX(column), BOARD.h, row * PITCH];
}

export function breadboardPicture() {
  const k = 96; // pixels per cm
  const canvas = Object.assign(document.createElement('canvas'), { width: BOARD.w * k, height: BOARD.d * k });
  const c = canvas.getContext('2d');
  const rect = (color, x, z, w, d) => {
    c.fillStyle = color;
    c.fillRect((x - w / 2 + BOARD.w / 2) * k, (z - d / 2 + BOARD.d / 2) * k, w * k, d * k);
  };
  rect('#eeeeec', 0, 0, BOARD.w, BOARD.d);
  // The channel, and the joints where the rails clip on.
  rect('#c9c9c6', 0, 0, 0.3, BOARD.d);
  rect('#aeaeab', -0.12, 0, 0.05, BOARD.d);
  for (const side of [-1, 1]) rect('#b9b9b6', side * 1.72, 0, 0.03, BOARD.d);

  const socket = (x, z) => {
    rect('#fbfbfa', x + 0.012, z + 0.012, 0.15, 0.15);
    rect('#a9a9a6', x, z, 0.13, 0.13);
    rect('#3a3a3a', x, z, 0.085, 0.085);
  };
  for (let row = -ROWS; row <= ROWS; row++) {
    for (let column = 1; column <= 5; column++) for (const side of [-1, 1]) socket(columnX(side * column), row * PITCH);
    if (railHasHole(row)) for (const x of Object.values(RAILS)) socket(x, row * PITCH);
  }
  for (const [name, x] of Object.entries(RAILS)) {
    const outer = Math.abs(x) > 2.2; // each line runs outside its pair of rows
    rect(name.endsWith('red') ? '#e0495a' : '#2f86d8', x + Math.sign(x) * (outer ? 0.16 : -0.16), 0, 0.05, 15.4);
  }

  c.fillStyle = '#6d6d6b';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.font = `${0.17 * k}px sans-serif`;
  const text = (string, x, z, turn = Math.PI / 2) => {
    c.save();
    c.translate((x + BOARD.w / 2) * k, (z + BOARD.d / 2) * k);
    c.rotate(turn);
    c.fillText(string, 0, 0);
    c.restore();
  };
  for (let n = 1; n <= 63; n += n === 1 ? 4 : 5) for (const side of [-1, 1]) text(n, side * 1.58, (n - 1 - ROWS) * PITCH);
  [...'abcdefghij'].forEach((letter, i) => {
    for (const end of [-1, 1]) text(letter, columnX(i < 5 ? i - 5 : i - 4), end * 8.08);
  });
  return canvas;
}
