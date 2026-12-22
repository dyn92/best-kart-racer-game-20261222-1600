// Ember Coast Grand Prix — entry point. Owns the game states (menu,
// countdown/race, pause, results), the frame loop, and the staged
// ?shot= scenes the maker uses for honest screenshots of the real game.

import { buildTrack } from './track.js';
import { Race } from './race.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawMenu, drawPause, drawResults, menuLayout, pointInRect } from './screens.js';
import { PLAYER_PAINTS, DIFFICULTIES, SEGMENT_LENGTH, MAX_SPEED } from './config.js';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new SoundBank();
const track = buildTrack(7);

const state = {
  screen: 'menu',           // menu | race | pause | results
  paintIndex: 0,
  difficultyIndex: 1,
  race: null,
  shot: null,
};

function newRace() {
  state.race = new Race(track, DIFFICULTIES[state.difficultyIndex]);
  return state.race;
}
newRace();

function announce(text) { if (status) status.textContent = text; }

function startRace() {
  newRace();
  state.screen = 'race';
  sound.wake();
  sound.click();
  announce('Race started. Arrow keys drive, Shift drifts, E uses your item.');
}

// Staged scenes for screenshots: the real renderer and race state, posed
// at the moments a player would remember. ?shot=grid|race|drift|finish
function stageShot(name) {
  const race = newRace();
  state.shot = name;
  const p = race.player;
  const place = (fraction, lap = 2) => {
    p.z = track.length * fraction;
    p.lap = lap;
    p.total = track.length * (lap - 1) + p.z;
  };
  const spreadRivals = (gaps) => {
    race.rivals.forEach((r, i) => {
      const gap = gaps[i % gaps.length];
      r.z = ((p.z + gap) % track.length + track.length) % track.length;
      r.total = p.total + gap;
      r.lap = p.lap;
      r.speed = MAX_SPEED * 0.8;
      r.offset = [-0.5, 0.45, -0.15, 0.62, -0.68, 0.2, -0.35][i];
    });
    race.updatePositions();
  };

  if (name === 'grid') {
    state.screen = 'race';
    race.countdown = 2.4;
    race.countdownBeep = 3;
  } else if (name === 'race') {
    state.screen = 'race';
    race.countdown = 0;
    race.time = 42.3;
    place(0.315);
    p.speed = MAX_SPEED * 0.86;
    p.offset = -0.25;
    p.item = 'chili';
    race.bestLap = 38.4;
    spreadRivals([900, 2100, 3600, -1400, 5400, -3200, 7600]);
    race.rivals[1].shieldUntil = race.time + 5;
    race.rivals[0].boostUntil = race.time + 1;
    race.say('FERN JUNGLE', 'Lap 2 — Mira leads, you are closing', 99);
  } else if (name === 'drift') {
    state.screen = 'race';
    race.countdown = 0;
    race.time = 71.8;
    // Pose on a hard desert bend, mid-drift with a full orange charge.
    const bend = track.segments.find((s) => s.fraction > 0.56 && s.fraction < 0.68 && s.curve >= 5) || track.segments[340];
    p.z = bend.index * SEGMENT_LENGTH;
    p.lap = 3;
    p.total = track.length * 2 + p.z;
    p.speed = MAX_SPEED * 0.92;
    p.offset = 0.42;
    p.steerVisual = -1;
    p.drifting = true;
    p.driftDir = -1;
    p.driftCharge = 1.95;
    p.driftTier = 2;
    p.item = 'bubble';
    race.bestLap = 37.9;
    spreadRivals([1500, 3300, -900, 6100, -2600, 8400, -4800]);
    race.say('FINAL LAP!', 'Mega drift charged — release for boost', 99);
  } else if (name === 'finish') {
    state.screen = 'results';
    race.countdown = 0;
    race.time = 118.6;
    race.finishTime = 118.6;
    race.finished = true;
    race.bestLap = 37.9;
    place(0.86, 3);
    p.speed = MAX_SPEED * 0.55;
    spreadRivals([-2400, -5200, -8100, -11800, -15600, -20100, -25400]);
    race.rivals.forEach((r, i) => { r.finishTime = 121.2 + i * 2.7; });
  } else if (name === 'menu') {
    state.screen = 'menu';
  }
}

const params = new URLSearchParams(location.search);
if (params.get('shot')) stageShot(params.get('shot'));

function handleMenuInput() {
  if (input.tappedKey('arrowleft', 'a')) {
    state.paintIndex = (state.paintIndex + PLAYER_PAINTS.length - 1) % PLAYER_PAINTS.length;
    sound.wake(); sound.click();
  }
  if (input.tappedKey('arrowright', 'd')) {
    state.paintIndex = (state.paintIndex + 1) % PLAYER_PAINTS.length;
    sound.wake(); sound.click();
  }
  for (let i = 0; i < DIFFICULTIES.length; i++) {
    if (input.tappedKey(String(i + 1))) { state.difficultyIndex = i; sound.wake(); sound.click(); }
  }
  const layout = menuLayout(renderer.w, renderer.h);
  for (const click of input.clicks) {
    sound.wake();
    const swatch = layout.swatches.find((r) => pointInRect(click, r));
    const diff = layout.difficulties.find((r) => pointInRect(click, r));
    if (swatch) { state.paintIndex = swatch.index; sound.click(); }
    else if (diff) { state.difficultyIndex = diff.index; sound.click(); }
    else if (pointInRect(click, layout.start)) startRace();
  }
  if (input.tappedKey('enter')) startRace();
}

function handleRaceKeys() {
  if (input.tappedKey('p', 'escape')) {
    state.screen = state.screen === 'pause' ? 'race' : 'pause';
    sound.click();
  }
  if (state.screen === 'pause') {
    if (input.tappedKey('r')) startRace();
    if (input.tappedKey('q')) { state.screen = 'menu'; newRace(); }
  }
  if (input.tappedKey('m')) {
    sound.wake();
    announce(sound.toggleMute() ? 'Sound off' : 'Sound on');
  }
}

let last = performance.now();
function frame(nowMs) {
  requestAnimationFrame(frame);
  const now = nowMs / 1000;
  const dt = Math.min(0.05, (nowMs - last) / 1000 || 0.016);
  last = nowMs;
  const paint = PLAYER_PAINTS[state.paintIndex];
  const race = state.race;

  if (!state.shot) {
    if (state.screen === 'menu') handleMenuInput();
    else if (state.screen === 'race' || state.screen === 'pause') handleRaceKeys();
    else if (state.screen === 'results') {
      if (input.tappedKey('enter', 'r')) startRace();
      if (input.tappedKey('q', 'escape')) { state.screen = 'menu'; newRace(); }
      if (input.tappedKey('m')) { sound.wake(); sound.toggleMute(); }
    }
    if (input.tappedKey('m') && state.screen === 'menu') { sound.wake(); sound.toggleMute(); }

    if (state.screen === 'race') {
      race.update(dt, input, sound);
      if (race.finished) {
        state.screen = 'results';
        announce(`Finished. ${race.standings().findIndex((r) => r.isPlayer) + 1} of 8.`);
      }
    }
  }

  const racing = state.screen === 'race' && race.countdown <= 0;
  sound.engine(race.player.speed / MAX_SPEED, racing && !state.shot);
  sound.music(dt, racing && !state.shot);

  renderer.draw(race, paint, dt, now, { hud: state.screen === 'race' || state.screen === 'pause' });
  if (state.screen === 'menu') drawMenu(renderer, state, now);
  else if (state.screen === 'pause') drawPause(renderer);
  else if (state.screen === 'results') drawResults(renderer, race, paint, now);

  input.endFrame();
}

function fit() { renderer.resize(); }
window.addEventListener('resize', fit);
fit();
requestAnimationFrame(frame);

// A small handle for automated playtests; harmless in normal play.
window.__ember = { state, track, startRace, stageShot };
announce('Ember Coast Grand Prix. Press Enter to start the race.');
