// Deals the 3-piece tray. Difficulty, animals and winter ice are tuned by the constants below.
import { SHAPES } from './pieces.js';
import { fitsAnywhere } from './board.js';

export const ANIMALS = ['sheep', 'goat', 'horse', 'cow', 'camel'];
export const PALETTE_SIZE = 6;

const BASE_WEIGHTS = { s: 5, m: 4, l: 2 };
const EARLY_ANIMAL_TYPES = 3;
const EARLY_ANIMAL_CHANCE = 0.5;
const LATE_ANIMAL_CHANCE = 0.6;
const LATE_ANIMAL_TRIES = 2;
const WINTER_ICE_CHANCE = 0.3;
const FIT_ATTEMPTS = 20;

const BY_SIZE = { s: [], m: [], l: [] };
for (const shape of SHAPES) BY_SIZE[shape.size].push(shape);

function sizeWeights(year) {
  return { s: Math.max(2, BASE_WEIGHTS.s - year), m: BASE_WEIGHTS.m, l: BASE_WEIGHTS.l + year };
}

function pickSize(rng, weights) {
  const total = weights.s + weights.m + weights.l;
  let x = rng.next() * total;
  for (const size of ['s', 'm', 'l']) {
    x -= weights[size];
    if (x < 0) return size;
  }
  return 'l';
}

function makePiece(rng, { year, season }) {
  const shape = rng.pick(BY_SIZE[pickSize(rng, sizeWeights(year))]);
  const tokens = shape.cells.map(() => ({ animal: null, ice: false }));
  const types = year === 0 ? ANIMALS.slice(0, EARLY_ANIMAL_TYPES) : ANIMALS;
  const tries = year === 0 ? 1 : LATE_ANIMAL_TRIES;
  const chance = year === 0 ? EARLY_ANIMAL_CHANCE : LATE_ANIMAL_CHANCE;
  for (let i = 0; i < tries; i++) {
    if (rng.next() >= chance) continue;
    const free = tokens.map((t, k) => (t.animal ? -1 : k)).filter(k => k >= 0);
    if (!free.length) break;
    tokens[rng.pick(free)].animal = rng.pick(types);
  }
  if (season === 3) {
    for (const t of tokens) if (rng.next() < WINTER_ICE_CHANCE) t.ice = true;
  }
  return { shapeId: shape.id, cells: shape.cells, color: rng.int(PALETTE_SIZE), tokens };
}

export function makeTray(rng, ctx, board) {
  let tray = null;
  for (let attempt = 0; attempt < FIT_ATTEMPTS; attempt++) {
    tray = [makePiece(rng, ctx), makePiece(rng, ctx), makePiece(rng, ctx)];
    if (!board || tray.some(p => fitsAnywhere(board, p.cells))) return tray;
  }
  return tray;
}
