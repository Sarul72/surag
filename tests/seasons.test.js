import { test } from 'node:test';
import assert from 'node:assert/strict';
import { seasonAt } from '../game/js/seasons.js';

test('season boundaries year 0 and 1', () => {
  assert.deepEqual(seasonAt(0), { year: 0, season: 0 });
  assert.deepEqual(seasonAt(399), { year: 0, season: 0 });
  assert.deepEqual(seasonAt(400), { year: 0, season: 1 });
  assert.deepEqual(seasonAt(1000), { year: 0, season: 2 });
  assert.deepEqual(seasonAt(1800), { year: 0, season: 3 });
  assert.deepEqual(seasonAt(2799), { year: 0, season: 3 });
  assert.deepEqual(seasonAt(2800), { year: 1, season: 0 });
  assert.deepEqual(seasonAt(3439), { year: 1, season: 0 });
  assert.deepEqual(seasonAt(3440), { year: 1, season: 1 });
});

test('huge scores do not hang', () => {
  assert.ok(seasonAt(1e9).year > 5);
});
