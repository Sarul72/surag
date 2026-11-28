// Usions host connection with a standalone fallback.
// - Waits for INIT but never blocks play; a late INIT upgrades the session.
// - Storage: Usion.storage when connected, localStorage always (offline cache + standalone).
// - Scores: kept as "pending" until the leaderboard acknowledges them.

const PENDING_KEY = 'surag.pending';
const BEST_KEY = 'surag.best';
const SDK_WAIT_MS = 20000;

const num = x => (typeof x === 'number' && Number.isFinite(x) ? x : null);

function pollFor(get, maxMs) {
  return new Promise(resolve => {
    const start = Date.now();
    const tick = () => {
      const v = get();
      if (v) return resolve(v);
      if (Date.now() - start > maxMs) return resolve(undefined);
      setTimeout(tick, 50);
    };
    tick();
  });
}

export function createPlatform(opts = {}) {
  const local = opts.local !== undefined ? opts.local : globalThis.localStorage;
  const timeoutMs = opts.timeoutMs ?? 4000;
  const usionSource = 'usion' in opts ? Promise.resolve(opts.usion) : pollFor(() => globalThis.Usion, SDK_WAIT_MS);

  let usion = null;
  let connected = false;
  let config = {};
  let settled = false;
  let inflight = null;
  const upgradeCbs = [];

  const browserLang = () => (typeof navigator !== 'undefined' && navigator.language) || 'mn';
  const info = () => ({
    inUsions: connected,
    lang: config.language || (connected && usion.getLanguage?.()) || browserLang(),
    theme: config.theme || (connected && usion.getTheme?.()) || null,
  });

  // ---- local storage helpers (never throw) ----
  const localGet = key => {
    try {
      const raw = local?.getItem(key);
      return raw == null ? null : JSON.parse(raw);
    } catch { return null; }
  };
  const localSet = (key, value) => { try { local?.setItem(key, JSON.stringify(value)); } catch { /* full or blocked */ } };
  const localRemove = key => { try { local?.removeItem(key); } catch { /* blocked */ } };

  async function load(key) {
    if (connected && usion.storage) {
      try {
        const v = await usion.storage.get(key);
        if (v !== null && v !== undefined) return v;
      } catch { /* fall back to local cache */ }
    }
    return localGet(key);
  }

  async function save(key, value) {
    localSet(key, value);
    if (connected && usion.storage) {
      try { await usion.storage.set(key, value); } catch { /* local copy kept */ }
    }
  }

  async function remove(key) {
    localRemove(key);
    if (connected && usion.storage) {
      try { await usion.storage.remove(key); } catch { /* ignore */ }
    }
  }

  async function readPending() {
    const a = num(localGet(PENDING_KEY));
    let b = null;
    if (connected && usion.storage) {
      try { b = num(await usion.storage.get(PENDING_KEY)); } catch { b = null; }
    }
    if (a === null && b === null) return null;
    return Math.max(a ?? -Infinity, b ?? -Infinity);
  }

  function flushPending() {
    if (inflight) return inflight;
    if (!connected || !usion.leaderboard) return Promise.resolve(null);
    inflight = (async () => {
      try {
        const pending = await readPending();
        if (pending === null) return null;
        const r = await usion.leaderboard.submit(pending);
        if (!r || r.success !== true) return null;
        await remove(PENDING_KEY);
        return { best: num(r.best) ?? pending, rank: num(r.rank) };
      } catch {
        return null;
      } finally {
        inflight = null;
      }
    })();
    return inflight;
  }

  function onInit(cfg) {
    if (connected) return;
    config = cfg || {};
    connected = true;
    flushPending();
    if (settled) for (const cb of upgradeCbs.splice(0)) cb(info());
  }

  const ready = new Promise(resolve => {
    const finish = () => { if (!settled) { settled = true; resolve(info()); } };
    setTimeout(finish, timeoutMs);
    usionSource.then(u => {
      if (!u || typeof u.init !== 'function') { finish(); return; }
      usion = u;
      try {
        const maybe = u.init(cfg => { onInit(cfg); finish(); });
        if (maybe && typeof maybe.catch === 'function') maybe.catch(() => {});
      } catch {
        finish();
      }
    });
  });

  return {
    ready,
    inUsions: () => connected,
    onUpgrade(cb) {
      if (connected && settled) cb(info());
      else upgradeCbs.push(cb);
    },
    load,
    save,
    remove,
    async submitScore(score) {
      const best = Math.max(num(localGet(BEST_KEY)) ?? 0, score);
      localSet(BEST_KEY, best);
      const pending = await readPending();
      if (pending === null || score > pending) await save(PENDING_KEY, score);
      if (!connected) return { best, rank: null };
      return flushPending();
    },
    flushPending,
    async boards() {
      if (!connected || !usion.leaderboard) return { friends: null, top: null };
      const [friends, top] = await Promise.all([
        usion.leaderboard.friends({ limit: 20 }).catch(() => null),
        usion.leaderboard.top({ limit: 10 }).catch(() => null),
      ]);
      return { friends: Array.isArray(friends) ? friends : null, top: Array.isArray(top) ? top : null };
    },
    openProfile(userId) {
      try { usion?.user?.openProfile?.(userId); } catch { /* host refused */ }
    },
    localBest: () => num(localGet(BEST_KEY)) ?? 0,
  };
}
