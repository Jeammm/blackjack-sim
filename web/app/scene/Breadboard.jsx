// A breadboard with an ESP32 on it, and the wires plugged into it.
import { useMemo } from 'react';
import { BOARD, hole } from '../breadboard.js';
import { useMaterials } from '../materials.js';
import { Box, Pcb, RoundedBox, Wire } from './parts.jsx';

const PLUG = 1.35;
export const [RED, BLACK, WHITE, BLUE, ORANGE, PURPLE, YELLOW, GREEN, GREY, BROWN] = ['#d4261c', '#17171a', '#e9e9e6', '#1b49b8', '#e8762b', '#7b3fa0', '#e9cf3a', '#2f9e4a', '#8a8d92', '#6b4a32'];
export const top = ([x, y, z]) => [x, y + PLUG + 0.1, z];

// A wire between two holes: long ones have plugs and stand up in a loop, short ones
// are bare at the ends and lie low.
export function link(color, from, to, height, lean = 0) {
  const a = hole(...from), b = hole(...to);
  const middle = (y, t) => [a[0] + (b[0] - a[0]) * t + lean, y, a[2] + (b[2] - a[2]) * t];
  if (height < 1.5) return { color, points: [a, [a[0], a[1] + height * 0.7, a[2]], middle(a[1] + height, 0.5), [b[0], b[1] + height * 0.7, b[2]], b] };
  const [ta, tb] = [top(a), top(b)];
  return { color, plugs: [a, b], points: [ta, [ta[0] + lean * 0.3, ta[1] + 1.1, ta[2]], middle(ta[1] + height, 0.5), [tb[0] + lean * 0.3, tb[1] + 1.1, tb[2]], tb] };
}

// A wire that comes in from elsewhere in the box through some points, to a hole.
export function lead(color, points, to) {
  const b = hole(...to), end = top(b), last = points[points.length - 1];
  const over = [end[0] + (last[0] - end[0]) * 0.12, end[1] + 2.2, end[2] + (last[2] - end[2]) * 0.12];
  return { color, plugs: [b], points: [...points, over, end] };
}

const PIN_ROWS = [-1, 1];
// Where the USB cable of a board leaves its plug, from the breadboard's centre.
export const usbCable = (espRow, d = 0) => [0, 1.6, hole(1, espRow)[2] + 5.85 + d];

// With its ESP32 over the middle, the pins in rows espRow - 9 to + 9.
export function Breadboard({ wires, espRow, children, ...props }) {
  const m = useMaterials();
  const faces = useMemo(() => [m.white, m.white, m.breadboard, m.white, m.white, m.white], [m]);
  return (
    <group {...props}>
      <Box size={[BOARD.w, BOARD.h, BOARD.d]} material={faces} position-y={BOARD.h / 2} />
      <group position={[0, 1.45, hole(1, espRow)[2]]}>
        <Pcb w={2.52} h={5.5} material={m.espBoard} rotation-x={-Math.PI / 2} />
        {PIN_ROWS.map((s) => <Box key={s} size={[0.24, 0.55, 4.83]} material={m.black} position={[s * 1.12, -0.34, 0]} />)}
        <Box size={[1.7, 0.3, 1.8]} material={m.zinc} position={[0, 0.18, -1.3]} />
        <mesh material={m.led} position={[0.7, 0.12, 1.2]}><boxGeometry args={[0.16, 0.08, 0.1]} /></mesh>
        <Box size={[0.75, 0.28, 0.6]} material={m.zinc} position={[0, 0.16, 2.5]} />
        <Box size={[0.6, 0.32, 0.6]} material={m.zinc} position={[0, 0.15, 2.95]} />
        <RoundedBox args={[1, 0.62, 2]} radius={0.12} material={m.abs} position={[0, 0.15, 4.2]} castShadow />
        <mesh material={m.abs} position={[0, 0.15, 5.5]} rotation-x={Math.PI / 2} castShadow><cylinderGeometry args={[0.22, 0.3, 1, 16]} /></mesh>
      </group>
      {children}
      {wires.map(({ plugs = [], ...wire }, i) => (
        <group key={i}>
          <Wire {...wire} />
          {plugs.map(([x, y, z]) => <Box key={`${x} ${z}`} size={[0.24, PLUG, 0.24]} material={m.black} position={[x, y + 0.1 + PLUG / 2, z]} />)}
        </group>
      ))}
    </group>
  );
}
