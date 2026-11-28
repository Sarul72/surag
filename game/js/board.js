// 8x8 board. A cell is null or { color, animal, ice }. Index = row * 8 + col.

export const SIZE = 8;

export function createBoard() {
  return new Array(SIZE * SIZE).fill(null);
}

export function canPlace(board, cells, row, col) {
  for (const [dr, dc] of cells) {
    const r = row + dr, c = col + dc;
    if (r < 0 || c < 0 || r >= SIZE || c >= SIZE) return false;
    if (board[r * SIZE + c] !== null) return false;
  }
  return true;
}

export function place(board, piece, row, col) {
  const next = board.slice();
  piece.cells.forEach(([dr, dc], i) => {
    const tok = piece.tokens[i] || { animal: null, ice: false };
    next[(row + dr) * SIZE + (col + dc)] = { color: piece.color, animal: tok.animal || null, ice: !!tok.ice };
  });
  return next;
}

export function findFullLines(board) {
  const rows = [], cols = [];
  for (let i = 0; i < SIZE; i++) {
    let rowFull = true, colFull = true;
    for (let j = 0; j < SIZE; j++) {
      if (board[i * SIZE + j] === null) rowFull = false;
      if (board[j * SIZE + i] === null) colFull = false;
    }
    if (rowFull) rows.push(i);
    if (colFull) cols.push(i);
  }
  return { rows, cols };
}

export function clearLines(board, lines) {
  const idx = new Set();
  for (const r of lines.rows) for (let c = 0; c < SIZE; c++) idx.add(r * SIZE + c);
  for (const c of lines.cols) for (let r = 0; r < SIZE; r++) idx.add(r * SIZE + c);
  const next = board.slice();
  const removed = [];
  let cracked = 0;
  for (const i of idx) {
    const cell = next[i];
    if (!cell) continue;
    if (cell.ice) {
      next[i] = { ...cell, ice: false };
      cracked++;
    } else {
      removed.push(cell);
      next[i] = null;
    }
  }
  return { board: next, removed, cracked };
}

export function fitsAnywhere(board, cells) {
  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) if (canPlace(board, cells, r, c)) return true;
  }
  return false;
}

export function isEmpty(board) {
  return board.every(c => c === null);
}
