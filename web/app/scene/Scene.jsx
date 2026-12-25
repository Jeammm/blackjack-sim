import { useTexture } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import CameraControls from 'camera-controls';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { useGame } from '../game.js';
import { useAnimate } from '../loop.js';
import { BOX, CONTROLLER, PLAYERS } from '../layout.js';
import { MaterialsProvider, useCreateMaterials, useMaterials } from '../materials.js';
import { decodeRoom } from '../room.js';
import { BackHatch, CardboardBox } from './CardboardBox.jsx';
import { CoinAcceptor, Mechanism } from './CoinAcceptor.jsx';
import { CoinPile } from './CoinPile.jsx';
import { Controller } from './Controller.jsx';
import { Driver } from './Driver.jsx';
import { Dispenser, Electronics } from './Inside.jsx';
import { Merged } from './Merged.jsx';
import { Messages } from './Messages.jsx';

CameraControls.install({ THREE });

function Room() {
  const { gl, scene } = useThree();
  const image = useTexture(`${import.meta.env.BASE_URL}tex/room.webp`);
  useMemo(() => {
    gl.toneMapping = THREE.NeutralToneMapping;
    gl.shadowMap.autoUpdate = false; // see Driver
    const room = decodeRoom(image.image);
    const pmrem = new THREE.PMREMGenerator(gl);
    scene.environment = pmrem.fromEquirectangular(room).texture;
    scene.background = room;
    scene.backgroundBlurriness = 0.22;
    scene.backgroundIntensity = 1.1;
    scene.environmentIntensity = 1;
    // Turn the room so its big ceiling light is in front of the machine, not mirrored in its screens.
    scene.environmentRotation.set(0, -1.44, 0);
    scene.backgroundRotation.set(0, -1.44, 0);
    pmrem.dispose();
  }, [gl, scene, image]);
  // Three.js only looks at envMapIntensity on materials that hold the map themselves.
  useEffect(() => {
    scene.traverse(({ material }) => {
      for (const m of [material].flat()) {
        if (!m || (m.envMapIntensity ?? 1) === 1 || m.envMap) continue;
        m.envMap = scene.environment;
        m.envMapRotation.copy(scene.environmentRotation);
        m.needsUpdate = true;
      }
    });
  }, [scene]);
  return null;
}

// Soft darkness where two things meet, painted instead of worked out every frame.
function Contact({ size, ...props }) {
  const m = useMaterials();
  return <mesh material={m.contact} rotation={[-Math.PI / 2, 0, 0]} {...props}><planeGeometry args={size} /></mesh>;
}

function Desk() {
  const m = useMaterials();
  return (
    <>
      <mesh material={m.desk} position={[0, -1.25, 32]} receiveShadow><boxGeometry args={[170, 2.5, 130]} /></mesh>
      <Contact size={[BOX.w * 1.36, BOX.d * 1.46]} position={[0, 0.02, 0]} />
      {[1, 2].map((id) => {
        const { controller, acceptor } = PLAYERS[id];
        const [x, y, z] = controller.position;
        return (
          <group key={id}>
            <Contact size={[CONTROLLER.w * 1.4, CONTROLLER.d * 1.5]} position={[x, y + 0.02, z]} rotation={[-Math.PI / 2, 0, controller.turn]} />
            <Contact size={[8.9, 17]} position={[acceptor[0], acceptor[1] - 0.2, BOX.d / 2 + 0.02]} rotation={[0, 0, 0]} />
          </group>
        );
      })}
    </>
  );
}

function Machine() {
  const { table, botOn, hatchOpen, loop } = useGame();
  const [ajar, setAjar] = useState(false); // from when the hatch opens until it has swung shut
  useEffect(() => { if (hatchOpen) setAjar(true); }, [hatchOpen]);
  useEffect(() => loop.wakeShadows()); // whatever changed here is worth a new picture
  const seats = [1, 2].map((id) => ({ id, player: table.players[id], disabled: id === 2 && botOn }));
  return (
    <>
      <Merged>
        <Desk />
        <CardboardBox />
        {seats.map(({ id, player, disabled }) => (
          <group key={id}>
            <Controller player={player} disabled={disabled} />
            <CoinAcceptor player={player} disabled={disabled} />
            <Dispenser id={id} />
          </group>
        ))}
      </Merged>
      <Merged visible={hatchOpen || ajar}>
        {seats.map(({ id }) => <Mechanism key={id} id={id} />)}
        <Electronics />
      </Merged>
      <BackHatch onShut={() => setAjar(false)} />
      <CoinPile />
      <Messages />
    </>
  );
}

function Camera({ onTouch }) {
  const { controls, flyTo, loop } = useGame();
  const { camera, gl, events } = useThree();
  const size = useThree((s) => s.size);
  useEffect(() => {
    const target = new THREE.Vector3();
    const c = new CameraControls(camera, events.connected ?? gl.domElement);
    Object.assign(c, {
      minDistance: 12, maxDistance: 190, maxPolarAngle: 1.53, smoothTime: 0.35, draggingSmoothTime: 0.09, dollySpeed: 0.6,
    });
    // Low enough to look up under the lid, but never below the desk.
    c.addEventListener('update', () => {
      c.getTarget(target);
      c.maxPolarAngle = Math.acos(THREE.MathUtils.clamp((4 - target.y) / c.distance, -0.7, 0.04));
      if (c.polarAngle > c.maxPolarAngle + 0.01) c.rotatePolarTo(c.maxPolarAngle, false); // zoomed out or moved down
    });
    c.addEventListener('controlstart', onTouch);
    controls.current = c;
    flyTo('machine', false);
    return () => c.dispose();
  }, [camera, gl, events.connected, controls, flyTo, onTouch]);
  // The dealer's screen covers the top of the window and the panels the bottom, so fit
  // the machine between them. Panels change height during a round: use the tallest.
  const covered = useRef({ y: 0, scale: 1 });
  const goal = useRef({ y: 0, scale: 1 });
  const show = () => {
    const { width, height } = size, { y, scale } = covered.current;
    const w = width * scale, h = height * scale;
    camera.setViewOffset(w, h, (w - width) / 2, (h - height) / 2 + y, width, height);
  };
  useEffect(() => {
    const top = document.querySelector('.top'), consoles = document.querySelector('.consoles');
    const { width, height } = size;
    let first = true, tallest = 0, players = 0;
    const measure = () => {
      if (consoles.childElementCount !== players) tallest = 0;
      players = consoles.childElementCount;
      tallest = Math.max(tallest, height - consoles.getBoundingClientRect().top);
      const above = top.getBoundingClientRect().bottom, free = height - above - tallest;
      goal.current = { y: (tallest - above) / 2, scale: width < height ? 1 : THREE.MathUtils.clamp(free / height / 0.62, 0.6, 1) };
      if (first) covered.current = { ...goal.current };
      first = false;
      show();
      loop.wake();
    };
    const observer = new ResizeObserver(measure);
    observer.observe(top);
    observer.observe(consoles);
    measure();
    return () => observer.disconnect();
  }, [camera, size, loop]);
  useAnimate((dt) => {
    const now = covered.current, to = goal.current;
    if (Math.abs(to.y - now.y) < 0.3 && Math.abs(to.scale - now.scale) < 0.001) return false;
    const k = 1 - Math.exp(-7 * dt);
    now.y += (to.y - now.y) * k;
    now.scale += (to.scale - now.scale) * k;
    show();
    return true;
  });
  return null;
}

export function Scene({ lowQuality, onTouch }) {
  const { gl } = useThree();
  const materials = useCreateMaterials(Math.min(8, gl.capabilities.getMaxAnisotropy()));
  const shadowMap = lowQuality ? 1024 : 2048;
  return (
    <MaterialsProvider value={materials}>
      <Room />
      <Camera onTouch={onTouch} />
      {/* The ceiling light: the room photo lights everything, this adds the shadow. */}
      <directionalLight castShadow position={[-26, 82, 44]} intensity={1.3} color="#fff1dc"
        shadow-mapSize={[shadowMap, shadowMap]} shadow-radius={4} shadow-bias={-0.0006} shadow-normalBias={0.05}
        shadow-camera-left={-34} shadow-camera-right={36} shadow-camera-top={34} shadow-camera-bottom={-34}
        shadow-camera-near={20} shadow-camera-far={170} />
      <Machine />
      <Driver />
    </MaterialsProvider>
  );
}
