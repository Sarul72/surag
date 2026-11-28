// Wires game state, layout, input and rendering together.
import { newGame, applyMove } from './game.js';
import { canPlace, place, findFullLines } from './board.js';
import { computeLayout } from './layout.js';
import { attachInput, resolveDrop, LIFT_CELLS } from './input.js';
import { createRenderer } from './render.js';

const canvas = document.getElementById('game');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');

let state = newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0);
let layout = null;
let drag = null;
let best = 0;
const renderer = createRenderer(canvas);

function resize() {
  layout = computeLayout(window.innerWidth, window.innerHeight);
  renderer.resize(layout, Math.min(window.devicePixelRatio || 1, 3));
  hud.style.left = layout.boardX + 'px';
  hud.style.width = layout.boardSize + 'px';
  hud.style.right = 'auto';
}

function ghostFor(d) {
  if (!d) return { ghost: null, preview: null };
  const piece = state.tray[d.trayIndex];
  const spot = piece && resolveDrop(layout, piece.cells, d.x, d.y, LIFT_CELLS * layout.cell);
  if (!spot || !canPlace(state.board, piece.cells, spot.row, spot.col)) return { ghost: null, preview: null };
  const lines = findFullLines(place(state.board, piece, spot.row, spot.col));
  return { ghost: spot, preview: lines };
}

function updateHud() {
  scoreEl.textContent = state.score;
  best = Math.max(best, state.score);
  bestEl.textContent = best;
}

function handleEvents(events) {
  for (const e of events) if (e.type === 'gameover') console.info('game over', e.score);
}

attachInput(canvas, {
  getLayout: () => layout,
  getState: () => state,
  onDrag: d => { drag = d; },
  onDrop: (i, row, col) => {
    const r = applyMove(state, i, row, col);
    if (!r) return;
    state = r.state;
    handleEvents(r.events);
    updateHud();
  },
});

function frame() {
  const { ghost, preview } = ghostFor(drag);
  renderer.draw({ state, drag, ghost, preview });
  requestAnimationFrame(frame);
}

if (location.hostname === 'localhost') {
  window.__surag = { getState: () => state, getLayout: () => layout };
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
resize();
updateHud();
requestAnimationFrame(frame);
