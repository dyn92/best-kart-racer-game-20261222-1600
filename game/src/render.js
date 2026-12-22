// Rendering: sky and parallax hills, the pseudo-3D road, every kart,
// item box and coconut on it, then the HUD. Reads race state, draws one
// frame; particles for drift sparks and boost streaks live here.

import {
  SEGMENT_LENGTH, ROAD_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH, PLAYER_Z,
  DRAW_DISTANCE, FOG_DENSITY, TOTAL_LAPS, MAX_SPEED, ITEMS,
  paletteAt, clamp, lerp, formatTime,
} from './config.js';
import { drawKart, drawItemBox, drawCoconut, drawScenery } from './sprites.js';

const KART_ROAD_SHARE = 0.17;   // kart width as a share of the road half-width

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.skyOffset = 0;
    this.hillOffset = 0;
    this.particles = [];
    this.shake = 0;
  }

  resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth, h = window.innerHeight;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.w = this.canvas.width;
    this.h = this.canvas.height;
  }

  project(p, cameraX, cameraY, cameraZ) {
    p.camera.x = (p.world.x || 0) - cameraX;
    p.camera.y = p.world.y - cameraY;
    p.camera.z = p.world.z - cameraZ;
    p.screen.scale = CAMERA_DEPTH / Math.max(1, p.camera.z);
    p.screen.x = Math.round(this.w / 2 + p.screen.scale * p.camera.x * this.w / 2);
    p.screen.y = Math.round(this.h / 2 - p.screen.scale * p.camera.y * this.h / 2);
    p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * this.w / 2);
  }

  polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
    const ctx = this.ctx;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
    ctx.closePath(); ctx.fill();
  }

  draw(race, paint, dt, now, opts = {}) {
    const { ctx, w, h } = this;
    const p = race.player;
    // Camera sits PLAYER_Z behind the kart; road position is the camera's.
    const position = ((p.z - PLAYER_Z) % race.track.length + race.track.length) % race.track.length;
    const fraction = p.z / race.track.length;
    const pal = paletteAt(fraction);
    const speedPercent = p.speed / MAX_SPEED;

    // Parallax drift from the bend under the kart.
    const seg = race.playerSegment;
    this.skyOffset += seg.curve * speedPercent * dt * 14;
    this.hillOffset += seg.curve * speedPercent * dt * 34;
    this.shake = p.offroad && speedPercent > 0.2 ? Math.min(7, speedPercent * 8) : 0;
    const shakeX = this.shake ? (Math.random() - 0.5) * this.shake : 0;
    const shakeY = this.shake ? (Math.random() - 0.5) * this.shake : 0;

    ctx.save();
    ctx.translate(shakeX, shakeY);
    this.drawSky(pal, now);
    this.drawRoad(race, pal, position);
    this.drawActors(race, now);
    this.drawPlayerKart(race, paint, dt, now);
    this.updateParticles(dt);
    ctx.restore();

    if (race.time < p.boostUntil) this.drawSpeedLines(now);
    if (opts.hud !== false) this.drawHud(race, paint, now);
  }

  drawSky(pal, now) {
    const { ctx, w, h } = this;
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.62);
    grad.addColorStop(0, pal.sky[0]);
    grad.addColorStop(0.55, pal.sky[1]);
    grad.addColorStop(1, pal.sky[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Stars fade in for the Neon Quarter.
    if (pal.id === 'neon') {
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      for (let i = 0; i < 90; i++) {
        const sx = ((i * 173.3 - this.skyOffset * 0.4) % w + w) % w;
        const sy = (i * 97.7) % (h * 0.36);
        const tw = 0.5 + 0.5 * Math.sin(now * 2 + i);
        ctx.globalAlpha = 0.35 + tw * 0.6;
        ctx.fillRect(sx, sy, 2.2, 2.2);
      }
      ctx.globalAlpha = 1;
    }

    // Sun (or moon) with a soft halo, sliding against the bends.
    const sunX = w * 0.72 - (this.skyOffset % (w * 0.4));
    const sunY = h * pal.sunY;
    const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.24);
    halo.addColorStop(0, 'rgba(255,240,190,0.75)');
    halo.addColorStop(1, 'rgba(255,240,190,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - h * 0.24, sunY - h * 0.24, h * 0.48, h * 0.48);
    ctx.fillStyle = pal.sun;
    ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.045, 0, Math.PI * 2); ctx.fill();
    if (pal.id === 'neon') {
      ctx.fillStyle = pal.sky[0];
      ctx.beginPath(); ctx.arc(sunX + h * 0.022, sunY - h * 0.012, h * 0.04, 0, Math.PI * 2); ctx.fill();
    }

    // Clouds.
    ctx.fillStyle = pal.id === 'neon' ? 'rgba(90,70,160,0.35)' : 'rgba(255,255,255,0.75)';
    for (let i = 0; i < 7; i++) {
      const cx = (((i * 331 + now * 6 - this.skyOffset * 1.6) % (w + 360)) + w + 360) % (w + 360) - 180;
      const cy = h * (0.07 + (i % 3) * 0.055);
      const cw = w * (0.045 + (i % 4) * 0.011);
      ctx.beginPath();
      ctx.ellipse(cx, cy, cw, cw * 0.30, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + cw * 0.55, cy + cw * 0.08, cw * 0.7, cw * 0.24, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - cw * 0.55, cy + cw * 0.10, cw * 0.62, cw * 0.22, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Two hill ridges for depth.
    this.ridge(pal.far, h * 0.475, h * 0.115, this.skyOffset * 2.2, 0.9);
    this.ridge(pal.near, h * 0.51, h * 0.085, this.hillOffset * 2.6, 1.7);
  }

  ridge(color, baseY, amp, offset, freq) {
    const { ctx, w, h } = this;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, h * 0.62);
    for (let x = 0; x <= w; x += 24) {
      const t = (x + offset) / w * Math.PI * 2 * freq;
      const y = baseY - Math.abs(Math.sin(t)) * amp - Math.sin(t * 2.7) * amp * 0.3;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, h * 0.62);
    ctx.closePath();
    ctx.fill();
  }

  drawRoad(race, pal, position) {
    const { ctx, w, h } = this;
    const segments = race.track.segments;
    const total = segments.length;
    const base = race.track.segmentAt(position);
    const basePercent = (position % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerSeg = race.track.segmentAt(position + PLAYER_Z);
    const playerPercent = ((position + PLAYER_Z) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
    const playerY = lerp(playerSeg.p1.world.y, playerSeg.p2.world.y, playerPercent);
    let maxy = h;
    let x = 0;
    let dx = -(base.curve * basePercent);

    for (let n = 0; n < DRAW_DISTANCE; n++) {
      const seg = segments[(base.index + n) % total];
      seg.looped = seg.index < base.index;
      seg.fog = Math.pow(1 - Math.exp(-FOG_DENSITY * Math.pow(n / DRAW_DISTANCE, 2)), 1);
      seg.clip = maxy;
      const camZ = position - (seg.looped ? race.track.length : 0);
      this.project(seg.p1, race.player.offset * ROAD_WIDTH - x, CAMERA_HEIGHT + playerY, camZ);
      this.project(seg.p2, race.player.offset * ROAD_WIDTH - x - dx, CAMERA_HEIGHT + playerY, camZ);
      x += dx;
      dx += seg.curve;
      if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
      this.renderSegment(seg, pal);
      maxy = seg.p1.screen.y;
    }
    this.baseIndex = base.index;
  }

  renderSegment(seg, pal) {
    const { ctx, w } = this;
    const p1 = seg.p1.screen, p2 = seg.p2.screen;
    const r1 = p1.w / 7, r2 = p2.w / 7;
    const l1 = Math.min(p1.w / 36, 13), l2 = Math.min(p2.w / 36, 13);

    ctx.fillStyle = seg.alt ? pal.groundA : pal.groundB;
    ctx.fillRect(0, p2.y, w, p1.y - p2.y);
    this.polygon(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y,
      seg.alt ? pal.rumbleA : pal.rumbleB);
    this.polygon(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y,
      seg.alt ? pal.rumbleA : pal.rumbleB);
    this.polygon(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y,
      seg.alt ? pal.roadA : pal.roadB);

    // Start / finish checkerboard across the line.
    if (seg.index < 2) {
      const cols = 10;
      for (let c = 0; c < cols; c++) {
        const t1 = -1 + (c / cols) * 2, t2 = -1 + ((c + 1) / cols) * 2;
        this.polygon(p1.x + p1.w * t1, p1.y, p1.x + p1.w * t2, p1.y,
          p2.x + p2.w * t2, p2.y, p2.x + p2.w * t1, p2.y,
          (c + seg.index) % 2 ? '#17171c' : '#fffdf5');
      }
    } else if (seg.alt) {
      for (const laneX of [-1 / 3, 1 / 3]) {
        this.polygon(p1.x + p1.w * laneX - l1, p1.y, p1.x + p1.w * laneX + l1, p1.y,
          p2.x + p2.w * laneX + l2, p2.y, p2.x + p2.w * laneX - l2, p2.y, pal.lane);
      }
    }

    // Boost pad: glowing chevrons pointing up the road.
    if (seg.pad) {
      const o = seg.pad.offset;
      const pulse = 0.65 + 0.35 * Math.sin(performance.now() / 140 + seg.index);
      ctx.fillStyle = `rgba(0,245,212,${0.35 * pulse})`;
      this.polygon(p1.x + p1.w * (o - 0.30), p1.y, p1.x + p1.w * (o + 0.30), p1.y,
        p2.x + p2.w * (o + 0.30), p2.y, p2.x + p2.w * (o - 0.30), p2.y, ctx.fillStyle);
      ctx.fillStyle = `rgba(0,245,212,${0.9 * pulse})`;
      const midY = (p1.y + p2.y) / 2;
      const midX = (p1.x + p2.x) / 2 + ((p1.w + p2.w) / 2) * o;
      const cw = (p1.w + p2.w) / 2 * 0.22;
      const ch = Math.max(2, (p1.y - p2.y) * 0.42);
      ctx.beginPath();
      ctx.moveTo(midX - cw, midY + ch * 0.5);
      ctx.lineTo(midX, midY - ch * 0.5);
      ctx.lineTo(midX + cw, midY + ch * 0.5);
      ctx.lineTo(midX + cw * 0.55, midY + ch * 0.5);
      ctx.lineTo(midX, midY - ch * 0.05);
      ctx.lineTo(midX - cw * 0.55, midY + ch * 0.5);
      ctx.closePath(); ctx.fill();
    }

    if (seg.fog > 0.02) {
      ctx.globalAlpha = seg.fog * 0.92;
      ctx.fillStyle = pal.fog;
      ctx.fillRect(0, p2.y, w, p1.y - p2.y);
      ctx.globalAlpha = 1;
    }
  }

  // Everything standing on the road, far to near so nearer karts overlap.
  drawActors(race, now) {
    const { ctx, w, h } = this;
    const segments = race.track.segments;
    const total = segments.length;
    const baseIndex = this.baseIndex ?? 0;

    // Bucket rivals and hazards onto their segments for this frame.
    const bySegment = new Map();
    const bucket = (z, item) => {
      const seg = race.track.segmentAt(z);
      if (!bySegment.has(seg.index)) bySegment.set(seg.index, []);
      bySegment.get(seg.index).push(item);
    };
    race.rivals.forEach((r, i) => bucket(r.z, { kind: 'rival', rival: r, number: i + 1 }));
    for (const hz of race.hazards) bucket(hz.z, { kind: 'coconut', hazard: hz });

    for (let n = DRAW_DISTANCE - 1; n >= 0; n--) {
      const seg = segments[(baseIndex + n) % total];
      const scale = seg.p1.screen.scale;
      if (!scale || seg.p1.camera.z <= CAMERA_DEPTH) continue;
      const roadHalf = seg.p1.screen.w;
      const clipY = seg.clip;

      const place = (offset) => seg.p1.screen.x + scale * offset * ROAD_WIDTH * w / 2;

      for (const sprite of seg.sprites) {
        const destX = place(sprite.offset);
        const height = sprite.scale * scale * w * 500;
        if (height < 3 || destX < -height || destX > w + height) continue;
        ctx.save();
        ctx.beginPath(); ctx.rect(0, 0, w, clipY); ctx.clip();
        drawScenery(ctx, sprite.kind, destX, seg.p1.screen.y, height, now);
        ctx.restore();
      }
      for (const box of seg.boxes) {
        if (race.time < box.takenUntil) continue;
        const bw = roadHalf * 0.16;
        if (bw < 4) continue;
        drawItemBox(ctx, place(box.offset), seg.p1.screen.y - bw * 0.62, bw, now, box.spin);
      }
      const items = bySegment.get(seg.index) || [];
      for (const item of items) {
        if (item.kind === 'coconut') {
          const cw = roadHalf * 0.11;
          if (cw >= 3) drawCoconut(ctx, place(item.hazard.offset), seg.p1.screen.y, cw);
        } else {
          const r = item.rival;
          const kw = roadHalf * KART_ROAD_SHARE * 2;
          if (kw < 5) continue;
          const spinning = race.time < r.spinUntil;
          drawKart(ctx, r.racer, place(r.offset), seg.p1.screen.y, kw, {
            number: item.number,
            name: kw > 105 ? r.racer.name : null,
            boost: race.time < r.boostUntil ? 0.8 : 0,
            shield: race.time < r.shieldUntil,
            spin: spinning ? (race.time * 11) % (Math.PI * 2) : 0,
            tilt: clamp(-seg.curve * 0.012, -0.08, 0.08),
            bounce: Math.abs(Math.sin(now * 14 + item.number * 2)) * kw * 0.012 * (r.speed / MAX_SPEED),
          });
        }
      }
      void h;
    }
  }

  drawPlayerKart(race, paint, dt, now) {
    const { ctx, w, h } = this;
    const p = race.player;
    const speedPercent = p.speed / MAX_SPEED;
    const kw = Math.min(w * 0.27, h * 0.48);
    const x = w / 2 + p.steerVisual * w * 0.012;
    const y = h * 0.985;
    const spinning = race.time < p.spinUntil;
    const boost = race.time < p.boostUntil ? 1 : 0;

    // Drift sparks in the charge colour: white, then blue, then orange.
    if (p.drifting && speedPercent > 0.3) {
      const color = p.driftTier >= 2 ? '#ff8500' : p.driftTier >= 1 ? '#4cc9f0' : '#fff6e5';
      for (let i = 0; i < 3; i++) {
        this.particles.push({
          x: x - p.driftDir * kw * 0.36 + (Math.random() - 0.5) * kw * 0.2,
          y: y - kw * 0.06,
          vx: -p.driftDir * (60 + Math.random() * 160) - p.steerVisual * 40,
          vy: -(40 + Math.random() * 130),
          life: 0.4 + Math.random() * 0.3,
          color, size: 2 + Math.random() * 3.5,
        });
      }
    }
    if (p.offroad && speedPercent > 0.25) {
      for (let i = 0; i < 2; i++) {
        this.particles.push({
          x: x + (Math.random() - 0.5) * kw * 0.7, y: y - 4,
          vx: (Math.random() - 0.5) * 120, vy: -(60 + Math.random() * 140),
          life: 0.55, color: 'rgba(190,160,110,0.8)', size: 3 + Math.random() * 5,
        });
      }
    }

    drawKart(ctx, { ...paint, skin: '#8a5a3b' }, x, y, kw, {
      number: 8,
      tilt: p.steerVisual * 0.07 + (p.drifting ? p.driftDir * 0.16 : 0),
      boost,
      shield: race.time < p.shieldUntil,
      spin: spinning ? Math.sin(p.spinAngle) * 0.9 : 0,
      bounce: Math.abs(Math.sin(now * 16)) * kw * 0.014 * speedPercent,
    });
    void dt;
  }

  updateParticles(dt) {
    const ctx = this.ctx;
    this.particles = this.particles.filter((pt) => (pt.life -= dt) > 0);
    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 520 * dt;
      ctx.globalAlpha = Math.min(1, pt.life * 2.4);
      ctx.fillStyle = pt.color;
      ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  drawSpeedLines(now) {
    const { ctx, w, h } = this;
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + now * 0.7;
      const r1 = h * (0.42 + ((i * 37 + Math.floor(now * 9)) % 10) / 60);
      const r2 = r1 + h * 0.09;
      ctx.beginPath();
      ctx.moveTo(w / 2 + Math.cos(a) * r1 * 1.5, h / 2 + Math.sin(a) * r1);
      ctx.lineTo(w / 2 + Math.cos(a) * r2 * 1.5, h / 2 + Math.sin(a) * r2);
      ctx.stroke();
    }
  }

  panel(x, y, w, h, radius = 14) {
    const ctx = this.ctx;
    ctx.fillStyle = 'rgba(12,14,28,0.62)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, radius);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  text(str, x, y, size, color = '#fff', align = 'left', weight = 800) {
    const ctx = this.ctx;
    ctx.font = `${weight} ${size}px system-ui, 'Segoe UI', sans-serif`;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(str, x + 2, y + 2);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  drawHud(race, paint, now) {
    const { ctx, w, h } = this;
    const p = race.player;
    const u = Math.min(w, h) / 100;   // HUD unit

    // Position + lap, top left.
    this.panel(2.2 * u, 2.2 * u, 37 * u, 13.5 * u);
    this.text(`${race.position}`, 5 * u, 8.6 * u, 10.5 * u, '#ffd23f', 'left', 900);
    this.text('/ 8', 13.2 * u, 10.6 * u, 4.6 * u, '#cfd8dc');
    this.text(`LAP ${Math.min(p.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 20.5 * u, 6.2 * u, 4.8 * u, '#fff');
    this.text(race.playerSegment.zone.name, 20.5 * u, 11.4 * u, 3.4 * u, '#9be7c4');

    // Race clock, top centre.
    this.panel(w / 2 - 15 * u, 2.2 * u, 30 * u, 9.5 * u);
    this.text(formatTime(race.time), w / 2, 6.0 * u, 6.2 * u, '#fff', 'center', 900);
    this.text(race.bestLap ? `BEST ${formatTime(race.bestLap)}` : 'EMBER COAST GP',
      w / 2, 10.1 * u, 3.1 * u, '#ffd9a0', 'center');

    this.drawMinimap(race, w - 27 * u, 2.2 * u, 24.8 * u, 17 * u);

    // Speed + item, bottom right.
    const kmh = Math.round((p.speed / MAX_SPEED) * 148);
    this.panel(w - 30 * u, h - 17.5 * u, 27.8 * u, 15.3 * u);
    this.text(`${kmh}`, w - 10.8 * u, h - 11.6 * u, 9.5 * u,
      race.time < p.boostUntil ? '#00f5d4' : '#fff', 'center', 900);
    this.text('km/h', w - 10.8 * u, h - 5.2 * u, 3.4 * u, '#cfd8dc', 'center');
    // Item slot.
    const slotX = w - 27.6 * u, slotY = h - 15.1 * u, slot = 9.6 * u;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.beginPath(); ctx.roundRect(slotX, slotY, slot, slot, 10); ctx.fill();
    ctx.strokeStyle = p.item ? ITEMS[p.item].color : 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    if (p.item) {
      this.text(ITEMS[p.item].icon, slotX + slot / 2, slotY + slot / 2 - 1.4 * u, 6.4 * u, '#fff', 'center');
      this.text(ITEMS[p.item].label.split(' ')[0], slotX + slot / 2, slotY + slot - 1.7 * u, 2.5 * u, '#fff', 'center', 900);
    } else if (p.pendingItem) {
      const icons = ['🌶', '🫧', '🥥'];
      const icon = icons[Math.floor(now * 11) % 3];
      this.text(icon, slotX + slot / 2, slotY + slot / 2, 6.4 * u, '#fff', 'center');
    } else {
      this.text('—', slotX + slot / 2, slotY + slot / 2, 6 * u, 'rgba(255,255,255,0.5)', 'center');
    }

    // Drift charge meter, bottom left.
    this.panel(2.2 * u, h - 13.5 * u, 34 * u, 11.3 * u);
    this.text('DRIFT', 4.6 * u, h - 10.4 * u, 3.6 * u, '#cfd8dc');
    const meterX = 4.6 * u, meterW = 29 * u, meterY = h - 7.6 * u;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    ctx.beginPath(); ctx.roundRect(meterX, meterY, meterW, 3.2 * u, 6); ctx.fill();
    const charge = clamp(p.driftCharge / 2.2, 0, 1);
    if (charge > 0) {
      ctx.fillStyle = p.driftTier >= 2 ? '#ff8500' : p.driftTier >= 1 ? '#4cc9f0' : '#fff6e5';
      ctx.beginPath(); ctx.roundRect(meterX, meterY, meterW * charge, 3.2 * u, 6); ctx.fill();
    }
    this.text(p.drifting ? (p.driftTier >= 1 ? 'RELEASE FOR BOOST!' : 'CHARGING…')
      : 'SHIFT + steer to drift', 4.6 * u, h - 3.6 * u, 2.9 * u,
      p.driftTier >= 1 ? '#ffd23f' : 'rgba(255,255,255,0.65)');

    // Banner + countdown.
    if (race.countdown > 0) {
      const n = Math.ceil(race.countdown);
      const label = n > 3 ? 'READY' : String(n);
      const scale = 1 + (race.countdown % 1) * 0.25;
      this.text(label, w / 2, h * 0.34, 15 * u * scale, '#ffd23f', 'center', 900);
      this.text('Hold ↑ on the last beat for a launch boost', w / 2, h * 0.34 + 11 * u, 3.6 * u, '#fff', 'center');
    } else if (race.banner && race.time < race.banner.until) {
      const left = race.banner.until - race.time;
      ctx.globalAlpha = clamp(left / 0.4, 0, 1);
      this.text(race.banner.text, w / 2, h * 0.24, 8.6 * u, '#ffd23f', 'center', 900);
      if (race.banner.sub) this.text(race.banner.sub, w / 2, h * 0.24 + 7.5 * u, 4 * u, '#fff', 'center');
      ctx.globalAlpha = 1;
    }
    void paint;
  }

  drawMinimap(race, x, y, w, h) {
    const ctx = this.ctx;
    this.panel(x, y, w, h);
    const cx = x + w / 2, cy = y + h / 2;
    const rx = w * 0.38, ry = h * 0.36;
    // The loop, quartered by zone colour.
    const zoneColors = ['#e88ca0', '#57cc7a', '#f2a65a', '#f15bb5'];
    for (let q = 0; q < 4; q++) {
      ctx.strokeStyle = zoneColors[q];
      ctx.lineWidth = Math.max(3, h * 0.055);
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI / 2 + q * Math.PI / 2, -Math.PI / 2 + (q + 1) * Math.PI / 2);
      ctx.stroke();
    }
    const dot = (fraction, color, radius, ring) => {
      const a = -Math.PI / 2 + fraction * Math.PI * 2;
      const dx = cx + Math.cos(a) * rx, dy = cy + Math.sin(a) * ry;
      ctx.fillStyle = color;
      ctx.beginPath(); ctx.arc(dx, dy, radius, 0, Math.PI * 2); ctx.fill();
      if (ring) {
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(dx, dy, radius + 2.5, 0, Math.PI * 2); ctx.stroke();
      }
    };
    for (const r of race.rivals) dot((r.total / race.track.length) % 1, r.racer.body, h * 0.045, false);
    dot((race.player.total / race.track.length) % 1, '#ffffff', h * 0.06, true);
    // Start tick.
    ctx.fillStyle = '#fff';
    ctx.fillRect(cx - 1.5, cy - ry - h * 0.07, 3, h * 0.14);
  }
}
