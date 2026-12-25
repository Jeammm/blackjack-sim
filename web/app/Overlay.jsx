// Everything on the page around the machine.
import { useEffect, useMemo, useRef, useState } from 'react';
import { NAMES, describe } from '../sim/messages.js';
import { BigScreen } from './BigScreen.jsx';
import { Console } from './Console.jsx';
import { About, HowToPlay } from './Dialogs.jsx';
import { useGame } from './game.js';
import { Markers } from './Markers.jsx';
import { Results } from './Results.jsx';
import { setMuted, sound } from './sound.js';
import { Tour } from './Tour.jsx';
import { useGuides } from './useGuides.js';

const VIEW_BUTTONS = [['follow', 'Follow the game'], ['machine', 'Machine'], ['seat', 'Controller'], ['slot', 'Coin slot'], ['dealer', 'Dealer'], ['inside', 'Inside'], ['under', 'Under the lid']];
const SEEN = 'blackjack-how-to-play';

const wasSeen = () => {
  try {
    return localStorage.getItem(SEEN) !== null;
  } catch {
    return false;
  }
};
const markSeen = () => {
  try {
    localStorage.setItem(SEEN, '1');
  } catch { /* private window: show it again next time */ }
};

// Where to look at this point of the game.
function bestView(guides, botOn) {
  const you = guides[1];
  if (botOn && you.cashedOut) return 'slot';
  const playing = (g) => g.phase > 0 || g.isReady;
  if (botOn ? playing(you) : playing(you) || playing(guides[2])) return botOn ? 'seat' : 'both';
  return (botOn ? [1] : [1, 2]).some((id) => guides[id].credit === 0) ? 'machine' : null; // null: stay here
}

// Everything can be played from the keyboard too.
function useKeyboard({ table, coins }) {
  useEffect(() => {
    const you = table.players[1];
    const held = { h: you.button1, s: you.button2 };
    const down = (event) => {
      const k = event.key.length === 1 ? event.key.toLowerCase() : event.key;
      if (event.repeat && !k.startsWith('Arrow')) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.target.closest('input, dialog')) return;
      if (held[k]) held[k].down();
      else if (k === 'c') coins.insert(1);
      else if (k === 't') coins.collect(1);
      else if (k === 'ArrowUp' || k === 'ArrowDown') {
        if (you.turnKnob(k === 'ArrowUp' ? 1 : -1) !== 0) sound.detent();
      } else return;
      event.preventDefault();
    };
    const up = (event) => held[event.key.toLowerCase()]?.up();
    addEventListener('keydown', down);
    addEventListener('keyup', up);
    return () => {
      removeEventListener('keydown', down);
      removeEventListener('keyup', up);
    };
  }, [table, coins]);
}

function HoverLabel({ text }) {
  const tag = useRef();
  useEffect(() => {
    const move = (e) => tag.current && (tag.current.style.transform = `translate(${e.clientX + 14}px, ${e.clientY + 16}px)`);
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);
  return <div ref={tag} className="hover-label" hidden={!text}>{text}</div>;
}

function MessageLog({ table }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    let id = 0;
    return table.machine.on('message', (m) => setRows((old) => [{ ...m, id: id++, text: describe(m) }, ...old].slice(0, 60)));
  }, [table]);
  return (
    <section className="messages" aria-label="Messages between the boards">
      <h2>Messages between the boards</h2>
      {rows.length === 0 && <p>Nothing yet. Insert a coin or press a button.</p>}
      <ol>
        {rows.map((m) => (
          <li key={m.id}><b>{NAMES[m.from]} → {NAMES[m.to]}</b><span>{m.text}</span></li>
        ))}
      </ol>
    </section>
  );
}

const Toggle = ({ on, onChange, children }) => (
  <button type="button" aria-pressed={on} onClick={() => onChange(!on)}>{children}</button>
);

export function Overlay({ label, view, setView, setBotOn, setShowMessages }) {
  const game = useGame();
  const { table, flyTo, botOn, showMessages } = game;
  const [bigScreens, setBigScreens] = useState(true);
  const [soundOn, setSoundOn] = useState(true);
  const [dialog, setDialog] = useState(wasSeen() ? null : 'how');
  const guides = useGuides(game);
  const humans = useMemo(() => (botOn ? [1] : [1, 2]), [botOn]);
  useKeyboard(game);

  const goal = view === 'follow' ? bestView(guides, botOn) : null;
  useEffect(() => {
    if (goal) flyTo(goal);
  }, [goal, flyTo]);

  const close = () => {
    if (dialog === 'how') markSeen();
    setDialog(null);
  };
  return (
    <div className="overlay">
      <Markers guides={guides} humans={humans} />
      <Results guides={guides} humans={humans} />
      <Tour setView={setView} />
      <div className="top">
        <nav className="views" aria-label="Views">
          {VIEW_BUTTONS.map(([name, title]) => (
            <button key={name} type="button" aria-pressed={view === name}
              onClick={() => {
                setView(name);
                flyTo(name === 'follow' ? bestView(guides, botOn) ?? (botOn ? 'seat' : 'both') : name);
              }}>{title}</button>
          ))}
        </nav>
        {bigScreens && <BigScreen name="dealer" title="Dealer" />}
        <nav className="options" aria-label="Options">
          <span className="choice" role="group" aria-label="Player 2">
            <button type="button" aria-pressed={botOn} onClick={() => setBotOn(true)}>Play the bot</button>
            <button type="button" aria-pressed={!botOn} onClick={() => setBotOn(false)}>Two players</button>
          </span>
          <Toggle on={bigScreens} onChange={setBigScreens}>Big screens</Toggle>
          <Toggle on={showMessages} onChange={setShowMessages}>Messages</Toggle>
          <Toggle on={soundOn} onChange={(on) => { setSoundOn(on); setMuted(!on); }}>Sound</Toggle>
          <button type="button" onClick={() => setDialog('how')}>How to play</button>
          <button type="button" onClick={() => setDialog('about')}>About</button>
        </nav>
      </div>
      {showMessages && <MessageLog table={table} />}
      <div className="consoles">
        {humans.map((id) => <Console key={id} id={id} now={guides[id]} both={!botOn} bigScreen={bigScreens} />)}
      </div>
      <HoverLabel text={label} />
      {dialog === 'how' && <HowToPlay onClose={close} />}
      {dialog === 'about' && <About onClose={close} />}
    </div>
  );
}
