// Comet Kart Cup — an original pseudo-3D kart racer for the desktop browser.
// Race 7 rival karts over 3 laps of a sunset circuit: drift for mini-boosts,
// grab item boxes (Comet Boost, Bubble Shield, Star Magnet, Moon Peel,
// Seeker Spark), collect coins, ride boost pads and cross the finish first.
import { buildTrack, sectionName, SEG_LEN, ROAD_WIDTH } from './track.js';
import { drawSky, drawKart, drawScenery, drawItemBox, drawCoin, drawPeel, panel, text, roundRect, ITEM_ART } from './draw.js';
import { initAudio, setEngine, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
let W = 1280, H = 720;
function resize() { W = canvas.width = innerWidth; H = canvas.height = innerHeight; }
addEventListener('resize', resize); resize();

const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = parseInt(params.get('seed') || '7', 10);
function rand() { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff; }

const CAMERA_H = 1150, FOV = 100, DRAW_DIST = 110, FOG_DENSITY = 4.2;
const cameraDepth = 1 / Math.tan((FOV / 2) * Math.PI / 180);
const playerZ = CAMERA_H * cameraDepth;
const MAX_SPEED = SEG_LEN * 62, TOTAL_LAPS = 3;
const track = buildTrack(), segments = track.segments, TRACK_LEN = track.length;

const ROSTER = [
  { name: 'You', color: '#ff4d7e', dark: '#b81f52', suit: '#ffd23f', helmet: '#ff4d7e', number: 1 },
  { name: 'Pippa', color: '#37b6ff', dark: '#1c6ea8', suit: '#e8f7ff', helmet: '#37b6ff', number: 2 },
  { name: 'Bruno', color: '#7be382', dark: '#2f8f46', suit: '#274d2e', helmet: '#ffd23f', number: 3 },
  { name: 'Vega', color: '#b18cff', dark: '#6a3fc4', suit: '#2c1a54', helmet: '#e8ddff', number: 4 },
  { name: 'Sol', color: '#ffb35c', dark: '#c46a1c', suit: '#fff1dd', helmet: '#ff7a3c', number: 5 },
  { name: 'Mimi', color: '#ff8fd0', dark: '#c44a94', suit: '#ffe3f2', helmet: '#fff', number: 6 },
  { name: 'Rocco', color: '#4dd8c4', dark: '#1f8a7a', suit: '#123c36', helmet: '#4dd8c4', number: 7 },
  { name: 'Nova', color: '#f5f0ff', dark: '#8b93b8', suit: '#3a3a6e', helmet: '#ffd23f', number: 8 },
];
const ITEM_KEYS = Object.keys(ITEM_ART);

let state = 'title'; // title | countdown | race | finish | paused
let prevState = 'race';
let position = 0, playerX = 0, speed = 0, skyOffset = 0, hillOffset = 0;
let lap = 1, raceTime = 0, lapStart = 0, lapTimes = [], countdownT = 0, countShown = 4;
let coins = 0, item = null, rouletteT = 0, boostT = 0, shieldT = 0, magnetT = 0, spinT = 0;
let driftDir = 0, driftCharge = 0, message = '', messageT = 0, finishPlace = 0, muted = false;
let peels = [], seekers = [], particles = [], confetti = [];
let rivals = [], playerDist = 0, lastLapDist = 0, helpOn = false, elapsed = 0;
const keys = {};
let pointerSteer = 0, pointerDown = false;

function makeRivals() {
  rivals = ROSTER.slice(1).map((kart, i) => ({
    kart, dist: (7 - i) * SEG_LEN * 2.2 - SEG_LEN * 6, offset: (i % 2 ? 0.45 : -0.45),
    speed: 0, skill: 0.86 + i * 0.018 + rand() * 0.02, spinT: 0, boostT: 0,
    itemT: 6 + rand() * 10, phase: rand() * 9, finished: 0, wobble: 0,
  }));
}
function resetRace() {
  position = 0; playerX = 0.45; speed = 0; lap = 1; raceTime = 0; lapStart = 0; lapTimes = [];
  coins = 0; item = null; rouletteT = 0; boostT = shieldT = magnetT = spinT = 0;
  driftDir = 0; driftCharge = 0; peels = []; seekers = []; particles = []; confetti = [];
  playerDist = 0; lastLapDist = 0; finishPlace = 0; message = ''; messageT = 0;
  for (const seg of segments) { for (const b of seg.boxes) b.taken = 0; for (const c of seg.coins) c.taken = false; }
  makeRivals();
}
resetRace();

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const overlap = (x1, w1, x2, w2, pct = 1) => {
  const h1 = w1 * pct / 2, h2 = w2 * pct / 2;
  return !(x1 + h1 < x2 - h2 || x1 - h1 > x2 + h2);
};
function findSegment(z) { return segments[Math.floor(z / SEG_LEN) % segments.length]; }
function increase(start, inc, max) { let r = start + inc; while (r >= max) r -= max; while (r < 0) r += max; return r; }
function fmtTime(t) {
  const m = Math.floor(t / 60), s = t - m * 60;
  return `${m}:${s < 10 ? '0' : ''}${s.toFixed(2)}`;
}
function ordinal(n) { return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th'); }
function say(msg, dur = 2.4) { message = msg; messageT = dur; statusEl.textContent = msg; }
function standings() {
  const all = [{ kart: ROSTER[0], dist: playerDist, you: true },
    ...rivals.map(r => ({ kart: r.kart, dist: r.dist, you: false }))];
  return all.sort((a, b) => b.dist - a.dist);
}
function playerPlace() { return standings().findIndex(s => s.you) + 1; }

function startCountdown() {
  resetRace(); state = 'countdown'; countdownT = 3.6; countShown = 4;
  say('🏁 ON THE GRID — LAP 1/3 · 8 KARTS', 3.4);
}
function giveItem() {
  // Trailing karts draw stronger items, leaders draw defensive ones.
  const place = playerPlace();
  const pool = place <= 2 ? ['peel', 'shield', 'magnet', 'comet']
    : place <= 5 ? ITEM_KEYS : ['comet', 'comet', 'seeker', 'shield', 'magnet'];
  item = pool[Math.floor(rand() * pool.length)];
  sfx.itemGet(); say(`${ITEM_ART[item].icon} ${ITEM_ART[item].name} — SPACE to use!`);
}
function useItem() {
  if (!item || state !== 'race' || spinT > 0) return;
  const used = item; item = null;
  if (used === 'comet') { boostT = Math.max(boostT, 2.6); sfx.boost(); say('☄ Comet Boost!'); }
  if (used === 'shield') { shieldT = 9; sfx.shield(); say('◉ Bubble Shield up!'); }
  if (used === 'magnet') { magnetT = 7; sfx.magnet(); say('🧲 Star Magnet pulling coins!'); }
  if (used === 'peel') {
    peels.push({ dist: playerDist - SEG_LEN * 1.5, offset: playerX, mine: true });
    sfx.peel(); say('🍌 Moon Peel dropped behind you!');
  }
  if (used === 'seeker') {
    seekers.push({ dist: playerDist + SEG_LEN, offset: playerX, speed: MAX_SPEED * 1.5 });
    sfx.seeker(); say('✦ Seeker Spark away!');
  }
}
function spinOut(who) {
  if (who === 'player') {
    if (shieldT > 0) { shieldT = 0; say('◉ Shield absorbed the hit!'); sfx.shield(); return; }
    spinT = 1.4; speed *= 0.25; sfx.spin(); say('💫 Spin-out!');
  } else if (who.spinT <= 0) { who.spinT = 1.6; who.speed *= 0.2; }
}
function burst(x, y, color, n = 14, power = 160) {
  for (let i = 0; i < n; i++) particles.push({
    x, y, vx: (rand() - 0.5) * power * 2, vy: -rand() * power, life: 0.7 + rand() * 0.5,
    color, size: 2 + rand() * 4,
  });
}

function updatePlayer(dt) {
  const seg = findSegment(position + playerZ);
  const speedPct = speed / MAX_SPEED;
  const dx = dt * 2.1 * speedPct;
  const startPos = position;
  let steer = 0;
  if (keys.ArrowLeft || keys.KeyA) steer -= 1;
  if (keys.ArrowRight || keys.KeyD) steer += 1;
  if (pointerDown && pointerSteer) steer = pointerSteer;
  const drifting = (keys.ShiftLeft || keys.ShiftRight) && steer !== 0 && speedPct > 0.45 && spinT <= 0;
  if (drifting) {
    if (driftDir === 0) driftDir = steer;
    driftCharge = Math.min(2, driftCharge + dt);
    if (Math.random() < 0.7) burst(W / 2 + (playerX * W * 0.1) - driftDir * 60, H - 70,
      driftCharge > 1.1 ? '#ff9f43' : driftCharge > 0.45 ? '#37b6ff' : '#cfd6ff', 2, 90);
  } else {
    if (driftDir !== 0 && driftCharge > 0.45) {
      boostT = Math.max(boostT, driftCharge > 1.1 ? 1.5 : 0.8);
      sfx.boost(); say(driftCharge > 1.1 ? '🔥 Super drift boost!' : '💨 Drift boost!', 1.4);
    }
    driftDir = 0; driftCharge = 0;
  }
  if (spinT > 0) { spinT -= dt; steer = 0; }
  playerX += dx * steer * (drifting ? 1.55 : 1);
  playerX -= dx * speedPct * seg.curve * 0.32; // centrifugal push
  playerX = clamp(playerX, -2.3, 2.3);
  const offroad = Math.abs(playerX) > 1;
  const topSpeed = MAX_SPEED * (boostT > 0 ? 1.42 : 1) * (offroad && boostT <= 0 ? 0.42 : 1);
  if (keys.ArrowUp || keys.KeyW || pointerDown) speed += MAX_SPEED * 0.42 * dt * (boostT > 0 ? 1.8 : 1);
  else speed -= MAX_SPEED * 0.28 * dt;
  if (keys.ArrowDown || keys.KeyS) speed -= MAX_SPEED * 0.85 * dt;
  if (offroad && speed > topSpeed) speed -= MAX_SPEED * 0.9 * dt;
  speed = clamp(speed, 0, Math.max(topSpeed, speed - MAX_SPEED * dt));
  if (boostT > 0) boostT -= dt;
  if (shieldT > 0) shieldT -= dt;
  if (magnetT > 0) magnetT -= dt;
  position = increase(position, dt * speed, TRACK_LEN);
  playerDist += dt * speed;
  skyOffset += seg.curve * speedPct * dt * 14;
  hillOffset += seg.curve * speedPct * dt * 30;

  // Lap / finish bookkeeping.
  if (playerDist - lastLapDist >= TRACK_LEN) {
    lastLapDist += TRACK_LEN;
    lapTimes.push(raceTime - lapStart); lapStart = raceTime;
    if (lap >= TOTAL_LAPS) { finishRace(); return; }
    lap++;
    for (const s of segments) for (const c of s.coins) c.taken = false;
    sfx.lap(lap === TOTAL_LAPS);
    say(lap === TOTAL_LAPS ? '🏁 FINAL LAP!' : `Lap ${lap} — ${fmtTime(lapTimes[lapTimes.length - 1])}`, 2.6);
  }

  // Pickups on the player's segment.
  for (const box of seg.boxes) {
    if (box.taken > 0) box.taken -= dt;
    else if (!item && rouletteT <= 0 && overlap(playerX, 0.55, box.offset, 0.4)) {
      box.taken = 6; rouletteT = 0.85; sfx.roulette();
    }
  }
  if (rouletteT > 0) { rouletteT -= dt; if (Math.random() < 0.4) sfx.roulette(); if (rouletteT <= 0) giveItem(); }
  for (const coin of seg.coins) {
    if (!coin.taken && (overlap(playerX, 0.55, coin.offset, 0.35) || magnetT > 0)) {
      coin.taken = true; coins++; sfx.coin();
      burst(W / 2 + playerX * W * 0.12, H - 150, '#ffd23f', 6, 80);
      if (coins % 10 === 0) { boostT = Math.max(boostT, 0.9); say(`🪙 ${coins} coins — coin boost!`, 1.6); }
    }
  }
  if (seg.boost && Math.abs(playerX) < 0.85 && speedPct > 0.25 && boostT < 0.7) {
    boostT = 0.9; sfx.boost();
  }
  // Rival contact: bump, lose a little speed, get pushed aside.
  for (const r of rivals) {
    if (Math.abs(r.dist - playerDist) < SEG_LEN * 0.9 && overlap(playerX, 0.62, r.offset, 0.62, 0.8)) {
      if (speed > r.speed) { speed = Math.max(r.speed * 0.94, speed * 0.82); sfx.crash(); }
      playerX += (playerX < r.offset ? -1 : 1) * dt * 1.6;
      burst(W / 2, H - 120, '#ffb35c', 5, 70);
    }
  }
  // Peels under the wheels.
  for (const peel of peels) {
    if (!peel.hit && Math.abs(peel.dist - playerDist) < SEG_LEN * 0.7 && overlap(playerX, 0.5, peel.offset, 0.4)) {
      peel.hit = true; if (!peel.mine || playerDist - peel.dist > SEG_LEN * 4) spinOut('player');
    }
  }
  void startPos;
}

function updateRivals(dt) {
  for (const r of rivals) {
    if (r.spinT > 0) r.spinT -= dt;
    if (r.boostT > 0) r.boostT -= dt;
    const gap = playerDist - r.dist;
    const rubber = clamp(gap / (TRACK_LEN * 0.5), -0.06, 0.09);
    let target = MAX_SPEED * (r.skill + rubber) * (r.boostT > 0 ? 1.3 : 1);
    if (r.spinT > 0) target = MAX_SPEED * 0.12;
    if (state === 'countdown') target = 0;
    r.speed += clamp(target - r.speed, -MAX_SPEED * dt * 0.8, MAX_SPEED * dt * 0.34);
    r.dist += r.speed * dt;
    const seg = findSegment(((r.dist % TRACK_LEN) + TRACK_LEN) % TRACK_LEN);
    const laneTarget = Math.sin(r.dist * 0.00035 + r.phase) * 0.55 - seg.curve * 0.07;
    r.offset += clamp(laneTarget - r.offset, -dt * 0.7, dt * 0.7);
    r.wobble = Math.sin(elapsed * 9 + r.phase) * 0.02;
    // Rivals use items too: boosts, and peels dropped in your path.
    r.itemT -= dt;
    if (state === 'race' && r.itemT <= 0) {
      r.itemT = 9 + rand() * 12;
      if (gap > SEG_LEN * 6 && rand() < 0.55) r.boostT = 2;
      else if (gap < -SEG_LEN * 4 && gap > -TRACK_LEN * 0.4) {
        peels.push({ dist: r.dist - SEG_LEN * 1.5, offset: r.offset, mine: false });
        if (gap > -SEG_LEN * 40) say(`🍌 ${r.kart.name} dropped a Moon Peel!`, 1.8);
      }
    }
    for (const peel of peels) {
      if (!peel.hit && Math.abs(peel.dist - r.dist) < SEG_LEN * 0.7 && overlap(r.offset, 0.5, peel.offset, 0.4)) {
        peel.hit = true; spinOut(r);
        if (Math.abs(gap) < SEG_LEN * 60) say(`💫 ${r.kart.name} spun on a peel!`, 1.8);
      }
    }
    if (!r.finished && r.dist >= TRACK_LEN * TOTAL_LAPS) r.finished = raceTime;
  }
  // Seeker Sparks hunt the nearest kart ahead of the player.
  for (const sk of seekers) {
    sk.dist += sk.speed * dt;
    const ahead = rivals.filter(r => r.dist > sk.dist - SEG_LEN && r.spinT <= 0)
      .sort((a, b) => a.dist - b.dist)[0];
    if (ahead) sk.offset += clamp(ahead.offset - sk.offset, -dt * 2.4, dt * 2.4);
    if (ahead && sk.dist >= ahead.dist - SEG_LEN * 0.4) {
      sk.done = true; spinOut(ahead); sfx.crash();
      say(`✦ Seeker Spark zapped ${ahead.kart.name}!`, 2);
    }
    if (sk.dist - playerDist > TRACK_LEN * 0.6) sk.done = true;
  }
  seekers = seekers.filter(s => !s.done);
  peels = peels.filter(p => !p.hit && playerDist - p.dist < TRACK_LEN * 0.8);
}

function finishRace() {
  state = 'finish';
  finishPlace = 1 + rivals.filter(r => r.finished || r.dist > playerDist).length;
  sfx.finish(finishPlace === 1);
  say(finishPlace === 1 ? '🏆 You win the Comet Kart Cup!' : `Finished ${ordinal(finishPlace)}`, 5);
  for (let i = 0; i < 130; i++) confetti.push({
    x: rand() * W, y: -rand() * H * 0.6, vy: 90 + rand() * 150, vx: (rand() - 0.5) * 60,
    rot: rand() * 7, color: ['#ff4d7e', '#ffd23f', '#37e0ff', '#7be382', '#b18cff'][i % 5],
  });
  setEngine(0, false);
}

function update(dt) {
  elapsed += dt;
  if (messageT > 0) messageT -= dt;
  particles = particles.filter(p => (p.life -= dt) > 0);
  for (const p of particles) { p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 420 * dt; }
  for (const c of confetti) { c.y += c.vy * dt; c.x += c.vx * dt + Math.sin(elapsed * 3 + c.rot) * 30 * dt; c.rot += dt * 4; if (c.y > H + 20) c.y = -20; }
  if (state === 'countdown') {
    countdownT -= dt;
    const shown = Math.ceil(countdownT - 0.6);
    if (shown !== countShown && shown >= 0) { countShown = shown; sfx.count(shown === 0); }
    if (countdownT <= 0.6) { state = 'race'; say('🟢 GO GO GO!', 1.6); }
    updateRivals(dt);
  } else if (state === 'race') {
    raceTime += dt;
    updatePlayer(dt); updateRivals(dt);
    setEngine(speed / MAX_SPEED, true);
  } else if (state === 'finish') {
    speed = Math.max(0, speed - MAX_SPEED * 0.25 * dt);
    position = increase(position, dt * speed, TRACK_LEN); playerDist += dt * speed;
    updateRivals(dt);
  } else if (state === 'title') {
    position = increase(position, dt * MAX_SPEED * 0.16, TRACK_LEN);
    skyOffset += dt * 2; hillOffset += dt * 4;
  }
}

// ---------- rendering ----------
function project(p, cameraX, cameraY, cameraZ) {
  p.camera.x = (p.world.x || 0) - cameraX;
  p.camera.y = (p.world.y || 0) - cameraY;
  p.camera.z = (p.world.z || 0) - cameraZ;
  p.screen.scale = cameraDepth / Math.max(1, p.camera.z);
  p.screen.x = Math.round(W / 2 + p.screen.scale * p.camera.x * W / 2);
  p.screen.y = Math.round(H / 2 - p.screen.scale * p.camera.y * H / 2);
  p.screen.w = Math.round(p.screen.scale * ROAD_WIDTH * W / 2);
}
function polygon(x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color; ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}
function renderSegment(seg) {
  const p1 = seg.p1.screen, p2 = seg.p2.screen, c = seg.color;
  ctx.fillStyle = c.grass; ctx.fillRect(0, p2.y, W, p1.y - p2.y);
  const r1 = p1.w / 7, r2 = p2.w / 7, l1 = p1.w / 32, l2 = p2.w / 32;
  polygon(p1.x - p1.w - r1, p1.y, p1.x - p1.w, p1.y, p2.x - p2.w, p2.y, p2.x - p2.w - r2, p2.y, c.rumble);
  polygon(p1.x + p1.w + r1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w + r2, p2.y, c.rumble);
  polygon(p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, c.road);
  if (seg.boost) { // glowing chevrons on boost pads
    ctx.fillStyle = 'rgba(120,250,255,0.55)';
    for (const s of [-0.45, 0, 0.45]) {
      const cx1 = p1.x + s * p1.w, cx2 = p2.x + s * p2.w, ww = p1.w * 0.11;
      polygon(cx1 - ww, p1.y, cx1, p1.y - (p1.y - p2.y) * 0.7, cx1 + ww, p1.y,
        cx2, p2.y, cx2, p2.y, 'rgba(120,250,255,0.0)');
      ctx.beginPath(); ctx.moveTo(cx1 - ww, p1.y); ctx.lineTo(cx1, p1.y - (p1.y - p2.y));
      ctx.lineTo(cx1 + ww, p1.y); ctx.lineTo(cx1 + ww * 0.55, p1.y);
      ctx.lineTo(cx1, p1.y - (p1.y - p2.y) * 0.55); ctx.lineTo(cx1 - ww * 0.55, p1.y);
      ctx.closePath(); ctx.fill(); void cx2;
    }
  }
  if (c.lane) for (const s of [-1 / 3, 1 / 3]) {
    polygon(p1.x + s * p1.w - l1 / 2, p1.y, p1.x + s * p1.w + l1 / 2, p1.y,
      p2.x + s * p2.w + l2 / 2, p2.y, p2.x + s * p2.w - l2 / 2, p2.y, c.lane);
  }
  if (seg.fog > 0) {
    ctx.globalAlpha = seg.fog; ctx.fillStyle = '#e88ca0';
    ctx.fillRect(0, p2.y, W, p1.y - p2.y); ctx.globalAlpha = 1;
  }
}

function renderWorld() {
  drawSky(ctx, W, H, skyOffset, hillOffset, elapsed);
  const baseSeg = findSegment(position);
  const basePct = (position % SEG_LEN) / SEG_LEN;
  const playerSeg = findSegment(position + playerZ);
  const playerPct = ((position + playerZ) % SEG_LEN) / SEG_LEN;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPct;
  let maxy = H, x = 0, dx = -(baseSeg.curve * basePct);
  const drawn = [];
  for (let n = 0; n < DRAW_DIST; n++) {
    const seg = segments[(baseSeg.index + n) % segments.length];
    seg.looped = seg.index < baseSeg.index;
    seg.fog = Math.pow(n / DRAW_DIST, 2) * (FOG_DENSITY / 5);
    seg.clip = maxy;
    project(seg.p1, playerX * ROAD_WIDTH - x, playerY + CAMERA_H,
      position - (seg.looped ? TRACK_LEN : 0));
    project(seg.p2, playerX * ROAD_WIDTH - x - dx, playerY + CAMERA_H,
      position - (seg.looped ? TRACK_LEN : 0));
    x += dx; dx += seg.curve;
    if (seg.p1.camera.z <= cameraDepth || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxy) continue;
    renderSegment(seg); drawn.push(seg);
    maxy = seg.p1.screen.y;
  }
  // Sprites, pickups and rival karts, far to near, clipped by the hills.
  for (let n = drawn.length - 1; n >= 0; n--) {
    const seg = drawn[n];
    for (const spr of seg.sprites) {
      const scale = seg.p1.screen.scale;
      const sx = seg.p1.screen.x + scale * spr.offset * ROAD_WIDTH * W / 2;
      const sy = seg.p1.screen.y;
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, seg.clip); ctx.clip();
      if (spr.type === 'gantry') drawScenery(ctx, 'gantry', seg.p1.screen.x, sy, seg.p1.screen.w, elapsed);
      else drawScenery(ctx, spr.type, sx, sy, seg.p1.screen.w * (spr.type === 'stand' ? 0.42 : spr.type === 'balloon' ? 0.27 : 0.27), elapsed, seg.index);
      ctx.restore();
    }
    for (const box of seg.boxes) if (box.taken <= 0) {
      const scale = seg.p1.screen.scale;
      drawItemBox(ctx, seg.p1.screen.x + scale * box.offset * ROAD_WIDTH * W / 2,
        seg.p1.screen.y, seg.p1.screen.w * 0.18, elapsed, seg.index + box.offset * 5);
    }
    for (const coin of seg.coins) if (!coin.taken) {
      const scale = seg.p1.screen.scale;
      drawCoin(ctx, seg.p1.screen.x + scale * coin.offset * ROAD_WIDTH * W / 2,
        seg.p1.screen.y, seg.p1.screen.w * 0.13, elapsed, seg.index);
    }
  }
  // Peels, seekers and rivals sorted by distance from the camera.
  const actors = [];
  for (const r of rivals) {
    let rel = r.dist - playerDist;
    if (state === 'countdown') rel = r.dist;
    if (state === 'title') rel = -99999;
    if (rel > -SEG_LEN * 2 && rel < SEG_LEN * DRAW_DIST) actors.push({ kind: 'kart', rel, r });
  }
  for (const peel of peels) {
    const rel = peel.dist - playerDist;
    if (rel > 0 && rel < SEG_LEN * DRAW_DIST) actors.push({ kind: 'peel', rel, peel });
  }
  for (const sk of seekers) {
    const rel = sk.dist - playerDist;
    if (rel > 0 && rel < SEG_LEN * DRAW_DIST) actors.push({ kind: 'seeker', rel, sk });
  }
  actors.sort((a, b) => b.rel - a.rel);
  for (const a of actors) {
    const z = position + playerZ + a.rel;
    const seg = findSegment(((z % TRACK_LEN) + TRACK_LEN) % TRACK_LEN);
    // Re-project a point at this actor's distance using its segment's curve walk:
    // approximate with the segment's own projected centre when it was drawn.
    const relSegs = (playerZ + a.rel) / SEG_LEN;
    const idx = Math.floor(relSegs);
    const baseIdx = baseSeg.index;
    const seg2 = segments[(baseIdx + Math.max(0, idx)) % segments.length];
    if (!seg2.p1.screen.scale || seg2.p1.camera.z <= 0) continue;
    const scale = seg2.p1.screen.scale;
    const offset = a.kind === 'kart' ? a.r.offset : a.kind === 'peel' ? a.peel.offset : a.sk.offset;
    const sx = seg2.p1.screen.x + scale * offset * ROAD_WIDTH * W / 2;
    const sy = seg2.p1.screen.y;
    if (sy > H + 80 || sx < -200 || sx > W + 200) continue;
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, Math.max(seg2.clip, sy)); ctx.clip();
    if (a.kind === 'kart') {
      const wdt = seg2.p1.screen.w * 0.34;
      drawKart(ctx, sx, sy, wdt, a.r.kart, {
        tilt: a.r.wobble, t: elapsed, flames: a.r.boostT > 0,
        spin: a.r.spinT > 0 ? (1.6 - a.r.spinT) * 6 : 0,
        name: a.rel < SEG_LEN * 55 ? a.r.kart.name : null,
      });
    } else if (a.kind === 'peel') drawPeel(ctx, sx, sy, seg2.p1.screen.w * 0.18);
    else {
      ctx.fillStyle = '#ffb35c'; ctx.beginPath(); ctx.arc(sx, sy - seg2.p1.screen.w * 0.14, Math.max(3, seg2.p1.screen.w * 0.05), 0, 7); ctx.fill();
      ctx.fillStyle = '#fff3b0'; ctx.beginPath(); ctx.arc(sx, sy - seg2.p1.screen.w * 0.14, Math.max(2, seg2.p1.screen.w * 0.026), 0, 7); ctx.fill();
      text(ctx, '✦', sx, sy - seg2.p1.screen.w * 0.14, Math.max(10, seg2.p1.screen.w * 0.12), '#fff');
    }
    ctx.restore(); void seg;
  }
  // Player kart, big at the bottom, leaning with steering and drift.
  if (state !== 'title' && state !== 'finish') {
    const steerLean = ((keys.ArrowLeft || keys.KeyA) ? -1 : 0) + ((keys.ArrowRight || keys.KeyD) ? 1 : 0);
    const bounce = speed > 0 ? Math.sin(elapsed * 22) * (Math.abs(playerX) > 1 ? 4 : 1.2) * (speed / MAX_SPEED) : 0;
    const pw = Math.min(W * 0.25, 275);
    drawKart(ctx, W / 2 + steerLean * 8, H - 26 + bounce, pw, ROSTER[0], {
      tilt: steerLean * 0.05 + driftDir * 0.16, t: elapsed,
      flames: boostT > 0, shield: shieldT > 0,
      spin: spinT > 0 ? (1.4 - spinT) * 7 : 0,
      hop: boostT > 0 ? 4 : 0,
    });
    if (magnetT > 0) {
      ctx.strokeStyle = 'rgba(255,143,208,0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(W / 2, H - 110, 120 + Math.sin(elapsed * 6) * 14, 0, 7); ctx.stroke();
    }
  }
  for (const p of particles) {
    ctx.globalAlpha = Math.min(1, p.life * 2); ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (boostT > 0 && state === 'race') { // speed lines
    ctx.strokeStyle = 'rgba(255,255,255,0.35)'; ctx.lineWidth = 2;
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + elapsed * 2;
      const r1 = H * 0.42, r2 = r1 + 60 + (i % 3) * 30;
      ctx.beginPath();
      ctx.moveTo(W / 2 + Math.cos(a) * r1 * 1.5, H / 2 + Math.sin(a) * r1);
      ctx.lineTo(W / 2 + Math.cos(a) * r2 * 1.5, H / 2 + Math.sin(a) * r2); ctx.stroke();
    }
  }
}

// ---------- HUD & screens ----------
function drawHUD() {
  const place = playerPlace();
  panel(ctx, 16, 14, 196, 96);
  text(ctx, ordinal(place), 66, 52, 44, place === 1 ? '#ffd23f' : '#fff');
  text(ctx, `of 8 karts`, 66, 88, 15, '#cfd6ff');
  text(ctx, `LAP ${Math.min(lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 156, 40, 21, '#7be7ff');
  text(ctx, fmtTime(raceTime), 156, 68, 19, '#fff');
  text(ctx, `🪙 ${coins}`, 156, 92, 16, '#ffd23f');
  // Standings.
  panel(ctx, W - 196, 14, 180, 196);
  text(ctx, 'STANDINGS', W - 106, 34, 15, '#ffd23f');
  standings().forEach((s, i) => {
    const y = 58 + i * 19;
    ctx.fillStyle = s.kart.color; roundRect(ctx, W - 182, y - 7, 14, 14, 4); ctx.fill();
    text(ctx, `${i + 1}. ${s.kart.name}`, W - 160, y, 15, s.you ? '#ffd23f' : '#fff', 'left');
  });
  // Progress rail with every kart on it.
  const railX = W - 34, railTop = 240, railH = Math.max(90, H - 400);
  ctx.strokeStyle = 'rgba(255,255,255,0.55)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(railX, railTop); ctx.lineTo(railX, railTop + railH); ctx.stroke();
  text(ctx, '🏁', railX, railTop - 14, 15);
  for (const s of standings()) {
    const p = clamp(s.dist / (TRACK_LEN * TOTAL_LAPS), 0, 1);
    ctx.fillStyle = s.kart.color; ctx.beginPath();
    ctx.arc(railX, railTop + railH * (1 - p), s.you ? 8 : 6, 0, 7); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = s.you ? 2.5 : 1; ctx.stroke();
  }
  // Item slot.
  panel(ctx, 16, H - 118, 104, 104);
  if (rouletteT > 0) {
    const k = ITEM_KEYS[Math.floor(elapsed * 12) % ITEM_KEYS.length];
    text(ctx, ITEM_ART[k].icon, 68, H - 78, 44, ITEM_ART[k].color);
    text(ctx, 'rolling…', 68, H - 36, 13, '#cfd6ff');
  } else if (item) {
    text(ctx, ITEM_ART[item].icon, 68, H - 82, 46, ITEM_ART[item].color);
    text(ctx, ITEM_ART[item].name, 68, H - 42, 13.5, '#fff');
    text(ctx, 'SPACE', 68, H - 24, 11, '#ffd23f');
  } else {
    text(ctx, '?', 68, H - 80, 40, 'rgba(255,255,255,0.35)');
    text(ctx, 'item box', 68, H - 38, 13, '#cfd6ff');
  }
  // Speedometer.
  const kmh = Math.round(speed / MAX_SPEED * 148);
  panel(ctx, W - 196, H - 118, 180, 104);
  text(ctx, String(kmh), W - 116, H - 76, 46, boostT > 0 ? '#37e0ff' : '#fff');
  text(ctx, 'km/h', W - 52, H - 62, 15, '#cfd6ff', 'left');
  ctx.fillStyle = 'rgba(255,255,255,0.18)'; roundRect(ctx, W - 180, H - 40, 148, 12, 6); ctx.fill();
  ctx.fillStyle = boostT > 0 ? '#37e0ff' : '#ff4d7e';
  roundRect(ctx, W - 180, H - 40, 148 * clamp(speed / (MAX_SPEED * 1.42), 0, 1), 12, 6); ctx.fill();
  if (driftCharge > 0) {
    text(ctx, driftCharge > 1.1 ? '🔥 SUPER DRIFT!' : 'drift…', W / 2, H - 168, 20,
      driftCharge > 1.1 ? '#ff9f43' : '#37b6ff');
  }
  const seg = findSegment(position + playerZ);
  text(ctx, sectionName(((position / TRACK_LEN) % 1 + 1) % 1), W / 2, 30, 17, 'rgba(255,255,255,0.92)');
  void seg;
  if (messageT > 0 && message) {
    ctx.font = 'bold 24px Verdana';
    const tw = ctx.measureText(message).width + 44;
    panel(ctx, W / 2 - tw / 2, 48, tw, 46, 'rgba(23,16,54,0.78)');
    text(ctx, message, W / 2, 72, 24, '#fff');
  }
  if (shieldT > 0) text(ctx, `◉ shield ${Math.ceil(shieldT)}s`, 150, H - 128, 14, '#7be7ff', 'left');
  if (magnetT > 0) text(ctx, `🧲 magnet ${Math.ceil(magnetT)}s`, 150, H - 148, 14, '#ff8fd0', 'left');
}

function drawTitle() {
  panel(ctx, W * 0.06, H * 0.10, Math.min(560, W * 0.52), H * 0.78, 'rgba(23,16,54,0.92)');
  const cx = W * 0.06 + Math.min(560, W * 0.52) / 2;
  text(ctx, '☄ COMET KART', cx, H * 0.10 + 52, 46, '#ffd23f');
  text(ctx, 'C U P', cx, H * 0.10 + 98, 40, '#ff4d7e');
  text(ctx, '8 karts · 3 laps · one sunset circuit', cx, H * 0.10 + 136, 17, '#cfd6ff');
  const lines = [
    '🏎  Race Pippa, Bruno, Vega, Sol, Mimi, Rocco & Nova',
    '?  Item boxes: Comet Boost · Bubble Shield · Star Magnet',
    '🍌 Moon Peel drops and homing Seeker Sparks',
    '💨 Drift through corners (Shift) to charge a boost',
    '🪙 Coins, boost pads and a final-lap showdown',
  ];
  lines.forEach((l, i) => text(ctx, l, cx, H * 0.10 + 176 + i * 30, 16.5, '#fff'));
  const by = H * 0.10 + 176 + lines.length * 30 + 26;
  ctx.fillStyle = '#ff4d7e'; roundRect(ctx, cx - 130, by, 260, 54, 16); ctx.fill();
  ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 3; ctx.stroke();
  text(ctx, '▶  START RACE', cx, by + 28, 24, '#fff');
  text(ctx, '↑/W drive · ←→/AD steer · ↓/S brake · Shift drift', cx, by + 82, 15, '#cfd6ff');
  text(ctx, 'Space item · mouse hold steers · P pause · M mute · H help', cx, by + 106, 15, '#cfd6ff');
  // The grid, lined up on the right.
  const gx = W * 0.80;
  ROSTER.forEach((kart, i) => {
    const col = i % 2, row = Math.floor(i / 2);
    drawKart(ctx, gx + (col - 0.5) * 190, H * 0.27 + row * H * 0.195, 132, kart,
      { t: elapsed, name: kart.name });
  });
}
function drawCountdown() {
  drawHUD();
  const n = Math.ceil(countdownT - 0.6);
  if (n >= 1) {
    ctx.fillStyle = 'rgba(23,16,54,0.55)'; ctx.beginPath(); ctx.arc(W / 2, H * 0.40, 86, 0, 7); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 5; ctx.stroke();
    text(ctx, String(n), W / 2, H * 0.40 + 4, 104, '#fff');
    text(ctx, 'hold ↑ to rev…', W / 2, H * 0.40 + 122, 19, '#cfd6ff');
  }
  // Grid labels over the front rows.
  text(ctx, 'item boxes ahead — grab one!', W / 2, H - 190, 17, '#7be7ff');
}
function drawFinish() {
  for (const c of confetti) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot);
    ctx.fillStyle = c.color; ctx.fillRect(-5, -3, 10, 6); ctx.restore();
  }
  panel(ctx, W / 2 - 300, H * 0.07, 600, H * 0.84, 'rgba(23,16,54,0.94)');
  text(ctx, finishPlace === 1 ? '🏆 COMET KART CHAMPION!' : `🏁 FINISHED ${ordinal(finishPlace).toUpperCase()}`,
    W / 2, H * 0.07 + 46, 34, finishPlace === 1 ? '#ffd23f' : '#fff');
  text(ctx, `Your time ${fmtTime(raceTime)} · 🪙 ${coins} coins`, W / 2, H * 0.07 + 84, 18, '#cfd6ff');
  if (lapTimes.length) text(ctx, 'Laps: ' + lapTimes.map(fmtTime).join('  ·  ') +
    (lapTimes.length === 3 ? `  ·  best ${fmtTime(Math.min(...lapTimes))}` : ''), W / 2, H * 0.07 + 112, 16, '#7be7ff');
  // Podium: top three karts on steps.
  const top = standings().slice(0, 3);
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const heights = [86, 128, 62], labels = ['2nd', '1st', '3rd'];
  order.forEach((s, i) => {
    const px = W / 2 + (i - 1) * 176, base = H * 0.07 + 348;
    ctx.fillStyle = ['#8b93b8', '#ffd23f', '#e08a4c'][i];
    roundRect(ctx, px - 74, base - heights[i], 148, heights[i], 8); ctx.fill();
    text(ctx, labels[i], px, base - heights[i] / 2, 26, '#241457');
    drawKart(ctx, px, base - heights[i] - 6, 128, s.kart, { t: elapsed, name: s.kart.name });
  });
  const rows = standings();
  rows.forEach((s, i) => {
    const y = H * 0.07 + 374 + i * 24;
    ctx.fillStyle = s.kart.color; roundRect(ctx, W / 2 - 190, y - 8, 16, 16, 4); ctx.fill();
    text(ctx, `${i + 1}. ${s.kart.name}${s.you ? '  ← you' : ''}`, W / 2 - 162, y, 17,
      s.you ? '#ffd23f' : '#fff', 'left');
  });
  text(ctx, 'Press Enter or click to race again', W / 2, H * 0.07 + 374 + 8 * 24 + 14, 17, '#7be7ff');
}
function drawHelp() {
  panel(ctx, W / 2 - 320, H * 0.12, 640, H * 0.72);
  text(ctx, 'HOW TO RACE', W / 2, H * 0.12 + 42, 30, '#ffd23f');
  const rows = [
    ['↑ / W', 'accelerate (hold mouse too)'], ['← → / A D', 'steer (or hold mouse left/right)'],
    ['↓ / S', 'brake'], ['Shift + steer', 'drift — release for a boost, longer = stronger'],
    ['Space / E', 'use item'], ['P / Esc', 'pause'], ['M', 'mute'], ['R', 'restart race'],
    ['?', 'item boxes give Comet Boost, Bubble Shield,'],
    ['', 'Star Magnet, Moon Peel or Seeker Spark'],
    ['🪙', 'every 10 coins = a boost · cyan pads boost too'],
    ['🏁', '3 laps vs 7 rivals — finish first to lift the cup'],
  ];
  rows.forEach((r, i) => {
    text(ctx, r[0], W / 2 - 280, H * 0.12 + 92 + i * 32, 17, '#7be7ff', 'left');
    text(ctx, r[1], W / 2 - 90, H * 0.12 + 92 + i * 32, 17, '#fff', 'left');
  });
  text(ctx, 'H or click to close', W / 2, H * 0.12 + 92 + rows.length * 32 + 8, 15, '#cfd6ff');
}
function render() {
  renderWorld();
  if (state === 'title') drawTitle();
  else if (state === 'countdown') drawCountdown();
  else if (state === 'race') drawHUD();
  else if (state === 'finish') drawFinish();
  else if (state === 'paused') {
    drawHUD();
    ctx.fillStyle = 'rgba(15,8,40,0.55)'; ctx.fillRect(0, 0, W, H);
    panel(ctx, W / 2 - 190, H / 2 - 90, 380, 180);
    text(ctx, '⏸ PAUSED', W / 2, H / 2 - 38, 36, '#ffd23f');
    text(ctx, 'P resume · R restart · M mute', W / 2, H / 2 + 14, 17, '#fff');
    text(ctx, muted ? 'sound off' : 'sound on', W / 2, H / 2 + 46, 15, '#cfd6ff');
  }
  if (helpOn) drawHelp();
}

// ---------- input ----------
addEventListener('keydown', (e) => {
  keys[e.code] = true; initAudio();
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (e.code === 'Space' || e.code === 'KeyE') {
    if (state === 'title') startCountdown();
    else if (state === 'finish') startCountdown();
    else useItem();
  }
  if (e.code === 'Enter') {
    if (state === 'title' || state === 'finish') startCountdown();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (state === 'race' || state === 'countdown') { prevState = state; state = 'paused'; setEngine(0, false); }
    else if (state === 'paused') state = prevState;
  }
  if (e.code === 'KeyM') { muted = toggleMute(); say(muted ? '🔇 muted' : '🔊 sound on', 1.2); }
  if (e.code === 'KeyH') helpOn = !helpOn;
  if (e.code === 'KeyR' && state !== 'title') startCountdown();
});
addEventListener('keyup', (e) => { keys[e.code] = false; });
canvas.addEventListener('pointerdown', (e) => {
  initAudio(); sfx.click();
  if (helpOn) { helpOn = false; return; }
  if (state === 'title' || state === 'finish') { startCountdown(); return; }
  pointerDown = true;
  pointerSteer = e.clientX < W * 0.42 ? -1 : e.clientX > W * 0.58 ? 1 : 0;
  if (e.clientX < 130 && e.clientY > H - 130 && state === 'race') useItem();
});
canvas.addEventListener('pointermove', (e) => {
  if (pointerDown) pointerSteer = e.clientX < W * 0.42 ? -1 : e.clientX > W * 0.58 ? 1 : 0;
});
addEventListener('pointerup', () => { pointerDown = false; pointerSteer = 0; });

// ---------- deterministic screenshot scenes ----------
function setupShot(name) {
  resetRace(); elapsed = 12.5;
  if (name === 'title') { state = 'title'; position = SEG_LEN * 16; }
  if (name === 'grid') {
    state = 'countdown'; countdownT = 2.6; countShown = 2;
    position = 0; playerX = 0.45; lap = 1;
    rivals.forEach((r, i) => { r.dist = (7 - i) * SEG_LEN * 2.2 - SEG_LEN * 6; r.offset = i % 2 ? 0.45 : -0.45; });
    say('🏁 ON THE GRID — LAP 1/3 · 8 KARTS', 9);
  }
  if (name === 'race') {
    state = 'race'; lap = 2; raceTime = 47.32; coins = 14; item = 'shield';
    playerDist = TRACK_LEN + SEG_LEN * 138; position = (playerDist % TRACK_LEN);
    lastLapDist = TRACK_LEN; playerX = -0.18; speed = MAX_SPEED * 0.93; boostT = 1.6;
    rivals.forEach((r, i) => {
      r.dist = playerDist + [19, 10, 4, -6, -14, -26, -42][i] * SEG_LEN;
      r.offset = [-0.4, 0.35, -0.55, 0.5, -0.3, 0.42, 0][i];
      r.speed = MAX_SPEED * 0.9; if (i === 1) r.boostT = 2;
    });
    peels = [{ dist: playerDist + SEG_LEN * 18, offset: 0.25, mine: false }];
    seekers = [{ dist: playerDist + SEG_LEN * 9, offset: -0.1, speed: MAX_SPEED }];
    say('☄ Comet Boost — Lap 2, chasing Pippa!', 9);
  }
  if (name === 'finish') {
    state = 'finish'; lap = 3; raceTime = 96.48; coins = 23; finishPlace = 1;
    lapTimes = [33.21, 31.84, 31.43];
    playerDist = TRACK_LEN * 3; position = SEG_LEN * 6; playerX = 0; speed = 0;
    rivals.forEach((r, i) => { r.dist = playerDist - (i + 1) * SEG_LEN * 9; r.offset = (i % 2 ? 0.5 : -0.5); });
    for (let i = 0; i < 130; i++) confetti.push({
      x: rand() * 1280, y: rand() * 420, vy: 100, vx: 0, rot: rand() * 7,
      color: ['#ff4d7e', '#ffd23f', '#37e0ff', '#7be382', '#b18cff'][i % 5],
    });
    say('🏆 You win the Comet Kart Cup!', 9);
  }
}
if (SHOT) setupShot(SHOT);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!SHOT) update(dt);
  else { elapsed += dt * 0.25; if (messageT > 0) messageT -= dt * 0.1; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
statusEl.textContent = 'Comet Kart Cup loaded. Press Enter to race.';
