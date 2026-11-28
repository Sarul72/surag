import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as B from '../game/js/board.js';

const blk = (o = {}) => ({ color: 0, animal: null, ice: false, ...o });
const dot = (tok = {}) => ({ shapeId: 'dot', cells: [[0, 0]], color: 1, tokens: [{ animal: null, ice: false, ...tok }] });
const fillRow = (b, r, except = -1, mk = blk) => { for (let c = 0; c < 8; c++) if (c !== except) b[r * 8 + c] = mk(); return b; };

test('canPlace respects bounds and occupancy', () => {
  const b = B.createBoard();
  assert.equal(B.canPlace(b, [[0, 0], [0, 1]], 0, 6), true);
  assert.equal(B.canPlace(b, [[0, 0], [0, 1]], 0, 7), false);
  assert.equal(B.canPlace(b, [[0, 0]], -1, 0), false);
  b[0] = blk();
  assert.equal(B.canPlace(b, [[0, 0]], 0, 0), false);
});

test('place is immutable and copies tokens', () => {
  const b = B.createBoard();
  const nb = B.place(b, dot({ animal: 'sheep' }), 2, 3);
  assert.equal(b[19], null);
  assert.deepEqual(nb[19], { color: 1, animal: 'sheep', ice: false });
});

test('row and column found and cleared once at intersection', () => {
  const b = B.createBoard();
  fillRow(b, 0);
  for (let r = 0; r < 8; r++) b[r * 8] = blk();
  const lines = B.findFullLines(b);
  assert.deepEqual(lines, { rows: [0], cols: [0] });
  const res = B.clearLines(b, lines);
  assert.equal(res.removed.length, 15);
  assert.ok(B.isEmpty(res.board));
});

test('ice cracks and stays, keeping its animal', () => {
  const b = fillRow(B.createBoard(), 4);
  b[4 * 8 + 2] = blk({ ice: true, animal: 'goat' });
  const res = B.clearLines(b, B.findFullLines(b));
  assert.equal(res.cracked, 1);
  assert.equal(res.removed.length, 7);
  assert.deepEqual(res.board[4 * 8 + 2], { color: 0, animal: 'goat', ice: false });
});

test('fitsAnywhere', () => {
  const b = B.createBoard();
  for (let i = 0; i < 64; i++) b[i] = blk();
  b[63] = null;
  assert.equal(B.fitsAnywhere(b, [[0, 0]]), true);
  assert.equal(B.fitsAnywhere(b, [[0, 0], [0, 1]]), false);
});
