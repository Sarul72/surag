// Race session: waiting hall -> countdown -> race -> results, over a small `net` adapter.
// Every client applies the same sequenced actions (start / finished / results) idempotently;
// the host (roster[0]) decides the results. Time is wall-clock based (now()), never frame-counted.
import { lobbyInit, lobbyReduce, readyPlayers, canStart } from './lobby.js';
import { computeStandings } from './standings.js';

export const RACE_MS = 120000;
export const COUNTDOWN_MS = 3000;
export const STRAGGLER_MS = 15000;
export const PROGRESS_MS = 250;
// A guest with no results this long after the end asks for a resync, then shows local results.
export const RESYNC_AFTER_MS = 10000;
export const GIVE_UP_AFTER_MS = 20000;

const ACTIVE = new Set(['countdown', 'racing', 'waiting', 'spectating']);

// `restore` ({round, seed, startAt, endsAt, finished, score}) re-attaches a reloaded WebView to the
// race it was in, keeping the original clock instead of restarting the countdown.
export function createRaceSession({ net, me, now = Date.now, onChange = () => {}, raceMs = RACE_MS, restore = null }) {
  const myId = net.myId;
  let lobby = lobbyInit(null);
  let phase = 'lobby';
  let round = 0;
  let seed = null;
  let roster = [];
  let startAt = null;
  let endsAt = null;
  let finishes = {};
  let lastProgress = {};
  let myFinished = false;
  let reported = false;
  let timeUpFired = false;
  let results = null;
  let myReady = false;
  let lastSent = -Infinity;
  let timeUpCb = () => {};
  let raceHost = null;     // who started this race: the only client that may report it
  let resultsRound = 0;    // last round whose results we showed (ignore late duplicates)
  let myScore = null;      // our own final score, counted even before its echo arrives
  let syncAsked = false;

  const changed = () => onChange();
  const isHost = () => lobby.hostId === myId;

  // Broadcast our name/avatar/ready and mirror it locally (realtime never echoes to the sender).
  function sendInfo() {
    const info = { name: me?.name ?? null, avatar: me?.avatar ?? null, ready: myReady };
    lobby = lobbyReduce(lobby, { type: 'info', playerId: myId, ...info });
    net.realtime('player_info', info);
  }

  const withMine = () => (myScore !== null && !Object.prototype.hasOwnProperty.call(finishes, myId)
    ? { ...finishes, [myId]: myScore } : finishes);

  function finishResults(standings, hostGone, unconfirmed = false) {
    results = { standings, hostGone, unconfirmed };
    resultsRound = round;
    phase = 'results';
    changed();
  }

  // Called from tick() only: a replayed log (WebView remount) is fully applied before the next tick,
  // so a race whose results already exist is never reported twice.
  function maybeResults(t = now()) {
    if (raceHost !== myId || reported || !round || !ACTIVE.has(phase)) return;
    const fin = withMine();
    const allIn = roster.every(id => Object.prototype.hasOwnProperty.call(fin, id));
    if (!allIn && t < endsAt + STRAGGLER_MS) return;
    reported = true;
    const standings = computeStandings(roster, fin, lastProgress);
    net.action('results', { standings, round });
    const base = { standings: standings.order, scores: standings.scores, metric: 'оноо' };
    net.reportResult(standings.draw ? { draw: true, ...base } : { winnerId: standings.winnerId, ...base });
  }

  net.on('roster', ({ playerIds }) => {
    lobby = lobbyReduce(lobby, { type: 'roster', playerIds });
    sendInfo();
    changed();
  });

  net.on('left', ({ playerId, playerIds }) => {
    const wasHost = playerId === lobby.hostId;
    lobby = lobbyReduce(lobby, { type: 'left', playerId });
    if (playerIds) lobby = lobbyReduce(lobby, { type: 'roster', playerIds });
    if (wasHost && ACTIVE.has(phase)) {
      finishResults(computeStandings(roster, withMine(), lastProgress), true);
      return;
    }
    changed();
  });

  net.on('realtime', ({ playerId, type, data }) => {
    if (type === 'player_info') {
      lobby = lobbyReduce(lobby, { type: 'info', playerId, ...data });
      changed();
    } else if (type === 'progress' && data && data.round === round && !Object.prototype.hasOwnProperty.call(finishes, playerId)) {
      lastProgress[playerId] = data.score;
      changed();
    }
  });

  net.on('action', ({ playerId, type, data }) => {
    if (!data) return;
    if (type === 'start') {
      if (!(data.round > round)) return;
      round = data.round;
      seed = data.seed;
      roster = [...data.players];
      raceHost = playerId;
      startAt = now() + COUNTDOWN_MS;
      endsAt = startAt + raceMs;
      finishes = {};
      lastProgress = {};
      myFinished = false;
      myScore = null;
      reported = false;
      timeUpFired = false;
      syncAsked = false;
      results = null;
      if (restore && restore.round === data.round && restore.seed === data.seed) {
        startAt = restore.startAt;
        endsAt = restore.endsAt;
        if (restore.finished) {
          myFinished = true;
          timeUpFired = true;
          myScore = typeof restore.score === 'number' ? restore.score : null;
        }
      }
      // Ready marks belong to one race: clear them when it starts, so anyone who readies for the
      // next race during the results screen is not wiped by a later rematch() elsewhere.
      myReady = false;
      lobby = lobbyReduce(lobby, { type: 'resetReady' });
      phase = !roster.includes(myId) ? 'spectating' : myFinished ? 'waiting' : 'countdown';
      changed();
    } else if (type === 'finished') {
      if (data.round !== round || Object.prototype.hasOwnProperty.call(finishes, playerId)) return;
      finishes[playerId] = data.score;
      if (playerId === myId && phase === 'racing') phase = 'waiting';
      changed();
    } else if (type === 'results') {
      if (data.round !== round || data.round <= resultsRound) return;
      finishResults(data.standings, false);
    }
  });

  return {
    view() {
      return {
        phase,
        lobby,
        isHost: isHost(),
        canStart: phase === 'lobby' && canStart(lobby, myId),
        round,
        seed,
        roster,
        startAt,
        endsAt,
        scores: { ...lastProgress, ...finishes },
        results,
      };
    },
    setReady(ready) {
      myReady = !!ready;
      lobby = lobbyReduce(lobby, { type: 'info', playerId: myId, name: me?.name, avatar: me?.avatar, ready: myReady });
      sendInfo();
      changed();
    },
    start() {
      if (phase !== 'lobby' || !canStart(lobby, myId)) return false;
      net.action('start', { seed: (Math.random() * 2 ** 32) >>> 0, players: readyPlayers(lobby), round: round + 1 });
      return true;
    },
    progress(score, alive) {
      if (phase !== 'racing' && phase !== 'waiting') return;
      lastProgress[myId] = score;
      const t = now();
      if (alive && t - lastSent < PROGRESS_MS) return;
      lastSent = t;
      net.realtime('progress', { score, alive, round });
    },
    finish(score) {
      if (myFinished || !round || !roster.includes(myId) || phase === 'results') return;
      myFinished = true;
      myScore = score;
      net.action('finished', { score, round });
    },
    tick() {
      const t = now();
      if (phase === 'countdown' && t >= startAt) { phase = 'racing'; changed(); }
      if ((phase === 'racing' || phase === 'countdown') && t >= endsAt && !timeUpFired) {
        timeUpFired = true;
        timeUpCb();
      }
      maybeResults(t);
      if (ACTIVE.has(phase) && phase !== 'spectating' && raceHost !== myId && endsAt !== null) {
        const late = t - (endsAt + STRAGGLER_MS);
        if (late >= RESYNC_AFTER_MS && !syncAsked) { syncAsked = true; net.requestSync?.(); }
        if (late >= GIVE_UP_AFTER_MS) finishResults(computeStandings(roster, withMine(), lastProgress), false, true);
      }
    },
    rematch() {
      phase = 'lobby';
      results = null;
      myReady = false;
      sendInfo();
      changed();
    },
    onTimeUp(cb) { timeUpCb = cb; },
  };
}
