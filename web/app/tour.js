// The guided look inside: what each part is, where its label goes, and how to look at it.
import * as THREE from 'three';
import { BOX, OPENING, PANEL, PLAYERS, SERVO, TUBE } from './layout.js';

const LID = BOX.h - BOX.wall;
const onPanel = (x, y, z) => new THREE.Vector3(x, y, z)
  .applyMatrix4(new THREE.Matrix4().makeRotationX(-PANEL.lean).setPosition(0, BOX.h, PANEL.z)).toArray();

// A part that each player has. towardsMiddle(x) is x cm from
// the acceptor's middle, towards the middle of the box.
const each = (part) => [1, 2].map((player) => {
  const [ax, ay] = PLAYERS[player].acceptor, side = player === 1 ? 1 : -1;
  return { player, ...part({ player, side, ay, towardsMiddle: (x) => ax + side * x }) };
});

// In the order a coin meets them. parts: { player?, board?, at, view }. A label lights up
// when its board sends or receives a message.
export const STOPS = [
  {
    title: 'Coin acceptor',
    text: 'Checks each coin and sends the coin box ESP32 one pulse for every coin it accepts. It is the only part that runs on 12 volts.',
    parts: each(({ side, ay, towardsMiddle }) => ({
      at: [towardsMiddle(0), ay + 1, 5],
      view: { position: [side * 2, 24, -34], target: [towardsMiddle(1), ay - 1, 4] },
    })),
  },
  {
    title: 'Coin tube',
    text: 'A cardboard tube under the acceptor. Coins drop in and pile up, ready to be paid out from the bottom.',
    parts: each(({ side, towardsMiddle }) => ({
      at: [towardsMiddle(0), 9, TUBE.z - 2],
      view: { position: [side * 3, 22, -34], target: [towardsMiddle(1), 8, 2] },
    })),
  },
  {
    title: 'Servo',
    text: 'When the player cashes out, its arm pushes the lowest coin out through the opening at the front: one push for every 100 credits.',
    parts: each(({ side, towardsMiddle }) => ({
      at: [towardsMiddle(SERVO.x), OPENING.y + 1.8, TUBE.z + SERVO.z],
      view: { position: [side * 7, 17, -24], target: [towardsMiddle(2), 2.4, 4] },
    })),
  },
  {
    title: 'Coin box ESP32',
    text: 'Counts the pulses, moves the servo, shows the credits on the small screen at the side, and talks to the player’s ESP32 by radio.',
    parts: each(({ player, side }) => ({
      board: `creditor${player}`,
      at: [side * -14.6, 1.6, -9.3],
      view: { position: [side * -2, 17, -29], target: [side * -13.2, 2.5, -4.5] },
    })),
  },
  {
    title: 'Emergency button',
    text: 'Makes the servo push out one coin, whatever the game is doing. Handy when a coin gets stuck. You can press it here too.',
    parts: each(({ player, side }) => ({
      at: [player === 1 ? -14.4 : 15.2, 2.7, 1.1], // both boards lie the same way round
      view: { position: [side * -3, 17, -22], target: [side * -13.8, 1.8, 0.5] },
    })),
  },
  {
    title: 'Player’s ESP32',
    text: 'Hangs upside down under the lid, below the controller. It reads the knob and both buttons and draws the player’s cards.',
    parts: each(({ player }) => {
      const x = { 1: -4.9, 2: 10 }[player];
      return { board: `player${player}`, at: [x, LID - 1.4, -8.5], view: { position: [x + 4, 13, -41], target: [x, 24.5, -7] } };
    }),
  },
  {
    title: 'Dealer’s ESP32',
    text: 'Runs the game. It deals the cards, waits for both players, and decides who wins. The boards talk by ESP-NOW radio, with no wires between them.',
    parts: [{ board: 'dealer', at: onPanel(-2.9, 4.4, -1.2), view: { position: [2, 38, -46], target: [-1.5, 31.5, -13] } }],
  },
  {
    title: 'Power bank',
    text: 'An ordinary phone power bank that runs all five ESP32 boards over USB.',
    parts: [{ at: [1.5, 2, 0.5], view: { position: [-3, 24, -30], target: [0, 1.5, 1.5] } }],
  },
  {
    title: '12 volt strip',
    text: 'Passes the 12 volts from the socket on the side to both coin acceptors.',
    parts: [{ at: [-1.5, 1.4, -8.6], view: { position: [-2, 17, -31], target: [0, 1, -6] } }],
  },
];

// Which side is whose, above the hatch.
export const SIDES = [1, 2].map((player) => ({ player, at: [player === 1 ? -14 : 14, 31, -BOX.d / 2 - 1] }));
