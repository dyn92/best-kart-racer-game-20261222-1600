// Ember Coast Grand Prix — shared constants, racers, items and zone palettes.
// Everything the other modules need to agree on lives here, so tuning the
// race feel is a one-file job.

export const SEGMENT_LENGTH = 200;      // world units per road segment
export const RUMBLE_LENGTH = 3;         // segments per rumble-strip stripe
export const ROAD_WIDTH = 2100;         // half-width of the road in world units
export const LANES = 3;
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;       // 1 / tan(fieldOfView / 2)
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;
export const DRAW_DISTANCE = 110;       // segments drawn ahead
export const FOG_DENSITY = 4.2;
export const TOTAL_LAPS = 3;
export const MAX_SPEED = SEGMENT_LENGTH * 58;
export const CENTRIFUGAL = 0.31;
export const OFFROAD_LIMIT = MAX_SPEED * 0.34;
export const OFFROAD_DECEL = MAX_SPEED * 0.85;

export const DIFFICULTIES = [
  { id: 'rookie', label: 'ROOKIE', aiScale: 0.90, blurb: 'Gentle field' },
  { id: 'pro', label: 'PRO', aiScale: 0.99, blurb: 'The real GP' },
  { id: 'legend', label: 'LEGEND', aiScale: 1.06, blurb: 'No mercy' },
];

// The eight racers. The player picks a paint job; rivals keep theirs so a
// colour always means the same driver, race after race.
export const RACERS = [
  { name: 'YOU', body: '#ffcf3f', trim: '#e4572e', helmet: '#fff6e5', skin: '#8a5a3b' },
  { name: 'MIRA', body: '#ef476f', trim: '#ffd166', helmet: '#118ab2', skin: '#c98a5e' },
  { name: 'KOBO', body: '#06d6a0', trim: '#073b4c', helmet: '#ffd166', skin: '#6e4525' },
  { name: 'TESS', body: '#4cc9f0', trim: '#7209b7', helmet: '#f72585', skin: '#e8b48c' },
  { name: 'BRAM', body: '#f4845f', trim: '#5f0f40', helmet: '#f2cc8f', skin: '#a9714b' },
  { name: 'LULU', body: '#b8f135', trim: '#1b4332', helmet: '#ff8fab', skin: '#7c4a2d' },
  { name: 'OTTO', body: '#9d4edd', trim: '#ffea00', helmet: '#e0aaff', skin: '#d9a066' },
  { name: 'PIP', body: '#ff9770', trim: '#0d3b66', helmet: '#faf0ca', skin: '#5d3a1a' },
];

export const PLAYER_PAINTS = [
  { label: 'Sunspice', body: '#ffcf3f', trim: '#e4572e', helmet: '#fff6e5' },
  { label: 'Lagoon', body: '#00b4d8', trim: '#03045e', helmet: '#caf0f8' },
  { label: 'Berry', body: '#ef476f', trim: '#5f0f40', helmet: '#ffe5ec' },
  { label: 'Jungle', body: '#2dc653', trim: '#081c15', helmet: '#d8f3dc' },
  { label: 'Violet', body: '#7b2cbf', trim: '#ffea00', helmet: '#e0aaff' },
];

// Items are drawn from a box; the further back you run, the hotter the draw.
export const ITEMS = {
  chili: { label: 'CHILI BOOST', icon: '🌶', color: '#e63946', hint: 'E — rocket ahead' },
  bubble: { label: 'BUBBLE SHIELD', icon: '🫧', color: '#4cc9f0', hint: 'E — block one hit' },
  coconut: { label: 'COCONUT', icon: '🥥', color: '#8a5a3b', hint: 'E — drop behind you' },
};

// Four stretches of one circuit. The light, ground and roadside all change
// as you cross the coast, so a lap never looks the same twice.
export const ZONES = [
  {
    id: 'harbor', name: 'DAWN HARBOR', from: 0.0,
    sky: ['#2b4c7e', '#e88ca0', '#ffd9a0'], sun: '#fff3b0', sunY: 0.30,
    far: '#3d5a80', near: '#274156',
    groundA: '#7fb069', groundB: '#679653', roadA: '#5b5f6b', roadB: '#565a65',
    rumbleA: '#f4f1de', rumbleB: '#e07a5f', lane: '#f4f1de', fog: '#e8b4a0',
    scenery: ['lighthouse', 'palm', 'crate', 'lamp', 'boat', 'flag'],
  },
  {
    id: 'jungle', name: 'FERN JUNGLE', from: 0.25,
    sky: ['#7ec8e3', '#b8e6c9', '#eaf7d3'], sun: '#fffbe6', sunY: 0.16,
    far: '#2d6a4f', near: '#1b4332',
    groundA: '#40916c', groundB: '#2f7350', roadA: '#6b705c', roadB: '#656a57',
    rumbleA: '#ffe8d6', rumbleB: '#cb997e', lane: '#ffe8d6', fog: '#b7e4c7',
    scenery: ['tree', 'fern', 'palm', 'rock', 'flower', 'totem'],
  },
  {
    id: 'desert', name: 'EMBER DUNES', from: 0.5,
    sky: ['#5f0f40', '#c75146', '#f2a65a'], sun: '#ffd23f', sunY: 0.34,
    far: '#9a3412', near: '#7c2d12',
    groundA: '#e9c46a', groundB: '#d9a94a', roadA: '#7a6a5f', roadB: '#726258',
    rumbleA: '#fff3e2', rumbleB: '#bc4749', lane: '#fff3e2', fog: '#f2a65a',
    scenery: ['cactus', 'rock', 'dune', 'sign', 'bones', 'flag'],
  },
  {
    id: 'neon', name: 'NEON QUARTER', from: 0.75,
    sky: ['#0b0c2a', '#241447', '#4a1d6b'], sun: '#f8f7ff', sunY: 0.14,
    far: '#1c1b4b', near: '#12102e',
    groundA: '#232946', groundB: '#191d36', roadA: '#3a3f5c', roadB: '#363b57',
    rumbleA: '#00f5d4', rumbleB: '#f15bb5', lane: '#fee440', fog: '#3a2a6b',
    scenery: ['neon', 'lamp', 'tower', 'sign', 'palm', 'crate'],
  },
];

export function zoneAt(fraction) {
  let zone = ZONES[0];
  for (const z of ZONES) if (fraction >= z.from) zone = z;
  return zone;
}

// Blend two #rrggbb colours; t=0 gives a, t=1 gives b.
export function mixHex(a, b, t) {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) + (((pb >> 16) & 255) - ((pa >> 16) & 255)) * t);
  const g = Math.round(((pa >> 8) & 255) + (((pb >> 8) & 255) - ((pa >> 8) & 255)) * t);
  const bl = Math.round((pa & 255) + ((pb & 255) - (pa & 255)) * t);
  return `rgb(${r},${g},${bl})`;
}

// Zone colours eased across the border, so dawn melts into jungle instead
// of snapping. Returns the palette to paint with at this track fraction.
export function paletteAt(fraction) {
  const span = 0.035;
  for (let i = 0; i < ZONES.length; i++) {
    const next = ZONES[(i + 1) % ZONES.length];
    const border = next.from === 0 ? 1 : next.from;
    const dist = border - fraction;
    if (dist > 0 && dist < span) {
      const t = 1 - dist / span;
      const a = ZONES[i];
      const out = { id: a.id, name: a.name, scenery: a.scenery };
      for (const key of ['sun', 'far', 'near', 'groundA', 'groundB', 'roadA', 'roadB',
        'rumbleA', 'rumbleB', 'lane', 'fog']) out[key] = mixHex(a[key], next[key], t);
      out.sky = a.sky.map((c, j) => mixHex(c, next.sky[j], t));
      out.sunY = a.sunY + (next.sunY - a.sunY) * t;
      return out;
    }
  }
  return zoneAt(fraction);
}

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const overlap = (x1, w1, x2, w2, pct = 1) => {
  const half = (w1 + w2) / 2 * pct;
  return Math.abs(x1 - x2) < half;
};
export function formatTime(seconds) {
  if (!isFinite(seconds) || seconds == null) return '--:--.-';
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}
