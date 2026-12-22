// All vector art: sunset sky, roadside scenery, and the karts themselves.
// Everything is drawn with canvas paths at projection scale — no image files.
export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export function panel(ctx, x, y, w, h, fill = 'rgba(23,16,54,0.82)') {
  roundRect(ctx, x, y, w, h, 14); ctx.fillStyle = fill; ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.85)'; ctx.lineWidth = 2; ctx.stroke();
}
export function text(ctx, str, x, y, size, color = '#fff', align = 'center', weight = 'bold') {
  ctx.font = `${weight} ${size}px Verdana, Geneva, sans-serif`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20,10,50,0.55)'; ctx.fillText(str, x + 2, y + 2);
  ctx.fillStyle = color; ctx.fillText(str, x, y);
}

export function drawSky(ctx, W, H, skyOffset, hillOffset, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H * 0.62);
  g.addColorStop(0, '#241457'); g.addColorStop(0.45, '#6b2d8f');
  g.addColorStop(0.75, '#e85d75'); g.addColorStop(1, '#ffb35c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Stars fading near the horizon.
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  for (let i = 0; i < 70; i++) {
    const sx = ((i * 173.3 - skyOffset * 0.3) % W + W) % W, sy = (i * 61.7) % (H * 0.34);
    ctx.globalAlpha = 0.25 + 0.55 * ((i * 29) % 10) / 10;
    ctx.fillRect(sx, sy, 2, 2);
  }
  ctx.globalAlpha = 1;
  // Low sun with a halo, drifting against the curves.
  const sunX = W * 0.72 - (skyOffset % (W * 2)) * 0.12, sunY = H * 0.40;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, H * 0.34);
  halo.addColorStop(0, 'rgba(255,220,130,0.95)'); halo.addColorStop(0.25, 'rgba(255,170,90,0.45)');
  halo.addColorStop(1, 'rgba(255,140,90,0)');
  ctx.fillStyle = halo; ctx.fillRect(sunX - H * 0.34, sunY - H * 0.34, H * 0.68, H * 0.68);
  ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(sunX, sunY, H * 0.075, 0, 7); ctx.fill();
  // Two mountain ridges + floating isles, parallaxed by steering.
  ridge(ctx, W, H, hillOffset * 0.35, H * 0.50, H * 0.13, '#4a2a72', 0.9);
  ridge(ctx, W, H, hillOffset * 0.7, H * 0.55, H * 0.10, '#35205e', 1.7);
  for (let i = 0; i < 4; i++) {
    const ix = ((i * W * 0.37 - hillOffset * 0.5 + t * 4) % (W * 1.3) + W * 1.3) % (W * 1.3) - W * 0.15;
    const iy = H * (0.16 + 0.07 * i) + Math.sin(t * 0.6 + i * 2) * 5;
    floatingIsle(ctx, ix, iy, 34 + i * 9);
  }
  // Clouds.
  ctx.fillStyle = 'rgba(255,190,170,0.5)';
  for (let i = 0; i < 6; i++) {
    const cx = ((i * W * 0.31 - skyOffset * 0.6 + t * 7) % (W * 1.2) + W * 1.2) % (W * 1.2) - W * 0.1;
    const cy = H * (0.10 + 0.05 * (i % 3));
    ctx.beginPath();
    ctx.ellipse(cx, cy, 66, 15, 0, 0, 7); ctx.ellipse(cx + 42, cy + 5, 46, 12, 0, 0, 7);
    ctx.ellipse(cx - 44, cy + 6, 40, 11, 0, 0, 7); ctx.fill();
  }
}
function ridge(ctx, W, H, offset, baseY, amp, color, seed) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, H * 0.62);
  for (let x = 0; x <= W; x += 24) {
    const y = baseY - Math.abs(Math.sin((x + offset) * 0.004 * seed)) * amp
      - Math.sin((x + offset) * 0.011 * seed) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H * 0.62); ctx.closePath(); ctx.fill();
}
function floatingIsle(ctx, x, y, s) {
  ctx.fillStyle = '#3f7d5a'; ctx.beginPath(); ctx.ellipse(x, y, s, s * 0.28, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#5a3d6e'; ctx.beginPath();
  ctx.moveTo(x - s * 0.85, y + 2); ctx.lineTo(x + s * 0.85, y + 2); ctx.lineTo(x, y + s * 0.95);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2e9e6b'; ctx.beginPath(); ctx.arc(x, y - s * 0.32, s * 0.3, 0, 7); ctx.fill();
  ctx.fillStyle = '#7a4a2b'; ctx.fillRect(x - 2, y - s * 0.34, 4, s * 0.3);
}

// One kart, rear three-quarter view. (x, y) is the ground point under its centre,
// w its projected width. tilt leans it into drifts; spin rotates a crashed kart.
export function drawKart(ctx, x, y, w, kart, opts = {}) {
  const h = w * 0.70, tilt = opts.tilt || 0, spin = opts.spin || 0;
  ctx.save(); ctx.translate(x, y);
  // Shadow stays on the ground even when the kart hops or spins.
  ctx.fillStyle = 'rgba(10,5,30,0.35)';
  ctx.beginPath(); ctx.ellipse(0, 0, w * 0.55, w * 0.10, 0, 0, 7); ctx.fill();
  ctx.rotate(tilt + spin); ctx.translate(0, -(opts.hop || 0));
  const body = kart.color, dark = kart.dark;
  // Exhaust flames when boosting.
  if (opts.flames) for (const s of [-1, 1]) {
    const fl = w * (0.34 + 0.16 * Math.sin(opts.t * 40 + s));
    const fg = ctx.createLinearGradient(0, -h * 0.16, 0, -h * 0.16 + fl);
    fg.addColorStop(0, '#bffcff'); fg.addColorStop(0.4, '#37b6ff'); fg.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = fg; ctx.beginPath();
    ctx.moveTo(s * w * 0.20 - w * 0.07, -h * 0.18); ctx.lineTo(s * w * 0.20 + w * 0.07, -h * 0.18);
    ctx.lineTo(s * w * 0.20, -h * 0.18 + fl); ctx.closePath(); ctx.fill();
  }
  // Rear wheels with hubcaps, front wheels peeking out.
  for (const s of [-1, 1]) {
    ctx.fillStyle = '#1b1b26';
    roundRect(ctx, s * w * 0.40 - w * 0.11, -h * 0.34, w * 0.22, h * 0.34, w * 0.07); ctx.fill();
    roundRect(ctx, s * w * 0.34 - w * 0.08, -h * 0.52, w * 0.16, h * 0.26, w * 0.05); ctx.fill();
    ctx.fillStyle = '#cfd6ff'; ctx.beginPath(); ctx.arc(s * w * 0.40, -h * 0.17, w * 0.055, 0, 7); ctx.fill();
    ctx.fillStyle = '#8b93b8'; ctx.beginPath(); ctx.arc(s * w * 0.40, -h * 0.17, w * 0.028, 0, 7); ctx.fill();
  }
  // Chassis + nose cone.
  ctx.fillStyle = dark; roundRect(ctx, -w * 0.42, -h * 0.42, w * 0.84, h * 0.30, w * 0.10); ctx.fill();
  ctx.fillStyle = body; roundRect(ctx, -w * 0.38, -h * 0.52, w * 0.76, h * 0.34, w * 0.12); ctx.fill();
  ctx.beginPath(); ctx.moveTo(-w * 0.20, -h * 0.50); ctx.lineTo(w * 0.20, -h * 0.50);
  ctx.lineTo(w * 0.11, -h * 0.78); ctx.lineTo(-w * 0.11, -h * 0.78); ctx.closePath(); ctx.fill();
  // Racing stripe + number roundel.
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fillRect(-w * 0.055, -h * 0.78, w * 0.11, h * 0.58);
  ctx.beginPath(); ctx.arc(0, -h * 0.34, w * 0.13, 0, 7); ctx.fill();
  ctx.fillStyle = dark; ctx.font = `bold ${Math.max(8, w * 0.16)}px Verdana`;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(kart.number), 0, -h * 0.335);
  // Rear wing on struts.
  ctx.fillStyle = dark;
  ctx.fillRect(-w * 0.30, -h * 0.62, w * 0.06, h * 0.22); ctx.fillRect(w * 0.24, -h * 0.62, w * 0.06, h * 0.22);
  ctx.fillStyle = body; roundRect(ctx, -w * 0.46, -h * 0.72, w * 0.92, h * 0.13, w * 0.05); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.fillRect(-w * 0.46, -h * 0.665, w * 0.92, h * 0.035);
  // Exhaust pipes.
  ctx.fillStyle = '#9aa3c7';
  for (const s of [-1, 1]) { ctx.beginPath(); ctx.arc(s * w * 0.20, -h * 0.20, w * 0.045, 0, 7); ctx.fill(); }
  // Driver: suit, arms to the wheel, helmet with visor stripe.
  ctx.fillStyle = kart.suit; roundRect(ctx, -w * 0.17, -h * 0.82, w * 0.34, h * 0.34, w * 0.10); ctx.fill();
  ctx.strokeStyle = kart.suit; ctx.lineWidth = w * 0.085; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-w * 0.15, -h * 0.72); ctx.lineTo(-w * 0.24, -h * 0.58); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(w * 0.15, -h * 0.72); ctx.lineTo(w * 0.24, -h * 0.58); ctx.stroke();
  ctx.strokeStyle = '#23233a'; ctx.lineWidth = w * 0.045;
  ctx.beginPath(); ctx.arc(0, -h * 0.60, w * 0.15, Math.PI * 0.15, Math.PI * 0.85); ctx.stroke();
  ctx.fillStyle = kart.helmet; ctx.beginPath(); ctx.arc(0, -h * 0.94, w * 0.155, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.fillRect(-w * 0.05, -h * 1.12, w * 0.10, h * 0.20);
  ctx.fillStyle = '#23233a'; roundRect(ctx, -w * 0.135, -h * 0.99, w * 0.27, h * 0.10, w * 0.04); ctx.fill();
  ctx.fillStyle = 'rgba(140,230,255,0.85)'; roundRect(ctx, -w * 0.11, -h * 0.975, w * 0.22, h * 0.05, w * 0.02); ctx.fill();
  // Bubble shield.
  if (opts.shield) {
    ctx.strokeStyle = 'rgba(120,240,255,0.9)'; ctx.lineWidth = Math.max(2, w * 0.02);
    ctx.fillStyle = 'rgba(120,220,255,0.16)';
    ctx.beginPath(); ctx.arc(0, -h * 0.52, w * 0.62, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.arc(0, -h * 0.52, w * 0.55, Math.PI * 1.15, Math.PI * 1.55); ctx.stroke();
  }
  ctx.restore();
  if (opts.name && w > 46) {
    ctx.font = `bold ${Math.min(15, w * 0.13)}px Verdana`; ctx.textAlign = 'center';
    const tw = ctx.measureText(opts.name).width + 12;
    ctx.fillStyle = 'rgba(23,16,54,0.72)'; roundRect(ctx, x - tw / 2, y - h * 1.34, tw, 19, 9); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(opts.name, x, y - h * 1.34 + 10);
  }
}

export function drawScenery(ctx, type, x, y, scale, t, seed = 0) {
  const s = scale; if (s < 2) return;
  ctx.save(); ctx.translate(x, y);
  if (type === 'pine') {
    ctx.fillStyle = '#6b4226'; ctx.fillRect(-s * 0.05, -s * 0.5, s * 0.1, s * 0.5);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#1d7a4c', '#23965e', '#2eb872'][i];
      const wdt = s * (0.85 - i * 0.2), top = -s * (0.55 + i * 0.42);
      ctx.beginPath(); ctx.moveTo(-wdt / 2, top + s * 0.55); ctx.lineTo(wdt / 2, top + s * 0.55);
      ctx.lineTo(0, top); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = '#ffd23f'; ctx.beginPath(); ctx.arc(0, -s * 1.62, s * 0.07, 0, 7); ctx.fill();
  } else if (type === 'crystal') {
    const cols = ['#7be7ff', '#b18cff', '#ff8fd0'];
    for (let i = -1; i <= 1; i++) {
      ctx.fillStyle = cols[i + 1]; const hh = s * (1.15 - Math.abs(i) * 0.3);
      ctx.beginPath(); ctx.moveTo(i * s * 0.3 - s * 0.16, 0); ctx.lineTo(i * s * 0.3, -hh);
      ctx.lineTo(i * s * 0.3 + s * 0.16, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.moveTo(i * s * 0.3, -hh); ctx.lineTo(i * s * 0.3 + s * 0.16, 0);
      ctx.lineTo(i * s * 0.3, 0); ctx.closePath(); ctx.fill();
    }
  } else if (type === 'lamp') {
    ctx.fillStyle = '#33335a'; ctx.fillRect(-s * 0.035, -s * 1.5, s * 0.07, s * 1.5);
    const glow = ctx.createRadialGradient(0, -s * 1.58, 2, 0, -s * 1.58, s * 0.5);
    glow.addColorStop(0, 'rgba(255,230,150,0.95)'); glow.addColorStop(1, 'rgba(255,200,80,0)');
    ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(0, -s * 1.58, s * 0.5, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe9a8'; ctx.beginPath(); ctx.arc(0, -s * 1.58, s * 0.11, 0, 7); ctx.fill();
  } else if (type === 'rock') {
    ctx.fillStyle = '#6e6390'; ctx.beginPath();
    ctx.moveTo(-s * 0.55, 0); ctx.lineTo(-s * 0.35, -s * 0.55); ctx.lineTo(s * 0.1, -s * 0.8);
    ctx.lineTo(s * 0.55, -s * 0.3); ctx.lineTo(s * 0.6, 0); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#8a7fb0'; ctx.beginPath();
    ctx.moveTo(-s * 0.35, -s * 0.55); ctx.lineTo(s * 0.1, -s * 0.8); ctx.lineTo(s * 0.2, -s * 0.2);
    ctx.lineTo(-s * 0.15, -s * 0.15); ctx.closePath(); ctx.fill();
  } else if (type === 'shroom') {
    ctx.fillStyle = '#f3e5cf'; roundRect(ctx, -s * 0.16, -s * 0.55, s * 0.32, s * 0.55, s * 0.1); ctx.fill();
    ctx.fillStyle = '#ff5d73'; ctx.beginPath(); ctx.arc(0, -s * 0.5, s * 0.55, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#fff';
    for (const [dx, dy, r] of [[-0.3, -0.72, 0.09], [0.05, -0.9, 0.11], [0.34, -0.68, 0.08]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#ffd23f'; ctx.fillRect(-s * 0.07, -s * 0.42, s * 0.14, s * 0.2);
  } else if (type === 'banner') {
    ctx.fillStyle = '#33335a'; ctx.fillRect(-s * 0.04, -s * 1.7, s * 0.08, s * 1.7);
    const cols = ['#ff4d7e', '#ffd23f', '#37e0ff'];
    ctx.fillStyle = cols[Math.abs(seed) % 3];
    ctx.beginPath(); ctx.moveTo(0, -s * 1.7);
    ctx.quadraticCurveTo(s * 0.55, -s * 1.55 + Math.sin(t * 3 + seed) * s * 0.05, s * 0.95, -s * 1.62);
    ctx.lineTo(s * 0.8, -s * 1.25); ctx.quadraticCurveTo(s * 0.4, -s * 1.3, 0, -s * 1.28);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s * 0.38, -s * 1.47, s * 0.1, 0, 7); ctx.fill();
  } else if (type === 'balloon') {
    const bob = Math.sin(t * 0.8 + seed) * s * 0.08;
    ctx.translate(0, -s * 2.6 + bob);
    const cols = ['#ff4d7e', '#ffd23f', '#37b6ff', '#7be382'];
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = cols[i]; ctx.beginPath();
      ctx.ellipse(0, 0, s * 0.62 * Math.abs(Math.cos(i * Math.PI / 4.6)), s * 0.78, 0, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(40,30,70,0.8)'; ctx.lineWidth = Math.max(1, s * 0.02);
    ctx.beginPath(); ctx.moveTo(-s * 0.3, s * 0.65); ctx.lineTo(-s * 0.16, s * 1.15);
    ctx.moveTo(s * 0.3, s * 0.65); ctx.lineTo(s * 0.16, s * 1.15); ctx.stroke();
    ctx.fillStyle = '#8a5a33'; roundRect(ctx, -s * 0.2, s * 1.15, s * 0.4, s * 0.32, s * 0.05); ctx.fill();
  } else if (type === 'stand') {
    ctx.fillStyle = '#4a3a75'; ctx.fillRect(-s * 0.9, -s * 0.95, s * 1.8, s * 0.95);
    ctx.fillStyle = '#ff4d7e'; ctx.beginPath();
    ctx.moveTo(-s, -s * 0.95); ctx.lineTo(s, -s * 0.95); ctx.lineTo(s * 0.8, -s * 1.3);
    ctx.lineTo(-s * 0.8, -s * 1.3); ctx.closePath(); ctx.fill();
    const cols = ['#ffd23f', '#37e0ff', '#ff8fd0', '#7be382', '#fff'];
    for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
      ctx.fillStyle = cols[(i + r * 2 + seed) % 5];
      ctx.beginPath(); ctx.arc(-s * 0.72 + i * s * 0.18, -s * (0.72 - r * 0.26) + Math.sin(t * 6 + i + r) * s * 0.02, s * 0.055, 0, 7); ctx.fill();
    }
  } else if (type === 'gantry') {
    // Drawn wide: scale here is the road half-width in pixels.
    const wdt = s;
    ctx.fillStyle = '#33335a';
    ctx.fillRect(-wdt * 1.12, -wdt * 0.62, wdt * 0.07, wdt * 0.62);
    ctx.fillRect(wdt * 1.05, -wdt * 0.62, wdt * 0.07, wdt * 0.62);
    ctx.fillStyle = '#241457'; roundRect(ctx, -wdt * 1.16, -wdt * 0.86, wdt * 2.32, wdt * 0.28, wdt * 0.05); ctx.fill();
    ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = Math.max(2, wdt * 0.02); ctx.stroke();
    for (let i = 0; i < 16; i++) for (let r = 0; r < 2; r++) {
      ctx.fillStyle = (i + r) % 2 ? '#fff' : '#191930';
      ctx.fillRect(-wdt * 1.12 + i * wdt * 0.14, -wdt * 0.86 + r * wdt * 0.05, wdt * 0.14, wdt * 0.05);
    }
    if (wdt > 90) text(ctx, '★ COMET KART CUP ★', 0, -wdt * 0.68, Math.min(34, wdt * 0.13), '#ffd23f');
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#37e0ff' : '#ff4d7e';
      ctx.beginPath(); ctx.arc(-wdt * 0.8 + i * wdt * 0.4, -wdt * 0.56, wdt * 0.028, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

export function drawItemBox(ctx, x, y, s, t, seed = 0) {
  const bob = Math.sin(t * 3 + seed) * s * 0.12, r = s * 0.5;
  ctx.save(); ctx.translate(x, y - s * 0.55 + bob); ctx.rotate(Math.sin(t * 2 + seed) * 0.18);
  const g = ctx.createLinearGradient(-r, -r, r, r);
  g.addColorStop(0, 'rgba(140,240,255,0.92)'); g.addColorStop(0.5, 'rgba(90,160,255,0.75)');
  g.addColorStop(1, 'rgba(255,140,220,0.85)');
  ctx.fillStyle = g; roundRect(ctx, -r, -r, r * 2, r * 2, r * 0.28); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, s * 0.05); ctx.stroke();
  text(ctx, '?', 0, 1, s * 0.85, '#fff');
  ctx.restore();
}
export function drawCoin(ctx, x, y, s, t, seed = 0) {
  const squash = Math.abs(Math.cos(t * 4 + seed));
  ctx.save(); ctx.translate(x, y - s * 0.45);
  ctx.fillStyle = '#ffd23f'; ctx.strokeStyle = '#c98f12'; ctx.lineWidth = Math.max(1, s * 0.06);
  ctx.beginPath(); ctx.ellipse(0, 0, s * 0.34 * (0.25 + 0.75 * squash), s * 0.42, 0, 0, 7); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#fff3b0'; ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.2 * (0.25 + 0.75 * squash), s * 0.28, 0, 0, 7); ctx.fill();
  ctx.restore();
}
export function drawPeel(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(10,5,30,0.3)'; ctx.beginPath(); ctx.ellipse(0, 0, s * 0.5, s * 0.12, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = Math.max(2, s * 0.16); ctx.lineCap = 'round';
  for (const a of [-0.9, -0.35, 0.25, 0.85]) {
    ctx.beginPath(); ctx.moveTo(0, -s * 0.12);
    ctx.quadraticCurveTo(Math.sin(a) * s * 0.5, -s * 0.55, Math.sin(a) * s * 0.72, -s * 0.08); ctx.stroke();
  }
  ctx.fillStyle = '#8a5a33'; ctx.fillRect(-s * 0.06, -s * 0.34, s * 0.12, s * 0.24);
  ctx.restore();
}
export const ITEM_ART = {
  comet: { name: 'Comet Boost', icon: '☄', color: '#37b6ff', blurb: 'Blast forward with comet fire' },
  shield: { name: 'Bubble Shield', icon: '◉', color: '#7be7ff', blurb: 'Blocks one spin-out' },
  magnet: { name: 'Star Magnet', icon: '🧲', color: '#ff8fd0', blurb: 'Pulls nearby coins to you' },
  peel: { name: 'Moon Peel', icon: '🍌', color: '#ffe14d', blurb: 'Drop a slippery peel behind' },
  seeker: { name: 'Seeker Spark', icon: '✦', color: '#ff9f43', blurb: 'Homes in on the kart ahead' },
};
