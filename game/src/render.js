// render.js — everything drawn on the canvas: the angler and bent rod, the
// line whose colour tells the tension, splash particles, and the HUD (spot
// and time tabs, coins, day log, quest, tackle shop, species collection,
// tension meter, bite banner and the catch card).

import { drawFish, SPECIES } from './fish.js';
import { drawSky, drawWater, drawSpot, SURFACE_Y, TIMES, SPOTS } from './water.js';
import { lineStyle, ROD_TIP, ANGLER_X } from './casting.js';
import { BAITS, GEAR } from './shop.js';

export const W = 1280;
export const H = 720;

// Clickable regions, shared with the input handling in game.js.
export const SPOT_BTNS = ['dock', 'reeds', 'deep'].map((id, i) => ({ id, x: 176 + i * 122, y: 9, w: 114, h: 38 }));
export const TIME_BTN = { x: 552, y: 9, w: 118, h: 38 };
export const PANEL = { x: 1006, y: 64, w: 260, h: 578 };
export const SHOP_ROWS = GEAR.map((g, i) => ({ id: g.id, x: PANEL.x + 10, y: 398 + i * 54, w: PANEL.w - 20, h: 48 }));
export const BAIT_BTNS = Object.keys(BAITS).map((id, i) => ({ id, x: 16 + i * 104, y: 540, w: 96, h: 40 }));

const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
const ink = '#f4f7f5';
const dim = '#b9cdc9';

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(10,28,38,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

function text(ctx, str, x, y, size, color = ink, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

export function rodTip(state) {
  if (state.phase === 'fighting') {
    const pull = state.fight.tension / 100;
    return { x: ROD_TIP.x + 26 + pull * 34, y: ROD_TIP.y + 14 + pull * 52 };
  }
  if (state.phase === 'casting') {
    const k = state.castK;
    return { x: ROD_TIP.x - 60 + k * 120, y: ROD_TIP.y - 46 + k * 66 };
  }
  if (state.phase === 'bite') return { x: ROD_TIP.x + 8, y: ROD_TIP.y + 26 };
  return { ...ROD_TIP };
}

export function drawScene(ctx, state, t) {
  drawSky(ctx, W, state.time, t);
  drawWater(ctx, W, H, state.time, state.spot, t);

  // Distant fish first (pale silhouettes), then the near school.
  for (const f of state.ambient) {
    if (f.far) drawFish(ctx, f.species, f.x, f.y, f.size, f.dir, t * f.wig + f.phase, 0.4, true);
  }
  drawSpot(ctx, state.spot, t);
  for (const f of state.ambient) {
    if (!f.far) drawFish(ctx, f.species, f.x, f.y, f.size, f.dir, t * f.wig + f.phase, 0.96);
  }

  // The fish coming for the bait, or the one on the line.
  if (state.target && (state.phase === 'waiting' || state.phase === 'bite')) {
    const tg = state.target;
    drawFish(ctx, tg.species, tg.x, tg.y, tg.size, tg.dir, t * 7, 1);
  }
  if (state.phase === 'fighting' && state.fight) {
    const f = state.fight;
    const thrash = f.surgeT > 0 ? Math.sin(t * 26) * 10 : Math.sin(t * 9) * 4;
    drawFish(ctx, f.species, f.x, f.y + thrash * 0.4, f.size, -1, t * (f.surgeT > 0 ? 18 : 10), 1);
    if (f.y < SURFACE_Y + 46) drawSplashCrown(ctx, f.x, SURFACE_Y, f.size * 0.32, t);
  }

  drawRipples(ctx, state);
  drawLineAndBobber(ctx, state, t);
  drawAngler(ctx, state, t);
  drawParticles(ctx, state);

  if (state.phase === 'idle') drawAim(ctx, state, t);

  drawTopBar(ctx, state);
  drawSidePanel(ctx, state);
  drawCollection(ctx, state);
  drawTension(ctx, state);
  drawBaitBar(ctx, state);

  if (state.phase === 'bite') banner(ctx, 'BITE!  SET THE HOOK!', '#d92b20', t, 'Click or press SPACE now!');
  if (state.phase === 'fighting' && state.fight.surgeT > 0) {
    banner(ctx, "IT'S SURGING — EASE OFF!", '#e07b12', t, 'Release SPACE or the line snaps!');
  }
  if (state.toast && state.toastT > 0) {
    const a = Math.min(1, state.toastT);
    ctx.globalAlpha = a;
    panel(ctx, 390, 118, 500, 52, 0.88);
    text(ctx, state.toast, 640, 145, 21, '#ffe9a8', 800, 'center');
    ctx.globalAlpha = 1;
  }
  if (state.phase === 'caught' && state.lastCatch) drawCatchCard(ctx, state, t);
}

function drawAim(ctx, state, t) {
  const x = state.aimX;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.setLineDash([6, 6]);
  ctx.beginPath();
  ctx.ellipse(x, SURFACE_Y + 4, 34 + Math.sin(t * 4) * 4, 9, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  text(ctx, 'click to cast here', x, SURFACE_Y - 26, 15, 'rgba(255,255,255,0.95)', 700, 'center');
  // A faint dotted arc previews the cast.
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  for (let i = 1; i < 12; i++) {
    const k = i / 12;
    const px = ROD_TIP.x + (x - ROD_TIP.x) * k;
    const py = ROD_TIP.y + (SURFACE_Y - ROD_TIP.y) * k * k - Math.sin(k * Math.PI) * 130 * (1 - k * 0.35);
    ctx.beginPath();
    ctx.arc(px, py, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLineAndBobber(ctx, state, t) {
  const tip = rodTip(state);
  const inWater = ['waiting', 'bite'].includes(state.phase);
  const fighting = state.phase === 'fighting';
  if (!inWater && !fighting && state.phase !== 'casting') {
    // Idle: line hangs from the tip with the bait dangling.
    ctx.strokeStyle = 'rgba(245,240,216,0.8)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tip.x, tip.y);
    ctx.quadraticCurveTo(tip.x + 26, tip.y + 58, tip.x + 14, tip.y + 92 + Math.sin(t * 2) * 3);
    ctx.stroke();
    drawBobber(ctx, tip.x + 14, tip.y + 96 + Math.sin(t * 2) * 3, 1);
    return;
  }
  let end;
  if (state.phase === 'casting') end = state.bobber;
  else if (fighting) end = { x: state.fight.x - state.fight.size * 0.34, y: state.fight.y - 4 };
  else end = state.bobber;

  const style = fighting ? lineStyle(state.fight.tension) : { color: 'rgba(245,240,216,0.9)', width: 2, sag: state.phase === 'casting' ? 10 : 44 };
  ctx.strokeStyle = style.color;
  ctx.lineWidth = style.width;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo((tip.x + end.x) / 2, Math.min(tip.y, end.y) + style.sag + Math.abs(end.x - tip.x) * 0.06, end.x, end.y);
  ctx.stroke();

  if (inWater) {
    const dip = state.phase === 'bite' ? 17 : state.nibbleDip;
    drawBobber(ctx, state.bobber.x, SURFACE_Y + dip + Math.sin(t * 3) * 2, 1.15);
    // Leader down to the bait at the bait's fishing depth.
    const baitY = SURFACE_Y + 40 + BAITS[state.bait].depth * 230;
    ctx.strokeStyle = 'rgba(245,240,216,0.55)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(state.bobber.x, SURFACE_Y + dip);
    ctx.lineTo(state.bobber.x + Math.sin(t * 1.6) * 5, baitY);
    ctx.stroke();
    ctx.fillStyle = state.bait === 'spinner' ? '#e8e8f0' : state.bait === 'fly' ? '#f2f2f2' : '#c46a8a';
    ctx.beginPath();
    ctx.ellipse(state.bobber.x + Math.sin(t * 1.6) * 5, baitY + 5, state.bait === 'spinner' ? 5 : 8, state.bait === 'spinner' ? 10 : 5, 0.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (state.phase === 'casting') {
    drawBobber(ctx, end.x, end.y, 1.1);
  }
}

function drawBobber(ctx, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#e33f2e';
  ctx.beginPath();
  ctx.arc(0, 0, 10, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, 10, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#e33f2e';
  ctx.fillRect(-1.6, -19, 3.2, 10);
  ctx.restore();
}

function drawAngler(ctx, state, t) {
  const feetY = state.spot === 'dock' ? SURFACE_Y - 22 : state.spot === 'reeds' ? SURFACE_Y - 14 : SURFACE_Y - 24 + Math.sin(t * 1.4) * 3;
  const lean = state.phase === 'fighting' ? -0.16 - state.fight.tension / 900
    : state.phase === 'casting' ? 0.14 : Math.sin(t * 1.2) * 0.02;
  const tip = rodTip(state);
  ctx.save();
  ctx.translate(ANGLER_X, feetY);
  ctx.rotate(lean);

  // Legs and boots.
  ctx.strokeStyle = '#3d5a73';
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-2, -62); ctx.lineTo(-14, -6); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(4, -62); ctx.lineTo(18, -6); ctx.stroke();
  ctx.fillStyle = '#2e2a26';
  ctx.fillRect(-26, -10, 24, 9);
  ctx.fillRect(8, -10, 26, 9);

  // Torso: shirt plus fishing vest with pockets.
  ctx.fillStyle = '#d96f32';
  ctx.beginPath();
  ctx.roundRect(-19, -118, 40, 62, 12);
  ctx.fill();
  ctx.fillStyle = '#5a7a4a';
  ctx.beginPath();
  ctx.roundRect(-20, -120, 42, 58, 12);
  ctx.fill();
  ctx.fillStyle = '#d96f32';
  ctx.fillRect(-3, -120, 8, 58);
  ctx.fillStyle = '#48663c';
  ctx.fillRect(-17, -96, 13, 14);
  ctx.fillRect(8, -96, 13, 14);
  ctx.fillRect(-17, -78, 13, 12);
  ctx.fillRect(8, -78, 13, 12);
  ctx.fillStyle = '#ffd93d';
  ctx.fillRect(-14, -93, 7, 4);
  ctx.fillRect(11, -75, 7, 4);

  // Head, beard and wide-brim hat.
  ctx.fillStyle = '#f0b98a';
  ctx.beginPath();
  ctx.arc(3, -134, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.beginPath();
  ctx.arc(7, -126, 12, 0.15, Math.PI - 0.4);
  ctx.fill();
  ctx.fillStyle = '#14202a';
  ctx.beginPath();
  ctx.arc(11, -137, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#c9a24b';
  ctx.beginPath();
  ctx.ellipse(2, -147, 30, 7, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.roundRect(-13, -168, 32, 23, 9);
  ctx.fill();
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(-13, -152, 32, 6);

  // Arms reaching to the rod grip; they pump while reeling.
  const pump = state.phase === 'fighting' && state.holding ? Math.sin(t * 14) * 5 : 0;
  const gripX = 44, gripY = -96 + pump;
  ctx.strokeStyle = '#d96f32';
  ctx.lineWidth = 11;
  ctx.beginPath(); ctx.moveTo(12, -108); ctx.quadraticCurveTo(30, -96, gripX, gripY); ctx.stroke();
  ctx.strokeStyle = '#c25e28';
  ctx.beginPath(); ctx.moveTo(8, -100); ctx.quadraticCurveTo(24, -84, gripX - 12, gripY + 14); ctx.stroke();
  ctx.fillStyle = '#f0b98a';
  ctx.beginPath(); ctx.arc(gripX, gripY, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(gripX - 12, gripY + 14, 7, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  // Rod: a tapered curve from the grip to the (bending) tip, with guides.
  const grip = { x: ANGLER_X + 44, y: feetY - 96 };
  const bend = state.phase === 'fighting' ? state.fight.tension / 100 : 0.12;
  const mid = {
    x: grip.x + (tip.x - grip.x) * 0.55,
    y: grip.y + (tip.y - grip.y) * 0.55 + bend * 34,
  };
  ctx.strokeStyle = '#4a3320';
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.lineWidth = 6 - i * 1.8;
    const a = i / 3, b = (i + 1) / 3;
    ctx.beginPath();
    ctx.moveTo(quad(grip, mid, tip, a).x, quad(grip, mid, tip, a).y);
    ctx.lineTo(quad(grip, mid, tip, b).x, quad(grip, mid, tip, b).y);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(220,225,230,0.9)';
  ctx.lineWidth = 1.6;
  for (const k of [0.45, 0.7, 0.9]) {
    const p = quad(grip, mid, tip, k);
    ctx.beginPath();
    ctx.arc(p.x, p.y + 4, 3.4, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Reel.
  ctx.fillStyle = '#2e3a42';
  ctx.beginPath();
  ctx.arc(grip.x - 4, grip.y + 14, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c9d2d8';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(grip.x - 4, grip.y + 14, 6.5, 0, Math.PI * 2);
  ctx.stroke();
}

function quad(a, c, b, k) {
  const u = 1 - k;
  return {
    x: u * u * a.x + 2 * u * k * c.x + k * k * b.x,
    y: u * u * a.y + 2 * u * k * c.y + k * k * b.y,
  };
}

function drawSplashCrown(ctx, x, y, r, t) {
  ctx.fillStyle = 'rgba(240,252,255,0.9)';
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI;
    const rr = r * (0.7 + 0.4 * Math.abs(Math.sin(t * 9 + i * 2.1)));
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * rr, y - Math.sin(a) * rr * 0.55, 3.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(x, y + 4, r * 0.95, r * 0.18, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawRipples(ctx, state) {
  for (const r of state.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${r.alpha})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(r.x, SURFACE_Y + 5, r.r, r.r * 0.22, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawTopBar(ctx, state) {
  panel(ctx, 8, 6, W - 16, 50, 0.8);
  text(ctx, 'SUNFALL', 22, 23, 19, '#ffd93d', 900);
  text(ctx, 'LAKE', 22, 43, 15, ink, 800);
  for (const btn of SPOT_BTNS) {
    const active = state.spot === btn.id;
    ctx.fillStyle = active ? '#1f9d8f' : 'rgba(255,255,255,0.13)';
    ctx.beginPath();
    ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 10);
    ctx.fill();
    text(ctx, SPOTS[btn.id].label, btn.x + btn.w / 2, btn.y + btn.h / 2 + 1, 15, active ? '#ffffff' : dim, 800, 'center');
  }
  const tb = TIME_BTN;
  ctx.fillStyle = state.time === 'dusk' ? '#7b4a8c' : state.time === 'dawn' ? '#d98a4a' : '#2e7fb8';
  ctx.beginPath();
  ctx.roundRect(tb.x, tb.y, tb.w, tb.h, 10);
  ctx.fill();
  text(ctx, `${TIMES[state.time].label} ›`, tb.x + tb.w / 2, tb.y + tb.h / 2 + 1, 16, '#ffffff', 800, 'center');

  const stats = [
    ['COINS', String(state.coins), '#ffd93d'],
    ['DAY VALUE', `${state.dayValue}`, '#9be15d'],
    ['CAUGHT', String(state.caught), ink],
    ['STREAK', state.streak > 1 ? `×${state.streak} +${(state.streak - 1) * 10}%` : '—', '#ffb020'],
  ];
  stats.forEach(([label, value, color], i) => {
    const x = 700 + i * 142;
    text(ctx, label, x, 19, 11, dim, 700);
    text(ctx, value, x, 41, 21, color, 900);
  });
}

function drawSidePanel(ctx, state) {
  panel(ctx, PANEL.x, PANEL.y, PANEL.w, PANEL.h, 0.86);
  const x = PANEL.x + 14;
  text(ctx, 'DAY LOG', x, PANEL.y + 22, 17, '#ffd93d', 900);
  text(ctx, `${state.caught} fish · ${state.dayValue} coins`, PANEL.x + PANEL.w - 14, PANEL.y + 22, 13, dim, 700, 'right');
  if (state.log.length === 0) {
    text(ctx, 'Nothing yet — cast out!', x, PANEL.y + 52, 14, dim, 600);
  }
  state.log.slice(0, 6).forEach((entry, i) => {
    const y = PANEL.y + 50 + i * 27;
    ctx.fillStyle = entry.species.body;
    ctx.beginPath();
    ctx.arc(x + 6, y, 6, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, entry.species.name.split(' ').pop(), x + 20, y, 15, ink, 700);
    text(ctx, `${entry.kg.toFixed(1)}kg`, x + 168, y, 13.5, dim, 700, 'right');
    text(ctx, `+${entry.value}`, PANEL.x + PANEL.w - 14, y, 14.5, '#9be15d', 800, 'right');
  });

  // Quest card.
  const qy = PANEL.y + 226;
  ctx.fillStyle = 'rgba(255,217,61,0.14)';
  ctx.beginPath();
  ctx.roundRect(x - 4, qy, PANEL.w - 20, 66, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,217,61,0.5)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  text(ctx, '★ QUEST', x + 4, qy + 16, 13, '#ffd93d', 900);
  text(ctx, `+${state.quest.reward} coins`, PANEL.x + PANEL.w - 18, qy + 16, 13, '#9be15d', 800, 'right');
  text(ctx, state.quest.text, x + 4, qy + 38, 15, ink, 700);
  // Progress pips.
  for (let i = 0; i < state.quest.target; i++) {
    ctx.fillStyle = i < state.questProgress ? '#ffd93d' : 'rgba(255,255,255,0.22)';
    ctx.beginPath();
    ctx.arc(x + 12 + i * 24, qy + 56, 7, 0, Math.PI * 2);
    ctx.fill();
  }
  text(ctx, `${Math.min(state.questProgress, state.quest.target)}/${state.quest.target}`, x + 12 + state.quest.target * 24 + 8, qy + 56, 14, ink, 800);

  text(ctx, 'TACKLE SHOP', x, 380, 17, '#ffd93d', 900);
  text(ctx, 'click to buy / equip', PANEL.x + PANEL.w - 14, 380, 12, dim, 600, 'right');
  GEAR.forEach((gear, i) => {
    const row = SHOP_ROWS[i];
    const owned = state.owned[gear.id];
    const equipped = gear.kind === 'bait' && state.bait === gear.id;
    const afford = state.coins >= gear.price;
    ctx.fillStyle = equipped ? 'rgba(31,157,143,0.5)' : 'rgba(255,255,255,0.09)';
    ctx.beginPath();
    ctx.roundRect(row.x, row.y, row.w, row.h, 10);
    ctx.fill();
    if (equipped) {
      ctx.strokeStyle = '#2ee6c8';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    text(ctx, gear.name, row.x + 12, row.y + 16, 15.5, ink, 800);
    text(ctx, gear.desc, row.x + 12, row.y + 37, 12.5, dim, 600);
    const badge = owned ? (gear.kind === 'bait' ? (equipped ? 'EQUIPPED' : 'EQUIP') : 'OWNED') : `${gear.price}c`;
    text(ctx, badge, row.x + row.w - 12, row.y + 26, owned ? 12.5 : 17,
      owned ? '#2ee6c8' : afford ? '#ffd93d' : '#ff8a7a', 900, 'right');
  });
  text(ctx, 'Keys: 1-3 spot · T time · SPACE reel', PANEL.x + PANEL.w / 2, PANEL.y + PANEL.h - 16, 12, dim, 600, 'center');
}

function drawCollection(ctx, state) {
  const x = 296, y = 646, w = 696, h = 64;
  panel(ctx, x, y, w, h, 0.84);
  text(ctx, 'SPECIES', x + 12, y + 14, 11, '#ffd93d', 900);
  text(ctx, `${Object.keys(state.collection).length}/${SPECIES.length}`, x + w - 12, y + 14, 12, dim, 800, 'right');
  SPECIES.forEach((sp, i) => {
    const cx = x + 56 + i * 96;
    const got = state.collection[sp.id];
    drawFish(ctx, sp, cx, y + 33, 88, 1, 1.2, got ? 1 : 0.9, !got);
    text(ctx, got ? `${sp.name.split(' ').pop()} ×${got}` : '???', cx, y + 56, 11.5, got ? ink : dim, 700, 'center');
  });
}

function drawTension(ctx, state) {
  const x = 16, y = 596, w = 264, h = 64;
  panel(ctx, x, y, w, h, 0.84);
  text(ctx, 'LINE TENSION', x + 12, y + 15, 12, dim, 800);
  const tension = state.phase === 'fighting' ? state.fight.tension : 0;
  text(ctx, state.phase === 'fighting' ? (tension > 78 ? 'SNAP RISK!' : tension > 52 ? 'CAREFUL…' : 'SAFE') : '—',
    x + w - 12, y + 15, 13, tension > 78 ? '#ff5a4a' : tension > 52 ? '#ffb020' : '#9be15d', 900, 'right');
  const bx = x + 12, by = y + 30, bw = w - 24;
  const grad = ctx.createLinearGradient(bx, 0, bx + bw, 0);
  grad.addColorStop(0, '#3fae5a');
  grad.addColorStop(0.55, '#f2c53d');
  grad.addColorStop(0.8, '#f07f13');
  grad.addColorStop(1, '#e33f2e');
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.beginPath();
  ctx.roundRect(bx, by, bw, 14, 7);
  ctx.fill();
  if (tension > 0) {
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(bx, by, Math.max(14, bw * Math.min(1, tension / 100)), 14, 7);
    ctx.fill();
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(bx + bw * 0.8 - 1.5, by - 3, 3, 20);
  text(ctx, state.phase === 'fighting'
    ? (state.holding ? 'Reeling… watch the surge!' : 'Hold SPACE to reel in')
    : 'Hold SPACE to reel · release on a surge', x + w / 2, y + 55, 12, dim, 600, 'center');
}

function drawBaitBar(ctx, state) {
  text(ctx, 'BAIT', 16, 528, 11, 'rgba(255,255,255,0.9)', 900);
  for (const btn of BAIT_BTNS) {
    const owned = btn.id === 'worm' || state.owned[btn.id];
    const active = state.bait === btn.id;
    panel(ctx, btn.x, btn.y, btn.w, btn.h, active ? 0.92 : 0.72);
    if (active) {
      ctx.strokeStyle = '#2ee6c8';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(btn.x, btn.y, btn.w, btn.h, 12);
      ctx.stroke();
    }
    text(ctx, BAITS[btn.id].label, btn.x + btn.w / 2, btn.y + 14, 14.5, owned ? ink : dim, 800, 'center');
    text(ctx, owned ? BAITS[btn.id].blurb.split('·')[0].trim() : 'in shop →', btn.x + btn.w / 2, btn.y + 30, 10.5, dim, 600, 'center');
  }
}

function banner(ctx, main, color, t, sub) {
  const pulse = 1 + Math.sin(t * 10) * 0.03;
  ctx.save();
  ctx.translate(640, 108);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(-300, -38, 600, 76, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  text(ctx, main, 0, -12, 34, '#ffffff', 900, 'center');
  text(ctx, sub, 0, 20, 16, 'rgba(255,255,255,0.92)', 700, 'center');
  ctx.restore();
}

function drawCatchCard(ctx, state, t) {
  const c = state.lastCatch;
  ctx.fillStyle = 'rgba(6,20,30,0.45)';
  ctx.fillRect(0, 0, W, H);
  const x = 352, y = 128, w = 576, h = 392;
  panel(ctx, x, y, w, h, 0.96);
  ctx.strokeStyle = c.species.rare ? '#ffd93d' : 'rgba(255,255,255,0.35)';
  ctx.lineWidth = c.species.rare ? 4 : 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.stroke();
  text(ctx, c.species.rare ? '★ LEGENDARY CATCH! ★' : 'YOU CAUGHT IT!', 640, y + 38, 30, c.species.rare ? '#ffd93d' : '#9be15d', 900, 'center');
  // Portrait pool behind the fish.
  const pool = ctx.createRadialGradient(640, y + 168, 20, 640, y + 168, 230);
  pool.addColorStop(0, 'rgba(90,190,220,0.55)');
  pool.addColorStop(1, 'rgba(20,80,110,0.12)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.ellipse(640, y + 168, 238, 96, 0, 0, Math.PI * 2);
  ctx.fill();
  drawFish(ctx, c.species, 640, y + 168, 335, 1, t * 6, 1);
  if (c.isNew) {
    ctx.save();
    ctx.translate(x + w - 108, y + 92);
    ctx.rotate(0.16);
    ctx.fillStyle = '#e33f2e';
    ctx.beginPath();
    ctx.roundRect(-86, -20, 172, 40, 20);
    ctx.fill();
    text(ctx, 'NEW SPECIES!', 0, 1, 17, '#ffffff', 900, 'center');
    ctx.restore();
  }
  text(ctx, c.species.name, 640, y + 288, 34, ink, 900, 'center');
  text(ctx, `${c.kg.toFixed(1)} kg`, 500, y + 330, 24, dim, 800, 'center');
  text(ctx, `+${c.value} coins`, 780, y + 330, 26, '#ffd93d', 900, 'center');
  if (c.streakBonus > 0) {
    text(ctx, `streak ×${state.streak} bonus +${c.streakBonus}`, 640, y + 358, 15, '#ffb020', 700, 'center');
  }
  text(ctx, 'Click or press SPACE to cast again', 640, y + h - 18, 14, dim, 600, 'center');
}
