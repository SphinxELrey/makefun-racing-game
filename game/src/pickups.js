// Pickups and hazards on the track: boost stars to collect, oil slicks to
// avoid, and tyre stacks guarding the corners. Placement is fixed by arc
// fraction, so a staged screenshot always finds them in the same place.

import { PICKUPS, KART } from './config.js';
import { pointAt, trackLength } from './track.js';

const STAR_SPOTS = [
  { at: 0.1, side: -40 },
  { at: 0.22, side: 35 },
  { at: 0.31, side: -30 },
  { at: 0.44, side: 40 },
  { at: 0.55, side: -35 },
  { at: 0.63, side: 30 },
  { at: 0.76, side: -40 },
  { at: 0.88, side: 35 },
];

const OIL_SPOTS = [
  { at: 0.16, side: 58 },
  { at: 0.28, side: -60 },
  { at: 0.48, side: 55 },
  { at: 0.6, side: -58 },
  { at: 0.84, side: 60 },
];

// Tyre stacks sit just inside the road edge at the sharpest corners.
const BARRIER_SPOTS = [
  { at: 0.35, side: -58 },
  { at: 0.36, side: -58 },
  { at: 0.52, side: 58 },
  { at: 0.53, side: 58 },
  { at: 0.68, side: -58 },
];

function spotOnTrack(spot) {
  const p = pointAt(spot.at * trackLength);
  const nx = Math.cos(p.angle + Math.PI / 2);
  const ny = Math.sin(p.angle + Math.PI / 2);
  return { x: p.x + nx * spot.side, y: p.y + ny * spot.side };
}

export function makePickups() {
  return {
    stars: STAR_SPOTS.map((spot) => ({
      ...spotOnTrack(spot),
      taken: false,
      respawnAt: 0,
    })),
    oil: OIL_SPOTS.map((spot) => ({ ...spotOnTrack(spot) })),
    barriers: BARRIER_SPOTS.map((spot) => ({ ...spotOnTrack(spot), r: 22 })),
  };
}

// Check every kart against every pickup. `onEvent(car, kind, x, y)` fires for
// 'star' (collected), 'oil' (spun out) and 'bump' (hit a tyre stack).
export function updatePickups(pickups, cars, now, onEvent) {
  for (const star of pickups.stars) {
    if (star.taken) {
      if (now >= star.respawnAt) star.taken = false;
      continue;
    }
    for (const car of cars) {
      const d = Math.hypot(car.x - star.x, car.y - star.y);
      if (d < KART.radius + 26) {
        star.taken = true;
        star.respawnAt = now + PICKUPS.starRespawn;
        car.boost = Math.min(100, car.boost + PICKUPS.starBoost);
        car.score += 100;
        onEvent(car, 'star', star.x, star.y);
        break;
      }
    }
  }
  for (const slick of pickups.oil) {
    for (const car of cars) {
      if (car.spinning > 0) continue;
      const d = Math.hypot(car.x - slick.x, car.y - slick.y);
      if (d < KART.radius + 22) {
        car.spinning = KART.spinTime;
        car.speed *= 0.55;
        onEvent(car, 'oil', slick.x, slick.y);
      }
    }
  }
  for (const tyre of pickups.barriers) {
    for (const car of cars) {
      const d = Math.hypot(car.x - tyre.x, car.y - tyre.y);
      const min = KART.radius + tyre.r;
      if (d < min && d > 0) {
        const nx = (car.x - tyre.x) / d;
        const ny = (car.y - tyre.y) / d;
        car.x = tyre.x + nx * min;
        car.y = tyre.y + ny * min;
        car.vx += nx * 120;
        car.vy += ny * 120;
        car.speed *= 0.7;
        onEvent(car, 'bump', tyre.x, tyre.y);
      }
    }
  }
}
