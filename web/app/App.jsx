import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-700.css';
import { Canvas } from '@react-three/fiber';
import { useProgress } from '@react-three/drei';
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createTable } from '../sim/table.js';
import { Coins } from './coins.js';
import { GameContext } from './game.js';
import { VIEWS } from './layout.js';
import { Loop } from './loop.js';
import { Overlay } from './Overlay.jsx';
import { Scene } from './scene/Scene.jsx';
import { createScreens } from './screens.js';

const query = new URLSearchParams(location.search);
const isPhone = matchMedia('(pointer: coarse)').matches;
const lowQuality = (query.get('quality') ?? (isPhone ? 'low' : 'high')) === 'low';
const pixelRatio = Number(query.get('dpr')) || Math.min(devicePixelRatio, lowQuality ? 1.25 : 1.5);

export function App() {
  const [table, setTable] = useState(null);
  const [error, setError] = useState(null);
  const { active, progress } = useProgress();
  const [shown, setShown] = useState(false); // stays true once everything has loaded
  useEffect(() => {
    createTable().then(setTable, setError);
  }, []);
  useEffect(() => {
    if (table && !active && progress === 100) setShown(true);
  }, [table, active, progress]);
  if (error) return <p className="failed">The machine could not start: {String(error.message ?? error)}</p>;
  return (
    <>
      {table && <Game table={table} shown={shown} />}
      <div className={`loading ${shown ? 'done' : ''}`} aria-hidden={shown}>
        <p>Setting up the table…</p>
        <progress max="100" value={progress} />
      </div>
    </>
  );
}

function Game({ table, shown }) {
  const controls = useRef(null);
  const [label, setLabel] = useState(null);
  const [botOn, setBotOn] = useState(true);
  const [showMessages, setShowMessages] = useState(false);
  const [hatchOpen, setHatchOpen] = useState(false);
  const [view, setView] = useState('follow'); // 'follow' moves the camera with the game
  const coins = useMemo(() => new Coins(table), [table]);
  const screens = useMemo(() => createScreens(table.machine), [table]);
  const loop = useMemo(() => new Loop(), []);

  useEffect(() => {
    table.bot.enabled = botOn && shown;
  }, [table, botOn, shown]);
  useEffect(() => {
    window.game = { table, coins, controls, loop }; // handy in the console, and for tests
  }, [table, coins, loop]);

  const flyTo = useCallback((name, animate = true) => {
    const camera = controls.current;
    if (!camera) return;
    const { position: p, target: t } = VIEWS[name] ?? name; // a view, or the name of one
    // Step back on narrow windows, so the same things stay in the picture.
    const width = { machine: 1.25, both: 1.35, inside: 1.2, under: 1.2 }[name] ?? 1.05;
    const back = Math.max(1, width / (innerWidth / innerHeight));
    camera.setLookAt(...p.map((v, i) => t[i] + (v - t[i]) * back), ...t, animate);
    if (name === 'inside' || name === 'under') setHatchOpen(true);
    loop.wake();
  }, [loop]);
  const toggleHatch = useCallback(() => setHatchOpen((open) => !open), []);
  const onTouch = useCallback(() => setView(null), []); // the visitor has taken the camera

  const game = useMemo(
    () => ({ table, coins, screens, loop, controls, flyTo, setLabel, botOn, showMessages, hatchOpen, toggleHatch }),
    [table, coins, screens, loop, flyTo, botOn, showMessages, hatchOpen, toggleHatch]);

  return (
    <GameContext.Provider value={game}>
      <Canvas shadows="soft" frameloop="never" dpr={pixelRatio} aria-hidden="true"
        camera={{ fov: 28, near: 4, far: 700, position: VIEWS.machine.position }}>
        <Suspense fallback={null}>
          <Scene lowQuality={lowQuality} onTouch={onTouch} />
        </Suspense>
      </Canvas>
      {shown && <Overlay {...{ label, view, setView, setBotOn, setShowMessages }} />}
    </GameContext.Provider>
  );
}
