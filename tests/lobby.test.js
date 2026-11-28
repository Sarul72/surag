import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lobbyInit, lobbyReduce, readyPlayers, canStart } from '../game/js/race/lobby.js';

const r = (s, ...evs) => evs.reduce(lobbyReduce, s);

test('host can start only when 2+ present and all ready', () => {
  let s = r(lobbyInit(null), { type: 'roster', playerIds: ['h', 'g'] });
  assert.equal(s.hostId, 'h');
  assert.equal(canStart(s, 'h'), false);
  s = r(s, { type: 'info', playerId: 'h', name: 'H', avatar: null, ready: true }, { type: 'info', playerId: 'g', name: 'G', avatar: null, ready: true });
  assert.equal(canStart(s, 'h'), true);
  assert.equal(canStart(s, 'g'), false);
  assert.deepEqual(readyPlayers(s), ['h', 'g']);
});

test('a newcomer who is not ready blocks start; leaving unblocks', () => {
  let s = r(lobbyInit(null), { type: 'roster', playerIds: ['h', 'g'] },
    { type: 'info', playerId: 'h', ready: true }, { type: 'info', playerId: 'g', ready: true },
    { type: 'roster', playerIds: ['h', 'g', 'n'] });
  assert.equal(canStart(s, 'h'), false);
  s = r(s, { type: 'left', playerId: 'n' });
  assert.equal(canStart(s, 'h'), true);
});

test('info arriving before roster is kept; resetReady clears', () => {
  let s = r(lobbyInit(null), { type: 'info', playerId: 'g', name: 'G', ready: true }, { type: 'roster', playerIds: ['h', 'g'] });
  assert.equal(s.info.g.ready, true);
  s = r(s, { type: 'resetReady' });
  assert.equal(s.info.g.ready, false);
});

test('alone in the room cannot start', () => {
  const s = r(lobbyInit(null), { type: 'roster', playerIds: ['h'] }, { type: 'info', playerId: 'h', ready: true });
  assert.equal(canStart(s, 'h'), false);
});
