// Race trays: tray n depends only on (seed, n), so every racer gets the same pieces and the same ice.
import { createRng } from '../rng.js';
import { makeTray } from '../generator.js';

export function raceSeason(n) {
  if (n < 3) return 0;
  if (n < 6) return 1;
  if (n < 9) return 2;
  return 3;
}

export function raceTray(seed, n) {
  const rng = createRng((seed ^ Math.imul(n + 1, 0x9e3779b1)) >>> 0);
  return makeTray(rng, { year: 0, season: raceSeason(n) }, null);
}
