// Screen layout in CSS pixels. Pure: depends only on the viewport size.

const SIDE = 16;
const HUD_Y = 8;
const HUD_H = 56;
const BOTTOM = 16;
const GAP = 12;
const TRAY_RATIO = 0.42;
const MAX_BOARD = 560;

export function computeLayout(width, height) {
  const avail = height - HUD_Y - HUD_H - BOTTOM - GAP;
  const fit = Math.min(width - SIDE * 2, avail / (1 + TRAY_RATIO), MAX_BOARD);
  const cell = Math.max(1, Math.floor(fit / 8));
  const boardSize = cell * 8;
  const trayH = Math.round(boardSize * TRAY_RATIO);
  const boardX = Math.floor((width - boardSize) / 2);
  const extra = Math.max(0, height - HUD_Y - HUD_H - boardSize - GAP - trayH - BOTTOM);
  const boardY = HUD_Y + HUD_H + Math.floor(extra * 0.4);
  const trayY = boardY + boardSize + GAP;
  const slotW = boardSize / 3;
  const trayCell = Math.floor(Math.min(slotW, trayH) / 5.2);
  const slotXs = [0, 1, 2].map(i => boardX + slotW * (i + 0.5));
  return { width, height, cell, boardX, boardY, boardSize, hudY: HUD_Y, hudH: HUD_H, trayY, trayH, trayCell, slotW, slotXs };
}
