// Electronics shared by several places: the OLED module, jumper plugs, wires.
import { RoundedBox } from '@react-three/drei';
import { useMemo } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { plainBox, wire } from '../geometry.js';
import { useMaterials } from '../materials.js';
import { usePress } from '../pointer.js';

export const Box = ({ size, material, ...props }) => (
  <mesh material={material} castShadow receiveShadow {...props}>
    <boxGeometry args={size} />
  </mesh>
);

// Cardboard, with the texture at its true size. See plainBox().
export function Card({ size, printed, material, ...props }) {
  const geometry = useMemo(() => plainBox(size, printed), [...size, printed]);
  return <mesh geometry={geometry} material={material} castShadow receiveShadow {...props} />;
}

// A circuit board: picture on the top face only. Faces +z.
export function Pcb({ w, h, t = 0.14, material, ...props }) {
  const m = useMaterials();
  const materials = useMemo(() => [m.pcbEdge, m.pcbEdge, m.pcbEdge, m.pcbEdge, material, m.pcbEdge], [m, material]);
  return <Box size={[w, h, t]} material={materials} {...props} />;
}

export function Wire({ points, color, radius }) {
  const m = useMaterials();
  const geometry = useMemo(() => wire(points, radius), [points, radius]);
  const material = useMemo(() => m.wire(color), [m, color]);
  return <mesh geometry={geometry} material={material} castShadow />;
}

// The 0.96 inch OLED module, facing +z, 2.7 x 2.6 cm, with a patch of clear tape.
export function Oled({ board, view, label, tape = true, tapeTurn = 0, ...props }) {
  const m = useMaterials();
  const { screens, flyTo } = useGame();
  const screen = useMemo(() => new THREE.MeshPhysicalMaterial({
    color: '#010103', roughness: 0.12, envMapIntensity: 0.3,
    emissive: '#dce8ff', emissiveMap: screens[board].texture, emissiveIntensity: 1.5,
  }), [screens, board]);
  const press = usePress({ label, onPress: view && (() => flyTo(view)) });
  return (
    <group {...props} {...press}>
      <Pcb w={2.7} h={2.6} material={m.oledBoard} position-z={0.07} />
      <Box size={[2.62, 1.83, 0.13]} material={m.blackGloss} position={[0.03, -0.06, 0.205]} />
      <mesh material={screen} position={[0, 0.09, 0.272]}>
        <planeGeometry args={[2.2, 1.1]} />
      </mesh>
      <Box size={[1.12, 0.62, 0.05]} material={m.blackGloss} position={[-0.02, -1.02, 0.16]} />
      {[-0.4, -0.13, 0.14, 0.41].map((x) => (
        <mesh key={x} material={m.solder} position={[x - 0.02, 1.1, 0.15]} scale={[1, 1, 0.9]}>
          <sphereGeometry args={[0.085, 12, 8]} />
        </mesh>
      ))}
      {tape && (
        <mesh material={m.tapePatch} position={[0.1, 0, 0.3]} rotation-z={tapeTurn}>
          <planeGeometry args={[4.3, 4.1]} />
        </mesh>
      )}
    </group>
  );
}

// Jumper-wire plugs lying side by side, their wires bending down through a hole.
// Origin at the pins; the plugs point towards -z.
export function Plugs({ colors, ...props }) {
  const m = useMaterials();
  const wires = useMemo(() => colors.map((_, i) => {
    const x = (i - (colors.length - 1) / 2) * 0.26, s = (i % 2) * 0.06;
    return [[x, 0.14, -1.35], [x + s, 0.3, -1.62], [x + s, 0.18, -1.95], [x, -0.35, -2.1]];
  }), [colors]);
  return (
    <group {...props}>
      {colors.map((color, i) => (
        <group key={i}>
          <Box size={[0.24, 0.25, 1.4]} material={m.black} position={[(i - (colors.length - 1) / 2) * 0.26, 0.14 + (i % 3) * 0.012, -0.72]} />
          <Wire points={wires[i]} color={color} radius={0.06} />
        </group>
      ))}
    </group>
  );
}

// A small dark hole roughly cut in cardboard, lying flat.
export function RoughHole({ w, d, ...props }) {
  const m = useMaterials();
  const shape = useMemo(() => {
    return new THREE.Shape(Array.from({ length: 18 }, (_, i) => {
      const a = (i / 18) * Math.PI * 2, r = 1 + Math.sin(i * 12.9) * 0.13;
      return new THREE.Vector2(Math.cos(a) * w * 0.5 * r, Math.sin(a) * d * 0.5 * r);
    }));
  }, [w, d]);
  return (
    <mesh material={m.hole} rotation-x={-Math.PI / 2} {...props}>
      <shapeGeometry args={[shape]} />
    </mesh>
  );
}

export { RoundedBox };
