import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SHAPES, shapeById } from '../game/js/pieces.js';

test('ids unique and shapes normalized', () => {
  assert.equal(new Set(SHAPES.map(s => s.id)).size, SHAPES.length);
  for (const s of SHAPES) {
    assert.equal(Math.min(...s.cells.map(c => c[0])), 0);
    assert.equal(Math.min(...s.cells.map(c => c[1])), 0);
    assert.ok(s.cells.length >= 1 && s.cells.length <= 9);
    assert.ok(['s', 'm', 'l'].includes(s.size));
  }
});

test('no two shapes have identical cell sets', () => {
  const keys = SHAPES.map(s => s.cells.map(c => c.join(',')).sort().join(';'));
  assert.equal(new Set(keys).size, keys.length);
});

test('contains the base set', () => {
  for (const id of ['dot', 'i2h', 'i2v', 'i3h', 'i3v', 'o2', 'i4h', 'i4v', 'i5h', 'i5v', 'sq3', 'r23', 'r32']) assert.ok(shapeById(id), id);
  assert.equal(shapeById('sq3').cells.length, 9);
});
