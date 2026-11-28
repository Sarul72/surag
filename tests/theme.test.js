import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveTheme } from '../game/js/theme.js';

test('explicit preference wins', () => {
  assert.equal(resolveTheme('light', 'dark', true), 'light');
  assert.equal(resolveTheme('dark', 'light', false), 'dark');
});

test('auto follows host, then system', () => {
  assert.equal(resolveTheme('auto', 'dark', false), 'dark');
  assert.equal(resolveTheme('auto', null, true), 'dark');
  assert.equal(resolveTheme('auto', null, false), 'light');
  assert.equal(resolveTheme('bogus', null, true), 'dark');
});
