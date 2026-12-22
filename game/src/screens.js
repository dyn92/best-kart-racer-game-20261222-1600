// Menu, pause and results screens, drawn over the live race scene so the
// grid of karts is always the backdrop. Button geometry is exported so
// main.js can route mouse clicks to the same rectangles.

import { PLAYER_PAINTS, DIFFICULTIES, formatTime } from './config.js';
import { drawKart } from './sprites.js';

export function menuLayout(w, h) {
  const u = Math.min(w, h) / 100;
  const swatches = PLAYER_PAINTS.map((_, i) => ({
    x: w / 2 - 26 * u + i * 11.2 * u, y: h * 0.565, w: 9.6 * u, h: 9.6 * u, index: i,
  }));
  const difficulties = DIFFICULTIES.map((_, i) => ({
    x: w / 2 - 33 * u + i * 22.6 * u, y: h * 0.705, w: 20.6 * u, h: 10.5 * u, index: i,
  }));
  const start = { x: w / 2 - 21 * u, y: h * 0.845, w: 42 * u, h: 11 * u };
  return { u, swatches, difficulties, start };
}

const inside = (pt, r) => pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
export { inside as pointInRect };

function shade(ctx, w, h, alpha) {
  ctx.fillStyle = `rgba(8,10,24,${alpha})`;
  ctx.fillRect(0, 0, w, h);
}

export function drawMenu(renderer, state, now) {
  const { ctx, w, h } = renderer;
  const { u, swatches, difficulties, start } = menuLayout(w, h);
  shade(ctx, w, h, 0.42);
  renderer.panel(w / 2 - 52 * u, h * 0.485, 104 * u, h * 0.475, 20);

  // Title with a warm gradient and a chequered underline.
  const grad = ctx.createLinearGradient(0, h * 0.06, 0, h * 0.30);
  grad.addColorStop(0, '#ffe66d');
  grad.addColorStop(0.55, '#ffb703');
  grad.addColorStop(1, '#fb8500');
  ctx.font = `900 ${13.5 * u}px system-ui, 'Segoe UI', sans-serif`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(60,20,0,0.85)';
  ctx.fillText('EMBER COAST', w / 2 + 4, h * 0.145 + 5);
  ctx.fillStyle = grad;
  ctx.fillText('EMBER COAST', w / 2, h * 0.145);
  renderer.text('G R A N D   P R I X', w / 2, h * 0.245, 6.4 * u, '#ffffff', 'center', 900);
  const stripW = 62 * u, cell = stripW / 16;
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = i % 2 ? '#17171c' : '#fffdf5';
    ctx.fillRect(w / 2 - stripW / 2 + i * cell, h * 0.295, cell, 2.6 * u);
    ctx.fillStyle = i % 2 ? '#fffdf5' : '#17171c';
    ctx.fillRect(w / 2 - stripW / 2 + i * cell, h * 0.295 + 2.6 * u, cell, 2.6 * u);
  }
  renderer.text('8 karts · 3 laps · 4 coastlines · drift, boost, and mind the coconuts',
    w / 2, h * 0.375, 3.9 * u, '#ffe9c9', 'center', 700);

  // Paint picker with a live preview kart.
  renderer.text('YOUR KART  (← →)', w / 2, h * 0.525, 3.6 * u, '#cfd8dc', 'center', 800);
  const paint = PLAYER_PAINTS[state.paintIndex];
  drawKart(ctx, { ...paint, skin: '#8a5a3b' }, w / 2 - 40 * u, h * 0.665, 21 * u, {
    number: 8, bounce: Math.abs(Math.sin(now * 5)) * u * 0.7,
  });
  renderer.text(paint.label, w / 2 - 40 * u, h * 0.70, 3.6 * u, '#ffd23f', 'center', 900);
  swatches.forEach((r, i) => {
    ctx.fillStyle = PLAYER_PAINTS[i].body;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.fillStyle = PLAYER_PAINTS[i].trim;
    ctx.beginPath(); ctx.roundRect(r.x, r.y + r.h * 0.62, r.w, r.h * 0.38, 8); ctx.fill();
    ctx.strokeStyle = i === state.paintIndex ? '#ffffff' : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = i === state.paintIndex ? 4 : 1.5;
    ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 10); ctx.stroke();
  });

  // Difficulty cards.
  difficulties.forEach((r, i) => {
    const d = DIFFICULTIES[i];
    renderer.panel(r.x, r.y, r.w, r.h, 12);
    if (i === state.difficultyIndex) {
      ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.roundRect(r.x, r.y, r.w, r.h, 12); ctx.stroke();
    }
    renderer.text(d.label, r.x + r.w / 2, r.y + 3.6 * u, 4.6 * u,
      i === state.difficultyIndex ? '#ffd23f' : '#ffffff', 'center', 900);
    renderer.text(d.blurb, r.x + r.w / 2, r.y + 7.8 * u, 2.9 * u, '#cfd8dc', 'center', 600);
  });
  renderer.text('press 1 · 2 · 3', w / 2, h * 0.688, 2.9 * u, 'rgba(255,255,255,0.6)', 'center', 600);

  // Start button, gently pulsing.
  const pulse = 1 + Math.sin(now * 4) * 0.015;
  ctx.save();
  ctx.translate(w / 2, start.y + start.h / 2);
  ctx.scale(pulse, pulse);
  ctx.translate(-w / 2, -(start.y + start.h / 2));
  const bg = ctx.createLinearGradient(0, start.y, 0, start.y + start.h);
  bg.addColorStop(0, '#2dc653'); bg.addColorStop(1, '#1b7a43');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.roundRect(start.x, start.y, start.w, start.h, 16); ctx.fill();
  ctx.strokeStyle = '#d8f3dc'; ctx.lineWidth = 2.5; ctx.stroke();
  renderer.text('🏁  START RACE  (Enter)', w / 2, start.y + start.h / 2, 5.6 * u, '#ffffff', 'center', 900);
  ctx.restore();

  renderer.text('↑ accelerate · ↓ brake · ←→ steer · SHIFT drift · E use item · mouse steers, click uses item · P pause · M mute',
    w / 2, h * 0.982, 3.1 * u, 'rgba(255,255,255,0.85)', 'center', 600);
}

export function drawPause(renderer) {
  const { ctx, w, h } = renderer;
  const u = Math.min(w, h) / 100;
  shade(ctx, w, h, 0.55);
  renderer.text('PAUSED', w / 2, h * 0.40, 11 * u, '#ffd23f', 'center', 900);
  renderer.text('P or Esc — back to the race', w / 2, h * 0.52, 4.2 * u, '#ffffff', 'center');
  renderer.text('R — restart race      Q — quit to menu      M — mute', w / 2, h * 0.60, 4.2 * u, '#cfd8dc', 'center');
}

export function drawResults(renderer, race, paint, now) {
  const { ctx, w, h } = renderer;
  const u = Math.min(w, h) / 100;
  shade(ctx, w, h, 0.45);
  const rows = race.standings();
  const place = rows.findIndex((r) => r.isPlayer) + 1;
  const headline = place === 1 ? '🏆 CHAMPION OF THE COAST!'
    : place === 2 ? '🥈 SECOND — SO CLOSE!'
    : place === 3 ? '🥉 PODIUM FINISH!'
    : `FINISHED ${place}${place === 4 ? 'TH' : 'TH'} — THE COAST REMEMBERS`;
  renderer.text(headline, w / 2, h * 0.13, 7.6 * u, '#ffd23f', 'center', 900);
  renderer.text(`Your time ${formatTime(race.finishTime)} · best lap ${formatTime(race.bestLap)} · ${race.difficulty.label}`,
    w / 2, h * 0.205, 4.1 * u, '#ffffff', 'center', 700);

  // Confetti for a podium.
  if (place <= 3) {
    const colors = ['#ffd23f', '#ef476f', '#4cc9f0', '#2dc653', '#f15bb5'];
    for (let i = 0; i < 70; i++) {
      const cx = ((i * 197.3) % w);
      const cy = ((i * 131.7 + now * (60 + (i % 5) * 26)) % (h * 0.75));
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(now * 3 + i);
      ctx.fillStyle = colors[i % colors.length];
      ctx.fillRect(-4, -2.5, 8, 5);
      ctx.restore();
    }
  }

  const tableW = 74 * u, tableX = w / 2 - tableW / 2;
  const rowH = 7.6 * u, tableY = h * 0.26;
  renderer.panel(tableX, tableY, tableW, rowH * rows.length + 3 * u, 16);
  rows.forEach((row, i) => {
    const y = tableY + 1.5 * u + rowH * i + rowH / 2;
    if (row.isPlayer) {
      ctx.fillStyle = 'rgba(255,210,63,0.20)';
      ctx.beginPath(); ctx.roundRect(tableX + 1.5 * u, y - rowH / 2 + 0.6 * u, tableW - 3 * u, rowH - 1.2 * u, 10); ctx.fill();
    }
    const medal = ['🥇', '🥈', '🥉'][i] || `${i + 1}.`;
    renderer.text(medal, tableX + 7 * u, y, 4.6 * u, '#ffffff', 'center', 900);
    const rowPaint = row.isPlayer ? paint : row.racer;
    ctx.fillStyle = rowPaint.body;
    ctx.beginPath(); ctx.roundRect(tableX + 12 * u, y - 2.3 * u, 6.5 * u, 4.6 * u, 6); ctx.fill();
    ctx.fillStyle = rowPaint.trim;
    ctx.fillRect(tableX + 12 * u, y + 0.8 * u, 6.5 * u, 1.5 * u);
    renderer.text(row.name, tableX + 21 * u, y, 4.8 * u,
      row.isPlayer ? '#ffd23f' : '#ffffff', 'left', 900);
    const gap = row.finishTime != null
      ? formatTime(row.finishTime)
      : `+${Math.max(0, Math.round((rows[0].total - row.total) / 900))}m back`;
    renderer.text(gap, tableX + tableW - 4 * u, y, 4.4 * u, '#cfd8dc', 'right', 700);
  });

  renderer.text('Enter — race again      Q — back to menu', w / 2, h * 0.945, 4.4 * u, '#ffffff', 'center', 800);
}
