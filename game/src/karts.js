// Kart physics, rival AI, drift charging and item effects. A kart's `dist`
// is its total travel along the loop (laps included); its place on the road
// is dist modulo the track length, and `offset` is sideways position where
// -1..1 is the tarmac and beyond that is the rough.

import { RACERS, TOTAL_LAPS } from './config.js';
import { loopDistance, segmentAt } from './track.js';

export const BASE_MAX_SPEED = 11800;
const ACCEL = 5400;
const BRAKE = 9500;
const OFFROAD_MAX = 4300;

export function createKarts(paint, difficulty) {
  return RACERS.map((spec, i) => {
    const row = Math.floor(i / 2);
    const side = i % 2 === 0 ? -0.42 : 0.42;
    return {
      ...spec,
      color: i === 0 ? paint : spec.color,
      isPlayer: i === 0,
      gridSlot: i,
      dist: -row * 1150 - 400,
      offset: side,
      speed: 0,
      maxSpeed: BASE_MAX_SPEED * spec.skill * (i === 0 ? 1 : difficulty.rivalSpeed),
      lap: 1,
      finished: false,
      finishTime: 0,
      item: null,
      shield: false,
      boostUntil: 0,
      boostPower: 1,
      spinUntil: 0,
      driftDir: 0,
      driftCharge: 0,
      steerVis: 0,
      wobble: i * 1.7,
      aiOffset: side,
      aiThinkAt: 0,
      itemUseAt: 0,
      bestLap: Infinity,
      lapStartAt: 0,
      lastLapAt: 0,
    };
  });
}

export function standings(karts) {
  return [...karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.dist - a.dist;
  });
}

export function positionOf(karts, kart) {
  return standings(karts).indexOf(kart) + 1;
}

// Items favour whoever is behind: the leader mostly finds coconuts to drop,
// the back of the pack finds chili and kites to come back with.
export function grantItem(race, kart) {
  const place = positionOf(race.karts, kart);
  const roll = race.rng();
  let item;
  if (place <= 2) item = roll < 0.55 ? 'coconut' : roll < 0.85 ? 'bubble' : 'chili';
  else if (place <= 5) item = roll < 0.4 ? 'chili' : roll < 0.65 ? 'bubble' : roll < 0.88 ? 'coconut' : 'kite';
  else item = roll < 0.45 ? 'kite' : roll < 0.8 ? 'chili' : 'bubble';
  kart.item = item;
  kart.itemUseAt = race.time + 1.2 + race.rng() * 3.5 / race.difficulty.itemRate;
  if (kart.isPlayer) race.events.push({ type: 'item', kart, item });
}

export function useItem(race, kart) {
  if (!kart.item || kart.finished) return;
  const item = kart.item;
  kart.item = null;
  if (item === 'chili') {
    kart.boostUntil = race.time + 1.6;
    kart.boostPower = 1.42;
  } else if (item === 'kite') {
    kart.boostUntil = race.time + 3.2;
    kart.boostPower = 1.3;
    kart.kiteUntil = race.time + 3.2;
  } else if (item === 'bubble') {
    kart.shield = true;
  } else if (item === 'coconut') {
    const seg = segmentAt(race.track, kart.dist - 900);
    seg.hazards.push({ offset: kart.offset, owner: kart, bornAt: race.time });
  }
  race.events.push({ type: 'use', kart, item });
}

function hitKart(race, kart, byBoost) {
  if (race.time < (kart.spinImmuneUntil || 0)) return;
  kart.spinImmuneUntil = race.time + 2.6;
  if (kart.shield) {
    kart.shield = false;
    race.events.push({ type: 'shieldPop', kart });
    return;
  }
  kart.spinUntil = race.time + 1.15;
  kart.driftDir = 0;
  kart.driftCharge = 0;
  race.events.push({ type: 'spin', kart, byBoost });
}

// Rival brains: pick a target line (inside of the coming curve, a lantern
// row when empty-handed, away from coconuts and other karts), brake for the
// hard corners, drift the long ones, and spend items with intent.
function aiDrive(race, kart, dt) {
  const track = race.track;
  const ahead = segmentAt(track, kart.dist + 2600);
  const farAhead = segmentAt(track, kart.dist + 5200);

  if (race.time >= kart.aiThinkAt) {
    kart.aiThinkAt = race.time + 0.35 + race.rng() * 0.3;
    let target = Math.max(-0.72, Math.min(0.72, -ahead.curve * 0.13));
    if (!kart.item) {
      for (let d = 1200; d < 9000; d += 1200) {
        const seg = segmentAt(track, kart.dist + d);
        const lantern = seg.lanterns.find((l) => !l.taken);
        if (lantern) { target = lantern.offset; break; }
      }
    }
    for (const other of race.karts) {
      if (other === kart) continue;
      const gap = loopDistance(track, kart.dist, other.dist);
      if (gap > 0 && gap < 1800 && Math.abs(other.offset - kart.offset) < 0.45) {
        target = kart.offset + (kart.offset <= other.offset ? -0.65 : 0.65);
      }
    }
    const hazardSeg = segmentAt(track, kart.dist + 1500);
    for (const hz of hazardSeg.hazards) {
      if (Math.abs(hz.offset - kart.offset) < 0.4) target = hz.offset + (kart.offset <= hz.offset ? -0.8 : 0.8);
    }
    kart.aiOffset = Math.max(-0.92, Math.min(0.92, target));
  }

  const steer = Math.max(-1, Math.min(1, (kart.aiOffset - kart.offset) * 2.4));
  const curveLoad = Math.max(Math.abs(ahead.curve), Math.abs(farAhead.curve) * 0.8);
  let throttle = 1;
  if (curveLoad > 4.6 && kart.speed > kart.maxSpeed * 0.82) throttle = 0.25;
  else if (curveLoad > 3.4 && kart.speed > kart.maxSpeed * 0.94) throttle = 0.55;

  const wantsDrift = Math.abs(ahead.curve) > 3.2 && kart.speed > kart.maxSpeed * 0.62;
  const drift = wantsDrift && Math.sign(steer || ahead.curve) === Math.sign(ahead.curve);

  if (kart.item && race.time >= kart.itemUseAt) {
    const straightish = Math.abs(ahead.curve) < 2;
    if (kart.item === 'bubble') useItem(race, kart);
    else if ((kart.item === 'chili' || kart.item === 'kite') && straightish) useItem(race, kart);
    else if (kart.item === 'coconut') {
      const chaser = race.karts.some((o) => o !== kart && loopDistance(track, o.dist, kart.dist) > 0 && loopDistance(track, o.dist, kart.dist) < 2600);
      if (chaser || race.rng() < 0.3) useItem(race, kart);
      else kart.itemUseAt = race.time + 1.5;
    } else kart.itemUseAt = race.time + 0.8;
  }
  return { steer, throttle, brake: 0, drift };
}

export function updateKart(race, kart, input, dt) {
  const track = race.track;
  const seg = segmentAt(track, kart.dist);
  const speedRatio = kart.speed / BASE_MAX_SPEED;
  const boosting = race.time < kart.boostUntil;
  const spinning = race.time < kart.spinUntil;
  const gliding = race.time < (kart.kiteUntil || 0);

  const drive = kart.isPlayer ? input : aiDrive(race, kart, dt);
  let steer = spinning ? 0 : drive.steer;

  // Drift: hold it through a corner to charge, release for the boost.
  const canDrift = !spinning && kart.speed > BASE_MAX_SPEED * 0.42 && steer !== 0;
  if (drive.drift && canDrift) {
    if (kart.driftDir === 0) kart.driftDir = Math.sign(steer);
    if (Math.sign(steer) === kart.driftDir) kart.driftCharge += dt;
  } else if (kart.driftDir !== 0) {
    if (kart.driftCharge > 1.35) {
      kart.boostUntil = race.time + 1.7;
      kart.boostPower = 1.45;
      race.events.push({ type: 'driftBoost', kart, tier: 2 });
    } else if (kart.driftCharge > 0.65) {
      kart.boostUntil = race.time + 0.95;
      kart.boostPower = 1.34;
      race.events.push({ type: 'driftBoost', kart, tier: 1 });
    }
    kart.driftDir = 0;
    kart.driftCharge = 0;
  }
  const drifting = kart.driftDir !== 0;

  // Sideways motion: steering, the curve throwing you wide, drift bite.
  const steerPower = (drifting ? 3.1 : 2.05) * (0.35 + speedRatio);
  kart.offset += steer * steerPower * dt;
  kart.offset -= seg.curve * speedRatio * speedRatio * dt * (drifting ? 0.16 : 0.34);
  kart.offset = Math.max(-2.5, Math.min(2.5, kart.offset));
  kart.steerVis += ((drifting ? kart.driftDir * 0.9 : steer * 0.55) - kart.steerVis) * Math.min(1, dt * 9);

  // Forward motion with a gentle rubber band so the pack stays a race.
  let top = kart.maxSpeed;
  if (!kart.isPlayer) {
    const gapToPlayer = loopDistance(track, race.player.dist, kart.dist) + (kart.lap - race.player.lap) * track.trackLength;
    if (gapToPlayer < -14000) top *= 1.035;
    else if (gapToPlayer > 14000) top *= 0.975;
  }
  if (boosting) top *= kart.boostPower;
  const offroad = Math.abs(kart.offset) > 1 && !seg.shortcut && !gliding;
  if (offroad && !boosting) top = Math.min(top, OFFROAD_MAX);
  if (spinning) top = Math.min(top, BASE_MAX_SPEED * 0.16);

  if (drive.throttle > 0 && !spinning && kart.speed < top) {
    kart.speed = Math.min(top, kart.speed + ACCEL * drive.throttle * dt * (boosting ? 1.7 : 1));
  } else if (drive.throttle <= 0) kart.speed -= ACCEL * 0.42 * dt;
  if (drive.brake > 0) kart.speed -= BRAKE * drive.brake * dt;
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - (offroad ? 9000 : 5200) * dt);
  kart.speed = Math.max(0, kart.speed);

  const prevDist = kart.dist;
  kart.dist += kart.speed * dt;

  // Lap and finish bookkeeping.
  const prevLap = Math.floor(prevDist / track.trackLength);
  const nowLap = Math.floor(kart.dist / track.trackLength);
  if (nowLap > prevLap && kart.dist > 0) {
    const lapTime = race.time - kart.lapStartAt;
    if (kart.lapStartAt > 0 && lapTime > 5) kart.bestLap = Math.min(kart.bestLap, lapTime);
    kart.lapStartAt = race.time;
    kart.lap = nowLap + 1;
    if (kart.isPlayer && !kart.finished) race.events.push({ type: 'lap', kart, lap: kart.lap });
  }
  if (!kart.finished && kart.dist >= TOTAL_LAPS * track.trackLength) {
    kart.finished = true;
    kart.finishTime = race.time;
    race.events.push({ type: 'finish', kart });
  }

  // Pickups, pads and hazards on the segment just entered.
  const here = segmentAt(track, kart.dist);
  for (const lantern of here.lanterns) {
    if (!lantern.taken && !kart.item && Math.abs(kart.offset - lantern.offset) < 0.38) {
      lantern.taken = true;
      lantern.respawnAt = race.time + 7;
      grantItem(race, kart);
    }
  }
  for (const pad of here.pads) {
    if (Math.abs(kart.offset - pad.offset) < 0.42 && kart.speed > 2000) {
      if (race.time >= kart.boostUntil) race.events.push({ type: 'pad', kart });
      kart.boostUntil = Math.max(kart.boostUntil, race.time + 1.15);
      kart.boostPower = Math.max(kart.boostPower, 1.38);
    }
  }
  for (let i = here.hazards.length - 1; i >= 0; i--) {
    const hz = here.hazards[i];
    if (hz.owner !== kart && race.time - hz.bornAt > 0.45 && Math.abs(kart.offset - hz.offset) < 0.3 && !gliding) {
      here.hazards.splice(i, 1);
      hitKart(race, kart, false);
    }
  }
}

// Kart-to-kart contact: barge sideways, and a boosting kart spins its rival
// exactly once — the bubble eats the hit instead.
export function collideKarts(race) {
  const karts = race.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i];
      const b = karts[j];
      const gap = loopDistance(race.track, a.dist, b.dist);
      if (Math.abs(gap) > 780 || Math.abs(a.offset - b.offset) > 0.34) continue;
      const push = (0.34 - Math.abs(a.offset - b.offset)) * 0.5;
      const dir = a.offset <= b.offset ? -1 : 1;
      a.offset += dir * push;
      b.offset -= dir * push;
      const aBoost = race.time < a.boostUntil;
      const bBoost = race.time < b.boostUntil;
      if (aBoost && !bBoost && gap > 0 && a.speed - b.speed > 2400) hitKart(race, b, true);
      else if (bBoost && !aBoost && gap < 0 && b.speed - a.speed > 2400) hitKart(race, a, true);
      else {
        const slower = a.speed < b.speed ? a : b;
        const faster = slower === a ? b : a;
        faster.speed = Math.max(slower.speed, faster.speed - 900);
      }
    }
  }
}

export function refreshLanterns(race) {
  for (const seg of race.track.segments) {
    for (const lantern of seg.lanterns) {
      if (lantern.taken && race.time >= lantern.respawnAt) lantern.taken = false;
    }
  }
}
