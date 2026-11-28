import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout } from '../game/js/layout.js';

for (const [w, h] of [[390, 844], [375, 812], [812, 375], [320, 480], [1280, 800]]) {
  test(`layout fits ${w}x${h}`, () => {
    const L = computeLayout(w, h);
    assert.equal(L.boardSize, L.cell * 8);
    assert.ok(L.boardX >= 16 && L.boardX + L.boardSize <= w - 16);
    assert.ok(L.boardY >= L.hudY + L.hudH);
    assert.ok(L.boardY + L.boardSize <= L.trayY, 'board above tray');
    assert.ok(L.trayY + L.trayH <= h, 'tray on screen');
    assert.ok(L.cell >= 20);
    assert.equal(L.slotXs.length, 3);
  });
}
