import { test } from 'node:test';
import assert from 'node:assert/strict';
import { raceTray, raceSeason } from '../game/js/race/sequence.js';

test('same seed and index give the same tray', () => {
  assert.deepEqual(raceTray(77, 4), raceTray(77, 4));
  assert.notDeepEqual(raceTray(77, 4), raceTray(77, 5));
  assert.notDeepEqual(raceTray(77, 0), raceTray(78, 0));
});

test('season follows tray index', () => {
  assert.deepEqual([0, 2, 3, 5, 6, 8, 9, 40].map(raceSeason), [0, 0, 1, 1, 2, 2, 3, 3]);
});

test('ice only from tray 9 on', () => {
  for (let n = 0; n < 9; n++) for (let s = 1; s < 20; s++) assert.ok(raceTray(s, n).every(p => p.tokens.every(t => !t.ice)));
  assert.ok(Array.from({ length: 40 }, (_, s) => raceTray(s, 9)).flat().some(p => p.tokens.some(t => t.ice)));
});
