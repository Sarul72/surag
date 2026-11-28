// Visual language: season palettes, the five animals and the khan-bugeivch (meander) frame.

export const SEASON_THEMES = [
  { name: 'spring', sky: ['#cfe8c4', '#f4efd9'], board: '#3d2b20', accent: '#8bc34a',
    palette: ['#e4572e', '#f3a712', '#43a047', '#1e88e5', '#8e44ad', '#ec6f9b'] },
  { name: 'summer', sky: ['#9fd3f0', '#f7f0d2'], board: '#3a2a1f', accent: '#fbc02d',
    palette: ['#e53935', '#fdd835', '#2e7d32', '#1565c0', '#6a1b9a', '#ff7043'] },
  { name: 'autumn', sky: ['#f3c98b', '#f6ead6'], board: '#3b261b', accent: '#e67e22',
    palette: ['#c0392b', '#e67e22', '#d4a017', '#795548', '#8e3b46', '#5d8a3a'] },
  { name: 'winter', sky: ['#cfe3f3', '#eef4f8'], board: '#2b2f3a', accent: '#81d4fa',
    palette: ['#3949ab', '#00897b', '#5e35b1', '#e53935', '#1e88e5', '#f4511e'] },
];

// ---- animals: drawn once per size into an offscreen canvas, light glyph with dark outline ----

const glyphCache = new Map();

function sheep(g) {
  g.beginPath();
  for (const [x, y, r] of [[9, 11, 4.2], [13, 9.5, 4.4], [17, 11, 4], [11, 14.5, 4], [15.5, 14.5, 4]]) {
    g.moveTo(x + r, y);
    g.arc(x, y, r, 0, Math.PI * 2);
  }
  g.fill(); g.stroke();
  g.beginPath(); g.ellipse(5.5, 12, 2.6, 3.4, -0.3, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(10, 18); g.lineTo(10, 21.5); g.moveTo(15, 18); g.lineTo(15, 21.5); g.stroke();
}

function goat(g) {
  g.beginPath(); g.roundRect(7, 10, 11, 6.5, 3); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(5.5, 8.5, 2.4, 3.2, 0.5, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(5.5, 5.8); g.quadraticCurveTo(7.5, 1.8, 10, 3.6); g.stroke();
  g.beginPath(); g.moveTo(4.2, 11); g.lineTo(3.6, 14); g.lineTo(5.4, 11.6); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(9, 16.5); g.lineTo(9, 21); g.moveTo(16, 16.5); g.lineTo(16, 21); g.stroke();
  g.beginPath(); g.moveTo(18, 11); g.lineTo(20, 9); g.stroke();
}

function horse(g) {
  g.beginPath();
  g.moveTo(7, 21); g.lineTo(8.5, 13); g.lineTo(6.5, 9.5); g.lineTo(3.5, 10.5); g.lineTo(2.8, 8.4);
  g.lineTo(8.5, 3.2); g.lineTo(10.5, 2.4); g.lineTo(12, 4); g.quadraticCurveTo(17, 7, 17.5, 13);
  g.lineTo(18.5, 21); g.closePath(); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(11, 4.5); g.quadraticCurveTo(15.5, 6.5, 16.5, 12);
  g.lineWidth *= 1.8; g.stroke(); g.lineWidth /= 1.8;
}

function cow(g) {
  g.beginPath(); g.ellipse(12, 13, 6, 7, 0, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.moveTo(6.8, 9); g.quadraticCurveTo(2.5, 8, 3.2, 4.2);
  g.moveTo(17.2, 9); g.quadraticCurveTo(21.5, 8, 20.8, 4.2); g.stroke();
  g.beginPath(); g.ellipse(12, 17.2, 4, 2.6, 0, 0, Math.PI * 2); g.stroke();
  g.beginPath(); g.ellipse(4.6, 11.5, 2, 1.2, -0.4, 0, Math.PI * 2); g.fill(); g.stroke();
  g.beginPath(); g.ellipse(19.4, 11.5, 2, 1.2, 0.4, 0, Math.PI * 2); g.fill(); g.stroke();
}

function camel(g) {
  g.beginPath();
  g.moveTo(4, 7); g.lineTo(6.5, 6); g.lineTo(7.5, 12);
  g.quadraticCurveTo(9.5, 5, 12, 11); g.quadraticCurveTo(14.5, 5, 17, 11);
  g.quadraticCurveTo(20, 11.5, 20, 15); g.lineTo(8, 15.5); g.lineTo(5.5, 9); g.lineTo(3.2, 9); g.closePath();
  g.fill(); g.stroke();
  g.beginPath(); g.moveTo(9, 15.5); g.lineTo(9, 21.5); g.moveTo(12, 15.5); g.lineTo(12, 21.5);
  g.moveTo(16, 15.3); g.lineTo(16, 21.5); g.moveTo(19, 15); g.lineTo(19, 21.5); g.stroke();
}

const ANIMAL_DRAW = { sheep, goat, horse, cow, camel };

function makeCanvas(size) {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(size, size);
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  return c;
}

function glyph(animal, size) {
  const key = animal + ':' + size;
  let c = glyphCache.get(key);
  if (c) return c;
  c = makeCanvas(size);
  const g = c.getContext('2d');
  g.scale(size / 24, size / 24);
  g.lineJoin = 'round';
  g.lineCap = 'round';
  g.fillStyle = '#fffaf0';
  g.strokeStyle = 'rgba(40,24,14,0.85)';
  g.lineWidth = 1.4;
  (ANIMAL_DRAW[animal] || sheep)(g);
  glyphCache.set(key, c);
  return c;
}

export function drawAnimal(ctx, animal, x, y, size) {
  const px = Math.max(8, Math.round(size));
  ctx.drawImage(glyph(animal, px * 2), x, y, px, px);
}

// ---- ice overlay ----
export function drawIce(ctx, x, y, size, alpha = 1) {
  const p = size * 0.08;
  ctx.globalAlpha = 0.6 * alpha;
  ctx.fillStyle = '#e3f4ff';
  ctx.fillRect(x + p, y + p, size - 2 * p, size - 2 * p);
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(255,255,255,0.95)';
  ctx.lineWidth = Math.max(1, size * 0.04);
  ctx.beginPath();
  ctx.moveTo(x + size * 0.2, y + size * 0.3);
  ctx.lineTo(x + size * 0.45, y + size * 0.48);
  ctx.lineTo(x + size * 0.4, y + size * 0.72);
  ctx.moveTo(x + size * 0.45, y + size * 0.48);
  ctx.lineTo(x + size * 0.78, y + size * 0.38);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

// ---- khan bugeivch meander frame ----
function meanderUnit(ctx, x, y, u, horizontal, flip) {
  const pts = [[0, 1], [0, 0], [1, 0], [1, 0.75], [0.35, 0.75], [0.35, 0.35], [0.65, 0.35]];
  ctx.beginPath();
  pts.forEach(([a, b], i) => {
    const py = flip ? 1 - b : b;
    const X = horizontal ? x + a * u : x + py * u;
    const Y = horizontal ? y + py * u : y + a * u;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  });
  ctx.stroke();
}

// Meander band drawn inside the `band`-wide frame that surrounds the inner rect (x, y, w, h).
export function drawOrnament(ctx, x, y, w, h, band, color) {
  const u = Math.max(4, band * 0.58);
  const step = u * 1.25;
  const inset = (band - u) / 2;
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1, u * 0.16);
  ctx.lineCap = 'square';
  const nH = Math.floor(w / step);
  const nV = Math.floor(h / step);
  const offH = (w - nH * step) / 2 + (step - u) / 2;
  const offV = (h - nV * step) / 2 + (step - u) / 2;
  for (let i = 0; i < nH; i++) {
    meanderUnit(ctx, x + offH + i * step, y - band + inset, u, true, false);
    meanderUnit(ctx, x + offH + i * step, y + h + inset, u, true, true);
  }
  for (let i = 0; i < nV; i++) {
    meanderUnit(ctx, x - band + inset, y + offV + i * step, u, false, false);
    meanderUnit(ctx, x + w + inset, y + offV + i * step, u, false, true);
  }
  ctx.fillStyle = color;
  const k = band / 2;
  for (const [cx, cy] of [[x - k, y - k], [x + w + k, y - k], [x - k, y + h + k], [x + w + k, y + h + k]]) {
    ctx.beginPath();
    ctx.arc(cx, cy, u * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---- background: season sky + soft steppe hills ----
export function drawBackground(ctx, L, theme, dark) {
  const g = ctx.createLinearGradient(0, 0, 0, L.height);
  g.addColorStop(0, theme.sky[0]);
  g.addColorStop(1, theme.sky[1]);
  ctx.globalAlpha = dark ? 0.14 : 0.75;
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, L.width, L.height);
  ctx.globalAlpha = dark ? 0.14 : 0.3;
  ctx.fillStyle = theme.accent;
  const base = L.height * 0.92;
  ctx.beginPath();
  ctx.moveTo(0, L.height);
  ctx.lineTo(0, base);
  ctx.quadraticCurveTo(L.width * 0.25, base - L.height * 0.06, L.width * 0.5, base - L.height * 0.01);
  ctx.quadraticCurveTo(L.width * 0.78, base + L.height * 0.04, L.width, base - L.height * 0.05);
  ctx.lineTo(L.width, L.height);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = 1;
}
