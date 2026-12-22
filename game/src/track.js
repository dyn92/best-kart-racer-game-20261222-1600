// The Lantern Bay circuit: a loop of road segments built from straights,
// curves and hills. Each segment knows its district (for paint and props),
// any roadside props, item lanterns, boost pads and dropped hazards.

import { DISTRICTS, SEGMENT_LENGTH } from './config.js';

export const CURVE = { none: 0, easy: 2, medium: 4, hard: 6 };
export const HILL = { none: 0, low: 18, medium: 36, high: 58 };
export const LENGTH = { short: 24, medium: 44, long: 70 };

// Deterministic little random source so every visitor races the same track
// dressing and the screenshots are reproducible.
export function makeRng(seed) {
  let state = seed >>> 0 || 1;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

export function buildTrack(seed = 20261222) {
  const rng = makeRng(seed);
  const segments = [];
  let lastY = 0;

  const addSegment = (curve, y) => {
    const n = segments.length;
    segments.push({
      index: n,
      curve,
      p1: { world: { y: lastY, z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
      p2: { world: { y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
      sprites: [],
      karts: [],
      lanterns: [],   // item boxes: { offset, taken, respawnAt }
      pads: [],       // boost pads: { offset }
      hazards: [],    // dropped coconuts: { offset, owner, bornAt }
      district: 0,
      shortcut: false,
    });
    lastY = y;
  };

  const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
  const addRoad = (enter, hold, leave, curve, hill) => {
    const startY = lastY;
    const endY = startY + hill * SEGMENT_LENGTH;
    const total = enter + hold + leave;
    for (let n = 0; n < enter; n++) addSegment(easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
    for (let n = 0; n < hold; n++) addSegment(curve, easeInOut(startY, endY, (enter + n) / total));
    for (let n = 0; n < leave; n++) addSegment(easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  };
  const straight = (len = LENGTH.medium) => addRoad(len, len, len, CURVE.none, HILL.none);
  const hillRoad = (len, hill) => addRoad(len, len, len, CURVE.none, hill);
  const curveRoad = (len, curve, hill = HILL.none) => addRoad(len, len, len, curve, hill);
  const sCurves = () => {
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, HILL.none);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.medium, HILL.low);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, CURVE.easy, -HILL.low);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.medium, HILL.medium);
    addRoad(LENGTH.medium, LENGTH.medium, LENGTH.medium, -CURVE.easy, -HILL.medium);
  };

  // The lap, district by district. Dawn Harbor is gentle, Bamboo Grove
  // twists, Ember Dunes climbs and drops, the Night Market is fast and tight.
  straight(LENGTH.long);                       // start/finish straight
  curveRoad(LENGTH.medium, CURVE.easy, HILL.low);
  hillRoad(LENGTH.medium, HILL.medium);
  curveRoad(LENGTH.long, -CURVE.medium, -HILL.medium);
  sCurves();                                   // Bamboo Grove esses
  curveRoad(LENGTH.medium, CURVE.hard, HILL.low);
  straight(LENGTH.short);
  curveRoad(LENGTH.long, -CURVE.easy, HILL.high);   // Ember Dunes climb
  hillRoad(LENGTH.short, -HILL.high);               // the big drop
  curveRoad(LENGTH.medium, CURVE.medium, HILL.medium);
  curveRoad(LENGTH.medium, -CURVE.hard, -HILL.medium);
  straight(LENGTH.medium);                          // Night Market run
  curveRoad(LENGTH.short, CURVE.hard);
  curveRoad(LENGTH.short, -CURVE.hard);
  sCurves();
  curveRoad(LENGTH.long, CURVE.easy, -HILL.low);    // sweep back to the harbor

  // Close the loop vertically so the finish meets the start seamlessly.
  const closing = segments.length;
  const dropPer = lastY / closing;
  segments.forEach((seg, i) => {
    seg.p1.world.y -= dropPer * i;
    seg.p2.world.y -= dropPer * (i + 1);
  });
  segments[closing - 1].p2.world.y = 0;

  const total = segments.length;
  const trackLength = total * SEGMENT_LENGTH;

  // Districts by quarter of the lap, props scattered by the seeded rng.
  for (const seg of segments) {
    seg.district = Math.min(3, Math.floor((seg.index / total) * 4));
    const district = DISTRICTS[seg.district];
    if (seg.index % 2 === 0 && rng() < 0.82) {
      const side = rng() < 0.5 ? -1 : 1;
      seg.sprites.push({
        kind: district.props[Math.floor(rng() * district.props.length)],
        offset: side * (1.7 + rng() * 2.6),
        scale: 0.8 + rng() * 0.7,
      });
    }
    if (seg.index % 5 === 2 && rng() < 0.5) {
      seg.sprites.push({
        kind: district.props[Math.floor(rng() * district.props.length)],
        offset: (rng() < 0.5 ? -1 : 1) * (3.4 + rng() * 3),
        scale: 1.1 + rng() * 0.9,
      });
    }
  }

  // Item lanterns in rows of three, boost pads on the exits of fast corners,
  // and a dirt shortcut through the Bamboo Grove that skips the esses' bite:
  // off-road there does not slow you, but the line is narrow and blind.
  for (let i = 40; i < total; i += 118) {
    for (const offset of [-0.55, 0, 0.55]) {
      segments[i % total].lanterns.push({ offset, taken: false, respawnAt: 0 });
    }
  }
  for (let i = 90; i < total; i += 128) {
    segments[i % total].pads.push({ offset: (i % 256 === 90) ? -0.4 : 0.4 });
    segments[(i + 2) % total].pads.push({ offset: (i % 256 === 90) ? -0.4 : 0.4 });
  }
  const groveStart = Math.floor(total * 0.27);
  for (let i = groveStart; i < groveStart + 46 && i < total; i++) segments[i].shortcut = true;

  return { segments, total, trackLength, segmentLength: SEGMENT_LENGTH };
}

export function segmentAt(track, z) {
  const n = track.segments.length;
  const idx = Math.floor(z / SEGMENT_LENGTH) % n;
  return track.segments[(idx + n) % n];
}

export function districtAt(track, z) {
  return DISTRICTS[segmentAt(track, z).district];
}

// Signed distance from a to b along the loop, in world units.
export function loopDistance(track, from, to) {
  let d = (to - from) % track.trackLength;
  if (d > track.trackLength / 2) d -= track.trackLength;
  if (d < -track.trackLength / 2) d += track.trackLength;
  return d;
}
