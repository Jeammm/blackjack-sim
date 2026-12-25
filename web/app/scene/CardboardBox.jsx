// The box itself: printed walls, the return openings, the leaning back panel and
// a hatch cut into the back.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { board, braceCells, braceProfile, braceSheet, plainTube, rectangle } from '../geometry.js';
import { BOX, BRACES, FRONT, OPENING, PANEL, PLAYERS } from '../layout.js';
import { useMaterials } from '../materials.js';
import { settle, useAnimate } from '../loop.js';
import { usePress } from '../pointer.js';
import { DealerBoard, DealerCable } from './DealerBoard.jsx';
import { PowerInlet } from './PowerInlet.jsx';
import { Card, Oled } from './parts.jsx';

const { w, h, d, wall } = BOX;
// Walls stop the mouse, so nothing behind them can be pressed by accident.
const stop = (event) => event.stopPropagation();
const SOLID = { onPointerDown: stop, onPointerMove: stop, onClick: stop };
const HATCH = { x0: -14.6, x1: 14.6, y0: 1.6, y1: 26.9, gap: 0.09 };

function ReturnOpening({ id }) {
  const m = useMaterials();
  const { coins } = useGame();
  const { opening } = PLAYERS[id];
  const press = usePress(useMemo(() => ({ label: 'Take your coins', onPress: () => coins.collect(id) }), [coins, id]));
  const flap = useMemo(() => {
    const g = new THREE.BoxGeometry(opening.w + 0.5, wall, 1.9);
    const p = g.attributes.position, uv = g.attributes.uv, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++)
      if (Math.abs(n.getY(i)) < 0.5) uv.setX(i, Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i));
      else uv.setXY(i, p.getX(i), p.getZ(i));
    return g;
  }, [opening.w]);
  const flapMaterials = useMemo(() => [m.edge, m.edge, m.kraft, m.kraft, m.edge, m.edge], [m]);
  const depth = OPENING.depth;
  const inner = id === 1 ? 1 : -1;
  return (
    <group position={[opening.x, OPENING.y, FRONT]} {...press}>
      <Card size={[opening.w + 0.3, 0.2, depth]} material={m.kraftInside} position={[0, -0.1, -depth / 2 - 0.1]} />
      {[-1, 1].map((side) => (
        // The wall on the servo's side stops short, to let its arm in.
        <Card key={side} size={[0.3, OPENING.h + 1.2, side === inner ? 3.9 : 6]} material={m.kraftInside}
          position={[side * (opening.w / 2 + 0.2), OPENING.h / 2, side === inner ? -2.3 : -3.35]} rotation-y={side * 0.03} />
      ))}
      <mesh geometry={flap} material={flapMaterials} position={[0.1, 0.02, 0.62]} rotation={[-0.3, 0, 0.03]} castShadow receiveShadow />
    </group>
  );
}

export function BackHatch({ onShut }) {
  const m = useMaterials();
  const { hatchOpen, toggleHatch, loop } = useGame();
  const door = useRef();
  const { x0, x1, y0, y1, gap } = HATCH;
  const geometry = useMemo(() =>
    board(rectangle(x0 + gap, y0 + gap, x1 - gap, y1 - gap), wall, { x0: -w / 2, y0: 0, w, h }).translate(-x0, 0, 0), []);
  const materials = useMemo(() => [m.back, m.edge, m.kraft], [m]);
  const press = usePress(useMemo(() => ({ label: hatchOpen ? 'Close the hatch' : 'Open the hatch', onPress: toggleHatch }), [hatchOpen, toggleHatch]));
  useAnimate((dt) => {
    const moving = settle(door.current.rotation, 'y', hatchOpen ? -2.05 : 0, 4, dt); // outwards
    if (moving) loop.wakeShadows();
    if (moving && !hatchOpen && door.current.rotation.y === 0) onShut();
    return moving;
  });
  return (
    <group position-z={-FRONT + wall} rotation-y={Math.PI}>
      <group ref={door} position={[x0, 0, 0]} {...press}>
        <mesh geometry={geometry} material={materials} castShadow receiveShadow />
      </group>
    </group>
  );
}

// A quarter-round fold along an edge of the box.
const Fold = ({ length, ...props }) => {
  const m = useMaterials();
  const geometry = useMemo(() => plainTube(wall, length), [length]);
  return <mesh geometry={geometry} material={m.kraft} {...props} castShadow receiveShadow />;
};

// Thick board on its edge, glued to the box top and to the leaning panel.
function Brace({ x, width, seed, glue, printed, ...size }) {
  const m = useMaterials();
  const sheet = 0.13;
  const g = useMemo(() => {
    const profile = braceProfile(size, PANEL.lean);
    return { sheet: braceSheet(profile, sheet), cells: braceCells(profile, width - sheet, seed) };
  }, []);
  const materials = useMemo(() => [m.kraft, m.edge, m.kraft], [m]);
  const foot = PANEL.z + wall / Math.cos(PANEL.lean); // where the panel's face meets the box
  return (
    <group>
      <group position={[x, h, foot - 0.03]}>
        {[-1, 1].map((side) => (
          <mesh key={side} geometry={g.sheet} material={materials} position-x={side * (width / 2 - sheet / 2) + sheet / 2} castShadow receiveShadow />
        ))}
        <mesh geometry={g.cells} material={m.flutes} castShadow receiveShadow />
        {printed && (
          <mesh material={m.boardPrint} position={[-width / 2 - 0.01, 2.7, 1.5]} rotation-y={-Math.PI / 2}>
            <planeGeometry args={[2.7, 4.6]} />
          </mesh>
        )}
      </group>
      <group position={[0, h, PANEL.z]} rotation-x={-PANEL.lean}>
        <mesh material={m.glue} position={[(glue[0] + glue[1]) / 2, size.back / 2 + 0.3, wall + 0.01]} receiveShadow>
          <planeGeometry args={[glue[1] - glue[0], size.back + 1.6]} />
        </mesh>
      </group>
      <mesh material={m.glue} position={[x, h + 0.01, foot + size.reach / 2]} rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[width + 1.1, size.reach + 1]} />
      </mesh>
    </group>
  );
}

export function CardboardBox() {
  const m = useMaterials();
  const inset = wall; // walls stop short of the corners, where the folds are
  const g = useMemo(() => {
    const cut = (x0, y0, x1, y1, holes = []) => {
      const s = rectangle(x0, y0, x1, y1);
      s.holes = holes.map((r) => rectangle(...r, THREE.Path));
      return s;
    };
    const openings = Object.values(PLAYERS).map(({ opening: o }) =>
      [o.x - o.w / 2, OPENING.y, o.x + o.w / 2, OPENING.y + OPENING.h]);
    const area = { x0: -w / 2, y0: 0, w, h };
    // Outline of the leaning panel, from the photo, with worn corners.
    const panel = new THREE.Shape([[-18.15, 0], [18.15, 0], [18.1, 8.9], [17.5, 10.3], [16.8, 10.7], [6, 10.75], [-6, 10.7], [-17.7, 10.9], [-18.15, 10.4]]
      .map((p) => new THREE.Vector2(...p)));
    return {
      front: board(cut(-w / 2 + inset, inset, w / 2 - inset, h - inset, openings), wall, area).translate(0, 0, FRONT - wall),
      back: board(cut(-w / 2 + inset, inset, w / 2 - inset, h - inset, [[HATCH.x0, HATCH.y0, HATCH.x1, HATCH.y1]]), wall, area)
        .rotateY(Math.PI).translate(0, 0, -FRONT + wall),
      panel: board(panel, wall, { x0: -18.15, y0: 0, w: 36.3, h: 10.9 }),
    };
  }, []);
  const materials = useMemo(() => ({
    front: [m.front, m.edge, m.kraftInside], back: [m.back, m.edge, m.kraftInside], panel: [m.panel, m.edge, m.kraft],
    // Box faces: +x, -x, +y, -y, +z, -z
    left: [m.kraftInside, m.side, m.kraft, m.kraft, m.kraft, m.kraft],
    right: [m.side, m.kraftInside, m.kraft, m.kraft, m.kraft, m.kraft],
    top: [m.kraft, m.kraft, m.top, m.kraftInside, m.kraft, m.kraft],
    bottom: m.kraftInside,
  }), [m]);
  const hd = d - inset * 2, hh = h - inset * 2, hw = w - inset * 2;
  return (
    <group>
      <mesh {...SOLID} geometry={g.front} material={materials.front} castShadow receiveShadow />
      <mesh {...SOLID} geometry={g.back} material={materials.back} castShadow receiveShadow />
      <Card {...SOLID} size={[wall, hh, hd]} printed={1} material={materials.left} position={[-w / 2 + wall / 2, h / 2, 0]} />
      <Card {...SOLID} size={[wall, hh, hd]} printed={0} material={materials.right} position={[w / 2 - wall / 2, h / 2, 0]} />
      <Card {...SOLID} size={[hw, wall, hd]} printed={2} material={materials.top} position={[0, h - wall / 2, 0]} />
      <Card size={[hw, wall, hd]} material={materials.bottom} position={[0, wall / 2, 0]} />
      {[-1, 1].flatMap((sx) => [
        ...[-1, 1].map((sz) => <Fold key={`v${sx}${sz}`} length={hh} position={[sx * (w / 2 - wall), h / 2, sz * (FRONT - wall)]} />),
        <Fold key={`d${sx}`} length={hd} position={[sx * (w / 2 - wall), h - wall, 0]} rotation-x={Math.PI / 2} />,
        <Fold key={`e${sx}`} length={hd} position={[sx * (w / 2 - wall), wall, 0]} rotation-x={Math.PI / 2} />,
      ])}
      {[-1, 1].flatMap((sz) => [wall, h - wall].map((y) => (
        <Fold key={`${sz}${y}`} length={hw} position={[0, y, sz * (FRONT - wall)]} rotation-z={Math.PI / 2} />
      )))}

      {/* Sticky-note pads level the back of the controllers. */}
      <Card size={[7.4, 0.24, 4.6]} material={m.sticky} position={[-12.6, h + 0.12, -0.4]} rotation-y={0.02} />
      <Card size={[9, 0.24, 4.6]} material={m.sticky} position={[5.5, h + 0.12, 0.6]} rotation-y={-0.03} />

      <group position={[0, h, PANEL.z]} rotation-x={-PANEL.lean}>
        <mesh {...SOLID} geometry={g.panel} material={materials.panel} castShadow receiveShadow />
        <Oled board="dealer" view="dealer" label="Dealer's screen" position={[...PANEL.oled, wall]} rotation-z={0.03} tapeTurn={-0.06} />
        <DealerBoard />
      </group>
      {BRACES.map((brace) => <Brace key={brace.x} {...brace} />)}

      {[1, 2].map((id) => {
        const { position, turn, tilt } = PLAYERS[id].sideScreen;
        return (
          <group key={id} position={position} rotation-y={turn}>
            <Oled board={`creditor${id}`} label={`Player ${id}'s coin box`} rotation-z={tilt} tapeTurn={0.03} />
          </group>
        );
      })}
      <PowerInlet />
      <DealerCable />
      <ReturnOpening id={1} />
      <ReturnOpening id={2} />
    </group>
  );
}
