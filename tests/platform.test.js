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
  const p = createPlatform({ usion: fakeUsion(), local: memLocal(), timeoutMs: 50 });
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
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 50 });
  await p.ready;
  const r = await p.submitScore(120);
  assert.equal(r.best, 120);
  assert.deepEqual(u.submitted, [120]);
  assert.equal(await p.load('surag.pending'), null);
});

test('failed submit keeps pending for retry', async () => {
  const u = fakeUsion({ submitOk: false });
  const p = createPlatform({ usion: u, local: memLocal(), timeoutMs: 50 });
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
  const c = createPlatform({ usion: fakeUsion(), local: memLocal(), timeoutMs: 50 });
  await c.ready;
  assert.deepEqual(await c.boards(), { friends: [], top: [] });
});
