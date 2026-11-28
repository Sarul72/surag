// Piece set: every unique rotation is its own entry. Cells are [row, col], normalized to 0.

const BASE = [
  // size, id, cells, straight (straight pieces get h/v suffix)
  ['s', 'dot', [[0, 0]]],
  ['s', 'i2', [[0, 0], [0, 1]], true],
  ['s', 'i3', [[0, 0], [0, 1], [0, 2]], true],
  ['s', 'l3', [[0, 0], [1, 0], [1, 1]]],
  ['m', 'o2', [[0, 0], [0, 1], [1, 0], [1, 1]]],
  ['m', 'i4', [[0, 0], [0, 1], [0, 2], [0, 3]], true],
  ['m', 't4', [[0, 0], [0, 1], [0, 2], [1, 1]]],
  ['m', 'l4', [[0, 0], [1, 0], [2, 0], [2, 1]]],
  ['m', 'j4', [[0, 1], [1, 1], [2, 1], [2, 0]]],
  ['m', 's4', [[0, 1], [0, 2], [1, 0], [1, 1]]],
  ['m', 'z4', [[0, 0], [0, 1], [1, 1], [1, 2]]],
  ['l', 'i5', [[0, 0], [0, 1], [0, 2], [0, 3], [0, 4]], true],
  ['l', 'c3', [[0, 0], [1, 0], [2, 0], [2, 1], [2, 2]]],
  ['l', 'r23', [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2]], 'fixed'],
  ['l', 'r32', [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0], [2, 1]], 'fixed'],
  ['l', 'sq3', [[0, 0], [0, 1], [0, 2], [1, 0], [1, 1], [1, 2], [2, 0], [2, 1], [2, 2]]],
];

function normalize(cells) {
  const minR = Math.min(...cells.map(c => c[0]));
  const minC = Math.min(...cells.map(c => c[1]));
  return cells
    .map(([r, c]) => [r - minR, c - minC])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1]);
}

const keyOf = cells => cells.map(c => c.join(',')).join(';');
const rotate90 = cells => normalize(cells.map(([r, c]) => [c, -r]));

function build() {
  const out = [];
  const seen = new Set();
  const add = (id, cells, size) => {
    const key = keyOf(cells);
    if (seen.has(key)) return;
    seen.add(key);
    out.push({ id, cells, size });
  };
  for (const [size, id, raw, kind] of BASE) {
    const cells = normalize(raw);
    if (kind === 'fixed') { add(id, cells, size); continue; }
    if (kind === true) {
      add(id + 'h', cells, size);
      if (cells.length > 1) add(id + 'v', rotate90(cells), size);
      continue;
    }
    let cur = cells;
    const uniq = [];
    for (let i = 0; i < 4; i++) {
      if (!uniq.some(u => keyOf(u) === keyOf(cur))) uniq.push(cur);
      cur = rotate90(cur);
    }
    if (uniq.length === 1) add(id, uniq[0], size);
    else uniq.forEach((u, i) => add(`${id}_${i}`, u, size));
  }
  return out;
}

export const SHAPES = build();
const BY_ID = new Map(SHAPES.map(s => [s.id, s]));
export const shapeById = id => BY_ID.get(id);
