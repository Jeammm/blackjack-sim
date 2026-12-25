// One hand-made controller: a slab of folded cardboard with a knob, a screen and
// two red buttons.
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { board, flutedSides, handCut } from '../geometry.js';
import { CONTROLLER, PARTS, PLAYERS } from '../layout.js';
import { useMaterials } from '../materials.js';
import { settle, useAnimate } from '../loop.js';
import { usePress } from '../pointer.js';
import { sound } from '../sound.js';
import { MOVING } from './Merged.jsx';
import { TickRing } from './TickRing.jsx';
import { Box, Oled, Pcb, Plugs, RoughHole, RoundedBox } from './parts.jsx';

const { w, d, h } = CONTROLLER;
const DRAG_PX_PER_CLICK = 20;
const WHEEL_PER_CLICK = 60;
const WHEEL_PAUSE_MS = 80; // a trackpad flick keeps scrolling, so take clicks one at a time
const TURN_PER_CLICK = Math.PI / 10; // 20 detents per turn
const flatOn = [-Math.PI / 2, 0, 0]; // lays a part that faces +z on the table

function Knob({ player, disabled }) {
  const m = useMaterials();
  const { controls, setLabel } = useGame();
  const shaft = useRef();
  const drag = useRef(0);
  const wheel = useRef(0);
  const turnedAt = useRef(0);
  const { knob } = player;
  const turn = (clicks) => {
    if (clicks === 0) return;
    if (player.turnKnob(clicks) !== 0) sound.detent();
    setLabel(player.isBetting ? `Bet ${player.bet} of ${player.maxBet}` : 'The knob sets your bet once both players are ready');
  };
  const press = usePress(useMemo(() => ({
    label: 'Bet knob: drag or scroll',
    disabled,
    onDrag(dx, dy) {
      drag.current += dx - dy;
      const clicks = Math.trunc(drag.current / DRAG_PX_PER_CLICK);
      drag.current -= clicks * DRAG_PX_PER_CLICK;
      turn(clicks);
    },
    onUp: () => (drag.current = 0),
  }), [player, disabled]));
  const geometry = useMemo(() => { // a 6 mm shaft with a flat cut into it
    const shape = new THREE.Shape();
    shape.absarc(0, 0, 0.3, Math.PI * 0.18, Math.PI * 0.82, true);
    shape.closePath();
    return new THREE.ExtrudeGeometry(shape, { depth: 1.25, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.04, bevelSegments: 2, curveSegments: 32 });
  }, []);
  useAnimate((dt) => settle(shaft.current.rotation, 'y', -knob.clicks * TURN_PER_CLICK, 24, dt));
  const zoom = (on) => {
    const camera = controls.current;
    if (camera) camera.mouseButtons.wheel = on ? camera.constructor.ACTION.DOLLY : camera.constructor.ACTION.NONE;
  };
  return (
    <group position={[PARTS.shaft[0], 0, PARTS.shaft[1]]}>
      <RoundedBox args={[1.25, 0.62, 1.2]} radius={0.05} material={m.zinc} position-y={0.45} castShadow receiveShadow />
      <Box size={[1.0, 0.3, 1.24]} material={m.servo} position-y={0.4} />
      {[-0.28, 0, 0.28].map((x) => <Box key={x} size={[0.09, 0.4, 0.1]} material={m.solder} position={[x, 0.3, 0.72]} rotation-x={0.5} />)}
      <mesh material={m.zinc} position-y={1.05} castShadow><cylinderGeometry args={[0.36, 0.38, 0.65, 32]} /></mesh>
      {[0.9, 1.0, 1.1, 1.2, 1.3].map((y) => ( // thread
        <mesh key={y} material={m.zinc} position-y={y} rotation-x={Math.PI / 2}><torusGeometry args={[0.36, 0.022, 6, 32]} /></mesh>
      ))}
      <group ref={shaft} userData={MOVING}>
        <mesh material={m.zinc} position-y={1.4} castShadow><cylinderGeometry args={[0.3, 0.3, 0.7, 32]} /></mesh>
        <mesh geometry={geometry} material={m.zinc} position-y={1.7} rotation-x={-Math.PI / 2} castShadow />
      </group>
      <mesh {...press} visible={false} position-y={1.6} // easier to grab than the bare shaft
        onWheel={disabled ? undefined : (event) => {
          event.stopPropagation();
          if (event.timeStamp - turnedAt.current < WHEEL_PAUSE_MS) return;
          wheel.current -= event.deltaMode === 0 ? event.deltaY : event.deltaY * 40;
          if (Math.abs(wheel.current) < WHEEL_PER_CLICK) return;
          turn(Math.sign(wheel.current));
          wheel.current = 0;
          turnedAt.current = event.timeStamp;
        }}
        onPointerEnter={() => !disabled && zoom(false)}
        onPointerLeave={() => zoom(true)}>
        <cylinderGeometry args={[1.35, 1.6, 3.4, 16]} />
      </mesh>
      <TickRing player={player} disabled={disabled} />
    </group>
  );
}

// A cap that sinks while the simulated pin is held low.
function Cap({ button, travel, label, disabled, children, ...props }) {
  const cap = useRef();
  const wasDown = useRef(false);
  const press = usePress(useMemo(() => ({
    label, disabled, onDown: () => button.down(), onUp: () => button.up(),
  }), [button, label, disabled]));
  useAnimate((dt) => {
    if (button.isDown !== wasDown.current) (button.isDown ? sound.press : sound.release)();
    wasDown.current = button.isDown;
    return settle(cap.current.position, 'y', button.isDown ? -travel : 0, 40, dt);
  });
  return <group {...props} {...press}><group ref={cap} userData={MOVING}>{children}</group></group>;
}

const roundCap = [[0, 0.62], [0.42, 0.62], [0.54, 0.6], [0.61, 0.54], [0.63, 0.46], [0.65, 0.14], [0.74, 0.12], [0.77, 0.08], [0.77, 0]]
  .map(([x, y]) => new THREE.Vector2(x, y)).reverse();

const ENCODER_WIRES = ['#8a8d92', '#6b4a32', '#d4261c', '#e8762b', '#e9cf3a'];
const BUTTON_WIRES = ['#e8a24a', '#d4261c', '#8a8d92'];

export function Controller({ player, disabled }) {
  const m = useMaterials();
  const { id } = player;
  const { position, turn } = PLAYERS[id].controller;
  const sides = useMemo(() => flutedSides(w - 0.25, d - 0.25, h - 0.2, id * 31), [id]);
  const lid = useMemo(() => {
    const g = board(new THREE.Shape(handCut(w, d, id * 17)), 0.3, { x0: -w / 2, y0: -d / 2, w, h: d });
    return g.rotateX(-Math.PI / 2);
  }, [id]);
  const lidMaterials = useMemo(() => [m.controllerTop, m.edge, m.kraftInside], [m]);
  return (
    <group position={position} rotation={[0, turn, 0]}>
      <group position-y={CONTROLLER.lift} rotation-x={CONTROLLER.tilt}>
        <mesh geometry={sides} material={m.flutes} castShadow receiveShadow />
        <mesh geometry={lid} material={lidMaterials} position-y={h - 0.3} castShadow receiveShadow />
        <group position-y={h}>
          <group rotation-y={0.02}>
            <RoughHole w={1.7} d={0.9} position={[PARTS.encoder[0] - 0.15, 0.012, PARTS.encoder[1] - 3.0]} />
            <group position={[PARTS.encoder[0], 0.1, PARTS.encoder[1]]}>
              <Pcb w={1.9} h={2.7} material={m.encoderBoard} rotation={flatOn} />
              <Plugs colors={ENCODER_WIRES} position={[-0.15, 0.02, -1.15]} />
            </group>
            <Knob player={player} disabled={disabled} />
          </group>

          <Oled board={`player${id}`} view={id === 1 ? 'seat' : undefined} label={`Player ${id}'s screen`} tapeTurn={0.05 * id}
            position={[PARTS.oled[0], 0.0, PARTS.oled[1]]} rotation={[-Math.PI / 2, 0, -0.035]} />

          <group position={[PARTS.button2[0], 0, PARTS.button2[1]]} rotation-y={-0.05}>
            <RoundedBox args={[1.4, 0.34, 1.35]} radius={0.06} material={m.black} position-y={0.17} castShadow receiveShadow />
            <RoundedBox args={[1.12, 0.2, 1.08]} radius={0.05} material={m.black} position-y={0.4} castShadow />
            <Cap button={player.button2} travel={0.16} label="Leave / Stand" disabled={disabled} position={[0.06, 0.62, 0]}>
              <RoundedBox args={[0.94, 0.42, 0.94]} radius={0.05} material={m.darkRed} castShadow />
            </Cap>
          </group>

          <group rotation-y={-0.02}>
            <RoughHole w={1.5} d={0.8} position={[PARTS.button1Board[0], 0.012, PARTS.button1Board[1] - 2.6]} />
            <group position={[PARTS.button1Board[0], 0.12, PARTS.button1Board[1]]}>
              <Pcb w={2.3} h={2.4} material={m.buttonBoard} rotation={flatOn} />
              <Plugs colors={BUTTON_WIRES} position={[0, 0.04, -0.72]} />
              <group position={[PARTS.button1[0] - PARTS.button1Board[0], 0.07, PARTS.button1[1] - PARTS.button1Board[1]]}>
                <RoundedBox args={[1.2, 0.42, 1.2]} radius={0.04} material={m.black} position-y={0.21} castShadow />
                {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => (
                  <Box key={`${x}${z}`} size={[0.12, 0.2, 0.1]} material={m.solder} position={[x * 0.42, 0.08, z * 0.66]} />
                ))}
                <Cap button={player.button1} travel={0.2} label="Ready / Bet / Hit" disabled={disabled} position-y={0.52}>
                  <mesh material={m.red} castShadow><latheGeometry args={[roundCap, 48]} /></mesh>
                </Cap>
              </group>
            </group>
          </group>
        </group>
      </group>
    </group>
  );
}
