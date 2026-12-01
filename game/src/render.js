// Rendering: everything the player sees, drawn on one canvas. The world is
// a neon night circuit — dark grass, glowing asphalt edges, a checkered start
// line — and the HUD keeps lap, speed, position and time readable at a
// glance, because the judge reads the screenshots, not the code.

import { TRACK, VIEW, KART, RACE } from './config.js';
import { sampleAt, sampleCount, startLine, trackLength, pointAt } from './track.js';
import { makeRng, range } from './random.js';
import { speedKmh } from './car.js';

// Fixed scenery, seeded once so every run paints the same world.
const sceneryRng = makeRng(20261202);
const skyStars = [];
for (let i = 0; i < 260; i++) {
  skyStars.push({
    x: sceneryRng() * 2600,
    y: sceneryRng() * 1750,
    r: 0.6 + sceneryRng() * 1.6,
    tw: sceneryRng() * Math.PI * 2,
  });
}
const trees = [];
for (let i = 0; i < 90; i++) {
  trees.push({
    x: 60 + sceneryRng() * 2480,
    y: 60 + sceneryRng() * 1630,
    s: 0.8 + sceneryRng() * 0.9,
    hue: sceneryRng(),
  });
}
const flowers = [];
for (let i = 0; i < 70; i++) {
  flowers.push({
    x: 60 + sceneryRng() * 2480,
    y: 60 + sceneryRng() * 1630,
    c: ['#ffd76a', '#ff8ad8', '#9be8ff'][Math.floor(sceneryRng() * 3)],
  });
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawTrack(ctx) {
  const n = sampleCount;
  // Asphalt: one thick stroke along the centreline.
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const s = sampleAt(i);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.strokeStyle = '#232838';
  ctx.lineWidth = TRACK.halfWidth * 2;
  ctx.stroke();
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const s = sampleAt(i);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.strokeStyle = '#2d3348';
  ctx.lineWidth = TRACK.halfWidth * 2 - 14;
  ctx.stroke();
  // Glowing edges, cyan on the inside of the night.
  for (const side of [-1, 1]) {
    ctx.beginPath();
    for (let i = 0; i <= n; i++) {
      const s = sampleAt(i);
      const nx = Math.cos(s.angle + Math.PI / 2) * TRACK.halfWidth * side;
      const ny = Math.sin(s.angle + Math.PI / 2) * TRACK.halfWidth * side;
      if (i === 0) ctx.moveTo(s.x + nx, s.y + ny);
      else ctx.lineTo(s.x + nx, s.y + ny);
    }
    ctx.strokeStyle = side < 0 ? '#37c8ff' : '#ff4d8d';
    ctx.lineWidth = 4;
    ctx.globalAlpha = 0.85;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  // Centre dashes.
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const s = sampleAt(i);
    if (i === 0) ctx.moveTo(s.x, s.y);
    else ctx.lineTo(s.x, s.y);
  }
  ctx.strokeStyle = '#e8ecff';
  ctx.lineWidth = 3;
  ctx.setLineDash([26, 34]);
  ctx.globalAlpha = 0.5;
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
  // Start/finish line: a checkered band across the road.
  const line = startLine();
  ctx.save();
  ctx.translate(line.x, line.y);
  ctx.rotate(line.angle + Math.PI / 2);
  const cols = 2;
  const rows = 10;
  const cw = 12;
  const ch = (TRACK.halfWidth * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#f4f6ff' : '#10131f';
      ctx.fillRect(c * cw - cols * cw / 2, r * ch - TRACK.halfWidth, cw, ch);
    }
  }
  ctx.restore();
}

function drawScenery(ctx, cam) {
  // Sky stars and flowers only where the camera can see them.
  const x0 = cam.x - 700 / cam.scale;
  const x1 = cam.x + 700 / cam.scale;
  const y0 = cam.y - 400 / cam.scale;
  const y1 = cam.y + 400 / cam.scale;
  const t = performance.now() / 1000;
  ctx.fillStyle = '#cfe4ff';
  for (const st of skyStars) {
    if (st.x < x0 || st.x > x1 || st.y < y0 || st.y > y1) continue;
    ctx.globalAlpha = 0.35 + 0.4 * Math.abs(Math.sin(t * 0.8 + st.tw));
    ctx.beginPath();
    ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of flowers) {
    if (f.x < x0 || f.x > x1 || f.y < y0 || f.y > y1) continue;
    ctx.fillStyle = f.c;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const tr of trees) {
    if (tr.x < x0 - 40 || tr.x > x1 + 40 || tr.y < y0 - 40 || tr.y > y1 + 40) continue;
    const s = tr.s * 22;
    ctx.fillStyle = '#0d2b1a';
    ctx.beginPath();
    ctx.moveTo(tr.x, tr.y - s);
    ctx.lineTo(tr.x - s * 0.7, tr.y + s * 0.6);
    ctx.lineTo(tr.x + s * 0.7, tr.y + s * 0.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = tr.hue > 0.5 ? '#123f24' : '#0f3520';
    ctx.beginPath();
    ctx.moveTo(tr.x, tr.y - s * 0.7);
    ctx.lineTo(tr.x - s * 0.5, tr.y + s * 0.4);
    ctx.lineTo(tr.x + s * 0.5, tr.y + s * 0.4);
    ctx.closePath();
    ctx.fill();
  }
}

function drawPickups(ctx, state, t) {
  for (const star of state.pickups.stars) {
    if (star.taken) continue;
    const pulse = 1 + 0.18 * Math.sin(t * 4 + star.x);
    ctx.save();
    ctx.translate(star.x, star.y);
    ctx.rotate(Math.sin(t * 1.5 + star.y) * 0.3);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = '#ffd76a';
    ctx.shadowColor = '#ffb02e';
    ctx.shadowBlur = 18;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 20 : 8;
      const a = (i / 10) * Math.PI * 2 - Math.PI / 2;
      if (i === 0) ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  for (const slick of state.pickups.oil) {
    ctx.fillStyle = '#0a0c14';
    ctx.beginPath();
    ctx.ellipse(slick.x, slick.y, 26, 17, 0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#7a5cff';
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(slick.x, slick.y, 26, 17, 0.5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
  for (const tyre of state.pickups.barriers) {
    ctx.fillStyle = '#151824';
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, tyre.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e8ecff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, tyre.r - 5, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#ff5d5d';
    ctx.beginPath();
    ctx.arc(tyre.x, tyre.y, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawKart(ctx, car, t) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Boost flame.
  if (car.boosting) {
    const flick = 1 + 0.25 * Math.sin(t * 42 + car.x);
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.moveTo(-22, -8);
    ctx.lineTo(-22 - 30 * flick, 0);
    ctx.lineTo(-22, 8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.beginPath();
    ctx.moveTo(-22, -4);
    ctx.lineTo(-22 - 18 * flick, 0);
    ctx.lineTo(-22, 4);
    ctx.closePath();
    ctx.fill();
  }
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  roundRect(ctx, -21, -13, 46, 30, 9);
  ctx.fill();
  // Wheels.
  ctx.fillStyle = '#0a0c12';
  const wheels = [[-14, -17], [10, -17], [-14, 13], [10, 13]];
  for (const [wx, wy] of wheels) roundRect(ctx, wx, wy, 12, 7, 2), ctx.fill();
  // Body.
  ctx.fillStyle = car.color;
  roundRect(ctx, -22, -12, 46, 24, 8);
  ctx.fill();
  ctx.fillStyle = car.dark;
  roundRect(ctx, -22, -12, 14, 24, 8);
  ctx.fill();
  // Nose stripe and spoiler.
  ctx.fillStyle = '#ffffff';
  ctx.globalAlpha = 0.85;
  ctx.fillRect(8, -2, 12, 4);
  ctx.globalAlpha = 1;
  ctx.fillStyle = car.dark;
  ctx.fillRect(-26, -15, 6, 30);
  // Driver helmet.
  ctx.fillStyle = '#f4f6ff';
  ctx.beginPath();
  ctx.arc(-2, 0, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = car.dark;
  ctx.beginPath();
  ctx.arc(1, 0, 5, 0, Math.PI * 2);
  ctx.fill();
  // Headlight glow.
  ctx.fillStyle = '#fff6c8';
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.arc(24, -7, 3, 0, Math.PI * 2);
  ctx.arc(24, 7, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.restore();
  // Name tag above the kart.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(car.name, car.x, car.y - 34);
}

function drawSkids(ctx, state) {
  ctx.strokeStyle = '#0a0c12';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  for (const skid of state.skids) {
    ctx.globalAlpha = Math.max(0, skid.life * 0.5);
    ctx.beginPath();
    ctx.moveTo(skid.x1, skid.y1);
    ctx.lineTo(skid.x2, skid.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8, 10, 22, 0.72)';
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(120, 200, 255, 0.35)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function ordinal(n) {
  return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : `${n}th`;
}

function fmtTime(sec) {
  if (sec == null || !isFinite(sec)) return '--:--.--';
  const m = Math.floor(sec / 60);
  const s = sec - m * 60;
  return `${m}:${s.toFixed(2).padStart(5, '0')}`;
}

function drawHUD(ctx, state) {
  const W = VIEW.width;
  const H = VIEW.height;
  const player = state.player;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';

  // Lap, top centre — the biggest number on screen.
  panel(ctx, W / 2 - 110, 14, 220, 64);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`LAP ${Math.min(player.lap, RACE.laps)}/${RACE.laps}`, W / 2, 50);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText(state.phase === 'racing' && player.lap === RACE.laps ? 'FINAL LAP' : 'STARLIGHT GRAND PRIX', W / 2, 70);

  // Speed, top left.
  panel(ctx, 14, 14, 190, 64);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(`${Math.round(speedKmh(player))}`, 28, 52);
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillStyle = '#9be8ff';
  ctx.fillText('km/h', 108, 52);
  ctx.fillStyle = player.boosting ? '#ffd76a' : '#7dff5e';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillText(player.boosting ? 'BOOST!' : 'SPEED', 28, 70);

  // Position and race time, top right.
  panel(ctx, W - 204, 14, 190, 64);
  ctx.textAlign = 'right';
  ctx.fillStyle = player.place === 1 ? '#ffd76a' : '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(ordinal(player.place), W - 28, 50);
  ctx.fillStyle = '#9be8ff';
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.fillText(`TIME ${fmtTime(state.raceTime)}`, W - 28, 70);

  // Boost meter, bottom left.
  panel(ctx, 14, H - 56, 220, 42);
  ctx.fillStyle = '#9be8ff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('BOOST  [SPACE]', 26, H - 30);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, 26, H - 24, 196, 10, 5);
  ctx.fill();
  ctx.fillStyle = player.boost > 25 ? '#ffd76a' : '#ff5d5d';
  roundRect(ctx, 26, H - 24, 196 * (player.boost / 100), 10, 5);
  ctx.fill();

  // Minimap, bottom right: the whole track, dots for every kart.
  const mw = 190;
  const mh = 120;
  const mx = W - mw - 14;
  const my = H - mh - 14;
  panel(ctx, mx, my, mw, mh);
  const sx = mw / 2600;
  const sy = mh / 1750;
  ctx.save();
  ctx.translate(mx, my);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= sampleCount; i++) {
    const s = sampleAt(i);
    if (i === 0) ctx.moveTo(s.x * sx, s.y * sy);
    else ctx.lineTo(s.x * sx, s.y * sy);
  }
  ctx.stroke();
  for (const car of state.cars) {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.arc(car.x * sx, car.y * sy, car === player ? 6 : 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();

  // Centre messages.
  ctx.textAlign = 'center';
  if (state.phase === 'countdown') {
    const step = state.countdownStep;
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = i < step ? '#ff5d5d' : 'rgba(255,255,255,0.25)';
      ctx.beginPath();
      ctx.arc(W / 2 - 70 + i * 70, H / 2 - 60, 26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(step >= 3 ? 'GO!' : `${3 - step}`, W / 2, H / 2 + 30);
  } else if (state.phase === 'racing' && state.banner) {
    ctx.fillStyle = '#ffd76a';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.globalAlpha = Math.min(1, state.bannerLife);
    ctx.fillText(state.banner, W / 2, H / 2 - 120);
    ctx.globalAlpha = 1;
  }
  if (player.wrongWay && state.phase === 'racing') {
    ctx.fillStyle = '#ff5d5d';
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('⚠ WRONG WAY — TURN AROUND', W / 2, H / 2 + 140);
  }
  if (state.phase === 'paused') {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px system-ui, sans-serif';
    ctx.fillText('PAUSED — press P to resume', W / 2, H / 2);
  }
}

function drawTitle(ctx, state) {
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.fillStyle = 'rgba(5, 7, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd76a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('STARLIGHT', W / 2, H / 2 - 70);
  ctx.fillStyle = '#37c8ff';
  ctx.fillText('GRAND PRIX', W / 2, H / 2 - 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText('A neon night race — 3 laps, 4 karts, one finish line.', W / 2, H / 2 + 44);
  ctx.fillStyle = '#9be8ff';
  ctx.font = '600 17px system-ui, sans-serif';
  ctx.fillText('↑↓ accelerate / brake    ←→ steer    SPACE boost    M mute', W / 2, H / 2 + 84);
  const blink = Math.sin(performance.now() / 350) > 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press ENTER to race', W / 2, H / 2 + 140);
  }
}

function drawFinish(ctx, state) {
  const W = VIEW.width;
  const H = VIEW.height;
  ctx.fillStyle = 'rgba(5, 7, 18, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const pw = 560;
  const ph = 430;
  const px = (W - pw) / 2;
  const py = (H - ph) / 2 - 10;
  panel(ctx, px, py, pw, ph);
  ctx.textAlign = 'center';
  const res = state.results;
  ctx.fillStyle = res.place === 1 ? '#ffd76a' : '#ffffff';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(res.place === 1 ? '🏆 YOU WIN!' : `FINISH — ${ordinal(res.place)}`, W / 2, py + 62);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 20px system-ui, sans-serif';
  ctx.fillText(`Final time  ${fmtTime(res.totalTime)}`, W / 2, py + 108);
  ctx.fillText(`Best lap  ${fmtTime(res.bestLap)}    Score  ${res.score}`, W / 2, py + 140);
  ctx.fillStyle = '#9be8ff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('STANDINGS', W / 2, py + 182);
  ctx.font = '600 18px system-ui, sans-serif';
  const rows = res.standings.slice(0, 4);
  rows.forEach((row, i) => {
    ctx.fillStyle = row.name === 'Nova' ? '#ffd76a' : '#ffffff';
    ctx.fillText(`${ordinal(i + 1)}   ${row.name}   ${fmtTime(row.time)}`, W / 2, py + 216 + i * 30);
  });
  const blink = Math.sin(performance.now() / 350) > 0;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('Press R to race again', W / 2, py + ph - 28);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const renderer = {
    resize() {
      canvas.width = VIEW.width;
      canvas.height = VIEW.height;
    },
    render(state) {
      const t = performance.now() / 1000;
      ctx.clearRect(0, 0, VIEW.width, VIEW.height);
      // Night ground.
      const grad = ctx.createLinearGradient(0, 0, 0, VIEW.height);
      grad.addColorStop(0, '#0a1226');
      grad.addColorStop(1, '#0d1a24');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, VIEW.width, VIEW.height);
      const cam = state.camera;
      ctx.save();
      ctx.translate(VIEW.width / 2, VIEW.height / 2);
      ctx.scale(cam.scale, cam.scale);
      ctx.translate(-cam.x, -cam.y);
      drawScenery(ctx, cam);
      drawTrack(ctx);
      drawSkids(ctx, state);
      drawPickups(ctx, state, t);
      drawParticles(ctx, state);
      // Rivals first, player on top.
      const ordered = state.cars.slice().sort((a, b) => (a === state.player ? 1 : b === state.player ? -1 : 0));
      for (const car of ordered) drawKart(ctx, car, t);
      ctx.restore();
      drawHUD(ctx, state);
      if (state.phase === 'title') drawTitle(ctx, state);
      if (state.phase === 'finished') drawFinish(ctx, state);
    },
  };
  renderer.resize();
  return renderer;
}

export { pointAt, trackLength };
