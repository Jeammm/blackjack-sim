// What the hatch shows, after info/images/creditor_3.png: under each acceptor a
// cardboard tube of coins, and a small servo whose arm pushes one out at a time.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { flutedSides, plainTube } from '../geometry.js';
import { BOX, FRONT, OPENING, PLAYERS } from '../layout.js';
import { useMaterials } from '../materials.js';
import { settle, useAnimate } from '../loop.js';
import { usePress } from '../pointer.js';
import { seeded } from '../random.js';
import { sound } from '../sound.js';
import { MOVING } from './Merged.jsx';
import { Box, Card, Pcb, RoundedBox, Wire } from './parts.jsx';

const TUBE = { r: 1.95, z: FRONT - 7.6, y0: OPENING.y + 0.32, y1: 11.2 };
const COLORS = ['#d4261c', '#17171a', '#e9e9e6', '#1b49b8', '#e8762b', '#7b3fa0', '#e9cf3a', '#2f9e4a', '#8a8d92', '#6b4a32'];

const SERVO = { x: 2.6, z: 1.4 }; // from the middle of the tube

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
  const plinth = useMemo(() => flutedSides(8.4, 8.6, OPENING.y - BOX.wall - 0.05, id * 7), [id]);
  return (
    <group position-x={x}>
      <group position={[side * 0.8, BOX.wall, FRONT - 11.6]}>
        <mesh geometry={plinth} material={m.flutes} />
        <Card size={[8.6, 0.1, 8.8]} material={m.kraft} position-y={OPENING.y - BOX.wall - 0.05} />
      </group>
      <mesh geometry={tube} material={m.kraftInside} position={[0, (TUBE.y0 + TUBE.y1) / 2, TUBE.z]} castShadow receiveShadow />
      <mesh material={m.kraft} position={[0, TUBE.y0, TUBE.z]} rotation-x={Math.PI / 2}>
        <ringGeometry args={[TUBE.r - 0.12, TUBE.r, 40]} />
      </mesh>
      <Card size={[3.2, 6.5, 1.3]} material={m.kraft} position={[0, 4.3, TUBE.z - 2.7]} />

      {/* SG90 servo beside the tray. Its arm is a bent strip of plastic card that rests
          under the tube, and swings forward to push the bottom coin into the tray. */}
      <group position={[side * SERVO.x, OPENING.y, TUBE.z + SERVO.z]}>
        <group rotation-y={-side * 0.8}>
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

// A breadboard with its ESP32 and a tangle of jumper wires.
function Breadboard({ id, seed, colorCount = 13, ...props }) {
  const m = useMaterials();
  const { table } = useGame();
  const wires = useMemo(() => {
    const random = seeded(seed);
    return Array.from({ length: colorCount }, (_, i) => {
      const x0 = random(-2.2, 2.2), z0 = random(-6.5, 6.5), x1 = random(-2.4, 2.4), z1 = random(-6.8, 6.8), up = random(2.4, 6);
      return {
        color: COLORS[(i + seed) % COLORS.length],
        points: [[x0, 0.9, z0], [x0 + random(-0.6, 0.6), up * 0.8, z0 + random(-1, 1)],
          [(x0 + x1) / 2 + random(-2.4, 2.4), up, (z0 + z1) / 2], [x1 + random(-0.6, 0.6), up * 0.7, z1], [x1, 0.9, z1]],
      };
    });
  }, [seed, colorCount]);
  const eject = id && table.players[id].eject;
  const cap = useRef();
  const press = usePress(useMemo(() => (eject
    ? { label: `Eject a coin (Player ${id}'s service button)`, onDown: () => eject.down(), onUp: () => eject.up() }
    : {}), [eject, id]));
  useAnimate((dt) => Boolean(eject) && settle(cap.current.position, 'y', eject.isDown ? 0.42 : 0.52, 40, dt));
  return (
    <group {...props}>
      <Box size={[5.5, 0.85, 16.5]} material={m.white} position-y={0.42} />
      {[-2.5, 2.5].map((x) => <Box key={x} size={[0.07, 0.02, 15.6]} material={x < 0 ? m.red : m.servo} position={[x, 0.86, 0]} />)}
      <group position={[0, 1.45, -4]}>
        <Pcb w={2.8} h={5.5} material={m.espBoard} rotation-x={-Math.PI / 2} />
        <Box size={[1.7, 0.3, 1.8]} material={m.zinc} position={[0, 0.18, -1.3]} />
        <mesh material={m.led} position={[0.7, 0.12, 1.2]}><boxGeometry args={[0.16, 0.08, 0.1]} /></mesh>
        <Box size={[0.75, 0.28, 0.6]} material={m.zinc} position={[0, 0.16, 2.5]} />
      </group>
      {eject && (
        <group position={[1.2, 0.85, 4.6]} {...press}>
          <Box size={[1.1, 0.5, 1.1]} material={m.black} position-y={0.2} />
          <mesh ref={cap} userData={MOVING} material={m.red} position-y={0.52}><cylinderGeometry args={[0.4, 0.4, 0.4, 24]} /></mesh>
        </group>
      )}
      {wires.map((wire, i) => <Wire key={i} {...wire} />)}
    </group>
  );
}

export function Electronics() {
  const m = useMaterials();
  const { hatchOpen } = useGame();
  const light = useRef();
  useAnimate((dt) => settle(light.current, 'intensity', hatchOpen ? 330 : 0, 4, dt));
  return (
    <group>
      <Breadboard id={1} seed={3} position={[-13.4, BOX.wall, -3.2]} />
      <Breadboard id={2} seed={8} position={[13.6, BOX.wall, -3.2]} />
      <Breadboard seed={14} colorCount={8} position={[1.2, BOX.wall, -5]} rotation-y={Math.PI / 2 + 0.1} />
      <RoundedBox args={[7, 1.5, 13]} radius={0.35} material={m.blackGloss} position={[0.6, BOX.wall + 0.75, 4.4]} rotation-y={0.3} castShadow />
      <pointLight ref={light} position={[0, 23, -9]} color="#fff6ea" intensity={0} distance={60} decay={1.6} />
    </group>
  );
}
