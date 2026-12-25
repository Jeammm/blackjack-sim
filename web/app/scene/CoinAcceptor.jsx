// The chrome coin acceptor on the front, after info/images/full_machine.png, and
// its black mechanism inside the box, after info/images/creditor_3.png.
import { useMemo } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { acceptorDisc, slotStrip, spout, spoutSlot, teardrop, wire } from '../geometry.js';
import { ACCEPTOR, FRONT, PLAYERS } from '../layout.js';
import { useMaterials } from '../materials.js';
import { usePress } from '../pointer.js';
import { Box, RoundedBox, Wire } from './parts.jsx';

const { w, h, face } = ACCEPTOR;

function rounded(w2, h2, r, Type = THREE.Shape) {
  const s = new Type();
  s.moveTo(-w2 + r, -h2);
  s.lineTo(w2 - r, -h2); s.quadraticCurveTo(w2, -h2, w2, -h2 + r);
  s.lineTo(w2, h2 - r); s.quadraticCurveTo(w2, h2, w2 - r, h2);
  s.lineTo(-w2 + r, h2); s.quadraticCurveTo(-w2, h2, -w2, h2 - r);
  s.lineTo(-w2, -h2 + r); s.quadraticCurveTo(-w2, -h2, -w2 + r, -h2);
  return s;
}

// Wires, in cm from the back of the cardboard: x, y, and z going into the box.
const BODY_WIRES = [
  { color: '#d4261c', points: [[0.9, -0.4, -9.3], [1.6, -1.6, -11.2], [2.6, -6, -12.4], [1.5, -9.5, -12.6], [0.5, -14, -13]] },
  { color: '#e9e9e6', points: [[0.7, -0.6, -9.3], [1.0, -2.6, -11], [2.0, -7.4, -12], [0.8, -10, -12.8], [1.4, -14, -13.4]] },
  { color: '#8a8d92', points: [[0.5, -0.8, -9.3], [0.8, -3.2, -10.6], [1.4, -8.2, -11.4], [2.0, -14, -12.6]] },
  { color: '#17171a', points: [[0.4, -5.6, -9.3], [1.6, -6.4, -10.6], [0.6, -9, -12], [-0.4, -14, -13.2]] },
  // The red loop to the coil, and the tied bundle on top.
  { color: '#d4261c', points: [[1.5, 1.7, -8.2], [2.0, 1.6, -7.1], [2.1, 0.4, -6.5], [2.0, -1.6, -6.2]] },
  ...['#e9cf3a', '#1b49b8', '#e8762b', '#e9cf3a', '#6b4a32'].map((color, i) => ({
    color,
    points: [[1.0, 4.7 + i * 0.05, -4.4], [1.5, 4.7 + i * 0.12, -5.6], [1.4, 4.5 + i * 0.2, -7.2], [1.2, 3.6 + i * 0.16, -7.9 - i * 0.08], [0.7, 2.7, -7.6]],
  })),
];
const LEVER = { tip: [-0.2, -0.85, 0.09], end: [1.3, -2.65, 0.56] };
// "JY" in raised strokes, centred on the lever's round end.
const LETTERS = [
  [[-0.04, 0.2, 0], [-0.08, -0.08, 0], [-0.14, -0.2, 0], [-0.25, -0.2, 0], [-0.29, -0.1, 0]],
  [[0.04, 0.2, 0], [0.12, 0.02, 0]],
  [[0.3, 0.2, 0], [0.12, 0.02, 0], [0.09, -0.21, 0]],
];

export function CoinAcceptor({ player, disabled }) {
  const m = useMaterials();
  const { coins } = useGame();
  const [x, y] = PLAYERS[player.id].acceptor;
  const g = useMemo(() => {
    const frame = rounded(w / 2 - 0.3, h / 2 - 0.3, 0.05);
    frame.holes.push(rounded(w / 2 - 0.36, h / 2 - 0.36, 0.05, THREE.Path));
    const lower = new THREE.Shape();
    lower.absarc(0, 0.5, 0.25, 0, Math.PI, false);
    lower.lineTo(-0.25, -2.0);
    lower.lineTo(0.25, -2.0);
    return {
      frame: new THREE.ExtrudeGeometry(frame, { depth: face - 0.18, bevelEnabled: true, bevelSize: 0.3, bevelThickness: 0.28, bevelSegments: 1, curveSegments: 6 }),
      face: new THREE.ShapeGeometry(rounded(w / 2 - 0.3, h / 2 - 0.3, 0.1)),
      disc: acceptorDisc(),
      lips: slotStrip(0.21, ACCEPTOR.slotH / 2 + 0.05, 0.008),
      slot: slotStrip(0.16, ACCEPTOR.slotH / 2, 0.016),
      lower: new THREE.ShapeGeometry(lower),
      spout: spout(),
      spoutSlot: spoutSlot(),
      lever: new THREE.ExtrudeGeometry(teardrop(LEVER.tip, LEVER.end), { depth: 0.1, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 2, curveSegments: 24 }),
      letters: LETTERS.map((points) => wire(points, 0.032)),
    };
  }, []);
  const press = usePress(useMemo(() => ({
    label: 'Insert a coin', disabled, onPress: () => coins.insert(player.id),
  }), [coins, player, disabled]));

  return (
    <group position={[x, y, FRONT]} rotation-z={player.id === 1 ? 0.012 : -0.008}>
      <group {...press}>
        <mesh geometry={g.frame} material={m.chrome} castShadow />
        <mesh geometry={g.face} material={m.sparkle} position-z={face} receiveShadow />
        <group position={[0, ACCEPTOR.slotY, face]}>
          <mesh geometry={g.disc} material={m.chrome} castShadow />
          <mesh geometry={g.lips} material={m.zinc} />
          <mesh geometry={g.slot} material={m.hole} />
        </group>
        {[[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([sx, sy]) => (
          <group key={`${sx}${sy}`} position={[sx * (w / 2 - 0.72), sy * (h / 2 - 0.95), face]}>
            <Box size={[0.92, 1.05, 0.06]} material={m.chromeInside} position={[sx * 0.05, sy * 0.05, 0]} />
            <mesh material={m.zinc} scale-z={0.62} castShadow><sphereGeometry args={[0.41, 24, 16]} /></mesh>
          </group>
        ))}
        <mesh material={m.label} position={[-0.05, 0.62, face + 0.015]}><planeGeometry args={[4.1, 1.2]} /></mesh>
        <group position-z={face - 0.02}>
          <mesh geometry={g.lever} material={m.chrome} castShadow />
          <group position={[LEVER.end[0], LEVER.end[1], 0.16]}>
            <mesh material={m.chromeInside}><torusGeometry args={[0.44, 0.035, 10, 48]} /></mesh>
            {g.letters.map((letter, i) => <mesh key={i} geometry={letter} material={m.chromeInside} />)}
          </group>
        </group>
        {[[-1.25, -2.3], [0.75, -0.55]].map(([px, py]) => (
          <mesh key={px} material={m.chrome} position={[px, py, face]} scale-z={0.5}><sphereGeometry args={[0.11, 14, 10]} /></mesh>
        ))}
        <mesh geometry={g.lower} material={m.hole} position={[0, -2.35, face + 0.01]} />
        <group position={[0, ACCEPTOR.spoutY, face]}>
          <mesh geometry={g.spout} material={m.chromeInside} castShadow />
          <mesh geometry={g.spoutSlot} material={m.hole} />
        </group>
      </group>

    </group>
  );
}

// Side view of the plastic body, x being the depth into the box.
const bodyProfile = new THREE.Shape(
  [[0, -5], [4.6, -5], [4.6, -6.3], [8.8, -6.5], [8.8, 2.3], [3.2, 4.9], [0, 5.2]].map((p) => new THREE.Vector2(...p)));

function coil() {
  const turns = Array.from({ length: 220 }, (_, i) => new THREE.Vector3(Math.cos(i * 0.9) * 0.16, -i * 0.0125, Math.sin(i * 0.9) * 0.16));
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(turns), 440, 0.028, 4);
}

// Everything behind the cardboard, seen through the hatch.
export function Mechanism({ id }) {
  const m = useMaterials();
  const [x, y] = PLAYERS[id].acceptor;
  const spring = useMemo(coil, []);
  const side = 1.53; // the face with the moving parts looks towards +x
  const alongX = [0, 0, Math.PI / 2];
  return (
    <group position={[x, y, FRONT - 0.4]}>
      <Box size={[4.6, 11.0, 0.5]} material={m.abs} position-z={-0.25} />
      <mesh material={m.abs} position={[-1.45, 0, 0]} rotation-y={Math.PI / 2} castShadow receiveShadow>
        <extrudeGeometry args={[bodyProfile, { depth: 2.9, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }]} />
      </mesh>
      {[[-2.5, 5.3], [2.5, 5.3], [-2.5, -5.3], [2.5, -5.3]].map(([bx, by]) => (
        <group key={`${bx}${by}`} position={[bx, by, 0]} rotation-x={Math.PI / 2}>
          <mesh material={m.gold} position-y={-0.12} castShadow><cylinderGeometry args={[0.42, 0.42, 0.06, 24]} /></mesh>
          <mesh material={m.gold} position-y={-0.3} castShadow><cylinderGeometry args={[0.34, 0.34, 0.3, 6]} /></mesh>
          <mesh material={m.zinc} position-y={-0.7} castShadow><cylinderGeometry args={[0.17, 0.17, 1.4, 16]} /></mesh>
        </group>
      ))}

      {/* Hinged flap and its spring */}
      <group position={[side + 0.35, 2.2, -3.2]} rotation-x={0.16}>
        <Box size={[0.8, 4.6, 2.3]} material={m.abs} />
        <Box size={[0.9, 0.5, 0.9]} material={m.black} position={[0.05, -0.6, 0.2]} />
        <mesh material={m.zinc} position={[0.42, 1.8, -0.7]} rotation={alongX}><cylinderGeometry args={[0.15, 0.15, 0.08, 16]} /></mesh>
      </group>
      <mesh geometry={spring} material={m.zinc} position={[side + 0.35, -0.4, -3.1]} rotation-x={-0.12} castShadow />

      {/* Coil under a black cover with two brass screws */}
      <mesh material={m.copperCoil} position={[side + 0.35, -2.5, -6.1]} rotation={alongX} castShadow><cylinderGeometry args={[0.85, 0.85, 0.7, 28]} /></mesh>
      <RoundedBox args={[0.3, 2.1, 2.7]} radius={0.12} material={m.black} position={[side + 0.62, -3.4, -5.2]} rotation-x={0.12} castShadow />
      {[[-3.2, -4.0], [-3.9, -6.6]].map(([py, z]) => (
        <group key={z} position={[side + 0.6, py, z]} rotation={alongX}>
          <mesh material={m.black}><cylinderGeometry args={[0.45, 0.45, 0.4, 20]} /></mesh>
          <mesh material={m.gold} position-y={-0.22}><cylinderGeometry args={[0.26, 0.26, 0.08, 20]} /></mesh>
        </group>
      ))}
      {[[1.0, -5.5], [-5.6, -6.4]].map(([py, z]) => (
        <Box key={py} size={[0.5, 0.7, 0.9]} material={m.clip} position={[side + 0.25, py, z]} rotation-x={0.3} />
      ))}
      <mesh material={m.clip} position={[side + 0.1, -5.4, -7.6]} rotation={alongX}><cylinderGeometry args={[0.16, 0.16, 0.2, 14]} /></mesh>

      {/* Circuit board held along the back edge */}
      <Box size={[1.6, 7.9, 0.12]} material={m.greenBoard} position={[0.35, -2.1, -9.0]} />
      <Box size={[1.1, 8.8, 0.7]} material={m.abs} position={[-0.95, -2.1, -9.15]} />
      {[2.2, -1.6, -3.4, -6.4].map((py) => <Box key={py} size={[3.0, 0.5, 0.75]} material={m.abs} position={[0, py, -9.15]} />)}
      <Box size={[1.0, 0.6, 0.35]} material={m.white} position={[0.6, -0.6, -9.15]} />

      {/* Motor housing on top, its sticker, and the tied wires */}
      <Box size={[2.1, 1.3, 2.6]} material={m.abs} position={[0.2, 4.6, -3.4]} rotation-x={-0.2} />
      <mesh material={m.greenSticker} position={[0.2, 5.27, -3.6]} rotation-x={-Math.PI / 2 - 0.2}><circleGeometry args={[0.85, 28]} /></mesh>
      <mesh material={m.zinc} position={[-0.3, 5.1, -1.1]} rotation-x={Math.PI / 2 - 0.15} castShadow><cylinderGeometry args={[0.55, 0.55, 1.9, 24]} /></mesh>
      <mesh material={m.white} position={[1.45, 4.85, -6.2]}><torusGeometry args={[0.36, 0.07, 8, 20]} /></mesh>
      {BODY_WIRES.map((props, i) => <Wire key={i} {...props} />)}
    </group>
  );
}
