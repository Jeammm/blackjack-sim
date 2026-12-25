// What the hatch shows, after info/images/creditor_3.png: under each acceptor a
// cardboard tube of coins, and a small servo whose arm pushes one out at a time.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { BOARD, hole } from '../breadboard.js';
import { useGame } from '../game.js';
import { flutedSides, plainTube } from '../geometry.js';
import { BOX, FRONT, JACK, OPENING, PLAYERS } from '../layout.js';
import { useMaterials } from '../materials.js';
import { settle, useAnimate } from '../loop.js';
import { usePress } from '../pointer.js';
import { sound } from '../sound.js';
import { BLACK, BLUE, BROWN, Breadboard, GREEN, GREY, ORANGE, PURPLE, RED, WHITE, YELLOW, lead, link, top, usbCable } from './Breadboard.jsx';
import { LEADS } from './CoinAcceptor.jsx';
import { MOVING } from './Merged.jsx';
import { PlayerBoards } from './PlayerBoards.jsx';
import { PowerBank, bankPort } from './PowerBank.jsx';
import { Box, Card, RoundedBox, Wire } from './parts.jsx';

const TUBE = { r: 1.95, z: FRONT - 7.6, y0: OPENING.y + 0.32, y1: 11.2 };


const BOARDS = { 1: [-15, BOX.wall, -3.5], 2: [15, BOX.wall, -3.5] }; // along the side walls
const SERVO = { x: 2.6, z: 1.4, turn: 0.8 }; // from the middle of the tube

export function Dispenser({ id }) {
  const m = useMaterials();
  const { table } = useGame();
  const arm = useRef();
  const degrees = useRef(75);
  const [x] = PLAYERS[id].acceptor;
  const side = id === 1 ? 1 : -1; // servos sit towards the middle of the box
  // At 75 degrees the arm points at the tube, and at 0 past it, towards the tray.
  const angle = (deg) => -side * (Math.PI - Math.atan2(SERVO.x, SERVO.z) + THREE.MathUtils.degToRad(deg - 75));
  useEffect(() => table.machine.on('servo', (event) => {
    if (event.board !== `creditor${id}`) return;
    if (event.degrees !== degrees.current) sound.servo();
    degrees.current = event.degrees;
  }), [table, id]);
  // A small servo needs about 0.15 s for the swing.
  useAnimate((dt) => {
    const away = angle(degrees.current) - arm.current.rotation.y;
    if (Math.abs(away) < 1e-3) return false;
    arm.current.rotation.y += THREE.MathUtils.clamp(away, -9 * dt, 9 * dt);
    return true;
  });
  const tube = useMemo(() => plainTube(TUBE.r, TUBE.y1 - TUBE.y0, true), []);
  // The raised floor reaches from the breadboard to just past the servo.
  const edges = [Math.sign(x) * (Math.abs(BOARDS[id][0]) - BOARD.w / 2 - 0.05), x + side * 5];
  const floor = Math.abs(edges[1] - edges[0]);
  const plinth = useMemo(() => flutedSides(floor - 0.2, 8.6, OPENING.y - BOX.wall - 0.05, id * 7), [floor, id]);
  return (
    <group position-x={x}>
      <group position={[(edges[0] + edges[1]) / 2 - x, BOX.wall, FRONT - 11.6]}>
        <mesh geometry={plinth} material={m.flutes} />
        <Card size={[floor, 0.1, 8.8]} material={m.kraft} position-y={OPENING.y - BOX.wall - 0.05} />
      </group>
      <mesh geometry={tube} material={m.kraftInside} position={[0, (TUBE.y0 + TUBE.y1) / 2, TUBE.z]} castShadow receiveShadow />
      <mesh material={m.kraft} position={[0, TUBE.y0, TUBE.z]} rotation-x={Math.PI / 2}>
        <ringGeometry args={[TUBE.r - 0.12, TUBE.r, 40]} />
      </mesh>
      <Card size={[3.2, 6.5, 1.3]} material={m.kraft} position={[side * 0.65, 4.3, TUBE.z - 2.7]} />

      {/* SG90 servo beside the tray. Its arm is a bent strip of plastic card that rests
          under the tube, and swings forward to push the bottom coin into the tray. */}
      <group position={[side * SERVO.x, OPENING.y, TUBE.z + SERVO.z]}>
        <group rotation-y={-side * SERVO.turn}>
          <RoundedBox args={[1.2, 1.6, 2.25]} radius={0.06} material={m.servo} position={[0, 0.8, -0.5]} castShadow />
          <Box size={[1.2, 0.16, 3.2]} material={m.servo} position={[0, 1.1, -0.5]} />
          <mesh material={m.servo} position-y={1.72}><cylinderGeometry args={[0.58, 0.58, 0.36, 24]} /></mesh>
        </group>
        <group ref={arm} userData={MOVING} rotation-y={angle(75)}>
          <mesh material={m.white} position-y={2.0}><cylinderGeometry args={[0.32, 0.36, 0.4, 20]} /></mesh>
          <Box size={[0.4, 0.14, 1.7]} material={m.white} position={[0, 2.08, 0.75]} />
          <Box size={[0.8, 0.07, 1.6]} material={m.card} position={[0, 2.2, 0.95]} />
          <Box size={[0.8, 2.05, 0.07]} material={m.card} position={[0, 1.2, 1.72]} />
          <Box size={[1.3, 0.09, 2.3]} material={m.card} position={[0, 0.17, 2.85]} />
          {[0.55, 1.05].map((z) => (
            <mesh key={z} material={m.solder} position={[0, 2.26, z]} scale-y={0.5}><sphereGeometry args={[0.15, 12, 8]} /></mesh>
          ))}
        </group>
      </group>
    </group>
  );
}

const ESP_ROW = -16; // the row under the middle of the ESP32
// A strip of holes on the floor, where the 12 V cable from the socket is shared out.
const STRIP = { position: [0, BOX.wall, -8.6], hole: (n) => [(n + 0.5) * 0.36, BOX.wall + 0.85, -8.34] };
const EJECT_ROW = 18;
const RIBBON_ROW = -30; // the first of the four rows for the side screen
const SCREEN_PINS = 1.1; // how far the screen's pins are above its middle

// The wiring in info/images/creditor_board.png, in cm from the breadboard's centre.
// The ESP32's pins are in the rows from ESP_ROW - 9 (GND, by the antenna) to + 9.
function creditorWires(id) {
  const [bx, by, bz] = BOARDS[id];
  const here = ([x, y, z]) => [x - bx, y - by, z - bz];
  const pin = (index) => [5, ESP_ROW - 9 + index];
  const side = id === 1 ? 1 : -1;

  const [ax, ay] = PLAYERS[id].acceptor;
  const fromAcceptor = ([x, y, z], sway, sag) => {
    const s = here([ax + x, ay + y, FRONT - 0.4 + z]);
    return [s, [s[0] + 0.3, s[1] - 0.7, s[2] - 1.4], [s[0] + sway, s[1] * 0.62 + sag, s[2] - 3.1]];
  };
  // Out of the end of the servo's body, which is turned by SERVO.turn.
  const servo = here([ax + side * SERVO.x, OPENING.y + 0.45, TUBE.z + SERVO.z]);
  const [sin, cos] = [Math.sin(SERVO.turn) * side, Math.cos(SERVO.turn)];
  const fromServo = (i) => {
    const across = (i - 1) * 0.14;
    const out = (d, up) => [servo[0] + sin * d + cos * across, servo[1] + up, servo[2] - cos * d + sin * across];
    const end = out(3.4, 0.7);
    return [out(1.5, 0), out(2.4, 0.05), end, [end[0] * 0.75, 3.6 + i * 0.2, end[2] - 2.6]];
  };
  // The side screen's four wires, side by side as a flat ribbon, into four rows next to
  // each other (info/images/creditor_3.png).
  const { position: [sx, sy, sz] } = PLAYERS[id].sideScreen, wall = Math.sign(sx);
  const ribbon = (color, i) => {
    const spread = (gap) => (i - 1.5) * gap;
    const [x, y, z] = here([sx - wall * 0.9, sy + SCREEN_PINS, sz]);
    const b = hole(5, RIBBON_ROW + i), end = top(b), middle = hole(5, RIBBON_ROW + 1.5)[2];
    const inward = x - wall * 2.6, bend = (inward + end[0]) / 2;
    return { color, plugs: [b], points: [[x, y, z + spread(0.26)], [x - wall * 0.9, y - 0.05, z + spread(0.15)], [inward, y - 1.5, z * 0.7 + middle * 0.3 + spread(0.135)],
      [bend, (y + end[1]) / 2, z * 0.25 + middle * 0.75 + spread(0.135)], [end[0], end[1] + 1.3, middle + spread(0.15)], end] };
  };

  // 12 V from the strip on the floor goes to the acceptor only. Its ground wire to the
  // breadboard, above, gives the coin signal a common ground.
  const [px, py, pz] = [ax + LEADS.power[0], ay + LEADS.power[1], FRONT - 0.4 + LEADS.power[2]];
  const gy = ay + LEADS.ground[1] - 0.25, gx = ax + LEADS.ground[0] - 0.2;
  const strip = (n) => { const [x, y, z] = STRIP.hole(side * n); return [x, y + 0.1, z]; };
  const live = [strip(-5), [-side * 2.6, 2, -8.3], [-side * 6.6, 0.6, -7], [-side * 9.6, 1.7, -5.6], [ax + 0.9 - side * 0.5, 6.4, -3.6], [px + 0.4, py - 1.4, pz - 2.1], [px, py, pz]];
  const ground = [strip(-3), [-side * 2, 2, -8.7], [-side * 6.5, 0.6, -7.5], [-side * 9.7, 1.6, -6], [ax + 1.2 - side * 0.5, 5.6, -3.9], [gx + 0.4, gy - 1.4, pz - 1.9], [gx, gy, pz]];
  return [
    { color: RED, points: live.map(here) },
    { color: BLACK, points: ground.map(here) },
    lead(WHITE, fromAcceptor(LEADS.coin, 0.4, 0), pin(1)), // 23
    lead(GREY, fromAcceptor(LEADS.count, 0, -0.6), [-3, -28]),
    lead(BLACK, fromAcceptor(LEADS.ground, 0.6, 1.2), ['+blue', -3]),

    lead(ORANGE, fromServo(0), pin(15)), // 15
    lead(RED, fromServo(1), ['+red', 9]),
    lead(BROWN, fromServo(2), ['+blue', 7]),

    ...[PURPLE, BLUE, GREEN, YELLOW].map(ribbon),
    link(BLUE, [3, RIBBON_ROW], pin(5), 1), // SDA to 21
    link(BLUE, [2, RIBBON_ROW + 1], pin(2), 1), // SCL to 22
    link(RED, [4, RIBBON_ROW + 2], ['+red', RIBBON_ROW + 1], 0.4),
    link(BLACK, [4, RIBBON_ROW + 3], ['+blue', RIBBON_ROW + 5], 0.4),

    link(RED, pin(12), [5, EJECT_ROW + 4], 3.6, 0.9), // 4
    link(BLUE, [1, EJECT_ROW + 4], ['-blue', EJECT_ROW + 3], 0.5),
    link(BLACK, pin(0), ['+blue', ESP_ROW - 7], 0.5),
    link(ORANGE, [-5, ESP_ROW - 9], ['-red', ESP_ROW - 9], 0.5), // 3V3
    link(BLUE, ['-blue', 14], ['+blue', 15], 0.9),
    link(RED, ['-red', 19], ['+red', 21], 1.1),
  ];
}

const WIRES = { 1: creditorWires(1), 2: creditorWires(2) };

// From each ESP32 to the power bank.
const usbFrom = (id, d) => usbCable(ESP_ROW, d).map((v, i) => v + BOARDS[id][i]);
const USB_CABLES = {
  1: [usbFrom(1, -0.4), usbFrom(1, 0.4), [-14.2, 2.9, 0.4], [-12.6, 2.9, 0.1], [-10.6, 2.3, -1], [-8, 1.5, -2.6], [-6, 0.75, -4.4], [-5.3, 0.7, -5.1], ...bankPort(-2, [3.8, 2.8])],
  2: [usbFrom(2, -0.4), usbFrom(2, 0.4), [14.2, 2.9, 0.4], [12.6, 2.9, 0.1], [10.6, 2.3, -1], [8, 1.5, -2.6], [5, 0.6, -4.8], [2.6, 0.58, -6.5], [0.7, 0.75, -6.6], ...bankPort(2, [3.8, 2.8])],
};

function PowerStrip() {
  const m = useMaterials();
  const [x, y, z] = STRIP.position;
  const end = [x + 0.35, y + 1.9, z];
  return (
    <>
      <Box size={[4.6, 0.85, 1.1]} material={m.white} position={[x, y + 0.42, z]} />
      {Array.from({ length: 24 }, (_, i) => (
        <Box key={i} size={[0.1, 0.02, 0.1]} material={m.hole} position={[((i % 12) - 5.5) * 0.36, y + 0.85, z + (i < 12 ? -0.26 : 0.26)]} />
      ))}
      <Box size={[0.95, 1.1, 0.95]} material={m.black} position={[end[0], y + 1.35, z]} />
      <Wire color={BLACK} radius={0.17} points={[[JACK.x - 1.4, JACK.y, JACK.z], [15.2, 4, -10.3], [12, 2.7, -10.7], [8.6, 0.75, -10.9], [4, 0.6, -11], [1.2, 1.9, -10.6], [end[0], end[1] + 0.9, z - 0.9], end]} />
    </>
  );
}

function EjectButton({ id }) {
  const m = useMaterials();
  const { table } = useGame();
  const { eject } = table.players[id];
  const cap = useRef();
  const press = usePress(useMemo(() => ({
    label: `Eject a coin (Player ${id}'s service button)`, onDown: () => eject.down(), onUp: () => eject.up(),
  }), [eject, id]));
  useAnimate((dt) => settle(cap.current.position, 'y', eject.isDown ? 0.42 : 0.52, 40, dt));
  return (
    <group position={hole(3, EJECT_ROW)} {...press}>
      <Box size={[1.1, 0.5, 1.1]} material={m.black} position-y={0.2} />
      <mesh ref={cap} userData={MOVING} material={m.red} position-y={0.52}><cylinderGeometry args={[0.4, 0.4, 0.4, 24]} /></mesh>
    </group>
  );
}

export function Electronics() {
  const m = useMaterials();
  const { hatchOpen } = useGame();
  const light = useRef();
  useAnimate((dt) => settle(light.current, 'intensity', hatchOpen ? 520 : 0, hatchOpen ? 4 : 10, dt));
  return (
    <group>
      {[1, 2].map((id) => {
        const { position: [x, y, z] } = PLAYERS[id].sideScreen, inside = x - Math.sign(x) * BOX.wall;
        return (
          <group key={id}>
            <Breadboard espRow={ESP_ROW} wires={WIRES[id]} position={BOARDS[id]}><EjectButton id={id} /></Breadboard>
            {/* The side screen's plug, through a hole in the wall */}
            <Box size={[0.04, 0.8, 1.5]} material={m.hole} position={[inside - Math.sign(x) * 0.03, y + SCREEN_PINS, z]} />
            <Box size={[0.7, 0.26, 1.08]} material={m.black} position={[inside - Math.sign(x) * 0.25, y + SCREEN_PINS, z]} />
          </group>
        );
      })}
      {/* The back of the 12 V socket */}
      <Box size={[1.2, 1.1, 1.1]} material={m.black} position={[JACK.x - BOX.wall - 0.6, JACK.y, JACK.z]} />
      <PowerStrip />
      <PowerBank />
      <PlayerBoards />
      {[1, 2].map((id) => <Wire key={id} color={id === 1 ? WHITE : '#2b56c8'} radius={0.18} points={USB_CABLES[id]} />)}
      <pointLight ref={light} position={[0, 15, -20]} color="#fff6ea" intensity={0} distance={70} decay={1.6} />
    </group>
  );
}
