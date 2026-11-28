// Short-lived visual feedback: particles, floating text, season banner, screen shake, tutorial hand.

const reduced = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function createEffects() {
  let particles = [];
  let pops = [];
  let banner = null;
  let shake = 0;
  let last = 0;

  function burst(x, y, color, n, speed) {
    if (reduced()) return;
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = speed * (0.4 + Math.random());
      particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - speed * 0.4, life: 1, size: 2 + Math.random() * 4, color });
    }
  }

  return {
    // cells: [[row, col]]; colors resolved by caller
    lineBurst(L, cells, colorOf) {
      for (const [r, c] of cells) {
        burst(L.boardX + (c + 0.5) * L.cell, L.boardY + (r + 0.5) * L.cell, colorOf(r, c), 6, L.cell * 4);
      }
      shake = Math.min(1, shake + 0.35);
    },
    pop(text, x, y, color, big = false) {
      pops.push({ text, x, y, color, life: 1, big });
    },
    banner(text, color) {
      banner = { text, color, life: 1 };
    },
    kick(amount = 0.6) {
      shake = Math.min(1, shake + amount);
    },
    offset() {
      if (!shake || reduced()) return [0, 0];
      return [(Math.random() - 0.5) * 8 * shake, (Math.random() - 0.5) * 8 * shake];
    },
    update(now) {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      for (const p of particles) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 900 * dt; p.life -= dt * 1.6;
      }
      particles = particles.filter(p => p.life > 0);
      for (const t of pops) { t.y -= 40 * dt; t.life -= dt * 0.9; }
      pops = pops.filter(t => t.life > 0);
      if (banner) { banner.life -= dt * 0.55; if (banner.life <= 0) banner = null; }
      shake = Math.max(0, shake - dt * 3);
    },
    draw(ctx, L) {
      for (const p of particles) {
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      ctx.globalAlpha = 1;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const t of pops) {
        const k = 1 + (1 - t.life) * 0.15;
        const size = Math.round((t.big ? 0.95 : 0.6) * L.cell * k);
        ctx.font = `900 ${size}px system-ui, sans-serif`;
        ctx.globalAlpha = Math.min(1, t.life * 2);
        ctx.lineWidth = Math.max(3, size * 0.14);
        ctx.strokeStyle = 'rgba(30,18,10,0.85)';
        ctx.strokeText(t.text, t.x, t.y);
        ctx.fillStyle = t.color;
        ctx.fillText(t.text, t.x, t.y);
      }
      ctx.globalAlpha = 1;
    },
    drawBanner(ctx, L) {
      if (banner) {
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const a = Math.min(1, banner.life * 3, (1 - banner.life) * 6 + 0.2);
        const h = L.cell * 1.6;
        const y = L.boardY + L.boardSize / 2 - h / 2;
        ctx.globalAlpha = a * 0.92;
        ctx.fillStyle = banner.color;
        ctx.fillRect(0, y, L.width, h);
        ctx.globalAlpha = a;
        ctx.font = `900 ${Math.round(L.cell * 0.8)}px system-ui, sans-serif`;
        ctx.lineWidth = Math.max(3, L.cell * 0.1);
        ctx.strokeStyle = 'rgba(30,18,10,0.8)';
        ctx.strokeText(banner.text, L.width / 2, y + h / 2);
        ctx.fillStyle = '#fffaf0';
        ctx.fillText(banner.text, L.width / 2, y + h / 2);
      }
      ctx.globalAlpha = 1;
    },
  };
}

// A hand that slides from the first tray slot to the board centre, looping, until the first move.
export function drawTutorialHand(ctx, L, now) {
  const t = (now % 1800) / 1800;
  const e = t < 0.75 ? t / 0.75 : 1;
  const ease = e * e * (3 - 2 * e);
  const sx = L.slotXs[0], sy = L.trayY + L.trayH / 2;
  const tx = L.boardX + L.boardSize / 2, ty = L.boardY + L.boardSize / 2 + L.cell;
  const x = sx + (tx - sx) * ease, y = sy + (ty - sy) * ease;
  const s = L.cell * 0.9;
  ctx.globalAlpha = t < 0.85 ? 0.9 : (1 - t) / 0.15 * 0.9;
  ctx.fillStyle = '#fffaf0';
  ctx.strokeStyle = 'rgba(30,18,10,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, s * 0.32, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.beginPath();
  ctx.roundRect(x - s * 0.1, y - s * 0.75, s * 0.2, s * 0.6, s * 0.1);
  ctx.fill(); ctx.stroke();
  ctx.globalAlpha = 1;
}
