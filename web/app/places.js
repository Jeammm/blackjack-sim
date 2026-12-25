// Where the parts a player uses are, for the markers on the page.
import * as THREE from 'three';
import { ACCEPTOR, CONTROLLER, FRONT, OPENING, PARTS, PLAYERS } from './layout.js';

function onController(id, [x, z], height) {
  const { position, turn } = PLAYERS[id].controller;
  const tilt = new THREE.Matrix4().makeRotationX(CONTROLLER.tilt).setPosition(0, CONTROLLER.lift, 0);
  const matrix = new THREE.Matrix4().makeRotationY(turn).setPosition(...position).multiply(tilt);
  return {
    point: new THREE.Vector3(x, CONTROLLER.h + height, z).applyMatrix4(matrix),
    normal: new THREE.Vector3(0, 1, 0).transformDirection(matrix),
  };
}
const onFront = (x, y, z) => ({ point: new THREE.Vector3(x, y, FRONT + z), normal: new THREE.Vector3(0, 0, 1) });

export const PLACES = Object.fromEntries([1, 2].map((id) => {
  const { acceptor, opening } = PLAYERS[id];
  return [id, {
    slot: onFront(acceptor[0], acceptor[1] + ACCEPTOR.slotY, 1),
    tray: onFront(opening.x, OPENING.y + OPENING.h / 2, 0),
    knob: onController(id, PARTS.shaft, 2.6),
    back: onController(id, [0, -CONTROLLER.d / 2], 0), // where the result shows
    button1: onController(id, PARTS.button1, 1.2),
    button2: onController(id, PARTS.button2, 0.8),
  }];
}));

// What each action does, and which part of the machine does it.
export const ACTIONS = {
  coin: { part: 'slot', label: 'Insert coin' },
  ready: { part: 'button1', label: 'Ready' },
  leave: { part: 'button2', label: 'Cash out' },
  bet: { part: 'button1', label: 'Place bet' },
  hit: { part: 'button1', label: 'Hit' },
  stand: { part: 'button2', label: 'Stand' },
  collect: { part: 'tray', label: 'Take coins' },
};
