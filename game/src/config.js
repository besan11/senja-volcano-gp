// SENJA GP — config.js
// One job: every tunable number, track and car of the game. No logic here,
// only data, so a balance change is one edit in one place.

export const VIEW = {
  width: 1280,
  height: 720,
  // Pseudo-3D camera: height above the road and field of view. The road
  // renderer in render.js uses these to project world points to the screen.
  cameraHeight: 1050,
  fieldOfView: 100,
  drawDistance: 220,
};

export const ROAD = {
  segmentLength: 200, // world units per road segment
  rumbleLength: 3, // segments per rumble stripe
  roadWidth: 2100, // half-width of the road in world units
  lanes: 3,
};

export const RACE = {
  laps: 3,
  rivals: 7,
  // Player top speed in world units per second (shown as km/h in the HUD).
  maxSpeed: 12200,
  accel: 6200,
  brake: 14000,
  decel: 3200,
  offRoadDecel: 9000,
  offRoadLimit: 8200,
  centrifugal: 0.32, // how hard a curve throws the car outward
  nitroBoost: 1.42, // top-speed multiplier while nitro burns
  nitroDrain: 34, // meter points per second while boosting
  nitroGain: 6, // meter points per second while racing clean
  driftGain: 26, // extra nitro meter per second while drifting
  slipstreamBoost: 1.12, // top-speed multiplier in a rival's wake
  collisionSlow: 0.45, // speed kept after hitting a rival
};

// A track section: enter/hold/leave are segment counts, curve is -6..6
// (negative bends left), hill is the elevation change across the section.
export const TRACKS = [
  {
    id: 'volcano',
    name: 'VOLCANO COAST',
    tagline: 'Sunset cliffs, volcano hairpin',
    sky: ['#2b1a4e', '#7a2d5e', '#e2603f', '#ffb347'],
    sun: '#ffd97a',
    ground: ['#3d2b52', '#33244a'],
    road: ['#3a3a44', '#383842'],
    grass: ['#7a4a2b', '#6e4226'],
    rumble: ['#e8e4da', '#c0392b'],
    mountain: '#241633',
    fog: '#e2603f',
    sections: [
      { enter: 25, hold: 25, leave: 25, curve: 0, hill: 0 },
      { enter: 30, hold: 30, leave: 30, curve: 2, hill: 18 },
      { enter: 20, hold: 40, leave: 20, curve: -4, hill: -12 },
      { enter: 40, hold: 20, leave: 40, curve: 0, hill: 26 },
      { enter: 25, hold: 35, leave: 25, curve: 5, hill: -20 },
      { enter: 30, hold: 30, leave: 30, curve: -2, hill: 0 },
      { enter: 20, hold: 20, leave: 20, curve: -6, hill: 10 },
      { enter: 50, hold: 50, leave: 50, curve: 0, hill: -14 },
      { enter: 25, hold: 25, leave: 25, curve: 3, hill: 0 },
      { enter: 30, hold: 30, leave: 30, curve: -3, hill: 8 },
    ],
  },
  {
    id: 'dunes',
    name: 'DUNE SUNSET',
    tagline: 'Long desert sweepers, blind crest',
    sky: ['#1d2b53', '#4a3a7a', '#c96f2e', '#ffcf5e'],
    sun: '#fff3b0',
    ground: ['#8a5a2e', '#7d5028'],
    road: ['#3d3a3f', '#3a373c'],
    grass: ['#c98f4a', '#bd8342'],
    rumble: ['#f2ead8', '#20304a'],
    mountain: '#3a2440',
    fog: '#c96f2e',
    sections: [
      { enter: 40, hold: 60, leave: 40, curve: 0, hill: 0 },
      { enter: 40, hold: 40, leave: 40, curve: 3, hill: 22 },
      { enter: 30, hold: 30, leave: 30, curve: 3, hill: -30 },
      { enter: 50, hold: 30, leave: 50, curve: -2, hill: 0 },
      { enter: 30, hold: 50, leave: 30, curve: -5, hill: 14 },
      { enter: 60, hold: 60, leave: 60, curve: 0, hill: -8 },
      { enter: 25, hold: 25, leave: 25, curve: 4, hill: 30 },
      { enter: 40, hold: 40, leave: 40, curve: -4, hill: -22 },
    ],
  },
  {
    id: 'harbor',
    name: 'NEON HARBOR',
    tagline: 'Night docks, neon, tight chicanes',
    sky: ['#050510', '#0d1030', '#1d2a5e', '#27397a'],
    sun: '#9fd8ff',
    ground: ['#101020', '#0c0c1a'],
    road: ['#26262e', '#232329'],
    grass: ['#1c2f4a', '#182741'],
    rumble: ['#e8f4ff', '#ff2e88'],
    mountain: '#0a0a18',
    fog: '#1d2a5e',
    sections: [
      { enter: 20, hold: 20, leave: 20, curve: 0, hill: 0 },
      { enter: 15, hold: 15, leave: 15, curve: 4, hill: 0 },
      { enter: 15, hold: 15, leave: 15, curve: -4, hill: 0 },
      { enter: 20, hold: 20, leave: 20, curve: 2, hill: 10 },
      { enter: 15, hold: 15, leave: 15, curve: -2, hill: -10 },
      { enter: 20, hold: 30, leave: 20, curve: 6, hill: 0 },
      { enter: 20, hold: 20, leave: 20, curve: -6, hill: 0 },
      { enter: 40, hold: 40, leave: 40, curve: 0, hill: 0 },
      { enter: 15, hold: 15, leave: 15, curve: 3, hill: 6 },
      { enter: 15, hold: 15, leave: 15, curve: -3, hill: -6 },
    ],
  },
];

// Player cars: each plays differently (criterion 2). topSpeed and accel are
// multipliers on RACE, grip lowers how much a curve throws the car out.
export const CARS = [
  {
    id: 'kancil',
    name: 'KANCIL GT',
    desc: 'Balanced — easy to drive',
    body: '#e63b2e',
    dark: '#8f1d14',
    trim: '#ffd23e',
    topSpeed: 1.0,
    accel: 1.0,
    grip: 1.0,
    spoiler: 'wing',
  },
  {
    id: 'komodo',
    name: 'KOMODO S',
    desc: 'Top speed — slides wide',
    body: '#1f8fff',
    dark: '#0d4d99',
    trim: '#e8f4ff',
    topSpeed: 1.09,
    accel: 0.92,
    grip: 0.82,
    spoiler: 'fin',
  },
  {
    id: 'garuda',
    name: 'GARUDA R',
    desc: 'Grip + launch — sticks to the road',
    body: '#22c55e',
    dark: '#0f6b32',
    trim: '#0b0b0b',
    topSpeed: 0.96,
    accel: 1.14,
    grip: 1.18,
    spoiler: 'duck',
  },
];

// Rival drivers: distinct colours and silhouettes so the field reads at a
// glance, and distinct skill so the pack stays close for a whole race.
export const RIVALS = [
  { name: 'WREN', body: '#ff7a1a', dark: '#8a3c00', skill: 1.01, spoiler: 'wing' },
  { name: 'MIRA', body: '#c026d3', dark: '#6b0f7a', skill: 1.0, spoiler: 'fin' },
  { name: 'DARA', body: '#facc15', dark: '#8a6d00', skill: 0.99, spoiler: 'duck' },
  { name: 'BAYU', body: '#0ea5e9', dark: '#075985', skill: 0.98, spoiler: 'wing' },
  { name: 'SARI', body: '#f472b6', dark: '#9d174d', skill: 0.97, spoiler: 'fin' },
  { name: 'JAKA', body: '#a3e635', dark: '#4d7c0f', skill: 0.96, spoiler: 'duck' },
  { name: 'LALA', body: '#94a3b8', dark: '#475569', skill: 0.945, spoiler: 'wing' },
];

export const HUD = {
  // Speed shown in the HUD: world units per second -> km/h.
  kmh: 0.016,
};
