// Canvas renderer: pseudo-3D road projection, parallax district skies,
// vector-drawn karts and roadside props, particles, and every screen
// (menu, countdown, HUD, results) drawn in the same 1280x720 frame.

import {
  CAMERA_DEPTH, CAMERA_HEIGHT, DISTRICTS, DRAW_DISTANCE, ITEMS,
  PLAYER_Z, ROAD_HALF_WIDTH, RUMBLE, SEGMENT_LENGTH, TOTAL_LAPS, VIEW,
} from './config.js';
import { segmentAt } from './track.js';
import { positionOf, standings } from './karts.js';

const W = VIEW.width;
const H = VIEW.height;

function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = p.world.y - cameraY;
  p.camera.z = p.world.z - cameraZ;
  p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + (p.screen.scale * p.camera.x * W) / 2);
  p.screen.y = Math.round(H / 2 - (p.screen.scale * p.camera.y * H) / 2);
  p.screen.w = Math.round((p.screen.scale * ROAD_HALF_WIDTH * W) / 2);
}

function polygon(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function formatTime(seconds) {
  if (!isFinite(seconds)) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n] || 'th'}`;

// ---- sky and hills -------------------------------------------------------

function drawSky(ctx, race) {
  const district = DISTRICTS[segmentAt(race.track, race.player.dist + 4000).district];
  const grad = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  grad.addColorStop(0, district.skyTop);
  grad.addColorStop(0.55, district.skyMid);
  grad.addColorStop(1, district.skyLow);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const night = district.name.includes('Neon');
  const sunX = W * 0.78 - (race.skyOffset * 0.12 % W);
  const sunY = night ? H * 0.16 : H * 0.3;
  ctx.save();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = night ? '#f4f1de' : '#fff3c4';
  ctx.beginPath(); ctx.arc(((sunX % W) + W) % W, sunY, night ? 34 : 52, 0, Math.PI * 2); ctx.fill();
  if (night) {
    ctx.fillStyle = district.skyTop;
    ctx.beginPath(); ctx.arc(((sunX % W) + W) % W + 16, sunY - 8, 30, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    for (let i = 0; i < 90; i++) {
      const sx = (i * 173 + 41) % W;
      const sy = (i * 97 + 13) % Math.floor(H * 0.42);
      ctx.globalAlpha = 0.35 + ((i * 7) % 10) / 16;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
  ctx.restore();

  // Two parallax hill ridges scrolling with the curves.
  for (const [color, base, amp, speed] of [
    [district.hillFar, H * 0.52, 46, 0.35],
    [district.hillNear, H * 0.58, 34, 0.7],
  ]) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, H * 0.62);
    for (let x = 0; x <= W; x += 32) {
      const y = base - Math.abs(Math.sin((x + race.skyOffset * speed) * 0.004)) * amp
        - Math.sin((x + race.skyOffset * speed) * 0.011) * amp * 0.35;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H * 0.62);
    ctx.closePath(); ctx.fill();
  }
}

// ---- roadside props ------------------------------------------------------

function drawProp(ctx, kind, x, y, w, district) {
  const h = w * 1.9;
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'lantern') {
    ctx.fillStyle = '#4a3226';
    ctx.fillRect(-w * 0.05, -h, w * 0.1, h);
    ctx.fillRect(-w * 0.34, -h, w * 0.68, w * 0.08);
    const glow = ctx.createRadialGradient(0, -h * 0.82, 2, 0, -h * 0.82, w * 0.85);
    glow.addColorStop(0, 'rgba(255,214,120,0.85)');
    glow.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(0, -h * 0.82, w * 0.85, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffb703';
    roundRect(ctx, -w * 0.2, -h * 0.95, w * 0.4, h * 0.26, w * 0.12); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-w * 0.2, -h * 0.95, w * 0.4, h * 0.05);
    ctx.fillRect(-w * 0.2, -h * 0.74, w * 0.4, h * 0.05);
  } else if (kind === 'bamboo') {
    for (let i = -2; i <= 2; i++) {
      const bx = i * w * 0.22;
      const bh = h * (0.85 + ((i + 3) % 3) * 0.14);
      ctx.fillStyle = i % 2 ? '#3f9d4e' : '#57b25e';
      ctx.fillRect(bx - w * 0.06, -bh, w * 0.12, bh);
      ctx.fillStyle = '#2e7d3c';
      for (let s = 1; s < 5; s++) ctx.fillRect(bx - w * 0.06, -bh * s / 5, w * 0.12, w * 0.035);
      ctx.fillStyle = '#6fce73';
      ctx.beginPath();
      ctx.ellipse(bx + w * 0.18, -bh * 0.92, w * 0.3, w * 0.09, -0.5, 0, Math.PI * 2);
      ctx.ellipse(bx - w * 0.18, -bh * 0.8, w * 0.28, w * 0.08, 0.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (kind === 'cactus') {
    ctx.fillStyle = '#2e8b57';
    roundRect(ctx, -w * 0.14, -h * 0.8, w * 0.28, h * 0.8, w * 0.14); ctx.fill();
    roundRect(ctx, -w * 0.48, -h * 0.62, w * 0.2, h * 0.34, w * 0.1); ctx.fill();
    roundRect(ctx, w * 0.28, -h * 0.72, w * 0.2, h * 0.4, w * 0.1); ctx.fill();
    ctx.fillStyle = '#ff8fab';
    ctx.beginPath(); ctx.arc(0, -h * 0.84, w * 0.1, 0, Math.PI * 2); ctx.fill();
  } else if (kind === 'stall') {
    ctx.fillStyle = '#5e3a2a';
    ctx.fillRect(-w * 0.55, -h * 0.42, w * 1.1, h * 0.42);
    ctx.fillStyle = '#8a5a3b';
    ctx.fillRect(-w * 0.55, -h * 0.42, w * 1.1, h * 0.08);
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#ff4f9a' : '#ffd166';
      ctx.beginPath();
      ctx.moveTo(-w * 0.68 + i * w * 0.27, -h * 0.42);
      ctx.lineTo(-w * 0.55 + i * w * 0.27, -h * 0.78);
      ctx.lineTo(-w * 0.28 + i * w * 0.27, -h * 0.78);
      ctx.lineTo(-w * 0.41 + i * w * 0.27, -h * 0.42);
      ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffe9b8';
    for (let i = 0; i < 4; i++) ctx.beginPath(), ctx.arc(-w * 0.4 + i * w * 0.27, -h * 0.3, w * 0.07, 0, Math.PI * 2), ctx.fill();
  } else if (kind === 'mast') {
    ctx.fillStyle = '#4a3226';
    ctx.fillRect(-w * 0.04, -h * 1.15, w * 0.08, h * 1.15);
    ctx.fillStyle = '#f4ead2';
    ctx.beginPath();
    ctx.moveTo(w * 0.06, -h * 1.12); ctx.lineTo(w * 0.06, -h * 0.25); ctx.lineTo(w * 0.62, -h * 0.25);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c94f4f';
    ctx.beginPath();
    ctx.moveTo(-w * 0.06, -h * 1.05); ctx.lineTo(-w * 0.06, -h * 0.3); ctx.lineTo(-w * 0.45, -h * 0.3);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'sign') {
    ctx.fillStyle = '#4a3226';
    ctx.fillRect(-w * 0.05, -h * 0.7, w * 0.1, h * 0.7);
    ctx.fillStyle = '#ffd166';
    roundRect(ctx, -w * 0.5, -h * 0.95, w, h * 0.3, w * 0.06); ctx.fill();
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath();
    ctx.moveTo(-w * 0.3, -h * 0.86); ctx.lineTo(w * 0.18, -h * 0.86); ctx.lineTo(w * 0.18, -h * 0.93);
    ctx.lineTo(w * 0.42, -h * 0.8); ctx.lineTo(w * 0.18, -h * 0.67); ctx.lineTo(w * 0.18, -h * 0.74);
    ctx.lineTo(-w * 0.3, -h * 0.74);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'crate') {
    ctx.fillStyle = '#a9744f';
    ctx.fillRect(-w * 0.45, -w * 0.9, w * 0.9, w * 0.9);
    ctx.strokeStyle = '#7d5233'; ctx.lineWidth = Math.max(2, w * 0.06);
    ctx.strokeRect(-w * 0.45, -w * 0.9, w * 0.9, w * 0.9);
    ctx.beginPath();
    ctx.moveTo(-w * 0.45, -w * 0.9); ctx.lineTo(w * 0.45, 0);
    ctx.moveTo(w * 0.45, -w * 0.9); ctx.lineTo(-w * 0.45, 0);
    ctx.stroke();
    ctx.fillStyle = '#c98d5f';
    ctx.fillRect(-w * 0.3, -w * 1.45, w * 0.62, w * 0.58);
    ctx.strokeRect(-w * 0.3, -w * 1.45, w * 0.62, w * 0.58);
  } else if (kind === 'barrel') {
    ctx.fillStyle = '#8a5a3b';
    roundRect(ctx, -w * 0.34, -w * 0.95, w * 0.68, w * 0.95, w * 0.16); ctx.fill();
    ctx.fillStyle = '#5e3a2a';
    ctx.fillRect(-w * 0.34, -w * 0.78, w * 0.68, w * 0.09);
    ctx.fillRect(-w * 0.34, -w * 0.3, w * 0.68, w * 0.09);
  } else { // stone / rock
    ctx.fillStyle = district.name.includes('Ember') ? '#9c6644' : '#8d99ae';
    ctx.beginPath();
    ctx.moveTo(-w * 0.55, 0); ctx.lineTo(-w * 0.4, -w * 0.55); ctx.lineTo(-w * 0.05, -w * 0.85);
    ctx.lineTo(w * 0.42, -w * 0.6); ctx.lineTo(w * 0.58, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.moveTo(-w * 0.05, -w * 0.85); ctx.lineTo(w * 0.42, -w * 0.6); ctx.lineTo(w * 0.1, -w * 0.3);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

// ---- karts ---------------------------------------------------------------

export function drawKart(ctx, kart, x, y, w, race, isPlayerSprite = false) {
  const h = w * 0.78;
  const boosting = race.time < kart.boostUntil;
  const spinning = race.time < kart.spinUntil;
  ctx.save();
  ctx.translate(x, y);
  if (spinning) ctx.rotate(Math.sin((race.time - kart.spinUntil) * 14) * 0.5);
  else ctx.rotate(kart.steerVis * (isPlayerSprite ? 0.1 : 0.16));

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.52, h * 0.13, 0, 0, Math.PI * 2); ctx.fill();

  // boost flames
  if (boosting) {
    for (const side of [-1, 1]) {
      const flicker = 0.75 + Math.sin(race.time * 46 + side * 2) * 0.3;
      const flame = ctx.createLinearGradient(0, -h * 0.18, 0, h * 0.5 * flicker);
      flame.addColorStop(0, '#fff3c4');
      flame.addColorStop(0.4, '#ffb703');
      flame.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(side * w * 0.2 - w * 0.09, -h * 0.16);
      ctx.lineTo(side * w * 0.2 + w * 0.09, -h * 0.16);
      ctx.lineTo(side * w * 0.2, h * 0.52 * flicker);
      ctx.closePath(); ctx.fill();
    }
  }

  // rear wheels
  ctx.fillStyle = '#1d1d24';
  for (const side of [-1, 1]) {
    roundRect(ctx, side * w * 0.5 - w * 0.13, -h * 0.42, w * 0.26, h * 0.44, w * 0.08); ctx.fill();
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath(); ctx.arc(side * w * 0.5, -h * 0.2, w * 0.07, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#1d1d24';
  }
  // body
  ctx.fillStyle = kart.color;
  roundRect(ctx, -w * 0.44, -h * 0.62, w * 0.88, h * 0.5, w * 0.16); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  roundRect(ctx, -w * 0.44, -h * 0.62, w * 0.88, h * 0.16, w * 0.14); ctx.fill();
  // spoiler on two struts, clear of the driver's shoulders
  ctx.fillStyle = kart.accent;
  roundRect(ctx, -w * 0.5, -h * 0.8, w, h * 0.09, w * 0.04); ctx.fill();
  ctx.fillRect(-w * 0.32, -h * 0.72, w * 0.08, h * 0.14);
  ctx.fillRect(w * 0.24, -h * 0.72, w * 0.08, h * 0.14);
  // seat + driver, seen from behind: suit, then a full helmet with a stripe
  ctx.fillStyle = '#2b2d42';
  roundRect(ctx, -w * 0.24, -h * 0.98, w * 0.48, h * 0.42, w * 0.12); ctx.fill();
  ctx.fillStyle = kart.accent;
  roundRect(ctx, -w * 0.19, -h * 0.92, w * 0.38, h * 0.34, w * 0.1); ctx.fill(); // suit
  ctx.fillStyle = kart.color;
  ctx.beginPath(); ctx.arc(0, -h * 1.08, w * 0.19, 0, Math.PI * 2); ctx.fill(); // helmet
  ctx.fillStyle = kart.accent;
  ctx.fillRect(-w * 0.045, -h * 1.27, w * 0.09, h * 0.34); // centre stripe
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(-w * 0.08, -h * 1.16, w * 0.07, w * 0.04, -0.6, 0, Math.PI * 2); ctx.fill();
  // exhausts
  ctx.fillStyle = '#6c757d';
  ctx.fillRect(-w * 0.27, -h * 0.24, w * 0.14, h * 0.1);
  ctx.fillRect(w * 0.13, -h * 0.24, w * 0.14, h * 0.1);
  // kite overhead
  if (race.time < (kart.kiteUntil || 0)) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = Math.max(1, w * 0.015);
    ctx.beginPath(); ctx.moveTo(0, -h * 0.9); ctx.lineTo(w * 0.3, -h * 2.1); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(w * 0.3, -h * 2.45); ctx.lineTo(w * 0.62, -h * 2.05);
    ctx.lineTo(w * 0.3, -h * 1.72); ctx.lineTo(-w * 0.02, -h * 2.05);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(w * 0.3, -h * 2.45); ctx.lineTo(w * 0.62, -h * 2.05); ctx.lineTo(w * 0.3, -h * 2.05);
    ctx.closePath(); ctx.fill();
  }
  // bubble shield
  if (kart.shield) {
    ctx.strokeStyle = 'rgba(142,242,255,0.9)';
    ctx.fillStyle = 'rgba(142,242,255,0.16)';
    ctx.lineWidth = Math.max(2, w * 0.03);
    ctx.beginPath(); ctx.arc(0, -h * 0.62, w * 0.68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.beginPath(); ctx.ellipse(-w * 0.3, -h * 1.05, w * 0.14, w * 0.07, -0.6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  if (!isPlayerSprite && w > 46) {
    ctx.save();
    ctx.font = `bold ${Math.max(11, w * 0.16)}px "Trebuchet MS", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(10,12,24,0.55)';
    const label = kart.name;
    const tw = ctx.measureText(label).width + 12;
    roundRect(ctx, x - tw / 2, y - h * 1.62, tw, Math.max(16, w * 0.24), 6); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, x, y - h * 1.62 + Math.max(13, w * 0.18));
    ctx.restore();
  }
}

// ---- road ----------------------------------------------------------------

function renderSegment(ctx, seg, race) {
  const p1 = seg.p1.screen;
  const p2 = seg.p2.screen;
  const district = DISTRICTS[seg.district];
  const band = Math.floor(seg.index / RUMBLE) % 2 === 0;

  ctx.fillStyle = band ? district.groundA : district.groundB;
  ctx.fillRect(0, p2.y, W, p1.y - p2.y);

  if (seg.shortcut) {
    // the bamboo-grove dirt line hugging the inside shoulder
    polygon(ctx,
      p1.x + p1.w * 0.92, p1.y, p1.x + p1.w * 1.75, p1.y,
      p2.x + p2.w * 1.75, p2.y, p2.x + p2.w * 0.92, p2.y,
      band ? '#b08954' : '#a37c49');
  }

  const rumbleW1 = p1.w * 0.16;
  const rumbleW2 = p2.w * 0.16;
  polygon(ctx, p1.x - p1.w - rumbleW1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - rumbleW2, p2.y,
    band ? district.rumbleA : district.rumbleB);
  polygon(ctx, p1.x + p1.w + rumbleW1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + rumbleW2, p2.y,
    band ? district.rumbleA : district.rumbleB);
  polygon(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
    band ? district.roadA : district.roadB);

  // start/finish checker band
  if (seg.index < 2) {
    const cols = 8;
    for (let c = 0; c < cols; c++) {
      const t0 = -1 + (c / cols) * 2;
      const t1 = -1 + ((c + 1) / cols) * 2;
      polygon(ctx,
        p1.x + p1.w * t0, p1.y, p1.x + p1.w * t1, p1.y,
        p2.x + p2.w * t1, p2.y, p2.x + p2.w * t0, p2.y,
        (c + seg.index) % 2 ? '#14141c' : '#f4f1de');
    }
  } else if (band) {
    for (const laneX of [-0.34, 0.34]) {
      const lw1 = Math.max(1, p1.w * 0.022);
      const lw2 = Math.max(1, p2.w * 0.022);
      polygon(ctx,
        p1.x + p1.w * laneX - lw1, p1.y, p1.x + p1.w * laneX + lw1, p1.y,
        p2.x + p2.w * laneX + lw2, p2.y, p2.x + p2.w * laneX - lw2, p2.y,
        district.lane);
    }
  }

  // boost pads: glowing chevrons flat on the tarmac (not under the camera)
  for (const pad of seg.pads) {
    if (p1.w > W * 0.85) continue;
    const cx1 = p1.x + p1.w * pad.offset;
    const cx2 = p2.x + p2.w * pad.offset;
    const pw1 = p1.w * 0.3;
    const pw2 = p2.w * 0.3;
    const pulse = 0.65 + Math.sin(race.time * 7 + seg.index) * 0.3;
    ctx.fillStyle = `rgba(64,224,255,${pulse})`;
    ctx.beginPath();
    ctx.moveTo(cx1 - pw1, p1.y);
    ctx.lineTo(cx1, p1.y - (p1.y - p2.y) * 0.9);
    ctx.lineTo(cx1 + pw1, p1.y);
    ctx.lineTo(cx2 + pw2 * 0.6, p2.y);
    ctx.lineTo(cx2, p2.y - (p1.y - p2.y) * 0.4);
    ctx.lineTo(cx2 - pw2 * 0.6, p2.y);
    ctx.closePath(); ctx.fill();
  }

  if (seg.fog > 0.01) {
    ctx.fillStyle = district.fog;
    ctx.globalAlpha = seg.fog;
    ctx.fillRect(0, p2.y, W, p1.y - p2.y);
    ctx.globalAlpha = 1;
  }
}

function drawLanternBox(ctx, x, y, w, race, index) {
  const bob = Math.sin(race.time * 3.2 + index) * w * 0.08;
  ctx.save();
  ctx.translate(x, y - w * 0.85 + bob);
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, w * 1.15);
  glow.addColorStop(0, 'rgba(255,209,102,0.75)');
  glow.addColorStop(1, 'rgba(255,160,60,0)');
  ctx.fillStyle = glow;
  ctx.beginPath(); ctx.arc(0, 0, w * 1.15, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffb703';
  roundRect(ctx, -w * 0.42, -w * 0.5, w * 0.84, w, w * 0.3); ctx.fill();
  ctx.fillStyle = '#e63946';
  ctx.fillRect(-w * 0.42, -w * 0.5, w * 0.84, w * 0.14);
  ctx.fillRect(-w * 0.42, w * 0.36, w * 0.84, w * 0.14);
  ctx.fillStyle = '#7a2e1d';
  ctx.font = `bold ${w * 0.62}px "Trebuchet MS", sans-serif`;
  ctx.textAlign = 'center';
  ctx.fillText('?', 0, w * 0.24);
  ctx.restore();
}

function drawCoconut(ctx, x, y, w) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.4, w * 0.12, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#6f4a2f';
  ctx.beginPath(); ctx.arc(0, -w * 0.32, w * 0.36, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a3b';
  ctx.beginPath(); ctx.arc(-w * 0.1, -w * 0.44, w * 0.2, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3a2a1a';
  for (const dx of [-0.12, 0.1]) {
    ctx.beginPath(); ctx.arc(dx * w, -w * 0.52, w * 0.05, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

export function drawRace(ctx, race) {
  const track = race.track;
  const player = race.player;
  drawSky(ctx, race);

  // Render from the player's place on the loop, so the grid (dist < 0) and
  // the run past the finish (dist > laps) project exactly like mid-race.
  const renderDist = ((player.dist % track.trackLength) + track.trackLength) % track.trackLength;
  const baseSegment = segmentAt(track, renderDist);
  const basePercent = (renderDist % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSegment = segmentAt(track, renderDist + PLAYER_Z);
  const playerPercent = ((renderDist + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSegment.p1.world.y + (playerSegment.p2.world.y - playerSegment.p1.world.y) * playerPercent;

  let maxy = H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);

  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = track.segments[(baseSegment.index + n) % track.total];
    seg.looped = seg.index < baseSegment.index;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 2.4) * 0.82;
    seg.clip = maxy;
    const camZ = renderDist - PLAYER_Z - (seg.looped ? track.trackLength : 0);
    project(seg.p1, player.offset * ROAD_HALF_WIDTH - x, playerY + CAMERA_HEIGHT, camZ);
    project(seg.p2, player.offset * ROAD_HALF_WIDTH - x - dx, playerY + CAMERA_HEIGHT, camZ);
    x += dx;
    dx += seg.curve;
    seg.visible = !(seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy);
    if (!seg.visible) continue;
    renderSegment(ctx, seg, race);
    maxy = seg.p1.screen.y;
  }

  // Sprites and karts, far to near.
  for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
    const seg = track.segments[(baseSegment.index + n) % track.total];
    if (!seg.visible) continue;
    const scale = seg.p1.screen.scale;
    const clipH = seg.clip;

    for (const sprite of seg.sprites) {
      const sx = seg.p1.screen.x + (scale * sprite.offset * ROAD_HALF_WIDTH * W) / 2;
      const sw = (scale * ROAD_HALF_WIDTH * W) / 2 * 0.5 * sprite.scale;
      if (sw < 3) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, clipH); ctx.clip();
      drawProp(ctx, sprite.kind, sx, seg.p1.screen.y, sw, DISTRICTS[seg.district]);
      ctx.restore();
    }
    for (const lantern of seg.lanterns) {
      if (lantern.taken) continue;
      const sx = seg.p1.screen.x + (scale * lantern.offset * ROAD_HALF_WIDTH * W) / 2;
      const sw = (scale * ROAD_HALF_WIDTH * W) / 2 * 0.34;
      if (sw < 4 || sw > 150) continue;
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, clipH); ctx.clip();
      drawLanternBox(ctx, sx, seg.p1.screen.y, sw, race, seg.index);
      ctx.restore();
    }
    for (const hz of seg.hazards) {
      const sx = seg.p1.screen.x + (scale * hz.offset * ROAD_HALF_WIDTH * W) / 2;
      const sw = (scale * ROAD_HALF_WIDTH * W) / 2 * 0.3;
      if (sw < 3) continue;
      drawCoconut(ctx, sx, seg.p1.screen.y, sw);
    }
    for (const kart of seg.karts) {
      if (kart.isPlayer) continue;
      const percent = ((kart.dist % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH / SEGMENT_LENGTH;
      const kScale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * percent;
      const kx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * percent
        + (kScale * kart.offset * ROAD_HALF_WIDTH * W) / 2;
      const ky = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * percent;
      const kw = (kScale * ROAD_HALF_WIDTH * W) / 2 * 0.52;
      if (kw < 4 || kw > 360) continue; // beside the camera: the player sprite covers it
      ctx.save();
      ctx.beginPath(); ctx.rect(0, 0, W, clipH + kw); ctx.clip();
      drawKart(ctx, kart, kx, ky, kw, race);
      ctx.restore();
    }
  }

  // Particles (drift smoke, boost sparks, confetti).
  for (const p of race.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life / p.maxLife));
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;

  // The player's own kart, big at the bottom of the frame.
  const bounce = Math.sin(race.time * 22) * (player.speed > 400 ? 2.2 : 0.6);
  const driftSlide = player.driftDir * 46;
  const px = W / 2 + driftSlide + player.steerVis * 26;
  const py = H - 26 + bounce;
  drawKart(ctx, player, px, py, 250, race, true);
}

// ---- HUD and screens -----------------------------------------------------

function panel(ctx, x, y, w, h, alpha = 0.55) {
  ctx.fillStyle = `rgba(12,14,28,${alpha})`;
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
}

function minimapPoints(track) {
  if (track.minimap) return track.minimap;
  // A stylised circuit map: one point per segment around a wobbly oval,
  // the wobble following the smoothed curve so corners read as corners.
  const total = track.segments.length;
  const pts = [];
  let smooth = 0;
  for (let i = 0; i < total; i++) {
    smooth += (track.segments[i].curve - smooth) * 0.02;
    const angle = (i / total) * Math.PI * 2 - Math.PI / 2;
    const radius = 0.42 + Math.max(-0.13, Math.min(0.13, smooth * 0.028));
    pts.push([0.5 + Math.cos(angle) * radius, 0.5 + Math.sin(angle) * radius * 0.92]);
  }
  track.minimap = pts;
  return track.minimap;
}

// Item icons drawn as shapes, so they read in any font environment.
function drawItemIcon(ctx, item, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  if (item === 'chili') {
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(-s * 0.2, -s * 0.55);
    ctx.quadraticCurveTo(s * 0.75, -s * 0.1, s * 0.28, s * 0.85);
    ctx.quadraticCurveTo(s * 0.05, s * 0.35, -s * 0.45, s * 0.1);
    ctx.quadraticCurveTo(-s * 0.6, -s * 0.35, -s * 0.2, -s * 0.55);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#2e8b57'; ctx.lineWidth = s * 0.16; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-s * 0.2, -s * 0.55); ctx.quadraticCurveTo(-s * 0.05, -s * 0.95, s * 0.35, -s * 0.9); ctx.stroke();
  } else if (item === 'bubble') {
    ctx.strokeStyle = '#8ef2ff'; ctx.lineWidth = s * 0.12;
    ctx.fillStyle = 'rgba(142,242,255,0.2)';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.78, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.beginPath(); ctx.ellipse(-s * 0.3, -s * 0.34, s * 0.24, s * 0.12, -0.6, 0, Math.PI * 2); ctx.fill();
  } else if (item === 'coconut') {
    ctx.fillStyle = '#6f4a2f';
    ctx.beginPath(); ctx.arc(0, 0, s * 0.72, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#8a5a3b';
    ctx.beginPath(); ctx.arc(-s * 0.2, -s * 0.24, s * 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2a1a';
    for (const dx of [-0.24, 0.2]) {
      ctx.beginPath(); ctx.arc(dx * s, -s * 0.42, s * 0.1, 0, Math.PI * 2); ctx.fill();
    }
  } else { // kite
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.65, 0); ctx.lineTo(0, s * 0.9); ctx.lineTo(-s * 0.65, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.9); ctx.lineTo(s * 0.65, 0); ctx.lineTo(0, 0);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = s * 0.06;
    ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.quadraticCurveTo(s * 0.4, s * 1.25, s * 0.1, s * 1.5); ctx.stroke();
  }
  ctx.restore();
}

export function drawHud(ctx, race, ui) {
  const player = race.player;
  const place = positionOf(race.karts, player);

  panel(ctx, 22, 20, 244, 132);
  ctx.fillStyle = '#ffd166';
  ctx.font = '900 54px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(ordinal(place), 40, 82);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.fillText(`LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 42, 116);
  ctx.font = '600 15px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#c9d4ff';
  ctx.fillText(DISTRICTS[segmentAt(race.track, player.dist + 4000).district].name, 42, 140);

  panel(ctx, W - 248, 20, 226, 92);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 34px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(formatTime(race.time), W - 42, 62);
  ctx.font = '600 16px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#c9d4ff';
  ctx.fillText(`BEST ${formatTime(player.bestLap)}`, W - 42, 90);

  // speedometer
  const kmh = Math.round(player.speed * 0.0115);
  panel(ctx, W - 248, H - 128, 226, 104);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 46px "Trebuchet MS", sans-serif';
  ctx.fillText(String(kmh), W - 96, H - 62);
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#c9d4ff';
  ctx.fillText('km/h', W - 42, H - 62);
  const ratio = Math.min(1, player.speed / (11800 * 1.45));
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, W - 228, H - 48, 186, 12, 6); ctx.fill();
  ctx.fillStyle = ratio > 0.82 ? '#ff5964' : '#ffd166';
  roundRect(ctx, W - 228, H - 48, 186 * ratio, 12, 6); ctx.fill();

  // held item slot
  panel(ctx, 22, H - 128, 150, 104);
  ctx.textAlign = 'center';
  if (player.item) {
    const item = ITEMS[player.item];
    drawItemIcon(ctx, player.item, 97, H - 82, 30);
    ctx.fillStyle = item.color;
    ctx.font = '900 16px "Trebuchet MS", sans-serif';
    ctx.fillText(item.label, 97, H - 38);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.font = '900 15px "Trebuchet MS", sans-serif';
    ctx.fillText('NO ITEM', 97, H - 72);
    ctx.font = '600 13px "Trebuchet MS", sans-serif';
    ctx.fillText('grab a lantern', 97, H - 50);
  }
  if (player.shield) {
    ctx.fillStyle = '#8ef2ff';
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.fillText('SHIELD UP', 97, H - 140);
  }

  // drift charge meter
  if (player.driftDir !== 0 || player.driftCharge > 0) {
    const charge = Math.min(1, player.driftCharge / 1.35);
    ctx.fillStyle = 'rgba(12,14,28,0.55)';
    roundRect(ctx, W / 2 - 130, H - 168, 260, 20, 10); ctx.fill();
    ctx.fillStyle = charge >= 1 ? '#ff5964' : charge > 0.48 ? '#ffb703' : '#8ef2ff';
    roundRect(ctx, W / 2 - 126, H - 164, 252 * charge, 12, 6); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 14px "Trebuchet MS", sans-serif';
    ctx.fillText(charge >= 1 ? 'DRIFT BOOST MAX!' : 'DRIFTING…', W / 2, H - 178);
  }

  // minimap with every kart as a dot
  const pts = minimapPoints(race.track);
  panel(ctx, 22, 164, 168, 168, 0.42);
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  pts.forEach(([mx, my], i) => {
    const px = 38 + mx * 136;
    const py = 180 + my * 136;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.closePath(); ctx.stroke();
  for (const kart of race.karts) {
    const seg = segmentAt(race.track, kart.dist);
    const [mx, my] = pts[seg.index];
    ctx.fillStyle = kart.isPlayer ? '#ffffff' : kart.color;
    ctx.beginPath();
    ctx.arc(38 + mx * 136, 180 + my * 136, kart.isPlayer ? 5.5 : 4, 0, Math.PI * 2);
    ctx.fill();
    if (kart.isPlayer) {
      ctx.strokeStyle = '#e63946'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(38 + mx * 136, 180 + my * 136, 8, 0, Math.PI * 2); ctx.stroke();
    }
  }

  // live standings ticker
  panel(ctx, W - 196, 126, 174, 196, 0.42);
  ctx.textAlign = 'left';
  standings(race.karts).forEach((kart, i) => {
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#e8ecff';
    ctx.font = `${kart.isPlayer ? '900' : '700'} 16px "Trebuchet MS", sans-serif`;
    ctx.fillText(`${i + 1}. ${kart.name}`, W - 178, 156 + i * 23);
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(W - 46, 150 + i * 23, 6, 0, Math.PI * 2); ctx.fill();
  });

  if (ui.message && race.time < ui.messageUntil) {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = '900 58px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(12,14,28,0.75)';
    ctx.strokeText(ui.message, W / 2, 190);
    ctx.fillStyle = '#ffd166';
    ctx.fillText(ui.message, W / 2, 190);
    ctx.restore();
  }
}

export function drawCountdown(ctx, race, ui) {
  const remain = ui.countdownUntil - race.wallTime;
  const label = remain > 0.25 ? String(Math.ceil(remain)) : 'GO!';
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 150px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(12,14,28,0.8)';
  ctx.strokeText(label, W / 2, H * 0.42);
  ctx.fillStyle = label === 'GO!' ? '#6fce73' : '#ffd166';
  ctx.fillText(label, W / 2, H * 0.42);
  ctx.restore();
}

export function drawMenu(ctx, race, ui) {
  drawRace(ctx, race);
  ctx.fillStyle = 'rgba(10,12,26,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';

  ctx.font = '900 92px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 12;
  ctx.strokeStyle = 'rgba(12,14,28,0.85)';
  ctx.strokeText('LANTERN BAY', W / 2, 128);
  ctx.fillStyle = '#ffd166';
  ctx.fillText('LANTERN BAY', W / 2, 128);
  ctx.font = '900 64px "Trebuchet MS", sans-serif';
  ctx.strokeText('KART CUP', W / 2, 196);
  ctx.fillStyle = '#ff8fab';
  ctx.fillText('KART CUP', W / 2, 196);
  ctx.font = '700 21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#e8ecff';
  ctx.fillText('8 karts · 3 laps · 4 districts · drift for boost, lanterns hold the items', W / 2, 234);

  panel(ctx, W / 2 - 330, 268, 660, 252, 0.62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Trebuchet MS", sans-serif';
  ctx.fillText('PAINT  ← →', W / 2, 306);
  ui.paints.forEach((paint, i) => {
    const px = W / 2 - 245 + i * 70;
    ctx.fillStyle = paint;
    ctx.beginPath(); ctx.arc(px, 348, 24, 0, Math.PI * 2); ctx.fill();
    if (i === ui.paintIdx) {
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(px, 348, 30, 0, Math.PI * 2); ctx.stroke();
    }
  });
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Trebuchet MS", sans-serif';
  ctx.fillText('RIVALS  ↑ ↓', W / 2, 414);
  ui.difficulties.forEach((diff, i) => {
    const px = W / 2 - 190 + i * 190;
    if (i === ui.diffIdx) {
      ctx.fillStyle = '#ffd166';
      roundRect(ctx, px - 82, 432, 164, 44, 12); ctx.fill();
      ctx.fillStyle = '#2b2d42';
    } else ctx.fillStyle = '#c9d4ff';
    ctx.font = '900 22px "Trebuchet MS", sans-serif';
    ctx.fillText(diff.name, px, 462);
  });

  const pulse = 0.75 + Math.sin(race.wallTime * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#6fce73';
  ctx.font = '900 38px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO RACE', W / 2, 578);
  ctx.restore();
  ctx.fillStyle = '#c9d4ff';
  ctx.font = '600 18px "Trebuchet MS", sans-serif';
  ctx.fillText('↑/W accelerate · ↓/S brake · ←→/AD or mouse steer · SHIFT/Space drift · E/click item · P pause · M mute', W / 2, 622);
  ctx.fillText('Tip: the dirt line through Bamboo Grove is a shortcut — narrow, blind, and fast.', W / 2, 652);
}

export function drawResults(ctx, race, ui) {
  drawRace(ctx, race);
  ctx.fillStyle = 'rgba(10,12,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  const order = standings(race.karts);
  const place = positionOf(race.karts, race.player);
  ctx.textAlign = 'center';
  ctx.font = '900 76px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(12,14,28,0.85)';
  const headline = place === 1 ? '🏆 YOU WIN THE CUP!' : `FINISHED ${ordinal(place).toUpperCase()}`;
  ctx.strokeText(headline, W / 2, 118);
  ctx.fillStyle = place === 1 ? '#ffd166' : '#e8ecff';
  ctx.fillText(headline, W / 2, 118);

  panel(ctx, W / 2 - 320, 152, 640, 396, 0.84);
  order.forEach((kart, i) => {
    const y = 206 + i * 44;
    ctx.fillStyle = kart.color;
    ctx.beginPath(); ctx.arc(W / 2 - 258, y - 8, 13, 0, Math.PI * 2); ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : '#ffffff';
    ctx.font = `${kart.isPlayer ? '900' : '700'} 26px "Trebuchet MS", sans-serif`;
    ctx.fillText(`${i + 1}.  ${kart.name}`, W / 2 - 228, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#c9d4ff';
    ctx.font = '700 22px "Trebuchet MS", sans-serif';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `lap ${Math.min(kart.lap, TOTAL_LAPS)}`, W / 2 + 272, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#c9d4ff';
  ctx.font = '600 19px "Trebuchet MS", sans-serif';
  ctx.fillText(`Your best lap ${formatTime(race.player.bestLap)} · ${ui.difficultyName} rivals`, W / 2, 584);
  const pulse = 0.75 + Math.sin(race.wallTime * 4) * 0.25;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#6fce73';
  ctx.font = '900 32px "Trebuchet MS", sans-serif';
  ctx.fillText('PRESS ENTER TO RACE AGAIN', W / 2, 640);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(10,12,26,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 72px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', W / 2, H / 2 - 10);
  ctx.font = '600 22px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#c9d4ff';
  ctx.fillText('P or Esc to resume · R to restart the race', W / 2, H / 2 + 42);
}
