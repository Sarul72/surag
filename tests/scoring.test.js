import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../game/js/scoring.js';

const c = a => ({ color: 0, animal: a, ice: false });

test('line points and combo', () => {
  assert.equal(S.linePoints(1), 10);
  assert.equal(S.linePoints(2), 40);
  assert.equal(S.linePoints(3), 90);
  assert.equal(S.comboMultiplier(1), 1);
  assert.equal(S.comboMultiplier(2), 1.5);
  assert.equal(S.comboMultiplier(4), 2.5);
  assert.equal(S.placementPoints(5), 5);
});

test('herd bonus thresholds', () => {
  assert.deepEqual(S.herdBonus([c('sheep'), c('sheep'), c(null)]), { points: 0, herds: [] });
  assert.equal(S.herdBonus([c('sheep'), c('sheep'), c('sheep')]).points, 150);
  assert.equal(S.herdBonus(Array(5).fill(0).map(() => c('horse'))).points, 500);
  const mixed = S.herdBonus([...Array(3).fill(0).map(() => c('goat')), ...Array(4).fill(0).map(() => c('camel'))]);
  assert.equal(mixed.points, 150 + 200);
  assert.equal(mixed.herds.length, 2);
});
