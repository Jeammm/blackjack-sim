// The players' own ESP32s: two breadboards stuck upside down under the lid, end to end
// near the back, wired as in info/images/player_board.png. Their wires come down through
// holes in the lid under each controller.
import { BOX, PLAYERS } from '../layout.js';
import { railHasHole } from '../breadboard.js';
import { useMaterials } from '../materials.js';
import { BLACK, BLUE, BROWN, Breadboard, GREEN, GREY, ORANGE, PURPLE, RED, WHITE, YELLOW, lead, link, usbCable } from './Breadboard.jsx';
import { Box, Wire } from './parts.jsx';
import { bankPort } from './PowerBank.jsx';

const LID = BOX.h - BOX.wall;
// The USB plugs point to Player 2's side, so Player 1's reaches over the other board.
const BOARDS = {
  1: { place: [-8.5, LID, -8.5], espRow: 14 },
  2: { place: [8.7, LID, -8.5], espRow: 5 },
};
const HOLES_Z = -1;
const TURN = [Math.PI, -Math.PI / 2, 0, 'YXZ'];

// On a board, x is towards the front of the box, y down, and z towards Player 2.
const onBoard = (id, [x, y, z]) => { const [px, py, pz] = BOARDS[id].place; return [z - pz, py - y, x - px]; };
const inBox = (id, [x, y, z]) => { const [px, py, pz] = BOARDS[id].place; return [px + z, py - y, pz + x]; };

function wires(id) {
  const { espRow } = BOARDS[id], first = espRow - 9;
  const pin = (index) => [5, first + index]; // GND 0, 22 2, 21 5, 5 9, 4 12
  const far = (index) => [-5, first + index]; // 3V3 0, 34 4, 35 5, 32 6
  const rail = (name, row) => [name, railHasHole(row) ? row : row + 1];
  const block = first - 5; // four rows by the antenna for the screen
  // Down out of the lid, and back up to the board in a loop.
  const from = (dx, i, n, dip) => {
    const x = PLAYERS[id].controller.position[0] + dx + (i - (n - 1) / 2) * 0.16;
    return [[x, LID + 0.1, HOLES_Z], [x, LID - 1.7, HOLES_Z - 0.2], [x, LID - dip, HOLES_Z - 2.6]].map((p) => onBoard(id, p));
  };
  const group = (dx, dip, list) => list.map(([color, to], i) => lead(color, from(dx, i, list.length, dip + i * 0.12), to));
  return [
    ...group(-4.2, 5, [[GREY, rail('-blue', first + 9)], [BROWN, rail('-red', first + 7)], [RED, far(6)], [ORANGE, far(5)], [YELLOW, far(4)]]), // knob
    ...group(0, 4.2, [[PURPLE, [5, block]], [BLUE, [5, block + 1]], [GREEN, [5, block + 2]], [YELLOW, [5, block + 3]]]), // screen
    ...group(4.3, 4.6, [[ORANGE, pin(12)], [RED, rail('+red', first + 14)], [GREY, rail('+blue', first + 16)]]), // round button
    ...group(3.4, 3.8, [[WHITE, pin(9)], [BLACK, rail('+blue', first + 11)]]), // square button
    link(BLUE, [3, block], pin(5), 1), // SDA
    link(BLUE, [2, block + 1], pin(2), 1), // SCL
    link(BLACK, [4, block + 2], rail('+blue', block + 1), 0.4),
    link(RED, [4, block + 3], rail('+red', block + 3), 0.4),
    link(BLACK, pin(0), rail('+blue', first + 2), 0.5),
    link(ORANGE, far(0), rail('-red', first), 0.5),
    link(BLUE, rail('-blue', first - 8), rail('+blue', first - 8), 0.9),
    link(RED, rail('-red', first - 11), rail('+red', first - 11), 1.1),
  ];
}
const WIRES = { 1: wires(1), 2: wires(2) };

const start = (id) => [-0.4, 0.6].map((d) => inBox(id, usbCable(BOARDS[id].espRow, d)));
const CABLES = {
  1: [...start(1), [3.4, 24.6, -8.3], [3.7, 20.5, -7.8], [1.8, 11, -7.4], [-1.4, 4.4, -7.2], [-2.5, 2.5, -6.5], ...bankPort(0, [3.8, 2.8])],
  2: [...start(2), [17.1, 24.3, -7.9], [16.4, 20, -6.7], [10, 11.5, -5.6], [3, 5.2, -6.8], [-0.4, 2.7, -7], ...bankPort(1, [3.8, 2.8])],
};

export function PlayerBoards() {
  const m = useMaterials();
  return [1, 2].map((id) => (
    <group key={id}>
      <Breadboard espRow={BOARDS[id].espRow} wires={WIRES[id]} position={BOARDS[id].place} rotation={TURN} />
      {[-4.2, 0, 3.9].map((dx) => (
        <Box key={dx} size={[dx > 0 ? 2 : 1.3, 0.04, 0.8]} material={m.hole} position={[PLAYERS[id].controller.position[0] + dx, LID - 0.01, HOLES_Z]} />
      ))}
      <Wire color="#1c1c20" radius={0.19} points={CABLES[id]} />
    </group>
  ));
}
