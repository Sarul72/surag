// Race screens on top of the board: waiting hall, countdown, live scoreboard, results, spectating.
import { t } from '../i18n.js';
import { el } from '../records.js';

function avatar(info, id) {
  if (info?.avatar) {
    const img = el('img', 'rec-avatar');
    img.src = info.avatar;
    img.alt = info.name || '';
    img.draggable = false;
    return img;
  }
  return el('span', 'rec-avatar rec-avatar-empty', (info?.name || id || '?').slice(0, 1));
}

const nameOf = (view, id) => view.lobby.info[id]?.name || '—';

function fmtClock(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRaceUI(root, bar, { onReady, onStart, onInvite, onLeave, onRematch }) {
  let lastKey = '';

  function button(label, cls, onClick, disabled = false) {
    const b = el('button', cls, label);
    b.type = 'button';
    b.disabled = disabled;
    b.addEventListener('click', onClick);
    return b;
  }

  function card(titleText) {
    root.replaceChildren();
    root.hidden = false;
    const c = el('div', 'res-card race-card');
    c.setAttribute('role', 'dialog');
    c.setAttribute('aria-modal', 'true');
    c.setAttribute('aria-label', titleText);
    c.append(el('h2', 'res-title', titleText));
    root.append(c);
    return c;
  }

  function lobby(view, myId) {
    const c = card(t('lobbyTitle'));
    const list = el('div', 'res-list');
    for (const id of view.lobby.present) {
      const info = view.lobby.info[id];
      const row = el('div', 'rec-row' + (id === myId ? ' me' : ''));
      row.append(avatar(info, id), el('span', 'rec-name', (id === view.lobby.hostId ? '👑 ' : '') + nameOf(view, id)));
      row.append(el('span', 'race-ready' + (info?.ready ? ' on' : ''), info?.ready ? '✓ ' + t('ready') : t('notReady')));
      list.append(row);
    }
    c.append(list);
    const mine = !!view.lobby.info[myId]?.ready;
    const ready = button(mine ? '✓ ' + t('ready') : t('ready'), 'race-toggle' + (mine ? ' on' : ''), () => onReady(!mine));
    ready.setAttribute('aria-pressed', String(mine));
    c.append(ready);
    if (view.isHost) {
      c.append(button(t('start'), 'res-replay', onStart, !view.canStart));
      if (!view.canStart) c.append(el('div', 'rec-state', t('waitAllReady')));
    } else {
      c.append(el('div', 'rec-state', t('waitHost')));
    }
    const row = el('div', 'race-actions');
    row.append(button(t('addFriend'), 'rec-retry', onInvite), button(t('playSolo'), 'menu-back', onLeave));
    c.append(row);
  }

  function results(view, myId) {
    const { standings, hostGone, unconfirmed } = view.results;
    const c = card(t('raceOver'));
    if (hostGone || unconfirmed) c.append(el('div', 'rec-state', t(hostGone ? 'hostGone' : 'unconfirmed')));
    else c.append(el('div', 'res-record', standings.draw ? t('draw') : `${t('winner')}: ${nameOf(view, standings.winnerId)}`));
    const list = el('div', 'res-list');
    for (const r of standings.rows) {
      const row = el('div', 'rec-row' + (r.id === myId ? ' me' : ''));
      row.append(el('span', 'rec-rank', String(r.place)), avatar(view.lobby.info[r.id], r.id));
      row.append(el('span', 'rec-name', nameOf(view, r.id) + (r.disconnected ? ` · ${t('disconnected')}` : '')));
      row.append(el('span', 'rec-score', String(r.score)));
      list.append(row);
    }
    c.append(list);
    if (!hostGone && !unconfirmed) c.append(button(t('rematch'), 'res-replay', onRematch));
    c.append(button(t('leave'), 'menu-back', onLeave));
  }

  function spectating() {
    const c = card(t('lobbyTitle'));
    c.append(el('div', 'rec-state', t('spectating')), button(t('leave'), 'menu-back', onLeave));
  }

  function renderBar(view, myId, now) {
    if (!['countdown', 'racing', 'waiting'].includes(view.phase)) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.replaceChildren();
    const left = view.phase === 'countdown' ? view.endsAt - view.startAt : view.endsAt - now;
    bar.append(el('span', 'race-clock', fmtClock(left)));
    const ranked = view.roster
      .map(id => ({ id, score: view.scores[id] ?? 0 }))
      .sort((a, b) => b.score - a.score);
    for (const [i, r] of ranked.entries()) {
      const chip = el('span', 'race-chip' + (r.id === myId ? ' me' : ''));
      chip.append(el('b', '', `${i + 1}`), document.createTextNode(` ${nameOf(view, r.id).slice(0, 8)} ${r.score}`));
      bar.append(chip);
    }
    if (view.phase === 'waiting') bar.append(el('span', 'race-wait', t('waitOthers')));
  }

  return {
    render(view, { myId, now = Date.now() }) {
      renderBar(view, myId, now);
      const showCount = view.phase === 'countdown' ? Math.ceil((view.startAt - now) / 1000) : 0;
      const key = JSON.stringify([view.phase, view.round, view.lobby, view.isHost, view.canStart, view.results && view.results.standings.order, showCount]);
      if (key === lastKey) return;
      lastKey = key;
      if (view.phase === 'lobby') lobby(view, myId);
      else if (view.phase === 'results') results(view, myId);
      else if (view.phase === 'spectating') spectating();
      else if (view.phase === 'countdown') {
        root.hidden = false;
        root.replaceChildren(el('div', 'race-count', String(Math.max(1, showCount))));
      } else {
        root.hidden = true;
        root.replaceChildren();
      }
    },
    destroy() {
      root.hidden = true;
      root.replaceChildren();
      bar.hidden = true;
      bar.replaceChildren();
    },
  };
}
