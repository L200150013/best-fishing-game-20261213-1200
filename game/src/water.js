// water.js — the lake itself: sky and light for dawn / noon / dusk, the three
// fishing spots (dock, reeds, deep water), and everything living or growing
// under the surface that is not a fish: weed beds, rocks, light rays, bubbles.

export const SURFACE_Y = 302;
export const FLOOR_Y = 688;

export const TIMES = {
  dawn: {
    label: 'DAWN', sky: ['#f7c8a0', '#f9e3b8', '#bfe0e8'], sun: '#ffb347', sunX: 0.78, sunY: 0.3,
    hill: '#7d9b76', hillFar: '#a8bf9a', waterTop: '#5fb3b8', waterDeep: '#1d5f6e',
    ray: 'rgba(255,214,150,0.16)', tint: 'rgba(255,170,90,0.10)',
  },
  noon: {
    label: 'NOON', sky: ['#7ec8f2', '#bfe8fb', '#e8f7ff'], sun: '#fff3b0', sunX: 0.62, sunY: 0.14,
    hill: '#5e9464', hillFar: '#93bc8a', waterTop: '#3fa7c4', waterDeep: '#155e7d',
    ray: 'rgba(210,245,255,0.20)', tint: 'rgba(255,255,255,0)',
  },
  dusk: {
    label: 'DUSK', sky: ['#3b3a6e', '#c65d7b', '#f2a65a'], sun: '#ff8c42', sunX: 0.2, sunY: 0.34,
    hill: '#3d4a5c', hillFar: '#5c5a7a', waterTop: '#3d6e8c', waterDeep: '#122f47',
    ray: 'rgba(255,150,90,0.13)', tint: 'rgba(90,50,120,0.14)',
  },
};

export const SPOTS = {
  dock: { label: 'DOCK', hint: 'Perch & bass under the pier' },
  reeds: { label: 'REEDS', hint: 'Sunfish hide in the shallows' },
  deep: { label: 'DEEP WATER', hint: 'Pike, catfish… and the golden koi' },
};

// Fixed scenery layout (seeded once) so the lake looks the same every visit.
function seeded(seed) {
  let s = seed;
  return () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
}
const rnd = seeded(20261214);
export const WEEDS = Array.from({ length: 26 }, () => ({
  x: 30 + rnd() * 1220, h: 60 + rnd() * 150, lean: rnd() * 6.28, w: 5 + rnd() * 7,
}));
export const ROCKS = Array.from({ length: 14 }, () => ({
  x: 20 + rnd() * 1240, r: 16 + rnd() * 42, squash: 0.45 + rnd() * 0.3,
}));
export const BUBBLES = Array.from({ length: 34 }, () => ({
  x: 40 + rnd() * 1200, y: rnd(), r: 1.5 + rnd() * 3.5, speed: 0.008 + rnd() * 0.02,
}));

export function drawSky(ctx, W, time, t) {
  const p = TIMES[time];
  const grad = ctx.createLinearGradient(0, 0, 0, SURFACE_Y);
  grad.addColorStop(0, p.sky[0]);
  grad.addColorStop(0.6, p.sky[1]);
  grad.addColorStop(1, p.sky[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, SURFACE_Y);

  // Sun with a soft halo.
  const sx = W * p.sunX, sy = SURFACE_Y * p.sunY + 40;
  const halo = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
  halo.addColorStop(0, p.sun);
  halo.addColorStop(0.25, p.sun + '88');
  halo.addColorStop(1, p.sun + '00');
  ctx.fillStyle = halo;
  ctx.fillRect(sx - 140, sy - 140, 280, 280);
  ctx.fillStyle = p.sun;
  ctx.beginPath();
  ctx.arc(sx, sy, 30, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds.
  ctx.fillStyle = time === 'dusk' ? 'rgba(255,190,170,0.5)' : 'rgba(255,255,255,0.85)';
  for (let i = 0; i < 5; i++) {
    const cx = ((i * 317 + t * (4 + i)) % (W + 260)) - 130;
    const cy = 44 + (i % 3) * 34;
    const s = 0.7 + (i % 3) * 0.25;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 58 * s, 17 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 36 * s, cy + 5, 42 * s, 14 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(cx - 38 * s, cy + 6, 38 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Two hill ridges with a pine line on the far shore.
  ridge(ctx, W, SURFACE_Y - 58, 46, p.hillFar, 7);
  ridge(ctx, W, SURFACE_Y - 26, 34, p.hill, 13);
  ctx.fillStyle = p.hill;
  for (let i = 0; i < 46; i++) {
    const px = (i / 46) * W + Math.sin(i * 12.9898) * 9;
    const ph = 14 + ((i * 37) % 12);
    const base = SURFACE_Y - 30 - Math.abs(Math.sin(i * 1.7)) * 22;
    ctx.beginPath();
    ctx.moveTo(px - 7, base);
    ctx.lineTo(px, base - ph);
    ctx.lineTo(px + 7, base);
    ctx.closePath();
    ctx.fill();
  }
  // Birds at dawn and dusk.
  if (time !== 'noon') {
    ctx.strokeStyle = 'rgba(40,40,70,0.7)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const bx = ((i * 290 + t * 22) % (W + 120)) - 60;
      const by = 70 + i * 16 + Math.sin(t * 2 + i) * 4;
      const flap = Math.sin(t * 7 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 9, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 9, by + flap);
      ctx.stroke();
    }
  }
}

function ridge(ctx, W, baseY, amp, color, seedMul) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, SURFACE_Y);
  for (let x = 0; x <= W; x += 64) {
    const y = baseY - (0.35 + 0.65 * Math.abs(Math.sin(x * 0.0022 * seedMul + seedMul))) * amp;
    ctx.quadraticCurveTo(x - 32, y - amp * 0.35, x, y);
  }
  ctx.lineTo(W, SURFACE_Y);
  ctx.closePath();
  ctx.fill();
}

export function drawWater(ctx, W, H, time, spot, t) {
  const p = TIMES[time];
  const grad = ctx.createLinearGradient(0, SURFACE_Y, 0, H);
  grad.addColorStop(0, p.waterTop);
  grad.addColorStop(0.45, p.waterDeep);
  grad.addColorStop(1, shade(p.waterDeep, -28));
  ctx.fillStyle = grad;
  ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);

  // Slanted light rays.
  ctx.fillStyle = p.ray;
  for (let i = 0; i < 6; i++) {
    const rx = 90 + i * 205 + Math.sin(t * 0.35 + i * 1.9) * 26;
    ctx.beginPath();
    ctx.moveTo(rx, SURFACE_Y);
    ctx.lineTo(rx + 54, SURFACE_Y);
    ctx.lineTo(rx - 70, FLOOR_Y);
    ctx.lineTo(rx - 150, FLOOR_Y);
    ctx.closePath();
    ctx.fill();
  }

  // Sandy floor with pebbles.
  ctx.fillStyle = time === 'dusk' ? '#5c5a4a' : '#c9b380';
  ctx.beginPath();
  ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 40) {
    ctx.lineTo(x, FLOOR_Y + Math.sin(x * 0.011) * 9);
  }
  ctx.lineTo(W, H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(90,80,60,0.5)';
  for (let i = 0; i < 60; i++) {
    const px = (i * 211) % W;
    ctx.beginPath();
    ctx.ellipse(px, FLOOR_Y + 12 + ((i * 53) % 26), 4 + (i % 4) * 2, 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rocks.
  for (const rock of ROCKS) {
    const ry = FLOOR_Y + 16 - rock.r * rock.squash * 0.4;
    ctx.fillStyle = time === 'dusk' ? '#46505e' : '#7a8894';
    ctx.beginPath();
    ctx.ellipse(rock.x, ry, rock.r, rock.r * rock.squash, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath();
    ctx.ellipse(rock.x - rock.r * 0.3, ry - rock.r * rock.squash * 0.55, rock.r * 0.4, rock.r * rock.squash * 0.4, -0.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Weed beds swaying in the current; thicker at the reeds spot.
  const weedCount = spot === 'reeds' ? WEEDS.length : 15;
  for (let i = 0; i < weedCount; i++) {
    const weed = WEEDS[i];
    const sway = Math.sin(t * 1.1 + weed.lean) * 13;
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(46,140,90,0.85)' : 'rgba(30,110,80,0.8)';
    ctx.lineWidth = weed.w;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(weed.x, FLOOR_Y + 14);
    ctx.quadraticCurveTo(weed.x + sway * 0.4, FLOOR_Y - weed.h * 0.55, weed.x + sway, FLOOR_Y - weed.h);
    ctx.stroke();
    ctx.lineWidth = weed.w * 0.55;
    ctx.beginPath();
    ctx.moveTo(weed.x + 9, FLOOR_Y + 14);
    ctx.quadraticCurveTo(weed.x + 9 - sway * 0.3, FLOOR_Y - weed.h * 0.4, weed.x + 9 - sway * 0.7, FLOOR_Y - weed.h * 0.72);
    ctx.stroke();
  }

  // Rising bubbles.
  ctx.strokeStyle = 'rgba(230,250,255,0.55)';
  ctx.lineWidth = 1.2;
  for (const b of BUBBLES) {
    const by = FLOOR_Y - ((b.y + t * b.speed) % 1) * (FLOOR_Y - SURFACE_Y - 16);
    ctx.beginPath();
    ctx.arc(b.x + Math.sin(t * 2 + b.y * 20) * 3, by, b.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Surface: bright skin, moving wavelets and the sun's glitter path.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fillRect(0, SURFACE_Y - 2, W, 3);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 22; i++) {
    const wx = ((i * 173 + t * 26) % (W + 90)) - 45;
    const wy = SURFACE_Y + 4 + (i % 4) * 7;
    ctx.beginPath();
    ctx.moveTo(wx, wy);
    ctx.quadraticCurveTo(wx + 16, wy - 3.5, wx + 32, wy);
    ctx.stroke();
  }
  const glitterX = W * TIMES[time].sunX;
  ctx.fillStyle = TIMES[time].sun + '55';
  for (let i = 0; i < 16; i++) {
    const gy = SURFACE_Y + 8 + i * 15;
    const gw = 26 + i * 7 + Math.sin(t * 3 + i * 2.4) * 14;
    ctx.fillRect(glitterX - gw / 2 + Math.sin(i * 7.3 + t) * 16, gy, gw, 3);
  }
  if (p.tint !== 'rgba(255,255,255,0)') {
    ctx.fillStyle = p.tint;
    ctx.fillRect(0, SURFACE_Y, W, H - SURFACE_Y);
  }
}

// The spot dressing at the surface: pier, reed bank, or the little boat.
export function drawSpot(ctx, spot, t) {
  if (spot === 'dock') {
    // Pier posts going into the water.
    ctx.fillStyle = '#6d4c2f';
    for (const px of [46, 128, 210]) ctx.fillRect(px, SURFACE_Y - 8, 15, 118);
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    for (const px of [46, 128, 210]) ctx.fillRect(px + 10, SURFACE_Y - 8, 5, 118);
    // Deck planks.
    ctx.fillStyle = '#9a6b40';
    ctx.fillRect(8, SURFACE_Y - 22, 252, 15);
    ctx.fillStyle = '#b07f4e';
    ctx.fillRect(8, SURFACE_Y - 22, 252, 5);
    ctx.strokeStyle = 'rgba(70,45,20,0.55)';
    ctx.lineWidth = 2;
    for (let x = 40; x < 260; x += 32) {
      ctx.beginPath(); ctx.moveTo(x, SURFACE_Y - 22); ctx.lineTo(x, SURFACE_Y - 7); ctx.stroke();
    }
    // Tackle box and bucket on the pier.
    ctx.fillStyle = '#c0392b';
    ctx.fillRect(38, SURFACE_Y - 46, 44, 24);
    ctx.fillStyle = '#922b21';
    ctx.fillRect(38, SURFACE_Y - 46, 44, 7);
    ctx.fillStyle = '#f1c40f';
    ctx.fillRect(54, SURFACE_Y - 42, 12, 6);
    ctx.fillStyle = '#5d8aa8';
    ctx.beginPath();
    ctx.moveTo(222, SURFACE_Y - 22);
    ctx.lineTo(228, SURFACE_Y - 48);
    ctx.lineTo(252, SURFACE_Y - 48);
    ctx.lineTo(256, SURFACE_Y - 22);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8d8ea';
    ctx.fillRect(228, SURFACE_Y - 48, 24, 5);
  } else if (spot === 'reeds') {
    // Grassy bank the angler stands on.
    ctx.fillStyle = '#6a9a4e';
    ctx.beginPath();
    ctx.moveTo(0, SURFACE_Y + 26);
    ctx.quadraticCurveTo(150, SURFACE_Y - 34, 300, SURFACE_Y + 4);
    ctx.lineTo(300, SURFACE_Y + 40);
    ctx.lineTo(0, SURFACE_Y + 40);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#87b866';
    ctx.beginPath();
    ctx.moveTo(0, SURFACE_Y + 18);
    ctx.quadraticCurveTo(150, SURFACE_Y - 40, 296, SURFACE_Y - 2);
    ctx.quadraticCurveTo(150, SURFACE_Y - 22, 0, SURFACE_Y + 30);
    ctx.closePath();
    ctx.fill();
    // Tall reed clumps framing both sides.
    drawReeds(ctx, 26, t, 1);
    drawReeds(ctx, 330, t, 0.8);
    drawReeds(ctx, 950, t, 0.9);
    // Lily pads with one pink flower.
    for (const [lx, lr] of [[420, 30], [520, 22], [700, 26], [860, 20]]) {
      ctx.fillStyle = '#3e8e4f';
      ctx.beginPath();
      ctx.ellipse(lx + Math.sin(t + lx) * 3, SURFACE_Y + 6, lr, lr * 0.3, 0, 0.35, Math.PI * 2 - 0.35);
      ctx.fill();
    }
    ctx.fillStyle = '#f28bb4';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(420 + Math.cos(i * 1.26) * 7, SURFACE_Y - 2 + Math.sin(i * 1.26) * 3, 7, 4.5, i * 1.26, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#ffd93d';
    ctx.beginPath(); ctx.arc(420, SURFACE_Y - 2, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    // Deep water: the angler fishes from a small rowboat.
    const bob = Math.sin(t * 1.4) * 3;
    ctx.save();
    ctx.translate(0, bob);
    ctx.fillStyle = '#7a4a2b';
    ctx.beginPath();
    ctx.moveTo(52, SURFACE_Y - 6);
    ctx.lineTo(268, SURFACE_Y - 6);
    ctx.quadraticCurveTo(246, SURFACE_Y + 34, 196, SURFACE_Y + 40);
    ctx.lineTo(112, SURFACE_Y + 40);
    ctx.quadraticCurveTo(70, SURFACE_Y + 30, 52, SURFACE_Y - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#96603a';
    ctx.fillRect(52, SURFACE_Y - 14, 216, 10);
    ctx.strokeStyle = 'rgba(60,35,15,0.6)';
    ctx.lineWidth = 2;
    for (const ly of [6, 18, 30]) {
      ctx.beginPath();
      ctx.moveTo(66, SURFACE_Y + ly);
      ctx.quadraticCurveTo(160, SURFACE_Y + ly + 8, 252, SURFACE_Y + ly);
      ctx.stroke();
    }
    ctx.fillStyle = '#b07f4e';
    ctx.fillRect(120, SURFACE_Y - 24, 74, 9);
    ctx.restore();
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 2;
    for (const r of [150, 196]) {
      ctx.beginPath();
      ctx.ellipse(160, SURFACE_Y + 34 + bob, r, 9, 0, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
  }
}

function drawReeds(ctx, baseX, t, scale) {
  for (let i = 0; i < 9; i++) {
    const rx = baseX + i * 13 - 40;
    const rh = (120 + ((i * 47) % 70)) * scale;
    const sway = Math.sin(t * 1.3 + i * 1.1) * 7;
    ctx.strokeStyle = i % 2 ? '#4e8a3d' : '#639e4a';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(rx, SURFACE_Y + 22);
    ctx.quadraticCurveTo(rx + sway * 0.4, SURFACE_Y - rh * 0.6, rx + sway, SURFACE_Y - rh);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#7a4a2b';
      ctx.beginPath();
      ctx.ellipse(rx + sway, SURFACE_Y - rh - 8, 5, 15, sway * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function shade(hex, amt) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, (n >> 16) + amt));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 0xff) + amt));
  const b = Math.max(0, Math.min(255, (n & 0xff) + amt));
  return `rgb(${r},${g},${b})`;
}
