// Starlight Grand Prix — tuning and constants.
// Every number that shapes how the race feels lives here, so the rest of the
// code reads as intent rather than magic numbers.

export const WORLD = {
  width: 2600,
  height: 1750,
};

// The circuit: control points of a closed Catmull-Rom loop. The shape is a
// long bottom straight, a tight right hairpin, S-curves across the top and a
// sweeping left side — a track you can recognise from one screenshot.
export const TRACK_CONTROL = [
  [500, 1350],
  [1100, 1380],
  [1750, 1350],
  [2150, 1150],
  [2200, 800],
  [2050, 520],
  [1700, 420],
  [1350, 560],
  [1050, 380],
  [700, 420],
  [420, 650],
  [350, 1000],
];

export const TRACK = {
  halfWidth: 78,
  samples: 1400, // centreline samples around the loop
  startSample: 0, // start/finish line sits at sample 0
};

export const RACE = {
  laps: 3,
  rivals: 3,
  countdownSeconds: 3,
};

// Player kart physics. Speeds are px/s; display km/h is speed * KMH.
export const KART = {
  radius: 20,
  accel: 420,
  brake: 620,
  reverseMax: 160,
  maxSpeed: 540,
  boostMaxSpeed: 720,
  boostAccel: 900,
  offTrackMaxSpeed: 260,
  steerRate: 2.6, // radians per second at full lock, scaled by speed
  grip: 6.0, // how fast velocity aligns to heading (higher = less drift)
  driftGrip: 2.2, // grip while steering hard at speed
  drag: 0.35, // per-second speed decay from air resistance
  offTrackDrag: 1.6,
  spinTime: 0.7, // seconds of lost control after an oil slick
  boostDrain: 45, // boost meter points per second while boosting
  boostGainStar: 45, // boost meter points per star pickup
};

export const KMH = 0.36; // display speed = px/s * KMH

// Rival karts: same physics, different paint and temperament.
export const RIVALS = [
  { name: 'Vega', color: '#ff4d8d', dark: '#a3134e', skill: 0.97, line: -34 },
  { name: 'Orion', color: '#ffb02e', dark: '#a86a00', skill: 0.93, line: 30 },
  { name: 'Lyra', color: '#7dff5e', dark: '#2f9e1e', skill: 0.89, line: 0 },
];

export const PLAYER = {
  name: 'Nova',
  color: '#37c8ff',
  dark: '#0b6ea8',
};

export const PICKUPS = {
  stars: 8, // boost stars around the track
  oil: 5, // oil slicks
  starRespawn: 8, // seconds before a collected star returns
  starBoost: 45,
};

export const SCORE = {
  lap: 500,
  star: 100,
  win: 2000,
  position: [1500, 1000, 600, 300], // by finishing place
  bestLap: 400,
};

export const VIEW = {
  width: 1280,
  height: 720,
  scale: 0.92, // camera zoom while racing
  titleScale: 0.42, // zoomed-out camera on the title screen
};
