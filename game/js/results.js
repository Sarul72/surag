// Game-over screen: score, best, Friends/Everyone records (inside Usions), and a big Play again button.
import { t } from './i18n.js';
import { el, renderRecordList } from './records.js';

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

  if (platform.inUsions()) renderRecordList(card, { platform, submission });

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
