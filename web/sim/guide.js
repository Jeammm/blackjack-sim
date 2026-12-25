// What a player can do now, in words and as a list of actions, best first. Used by
// the hint line, the buttons on the page and the markers on the machine.
import { handTotal } from './bot.js';
import { PHASE } from './messages.js';

export const STEPS = ['Coins', 'Ready', 'Bet', 'Play', 'Result'];

const credits = (n) => `${n} credit${n === 1 ? '' : 's'}`;

// Returns { step, title, detail, actions, tone }. Actions: coin, ready, leave, bet,
// hit, stand. With no actions, the player is waiting.
export function guide(players, id) {
  const { seat, coinSlot, coinsInHand, bet, maxBet } = players[id];
  const other = players[3 - id].seat;
  const them = `Player ${3 - id}`;
  switch (seat.phase) {
    case PHASE.READY:
      if (seat.isReady)
        return other.isReady
          ? { step: 1, title: 'Both players are ready', detail: 'The round is starting.', actions: [] }
          : { step: 1, title: `Waiting for ${them}`, detail: `You are ready. ${them} still has to press Ready.`, actions: [] };
      if (seat.credit === 0) {
        if (coinSlot.waiting > 0 || coinsInHand > 0)
          return { step: 0, title: 'Counting your coins', detail: 'Each coin takes about a second.', actions: ['coin'] };
        return { step: 0, title: 'Insert a coin', detail: 'Each coin is worth 100 credits.', actions: ['coin'] };
      }
      return {
        step: 1,
        title: 'Press Ready to start',
        detail: 'Or add more coins, or cash out to get yours back.',
        actions: ['ready', 'coin', 'leave'],
      };
    case PHASE.BET:
      if (seat.hasBet) return { step: 2, title: `You bet ${seat.bet}`, detail: `Waiting for ${them} to bet.`, actions: [] };
      return {
        step: 2,
        title: 'Choose your bet',
        detail: bet === 0 ? 'Turn the knob, or drag the slider.'
          : bet === maxBet ? 'That is the most you can bet. Win and you get it doubled.'
          : 'Win and you get it doubled.',
        actions: ['bet'],
      };
    case PHASE.PLAY: {
      const total = handTotal(seat.cards);
      if (seat.hasStood)
        return {
          step: 3,
          title: `You stand on ${total}`,
          detail: other.hasStood ? 'The dealer is drawing cards.' : `Waiting for ${them}.`,
          actions: [],
        };
      if (total > 21)
        return { step: 3, title: `${total} is over 21`, detail: 'This hand is lost. Press Stand to finish it.', actions: ['stand'] };
      return {
        step: 3,
        title: `You have ${total}`,
        detail: total === 21 ? 'You cannot do better. Press Stand.' : 'Hit takes another card. Stand keeps this hand.',
        actions: total >= 17 ? ['stand', 'hit'] : ['hit', 'stand'],
      };
    }
    default: {
      const dealer = handTotal(seat.dealerCards);
      const theirs = dealer > 21 ? `The dealer went over with ${dealer}.` : `The dealer has ${dealer}.`;
      return {
        step: 4,
        tone: seat.result,
        title: { win: `You win ${credits(seat.bet)}`, lose: `You lose ${credits(seat.bet)}`, draw: 'A draw, you keep your bet' }[seat.result],
        detail: `You have ${handTotal(seat.cards)}. ${theirs} The next round starts by itself.`,
        actions: [],
      };
    }
  }
}
