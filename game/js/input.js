// Pointer input: pure drop resolution + a single-pointer drag tracker, and the DOM wiring.

export const LIFT_CELLS = 1.5;

export function pieceExtent(cells) {
  let rows = 0, cols = 0;
  for (const [r, c] of cells) { rows = Math.max(rows, r + 1); cols = Math.max(cols, c + 1); }
  return { rows, cols };
}

// Top-left board cell for a piece whose centre is under (px, py - liftPx); null when fully off the board.
export function resolveDrop(layout, cells, px, py, liftPx) {
  const { rows, cols } = pieceExtent(cells);
  const x0 = px - (cols * layout.cell) / 2;
  const y0 = py - liftPx - (rows * layout.cell) / 2;
  const col = Math.round((x0 - layout.boardX) / layout.cell);
  const row = Math.round((y0 - layout.boardY) / layout.cell);
  if (row + rows <= 0 || row >= 8 || col + cols <= 0 || col >= 8) return null;
  return { row, col };
}

export function createDragTracker() {
  let active = null;
  return {
    start(pointerId, trayIndex, x, y) {
      if (active) return false;
      active = { pointerId, trayIndex, x, y };
      return true;
    },
    move(pointerId, x, y) {
      if (!active || active.pointerId !== pointerId) return null;
      active.x = x; active.y = y;
      return { trayIndex: active.trayIndex, x, y };
    },
    end(pointerId) {
      if (!active || active.pointerId !== pointerId) return null;
      const done = { trayIndex: active.trayIndex, x: active.x, y: active.y };
      active = null;
      return done;
    },
    cancel(pointerId) {
      if (active && active.pointerId === pointerId) active = null;
    },
    current() {
      return active ? { trayIndex: active.trayIndex, x: active.x, y: active.y } : null;
    },
    reset() {
      active = null;
    },
  };
}

export function trayIndexAt(layout, x, y) {
  if (y < layout.trayY - layout.cell * 0.5 || y > layout.trayY + layout.trayH + layout.cell) return -1;
  const i = Math.floor((x - layout.boardX) / layout.slotW);
  return i >= 0 && i < 3 ? i : -1;
}

export function attachInput(canvas, { getLayout, getState, onDragStart, onDrag, onDrop }) {
  const tracker = createDragTracker();
  const pos = e => {
    const r = canvas.getBoundingClientRect();
    return [e.clientX - r.left, e.clientY - r.top];
  };
  canvas.addEventListener('pointerdown', e => {
    const state = getState();
    if (!state || state.over) return;
    const [x, y] = pos(e);
    const i = trayIndexAt(getLayout(), x, y);
    if (i < 0 || !state.tray[i]) return;
    if (!tracker.start(e.pointerId, i, x, y)) return;
    canvas.setPointerCapture?.(e.pointerId);
    e.preventDefault();
    onDragStart?.();
    onDrag(tracker.current());
  });
  canvas.addEventListener('pointermove', e => {
    const [x, y] = pos(e);
    const d = tracker.move(e.pointerId, x, y);
    if (d) { e.preventDefault(); onDrag(d); }
  });
  const finish = e => {
    const d = tracker.end(e.pointerId);
    if (!d) return;
    onDrag(null);
    const piece = getState().tray[d.trayIndex];
    const L = getLayout();
    const spot = piece && resolveDrop(L, piece.cells, d.x, d.y, LIFT_CELLS * L.cell);
    if (spot) onDrop(d.trayIndex, spot.row, spot.col);
  };
  canvas.addEventListener('pointerup', finish);
  const abort = e => {
    if (!tracker.current()) return;
    tracker.cancel(e.pointerId);
    if (!tracker.current()) onDrag(null);
  };
  canvas.addEventListener('pointercancel', abort);
  canvas.addEventListener('lostpointercapture', abort);
  canvas.addEventListener('touchmove', e => e.preventDefault(), { passive: false });
  canvas.addEventListener('contextmenu', e => e.preventDefault());
  return {
    // Drop any drag in progress (e.g. the screen rotated, so its coordinates are stale).
    cancel() {
      const d = tracker.current();
      if (!d) return;
      tracker.reset();
      onDrag(null);
    },
  };
}
