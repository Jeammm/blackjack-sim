// Where everything is, in centimetres, measured from the photos (see
// scripts/textures.py). Origin: on the desk, under the middle of the box.
// x right, y up, z towards the players.
export const BOX = { w: 36.4, h: 27.6, d: 24.5, wall: 0.35 };
export const FRONT = BOX.d / 2;

export const PLAYERS = {
  1: {
    controller: { position: [-7.1, BOX.h, 1.9], turn: 0.05 },
    acceptor: [-10.1, 17.9],
    opening: { x: -10.9, w: 6.1 },
    sideScreen: { position: [-BOX.w / 2, 10, -6], turn: -Math.PI / 2, tilt: 0.05 },
    purse: [-22, 15.5],
  },
  2: {
    controller: { position: [9.3, BOX.h, 3.5], turn: -0.07 },
    acceptor: [11.2, 17.7],
    opening: { x: 11.2, w: 6.1 },
    sideScreen: { position: [BOX.w / 2, 8.2, -7.8], turn: Math.PI / 2, tilt: -0.04 },
    purse: [22, 15.5],
  },
};
export const JACK = { x: BOX.w / 2, y: 3.9, z: -10.1 }; // the 12 V socket
export const CABLE_SLOT = { x: BOX.w / 2, y: 2, z: -8.3, w: 2.1, h: 0.75 }; // under the socket, for USB cables
export const HATCH = { x0: -14.6, x1: 14.6, y0: 1.6, y1: 26.9, gap: 0.09 }; // as seen from behind
export const OPENING = { y: 1.0, h: 3.6, depth: 7.5 };

// Under each acceptor. The servo stands clear of the tube, and the end of its arm lies in
// the slot below the tube, behind the coins. From the middle of the tube, in x and z.
export const TUBE = { r: 1.95, z: FRONT - 7.6, y0: OPENING.y + 0.32, y1: 11.2 };
export const SERVO = { x: 4, z: 0, turn: -0.3, aim: -1 };

export const CONTROLLER = { w: 14, d: 10, h: 3.3, tilt: 0.025, lift: 0.13 };
// On a controller's top: x right, z towards the player, from its centre.
export const PARTS = {
  encoder: [-4.2, 1.6],
  shaft: [-4.45, 1.75],
  oled: [0.1, 0.5],
  button2: [4.1, -1.15],
  button1Board: [4.3, 3.0],
  button1: [4.55, 3.4],
};

export const PANEL = { z: -BOX.d / 2, lean: 0.35, height: 10.8, oled: [0, 8.9] };

// The two braces of thick board that hold the panel to the top of the box.
// glue: how far, from left to right, the glue has soaked into the panel.
export const BRACES = [
  { x: -16.9, width: 2.4, reach: 4.4, back: 7.9, front: 5.2, seed: 41, glue: [-18, -14.9] },
  { x: 16.95, width: 2.2, reach: 4.2, back: 7.6, front: 5.1, seed: 42, glue: [15, 18], printed: true },
];

export const ACCEPTOR = {
  w: 6.4, h: 12.5, slotY: 3.55, discR: 1.7, slotH: 3.24,
  face: 0.62, // how far the metal face stands off the cardboard
  spoutY: -4.85,
};

export const COIN = { r: 1.3, h: 0.2 };

export const VIEWS = {
  machine: { position: [-39, 76, 138], target: [-0.5, 18, 0] },
  seat: { position: [-3.2, 78, 50], target: [-1.8, 33, -5] }, // Player 1's controller and the dealer
  both: { position: [0.5, 89, 59], target: [0.5, 34.8, -6] },
  slot: { position: [-20, 27, 70], target: [-9.6, 11.8, 12] },
  dealer: { position: [0.4, 46, 10], target: [0, 35.5, -15] },
  inside: { position: [0, 38, -118], target: [0, 17, -8] },
  under: { position: [5, 9, -58], target: [0, 23, -7] }, // the players' ESP32s, from below
};
