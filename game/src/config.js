// Lantern Bay Kart Cup — shared tuning: the four districts the track runs
// through, the eight racers on the grid, and the items they throw at each other.

export const VIEW = { width: 1280, height: 720 };
export const SEGMENT_LENGTH = 200;      // world units per road segment
export const RUMBLE = 3;                // segments per rumble-strip band
export const ROAD_HALF_WIDTH = 2100;    // world units from centre line to edge
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.84;       // 1 / tan(fov/2), tuned by eye
export const DRAW_DISTANCE = 110;       // segments drawn ahead of the player
export const TOTAL_LAPS = 3;
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

// Each district owns a quarter of the lap: sky, hills, ground, road paint and
// the roadside props change as you cross from one into the next, so a lap
// never looks the same for long.
export const DISTRICTS = [
  {
    name: 'Dawn Harbor',
    skyTop: '#2b4a7a', skyMid: '#e8906f', skyLow: '#ffd9a0',
    hillFar: '#5a6b9e', hillNear: '#3d5a52',
    groundA: '#4d8f6a', groundB: '#45825f',
    roadA: '#5b5f6e', roadB: '#545866', lane: '#f4ead2',
    rumbleA: '#e8e3d5', rumbleB: '#c94f4f', fog: '#f2c49b',
    props: ['lantern', 'crate', 'mast', 'barrel'],
  },
  {
    name: 'Bamboo Grove',
    skyTop: '#7ec8e3', skyMid: '#bfe8d8', skyLow: '#f4f7d9',
    hillFar: '#6fae7e', hillNear: '#3f7d4e',
    groundA: '#57a05a', groundB: '#4c9150',
    roadA: '#666a72', roadB: '#5e626a', lane: '#ffffff',
    rumbleA: '#f2f2e8', rumbleB: '#2e8b6e', fog: '#cfe8d2',
    props: ['bamboo', 'bamboo', 'stone', 'lantern'],
  },
  {
    name: 'Ember Dunes',
    skyTop: '#7a3b5e', skyMid: '#e06a4a', skyLow: '#ffc46b',
    hillFar: '#a85a44', hillNear: '#7d4034',
    groundA: '#d99a55', groundB: '#cf8f4c',
    roadA: '#6e5a52', roadB: '#65524a', lane: '#ffe9b8',
    rumbleA: '#f6e3c2', rumbleB: '#b03a2e', fog: '#f0b27a',
    props: ['cactus', 'rock', 'sign', 'barrel'],
  },
  {
    name: 'Neon Night Market',
    skyTop: '#141433', skyMid: '#33255e', skyLow: '#6e3a7a',
    hillFar: '#2a2a52', hillNear: '#1d2b3a',
    groundA: '#2e4a4a', groundB: '#294242',
    roadA: '#3c3f52', roadB: '#363949', lane: '#8ef2ff',
    rumbleA: '#e8f6ff', rumbleB: '#ff4f9a', fog: '#4a3a6e',
    props: ['stall', 'lantern', 'sign', 'crate'],
  },
];

// The grid: you plus seven rivals. skill scales top speed and cornering,
// aggression scales how eagerly they use items and barge for the racing line.
export const RACERS = [
  { name: 'YOU',   color: '#e63946', accent: '#ffd166', skill: 1.0,  aggression: 0.5 },
  { name: 'PIP',   color: '#2a9d8f', accent: '#f4f1de', skill: 0.965, aggression: 0.45 },
  { name: 'MARLO', color: '#4361ee', accent: '#8ef2ff', skill: 0.978, aggression: 0.6 },
  { name: 'SUKI',  color: '#ff8fab', accent: '#5e2b4a', skill: 0.972, aggression: 0.55 },
  { name: 'BRUNO', color: '#f77f00', accent: '#3a2a1a', skill: 0.958, aggression: 0.8 },
  { name: 'WREN',  color: '#7b2cbf', accent: '#ffd6ff', skill: 0.985, aggression: 0.5 },
  { name: 'OTTO',  color: '#588157', accent: '#dad7cd', skill: 0.95,  aggression: 0.65 },
  { name: 'ZARA',  color: '#e9c46a', accent: '#264653', skill: 0.99,  aggression: 0.7 },
];

// Items come out of the floating lantern boxes. Chili is a straight boost,
// Bubble wraps you against one hit, Coconut drops behind you as a hazard,
// and the Kite lifts you into a long glide-boost over the rough stuff.
export const ITEMS = {
  chili:   { label: 'CHILI BOOST', icon: '🌶', color: '#e63946' },
  bubble:  { label: 'BUBBLE',      icon: '🫧', color: '#8ef2ff' },
  coconut: { label: 'COCONUT',     icon: '🥥', color: '#8a5a3b' },
  kite:    { label: 'KITE GLIDE',  icon: '🪁', color: '#ffd166' },
};

export const DIFFICULTIES = [
  { name: 'SUNDAY', rivalSpeed: 0.93, itemRate: 0.5 },
  { name: 'CUP',    rivalSpeed: 1.0,  itemRate: 0.8 },
  { name: 'TYPHOON', rivalSpeed: 1.045, itemRate: 1.15 },
];

// Paint choices for the player's kart on the menu.
export const PAINTS = ['#e63946', '#2a9d8f', '#4361ee', '#ff8fab', '#f77f00', '#7b2cbf', '#e9c46a', '#f1fa8c'];
