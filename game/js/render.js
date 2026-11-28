// Canvas renderer. Draws board, tray, drag piece, ghost and line preview.
import { pieceExtent, LIFT_CELLS } from './input.js';

const PALETTE = ['#e4572e', '#f3a712', '#29a36a', '#2e86de', '#8e44ad', '#d63384'];
const BOARD_BG = '#3b2a20';
const EMPTY = 'rgba(255,255,255,0.06)';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawBlock(ctx, x, y, size, color, alpha = 1) {
  const pad = Math.max(1, size * 0.06);
  const s = size - pad * 2;
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  roundRect(ctx, x + pad, y + pad, s, s, s * 0.22);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.28)';
  roundRect(ctx, x + pad + s * 0.12, y + pad + s * 0.1, s * 0.76, s * 0.22, s * 0.11);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  roundRect(ctx, x + pad + s * 0.1, y + pad + s * 0.78, s * 0.8, s * 0.12, s * 0.06);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function createRenderer(canvas, hooks = {}) {
  const ctx = canvas.getContext('2d');
  let L = null;
  const palette = () => (hooks.palette ? hooks.palette() : PALETTE);

  const drawCell = (cell, x, y, size, alpha) => {
    drawBlock(ctx, x, y, size, palette()[cell.color % 6], alpha);
    hooks.decorateCell?.(ctx, cell, x, y, size, alpha);
  };

  const drawPiece = (piece, x, y, size, alpha = 1) => {
    piece.cells.forEach(([r, c], i) => {
      const tok = piece.tokens[i];
      drawCell({ color: piece.color, animal: tok.animal, ice: tok.ice }, x + c * size, y + r * size, size, alpha);
    });
  };

  return {
    resize(layout, dpr) {
      L = layout;
      canvas.width = Math.round(layout.width * dpr);
      canvas.height = Math.round(layout.height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    },
    draw(view) {
      if (!L) return;
      const { state, drag, ghost, preview } = view;
      ctx.clearRect(0, 0, L.width, L.height);
      hooks.background?.(ctx, L);
      const [ox, oy] = hooks.offset ? hooks.offset() : [0, 0];
      ctx.save();
      ctx.translate(ox, oy);

      // board
      const pad = L.frame;
      ctx.fillStyle = hooks.boardColor ? hooks.boardColor() : BOARD_BG;
      roundRect(ctx, L.boardX - pad, L.boardY - pad, L.boardSize + pad * 2, L.boardSize + pad * 2, pad);
      ctx.fill();
      hooks.boardFrame?.(ctx, L, pad);

      const hot = new Set();
      if (preview) {
        for (const r of preview.rows) for (let c = 0; c < 8; c++) hot.add(r * 8 + c);
        for (const c of preview.cols) for (let r = 0; r < 8; r++) hot.add(r * 8 + c);
      }
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const x = L.boardX + c * L.cell, y = L.boardY + r * L.cell;
          const cell = state.board[r * 8 + c];
          if (cell) drawCell(cell, x, y, L.cell, 1);
          else {
            ctx.fillStyle = EMPTY;
            roundRect(ctx, x + 2, y + 2, L.cell - 4, L.cell - 4, L.cell * 0.18);
            ctx.fill();
          }
          if (hot.has(r * 8 + c)) {
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            roundRect(ctx, x + 2, y + 2, L.cell - 4, L.cell - 4, L.cell * 0.18);
            ctx.fill();
          }
        }
      }

      if (ghost && drag) {
        const piece = state.tray[drag.trayIndex];
        if (piece) drawPiece(piece, L.boardX + ghost.col * L.cell, L.boardY + ghost.row * L.cell, L.cell, 0.35);
      }

      hooks.underTray?.(ctx, L);

      // tray
      state.tray.forEach((piece, i) => {
        if (!piece || (drag && drag.trayIndex === i)) return;
        const { rows, cols } = pieceExtent(piece.cells);
        const s = L.trayCell;
        const x = L.slotXs[i] - (cols * s) / 2;
        const y = L.trayY + L.trayH / 2 - (rows * s) / 2;
        drawPiece(piece, x, y, s, 1);
      });

      hooks.effects?.(ctx, L);

      // dragged piece, lifted above the finger
      if (drag) {
        const piece = state.tray[drag.trayIndex];
        if (piece) {
          const { rows, cols } = pieceExtent(piece.cells);
          const x = drag.x - (cols * L.cell) / 2;
          const y = drag.y - LIFT_CELLS * L.cell - (rows * L.cell) / 2;
          drawPiece(piece, x, y, L.cell, 0.95);
        }
      }
      ctx.restore();
      hooks.overlay?.(ctx, L);
    },
  };
}
