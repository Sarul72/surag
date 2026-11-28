import { test } from 'node:test';
import assert from 'node:assert/strict';
import { setLang, t, getLang } from '../game/js/i18n.js';

test('mn default, en fallback, vars', () => {
  setLang('mn');
  assert.equal(t('playAgain'), 'Дахин тоглох');
  assert.equal(t('year', { n: 2 }), '2-р жил');
  assert.equal(t('seasonArrive', { season: t('season1') }), 'Зун ирлээ');
  setLang('en-US');
  assert.equal(getLang(), 'en');
  assert.equal(t('playAgain'), 'Play again');
  assert.equal(t('year', { n: 3 }), 'Year 3');
  setLang('fr');
  assert.equal(t('playAgain'), 'Дахин тоглох');
  setLang(undefined);
  assert.equal(getLang(), 'mn');
});

test('every key exists in both languages', async () => {
  const { STRINGS } = await import('../game/js/i18n.js');
  assert.deepEqual(Object.keys(STRINGS.en).sort(), Object.keys(STRINGS.mn).sort());
});
