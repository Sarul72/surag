// Wires game state, layout, input, rendering, effects, sound and the Usions platform together.
import { newGame, newRaceGame, applyMove, serialize, deserialize } from './game.js';
import { canPlace, place, findFullLines } from './board.js';
import { seasonAt } from './seasons.js';
import { computeLayout } from './layout.js';
import { attachInput, resolveDrop, LIFT_CELLS } from './input.js';
import { createRenderer } from './render.js';
import { SEASON_THEMES, drawAnimal, drawIce, drawOrnament, drawBackground } from './art.js';
import { createEffects, drawTutorialHand } from './effects.js';
import { createAudio } from './audio.js';
import { setLang, t } from './i18n.js';
import { createPlatform } from './platform.js';
import { showResults } from './results.js';
import { resolveTheme, THEME_KEY, THEME_PREFS } from './theme.js';
import { openMenu } from './menu.js';
import { createRaceSession, RACE_MS } from './race/session.js';
import { createRaceUI } from './race/ui.js';

const SAVE_KEY = 'surag.save.v1';
const TUTORIAL_KEY = 'surag.tutorial';

const canvas = document.getElementById('game');
const hud = document.getElementById('hud');
const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const seasonEl = document.getElementById('season');

const isDev = location.hostname === 'localhost';
const params = new URLSearchParams(location.search);

const resultsRoot = document.getElementById('results');
const menuRoot = document.getElementById('menu');
const menuBtn = document.getElementById('menu-btn');
let menuView = null;
const raceRoot = document.getElementById('race');
const raceBar = document.getElementById('race-bar');
// Room mode: the solo run is parked in `soloState` while `state` holds the race board.
let room = null;
let gameOverTimer = null;
const platform = createPlatform(isDev && params.has('fakeUsion') ? { usion: devFakeUsion() } : {});
let resultsView = null;

// localhost only: a stand-in host so the records screen can be checked without Usions.
function devFakeUsion() {
  const store = new Map();
  let bestScore = 0;
  const mode = params.get('fakeUsion');
  const people = [
    { user_id: 'a', name: 'Болд', score: 2400 }, { user_id: 'b', name: 'Сарнай', score: 1650 },
    { user_id: 'c', name: 'Тэмүүлэн', score: 900 },
  ];
  const board = () => [...people, { user_id: 'me', name: 'Би', score: bestScore, is_me: true }]
    .sort((x, y) => y.score - x.score).map((e, i) => ({ ...e, rank: i + 1 }));
  return {
    init(cb) { setTimeout(() => cb({ userId: 'me', language: params.get('lang') || 'mn', theme: null }), 50); },
    storage: { get: async k => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); }, remove: async k => { store.delete(k); } },
    leaderboard: {
      submit: async s => { bestScore = Math.max(bestScore, s); return { success: true, best: bestScore, rank: 1 }; },
      friends: async () => { if (mode === 'error') throw new Error('offline'); return mode === 'empty' ? board().filter(e => e.is_me) : board(); },
      top: async () => { if (mode === 'error') throw new Error('offline'); return board(); },
    },
    user: { openProfile: id => console.info('openProfile', id) },
  };
}
const effects = createEffects();
const audio = createAudio();

let state = freshGame();
let layout = null;
let drag = null;
let best = platform.localBest();
let showTutorial = false;
let dark = false;
let hostTheme = null;
let themePref = 'auto';

const theme = () => SEASON_THEMES[state.season] || SEASON_THEMES[0];

function freshGame() {
  let s = newGame((Date.now() ^ (Math.random() * 1e9)) >>> 0);
  if (isDev && params.has('score')) {
    const score = Number(params.get('score')) || 0;
    s = { ...s, score, ...seasonAt(score) };
  }
  return s;
}

const renderer = createRenderer(canvas, {
  palette: () => theme().palette,
  boardColor: () => theme().board,
  background: (ctx, L) => drawBackground(ctx, L, theme(), dark),
  boardFrame: (ctx, L) => drawOrnament(ctx, L.boardX, L.boardY, L.boardSize, L.boardSize, L.frame, theme().accent),
  decorateCell: (ctx, cell, x, y, size, alpha) => {
    if (cell.animal) {
      const s = size * 0.66;
      ctx.globalAlpha = alpha * 0.28;
      ctx.fillStyle = '#1b1008';
      ctx.beginPath();
      ctx.arc(x + size / 2, y + size / 2, size * 0.36, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = alpha;
      drawAnimal(ctx, cell.animal, x + (size - s) / 2, y + (size - s) / 2, s);
      ctx.globalAlpha = 1;
    }
    if (cell.ice) drawIce(ctx, x, y, size, alpha);
  },
  offset: () => effects.offset(),
  effects: (ctx, L) => effects.draw(ctx, L),
  overlay: (ctx, L) => {
    effects.drawBanner(ctx, L);
    if (showTutorial && !drag && !state.over) drawTutorialHand(ctx, L, performance.now());
  },
});

function applyTheme() {
  const prefersDark = typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches;
  dark = resolveTheme(themePref, hostTheme, prefersDark) === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}

function applyLanguage(lang) {
  setLang(isDev && params.has('lang') ? params.get('lang') : lang);
  document.documentElement.lang = t('score') === 'Score' ? 'en' : 'mn';
  document.getElementById('score-label').textContent = t('score');
  document.getElementById('best-label').textContent = t('best');
  menuBtn.setAttribute('aria-label', t('menu'));
  updateHud();
}

function applyInfo(info) {
  hostTheme = info.theme === 'dark' || info.theme === 'light' ? info.theme : null;
  applyTheme();
  // Outside Usions the audience is Mongolian whatever the browser says; inside, follow the host.
  applyLanguage(info.inUsions ? info.lang : 'mn');
}

function resize() {
  input?.cancel();
  layout = computeLayout(window.innerWidth, window.innerHeight);
  renderer.resize(layout, Math.min(window.devicePixelRatio || 1, 3));
  const hudW = Math.min(layout.width - 32, Math.max(layout.boardSize, 320));
  hud.style.left = Math.round((layout.width - hudW) / 2) + 'px';
  hud.style.width = hudW + 'px';
  hud.style.right = 'auto';
}

function ghostFor(d) {
  if (!d) return { ghost: null, preview: null };
  const piece = state.tray[d.trayIndex];
  const spot = piece && resolveDrop(layout, piece.cells, d.x, d.y, LIFT_CELLS * layout.cell);
  if (!spot || !canPlace(state.board, piece.cells, spot.row, spot.col)) return { ghost: null, preview: null };
  const lines = findFullLines(place(state.board, piece, spot.row, spot.col));
  return { ghost: spot, preview: lines };
}

function updateHud() {
  scoreEl.textContent = state.score;
  bestEl.textContent = Math.max(best, state.score);
  seasonEl.textContent = `${t('season' + state.season)} · ${t('year', { n: state.year + 1 })}`;
  seasonEl.style.background = theme().accent;
}

function handleEvents(events, placedBoard, spot) {
  const L = layout;
  const cx = L.boardX + (spot.col + 0.5) * L.cell;
  const cy = L.boardY + (spot.row + 0.5) * L.cell;
  let cleared = false;
  for (const e of events) {
    if (e.type === 'clear') {
      const cells = new Set();
      for (const r of e.rows) for (let c = 0; c < 8; c++) cells.add(r * 8 + c);
      for (const c of e.cols) for (let r = 0; r < 8; r++) cells.add(r * 8 + c);
      const pal = theme().palette;
      effects.lineBurst(L, [...cells].map(i => [Math.floor(i / 8), i % 8]), (r, c) => {
        const cell = placedBoard[r * 8 + c];
        return cell ? pal[cell.color % 6] : '#fff';
      });
      effects.pop(`+${e.points}${e.combo > 1 ? `  x${e.combo}` : ''}`, cx, cy, '#fffaf0');
      cleared = true;
      audio.play('clear', e.rows.length + e.cols.length);
    } else if (e.type === 'herd') {
      effects.pop(`${t('herd')} +${e.points}`, L.boardX + L.boardSize / 2, L.boardY + L.boardSize * 0.35, '#ffd54f', true);
      effects.kick(0.8);
      audio.play('herd');
    } else if (e.type === 'perfect') {
      effects.pop(`${t('perfect')} +${e.points}`, L.boardX + L.boardSize / 2, L.boardY + L.boardSize * 0.55, '#a5d6a7', true);
      audio.play('perfect');
    } else if (e.type === 'season') {
      effects.banner(t('seasonArrive', { season: t('season' + e.season) }), SEASON_THEMES[e.season].accent);
      audio.play('season');
    } else if (e.type === 'gameover') {
      audio.play('over');
    }
  }
  if (!cleared) audio.play('place');
}

function onGameOver() {
  const score = state.score;
  const previousBest = best;
  const isRecord = score > previousBest;
  best = Math.max(best, score);
  saveGame({ v: 1, ended: true });
  const submission = platform.submitScore(score).then(result => {
    if (result && result.best > best) { best = result.best; updateHud(); }
    return result;
  });
  gameOverTimer = setTimeout(() => {
    gameOverTimer = null;
    resultsView = showResults(resultsRoot, {
      score, best: Math.max(best, previousBest), isRecord, platform, submission, onReplay: startNewGame,
    });
  }, 700);
}

function showMenu() {
  if (menuView || resultsView || room) return;
  input.cancel();
  menuView = openMenu(menuRoot, {
    platform,
    inUsions: platform.inUsions(),
    themePref,
    localBest: () => Math.max(best, platform.localBest()),
    onThemeChange: pref => {
      themePref = pref;
      platform.save(THEME_KEY, pref);
      applyTheme();
    },
    onRace: () => startRace(),
    onClose: () => { menuView = null; menuBtn.focus({ preventScroll: true }); },
  });
}

// ---- race room ----

function startRace() {
  if (isDev && params.has('fakeRoom')) { enterRoom('fake'); return; }
  // The host creates the room; depending on the host version we hear about it from onRoom
  // (onRoomAssigned) or from invite()'s own roomId. enterRoom ignores the second call.
  platform.invite().then(r => { if (r && r.roomId) enterRoom(r.roomId); });
}

async function enterRoom(roomId) {
  if (room) return;
  input.cancel();
  drag = null;
  clearTimeout(gameOverTimer);
  gameOverTimer = null;
  menuView?.close();
  resultsView?.close();
  resultsView = null;
  const soloState = state;
  // A fresh 0-move board (e.g. an invite opened on a new phone) must not overwrite the cloud save.
  if (!soloState.over && soloState.moves > 0) saveGame(serialize(soloState));
  room = { soloState, pending: true };
  const raceMs = isDev && params.has('raceMs') ? Number(params.get('raceMs')) || RACE_MS : RACE_MS;
  let net;
  let fake = null;
  if (roomId === 'fake') {
    const { createFakeRoom } = await import('./race/fakeroom.js');
    fake = createFakeRoom({ size: Number(params.get('fakeRoom')) || 3, raceMs });
    net = fake.net;
  } else {
    try { net = await platform.joinRoom(roomId); } catch { net = null; }
  }
  if (!net) { room = null; return; }
  const me = roomId === 'fake' ? { name: 'Би', avatar: null } : platform.me();
  const ui = createRaceUI(raceRoot, raceBar, {
    onReady: v => session.setReady(v),
    onStart: () => session.start(),
    onInvite: () => (fake ? net.invite() : platform.invite()),
    onLeave: () => leaveRoom(),
    onRematch: () => session.rematch(),
  });
  // After a WebView reload, rejoin the race we were in with its original clock.
  const saved = roomId === 'fake' ? null : platform.loadRoomState();
  const restoreFrom = saved && typeof saved.startAt === 'number' ? saved : null;
  const session = createRaceSession({ net, me, raceMs, restore: restoreFrom, onChange: () => onRoomChange() });
  session.onTimeUp(() => finishRace());
  room = { soloState, session, ui, net, myId: net.myId, round: 0, finished: false, submitted: false, timer: setInterval(() => session.tick(), 250) };
  hud.classList.add('racing');
  fake?.begin();
  onRoomChange();
}

function onRoomChange() {
  if (!room || !room.session) return;
  const v = room.session.view();
  if (v.round !== room.round && (v.phase === 'countdown' || v.phase === 'racing')) {
    // A new race: everyone starts from the same seeded board; resume ours if the WebView reloaded.
    room.round = v.round;
    room.finished = false;
    room.submitted = false;
    const saved = platform.loadRoomState();
    const same = saved && saved.round === v.round && saved.seed === v.seed;
    const resumed = same ? deserialize(saved.game) : null;
    state = resumed || newRaceGame(v.seed);
    if (same && saved.finished) { room.finished = true; room.submitted = true; }
    updateHud();
  }
  // Every racer's score goes to the records, even when results arrive before our own finish.
  if (v.phase === 'results' && !room.submitted && state.race) {
    room.submitted = true;
    platform.submitScore(state.score);
  }
  room.ui.render(v, { myId: room.myId });
}

function saveRoomProgress(finished) {
  const v = room.session.view();
  platform.saveRoomState({ round: v.round, seed: v.seed, startAt: v.startAt, endsAt: v.endsAt, game: serialize(state), finished, score: state.score });
}

function finishRace() {
  if (!room || room.finished) return;
  room.finished = true;
  room.session.finish(state.score);
  saveRoomProgress(true);
  if (!room.submitted) { room.submitted = true; platform.submitScore(state.score); }
}

function leaveRoom() {
  if (!room) return;
  clearInterval(room.timer);
  room.ui?.destroy();
  room.net?.close?.();
  if (room.net && room.myId !== 'me') platform.leaveRoom();
  const solo = room.soloState;
  room = null;
  hud.classList.remove('racing');
  if (solo.over) startNewGame();
  else { state = solo; updateHud(); restore(); }
}

function onRaceMove() {
  room.session.progress(state.score, !state.over);
  saveRoomProgress(false);
  if (state.over) finishRace();
}

menuBtn.addEventListener('click', showMenu);

function startNewGame() {
  resultsView?.close();
  resultsView = null;
  state = freshGame();
  saveGame(serialize(state));
  updateHud();
}

// Every save is time-stamped so the newest of the local and Usions copies wins (an ended run stays ended).
function saveGame(data) {
  platform.save(SAVE_KEY, { ...data, savedAt: Date.now() });
}

const input = attachInput(canvas, {
  getLayout: () => layout,
  getState: () => state,
  onDragStart: () => audio.unlock(),
  onDrag: d => { drag = d; },
  onDrop: (i, row, col) => {
    if (menuView) return;
    if (room && (room.finished || room.session?.view().phase !== 'racing')) return;
    const piece = state.tray[i];
    const r = applyMove(state, i, row, col);
    if (!r) return;
    const placedBoard = place(state.board, piece, row, col);
    state = r.state;
    if (showTutorial) { showTutorial = false; platform.save(TUTORIAL_KEY, 1); }
    handleEvents(r.events, placedBoard, { row, col });
    updateHud();
    if (room) onRaceMove();
    else if (state.over) onGameOver();
    else saveGame(serialize(state));
  },
});

function frame(now) {
  effects.update(now);
  if (room?.session) {
    room.session.tick();
    room.ui.render(room.session.view(), { myId: room.myId });
  }
  const { ghost, preview } = ghostFor(drag);
  renderer.draw({ state, drag, ghost, preview });
  requestAnimationFrame(frame);
}

async function loadThemePref() {
  const pref = await platform.load(THEME_KEY);
  if (THEME_PREFS.includes(pref) && pref !== themePref) { themePref = pref; applyTheme(); }
}

async function restore() {
  await loadThemePref();
  if (room) return;
  const saved = deserialize(await platform.load(SAVE_KEY));
  if (saved && !saved.over && state.moves === 0 && !drag) {
    state = saved;
    updateHud();
  }
  const serverBest = await platform.serverBest();
  if (serverBest !== null) { best = serverBest; updateHud(); }
  showTutorial = !(await platform.load(TUTORIAL_KEY)) && state.moves === 0;
}

if (isDev) {
  window.__surag = { getState: () => state, getLayout: () => layout, platform, getRoom: () => room, fakeAssign: () => enterRoom('fake') };
}

platform.onRoom(({ roomId }) => { if (roomId) enterRoom(roomId); });

window.addEventListener('resize', resize);
window.addEventListener('orientationchange', resize);
if (typeof matchMedia !== 'undefined') matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);

applyTheme();
applyLanguage('mn');
resize();
restore();
requestAnimationFrame(frame);

platform.ready.then(async info => {
  applyInfo(info);
  if (info.inUsions) {
    // Opened from a chat invite: go straight to the waiting hall.
    if (!platform.launchedSolo() && platform.roomId()) enterRoom(platform.roomId());
    else await restore();
  }
});
platform.onUpgrade(async info => {
  applyInfo(info);
  await restore();
});

