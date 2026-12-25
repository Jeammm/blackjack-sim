// Decodes the two C structs the boards send each other. Layout is the same on
// the ESP32 and in wasm32: 4-byte ints, little-endian.
const CARD = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const RESULTS = ['lose', 'win', 'draw'];

export const NAMES = {
  dealer: 'Dealer', player1: 'Player 1', player2: 'Player 2', creditor1: 'Coin box 1', creditor2: 'Coin box 2',
};

export const PHASE = { READY: 0, BET: 1, PLAY: 2, RESULT: 3 };

export function decode(from, bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const int = (offset) => view.getInt32(offset, true);
  if (from.startsWith('player')) {
    return {
      state: int(0),
      id: int(4),
      isReady: bytes[40] !== 0,
      bet: int(44),
      hit: bytes[48] !== 0,
      withdraw: int(52),
    };
  }
  const cards = (offset) => [0, 1, 2, 3, 4].map((i) => int(offset + i * 4)).filter(Boolean);
  return {
    phase: int(32),
    results: { 1: int(36), 2: int(40) },
    cards: { 1: cards(44), 2: cards(64) },
    dealerCards: cards(84),
    fromCoinBox: int(104) === 1,
    deposit: int(108),
  };
}

export const cardNames = (cards) => cards.map((c) => CARD[c]).join(' ');

export function describe({ from, to, data }) {
  if (from.startsWith('player')) {
    if (to.startsWith('creditor')) return `Leave: pay out ${data.withdraw} credits`;
    if (data.state === PHASE.READY) return 'Ready';
    if (data.state === PHASE.BET) return `Bet ${data.bet}`;
    return data.hit ? 'Hit' : 'Stand';
  }
  if (data.fromCoinBox) return `Coin in: +${data.deposit} credits`;
  const seat = to.at(-1);
  switch (data.phase) {
    case PHASE.READY: return 'New round';
    case PHASE.BET: return 'Place your bet';
    case PHASE.PLAY: return `Cards ${cardNames(data.cards[seat])}, dealer ${cardNames(data.dealerCards)}`;
    default: return `Result: ${RESULTS[data.results[seat]]}, dealer ${cardNames(data.dealerCards)}`;
  }
}
