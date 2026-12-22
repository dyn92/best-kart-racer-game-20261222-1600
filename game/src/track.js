// The Ember Coast circuit: one closed loop built from road sections, each
// with its own curve and hill, dressed with roadside scenery, item boxes
// and boost pads. Deterministic from a seed so every racer meets the
// same track.

import { SEGMENT_LENGTH, RUMBLE_LENGTH, ROAD_WIDTH, zoneAt } from './config.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CURVE = { none: 0, easy: 2, medium: 4, hard: 6, hairpin: 8 };
const HILL = { none: 0, low: 22, medium: 42, high: 64 };

export function buildTrack(seed = 7) {
  const rand = mulberry32(seed);
  const segments = [];
  let lastY = 0;

  function addSegment(curve, y) {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [],
      boxes: [],
      pad: null,
      fog: 0,
      clip: 0,
      looped: false,
    });
    lastY = y;
  }

  function addRoad(enter, hold, leave, curve, hillY) {
    const startY = lastY;
    const endY = startY + hillY * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) {
      addSegment(curve * (n / enter), easeY(startY, endY, n / total));
    }
    for (let n = 0; n < hold; n++) {
      addSegment(curve, easeY(startY, endY, (enter + n) / total));
    }
    for (let n = 0; n < leave; n++) {
      addSegment(curve * (1 - n / leave), easeY(startY, endY, (enter + hold + n) / total));
    }
  }
  const easeY = (a, b, t) => a + (b - a) * (t * t * (3 - 2 * t));
  const straight = (n) => addRoad(n, n, n, CURVE.none, HILL.none);
  const hill = (n, h) => addRoad(n, n, n, CURVE.none, h);
  const bend = (n, c, h = 0) => addRoad(n, n, n, c, h);
  const sBend = (n, c, h = 0) => { bend(n, c, h); bend(n, -c, -h); };

  // -- Dawn Harbor: a friendly launch along the quay, then the lighthouse sweep.
  straight(14);
  bend(22, CURVE.easy, HILL.low);
  straight(10);
  sBend(18, CURVE.medium, HILL.low);
  bend(26, -CURVE.medium, HILL.medium);
  straight(12);
  // -- Fern Jungle: tighter, greener, up through the canopy ridge.
  bend(20, CURVE.hard, HILL.medium);
  sBend(16, CURVE.medium, HILL.low);
  hill(20, HILL.high);
  bend(24, -CURVE.hard, -HILL.medium);
  straight(8);
  bend(18, CURVE.medium, -HILL.low);
  // -- Ember Dunes: long fast sweepers and the big dune drop.
  bend(30, CURVE.medium, HILL.low);
  straight(16);
  bend(22, -CURVE.hard, HILL.medium);
  hill(18, -HILL.high);
  sBend(20, CURVE.easy, 0);
  bend(26, CURVE.hard, HILL.low);
  // -- Neon Quarter: a technical night section, hairpin, then home.
  bend(18, -CURVE.medium, HILL.low);
  bend(16, CURVE.hairpin, 0);
  straight(10);
  sBend(18, CURVE.hard, HILL.medium);
  bend(24, -CURVE.easy, -HILL.low);
  straight(16);

  // Close the loop: ease the last stretch back to the start height.
  const total = segments.length;
  for (let n = 0; n < total; n++) {
    const seg = segments[n];
    seg.fraction = n / total;
    seg.zone = zoneAt(seg.fraction);
    seg.alt = Math.floor(n / RUMBLE_LENGTH) % 2 === 0;
  }
  const endY = segments[total - 1].p2.world.y;
  for (let n = 0; n < 40; n++) {
    const seg = segments[total - 40 + n];
    const t = n / 40;
    seg.p2.world.y -= endY * t * t;
    if (n + 1 < 40) segments[total - 40 + n + 1].p1.world.y = seg.p2.world.y;
  }
  segments[total - 1].p2.world.y = 0;

  dressRoadside(segments, rand);
  placePickups(segments, rand);

  return {
    segments,
    length: total * SEGMENT_LENGTH,
    segmentAt(z) {
      const wrapped = ((z % this.length) + this.length) % this.length;
      return segments[Math.floor(wrapped / SEGMENT_LENGTH) % total];
    },
  };
}

function dressRoadside(segments, rand) {
  const total = segments.length;
  for (let n = 6; n < total; n += 2) {
    const seg = segments[n];
    const kinds = seg.zone.scenery;
    // A landmark every so often, ordinary dressing in between.
    if (n % 92 === 0) {
      seg.sprites.push({ kind: kinds[0], offset: rand() < 0.5 ? -2.6 : 2.6, scale: 2.6 });
      continue;
    }
    if (rand() < 0.72) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: kinds[1 + Math.floor(rand() * (kinds.length - 1))],
        offset: side * (1.45 + rand() * 1.5),
        scale: 0.8 + rand() * 0.9,
      });
    }
    if (rand() < 0.30) {
      const side = rand() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: kinds[Math.floor(rand() * kinds.length)],
        offset: side * (2.2 + rand() * 2.2),
        scale: 1.1 + rand() * 1.1,
      });
    }
  }
  // Start gantry furniture: flags either side of the line.
  for (const n of [2, 4]) {
    segments[n].sprites.push({ kind: 'flag', offset: -1.35, scale: 1.5 });
    segments[n].sprites.push({ kind: 'flag', offset: 1.35, scale: 1.5 });
  }
}

function placePickups(segments, rand) {
  const total = segments.length;
  // Item-box rows: three abreast, roughly every eighth of a lap, never on
  // the start straight so the grid gets away clean.
  for (let n = 40; n < total - 10; n += 46 + Math.floor(rand() * 14)) {
    for (const offset of [-0.62, 0, 0.62]) {
      segments[n].boxes.push({ offset, takenUntil: 0, spin: rand() * Math.PI * 2 });
    }
  }
  // Boost pads reward the brave line on corner exits.
  for (let n = 30; n < total - 10; n += 58 + Math.floor(rand() * 20)) {
    const seg = segments[n];
    seg.pad = { offset: seg.curve > 1 ? -0.55 : seg.curve < -1 ? 0.55 : 0 };
    segments[n + 1].pad = { offset: seg.pad.offset };
  }
}

export { ROAD_WIDTH };
