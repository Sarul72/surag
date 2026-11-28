import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRng, restoreRng } from '../game/js/rng.js';

test('same seed same sequence', () => {
  const a = createRng(42), b = createRng(42);
  for (let i = 0; i < 100; i++) assert.equal(a.next(), b.next());
});

test('next in [0,1) and int in range', () => {
  const r = createRng(1);
  for (let i = 0; i < 1000; i++) {
    const x = r.next();
    assert.ok(x >= 0 && x < 1);
    const k = r.int(5);
    assert.ok(Number.isInteger(k) && k >= 0 && k < 5);
  }
});

test('restoreRng continues exactly', () => {
  const a = createRng(7);
  a.next(); a.next();
  const b = restoreRng(a.getState());
  for (let i = 0; i < 20; i++) assert.equal(a.next(), b.next());
});
