// Score rules. Tunable constants live here.

export const PERFECT_CLEAR_BONUS = 300;
export const DRY_STREAK_RESET = 3;
const HERD_MIN = 3;
const HERD_BIG = 5;

export const placementPoints = cellCount => cellCount;
export const linePoints = n => 10 * n * n;
export const comboMultiplier = combo => 1 + 0.5 * (combo - 1);

export function herdBonus(removed) {
  const counts = new Map();
  for (const cell of removed) {
    if (cell && cell.animal) counts.set(cell.animal, (counts.get(cell.animal) || 0) + 1);
  }
  const herds = [];
  let points = 0;
  for (const [animal, count] of counts) {
    if (count < HERD_MIN) continue;
    herds.push({ animal, count });
    points += (count >= HERD_BIG ? 100 : 50) * count;
  }
  return { points, herds };
}
