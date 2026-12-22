// Race simulation: the player's kart physics (steer, drift, boost,
// off-road), seven AI rivals with their own lines and item habits,
// pickups, dropped coconuts, laps and live positions. Rendering reads
// this state; nothing here touches the canvas.

import {
  SEGMENT_LENGTH, MAX_SPEED, CENTRIFUGAL, OFFROAD_LIMIT, OFFROAD_DECEL,
  TOTAL_LAPS, RACERS, clamp, overlap,
} from './config.js';

const ACCEL = MAX_SPEED / 4.2;
const BRAKING = -MAX_SPEED * 0.9;
const DECEL = -MAX_SPEED / 6;
const KART_W = 0.62;          // kart width in road half-widths

export class Race {
  constructor(track, difficulty) {
    this.track = track;
    this.difficulty = difficulty;
    this.reset();
  }

  reset() {
    this.time = 0;
    this.countdown = 3.6;
    this.countdownBeep = 4;
    this.finished = false;
    this.finishTime = null;
    this.hazards = [];
    this.events = [];       // drained by main: sounds + banners
    this.banner = null;     // {text, sub, until}
    this.zoneId = 'harbor';
    this.lapTimes = [];
    this.lapStart = 0;
    this.bestLap = null;

    // Grid: rivals staggered ahead, player last with a clear run at them.
    this.rivals = RACERS.slice(1).map((racer, i) => ({
      racer,
      z: (7 - i) * SEGMENT_LENGTH * 3.4,
      offset: (i % 2 === 0 ? -0.45 : 0.45),
      speed: 0,
      skill: 0.94 + (i % 4) * 0.02 + Math.random() * 0.02,
      laneTarget: (i % 2 === 0 ? -0.45 : 0.45),
      laneTimer: 2 + Math.random() * 4,
      wobble: Math.random() * Math.PI * 2,
      boostUntil: 0,
      shieldUntil: 0,
      spinUntil: 0,
      itemTimer: 6 + Math.random() * 14,
      lap: 1,
      total: 0,
      finishTime: null,
      bumpCooldown: 0,
    }));
    for (const r of this.rivals) r.total = r.z;

    this.player = {
      z: 0,
      offset: 0,
      speed: 0,
      lap: 1,
      total: 0,
      steerVisual: 0,
      drifting: false,
      driftDir: 0,
      driftCharge: 0,
      driftTier: 0,
      boostUntil: 0,
      boostPower: 0,
      shieldUntil: 0,
      spinUntil: 0,
      spinAngle: 0,
      item: null,
      itemRouletteUntil: 0,
      offroad: false,
      bumpCooldown: 0,
      finished: false,
    };
    this.position = 8;
  }

  get playerSegment() { return this.track.segmentAt(this.player.z); }
  get racing() { return this.countdown <= 0 && !this.finished; }

  say(text, sub = '', seconds = 2.2) {
    this.banner = { text, sub, until: this.time + seconds };
  }

  update(dt, input, sound) {
    this.events.length = 0;
    if (this.countdown > 0) {
      this.countdown -= dt;
      const beep = Math.ceil(this.countdown);
      if (beep !== this.countdownBeep && beep >= 0) {
        this.countdownBeep = beep;
        sound.countdown(beep === 0);
        if (beep === 0) this.say('GO!', '', 1.0);
      }
      // Revving on the grid: a well-timed launch earns a mini boost.
      if (input.accelerating && this.countdown < 0.45 && this.countdown > 0) {
        this.player.boostUntil = 1.1;
        this.player.boostPower = 0.16;
      }
      return;
    }
    this.time += dt;
    this.updatePlayer(dt, input, sound);
    for (const rival of this.rivals) this.updateRival(dt, rival);
    this.updateHazards(dt, sound);
    this.updatePositions();
    this.watchZoneAndLap(sound);
  }

  updatePlayer(dt, input, sound) {
    const p = this.player;
    const seg = this.playerSegment;
    const speedPercent = p.speed / MAX_SPEED;
    const spinning = this.time < p.spinUntil;
    const boosting = this.time < p.boostUntil;
    const topSpeed = MAX_SPEED * (boosting ? 1 + p.boostPower : 1);

    // Steering, with drift turning the kart harder and charging a boost.
    const steer = spinning ? 0 : input.steer();
    p.steerVisual += (steer - p.steerVisual) * Math.min(1, dt * 10);
    const wantDrift = input.drifting && steer !== 0 && speedPercent > 0.42 && !spinning;
    if (wantDrift && !p.drifting) { p.drifting = true; p.driftDir = steer; p.driftCharge = 0; p.driftTier = 0; }
    if (p.drifting) {
      if (!input.drifting || speedPercent < 0.3 || spinning) {
        // Release: cash the charge in as boost.
        if (p.driftCharge > 0.55) {
          p.boostUntil = this.time + 0.7 + p.driftCharge * 0.55;
          p.boostPower = 0.14 + Math.min(0.16, p.driftCharge * 0.07);
          sound.boost();
          this.say(p.driftCharge > 1.6 ? 'MEGA DRIFT BOOST!' : 'DRIFT BOOST!', '', 1.1);
        }
        p.drifting = false;
        p.driftCharge = 0;
        p.driftTier = 0;
      } else {
        p.driftCharge += dt * (0.75 + Math.abs(seg.curve) * 0.16);
        const tier = p.driftCharge > 1.6 ? 2 : p.driftCharge > 0.55 ? 1 : 0;
        if (tier > p.driftTier) { p.driftTier = tier; sound.driftCharge(tier); }
      }
    }
    const steerRate = (p.drifting ? 3.1 : 2.15) * dt * (0.35 + speedPercent * 0.85);
    p.offset += steer * steerRate;
    // The bend itself pushes you wide.
    p.offset -= seg.curve * speedPercent * CENTRIFUGAL * dt * (p.drifting ? 0.55 : 1);
    p.offset = clamp(p.offset, -2.4, 2.4);

    // Speed: throttle, brake, coast, boost, grass.
    if (spinning) {
      p.speed += DECEL * 1.6 * dt;
      p.spinAngle += dt * 14;
    } else if (boosting) {
      p.speed += ACCEL * 1.7 * dt;
    } else if (input.accelerating) {
      p.speed += ACCEL * dt;
    } else if (input.braking) {
      p.speed += BRAKING * dt;
    } else {
      p.speed += DECEL * dt;
    }
    p.offroad = Math.abs(p.offset) > 1.02;
    if (p.offroad && p.speed > OFFROAD_LIMIT) p.speed += OFFROAD_DECEL * dt;
    if (p.drifting) p.speed -= MAX_SPEED * 0.045 * dt;
    // Hard bends scrub speed unless you drift them or boost through.
    const curveCap = MAX_SPEED * (boosting ? 1.25 : 1 - Math.max(0, Math.abs(seg.curve) - 3.5) * 0.035);
    if (!p.drifting && p.speed > curveCap) p.speed -= MAX_SPEED * 0.28 * dt;
    p.speed = clamp(p.speed, 0, topSpeed);

    const before = p.z;
    p.z += p.speed * dt;
    p.total += p.speed * dt;
    if (p.z >= this.track.length) {
      p.z -= this.track.length;
      this.completeLap(sound);
    }

    this.checkPickups(before, sound);
    this.checkPad(seg, sound);
    this.checkRivalBumps(dt, sound);
    if (input.tappedKey('e', 'enter') || input.tappedKey('click')) this.useItem(sound);
  }

  completeLap(sound) {
    const p = this.player;
    const lapTime = this.time - this.lapStart;
    this.lapStart = this.time;
    if (p.lap >= 1 && lapTime > 5) {
      this.lapTimes.push(lapTime);
      if (this.bestLap == null || lapTime < this.bestLap) this.bestLap = lapTime;
    }
    if (p.lap >= TOTAL_LAPS) {
      p.finished = true;
      this.finished = true;
      this.finishTime = this.time;
      sound.fanfare();
      return;
    }
    p.lap++;
    sound.lap();
    this.say(p.lap === TOTAL_LAPS ? 'FINAL LAP!' : `LAP ${p.lap}`, '', 1.8);
  }

  checkPickups(beforeZ, sound) {
    const p = this.player;
    const seg = this.playerSegment;
    for (const box of seg.boxes) {
      if (this.time < box.takenUntil) continue;
      if (!overlap(p.offset, KART_W, box.offset, 0.34, 0.9)) continue;
      if (p.item || this.time < p.itemRouletteUntil) continue;
      box.takenUntil = this.time + 7;
      p.itemRouletteUntil = this.time + 0.85;
      // Comeback weighting: last place draws heat, first place draws cover.
      const roll = Math.random();
      const heat = 0.28 + (this.position - 1) * 0.075;
      p.pendingItem = roll < heat ? 'chili' : roll < heat + 0.36 ? 'bubble' : 'coconut';
      sound.pickup();
      break;
    }
    if (p.pendingItem && this.time >= p.itemRouletteUntil) {
      p.item = p.pendingItem;
      p.pendingItem = null;
    }
    void beforeZ;
  }

  checkPad(seg, sound) {
    const p = this.player;
    if (!seg.pad || this.time < p.boostUntil) return;
    if (Math.abs(p.offset - seg.pad.offset) < 0.42 && p.speed > MAX_SPEED * 0.3) {
      p.boostUntil = this.time + 1.15;
      p.boostPower = 0.2;
      sound.boost();
    }
  }

  useItem(sound) {
    const p = this.player;
    if (!p.item || this.finished) return;
    const item = p.item;
    p.item = null;
    if (item === 'chili') {
      p.boostUntil = this.time + 2.3;
      p.boostPower = 0.3;
      sound.boost();
      this.say('CHILI BOOST!', '', 1.0);
    } else if (item === 'bubble') {
      p.shieldUntil = this.time + 9;
      sound.pickup();
    } else if (item === 'coconut') {
      const z = ((p.z - SEGMENT_LENGTH * 1.6) % this.track.length + this.track.length) % this.track.length;
      this.hazards.push({ z, offset: p.offset, owner: 'player', until: this.time + 26 });
      sound.click();
    }
  }

  checkRivalBumps(dt, sound) {
    const p = this.player;
    p.bumpCooldown -= dt;
    for (const r of this.rivals) {
      let dz = r.z - p.z;
      if (dz > this.track.length / 2) dz -= this.track.length;
      if (dz < -this.track.length / 2) dz += this.track.length;
      if (Math.abs(dz) > SEGMENT_LENGTH * 0.9) continue;
      if (!overlap(p.offset, KART_W, r.offset, KART_W, 0.82)) continue;
      // Shove apart sideways; the faster kart keeps most of its speed.
      const push = p.offset <= r.offset ? -1 : 1;
      p.offset += push * dt * 2.4;
      r.offset -= push * dt * 1.6;
      if (p.bumpCooldown <= 0) {
        p.bumpCooldown = 0.5;
        if (this.time < p.shieldUntil) {
          p.shieldUntil = 0;
          sound.shieldPop();
          r.spinUntil = this.time + 1.6;
          this.say('SHIELD POP!', `${r.racer.name} spins out`, 1.4);
        } else {
          p.speed = Math.min(p.speed, Math.max(r.speed * 0.92, p.speed * 0.72));
          sound.bump();
        }
      }
    }
  }

  updateRival(dt, r) {
    const seg = this.track.segmentAt(r.z);
    const spinning = this.time < r.spinUntil;
    const boosting = this.time < r.boostUntil;

    // Racing line: drift toward a lane, favour the inside of bends,
    // and hop aside for coconuts they can see.
    r.laneTimer -= dt;
    if (r.laneTimer <= 0) {
      r.laneTimer = 2.5 + Math.random() * 4;
      r.laneTarget = clamp((Math.random() * 2 - 1) * 0.72 - seg.curve * 0.045, -0.85, 0.85);
    }
    for (const h of this.hazards) {
      let dz = h.z - r.z;
      if (dz < 0) dz += this.track.length;
      if (dz > 0 && dz < SEGMENT_LENGTH * 7 && Math.abs(h.offset - r.offset) < 0.5) {
        r.laneTarget = h.offset > 0 ? h.offset - 0.85 : h.offset + 0.85;
      }
    }
    r.wobble += dt * 2.1;
    r.offset += clamp(r.laneTarget - r.offset, -dt * 0.85, dt * 0.85);
    r.offset += Math.sin(r.wobble) * dt * 0.05;
    r.offset = clamp(r.offset, -1.05, 1.05);

    // Pace: skill, corner caution, and a gentle rubber band so the
    // pack stays a race instead of a parade.
    const gap = r.total - this.player.total;
    const band = clamp(-gap / (SEGMENT_LENGTH * 110), -0.06, 0.075);
    let target = MAX_SPEED * r.skill * this.difficulty.aiScale * (1 + band);
    target *= 1 - Math.min(0.26, Math.abs(seg.curve) * 0.03);
    if (boosting) target = MAX_SPEED * 1.22;
    if (spinning) target = MAX_SPEED * 0.12;
    if (Math.abs(r.offset) > 1) target = Math.min(target, OFFROAD_LIMIT);
    const rate = r.speed < target ? MAX_SPEED / 4.6 : MAX_SPEED / 2.2;
    r.speed += clamp(target - r.speed, -rate * dt, rate * dt);
    r.speed = clamp(r.speed, 0, MAX_SPEED * 1.3);

    r.z += r.speed * dt;
    r.total += r.speed * dt;
    if (r.z >= this.track.length) {
      r.z -= this.track.length;
      r.lap++;
      if (r.lap > TOTAL_LAPS && r.finishTime == null) r.finishTime = this.time;
    }

    // Rivals play their items too: boosts when behind, coconuts when ahead.
    r.itemTimer -= dt;
    if (r.itemTimer <= 0 && !spinning) {
      r.itemTimer = 9 + Math.random() * 16;
      const roll = Math.random();
      if (roll < 0.45) r.boostUntil = this.time + 1.9;
      else if (roll < 0.72) r.shieldUntil = this.time + 8;
      else if (gap > 0) {
        const z = ((r.z - SEGMENT_LENGTH * 1.6) % this.track.length + this.track.length) % this.track.length;
        this.hazards.push({ z, offset: r.offset, owner: r.racer.name, until: this.time + 26 });
      }
    }
  }

  updateHazards(dt, sound) {
    const p = this.player;
    this.hazards = this.hazards.filter((h) => this.time < h.until);
    void dt;

    for (const h of [...this.hazards]) {
      // Player rolling over a coconut spins exactly once.
      let dz = h.z - p.z;
      if (dz > this.track.length / 2) dz -= this.track.length;
      if (dz < -this.track.length / 2) dz += this.track.length;
      if (h.owner !== 'player' && Math.abs(dz) < SEGMENT_LENGTH * 0.55 &&
          Math.abs(h.offset - p.offset) < 0.34 && p.speed > MAX_SPEED * 0.2 &&
          this.time >= p.spinUntil) {
        this.hazards.splice(this.hazards.indexOf(h), 1);
        if (this.time < p.shieldUntil) {
          p.shieldUntil = 0;
          sound.shieldPop();
          this.say('SHIELD SAVED YOU!', '', 1.4);
        } else {
          p.spinUntil = this.time + 1.5;
          p.spinAngle = 0;
          p.drifting = false;
          sound.spin();
          this.say('COCONUT!', 'You spin out', 1.4);
        }
        continue;
      }
      for (const r of this.rivals) {
        if (h.owner === r.racer.name) continue;
        let rdz = h.z - r.z;
        if (rdz > this.track.length / 2) rdz -= this.track.length;
        if (rdz < -this.track.length / 2) rdz += this.track.length;
        if (Math.abs(rdz) < SEGMENT_LENGTH * 0.55 && Math.abs(h.offset - r.offset) < 0.34 &&
            this.time >= r.spinUntil) {
          this.hazards.splice(this.hazards.indexOf(h), 1);
          if (this.time < r.shieldUntil) r.shieldUntil = 0;
          else {
            r.spinUntil = this.time + 1.7;
            if (h.owner === 'player') this.say('DIRECT HIT!', `${r.racer.name} spins out`, 1.5);
          }
          break;
        }
      }
    }
  }

  updatePositions() {
    const p = this.player;
    let ahead = 0;
    for (const r of this.rivals) if (r.total > p.total) ahead++;
    this.position = ahead + 1;
  }

  watchZoneAndLap(sound) {
    const zone = this.playerSegment.zone;
    if (zone.id !== this.zoneId) {
      this.zoneId = zone.id;
      if (this.time > 2 && !this.banner) this.say(zone.name, '', 1.6);
      void sound;
    }
  }

  // Final standings: finishers by time, the rest by distance covered.
  standings() {
    const rows = this.rivals.map((r) => ({
      name: r.racer.name, racer: r.racer, total: r.total,
      finishTime: r.finishTime, isPlayer: false,
    }));
    rows.push({
      name: 'YOU', racer: null, total: this.player.total,
      finishTime: this.finishTime, isPlayer: true,
    });
    rows.sort((a, b) => {
      if (a.finishTime != null && b.finishTime != null) return a.finishTime - b.finishTime;
      if (a.finishTime != null) return -1;
      if (b.finishTime != null) return 1;
      return b.total - a.total;
    });
    return rows;
  }
}
