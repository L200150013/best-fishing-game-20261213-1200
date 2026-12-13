// casting.js — rod, cast, line and bobber.
// One job: everything between the angler's hands and the hook. The cast arcs
// through the air, the line hangs with a sag that tightens as the fish pulls,
// the bobber rides the swell and plunges on a bite, and the tension meter is
// the heart of the fight: reel too hard and the line snaps, go slack and the
// fish shakes free.

// Where the angler stands (rod butt) and where the rod tip rests per spot.
export const ANGLER = { x: 132, y: 252 };
export const ROD_TIP_IDLE = { x: 224, y: 196 };

// Cast zones in the water, per spot. The aim marker clamps inside its zone.
export const CAST_ZONES = {
  dock: { x0: 250, x1: 520, y0: 340, y1: 560, label: 'DOCK' },
  reeds: { x0: 700, x1: 940, y0: 330, y1: 520, label: 'REEDS' },
  deep: { x0: 520, x1: 880, y0: 420, y1: 640, label: 'DEEP WATER' },
};

export function clampAim(spot, x, y) {
  const z = CAST_ZONES[spot];
  return {
    x: Math.max(z.x0, Math.min(z.x1, x)),
    y: Math.max(z.y0, Math.min(z.y1, y)),
  };
}

/** A cast in flight: start at the rod tip, arc to the target, ~0.7 s. */
export function startCast(from, target) {
  return {
    phase: 'flying', t: 0, dur: 0.7,
    from: { x: from.x, y: from.y },
    to: { x: target.x, y: target.y },
  };
}

/** Position of the bobber/lure mid-flight (a simple parabola). */
export function castPos(cast) {
  const k = Math.min(1, cast.t / cast.dur);
  const x = cast.from.x + (cast.to.x - cast.from.x) * k;
  const y = cast.from.y + (cast.to.y - cast.from.y) * k - Math.sin(k * Math.PI) * 150;
  return { x, y, done: k >= 1 };
}

/**
 * Tension model. Returns the new tension (0–100) and a slack timer.
 * Reeling pulls it up, a running fish spikes it, slack lets it fall — and a
 * slack line for too long lets the fish escape.
 */
export function stepTension(tension, slackT, dt, reeling, fishRunning, fishStrength) {
  let target = reeling ? 62 : 26;
  if (fishRunning) target += 34 * fishStrength;
  const rate = target > tension ? 46 : 34;
  let next = tension + Math.sign(target - tension) * Math.min(Math.abs(target - tension), rate * dt);
  next = Math.max(0, Math.min(100, next));
  const nextSlack = next < 14 ? slackT + dt : 0;
  return { tension: next, slackT: nextSlack };
}

/** Distance closes while reeling; a running fish gains it back. */
export function stepDistance(distance, dt, reeling, fishRunning, stamina, fishStrength) {
  let d = distance;
  if (reeling) d -= (5.5 + stamina / 40) * dt;
  if (fishRunning) d += 4.5 * fishStrength * dt;
  return Math.max(0, d);
}

/** Rod bend: how far the tip dips toward the water under load (0–1). */
export function rodBend(tension, fighting) {
  if (!fighting) return 0.12;
  return 0.15 + (tension / 100) * 0.75;
}

/** Draw the rod from the angler's hands, bending toward the line's pull. */
export function drawRod(ctx, tip, bend, phase) {
  const butt = ANGLER;
  const mx = butt.x + (tip.x - butt.x) * 0.55;
  const my = butt.y + (tip.y - butt.y) * 0.55 + bend * 26;
  ctx.strokeStyle = '#6b4a2f';
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(butt.x, butt.y);
  ctx.quadraticCurveTo(mx, my, tip.x, tip.y);
  ctx.stroke();
  // Reel seat + handle.
  ctx.fillStyle = '#3a3a3a';
  ctx.beginPath();
  ctx.arc(butt.x + 14, butt.y + 8, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#c8c8c8';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(butt.x + 14, butt.y + 8, 4, 0, Math.PI * 2);
  ctx.stroke();
  // The angler: a simple seated figure on the dock, out of the water's way.
  ctx.fillStyle = phase === 'dusk' ? '#2c2438' : '#33475b';
  ctx.beginPath();
  ctx.arc(butt.x - 22, butt.y - 34, 13, 0, Math.PI * 2); // head
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(butt.x - 34, butt.y + 6);
  ctx.quadraticCurveTo(butt.x - 26, butt.y - 26, butt.x - 8, butt.y - 16);
  ctx.lineTo(butt.x - 2, butt.y + 6);
  ctx.closePath();
  ctx.fill();
}

/** Draw the line from rod tip to bobber/fish, sagging when slack. */
export function drawLine(ctx, tip, end, tension, fighting) {
  const slack = fighting ? (100 - tension) / 100 : 0.55;
  const mx = (tip.x + end.x) / 2;
  const my = (tip.y + end.y) / 2 + 26 + slack * 60;
  ctx.strokeStyle = fighting && tension > 82 ? '#ff5a4e' : 'rgba(240, 240, 230, 0.9)';
  ctx.lineWidth = fighting ? 2.2 : 1.6;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  ctx.quadraticCurveTo(mx, my, end.x, end.y);
  ctx.stroke();
}

/** The bobber: red-white float riding the swell, plunging on a bite. */
export function drawBobber(ctx, x, y, t, plunging) {
  const bob = Math.sin(t * 2.2 + x * 0.05) * 2.5;
  const dip = plunging ? 9 : 0;
  ctx.save();
  ctx.translate(x, y + bob + dip);
  ctx.fillStyle = '#e83a2e';
  ctx.beginPath();
  ctx.arc(0, -5, 7, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#f5f2e8';
  ctx.beginPath();
  ctx.arc(0, 2, 7, 0, Math.PI);
  ctx.fill();
  ctx.fillStyle = '#20242a';
  ctx.fillRect(-1, -14, 2, 7);
  ctx.restore();
}

/** Aim marker: a soft ring + crosshair where the cast will land. */
export function drawAim(ctx, aim, valid) {
  ctx.strokeStyle = valid ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 90, 78, 0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(aim.x, aim.y, 13, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(aim.x - 20, aim.y);
  ctx.lineTo(aim.x - 7, aim.y);
  ctx.moveTo(aim.x + 7, aim.y);
  ctx.lineTo(aim.x + 20, aim.y);
  ctx.moveTo(aim.x, aim.y - 20);
  ctx.lineTo(aim.x, aim.y - 7);
  ctx.moveTo(aim.x, aim.y + 7);
  ctx.lineTo(aim.x, aim.y + 20);
  ctx.stroke();
}
