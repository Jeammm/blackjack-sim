// The panel at the bottom: where the player is in the round, what to do now, and
// buttons that press the real ones.
import { STEPS } from '../sim/guide.js';
import { BigScreen } from './BigScreen.jsx';
import { useGame } from './game.js';
import { ACTIONS } from './places.js';
import { sound } from './sound.js';
import { perform } from './useGuides.js';

const PART_NAMES = { button1: 'round button', button2: 'square button' };

function BetPicker({ id, now }) {
  const { table } = useGame();
  const player = table.players[id];
  const setBet = (value) => {
    if (player.turnKnob(Math.round(value / 100) - player.bet / 100) !== 0) sound.detent();
  };
  const { bet, maxBet } = now;
  const half = Math.max(100, Math.round(maxBet / 200) * 100);
  const presets = [...new Map([[100, '100'], [half, 'Half'], [maxBet, 'Max']].map(([v, name]) => [v, name]))];
  return (
    <div className="bet">
      <button type="button" className="round" aria-label="Bet 100 less" disabled={bet === 0} onClick={() => setBet(bet - 100)}>−</button>
      <label>
        <span className="amount"><b>{bet}</b> of {maxBet}</span>
        <input type="range" min="0" max={maxBet} step="100" value={bet} aria-label="Bet"
          style={{ '--filled': `${(bet / maxBet) * 100}%` }} onChange={(e) => setBet(Number(e.target.value))} />
      </label>
      <button type="button" className="round" aria-label="Bet 100 more" disabled={bet >= maxBet} onClick={() => setBet(bet + 100)}>+</button>
      <div className="presets">
        {presets.map(([value, name]) => (
          <button key={name} type="button" aria-pressed={bet === value} onClick={() => setBet(value)}>{name}</button>
        ))}
      </div>
    </div>
  );
}

export function Console({ id, now, both, bigScreen }) {
  const game = useGame();
  const { step, title, detail, actions, tone, credit, busy } = now;
  return (
    <section className={`console ${both ? 'half' : ''} ${tone ?? ''}`} data-player={id} aria-label={`Player ${id}`}>
      <header>
        <strong>Player {id}</strong>
        <ol>
          {STEPS.map((name, i) => (
            <li key={name} className={i < step ? 'past' : ''} aria-current={i === step ? 'step' : undefined}>{name}</li>
          ))}
        </ol>
        <span className="credit">{credit} credits</span>
      </header>
      <div className="now">
        {bigScreen && <BigScreen name={`player${id}`} />}
        <div className="todo">
          <div className="words" role="status">
            <h2>{title}</h2>
            <p>{detail}</p>
          </div>
          {now.isBetting && now.maxBet > 0 && <BetPicker id={id} now={now} />}
          {actions.length > 0 && (
            <div className="actions">
              {actions.map((action, i) => {
                const { part, label } = ACTIONS[action];
                const equal = action === 'hit' || action === 'stand';
                const best = i === 0 && !(action === 'bet' && now.bet === 0);
                return (
                  <button key={action} type="button" className={`${part} ${best || equal ? 'main' : ''}`} disabled={busy[part]}
                    title={PART_NAMES[part] && `Presses the ${PART_NAMES[part]} on the controller`} onClick={() => perform(action, game, id)}>
                    <i aria-hidden="true" />{action === 'bet' ? `Bet ${now.bet}` : label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
