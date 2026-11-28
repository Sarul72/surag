// Seeded RNG (mulberry32). State is a single uint32 so it can be saved and restored.

function makeRng(state) {
  let s = state >>> 0;
  const next = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int: n => Math.floor(next() * n),
    pick: arr => arr[Math.floor(next() * arr.length)],
    getState: () => s,
  };
}

export function createRng(seed) {
  return makeRng(seed);
}

export function restoreRng(state) {
  return makeRng(state);
}
