// Game state machine. State is plain data so it can be saved and restored.
import { createRng, restoreRng } from './rng.js';
import { SIZE, createBoard, canPlace, place, findFullLines, clearLines, fitsAnywhere, isEmpty } from './board.js';
import { placementPoints, linePoints, comboMultiplier, herdBonus, PERFECT_CLEAR_BONUS, DRY_STREAK_RESET } from './scoring.js';
import { seasonAt } from './seasons.js';
import { makeTray } from './generator.js';
import { raceTray, raceSeason } from './race/sequence.js';

const VERSION = 1;

export function newGame(seed) {
  const rng = createRng(seed);
  const board = createBoard();
  const tray = makeTray(rng, { year: 0, season: 0 }, board);
  return { v: VERSION, board, tray, score: 0, combo: 0, dry: 0, year: 0, season: 0, over: false, rng: rng.getState(), moves: 0 };
}

// A race game: every racer gets tray n from (seed, n); seasons follow the tray index.
export function newRaceGame(seed) {
  return { v: VERSION, board: createBoard(), tray: raceTray(seed, 0), score: 0, combo: 0, dry: 0, year: 0, season: 0, over: false, rng: 0, moves: 0, race: { seed, n: 0 } };
}

export function applyMove(state, trayIndex, row, col) {
  if (!state || state.over) return null;
  const piece = state.tray[trayIndex];
  if (!piece || !canPlace(state.board, piece.cells, row, col)) return null;

  const events = [];
  let board = place(state.board, piece, row, col);
  let { score, combo, dry } = state;

  const placed = placementPoints(piece.cells.length);
  score += placed;
  events.push({ type: 'place', cells: piece.cells.map(([r, c]) => [row + r, col + c]), points: placed });

  const lines = findFullLines(board);
  const n = lines.rows.length + lines.cols.length;
  if (n > 0) {
    const res = clearLines(board, lines);
    board = res.board;
    combo += 1;
    dry = 0;
    const points = Math.round(linePoints(n) * comboMultiplier(combo));
    score += points;
    events.push({ type: 'clear', rows: lines.rows, cols: lines.cols, points, combo, removed: res.removed, cracked: res.cracked });
    const herd = herdBonus(res.removed);
    if (herd.points > 0) {
      score += herd.points;
      events.push({ type: 'herd', herds: herd.herds, points: herd.points });
    }
    if (isEmpty(board)) {
      score += PERFECT_CLEAR_BONUS;
      events.push({ type: 'perfect', points: PERFECT_CLEAR_BONUS });
    }
  } else {
    dry += 1;
    if (dry >= DRY_STREAK_RESET) combo = 0;
  }

  let tray = state.tray.slice();
  tray[trayIndex] = null;
  let rngState = state.rng;
  let race = state.race ? { ...state.race } : null;
  let year, season;
  const refill = tray.every(p => p === null);
  if (race) {
    if (refill) {
      race.n += 1;
      tray = raceTray(race.seed, race.n);
    }
    year = 0;
    season = raceSeason(race.n);
  } else {
    ({ year, season } = seasonAt(score));
    if (refill) {
      const rng = restoreRng(rngState);
      tray = makeTray(rng, { year, season }, board);
      rngState = rng.getState();
    }
  }
  if (year !== state.year || season !== state.season) events.push({ type: 'season', year, season });
  if (refill) events.push({ type: 'tray' });

  const over = !tray.some(p => p && fitsAnywhere(board, p.cells));
  if (over) events.push({ type: 'gameover', score });

  const next = { v: VERSION, board, tray, score, combo, dry, year, season, over, rng: rngState, moves: state.moves + 1 };
  if (race) next.race = race;
  return { state: next, events };
}

export function serialize(state) {
  return JSON.parse(JSON.stringify(state));
}

const isNum = x => typeof x === 'number' && Number.isFinite(x);
const isCell = c => c === null || (c && typeof c === 'object' && isNum(c.color) && (c.animal === null || typeof c.animal === 'string') && typeof c.ice === 'boolean');
const isPiece = p => p === null || (p && typeof p === 'object' && typeof p.shapeId === 'string' && isNum(p.color)
  && Array.isArray(p.cells) && p.cells.length > 0 && p.cells.every(c => Array.isArray(c) && c.length === 2 && c.every(isNum))
  && Array.isArray(p.tokens) && p.tokens.length === p.cells.length
  && p.tokens.every(t => t && (t.animal === null || typeof t.animal === 'string') && typeof t.ice === 'boolean'));

export function deserialize(obj) {
  if (!obj || typeof obj !== 'object' || obj.v !== VERSION) return null;
  if (!Array.isArray(obj.board) || obj.board.length !== SIZE * SIZE || !obj.board.every(isCell)) return null;
  if (!Array.isArray(obj.tray) || obj.tray.length !== 3 || !obj.tray.every(isPiece)) return null;
  for (const k of ['score', 'combo', 'dry', 'year', 'season', 'rng', 'moves']) if (!isNum(obj[k])) return null;
  if (typeof obj.over !== 'boolean') return null;
  if (obj.race !== undefined && !(obj.race && isNum(obj.race.seed) && isNum(obj.race.n))) return null;
  const out = {
    v: VERSION, board: obj.board, tray: obj.tray, score: obj.score, combo: obj.combo, dry: obj.dry,
    year: obj.year, season: obj.season, over: obj.over, rng: obj.rng, moves: obj.moves,
  };
  if (obj.race) out.race = { seed: obj.race.seed, n: obj.race.n };
  return serialize(out);
}
