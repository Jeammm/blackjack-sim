// Numbered labels on the parts inside, once the hatch is open. Each opens a card that
// explains the part, and the camera moves in.
import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { Vector3 } from 'three';
import { describe, NAMES } from '../sim/messages.js';
import { useGame } from './game.js';
import { BOX, HATCH } from './layout.js';
import { SIDES, STOPS } from './tour.js';

const PINS = STOPS.flatMap(({ title, parts }, stop) => parts.map((part) => ({
  key: `${stop} ${part.player}`, stop, title, part, point: new Vector3(...part.at),
})));
const HEADINGS = SIDES.map(({ player, at }) => ({ key: `side ${player}`, player, point: new Vector3(...at) }));
const EVERYTHING = [...PINS, ...HEADINGS];
const partOf = (stop, player) => STOPS[stop].parts.find((part) => part.player === player) ?? STOPS[stop].parts[0];

// Whether the straight line from the camera to a part goes through the hatch.
const BACK = -BOX.d / 2;
function canSee(camera, point) {
  if (camera.z >= BACK) return false;
  if (point.z < BACK) return true;
  const t = (BACK - camera.z) / (point.z - camera.z);
  const x = -(camera.x + (point.x - camera.x) * t), y = camera.y + (point.y - camera.y) * t;
  return x > HATCH.x0 && x < HATCH.x1 && y > HATCH.y0 && y < HATCH.y1;
}

export function Tour({ setView }) {
  const { table, controls, loop, flyTo, hatchOpen } = useGame();
  const [open, setOpen] = useState(null); // the stop whose card is shown
  const [player, setPlayer] = useState(1); // whose side we are on
  const [message, setMessage] = useState(null);
  const labels = useRef(new Map());
  const card = useRef();

  const go = useCallback((stop, whose) => {
    setView(null);
    setOpen(stop);
    setPlayer(whose);
    flyTo(partOf(stop, whose).view);
  }, [setView, flyTo]);
  const close = useCallback(() => {
    setOpen(null);
    setView('inside');
    flyTo('inside');
  }, [setView, flyTo]);

  useEffect(() => {
    if (!hatchOpen) setOpen(null);
  }, [hatchOpen]);
  useEffect(() => {
    if (open === null) return;
    card.current.focus({ preventScroll: true });
    const key = (event) => event.key === 'Escape' && close();
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open, close]);

  // Keep the labels on their parts, and hide the ones that cardboard is in front of.
  useEffect(() => {
    if (!hatchOpen) return;
    const seen = new Vector3();
    const place = () => {
      const camera = controls.current?.camera;
      if (!camera) return;
      for (const { key, point } of EVERYTHING) {
        const element = labels.current.get(key);
        if (!element) continue;
        seen.copy(point).project(camera);
        element.style.transform = `translate(${(((seen.x + 1) / 2) * innerWidth).toFixed(1)}px, ${(((1 - seen.y) / 2) * innerHeight).toFixed(1)}px)`;
        element.style.visibility = canSee(camera.position, point) && seen.z < 1 ? 'visible' : 'hidden';
      }
    };
    place();
    return loop.onFrame(place);
  }, [hatchOpen, controls, loop]);

  // The boards that talk to each other light up.
  useEffect(() => {
    if (!hatchOpen) return;
    return table.machine.on('message', (m) => {
      setMessage(m);
      for (const { key, part } of PINS) {
        if (part.board !== m.from && part.board !== m.to) continue;
        labels.current.get(key)?.firstChild.animate(
          [{ boxShadow: '0 0 0 0 #ffd166', background: '#ffd166', color: '#24264d' }, { boxShadow: '0 0 0 16px transparent' }],
          { duration: 900, easing: 'ease-out' });
      }
    });
  }, [hatchOpen, table]);

  if (!hatchOpen) return null;
  const stop = STOPS[open];
  const shown = stop && partOf(open, player);
  const latest = message && [message.from, message.to].includes(shown?.board) ? message : null;
  return (
    <>
      <div className="tour">
        {HEADINGS.map(({ key, player: whose }) => (
          <div key={key} className="side" ref={(e) => (e ? labels.current.set(key, e) : labels.current.delete(key))}>
            <span>Player {whose}</span>
          </div>
        ))}
        {PINS.map(({ key, stop: i, title, part }) => (
          <div key={key} className={part.player === 2 ? 'left' : undefined} ref={(e) => (e ? labels.current.set(key, e) : labels.current.delete(key))}>
            <button type="button" aria-pressed={part === shown} onClick={() => go(i, part.player ?? player)}
              aria-label={part.player ? `${title}, Player ${part.player}` : title}>
              <b>{i + 1}</b><span>{title}</span>
            </button>
          </div>
        ))}
      </div>
      {stop && (
        <section className="tour-card" aria-label="A look inside" ref={card} tabIndex={-1}>
          <header>
            <span>{open + 1} of {STOPS.length}</span>
            {shown.player ? (
              <div role="group" aria-label="Whose side">
                {[1, 2].map((whose) => (
                  <button key={whose} type="button" aria-pressed={whose === player} onClick={() => go(open, whose)}>Player {whose}</button>
                ))}
              </div>
            ) : <span>Shared by both players</span>}
            <button type="button" onClick={close}>Close</button>
          </header>
          <div aria-live="polite">
            <h2>{stop.title}</h2>
            <p>{stop.text}</p>
          </div>
          {shown.board && (
            <p className="latest">
              {latest
                ? <Fragment key={latest.ms}><b>{NAMES[latest.from]} → {NAMES[latest.to]}</b> {describe(latest)}</Fragment>
                : 'Its label lights up when this board sends or receives a message.'}
            </p>
          )}
          <footer>
            <button type="button" disabled={open === 0} onClick={() => go(open - 1, player)}>Back</button>
            {open < STOPS.length - 1
              ? <button type="button" className="main" onClick={() => go(open + 1, player)}>Next: {STOPS[open + 1].title}</button>
              : <a className="main" href="how.html" target="_blank" rel="noreferrer">How it’s made</a>}
          </footer>
        </section>
      )}
    </>
  );
}
