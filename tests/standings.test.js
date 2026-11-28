import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeStandings } from '../game/js/race/standings.js';

test('orders by score with roster tie order and shared places', () => {
  const s = computeStandings(['a', 'b', 'c', 'd'], { a: 50, b: 80, c: 50, d: 10 }, {});
  assert.deepEqual(s.order, ['b', 'a', 'c', 'd']);
  assert.deepEqual(s.rows.map(r => r.place), [1, 2, 2, 4]);
  assert.equal(s.winnerId, 'b');
  assert.equal(s.draw, false);
  assert.deepEqual(s.scores, { a: 50, b: 80, c: 50, d: 10 });
});

test('tied top score is a draw', () => {
  const s = computeStandings(['a', 'b'], { a: 70, b: 70 }, {});
  assert.equal(s.draw, true);
  assert.equal(s.winnerId, null);
});

test('missing finisher uses last progress and is marked disconnected', () => {
  const s = computeStandings(['a', 'b', 'c'], { a: 40 }, { b: 90 });
  assert.deepEqual(s.order, ['b', 'a', 'c']);
  assert.equal(s.rows[0].disconnected, true);
  assert.equal(s.winnerId, 'b');
  assert.equal(s.rows[2].score, 0);
  assert.equal(s.rows[2].disconnected, true);
});
