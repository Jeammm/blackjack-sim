import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Resolution } from '../web/app/resolution.js';

// Moves for a while on a computer whose frames take cost(ratio) ms.
function move(resolution, cost, frames = 200) {
  for (let i = 0; i < frames; i++) resolution.draw(Math.max(16.7, cost(resolution.ratio)));
}
const rest = (resolution) => Array.from({ length: 30 }, () => resolution.rest()).filter(Boolean).length;

test('a fast computer keeps every pixel', () => {
  const r = new Resolution(1.5);
  move(r, () => 9);
  assert.equal(r.ratio, 1.5);
  assert.equal(rest(r), 0);
});

test('a slow graphics chip gets fewer pixels while moving, and one sharp frame after', () => {
  const r = new Resolution(1);
  move(r, (ratio) => 45 * ratio ** 2);
  assert.ok(r.ratio < 0.8 && r.ratio >= 0.6, `${r.ratio}`);
  assert.equal(rest(r), 1);
  assert.equal(r.ratio, 1);
  move(r, (ratio) => 45 * ratio ** 2, 10);
  assert.ok(r.ratio < 0.8, 'remembered for the next move');
});

test('it stays sharp where fewer pixels would not help', () => {
  const r = new Resolution(1.25);
  move(r, () => 33.3); // a phone saving power draws 30 a second whatever happens
  assert.equal(r.ratio, 1.25);
});

test('a single new frame, such as a blinking screen, is sharp', () => {
  const r = new Resolution(1);
  move(r, (ratio) => 60 * ratio ** 2);
  rest(r);
  r.draw(16.7);
  assert.equal(r.ratio, 1);
});
