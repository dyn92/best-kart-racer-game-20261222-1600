// Lantern Bay Kart Cup — game loop and screen flow: menu, countdown, race,
// pause and results. Also carries the deterministic ?shot= staging used to
// take the entry screenshots from the game's own code in headless Chrome.

import { DIFFICULTIES, ITEMS, PAINTS, TOTAL_LAPS } from './config.js';
import { buildTrack, makeRng, segmentAt } from './track.js';
import { collideKarts, createKarts, refreshLanterns, updateKart, useItem } from './karts.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  drawCountdown, drawHud, drawMenu, drawPaused, drawRace, drawResults,
} from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const audio = createAudio();
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 20261222);

const ui = {
  state: 'menu',           // menu | countdown | race | paused | results
  paintIdx: 0,
  diffIdx: 1,
  paints: PAINTS,
  difficulties: DIFFICULTIES,
  difficultyName: DIFFICULTIES[1].name,
  countdownUntil: 0,
  lastCount: 4,
  message: '',
  messageUntil: 0,
};

function newRace() {
  const track = buildTrack(seed);
  const difficulty = DIFFICULTIES[ui.diffIdx];
  const karts = createKarts(PAINTS[ui.paintIdx], difficulty);
  return {
    track,
    karts,
    player: karts[0],
    difficulty,
    rng: makeRng(seed ^ 0x9e3779b9),
    time: 0,
    wallTime: 0,
    skyOffset: 0,
    particles: [],
    events: [],
    finishedAt: 0,
  };
}

let race = newRace();

function say(message, seconds = 2.2) {
  ui.message = message;
  ui.messageUntil = race.time + seconds;
}

function startCountdown() {
  race = newRace();
  ui.state = 'countdown';
  ui.countdownUntil = race.wallTime + 3.2;
  ui.lastCount = 4;
  ui.difficultyName = DIFFICULTIES[ui.diffIdx].name;
}

function spawnParticles(x, y, count, color, spread = 130, life = 0.7, size = 7) {
  for (let i = 0; i < count; i++) {
    race.particles.push({
      x: x + (race.rng() - 0.5) * 90,
      y: y + (race.rng() - 0.5) * 24,
      vx: (race.rng() - 0.5) * spread,
      vy: -race.rng() * 90,
      life: life * (0.6 + race.rng() * 0.7),
      maxLife: life,
      size: size * (0.6 + race.rng() * 0.8),
      color,
    });
  }
}

function handleEvents() {
  for (const ev of race.events) {
    const mine = ev.kart && ev.kart.isPlayer;
    if (ev.type === 'item' && mine) { audio.pickup(); say(`${ITEMS[ev.item].label}!`, 1.6); }
    else if (ev.type === 'use' && mine) {
      if (ev.item === 'chili' || ev.item === 'kite') audio.boost();
      else audio.click();
    } else if (ev.type === 'driftBoost' && mine) {
      audio.boost();
      spawnParticles(640, 660, ev.tier === 2 ? 34 : 20, ev.tier === 2 ? '#ff5964' : '#ffb703');
    } else if (ev.type === 'pad' && mine) audio.pad();
    else if (ev.type === 'spin') {
      if (mine) { audio.spin(); say('SPUN OUT!', 1.5); }
      spawnParticles(640, 640, 16, '#e8ecff');
    } else if (ev.type === 'shieldPop' && mine) { audio.shieldPop(); say('BUBBLE SAVED YOU!', 1.6); }
    else if (ev.type === 'lap' && mine) {
      audio.lap();
      if (ev.lap === TOTAL_LAPS) say('FINAL LAP!', 2.4);
      else if (ev.lap > 1 && ev.lap <= TOTAL_LAPS) say(`LAP ${ev.lap}!`, 2);
    } else if (ev.type === 'finish' && mine) {
      audio.fanfare();
      race.finishedAt = race.time;
      spawnParticles(640, 300, 90, '#ffd166', 420, 1.6, 8);
      spawnParticles(400, 260, 50, '#ff8fab', 360, 1.5, 7);
      spawnParticles(880, 260, 50, '#8ef2ff', 360, 1.5, 7);
    }
  }
  race.events.length = 0;
}

function assignKartsToSegments() {
  for (const seg of race.track.segments) seg.karts.length = 0;
  for (const kart of race.karts) segmentAt(race.track, kart.dist).karts.push(kart);
}

function stepRace(dt, drive) {
  race.time += dt;
  for (const kart of race.karts) updateKart(race, kart, drive, dt);
  collideKarts(race);
  refreshLanterns(race);
  handleEvents();

  const player = race.player;
  const seg = segmentAt(race.track, player.dist);
  race.skyOffset += seg.curve * (player.speed / 11800) * dt * 260;

  // drift smoke and boost sparks from the player's kart
  if (player.driftDir !== 0 && player.speed > 3000) {
    spawnParticles(640 + player.driftDir * 70, 688, 2, 'rgba(240,240,245,0.85)', 60, 0.55, 10);
  }
  if (race.time < player.boostUntil) {
    spawnParticles(640, 692, 3, '#ffb703', 90, 0.4, 6);
  }
  for (let i = race.particles.length - 1; i >= 0; i--) {
    const p = race.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    if (p.life <= 0) race.particles.splice(i, 1);
  }

  if (player.finished && race.time - race.finishedAt > 2.6) ui.state = 'results';
  // Rivals keep circulating behind the results panel so it stays alive.
  assignKartsToSegments();
}

// Deterministic staging for screenshots: put the field mid-action and run
// the simulation forward with an autopilot so every frame is the real game.
function stageShot(kind) {
  race = newRace();
  ui.state = 'race';
  const track = race.track;
  const autopilot = { steer: 0, throttle: 1, brake: 0, drift: false };
  const run = (seconds, drive) => {
    const steps = Math.floor(seconds * 60);
    for (let i = 0; i < steps; i++) {
      const seg = segmentAt(track, race.player.dist + 2400);
      drive.steer = Math.max(-1, Math.min(1, -seg.curve * 0.16 - race.player.offset * 0.7));
      stepRace(1 / 60, drive);
    }
  };

  if (kind === 'grid') {
    // Cover shot from the back of the grid: seven rivals ahead, start
    // gantry district, countdown showing.
    ui.state = 'countdown';
    ui.countdownUntil = race.wallTime + 2.4;
    race.karts.forEach((kart, i) => {
      kart.dist = -900 - Math.floor(i / 2) * 1150;
      kart.offset = i % 2 === 0 ? -0.42 : 0.42;
    });
    race.player.dist = -900 - 2 * 1150;
    race.player.offset = 0;
    race.player.item = null;
  } else if (kind === 'race') {
    // Mid-pack in the Bamboo Grove on lap 2, lanterns ahead, chili in hand.
    const base = track.trackLength * 1.31;
    race.karts.forEach((kart, i) => {
      kart.dist = base + [0, 3400, 2100, -2600, 4800, -4200, 1200, -5800][i];
      kart.offset = [-0.25, 0.4, -0.55, 0.3, 0.05, -0.7, 0.65, -0.1][i];
      kart.speed = 10400;
      kart.lap = 2;
      kart.lapStartAt = 0;
    });
    race.time = 74.6;
    run(0.6, autopilot);
    race.player.item = 'chili';
    say('LAP 2!', 99);
  } else if (kind === 'drift') {
    // Park the field in the Neon Night Market, player mid-drift on boost.
    const base = track.trackLength * 0.8;
    race.karts.forEach((kart, i) => {
      kart.dist = base + (7 - i) * 1500;
      kart.offset = [-0.5, 0.45, -0.15, 0.7, -0.75, 0.1, 0.55, -0.35][i];
      kart.speed = 10200;
      kart.lap = 3;
      kart.lapStartAt = 0;
    });
    race.player.dist = base + 5200;
    race.player.offset = 0.25;
    race.player.driftDir = 1;
    race.player.driftCharge = 1.5;
    race.player.steerVis = 0.9;
    race.player.item = 'kite';
    race.player.shield = true;
    race.time = 118.4;
    run(0.5, { steer: 1, throttle: 1, brake: 0, drift: true });
    race.player.driftDir = 1;
    race.player.driftCharge = 1.5;
    say('FINAL LAP!', 99);
  } else if (kind === 'finish') {
    const base = TOTAL_LAPS * track.trackLength;
    race.karts.forEach((kart, i) => {
      kart.dist = base - i * 2600 + (i === 0 ? 900 : 0);
      kart.offset = [-0.3, 0.4, -0.6, 0.15, 0.65, -0.2, 0.5, -0.45][i];
      kart.speed = 10800;
      kart.lap = TOTAL_LAPS;
      kart.finished = i < 3;
      kart.finishTime = 171.2 + i * 2.7;
      kart.bestLap = 54.8 + i * 0.9;
    });
    race.player.bestLap = 54.8;
    race.time = 171.2;
    ui.state = 'results';
    assignKartsToSegments();
  }
  assignKartsToSegments();
}

if (shot) stageShot(shot);

let lastNow = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastNow) / 1000);
  lastNow = now;
  race.wallTime += dt;
  const presses = input.takePresses();
  if (presses.size) audio.unlock();
  if (presses.has('m')) audio.toggleMute();

  if (ui.state === 'menu') {
    // Attract mode: the field laps behind the title.
    stepRace(dt, { steer: 0, throttle: 0.85, brake: 0, drift: false });
    if (presses.has('arrowleft') || presses.has('a')) { ui.paintIdx = (ui.paintIdx + PAINTS.length - 1) % PAINTS.length; race.player.color = PAINTS[ui.paintIdx]; audio.click(); }
    if (presses.has('arrowright') || presses.has('d')) { ui.paintIdx = (ui.paintIdx + 1) % PAINTS.length; race.player.color = PAINTS[ui.paintIdx]; audio.click(); }
    if (presses.has('arrowup') || presses.has('w')) { ui.diffIdx = (ui.diffIdx + DIFFICULTIES.length - 1) % DIFFICULTIES.length; audio.click(); }
    if (presses.has('arrowdown') || presses.has('s')) { ui.diffIdx = (ui.diffIdx + 1) % DIFFICULTIES.length; audio.click(); }
    if (presses.has('enter') || presses.has('click')) { audio.click(); startCountdown(); }
    drawMenu(ctx, race, ui);
  } else if (ui.state === 'countdown') {
    const remain = ui.countdownUntil - race.wallTime;
    const count = Math.ceil(remain);
    if (count !== ui.lastCount && count >= 0) { ui.lastCount = count; audio.countdown(count === 0); }
    if (remain <= -0.55) ui.state = 'race';
    assignKartsToSegments();
    drawRace(ctx, race);
    drawHud(ctx, race, ui);
    drawCountdown(ctx, race, ui);
  } else if (ui.state === 'race') {
    if (presses.has('p') || presses.has('escape')) ui.state = 'paused';
    if (presses.has('e') || presses.has('click')) useItem(race, race.player);
    stepRace(dt, input.drive());
    drawRace(ctx, race);
    drawHud(ctx, race, ui);
  } else if (ui.state === 'paused') {
    if (presses.has('p') || presses.has('escape')) ui.state = 'race';
    if (presses.has('r')) startCountdown();
    drawRace(ctx, race);
    drawHud(ctx, race, ui);
    drawPaused(ctx);
  } else if (ui.state === 'results') {
    stepRace(dt, { steer: 0, throttle: 0.7, brake: 0, drift: false });
    if (presses.has('enter') || presses.has('click')) startCountdown();
    drawResults(ctx, race, ui);
  }

  audio.update(dt, race.player.speed / 11800, ui.state === 'race' || ui.state === 'countdown');
}
requestAnimationFrame(frame);
