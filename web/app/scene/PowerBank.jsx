// The power bank on the floor of the box, which runs the ESP32s over USB.
import * as THREE from 'three';
import { BOX } from '../layout.js';
import { useMaterials } from '../materials.js';
import { Box, RoundedBox } from './parts.jsx';

const SIZE = [7, 1.5, 13];
const PLACE = [0.6, BOX.wall + SIZE[1] / 2, 4.4], TURN = 0.3;
const PORTS = [-2, -1, 0, 1, 2]; // one for each ESP32
const portX = (port) => port * 1.27;

// Points straight out of a port, at these distances from it.
export const bankPort = (port, distances) => distances.map((d) =>
  new THREE.Vector3(portX(port), 0, -SIZE[2] / 2 - d).applyAxisAngle(new THREE.Vector3(0, 1, 0), TURN).add(new THREE.Vector3(...PLACE)).toArray());

export function PowerBank() {
  const m = useMaterials();
  return (
    <group position={PLACE} rotation-y={TURN}>
      <RoundedBox args={SIZE} radius={0.35} material={m.blackGloss} castShadow />
      {PORTS.map((port) => (
        <group key={port} position={[portX(port), 0, -SIZE[2] / 2]}>
          <Box size={[1.05, 0.45, 0.5]} material={m.zinc} position-z={-0.2} />
          <RoundedBox args={[1.12, 0.7, 1.9]} radius={0.12} material={m.abs} position-z={-1.35} castShadow />
          <mesh material={m.abs} position-z={-2.6} rotation-x={-Math.PI / 2} castShadow><cylinderGeometry args={[0.22, 0.32, 0.8, 16]} /></mesh>
        </group>
      ))}
    </group>
  );
}
