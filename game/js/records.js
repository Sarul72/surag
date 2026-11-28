// Records list shared by the results screen and the menu: Friends / Everyone tabs, profile buttons,
// loading / empty / error states, and optionally "my best · rank" on top.
import { t } from './i18n.js';

export function el(tag, cls, text) {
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

export function renderRecordList(container, { platform, submission, showMe = false }) {
  let tab = 'friends';
  let boards = null;
  const meLine = showMe ? el('div', 'rec-me') : null;
  const tabs = el('div', 'res-tabs');
  tabs.setAttribute('role', 'tablist');
  const list = el('div', 'res-list');
  list.setAttribute('aria-live', 'polite');

  function renderList() {
    list.replaceChildren();
    if (boards === 'loading') { list.append(el('div', 'rec-state', t('loading'))); return; }
    const rows = boards && boards[tab];
    if (!boards || rows === null) {
      const box = el('div', 'rec-state', t('loadError'));
      const retry = el('button', 'rec-retry', t('retry'));
      retry.type = 'button';
      retry.addEventListener('click', refresh);
      box.append(retry);
      list.append(box);
      return;
    }
    const others = rows.filter(r => !r.is_me);
    if (tab === 'friends' && others.length === 0) list.append(el('div', 'rec-state', t('emptyFriends')));
    for (const entry of rows) list.append(recordRow(entry, platform));
  }

  async function refresh() {
    boards = 'loading';
    renderList();
    try { await submission; } catch { /* submission failures are retried later */ }
    if (meLine) {
      const me = await platform.serverRank();
      meLine.textContent = me ? `${t('myBest')}: ${me.score} · ${t('rankN', { n: me.rank })}` : '';
      meLine.hidden = !me;
    }
    boards = await platform.boards();
    renderList();
  }

  for (const key of ['friends', 'global']) {
    const b = el('button', 'res-tab', t(key));
    b.type = 'button';
    b.setAttribute('role', 'tab');
    b.setAttribute('aria-selected', String(key === 'friends'));
    b.addEventListener('click', () => {
      tab = key === 'global' ? 'top' : 'friends';
      for (const other of tabs.children) other.setAttribute('aria-selected', String(other === b));
      if (boards && boards !== 'loading') renderList();
    });
    tabs.append(b);
  }

  if (meLine) container.append(meLine);
  container.append(tabs, list);
  refresh();
  return { refresh };
}
