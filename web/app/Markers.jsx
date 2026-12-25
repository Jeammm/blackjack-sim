// Labels pinned to the parts of the machine that can be used now.
import { useEffect, useMemo, useRef } from 'react';
import { Vector3 } from 'three';
import { Face } from './Face.jsx';
import { useGame } from './game.js';
import { ACTIONS, PLACES } from './places.js';

function markersFor(id, now) {
  const list = now.actions
    .filter((action, i) => i === 0 || action === 'stand' || action === 'hit')
    .map((action) => ({ part: ACTIONS[action].part, text: ACTIONS[action].label }));
  if (now.isBetting && now.maxBet > 0) {
    if (now.bet === 0) return [{ id, part: 'knob', text: 'Turn to bet' }];
    list[0].text = `Bet ${now.bet}`;
  }
  return list.map((marker) => ({ id, ...marker }));
}

const RESULTS = {
  win: (id, bet) => `Player ${id} wins ${bet}`,
  lose: (id, bet) => `Player ${id} loses ${bet}`,
  draw: (id) => `Player ${id} draws`,
};
// Over each controller while the result shows, the bot's too.
function resultFor(id, { result, staked }) {
  if (!result) return [];
  return [{ id, part: 'back', text: RESULTS[result](id, staked), result }];
}

export function Markers({ guides, humans }) {
  const { controls, loop } = useGame();
  const elements = useRef(new Map());
  const markers = useMemo(() => [
    ...humans.flatMap((id) => markersFor(id, guides[id])),
    ...[1, 2].flatMap((id) => resultFor(id, guides[id])),
  ], [guides, humans]);
  useEffect(() => {
    const seen = new Vector3(), toCamera = new Vector3();
    const place = () => {
      const camera = controls.current?.camera;
      if (!camera) return;
      for (const [key, element] of elements.current) {
        const [id, part] = key.split(' ');
        const { point, normal } = PLACES[id][part];
        seen.copy(point).project(camera);
        const facing = toCamera.copy(camera.position).sub(point).normalize().dot(normal) > 0.12;
        const x = ((seen.x + 1) / 2) * innerWidth, y = ((1 - seen.y) / 2) * innerHeight;
        element.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
        element.style.visibility = facing && seen.z < 1 ? 'visible' : 'hidden';
      }
    };
    place();
    return loop.onFrame(place);
  }, [controls, loop, markers]);
  return (
    <div className="markers" aria-hidden="true">
      {markers.map(({ id, part, text, result }) => {
        const key = `${id} ${part}`;
        return (
          <div key={key} className={`marker ${result ? `result ${result}` : ''}`} ref={(e) => (e ? elements.current.set(key, e) : elements.current.delete(key))}>
            {result ? <Face result={result} /> : <i />}<span>{text}</span>
          </div>
        );
      })}
    </div>
  );
}
