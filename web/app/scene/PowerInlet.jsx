// The 12 V socket for the coin acceptors on Player 2's side of the box, with an angled
// plug in it and its cable, which runs over the desk and off the back.
import { JACK } from '../layout.js';
import { useMaterials } from '../materials.js';
import { Box, Wire } from './parts.jsx';

const DOWN = -1.92; // turns a part standing up to point back and a little down
const CABLE = [[0.95, -0.9, -2.5], [1.2, -1.7, -3.7], [2.6, -3.3, -5.6], [5.5, -3.68, -8.6], [11, -3.7, -14.5], [15.4, -3.7, -20], [16.6, -3.7, -22.4],
  [16.9, -4.4, -23.3], [17, -12, -23.8], [17, -34, -24]];

export function PowerInlet() {
  const m = useMaterials();
  return (
    <group position={[JACK.x, JACK.y, JACK.z]}>
      <Box size={[0.1, 1.05, 1.05]} material={m.hole} position-x={0.02} />
      <Box size={[0.16, 0.95, 0.95]} material={m.black} position-x={0.06} />
      <mesh material={m.abs} position-x={0.7} rotation-z={Math.PI / 2} castShadow receiveShadow><cylinderGeometry args={[0.46, 0.5, 1.2, 28]} /></mesh>
      <mesh material={m.abs} position-x={0.95} castShadow><sphereGeometry args={[0.47, 24, 16]} /></mesh>
      <group position-x={0.95} rotation-x={DOWN}>
        <mesh material={m.abs} position-y={0.75} castShadow><cylinderGeometry args={[0.34, 0.46, 1.5, 24]} /></mesh>
        {[1.6, 1.8, 2.0, 2.2, 2.4].map((y) => (
          <mesh key={y} material={m.abs} position-y={y} castShadow><cylinderGeometry args={[0.29, 0.31, 0.12, 20]} /></mesh>
        ))}
        <mesh material={m.abs} position-y={2.1} castShadow><cylinderGeometry args={[0.22, 0.24, 1.3, 16]} /></mesh>
      </group>
      <Wire color="#17171a" radius={0.19} points={CABLE} />
    </group>
  );
}
