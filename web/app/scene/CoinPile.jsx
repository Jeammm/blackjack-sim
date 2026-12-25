// Draws every coin in one go. Clicking a coin in the purse drops it in the slot;
// clicking one in a return opening picks them all up.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { coinFaces, coinRim } from '../geometry.js';
import { MAX_COINS } from '../coins.js';
import { useAnimate } from '../loop.js';
import { useMaterials } from '../materials.js';

const matrix = new THREE.Matrix4();
const one = new THREE.Vector3(1, 1, 1);

export function CoinPile() {
  const m = useMaterials();
  const { coins, setLabel, botOn } = useGame();
  const faces = useRef(), rims = useRef();
  const g = useMemo(() => ({ faces: coinFaces(), rim: coinRim() }), []);
  const drawn = useRef(-1);
  useAnimate(() => {
    if (drawn.current === coins.version) return false;
    drawn.current = coins.version;
    coins.list.forEach((coin, i) => {
      matrix.compose(coin.position, coin.quaternion, one);
      faces.current.setMatrixAt(i, matrix);
      rims.current.setMatrixAt(i, matrix);
    });
    for (const mesh of [faces.current, rims.current]) {
      mesh.count = coins.list.length;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    return true;
  });
  const usable = (coin) => coin && (coin.place === 'tray' || (coin.place === 'purse' && !(botOn && coin.player === 2)));
  const handlers = {
    onPointerMove(event) {
      const coin = coins.list[event.instanceId];
      if (!usable(coin)) return;
      event.stopPropagation();
      document.body.style.cursor = 'pointer';
      setLabel(event.pointerType === 'mouse' ? (coin.place === 'tray' ? 'Take your coins' : 'Insert a coin') : null);
    },
    onPointerOut() {
      document.body.style.cursor = '';
      setLabel(null);
    },
    onClick(event) {
      const coin = coins.list[event.instanceId];
      if (event.delta > 6 || !usable(coin)) return;
      event.stopPropagation();
      if (coin.place === 'tray') coins.collect(coin.player);
      else coins.insert(coin.player);
    },
  };
  return (
    <group {...handlers}>
      <instancedMesh ref={faces} args={[g.faces, m.coin, MAX_COINS]} castShadow receiveShadow frustumCulled={false} />
      <instancedMesh ref={rims} args={[g.rim, m.coinRim, MAX_COINS]} castShadow receiveShadow frustumCulled={false} />
    </group>
  );
}
