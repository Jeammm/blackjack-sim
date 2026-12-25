// While a player is betting, nine lights around the knob show the bet: lit up to
// the bet, dim up to what they can afford.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useAnimate } from '../loop.js';
import { MOVING } from './Merged.jsx';

const TICKS = 9;
const RADIUS = 1.75;
const LIT = new THREE.Color('#ff4a1c').multiplyScalar(1.5), FREE = new THREE.Color('#8a5a36'), OFF = new THREE.Color('#5c4a3a');

export function TickRing({ player, disabled }) {
  const mesh = useRef();
  const shown = useRef('');
  const material = useMemo(() => new THREE.MeshBasicMaterial({ toneMapped: false }), []);
  const setUp = (instances) => {
    mesh.current = instances;
    if (!instances) return;
    const matrix = new THREE.Matrix4();
    for (let i = 0; i < TICKS; i++) {
      const a = Math.PI * (1.22 - (1.44 * i) / (TICKS - 1)); // clockwise from lower left to lower right
      instances.setMatrixAt(i, matrix.makeRotationY(a).setPosition(Math.cos(a) * RADIUS, 0.62, -Math.sin(a) * RADIUS));
      instances.setColorAt(i, OFF);
    }
  };
  useAnimate(() => {
    const on = player.isBetting && !disabled;
    const state = on ? `${player.bet} ${player.maxBet}` : '';
    if (state === shown.current) return false;
    shown.current = state;
    mesh.current.visible = on;
    for (let i = 0; i < TICKS; i++) {
      const value = (i + 1) * 100;
      mesh.current.setColorAt(i, value <= player.bet ? LIT : value <= player.maxBet ? FREE : OFF);
    }
    mesh.current.instanceColor.needsUpdate = true;
    return true;
  });
  return (
    <instancedMesh ref={setUp} args={[undefined, material, TICKS]} visible={false} userData={MOVING} frustumCulled={false}>
      <boxGeometry args={[0.42, 0.08, 0.16]} />
    </instancedMesh>
  );
}
