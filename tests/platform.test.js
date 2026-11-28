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
