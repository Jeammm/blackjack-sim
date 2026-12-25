import { useEffect, useState } from 'react';
import { guide } from '../sim/guide.js';

function read({ table, coins }) {
  return Object.fromEntries([1, 2].map((id) => {
    const player = table.players[id];
    const { seat, bet, maxBet, isBetting, button1, button2 } = player;
    const now = guide(table.players, id);
    const tray = coins.count('tray', id);
    const cashedOut = tray > 0 && seat.phase === 0 && seat.credit === 0 && !seat.isReady;
    if (cashedOut) Object.assign(now, {
      title: 'Take your coins', detail: 'They are in the opening at the bottom of the box.', actions: ['collect', 'coin'],
    });
    return [id, {
      ...now, bet, maxBet, isBetting, cashedOut,
      credit: seat.credit, result: seat.phase === 3 ? seat.result : null, staked: seat.bet, isReady: seat.isReady, phase: seat.phase,
      busy: { button1: button1.isBusy, button2: button2.isBusy },
    }];
  }));
}

// What both players can do now, looked up ten times a second.
export function useGuides(game) {
  const [guides, setGuides] = useState(() => read(game));
  const { table, coins } = game;
  useEffect(() => {
    let last = '';
    const timer = setInterval(() => {
      const now = read({ table, coins });
      const text = JSON.stringify(now);
      if (text !== last) setGuides(now);
      last = text;
    }, 100);
    return () => clearInterval(timer);
  }, [table, coins]);
  return guides;
}

// Does an action the way a hand would: on the simulated parts.
export function perform(action, { table, coins }, id) {
  const player = table.players[id];
  if (action === 'coin') coins.insert(id);
  else if (action === 'collect') coins.collect(id);
  else if (action === 'leave' || action === 'stand') player.button2.tap();
  else player.button1.tap();
}
