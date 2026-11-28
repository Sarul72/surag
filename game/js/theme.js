// Light/dark preference: Auto follows the Usions host, then the phone; Light/Dark are explicit.

export const THEME_PREFS = ['auto', 'light', 'dark'];
export const THEME_KEY = 'surag.theme';

export function resolveTheme(pref, hostTheme, prefersDark) {
  if (pref === 'light' || pref === 'dark') return pref;
  if (hostTheme === 'light' || hostTheme === 'dark') return hostTheme;
  return prefersDark ? 'dark' : 'light';
}
