// The dealer's own ESP32, on the back of the panel that holds its screen: a breadboard
// half under a cardboard cover, and a USB cable to the power bank inside the box.
import { useMemo } from 'react';
import * as THREE from 'three';
import { hole } from '../breadboard.js';
import { BOX, CABLE_SLOT, PANEL } from '../layout.js';
import { useMaterials } from '../materials.js';
import { BLUE, Breadboard, GREY, ORANGE, PURPLE, link, top, usbCable } from './Breadboard.jsx';
import { Box, Wire } from './parts.jsx';
import { bankPort } from './PowerBank.jsx';

const TEAL = '#21b39b';
const PLACE = [2.4, 4.3]; // the breadboard's middle on the panel
const ESP_ROW = 21;
const PLUG_ROW = 6;
const pin = (index) => [5, ESP_ROW - 9 + index];
// On the board, x is up the panel, y away from it, and z to the right seen from behind.
const onPanel = new THREE.Matrix4()
  .makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(-1, 0, 0))
  .multiply(new THREE.Matrix4().makeRotationY(-0.035))
  .setPosition(...PLACE, 0);
const turn = new THREE.Quaternion().setFromRotationMatrix(onPanel);
const SLOT = [PANEL.oled[1] + 1.1 - PLACE[1], PLACE[0] - PANEL.oled[0]]; // the hole behind the screen's pins

// Down from the slot, round below the board and up into four rows beside the ESP32.
// The orange wire swings wider than the other three.
const LOOP = [[2.45, 3.2, 4.0, 3.9, 2.9, 1.95], [2.7, 4.5, 5.3, 4.5, 3.1, 2.2]];
function screenWire(color, i) {
  const s = i - 1.5, z = LOOP[i === 3 ? 1 : 0], b = hole(2, PLUG_ROW + i), end = top(b);
  return { color, plugs: [b], points: [
    [SLOT[0], 0.7, SLOT[1] + s * 0.26],
    [SLOT[0] - 0.5, 1.5, z[0] + s * 0.17],
    [3, 2.7, z[1] + s * 0.135],
    [0, 3.1, z[2] + s * 0.135],
    [-2.4, 3.1 + s * 0.07, z[3] + s * 0.1],
    [-3.5, 3 + s * 0.135, z[4]],
    [-2.4, 3.2 + s * 0.07, z[5] + s * 0.12],
    [-0.4, 3.6, 1.9 + s * 0.23],
    [end[0], end[1] + 0.7, end[2]],
    end,
  ] };
}
// info/images/dealer_board.png
const WIRES = [
  ...[PURPLE, BLUE, TEAL, ORANGE].map(screenWire),
  link(ORANGE, [4, PLUG_ROW], pin(5), 1.4), // SDA to 21
  link(ORANGE, [5, PLUG_ROW + 1], pin(2), 1.1), // SCL to 22
  link(GREY, [5, PLUG_ROW + 2], pin(0), 0.4), // GND
  link(ORANGE, [1, PLUG_ROW + 3], [-5, ESP_ROW - 9], 1), // 3V3
];

function cover() {
  const [x0, x1, y1, t, r] = [-3.5, 3.6, 3.3, 0.28, 0.7];
  const s = new THREE.Shape();
  s.moveTo(x0, 0);
  s.lineTo(x0 + 0.15, y1 - r); s.quadraticCurveTo(x0 + 0.2, y1, x0 + r, y1);
  s.lineTo(x1 - r - 0.2, y1); s.quadraticCurveTo(x1 - 0.2, y1, x1 - 0.1, y1 - r);
  s.lineTo(x1, 0); s.lineTo(x1 - t, 0);
  s.lineTo(x1 - 0.1 - t, y1 - r); s.quadraticCurveTo(x1 - 0.2 - t, y1 - t, x1 - r - 0.2, y1 - t);
  s.lineTo(x0 + r, y1 - t); s.quadraticCurveTo(x0 + 0.2 + t, y1 - t, x0 + 0.15 + t, y1 - r);
  s.lineTo(x0 + t, 0);
  s.closePath();
  return new THREE.ExtrudeGeometry(s, { depth: 8.4, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -7);
}

export function DealerBoard() {
  const m = useMaterials();
  const shell = useMemo(cover, []);
  return (
    <group position={[...PLACE, 0]} quaternion={turn}>
      <Breadboard espRow={ESP_ROW} wires={WIRES}>
        <mesh geometry={shell} material={m.kraft} castShadow receiveShadow />
      </Breadboard>
      <mesh material={m.glue} position={[3.9, 0.02, -3.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[1, 9.6]} /></mesh>
      <Box size={[0.4, 0.04, 1.7]} material={m.hole} position={[SLOT[0], 0.03, SLOT[1]]} />
      <Box size={[0.26, 0.7, 1.08]} material={m.black} position={[SLOT[0], 0.35, SLOT[1]]} />
    </group>
  );
}

// Down clear of the hatch, which swings out to x = -14.6 at its widest, along the desk
// under it, and through the slot in Player 2's side to the power bank.
export function DealerCable() {
  const m = useMaterials();
  const points = useMemo(() => {
    const toBox = new THREE.Matrix4().makeRotationX(-PANEL.lean).setPosition(0, BOX.h, PANEL.z).multiply(onPanel);
    const start = [-0.4, 1.2].map((d) => new THREE.Vector3(...usbCable(ESP_ROW, d)).applyMatrix4(toBox).toArray());
    const { x, y, z } = CABLE_SLOT;
    return [...start, [-13.6, 29.6, -16.3], [-16.2, 24, -16.6], [-17, 14, -15.6], [-17.3, 4, -15], [-16.6, 0.7, -15.6], [-14.2, 0.2, -16.4], [-5, 0.2, -16.9], [6, 0.2, -16.4],
      [16.4, 0.2, -15.4], [20.3, 0.24, -12.8], [20.9, 0.9, -10.2], [20, y - 0.1, z - 0.3], [x, y, z], [16.8, 2.6, -8.2], [15.2, 3.7, -7.9], [13.2, 3.5, -7], [10.4, 2, -6.1],
      [6.6, 1.2, -6.1], [2.6, 1.15, -7.3], [-2.4, 1.1, -6.9], ...bankPort(-1, [3.8, 2.8])];
  }, []);
  return (
    <>
      {[0.01, -BOX.wall - 0.01].map((dx) => <Box key={dx} size={[0.03, CABLE_SLOT.h, CABLE_SLOT.w]} material={m.hole} position={[CABLE_SLOT.x + dx, CABLE_SLOT.y, CABLE_SLOT.z]} />)}
      <Wire color="#22357f" radius={0.2} points={points} />
    </>
  );
}
