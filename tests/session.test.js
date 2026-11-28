import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRaceSession, RACE_MS, COUNTDOWN_MS, STRAGGLER_MS } from '../game/js/race/session.js';

function makeHub() {
  const members = new Map();
  const reports = [];
  const hub = {
    reports, members,
    join(id) {
      const ls = { action: [], realtime: [], roster: [], left: [] };
      const net = {
        myId: id,
        async action(type, data) {
          for (const m of [...members.values()]) m.ls.action.forEach(cb => cb({ playerId: id, type, data }));
          return { success: true };
        },
        realtime(type, data) {
          for (const [mid, m] of members) if (mid !== id) m.ls.realtime.forEach(cb => cb({ playerId: id, type, data }));
        },
        reportResult(r) { reports.push({ from: id, r }); },
        on(ev, cb) { ls[ev].push(cb); },
        async invite() { return { success: true }; },
      };
      members.set(id, { net, ls });
      const ids = [...members.keys()];
      for (const m of members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ids }));
      return net;
    },
    leave(id) {
      members.delete(id);
      const ids = [...members.keys()];
      for (const m of members.values()) m.ls.left.forEach(cb => cb({ playerId: id, playerIds: ids }));
    },
    redeliver(type, data, from) {
      for (const m of members.values()) m.ls.action.forEach(cb => cb({ playerId: from, type, data }));
    },
  };
  return hub;
}
const flush = () => new Promise(r => setImmediate(r));

async function twoPlayers() {
  let t = 1000;
  const now = () => t;
  const hub = makeHub();
  const h = createRaceSession({ net: hub.join('h'), me: { name: 'H' }, now });
  const g = createRaceSession({ net: hub.join('g'), me: { name: 'G' }, now });
  for (const m of hub.members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ['h', 'g'] }));
  h.setReady(true);
  g.setReady(true);
  await flush();
  return { hub, h, g, setT: v => { t = v; }, getT: () => t };
}

test('session starts in lobby with host role', async () => {
  const { h, g } = await twoPlayers();
  assert.equal(h.view().phase, 'lobby');
  assert.equal(h.view().isHost, true);
  assert.equal(g.view().isHost, false);
  assert.equal(h.view().canStart, true);
});

test('start puts both in countdown then racing on the clock', async () => {
  const { h, g, setT, getT } = await twoPlayers();
  h.start();
  await flush();
  assert.equal(g.view().phase, 'countdown');
  assert.deepEqual(g.view().roster, ['h', 'g']);
  assert.equal(h.view().seed, g.view().seed);
  setT(getT() + COUNTDOWN_MS);
  h.tick(); g.tick();
  assert.equal(g.view().phase, 'racing');
});

test('all finished -> results once and one reportResult from host', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  h.finish(120); g.finish(90); await flush();
  h.tick(); await flush();
  assert.equal(g.view().phase, 'results');
  assert.deepEqual(g.view().results.standings.order, ['h', 'g']);
  assert.equal(hub.reports.length, 1);
  assert.equal(hub.reports[0].from, 'h');
  assert.equal(hub.reports[0].r.winnerId, 'h');
});

test('duplicate finished and results are idempotent', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS); h.tick();
  h.finish(50); h.finish(999); g.finish(40); await flush();
  hub.redeliver('finished', { score: 777, round: 1 }, 'g');
  h.tick(); h.tick(); await flush();
  assert.equal(hub.reports.length, 1);
  assert.deepEqual(hub.reports[0].r.scores, { h: 50, g: 40 });
});

test('clock jump past the end finishes once', async () => {
  const { h, g, setT, getT } = await twoPlayers();
  let ups = 0;
  g.onTimeUp(() => ups++);
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS + RACE_MS + 60000);
  g.tick(); g.tick();
  assert.equal(ups, 1);
});

test('straggler timeout ranks missing player by last progress', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  g.progress(300, true); await flush();
  h.finish(100); await flush();
  setT(getT() + RACE_MS + STRAGGLER_MS); h.tick(); await flush();
  assert.equal(hub.reports.length, 1);
  assert.equal(hub.reports[0].r.winnerId, 'g');
  assert.equal(h.view().results.standings.rows[0].disconnected, true);
});

test('host leaving mid-race gives guests local results', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS); g.tick();
  hub.leave('h'); await flush();
  assert.equal(g.view().phase, 'results');
  assert.equal(g.view().results.hostGone, true);
  assert.equal(hub.reports.length, 0);
});

test('late joiner not in roster spectates', async () => {
  const { hub, h } = await twoPlayers();
  h.start(); await flush();
  const late = createRaceSession({ net: hub.join('n'), me: { name: 'N' }, now: () => 0 });
  hub.redeliver('start', { seed: h.view().seed, players: ['h', 'g'], round: 1 }, 'h');
  await flush();
  assert.equal(late.view().phase, 'spectating');
});

test('rematch returns to lobby with ready cleared and next round number', async () => {
  const { h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  h.finish(1); g.finish(2); await flush();
  h.tick(); await flush();
  h.rematch(); g.rematch();
  assert.equal(h.view().phase, 'lobby');
  assert.equal(h.view().canStart, false);
  h.setReady(true); g.setReady(true); await flush();
  h.start(); await flush();
  assert.equal(g.view().round, 2);
  assert.equal(g.view().phase, 'countdown');
});

test('newcomer receives player info re-sent on roster change', async () => {
  const { hub, h } = await twoPlayers();
  const n = createRaceSession({ net: hub.join('n'), me: { name: 'N' }, now: () => 0 });
  // The real SDK delivers player_joined after the newcomer's handlers exist.
  for (const m of hub.members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ['h', 'g', 'n'] }));
  await flush();
  assert.equal(n.view().lobby.info.h?.name, 'H');
  assert.equal(n.view().lobby.info.h?.ready, true);
  assert.equal(h.view().canStart, false);
});

test('own name and avatar show in the lobby before toggling ready', async () => {
  const hub = makeHub();
  const h = createRaceSession({ net: hub.join('h'), me: { name: 'H', avatar: 'a.png' }, now: () => 0 });
  for (const m of hub.members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ['h'] }));
  assert.deepEqual(h.view().lobby.info.h, { name: 'H', avatar: 'a.png', ready: false });
});

test('a guest who re-readies before the host presses rematch stays ready', async () => {
  const { h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  h.finish(5); g.finish(6); await flush();
  h.tick(); await flush();
  g.rematch(); g.setReady(true); await flush();
  h.rematch(); h.setReady(true); await flush();
  assert.equal(h.view().lobby.info.g.ready, true);
  assert.equal(h.view().canStart, true);
});

// ---- final review fixes ----

test('I1: a remounted host replaying the log does not report again', async () => {
  const hub = makeHub();
  const h2 = createRaceSession({ net: hub.join('h'), me: { name: 'H' }, now: () => 5000 });
  hub.join('g');
  for (const m of hub.members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ['h', 'g'] }));
  hub.redeliver('start', { seed: 7, players: ['h', 'g'], round: 1 }, 'h');
  hub.redeliver('finished', { score: 10, round: 1 }, 'h');
  hub.redeliver('finished', { score: 20, round: 1 }, 'g');
  hub.redeliver('results', { standings: { order: ['g', 'h'], rows: [], scores: {}, draw: false, winnerId: 'g' }, round: 1 }, 'h');
  h2.tick(); await flush();
  assert.equal(hub.reports.length, 0);
  assert.equal(h2.view().phase, 'results');
});

test('I2: a duplicate results for an old round does not pull a player out of the lobby', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  setT(getT() + COUNTDOWN_MS); h.tick(); g.tick();
  h.finish(5); g.finish(6); await flush();
  h.tick(); await flush();
  const standings = g.view().results.standings;
  g.rematch();
  hub.redeliver('results', { standings, round: 1 }, 'h'); await flush();
  assert.equal(g.view().phase, 'lobby');
});

test('I3: only the player who started the race reports it', async () => {
  let t = 0; const now = () => t;
  const hub = makeHub();
  const n = createRaceSession({ net: hub.join('n'), me: { name: 'N' }, now });
  for (const m of hub.members.values()) m.ls.roster.forEach(cb => cb({ playerIds: ['n'] }));
  hub.redeliver('start', { seed: 3, players: ['h', 'g'], round: 1 }, 'h');
  t = COUNTDOWN_MS + RACE_MS + STRAGGLER_MS + 60000; n.tick(); await flush();
  assert.equal(hub.reports.length, 0);
});

test('I4: restore keeps the original clock and finished state after a remount', async () => {
  let t = 101000; const now = () => t;
  const hub = makeHub();
  const restore = { round: 1, seed: 7, startAt: 4000, endsAt: 4000 + RACE_MS, finished: false };
  const g = createRaceSession({ net: hub.join('g'), me: { name: 'G' }, now, restore });
  hub.redeliver('start', { seed: 7, players: ['h', 'g'], round: 1 }, 'h');
  g.tick();
  assert.equal(g.view().phase, 'racing');
  assert.equal(g.view().endsAt, 4000 + RACE_MS);
  const g2 = createRaceSession({ net: hub.join('g2'), me: { name: 'G' }, now, restore: { ...restore, finished: true } });
  hub.redeliver('start', { seed: 7, players: ['h', 'g2'], round: 1 }, 'h');
  g2.tick();
  assert.equal(g2.view().phase, 'waiting');
});

test('I5: a guest with no results long after the end gets unconfirmed local results', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  let syncs = 0;
  hub.members.get('g').net.requestSync = () => { syncs++; };
  h.start(); await flush();
  hub.members.delete('h'); // host silently gone: no left event, no results
  setT(getT() + COUNTDOWN_MS); g.tick();
  g.finish(30); await flush();
  setT(getT() + RACE_MS + STRAGGLER_MS + 10000); g.tick();
  assert.equal(syncs, 1);
  setT(getT() + 10000); g.tick();
  assert.equal(g.view().phase, 'results');
  assert.equal(g.view().results.unconfirmed, true);
  assert.equal(hub.reports.length, 0);
});

test('own finished score counts even before its echo arrives (host back from background)', async () => {
  const { hub, h, g, setT, getT } = await twoPlayers();
  h.start(); await flush();
  g.finish(40); await flush();
  setT(getT() + COUNTDOWN_MS + RACE_MS + STRAGGLER_MS + 1);
  h.finish(90); h.tick(); await flush();
  assert.equal(hub.reports.length, 1);
  assert.equal(hub.reports[0].r.winnerId, 'h');
});
