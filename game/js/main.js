// Wires game state, layout, input, rendering, effects and sound together.
import { newGame, applyMove } from './game.js';
import { canPlace, place, findFullLines } from './board.js';
import { seasonAt } from './seasons.js';
import { computeLayout } from './layout.js';
import { attachInput, resolveDrop, LIFT_CELLS } from './input.js';
import { createRenderer } from './render.js';
import { SEASON_THEMES, drawAnimal, drawIce, drawOrnament, drawBackground } from './art.js';
import { createEffects, drawTutorialHand } from './effects.js';
import { createAudio } from './audio.js';

const SEASON_NAMES = ['Хавар', 'Зун', 'Намар', 'Өвөл'];
const TUTORIAL_KEY = 'surag.tutorial';

const canvas = document.getElementById('game');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const seasonEl = document.getElementById('season');

const isDev = location.hostname === 'localhost';
const params = new URLSearchParams(location.search);

let state = newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0);
if (isDev && params.has('score')) {
  const score = Number(params.get('score')) || 0;
  state = { ...state, score, ...seasonAt(score) };
}
let layout = null;
let drag = null;
let best = 0;
let showTutorial = !readLocal(TUTORIAL_KEY);
let dark = false;

const effects = createEffects();
const audio = createAudio();
const theme = () => SEASON_THEMES[state.season] || SEASON_THEMES[0];

function readLocal(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
function writeLocal(key, value) {
  try { localStorage.setItem(key, value); } catch { /* private mode */ }
}

const renderer = createRenderer(canvas, {
  palette: () => theme().palette,
  boardColor: () => theme().board,
  background: (ctx, L) => drawBackground(ctx, L, theme(), dark),
  boardFrame: (ctx, L) => drawOrnament(ctx, L.boardX, L.boardY, L.boardSize, L.boardSize, L.frame, theme().accent),
  decorateCell: (ctx, cell, x, y, size, alpha) => {
    if (cell.animal) {
      const s = size * 0.66;
      ctx.globalAlpha = alpha * 0.28;
      ctx.fillStyle = '#1b1008';
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      drawAnimal(ctx, cell.animal, x + (size - s) / 2, y + (size - s) / 2, s);
      ctx.globalAlpha = 1;
    }
    if (cell.ice) drawIce(ctx, x, y, size, alpha);
  },
  offset: () => effects.offset(),
  effects: (ctx, L) => effects.draw(ctx, L),
  overlay: (ctx, L) => {
    effects.drawBanner(ctx, L);
    if (showTutorial && !drag) drawTutorialHand(ctx, L, performance.now());
  },
});

function applyTheme() {
  dark = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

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
  seasonEl.textContent = `${SEASON_NAMES[state.season]} · ${state.year + 1}-р жил`;
  seasonEl.style.background = theme().accent;
}

function handleEvents(events, placedBoard, spot) {
  const L = layout;
  const cx = L.boardX + (spot.col + 0.5) * L.cell;
  const cy = L.boardY + (spot.row + 0.5) * L.cell;
  let sound = 'place';
  for (const e of events) {
    if (e.type === 'clear') {
      const cells = new Set();
      for (const r of e.rows) for (let c = 0; c < 8; c++) cells.add(r * 8 + c);
      for (const c of e.cols) for (let r = 0; r < 8; r++) cells.add(r * 8 + c);
      const pal = theme().palette;
      effects.lineBurst(L, [...cells].map(i => [Math.floor(i / 8), i % 8]), (r, c) => {
        const cell = placedBoard[r * 8 + c];
        return cell ? pal[cell.color % 6] : '#fff';
      });
      effects.pop(`+${e.points}${e.combo > 1 ? `  x${e.combo}` : ''}`, cx, cy, '#fffaf0');
      sound = 'clear';
      audio.play('clear', e.rows.length + e.cols.length);
    } else if (e.type === 'herd') {
      effects.pop(`Сүрэг! +${e.points}`, L.boardX + L.boardSize / 2, L.boardY + L.boardSize * 0.35, '#ffd54f', true);
      effects.kick(0.8);
      audio.play('herd');
    } else if (e.type === 'perfect') {
      effects.pop(`Тал нутаг цэлмэв! +${e.points}`, L.boardX + L.boardSize / 2, L.boardY + L.boardSize * 0.55, '#a5d6a7', true);
      audio.play('perfect');
    } else if (e.type === 'season') {
      effects.banner(`${SEASON_NAMES[e.season]} ирлээ`, SEASON_THEMES[e.season].accent);
      audio.play('season');
    } else if (e.type === 'gameover') {
      audio.play('over');
    }
  }
  if (sound === 'place') audio.play('place');
}

attachInput(canvas, {
  getLayout: () => layout,
  getState: () => state,
  onDragStart: () => audio.unlock(),
  onDrag: d => { drag = d; },
  onDrop: (i, row, col) => {
    const piece = state.tray[i];
    const r = applyMove(state, i, row, col);
    if (!r) return;
    const placedBoard = place(state.board, piece, row, col);
    state = r.state;
    if (showTutorial) { showTutorial = false; writeLocal(TUTORIAL_KEY, '1'); }
    handleEvents(r.events, placedBoard, { row, col });
    updateHud();
  },
});

function frame(now) {
  effects.update(now);
  const { ghost, preview } = ghostFor(drag);
  renderer.draw({ state, drag, ghost, preview });
  requestAnimationFrame(frame);
}

if (isDev) {
  window.__surag = { getState: () => state, getLayout: () => layout };
}

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (typeof matchMedia !== 'undefined') matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
applyTheme();
resize();
updateHud();
requestAnimationFrame(frame);
