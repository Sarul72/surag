import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeLayout } from '../game/js/layout.js';

for (const [w, h] of [[390, 844], [375, 812], [812, 375], [320, 480], [1280, 800]]) {
  test(`layout fits ${w}x${h}`, () => {
    const L = computeLayout(w, h);
    assert.equal(L.boardSize, L.cell * 8);
    assert.ok(L.frame >= Math.round(L.cell * 0.3), 'ornament frame has room');
    assert.ok(L.boardX - L.frame >= 16 && L.boardX + L.boardSize + L.frame <= w - 16, 'frame inside side gutters');
    assert.ok(L.boardY - L.frame >= L.hudY + L.hudH, 'frame below HUD');
    assert.ok(L.boardY + L.boardSize + L.frame <= L.trayY, 'frame above tray');
    assert.ok(L.trayY + L.trayH <= h, 'tray on screen');
    assert.ok(L.cell >= 20);
    assert.equal(L.slotXs.length, 3);
  });
}
