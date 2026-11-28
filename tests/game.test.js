import { test } from 'node:test';
import assert from 'node:assert/strict';
import { newGame, applyMove, serialize, deserialize } from '../game/js/game.js';

const blk = (o = {}) => ({ color: 0, animal: null, ice: false, ...o });
const dot = (tok = {}) => ({ shapeId: 'dot', cells: [[0, 0]], color: 1, tokens: [{ animal: null, ice: false, ...tok }] });
const withTray = (s, tray) => ({ ...s, board: s.board.slice(), tray });

test('new game: empty board, 3 pieces, score 0, spring', () => {
  const s = newGame(1);
  assert.equal(s.score, 0);
  assert.equal(s.tray.filter(Boolean).length, 3);
  assert.equal(s.year, 0);
  assert.equal(s.season, 0);
  assert.equal(s.over, false);
});

test('invalid move returns null and does not mutate', () => {
  const s = withTray(newGame(1), [dot(), dot(), dot()]);
  s.board[0] = blk();
  assert.equal(applyMove(s, 0, 0, 0), null);
  assert.equal(applyMove(s, 0, 8, 0), null);
  assert.equal(applyMove({ ...s, tray: [null, dot(), dot()] }, 0, 3, 3), null);
  assert.equal(s.tray[0].shapeId, 'dot');
});

test('completing a row scores 1 + 10', () => {
  const s = withTray(newGame(1), [dot(), dot(), dot()]);
  for (let c = 0; c < 7; c++) s.board[c] = blk();
  s.board[63] = blk();
  const r = applyMove(s, 0, 0, 7);
  assert.equal(r.state.score, 11);
  assert.ok(r.events.some(e => e.type === 'clear' && e.points === 10));
});

test('second consecutive clear gets x1.5', () => {
  let s = withTray(newGame(1), [dot(), dot(), dot()]);
  s.board[63] = blk();
  for (let c = 0; c < 7; c++) { s.board[c] = blk(); s.board[8 + c] = blk(); }
  s = applyMove(s, 0, 0, 7).state;
  const r = applyMove(s, 1, 1, 7);
  assert.equal(r.state.score - s.score, 1 + 15);
});

test('herd of three sheep adds 150', () => {
  const s = withTray(newGame(1), [dot({ animal: 'sheep' }), dot(), dot()]);
  s.board[63] = blk();
  for (let c = 0; c < 7; c++) s.board[c] = blk({ animal: c < 2 ? 'sheep' : null });
  const r = applyMove(s, 0, 0, 7);
  assert.equal(r.state.score, 1 + 10 + 150);
  assert.ok(r.events.some(e => e.type === 'herd'));
});

test('perfect clear adds 300', () => {
  const s = withTray(newGame(1), [dot(), dot(), dot()]);
  for (let c = 0; c < 7; c++) s.board[c] = blk();
  assert.equal(applyMove(s, 0, 0, 7).state.score, 1 + 10 + 300);
});

test('three dry moves reset combo', () => {
  let s = withTray(newGame(1), [dot(), dot(), dot()]);
  s.combo = 2;
  s = applyMove(s, 0, 4, 0).state;
  s = applyMove(s, 1, 4, 2).state;
  assert.equal(s.combo, 2);
  s = { ...s, tray: [dot(), null, null] };
  s = applyMove(s, 0, 4, 4).state;
  assert.equal(s.combo, 0);
});

test('using all 3 pieces deals a new tray', () => {
  let s = withTray(newGame(1), [dot(), dot(), dot()]);
  s = applyMove(s, 0, 5, 0).state;
  s = applyMove(s, 1, 5, 2).state;
  const r = applyMove(s, 2, 5, 4);
  assert.equal(r.state.tray.filter(Boolean).length, 3);
  assert.ok(r.events.some(e => e.type === 'tray'));
});

test('season event when crossing a threshold', () => {
  const s = withTray(newGame(1), [dot(), dot(), dot()]);
  s.score = 395;
  for (let c = 0; c < 7; c++) s.board[c] = blk();
  s.board[63] = blk();
  const r = applyMove(s, 0, 0, 7);
  assert.equal(r.state.season, 1);
  assert.ok(r.events.some(e => e.type === 'season' && e.season === 1 && e.year === 0));
});

test('game over when nothing fits', () => {
  const big = { shapeId: 'sq3', cells: [[0,0],[0,1],[0,2],[1,0],[1,1],[1,2],[2,0],[2,1],[2,2]], color: 0, tokens: Array(9).fill({ animal: null, ice: false }) };
  const s = withTray(newGame(1), [dot(), big, null]);
  for (let i = 0; i < 64; i++) s.board[i] = ((Math.floor(i / 8) + i) % 2 === 0) ? null : blk();
  const r = applyMove(s, 0, 0, 0);
  assert.equal(r.state.over, true);
  assert.ok(r.events.some(e => e.type === 'gameover'));
  assert.equal(applyMove(r.state, 1, 0, 0), null);
});

test('serialize round-trip mid-game', () => {
  let s = newGame(5);
  let m = null;
  for (let r = 0; r < 8 && !m; r++) for (let c = 0; c < 8 && !m; c++) m = applyMove(s, 0, r, c);
  s = m.state;
  const back = deserialize(JSON.parse(JSON.stringify(serialize(s))));
  assert.deepEqual(back, s);
});

test('deserialize rejects garbage and wrong version', () => {
  for (const bad of [null, 42, 'x', {}, { v: 2 }, { ...serialize(newGame(1)), board: [1, 2] }]) {
    assert.equal(deserialize(bad), null);
  }
});

// ---- race mode ----
import { newRaceGame } from '../game/js/game.js';
import { raceTray } from '../game/js/race/sequence.js';

test('race game deals tray n from the seed regardless of play', () => {
  let a = newRaceGame(5);
  a = { ...a, tray: [dot(), dot(), dot()] };
  a = applyMove(a, 0, 7, 0).state;
  a = applyMove(a, 1, 7, 2).state;
  const r = applyMove(a, 2, 7, 4);
  assert.equal(r.state.race.n, 1);
  assert.deepEqual(r.state.tray, raceTray(5, 1));
});

test('race season comes from tray index, not score', () => {
  const s = { ...newRaceGame(5), race: { seed: 5, n: 2 }, tray: [dot(), null, null], score: 5000 };
  const r = applyMove(s, 0, 7, 0);
  assert.equal(r.state.season, 1);
  assert.equal(r.state.year, 0);
  assert.ok(r.events.some(e => e.type === 'season' && e.season === 1));
});

test('race state survives serialize and rejects bad race field', () => {
  const s = newRaceGame(9);
  assert.deepEqual(deserialize(JSON.parse(JSON.stringify(serialize(s)))), s);
  assert.equal(deserialize({ ...serialize(s), race: { seed: 'x' } }), null);
});
