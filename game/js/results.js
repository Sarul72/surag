// Game-over screen: score, best, Friends/Everyone records (inside Usions), and a big Play again button.
import { t } from './i18n.js';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function recordRow(entry, platform) {
  const isMe = !!entry.is_me;
  const row = el(isMe ? 'div' : 'button', 'rec-row' + (isMe ? ' me' : ''));
  if (!isMe) {
    row.type = 'button';
    row.setAttribute('aria-label', `${entry.rank}. ${entry.name || '—'}, ${entry.score}`);
    row.addEventListener('click', () => platform.openProfile(entry.user_id));
  }
  row.append(el('span', 'rec-rank', String(entry.rank ?? '')));
  if (entry.avatar) {
    const img = el('img', 'rec-avatar');
    img.src = entry.avatar;
    img.alt = entry.name || '';
    img.draggable = false;
    row.append(img);
  } else {
    row.append(el('span', 'rec-avatar rec-avatar-empty', (entry.name || '?').slice(0, 1)));
  }
  row.append(el('span', 'rec-name', entry.name || '—'));
  row.append(el('span', 'rec-score', String(entry.score)));
  return row;
}

export function showResults(root, { score, best, isRecord, platform, onReplay, submission }) {
  root.replaceChildren();
  root.hidden = false;
  const card = el('div', 'res-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-labelledby', 'res-title');

  const title = el('h2', 'res-title', t('gameOver'));
  title.id = 'res-title';
  const scoreEl = el('div', 'res-score', String(score));
  let bestEl = isRecord ? el('div', 'res-record', t('newRecord')) : el('div', 'res-best', `${t('best')} ${best}`);
  card.append(title, scoreEl, bestEl);
  // Once Usions answers, its record decides the line (a new device has no local best).
  Promise.resolve(submission).then(result => {
    if (!result || typeof result.isRecord !== 'boolean' || !bestEl.isConnected) return;
    const next = result.isRecord ? el('div', 'res-record', t('newRecord')) : el('div', 'res-best', `${t('best')} ${result.best}`);
    bestEl.replaceWith(next);
    bestEl = next;
  }, () => {});

  let tab = 'friends';
  let boards = null;
  let list = null;
  let tabs = null;

  function renderList() {
    list.replaceChildren();
    if (boards === 'loading') { list.append(el('div', 'rec-state', t('loading'))); return; }
    const rows = boards && boards[tab];
    if (!boards || rows === null) {
      const box = el('div', 'rec-state', t('loadError'));
      const retry = el('button', 'rec-retry', t('retry'));
      retry.type = 'button';
      retry.addEventListener('click', loadBoards);
      box.append(retry);
      list.append(box);
      return;
    }
    const others = rows.filter(r => !r.is_me);
    if (tab === 'friends' && others.length === 0) list.append(el('div', 'rec-state', t('emptyFriends')));
    for (const entry of rows) list.append(recordRow(entry, platform));
  }

  async function loadBoards() {
    boards = 'loading';
    renderList();
    try { await submission; } catch { /* submission failures are retried later */ }
    boards = await platform.boards();
    renderList();
  }

  if (platform.inUsions()) {
    tabs = el('div', 'res-tabs');
    tabs.setAttribute('role', 'tablist');
    for (const key of ['friends', 'global']) {
      const b = el('button', 'res-tab', t(key));
      b.type = 'button';
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', String(key === tab));
      b.addEventListener('click', () => {
        tab = key === 'global' ? 'top' : 'friends';
        for (const other of tabs.children) other.setAttribute('aria-selected', String(other === b));
        if (boards && boards !== 'loading') renderList();
      });
      tabs.append(b);
    }
    list = el('div', 'res-list');
    list.setAttribute('aria-live', 'polite');
    card.append(tabs, list);
    loadBoards();
  }

  const replay = el('button', 'res-replay', t('playAgain'));
  replay.type = 'button';
  replay.addEventListener('click', () => onReplay());
  card.append(replay);
  root.append(card);
  requestAnimationFrame(() => replay.focus({ preventScroll: true }));

  return {
    close() {
      root.hidden = true;
      root.replaceChildren();
    },
  };
}
