// Draws everything inside that never moves as one mesh per material, instead of
// hundreds of small ones. The originals stay, unseen, to be clicked on.
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { useGame } from '../game.js';

export const MOVING = { moving: true }; // userData of parts to leave alone

function* staticMeshes(object) {
  for (const child of object.children) {
    if (child.userData.moving || !child.visible) continue;
    if (child.isMesh && !child.isInstancedMesh) yield child;
    yield* staticMeshes(child);
  }
}

// The largest parts of the tree in which nothing ever moves.
const canMove = (object) => object.userData.moving || object.isInstancedMesh || object.children.some(canMove);
function* stillParts(object) {
  for (const child of object.children) {
    if (canMove(child)) yield* stillParts(child);
    else yield child;
  }
}
const nothing = () => {};

// The triangles of one material, with only the attributes it needs.
function piece(geometry, start, count, withColor) {
  const g = new THREE.BufferGeometry();
  const names = { position: 3, normal: 3, uv: 2, ...(withColor && { color: 3 }) };
  for (const [name, size] of Object.entries(names)) {
    const from = geometry.attributes[name];
    const array = from ? from.array.slice(start * size, (start + count) * size) : new Float32Array(count * size);
    g.setAttribute(name, new THREE.BufferAttribute(Float32Array.from(array), size));
  }
  return g;
}

function merge(root) {
  root.updateWorldMatrix(true, true);
  const toRoot = root.matrixWorld.clone().invert();
  const batches = new Map();
  const hidden = [...staticMeshes(root)];
  for (const mesh of hidden) {
    const { geometry, material, castShadow, receiveShadow } = mesh;
    const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, mesh.matrixWorld));
    const all = [{ start: 0, count: g.attributes.position.count, materialIndex: 0 }];
    for (const { start, count, materialIndex } of Array.isArray(material) ? g.groups : all) {
      const m = Array.isArray(material) ? material[materialIndex] : material;
      if (!m) continue;
      const key = `${m.uuid} ${castShadow} ${receiveShadow}`;
      if (!batches.has(key)) batches.set(key, { material: m, castShadow, receiveShadow, pieces: [] });
      batches.get(key).pieces.push(piece(g, start, count, m.vertexColors));
    }
    g.dispose();
  }
  const merged = [...batches.values()].map(({ material, castShadow, receiveShadow, pieces }) => {
    const mesh = new THREE.Mesh(mergeGeometries(pieces), material);
    return Object.assign(mesh, { castShadow, receiveShadow, matrixAutoUpdate: false });
  });
  for (const mesh of hidden) mesh.visible = false;
  root.add(...merged);
  // Three.js works out where everything is for every frame. Once is enough for these.
  const still = [...stillParts(root)];
  for (const part of still) part.updateMatrixWorld = nothing;
  return () => {
    for (const part of still) delete part.updateMatrixWorld;
    for (const mesh of hidden) mesh.visible = true;
    for (const mesh of merged) {
      root.remove(mesh);
      mesh.geometry.dispose();
    }
  };
}

export function Merged({ children, ...props }) {
  const root = useRef();
  const { loop } = useGame();
  useLayoutEffect(() => {
    const undo = merge(root.current);
    loop.wakeShadows();
    return undo;
  }, [loop]);
  return <group ref={root} {...props}>{children}</group>;
}
