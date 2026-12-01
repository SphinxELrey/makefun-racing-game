// Starlight Grand Prix — game loop and race state. Phases: title, countdown,
// racing, paused, finished. The loop steps physics, laps, pickups and the
// camera, and hands the frame to the renderer.

import { RACE, PLAYER, RIVALS, KART, SCORE, VIEW, KMH } from './config.js';
import { makeCar, placeOnGrid, stepCar, collideCars, lapEvent, speedKmh } from './car.js';
import { gridSlot, trackLength, nearestSample, pointAt, sampleAt } from './track.js';
import { driveRival, recoverRival } from './rivals.js';
import { makePickups, updatePickups } from './pickups.js';
import { makeAudio } from './audio.js';
import { makeInput } from './input.js';
import { createRenderer } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const debugMode = params.has('debug');
const autopilot = params.has('autopilot'); // test driver: the player steers itself

const canvas = document.getElementById('game');
const renderer = createRenderer(canvas);
const input = makeInput();
input.attach();
const audio = makeAudio();

const state = {
  phase: 'title',
  cars: [],
  player: null,
  pickups: null,
  particles: [],
  skids: [],
  camera: { x: 1300, y: 875, scale: VIEW.titleScale },
  raceTime: 0,
  countdownStep: 0,
  countdownT: 0,
  banner: null,
  bannerLife: 0,
  results: null,
  muted: false,
  shotReady: false,
  titleT: 0,
  frozen: false, // staged screenshot scenes do not advance
};

function buildGrid() {
  const player = makeCar(PLAYER);
  const cars = [player];
  for (const def of RIVALS) cars.push(makeCar(def));
  cars.forEach((car, i) => placeOnGrid(car, gridSlot(i)));
  state.cars = cars;
  state.player = player;
  state.pickups = makePickups();
  state.particles = [];
  state.skids = [];
  state.raceTime = 0;
  state.countdownStep = 0;
  state.countdownT = 0;
  state.banner = null;
  state.bannerLife = 0;
  state.results = null;
  for (const car of cars) car.armed = false;
}

function burst(x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const v = speed * (0.4 + Math.random() * 0.8);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: 0.6 + Math.random() * 0.5,
      maxLife: 1.1,
      size: 2 + Math.random() * 4,
      color,
    });
  }
  if (state.particles.length > 320) state.particles.splice(0, state.particles.length - 320);
}

function onPickupEvent(car, kind, x, y) {
  if (kind === 'star') {
    burst(x, y, '#ffd76a', 14, 160);
    if (car === state.player) audio.pickup();
  } else if (kind === 'oil') {
    burst(x, y, '#7a5cff', 12, 120);
    if (car === state.player) audio.oil();
  } else if (kind === 'bump') {
    burst(x, y, '#c8ccd8', 8, 140);
    if (car === state.player) audio.bump();
  }
}

function progressOf(car) {
  const base = (car.lap - 1) * trackLength + car.s;
  return car.armed ? base : base - trackLength;
}

function updatePlaces() {
  const ranked = state.cars.slice().sort((a, b) => progressOf(b) - progressOf(a));
  ranked.forEach((car, i) => { car.place = i + 1; });
}

function finishRace() {
  state.phase = 'finished';
  const player = state.player;
  const totalTime = state.raceTime;
  player.finishTime = totalTime;
  // Rivals that have not finished yet get an estimated time from the gap.
  const myProgress = progressOf(player);
  for (const car of state.cars) {
    if (car === player || car.finished) continue;
    const gap = Math.max(0, myProgress - progressOf(car));
    car.finishTime = totalTime + 1.5 + gap / 420;
    car.finished = true;
  }
  const standings = state.cars.slice().sort((a, b) => (a.finishTime ?? 9999) - (b.finishTime ?? 9999));
  const place = standings.indexOf(player) + 1;
  let score = player.score + SCORE.win + (SCORE.position[place - 1] ?? 0);
  const bestLap = player.bestLap;
  const allBest = Math.min(...state.cars.map((c) => c.bestLap ?? Infinity));
  if (bestLap != null && bestLap <= allBest) score += SCORE.bestLap;
  player.score = score;
  state.results = {
    place,
    totalTime,
    bestLap,
    score,
    standings: standings.map((c) => ({ name: c.name, time: c.finishTime })),
  };
  audio.engineOff();
  audio.stopMusic();
  audio.fanfare();
}

function completeLap(car, now) {
  const lapTime = now - car.lapStart;
  car.lapTimes.push(lapTime);
  if (car.bestLap == null || lapTime < car.bestLap) car.bestLap = lapTime;
  car.lapStart = now;
  if (car.lap >= RACE.laps) {
    car.finished = true;
    car.finishTime = now;
    if (car === state.player) {
      finishRace();
      return;
    }
    return;
  }
  car.lap++;
  if (car === state.player) {
    car.score += SCORE.lap;
    state.banner = car.lap === RACE.laps ? 'FINAL LAP!' : `LAP ${car.lap}`;
    state.bannerLife = 1.6;
  }
}

function stepRace(dt) {
  state.raceTime += dt;
  const now = state.raceTime;
  const player = state.player;

  // Player (or the autopilot, when ?autopilot is set for testing).
  const drive = autopilot
    ? driveRival(player, { skill: 0.96, line: -10 }, progressOf(state.cars[1]), state.pickups.oil)
    : input.drive();
  stepCar(player, drive, dt, now);
  if (player.boosting && !state.wasBoosting) audio.boost();
  state.wasBoosting = player.boosting;
  if (player.boosting) {
    burst(player.x - Math.cos(player.angle) * 26, player.y - Math.sin(player.angle) * 26, '#ffb02e', 2, 60);
  }
  if (player.drifting) addSkid(player);
  if (player.offTrack && Math.abs(player.speed) > 120) {
    burst(player.x, player.y, '#5a6b4a', 1, 40);
  }

  // Rivals.
  const myProgress = progressOf(player);
  for (const car of state.cars) {
    if (car === player) continue;
    const def = RIVALS[state.cars.indexOf(car) - 1];
    const ctrl = driveRival(car, def, myProgress, state.pickups.oil);
    stepCar(car, ctrl, dt, now);
    if (car.drifting) addSkid(car);
    if (car.spinning > 0 && Math.abs(car.speed) < 30) recoverRival(car);
  }

  // Bumps between karts.
  for (let i = 0; i < state.cars.length; i++) {
    for (let j = i + 1; j < state.cars.length; j++) {
      collideCars(state.cars[i], state.cars[j]);
    }
  }

  updatePickups(state.pickups, state.cars, now, onPickupEvent);

  // Laps and wrong-way.
  for (const car of state.cars) {
    const ev = lapEvent(car, trackLength);
    if (ev === 'lap') {
      if (!car.armed) {
        car.armed = true;
        car.lapStart = now;
      } else {
        completeLap(car, now);
      }
    }
  }
  const ds = player.s - player.prevS;
  player.prevS = player.s;
  if (state.phase === 'racing') {
    if (player.speed > 90 && ds < -2 && Math.abs(ds) < trackLength * 0.4) {
      state.wrongWayT = (state.wrongWayT || 0) + dt;
    } else {
      state.wrongWayT = 0;
    }
    player.wrongWay = (state.wrongWayT || 0) > 0.6;
  }

  updatePlaces();

  // Camera follows the player with a lookahead in the direction of travel.
  const look = 0.22;
  const tx = player.x + player.vx * look;
  const ty = player.y + player.vy * look;
  const k = 1 - Math.exp(-4.5 * dt);
  state.camera.x += (tx - state.camera.x) * k;
  state.camera.y += (ty - state.camera.y) * k;
  state.camera.scale = VIEW.scale;

  // Banner and particles decay.
  if (state.bannerLife > 0) state.bannerLife -= dt;
  else state.banner = null;
  updateParticles(dt);
  audio.engine(Math.min(1, Math.abs(player.speed) / KART.maxSpeed), player.boosting);
}

function addSkid(car) {
  const bx = car.x - Math.cos(car.angle) * 14;
  const by = car.y - Math.sin(car.angle) * 14;
  const px = Math.cos(car.angle + Math.PI / 2);
  const py = Math.sin(car.angle + Math.PI / 2);
  for (const side of [-10, 10]) {
    const x1 = bx + px * side;
    const y1 = by + py * side;
    const x2 = x1 - car.vx * 0.03;
    const y2 = y1 - car.vy * 0.03;
    state.skids.push({ x1, y1, x2, y2, life: 1 });
  }
  if (state.skids.length > 220) state.skids.splice(0, state.skids.length - 220);
}

function updateParticles(dt) {
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 1 - 2 * dt;
    p.vy *= 1 - 2 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const s of state.skids) s.life -= dt * 0.12;
  state.skids = state.skids.filter((s) => s.life > 0);
}

function startCountdown() {
  buildGrid();
  state.phase = 'countdown';
  state.countdownT = 0;
  state.countdownStep = 0;
  audio.ensure();
  audio.resume();
  audio.beep(false);
}

function stepCountdown(dt) {
  state.countdownT += dt;
  const step = Math.min(3, Math.floor(state.countdownT / 0.75));
  if (step !== state.countdownStep) {
    state.countdownStep = step;
    audio.beep(step >= 3);
  }
  // Hold the karts on the grid, camera tight on the line.
  const player = state.player;
  state.camera.x += (player.x + 120 - state.camera.x) * (1 - Math.exp(-3 * dt));
  state.camera.y += (player.y - state.camera.y) * (1 - Math.exp(-3 * dt));
  state.camera.scale += (0.85 - state.camera.scale) * (1 - Math.exp(-3 * dt));
  if (state.countdownT >= 2.25) {
    state.phase = 'racing';
    state.raceTime = 0;
    for (const car of state.cars) {
      car.lapStart = 0;
      car.prevS = car.s;
    }
    state.banner = 'GO!';
    state.bannerLife = 1.2;
    audio.startMusic();
  }
}

function stepTitle(dt) {
  state.titleT += dt;
  const t = state.titleT;
  state.camera.x = 1300 + Math.cos(t * 0.06) * 180;
  state.camera.y = 875 + Math.sin(t * 0.06) * 120;
  state.camera.scale = VIEW.titleScale;
}

function frame(nowMs, lastMs) {
  const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastMs) / 1000));
  if (state.frozen) {
    // A staged screenshot scene: render the frozen frame, advance nothing.
    renderer.render(state);
    requestAnimationFrame((t) => frame(t, nowMs));
    return;
  }
  if (input.wasPressed('m')) {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
  }
  if (state.phase === 'title') {
    stepTitle(dt);
    if (input.wasPressed('enter') || input.wasPressed(' ')) startCountdown();
  } else if (state.phase === 'countdown') {
    stepCountdown(dt);
  } else if (state.phase === 'racing') {
    if (input.wasPressed('p')) {
      state.phase = 'paused';
    } else {
      stepRace(dt);
    }
  } else if (state.phase === 'paused') {
    if (input.wasPressed('p')) state.phase = 'racing';
    audio.engineOff();
  } else if (state.phase === 'finished') {
    if (input.wasPressed('r')) startCountdown();
    updateParticles(dt);
  }
  if (input.wasPressed('r') && (state.phase === 'racing' || state.phase === 'paused')) {
    startCountdown();
  }
  renderer.render(state);
  input.endFrame();
  requestAnimationFrame((t) => frame(t, nowMs));
}

// Click to start from the title screen, for mouse users.
canvas.addEventListener('click', () => {
  if (state.phase === 'title') startCountdown();
});

buildGrid();
state.phase = 'title';

if (shotName) {
  buildGrid();
  stageShot(state, shotName);
  renderer.render(state);
  state.shotReady = true;
  window.__shotReady = true;
}

if (debugMode) {
  window.__game = { state, trackLength, pointAt, sampleAt, progressOf };
  window.__shotReady = state.shotReady;
}

requestAnimationFrame((t) => frame(t, performance.now()));
