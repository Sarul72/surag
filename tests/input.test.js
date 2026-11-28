import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout } from '../game/js/layout.js';
import { resolveDrop, createDragTracker } from '../game/js/input.js';

const L = computeLayout(375, 812);
const center = (r, c) => [L.boardX + (c + 0.5) * L.cell, L.boardY + (r + 0.5) * L.cell];

test('dot dropped over cell (3,4) with lift', () => {
  const [x, y] = center(3, 4);
  assert.deepEqual(resolveDrop(L, [[0, 0]], x, y + 1.5 * L.cell, 1.5 * L.cell), { row: 3, col: 4 });
});

test('2x2 centred over cells (2..3, 5..6)', () => {
  const x = L.boardX + 6 * L.cell, y = L.boardY + 3 * L.cell;
  assert.deepEqual(resolveDrop(L, [[0, 0], [0, 1], [1, 0], [1, 1]], x, y, 0), { row: 2, col: 5 });
});

test('off-board returns null', () => {
  assert.equal(resolveDrop(L, [[0, 0]], 2, 2, 0), null);
  assert.equal(resolveDrop(L, [[0, 0]], L.boardX + 4 * L.cell, L.trayY + L.trayH, 0), null);
});

test('second pointer ignored while dragging', () => {
  const t = createDragTracker();
  assert.equal(t.start(1, 0, 10, 10), true);
  assert.equal(t.start(2, 1, 50, 50), false);
  assert.equal(t.move(2, 60, 60), null);
  assert.deepEqual(t.move(1, 20, 30), { trayIndex: 0, x: 20, y: 30 });
  assert.equal(t.end(2), null);
  assert.deepEqual(t.end(1), { trayIndex: 0, x: 20, y: 30 });
  assert.equal(t.current(), null);
});
