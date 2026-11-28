// Seasons cycle by score: 0 spring, 1 summer, 2 autumn, 3 winter. Each "year" is longer than the last.

export const SEASON_OFFSETS = [0, 400, 1000, 1800];
export const YEAR_SPAN = 2800;
export const YEAR_GROWTH = 1.6;

export function seasonAt(score) {
  let year = 0;
  let start = 0;
  for (;;) {
    const scale = Math.pow(YEAR_GROWTH, year);
    const span = Math.round(YEAR_SPAN * scale);
    if (score < start + span) {
      let season = 0;
      for (let i = SEASON_OFFSETS.length - 1; i >= 0; i--) {
        if (score >= start + Math.round(SEASON_OFFSETS[i] * scale)) { season = i; break; }
      }
      return { year, season };
    }
    start += span;
    year++;
  }
}
