// Repeatable random numbers, so the cardboard is torn the same way every time.
import { seededRandom } from '../sim/machine.js';

export function seeded(seed) {
  const next = seededRandom(seed);
  return (min = 0, max = 1) => min + (next() / 2 ** 32) * (max - min);
}
