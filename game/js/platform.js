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
  const roomCbs = [];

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

  const userId = () => (connected && config.userId ? String(config.userId) : null);
  const isObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
  const stamp = v => (isObj(v) && userId() ? { ...v, user: userId() } : v);
  // A local value written by a different signed-in account never leaks into this one.
  const localFor = key => {
    const v = localGet(key);
    if (isObj(v) && v.user && userId() && v.user !== userId()) return null;
    return v;
  };
  const newer = (a, b) => (isObj(a) && isObj(b) && num(a.savedAt) !== null && num(b.savedAt) !== null
    ? (b.savedAt > a.savedAt ? b : a) : a);

  async function load(key) {
    const l = localFor(key);
    if (connected && usion.storage) {
      try {
        const r = await usion.storage.get(key);
        if (r !== null && r !== undefined) return l === null ? r : newer(r, l);
      } catch { /* fall back to local cache */ }
    }
    return l;
  }

  async function save(key, value) {
    const v = stamp(value);
    localSet(key, v);
    if (connected && usion.storage) {
      try { await usion.storage.set(key, v); } catch { /* local copy kept */ }
    }
  }

  async function remove(key) {
    localRemove(key);
    if (connected && usion.storage) {
      try { await usion.storage.remove(key); } catch { /* ignore */ }
    }
  }

  function localPending() {
    const v = localFor(PENDING_KEY);
    if (num(v) !== null) return v;
    if (isObj(v) && num(v.score) !== null && (!v.user || v.user === userId())) return v.score;
    return null;
  }

  async function readPending() {
    const a = localPending();
    let b = null;
    if (connected && usion.storage) {
      try { b = num(await usion.storage.get(PENDING_KEY)); } catch { b = null; }
    }
    if (a === null && b === null) return null;
    return Math.max(a ?? -Infinity, b ?? -Infinity);
  }

  async function writePending(score) {
    localSet(PENDING_KEY, userId() ? { score, user: userId() } : score);
    if (connected && usion.storage) {
      try { await usion.storage.set(PENDING_KEY, score); } catch { /* local copy kept */ }
    }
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
        const previous = num(r.previous);
        const isRecord = typeof r.updated === 'boolean' ? r.updated : (previous === null || pending > previous);
        return { best: num(r.best) ?? pending, rank: num(r.rank), isRecord };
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
      // Registered before INIT: the host can promote this solo session into a room at any time.
      try { u.game?.onRoomAssigned?.(d => { for (const cb of roomCbs) cb({ roomId: d?.roomId ?? null }); }); } catch { /* older SDK */ }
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
      if (pending === null || score > pending) await writePending(score);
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
    openProfile(id) {
      try { usion?.user?.openProfile?.(id); } catch { /* host refused */ }
    },
    userId,
    me: () => ({ name: config.userName ?? null, avatar: config.userAvatar ?? null }),
    launchedSolo() {
      if (!connected) return true;
      try {
        const lp = usion.getLaunchParams?.() || {};
        if (lp.mode === 'single') return true;
        if (lp.mode === 'multiplayer') return false;
        if (typeof usion.game?.isMultiplayer === 'function') return !usion.game.isMultiplayer();
        const rid = String(lp.roomId || config.roomId || '');
        return !rid || /^standalone[_-]/i.test(rid);
      } catch { return true; }
    },
    roomId() {
      if (!connected) return null;
      try { return usion.getLaunchParams?.()?.roomId || config.roomId || null; } catch { return config.roomId || null; }
    },
    onRoom(cb) { roomCbs.push(cb); },
    // Connects to a room and returns a small Net adapter. Events that arrive before anyone
    // listens (e.g. the roster delivered during join) are queued, not lost.
    async joinRoom(roomId) {
      const game = connected && usion.game;
      if (!game) return null;
      const ls = { action: [], realtime: [], roster: [], left: [] };
      const queued = { action: [], realtime: [], roster: [], left: [] };
      const emit = (ev, payload) => {
        if (ls[ev].length) for (const cb of ls[ev]) cb(payload);
        else queued[ev].push(payload);
      };
      // Keep every unsubscribe so leaving this room stops its handlers reacting to the next room.
      const offs = [];
      const sub = (ev, cb) => { const off = game.on(ev, cb); if (typeof off === 'function') offs.push(off); };
      sub('action', m => emit('action', { playerId: m.player_id, type: m.action_type, data: m.action_data }));
      sub('realtime', m => emit('realtime', { playerId: m.player_id, type: m.action_type, data: m.action_data }));
      sub('joined', d => emit('roster', { playerIds: d?.player_ids || [] }));
      sub('player_joined', d => emit('roster', { playerIds: d?.player_ids || [] }));
      sub('player_left', d => emit('left', { playerId: d?.player_id, playerIds: d?.player_ids }));
      // 'reconnecting' is a grace window, not a departure; only 'gone' ends a player's race.
      sub('player_connection', d => { if (d?.state === 'gone') emit('left', { playerId: d.player_id, playerIds: d.player_ids }); });
      await game.connect();
      await game.join(roomId);
      return {
        myId: userId(),
        action: (type, data) => Promise.resolve(game.action(type, data)).catch(() => ({ success: false })),
        realtime: (type, data) => { try { game.realtime(type, data); } catch { /* dropped frame */ } },
        reportResult: r => { try { game.reportResult(r); } catch { /* older SDK */ } },
        on(ev, cb) {
          ls[ev].push(cb);
          for (const p of queued[ev].splice(0)) cb(p);
        },
        invite: () => this.invite(),
        requestSync: () => { try { game.requestSync?.(); } catch { /* not connected */ } },
        close() {
          for (const off of offs.splice(0)) { try { off(); } catch { /* already removed */ } }
          for (const ev of Object.keys(ls)) { ls[ev] = []; queued[ev] = []; }
        },
      };
    },
    leaveRoom() {
      try { usion?.game?.leave?.(); } catch { /* already gone */ }
    },
    async invite() {
      if (!connected || !usion.game?.invite) return { success: false };
      try { return (await usion.game.invite({ maxPlayers: 8 })) || { success: false }; } catch { return { success: false }; }
    },
    saveRoomState(obj) {
      if (!connected) return;
      try { usion.game?.saveState?.(obj); } catch { /* device storage full */ }
    },
    loadRoomState() {
      if (!connected) return null;
      try { return usion.game?.loadState?.() ?? null; } catch { return null; }
    },
    // One-shot: the host back button calls cb once; claim again for each screen.
    claimBack(cb) {
      if (!connected) return;
      try { usion.claimBackButton?.(cb); } catch { /* older host */ }
    },
    async serverRank() {
      if (!connected || !usion.leaderboard?.me) return null;
      try {
        const me = await usion.leaderboard.me();
        const score = num(me?.score);
        return score === null ? null : { score, rank: num(me.rank) };
      } catch { return null; }
    },
    async serverBest() {
      if (!connected || !usion.leaderboard?.me) return null;
      try { return num((await usion.leaderboard.me())?.score); } catch { return null; }
    },
    localBest: () => num(localGet(BEST_KEY)) ?? 0,
  };
}
