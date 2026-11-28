import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng } from '../game/js/rng.js';
import { makeTray, ANIMALS } from '../game/js/generator.js';
import { createBoard, fitsAnywhere } from '../game/js/board.js';

const all = (seed, ctx, board = null, n = 50) =>
  Array.from({ length: n }, (_, i) => makeTray(createRng(seed + i), ctx, board)).flat();

test('deterministic per seed', () => {
  assert.deepEqual(
    makeTray(createRng(9), { year: 0, season: 0 }, null),
    makeTray(createRng(9), { year: 0, season: 0 }, null),
  );
});

test('tray has 3 pieces with aligned tokens', () => {
  const tray = makeTray(createRng(3), { year: 0, season: 0 }, null);
  assert.equal(tray.length, 3);
  for (const p of tray) assert.equal(p.tokens.length, p.cells.length);
});

test('no ice outside winter, some ice in winter', () => {
  assert.ok(all(1, { year: 0, season: 2 }).every(p => p.tokens.every(t => !t.ice)));
  assert.ok(all(1, { year: 0, season: 3 }).some(p => p.tokens.some(t => t.ice)));
});

test('year 0 uses only first three animals; max 2 per piece', () => {
  const y0 = all(5, { year: 0, season: 0 }).flatMap(p => p.tokens.map(t => t.animal)).filter(Boolean);
  assert.ok(y0.length > 0);
  assert.ok(y0.every(a => ANIMALS.slice(0, 3).includes(a)));
  assert.ok(all(5, { year: 2, season: 0 }).every(p => p.tokens.filter(t => t.animal).length <= 2));
});

test('fit guarantee on a nearly full board', () => {
  const b = createBoard();
  for (let i = 0; i < 64; i++) b[i] = { color: 0, animal: null, ice: false };
  b[0] = b[1] = b[8] = b[9] = null; // 2x2 hole
  for (let s = 0; s < 30; s++) {
    assert.ok(makeTray(createRng(s), { year: 0, season: 0 }, b).some(p => fitsAnywhere(b, p.cells)));
  }
});
