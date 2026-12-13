// render.js — everything the player sees, in one place.
// One job: draw the frame. Sky and water come from water.js, fish from
// fish.js, rod/line/bobber from casting.js; this module owns the stage itself
// (dock, reeds, boat), the HUD, the day-log/shop panel, the tension meter and
// the overlays (title, bite banner, catch card, day summary).

import { drawSky, drawWater, WATER_TOP, PALETTES } from './water.js';
import { drawFish, SPECIES } from './fish.js';
import { ANGLER, drawRod, drawLine, drawBobber, drawAim, rodBend, CAST_ZONES } from './casting.js';

export const W = 1280;
export const H = 720;
export const PANEL_X = 984;

const FONT = (px, bold = true) => `${bold ? '700' : '400'} ${px}px "Trebuchet MS", Verdana, sans-serif`;

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(16, 22, 30, ${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

function drawDock(ctx, phase, t) {
  // Wooden dock planks jutting from the left shore into the water.
  ctx.fillStyle = '#7a5a38';
  ctx.fillRect(0, 284, 210, 14);
  ctx.fillStyle = '#8a6a44';
  for (let i = 0; i < 6; i += 1) ctx.fillRect(8 + i * 34, 284, 28, 14);
  ctx.fillStyle = '#5d4326';
  ctx.fillRect(18, 296, 8, 42);
  ctx.fillRect(188, 296, 8, 42);
  // A tackle box and a bucket on the dock.
  ctx.fillStyle = '#a34d2d';
  ctx.fillRect(52, 262, 34, 22);
  ctx.fillStyle = '#d8d8d8';
  ctx.fillRect(52, 262, 34, 5);
  ctx.fillStyle = '#3f6d8a';
  ctx.beginPath();
  ctx.moveTo(102, 284);
  ctx.lineTo(108, 258);
  ctx.lineTo(126, 258);
  ctx.lineTo(132, 284);
  ctx.closePath();
  ctx.fill();
  // Reeds on the right shore, swaying.
  ctx.strokeStyle = phase === 'dusk' ? '#22301f' : '#3f6b35';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 9; i += 1) {
    const rx = 936 + i * 5.5;
    const sway = Math.sin(t * 1.1 + i * 0.9) * 6;
    const rh = 52 + (i % 3) * 14;
    ctx.beginPath();
    ctx.moveTo(rx, WATER_TOP + 2);
    ctx.quadraticCurveTo(rx + sway * 0.4, WATER_TOP - rh * 0.6, rx + sway, WATER_TOP - rh);
    ctx.stroke();
    if (i % 3 === 0) {
      ctx.fillStyle = '#6b4a2f';
      ctx.beginPath();
      ctx.ellipse(rx + sway, WATER_TOP - rh - 4, 3.5, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawHud(ctx, s) {
  ctx.fillStyle = 'rgba(12, 18, 26, 0.88)';
  ctx.fillRect(0, 0, W, 56);
  ctx.fillStyle = '#f5f2e8';
  ctx.font = FONT(22);
  ctx.textAlign = 'left';
  ctx.fillText('LAKE MERRIWA', 16, 36);
  ctx.font = FONT(13, false);
  ctx.fillStyle = '#b8c8d8';
  ctx.fillText('a quiet fishing day', 208, 35);

  // Spot tabs (clickable).
  const spots = ['dock', 'reeds', 'deep'];
  let sx = 400;
  ctx.font = FONT(14);
  s.spotRects = [];
  for (const sp of spots) {
    const label = CAST_ZONES[sp].label;
    const wdt = ctx.measureText(label).width + 22;
    const active = s.spot === sp;
    ctx.fillStyle = active ? '#e8a020' : 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(sx, 12, wdt, 32, 8);
    ctx.fill();
    ctx.fillStyle = active ? '#1a1a1a' : '#e8e8e8';
    ctx.fillText(label, sx + 11, 34);
    s.spotRects.push({ id: sp, x: sx, y: 12, w: wdt, h: 32 });
    sx += wdt + 8;
  }

  // Time of day (click cycles dawn → noon → dusk).
  const p = PALETTES[s.phase];
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.beginPath();
  ctx.roundRect(sx + 4, 12, 92, 32, 8);
  ctx.fill();
  s.timeRect = { x: sx + 4, y: 12, w: 92, h: 32 };
  ctx.fillStyle = '#ffe9b0';
  ctx.font = FONT(14);
  ctx.fillText('◐ ' + p.label, sx + 16, 34);
  ctx.fillStyle = p.sun;
  ctx.beginPath();
  ctx.arc(sx + 20, 28, 6, 0, Math.PI * 2);
  ctx.fill();

  // Coins, day value, catches — the numbers that matter.
  const right = (label, value, x, color = '#f5f2e8') => {
    ctx.font = FONT(12, false);
    ctx.fillStyle = '#b8c8d8';
    ctx.textAlign = 'right';
    ctx.fillText(label, x, 22);
    ctx.font = FONT(20);
    ctx.fillStyle = color;
    ctx.fillText(value, x, 44);
    ctx.textAlign = 'left';
  };
  right('COINS', String(s.coins), 1050, '#ffd76a');
  right('DAY VALUE', '$' + s.dayValue, 1150, '#8fe08f');
  right('CAUGHT', String(s.caughtCount), 1248, '#f5f2e8');
}

function drawSidePanel(ctx, s, t) {
  const x = PANEL_X;
  const y = 64;
  const w = W - x - 8;
  panel(ctx, x, y, w, 240);
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(15);
  ctx.fillText('DAY ' + s.day + ' LOG', x + 12, y + 24);
  ctx.fillStyle = '#b8c8d8';
  ctx.font = FONT(12, false);
  ctx.fillText(s.phase.toUpperCase() + ' · ' + CAST_ZONES[s.spot].label, x + 12, y + 42);

  if (s.log.length === 0) {
    ctx.fillStyle = '#8fa0b0';
    ctx.font = FONT(13, false);
    ctx.fillText('No catch yet today.', x + 12, y + 78);
    ctx.fillText('Cast a line and watch', x + 12, y + 98);
    ctx.fillText('the bobber.', x + 12, y + 118);
  } else {
    ctx.font = FONT(13);
    const rows = s.log.slice(-6);
    rows.forEach((c, i) => {
      const ry = y + 66 + i * 22;
      ctx.fillStyle = '#e8e8e8';
      ctx.fillText(c.name, x + 12, ry);
      ctx.fillStyle = '#8fa0b0';
      ctx.font = FONT(12, false);
      ctx.fillText(c.weight.toFixed(1) + ' kg', x + 150, ry);
      ctx.fillStyle = '#8fe08f';
      ctx.font = FONT(13);
      ctx.textAlign = 'right';
      ctx.fillText('$' + c.value, x + w - 12, ry);
      ctx.textAlign = 'left';
      ctx.font = FONT(13);
    });
  }
  // Day total — big, so it reads even shrunk to 768 px wide.
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x + 8, y + 200, w - 16, 1);
  ctx.fillStyle = '#b8c8d8';
  ctx.font = FONT(13, false);
  ctx.fillText('DAY TOTAL', x + 12, y + 224);
  ctx.fillStyle = '#8fe08f';
  ctx.font = FONT(24);
  ctx.textAlign = 'right';
  ctx.fillText('$' + s.dayValue, x + w - 12, y + 228);
  ctx.textAlign = 'left';

  // Shop.
  const sy = y + 252;
  panel(ctx, x, sy, w, 300);
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(15);
  ctx.fillText('TACKLE SHOP', x + 12, sy + 24);
  ctx.fillStyle = '#8fa0b0';
  ctx.font = FONT(12, false);
  ctx.fillText('Click to buy · 1/2/3 select gear', x + 12, sy + 42);
  s.shopRects = [];
  const items = [
    { id: 'spinner', name: 'Spinner Lure', price: 25, owned: s.ownedGear.includes('spinner') },
    { id: 'fly', name: 'Fly Kit', price: 40, owned: s.ownedGear.includes('fly') },
    { id: 'line', name: 'Stronger Line', price: 30, owned: s.strongLine },
    { id: 'bait', name: 'Lucky Bait ×3', price: 15, owned: false },
  ];
  items.forEach((it, i) => {
    const iy = sy + 56 + i * 44;
    const afford = s.coins >= it.price;
    ctx.fillStyle = it.owned ? 'rgba(143, 224, 143, 0.14)' : afford ? 'rgba(255,255,255,0.07)' : 'rgba(255,255,255,0.03)';
    ctx.beginPath();
    ctx.roundRect(x + 8, iy, w - 16, 38, 7);
    ctx.fill();
    ctx.fillStyle = it.owned ? '#8fe08f' : '#e8e8e8';
    ctx.font = FONT(13);
    ctx.fillText(it.name, x + 16, iy + 23);
    ctx.fillStyle = it.owned ? '#8fe08f' : afford ? '#ffd76a' : '#8fa0b0';
    ctx.font = FONT(13);
    ctx.textAlign = 'right';
    ctx.fillText(it.owned ? 'OWNED' : '$' + it.price, x + w - 16, iy + 23);
    ctx.textAlign = 'left';
    s.shopRects.push({ id: it.id, x: x + 8, y: iy, w: w - 16, h: 38 });
  });
  // Gear row.
  ctx.fillStyle = '#b8c8d8';
  ctx.font = FONT(12, false);
  ctx.fillText('GEAR: ' + s.gear.toUpperCase() + (s.luckyBait > 0 ? '  ·  Lucky bait ×' + s.luckyBait : ''), x + 12, sy + 244);
  // End day button.
  ctx.fillStyle = 'rgba(232, 160, 32, 0.9)';
  ctx.beginPath();
  ctx.roundRect(x + 8, sy + 256, w - 16, 32, 7);
  ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.font = FONT(14);
  ctx.fillText('END DAY  (N)', x + 16, sy + 277);
  s.endDayRect = { x: x + 8, y: sy + 256, w: w - 16, h: 32 };
}

function drawTension(ctx, s) {
  if (s.castPhase !== 'fight') return;
  const x = 60;
  const y = H - 92;
  const w = 420;
  ctx.fillStyle = 'rgba(12, 18, 26, 0.8)';
  ctx.beginPath();
  ctx.roundRect(x - 12, y - 26, w + 24, 66, 9);
  ctx.fill();
  ctx.fillStyle = '#f5f2e8';
  ctx.font = FONT(13);
  ctx.fillText('LINE TENSION — hold SPACE to reel, release to ease off', x, y - 8);
  // Bar.
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 16, 6);
  ctx.fill();
  const frac = s.tension / (s.strongLine ? 125 : 100);
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#8fe08f');
  grad.addColorStop(0.6, '#ffd76a');
  grad.addColorStop(0.85, '#ff8a4e');
  grad.addColorStop(1, '#ff5a4e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(6, w * Math.min(1, frac)), 16, 6);
  ctx.fill();
  // Safe zone ticks.
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.fillRect(x + w * 0.14, y - 3, 1, 22);
  ctx.fillStyle = '#ff5a4e';
  ctx.font = FONT(12);
  ctx.fillText('SNAP!', x + w - 40, y - 8);
  ctx.fillStyle = '#b8c8d8';
  ctx.font = FONT(12, false);
  ctx.fillText('too slack — the fish slips away', x, y + 32);
  // Distance + stamina.
  ctx.fillStyle = '#f5f2e8';
  ctx.font = FONT(14);
  ctx.fillText('DISTANCE ' + Math.ceil(s.fish.distance) + ' m', x + w + 24, y + 14);
  if (s.fish) {
    ctx.fillStyle = '#8fa0b0';
    ctx.font = FONT(12, false);
    ctx.fillText(s.fish.spec.name + ' stamina ' + Math.round(s.fish.stamina) + '%', x + w + 24, y + 32);
  }
}

function drawBiteBanner(ctx, s, t) {
  if (s.castPhase !== 'bite') return;
  const pulse = 1 + Math.sin(t * 10) * 0.06;
  ctx.save();
  ctx.translate(W / 2 - 190, 120);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = 'rgba(232, 58, 46, 0.92)';
  ctx.beginPath();
  ctx.roundRect(0, 0, 380, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(25);
  ctx.textAlign = 'center';
  ctx.fillText('BITE!  SET THE HOOK!', 190, 36);
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(12, 18, 26, 0.8)';
  ctx.beginPath();
  ctx.roundRect(W / 2 - 132, 182, 264, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = FONT(14, false);
  ctx.textAlign = 'center';
  ctx.fillText('Press SPACE or click now — ' + s.biteWindow.toFixed(1) + ' s left', W / 2, 200);
  ctx.textAlign = 'left';
}

function drawCaughtCard(ctx, s) {
  if (s.castPhase !== 'caught' || !s.lastCatch) return;
  const c = s.lastCatch;
  const cx = 300;
  const cy = 120;
  panel(ctx, cx, cy, 380, 168, 0.94);
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(15);
  ctx.fillText('CAUGHT!', cx + 16, cy + 28);
  ctx.fillStyle = '#f5f2e8';
  ctx.font = FONT(24);
  ctx.fillText(c.name, cx + 16, cy + 62);
  ctx.font = FONT(16, false);
  ctx.fillStyle = '#b8c8d8';
  ctx.fillText(c.weight.toFixed(1) + ' kg  ·  ' + CAST_ZONES[s.spot].label + '  ·  ' + s.phase.toUpperCase(), cx + 16, cy + 90);
  ctx.fillStyle = '#8fe08f';
  ctx.font = FONT(28);
  ctx.fillText('+$' + c.value, cx + 16, cy + 128);
  ctx.fillStyle = '#8fa0b0';
  ctx.font = FONT(12, false);
  ctx.fillText('Day total now $' + s.dayValue + '  ·  ' + s.caughtCount + ' fish today', cx + 16, cy + 152);
}

function drawTitle(ctx, s, t) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#f5f2e8';
  ctx.font = FONT(52);
  ctx.textAlign = 'center';
  ctx.fillText('LAKE MERRIWA', W / 2, 200);
  ctx.font = FONT(20, false);
  ctx.fillStyle = '#ffd76a';
  ctx.fillText('a quiet day of fishing — dawn, noon and dusk', W / 2, 238);
  ctx.font = FONT(16, false);
  ctx.fillStyle = '#e8e8e8';
  const lines = [
    'Move the mouse to aim, click to cast.',
    'Watch the bobber. When it plunges — SPACE or click to set the hook.',
    'Hold SPACE to reel. Mind the tension: too much snaps the line,',
    'too little and the fish slips away.',
    '1 / 2 / 3 — gear · Q / W / E — spot · T — time of day · N — end day',
  ];
  lines.forEach((ln, i) => ctx.fillText(ln, W / 2, 300 + i * 28));
  const blink = 0.55 + 0.45 * Math.sin(t * 3);
  ctx.globalAlpha = blink;
  ctx.font = FONT(22);
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CLICK TO START FISHING', W / 2, 490);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawDaySummary(ctx, s) {
  ctx.fillStyle = 'rgba(10, 14, 20, 0.6)';
  ctx.fillRect(0, 0, W, H);
  const sum = s.daySummary;
  panel(ctx, 380, 150, 520, 330, 0.96);
  ctx.fillStyle = '#ffd76a';
  ctx.font = FONT(20);
  ctx.textAlign = 'center';
  ctx.fillText('DAY ' + sum.day + ' — WHAT THE DAY WAS WORTH', 640, 196);
  ctx.fillStyle = '#f5f2e8';
  ctx.font = FONT(44);
  ctx.fillText('$' + sum.value, 640, 258);
  ctx.font = FONT(16, false);
  ctx.fillStyle = '#b8c8d8';
  ctx.fillText(sum.catches + ' fish caught', 640, 292);
  if (sum.best) {
    ctx.fillStyle = '#8fe08f';
    ctx.font = FONT(16);
    ctx.fillText('Best catch: ' + sum.best.name + ' — ' + sum.best.weight.toFixed(1) + ' kg ($' + sum.best.value + ')', 640, 326);
  }
  ctx.fillStyle = '#e8e8e8';
  ctx.font = FONT(16, false);
  ctx.fillText('Coins in the tackle box: ' + s.coins, 640, 366);
  const blink = 0.55 + 0.45 * Math.sin(s.t * 3);
  ctx.globalAlpha = blink;
  ctx.font = FONT(18);
  ctx.fillText('Press N or click to start day ' + (sum.day + 1), 640, 430);
  ctx.globalAlpha = 1;
  ctx.textAlign = 'left';
}

function drawHelp(ctx, s) {
  if (s.castPhase === 'fight') return;
  ctx.fillStyle = 'rgba(12, 18, 26, 0.65)';
  ctx.fillRect(16, H - 34, 640, 24);
  ctx.fillStyle = '#c8d4de';
  ctx.font = FONT(13, false);
  const hints = {
    aim: 'Mouse to aim · Click to cast · 1/2/3 gear · Q/W/E spot · T time · N end day',
    waiting: 'Waiting… watch the bobber. A bite is coming.',
    bite: 'NOW! SPACE or click!',
    caught: 'Nice catch. Cast again when ready.',
  };
  ctx.fillText(hints[s.castPhase] || hints.aim, 24, H - 17);
}

/** The whole frame. */
export function drawGame(ctx, s) {
  const t = s.t;
  drawSky(ctx, s.phase, t, W);
  drawWater(ctx, s.phase, t, W, H, s.ripples);
  drawDock(ctx, s.phase, t);

  // Cast zone hint while aiming.
  if (s.castPhase === 'aim' || s.castPhase === 'flying') {
    const z = CAST_ZONES[s.spot];
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.beginPath();
    ctx.ellipse((z.x0 + z.x1) / 2, (z.y0 + z.y1) / 2, (z.x1 - z.x0) / 2, (z.y1 - z.y0) / 2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Rod, line, bobber, fish.
  const tip = s.rodTip;
  drawRod(ctx, tip, rodBend(s.tension, s.castPhase === 'fight'), s.phase);
  if (s.castPhase === 'aim') {
    drawAim(ctx, s.aim, true);
  } else if (s.castPhase === 'flying' && s.castFlight) {
    const pos = s.castFlightPos;
    drawLine(ctx, tip, pos, 0, false);
    drawBobber(ctx, pos.x, pos.y, t, false);
  } else if (s.castPhase === 'waiting' || s.castPhase === 'bite') {
    drawLine(ctx, tip, s.bobber, 0, false);
    drawBobber(ctx, s.bobber.x, s.bobber.y, t, s.castPhase === 'bite');
  } else if (s.castPhase === 'fight' && s.fish) {
    const fishEnd = { x: s.fish.x, y: s.fish.y - 6 };
    drawLine(ctx, tip, fishEnd, s.tension, true);
    // The hooked fish, visible under the surface, fighting.
    ctx.save();
    ctx.globalAlpha = 0.95;
    drawFish(ctx, s.fish, t, s.fish.x < s.bobber.x ? -1 : 1);
    ctx.restore();
    ctx.fillStyle = '#f5f2e8';
    ctx.font = FONT(15);
    ctx.textAlign = 'center';
    ctx.fillText(s.fish.spec.name + '!', s.fish.x, s.fish.y - s.fish.spec.tall - 12);
    ctx.textAlign = 'left';
    // Splash rings where the fish breaks the surface on a jump.
    if (s.fish.jumpT >= 0 && s.fish.y < 330) {
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(s.fish.x, 302, 26, 7, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  drawHud(ctx, s);
  drawSidePanel(ctx, s, t);
  drawTension(ctx, s);
  drawBiteBanner(ctx, s, t);
  drawCaughtCard(ctx, s);
  drawHelp(ctx, s);
  if (s.screen === 'title') drawTitle(ctx, s, t);
  if (s.screen === 'dayend') drawDaySummary(ctx, s);
  void SPECIES;
}
