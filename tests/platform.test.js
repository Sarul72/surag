import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPlatform } from '../game/js/platform.js';

const memLocal = () => {
  const m = new Map();
  return { getItem: k => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: k => m.delete(k) };
};

function fakeUsion({ initDelay = 0, submitOk = true } = {}) {
  const store = new Map();
  const submitted = [];
  return {
    submitted, store,
    init(cb) { setTimeout(() => cb({ userId: 'u1', language: 'mn', theme: 'dark' }), initDelay); },
    getLanguage: () => 'mn',
    getTheme: () => 'dark',
    storage: {
      get: async k => (store.has(k) ? store.get(k) : null),
      set: async (k, v) => { store.set(k, v); },
      remove: async k => { store.delete(k); },
    },
    leaderboard: {
      submit: async s => {
        submitted.push(s);
        if (!submitOk) throw Object.assign(new Error('x'), { code: 'NOT_CONNECTED' });
        return { success: true, score: s, best: s, rank: 1 };
      },
      friends: async () => [],
      top: async () => [],
    },
    user: { openProfile() {} },
  };
}

test('standalone when Usion is missing', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  assert.equal((await p.ready).inUsions, false);
  assert.equal(p.inUsions(), false);
});

test('connected when INIT arrives in time', async () => {
  const p = createPlatform({ usion: fakeUsion(), local: memLocal(), timeoutMs: 2000 });
  const info = await p.ready;
  assert.equal(info.inUsions, true);
  assert.equal(info.theme, 'dark');
  assert.equal(info.lang, 'mn');
});

test('corrupt localStorage returns null', async () => {
  const local = memLocal();
  local.setItem('surag.save.v1', '{not json');
  const p = createPlatform({ usion: undefined, local, timeoutMs: 10 });
  await p.ready;
  assert.equal(await p.load('surag.save.v1'), null);
});

test('save and load round-trip without Usions', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  await p.ready;
  await p.save('k', { a: 1 });
  assert.deepEqual(await p.load('k'), { a: 1 });
  await p.remove('k');
  assert.equal(await p.load('k'), null);
});

test('submit success clears pending', async () => {
  const u = fakeUsion();
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  const r = await p.submitScore(120);
  assert.equal(r.best, 120);
  assert.deepEqual(u.submitted, [120]);
  assert.equal(await p.load('surag.pending'), null);
});

test('failed submit keeps pending for retry', async () => {
  const u = fakeUsion({ submitOk: false });
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  assert.equal(await p.submitScore(80), null);
  assert.equal(await p.load('surag.pending'), 80);
});

test('late INIT upgrades and flushes pending', async () => {
  const u = fakeUsion({ initDelay: 60 });
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 10 });
  assert.equal((await p.ready).inUsions, false);
  await p.submitScore(55);
  assert.deepEqual(u.submitted, []);
  const upgraded = new Promise(res => p.onUpgrade(res));
  await upgraded;
  await p.flushPending();
  assert.deepEqual(u.submitted, [55]);
  assert.equal(p.inUsions(), true);
});

test('boards are null when standalone and arrays when connected', async () => {
  const s = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  await s.ready;
  assert.deepEqual(await s.boards(), { friends: null, top: null });
  const c = createPlatform({ usion: fakeUsion(), local: memLocal(), timeoutMs: 2000 });
  await c.ready;
  assert.deepEqual(await c.boards(), { friends: [], top: [] });
});

// ---- final-review fixes ----

function fakeUsionWith(over = {}) {
  const u = fakeUsion(over);
  if (over.userId) u.init = cb => setTimeout(() => cb({ userId: over.userId, language: 'mn' }), 0);
  if (over.previous !== undefined) {
    u.leaderboard.submit = async s => { u.submitted.push(s); return { success: true, best: Math.max(s, over.previous ?? 0), previous: over.previous, updated: over.previous == null || s > over.previous, rank: 2 }; };
  }
  if (over.serverBest !== undefined) u.leaderboard.me = async () => ({ score: over.serverBest, rank: 3, total: 10 });
  return u;
}

test('I1: load returns the newer of local and remote by savedAt', async () => {
  const u = fakeUsionWith();
  const local = memLocal();
  const p = createPlatform({ usion: u, local, timeoutMs: 2000 });
  await p.ready;
  u.store.set('surag.save.v1', { v: 1, savedAt: 100, stale: true });
  local.setItem('surag.save.v1', JSON.stringify({ v: 1, savedAt: 200, ended: true }));
  assert.deepEqual(await p.load('surag.save.v1'), { v: 1, savedAt: 200, ended: true });
  local.setItem('surag.save.v1', JSON.stringify({ v: 1, savedAt: 50 }));
  assert.equal((await p.load('surag.save.v1')).stale, true);
});

test('I2: local save stamped by another user is ignored when connected', async () => {
  const local = memLocal();
  local.setItem('surag.save.v1', JSON.stringify({ v: 1, savedAt: 999, user: 'someone-else' }));
  const p = createPlatform({ usion: fakeUsionWith({ userId: 'me' }), local, timeoutMs: 2000 });
  await p.ready;
  assert.equal(await p.load('surag.save.v1'), null);
  await p.save('surag.save.v1', { v: 1, savedAt: 5 });
  assert.equal(JSON.parse(local.getItem('surag.save.v1')).user, 'me');
});

test('I2: pending score stamped by another user is not submitted', async () => {
  const local = memLocal();
  local.setItem('surag.pending', JSON.stringify({ score: 999, user: 'someone-else' }));
  const u = fakeUsionWith({ userId: 'me' });
  const p = createPlatform({ usion: u, local, timeoutMs: 2000 });
  await p.ready;
  await p.flushPending();
  assert.deepEqual(u.submitted, []);
  await p.submitScore(40);
  assert.deepEqual(u.submitted, [40]);
});

test('I3: submit result says whether it beat the server record', async () => {
  const p1 = createPlatform({ usion: fakeUsionWith({ previous: 500 }), local: memLocal(), timeoutMs: 2000 });
  await p1.ready;
  const r1 = await p1.submitScore(120);
  assert.equal(r1.isRecord, false);
  assert.equal(r1.best, 500);
  const p2 = createPlatform({ usion: fakeUsionWith({ previous: null }), local: memLocal(), timeoutMs: 2000 });
  await p2.ready;
  assert.equal((await p2.submitScore(120)).isRecord, true);
});

test('I3: serverBest reads leaderboard.me when connected, null standalone', async () => {
  const p = createPlatform({ usion: fakeUsionWith({ serverBest: 777 }), local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  assert.equal(await p.serverBest(), 777);
  const s = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  await s.ready;
  assert.equal(await s.serverBest(), null);
});

test('serverRank reads leaderboard.me when connected, null standalone', async () => {
  const p = createPlatform({ usion: fakeUsionWith({ serverBest: 640 }), local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  assert.deepEqual(await p.serverRank(), { score: 640, rank: 3 });
  const s = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  await s.ready;
  assert.equal(await s.serverRank(), null);
});

test('claimBack forwards to the host only when connected', async () => {
  const u = fakeUsion(); let claimed = 0; u.claimBackButton = cb => { claimed++; cb(); };
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 }); await p.ready;
  let backs = 0; p.claimBack(() => backs++);
  assert.equal(claimed, 1); assert.equal(backs, 1);
  const s = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 }); await s.ready;
  s.claimBack(() => backs++);
  assert.equal(backs, 1);
});

// ---- multiplayer plumbing (menu/race plan, Task 7) ----

test('launchedSolo follows launch mode, not roomId', async () => {
  const u = fakeUsion();
  u.getLaunchParams = () => ({ mode: 'single', roomId: 'r1' });
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  assert.equal(p.launchedSolo(), true);
  u.getLaunchParams = () => ({ mode: 'multiplayer', roomId: 'r1' });
  assert.equal(p.launchedSolo(), false);
  u.getLaunchParams = () => ({});
  u.game = { isMultiplayer: () => true };
  assert.equal(p.launchedSolo(), false);
});

test('launchedSolo is true standalone', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  await p.ready;
  assert.equal(p.launchedSolo(), true);
});

test('joinRoom registers handlers before connect and maps events to Net', async () => {
  const order = [];
  const handlers = {};
  const u = fakeUsion();
  u.game = {
    on: (ev, cb) => { order.push('on:' + ev); handlers[ev] = cb; },
    connect: async () => order.push('connect'),
    join: async () => order.push('join'),
    action: async () => ({ success: true }),
    realtime() {},
    reportResult() {},
    invite: async () => ({ success: true }),
  };
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  const net = await p.joinRoom('r1');
  assert.equal(net.myId, 'u1');
  assert.ok(order.indexOf('connect') > order.indexOf('on:action'));
  assert.ok(order.indexOf('join') > order.indexOf('connect'));
  const got = [];
  net.on('action', a => got.push(a));
  handlers.action({ player_id: 'x', action_type: 'start', action_data: { round: 1 } });
  assert.deepEqual(got, [{ playerId: 'x', type: 'start', data: { round: 1 } }]);
  const rt = [];
  net.on('realtime', a => rt.push(a));
  handlers.realtime({ player_id: 'y', action_type: 'progress', action_data: { score: 3 } });
  assert.deepEqual(rt, [{ playerId: 'y', type: 'progress', data: { score: 3 } }]);
  const rs = [];
  net.on('roster', r => rs.push(r));
  handlers.player_joined({ player_id: 'y', player_ids: ['x', 'y'] });
  handlers.joined({ player_ids: ['x', 'y', 'u1'] });
  assert.deepEqual(rs, [{ playerIds: ['x', 'y'] }, { playerIds: ['x', 'y', 'u1'] }]);
  const lf = [];
  net.on('left', r => lf.push(r));
  handlers.player_left({ player_id: 'x', player_ids: ['y', 'u1'] });
  assert.deepEqual(lf, [{ playerId: 'x', playerIds: ['y', 'u1'] }]);
});

test('room state helpers are no-ops outside Usions', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  await p.ready;
  p.saveRoomState({ a: 1 });
  assert.equal(p.loadRoomState(), null);
});

test('invite outside Usions is a no-op', async () => {
  const p = createPlatform({ usion: undefined, local: memLocal(), timeoutMs: 10 });
  await p.ready;
  assert.deepEqual(await p.invite(), { success: false });
});

test('onRoom fires when the host promotes a solo launch', async () => {
  const u = fakeUsion();
  let assign = null;
  u.game = { onRoomAssigned: cb => { assign = cb; } };
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 });
  const rooms = [];
  p.onRoom(r => rooms.push(r));
  await p.ready;
  assign({ roomId: 'room-9' });
  assert.deepEqual(rooms, [{ roomId: 'room-9' }]);
});

test('roster delivered during join is queued until the session listens', async () => {
  const handlers = {};
  const u = fakeUsion();
  u.game = {
    on: (ev, cb) => { handlers[ev] = cb; },
    connect: async () => {},
    join: async () => { handlers.joined({ player_ids: ['h', 'u1'] }); },
    action: async () => ({ success: true }), realtime() {}, reportResult() {},
  };
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  const net = await p.joinRoom('r1');
  const rs = [];
  net.on('roster', r => rs.push(r));
  assert.deepEqual(rs, [{ playerIds: ['h', 'u1'] }]);
});

test('I6: closing a room unsubscribes its SDK listeners; gone peers count as left; requestSync passes through', async () => {
  const handlers = {};
  let unsubs = 0, syncs = 0;
  const u = fakeUsion();
  u.game = {
    on: (ev, cb) => { handlers[ev] = cb; return () => { unsubs++; delete handlers[ev]; }; },
    connect: async () => {}, join: async () => {},
    action: async () => ({ success: true }), realtime() {}, reportResult() {},
    requestSync: () => { syncs++; },
  };
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 2000 });
  await p.ready;
  const net = await p.joinRoom('r1');
  const lf = [];
  net.on('left', x => lf.push(x));
  handlers.player_connection({ player_id: 'h', state: 'gone' });
  handlers.player_connection({ player_id: 'g', state: 'reconnecting' });
  assert.deepEqual(lf, [{ playerId: 'h', playerIds: undefined }]);
  net.requestSync();
  assert.equal(syncs, 1);
  const before = Object.keys(handlers).length;
  net.close();
  assert.equal(unsubs, before);
  assert.equal(Object.keys(handlers).length, 0);
});
