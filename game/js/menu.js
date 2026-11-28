// ☰ menu overlay: race, records, how to play, scoring, theme. Opened only by the menu button —
// the game itself always starts instantly.
import { t } from './i18n.js';
import { el, renderRecordList } from './records.js';
import { THEME_PREFS } from './theme.js';
import { drawBlock } from './render.js';
import { SEASON_THEMES, drawAnimal, drawIce } from './art.js';
import { PERFECT_CLEAR_BONUS, linePoints, herdBonus } from './scoring.js';
import { SEASON_OFFSETS, YEAR_GROWTH } from './seasons.js';

const PAL = SEASON_THEMES[0].palette;

function picture(draw) {
  const c = document.createElement('canvas');
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  c.width = 96 * dpr; c.height = 64 * dpr;
  c.style.width = '96px'; c.style.height = '64px';
  c.className = 'menu-pic';
  c.setAttribute('aria-hidden', 'true');
  c.draggable = false;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  draw(ctx);
  return c;
}

const RULE_PICS = {
  rule1: ctx => {
    drawBlock(ctx, 6, 34, 20, PAL[3]); drawBlock(ctx, 26, 34, 20, PAL[3]); drawBlock(ctx, 26, 14, 20, PAL[3]);
    ctx.strokeStyle = '#8a6f58'; ctx.lineWidth = 3; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(52, 40); ctx.lineTo(80, 22); ctx.moveTo(80, 22); ctx.lineTo(70, 22); ctx.moveTo(80, 22); ctx.lineTo(78, 32); ctx.stroke();
  },
  rule2: ctx => {
    for (let i = 0; i < 6; i++) drawBlock(ctx, 2 + i * 15.5, 24, 15.5, PAL[i]);
    ctx.fillStyle = 'rgba(255,255,255,0.45)'; ctx.fillRect(2, 24, 93, 15.5);
  },
  rule3: ctx => {
    for (let i = 0; i < 3; i++) {
      drawBlock(ctx, 6 + i * 29, 18, 28, PAL[2]);
      drawAnimal(ctx, 'sheep', 10 + i * 29, 22, 20);
    }
  },
  rule4: ctx => {
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) if ((r + c) % 2 === 0) drawBlock(ctx, 4 + c * 14, 10 + r * 14, 14, PAL[(r + c) % 6]);
    for (const [r, c] of [[0, 0], [0, 1], [1, 0], [1, 1]]) drawBlock(ctx, 72 + c * 10, 18 + r * 10, 10, PAL[4]);
  },
  ruleIce: ctx => {
    drawBlock(ctx, 20, 14, 34, SEASON_THEMES[3].palette[0]); drawIce(ctx, 20, 14, 34);
    drawBlock(ctx, 58, 14, 34, SEASON_THEMES[3].palette[0]);
  },
};

function scoringRows() {
  const perHerd = herdBonus(Array(3).fill({ animal: 'sheep' })).points / 3;
  const perBigHerd = herdBonus(Array(5).fill({ animal: 'sheep' })).points / 5;
  return [
    ['scoreCell', '+1'],
    ['scoreLines', `10 · n² (1→${linePoints(1)}, 2→${linePoints(2)}, 3→${linePoints(3)})`],
    ['scoreCombo', '× (1 + 0.5 · (c − 1))'],
    ['scoreHerd', `+${perHerd} (5+ → +${perBigHerd})`],
    ['scorePerfect', `+${PERFECT_CLEAR_BONUS}`],
    ['scoreSeasons', `${SEASON_OFFSETS.slice(1).join(' / ')} · ×${YEAR_GROWTH}`],
  ];
}

export function openMenu(root, { platform, inUsions, themePref, localBest, onThemeChange, onRace, onClose }) {
  root.replaceChildren();
  root.hidden = false;
  const card = el('div', 'res-card menu-card');
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'true');
  card.setAttribute('aria-label', t('menu'));
  root.append(card);
  let pref = themePref;

  function close() {
    root.hidden = true;
    root.replaceChildren();
    onClose();
  }

  function button(label, cls, onClick) {
    const b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function page(titleKey, fill) {
    card.replaceChildren();
    const head = el('div', 'menu-head');
    head.append(button('‹ ' + t('back'), 'menu-back', showMain), el('h2', 'res-title', t(titleKey)));
    card.append(head);
    fill(card);
    platform.claimBack(showMain);
    card.querySelector('button')?.focus({ preventScroll: true });
  }

  function showMain() {
    card.replaceChildren();
    card.append(el('h2', 'res-title', t('menu')));
    const race = button('⚔ ' + t('menuRace'), 'menu-item', () => { close(); onRace(); });
    if (!inUsions) {
      race.disabled = true;
      race.append(el('span', 'menu-note', t('raceNeedsUsions')));
    }
    card.append(
      race,
      button('🏆 ' + t('menuRecords'), 'menu-item', showRecords),
      button('📖 ' + t('menuRules'), 'menu-item', showRules),
      button('⭐ ' + t('menuScoring'), 'menu-item', showScoring),
    );
    const theme = el('div', 'menu-theme');
    theme.setAttribute('role', 'radiogroup');
    theme.setAttribute('aria-label', t('menuTheme'));
    theme.append(el('span', 'menu-theme-label', '◐ ' + t('menuTheme')));
    const seg = el('div', 'res-tabs');
    for (const p of THEME_PREFS) {
      const key = 'theme' + p[0].toUpperCase() + p.slice(1);
      const b = button(t(key), 'res-tab', () => {
        pref = p;
        for (const other of seg.children) other.setAttribute('aria-checked', String(other === b));
        onThemeChange(p);
      });
      b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(p === pref));
      seg.append(b);
    }
    theme.append(seg);
    card.append(theme, button(t('menuContinue'), 'res-replay', close));
    platform.claimBack(close);
    card.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
  }

  function showRecords() {
    page('menuRecords', c => {
      if (inUsions) renderRecordList(c, { platform, showMe: true });
      else c.append(el('div', 'res-best', `${t('best')} ${localBest()}`));
    });
  }

  function showRules() {
    page('menuRules', c => {
      const list = el('ol', 'menu-rules');
      for (const key of ['rule1', 'rule2', 'rule3', 'rule4', 'ruleIce']) {
        const li = el('li', 'menu-rule');
        li.append(picture(RULE_PICS[key]), el('span', '', t(key)));
        list.append(li);
      }
      c.append(list);
    });
  }

  function showScoring() {
    page('menuScoring', c => {
      const table = el('table', 'menu-score');
      for (const [key, value] of scoringRows()) {
        const tr = el('tr');
        tr.append(el('td', '', t(key)), el('td', 'menu-score-v', value));
        table.append(tr);
      }
      c.append(table);
    });
  }

  showMain();
  return { close };
}
