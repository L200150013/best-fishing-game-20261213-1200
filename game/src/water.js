// water.js — sky and lake rendering for Lake Merriwa.
// One job: paint the mood. The sky and the water change with the time of
// day (dawn / noon / dusk), and the water keeps moving: slow swells, drifting
// sparkles and expanding ripple rings where things touch the surface.

export const WATER_TOP = 300;
export const SKY_TOP = 56;

// Palette per time of day: sky gradient, sun colour and position, water
// gradient, sparkle colour. Dusk is the moody one — deep water, low sun.
export const PALETTES = {
  dawn: {
    skyTop: '#f7c98b', skyMid: '#f2a56b', skyLow: '#c97e8e',
    sun: '#ffe9b0', sunX: 0.78, sunY: 0.42,
    waterTop: '#7fa8a0', waterDeep: '#274b5e',
    sparkle: 'rgba(255, 236, 190, 0.55)',
    label: 'DAWN', tint: 'rgba(247, 201, 139, 0.10)',
  },
  noon: {
    skyTop: '#7ec3ee', skyMid: '#a8d8f2', skyLow: '#d8eef7',
    sun: '#fff6cf', sunX: 0.5, sunY: 0.2,
    waterTop: '#4f9bb8', waterDeep: '#14506e',
    sparkle: 'rgba(255, 255, 255, 0.65)',
    label: 'NOON', tint: 'rgba(126, 195, 238, 0.06)',
  },
  dusk: {
    skyTop: '#3a2b5c', skyMid: '#8a4a6b', skyLow: '#e0784f',
    sun: '#ffb36b', sunX: 0.22, sunY: 0.55,
    waterTop: '#4a3a6e', waterDeep: '#1a2340',
    sparkle: 'rgba(255, 179, 107, 0.5)',
    label: 'DUSK', tint: 'rgba(138, 74, 107, 0.12)',
  },
};

/** A single expanding ring on the surface (splash, bobber dip, fish jump). */
export function makeRipple(x, y, maxR = 46, speed = 55, width = 2.5) {
  return { x, y, r: 4, maxR, speed, width, alive: true };
}

export function stepRipples(ripples, dt) {
  for (const rp of ripples) {
    rp.r += rp.speed * dt;
    if (rp.r >= rp.maxR) rp.alive = false;
  }
  return ripples.filter((rp) => rp.alive);
}

/** Sky: vertical gradient, low sun with glow, a few slow clouds, distant hills. */
export function drawSky(ctx, phase, t, W) {
  const p = PALETTES[phase];
  const g = ctx.createLinearGradient(0, SKY_TOP, 0, WATER_TOP);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(0.55, p.skyMid);
  g.addColorStop(1, p.skyLow);
  ctx.fillStyle = g;
  ctx.fillRect(0, SKY_TOP, W, WATER_TOP - SKY_TOP);

  // Sun glow and disc.
  const sx = p.sunX * W;
  const sy = SKY_TOP + p.sunY * (WATER_TOP - SKY_TOP);
  const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 130);
  glow.addColorStop(0, p.sun);
  glow.addColorStop(0.35, p.sun + '');
  glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.globalAlpha = 0.85;
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 140, sy - 140, 280, 280);
  ctx.globalAlpha = 1;
  ctx.fillStyle = p.sun;
  ctx.beginPath();
  ctx.arc(sx, sy, 26, 0, Math.PI * 2);
  ctx.fill();

  // Drifting clouds: soft ellipses, slow and lazy.
  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  for (let i = 0; i < 4; i += 1) {
    const cx = ((i * 340 + t * (6 + i * 2)) % (W + 260)) - 130;
    const cy = SKY_TOP + 34 + i * 42;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 74, 15, 0, 0, Math.PI * 2);
    ctx.ellipse(cx + 44, cy + 6, 52, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Distant tree line on the far shore.
  ctx.fillStyle = phase === 'noon' ? '#3d6b4f' : '#2c4638';
  ctx.beginPath();
  ctx.moveTo(0, WATER_TOP);
  for (let x = 0; x <= W; x += 24) {
    const h = 14 + 10 * Math.sin(x * 0.021 + 1.7) + 6 * Math.sin(x * 0.047);
    ctx.lineTo(x, WATER_TOP - h);
  }
  ctx.lineTo(W, WATER_TOP);
  ctx.closePath();
  ctx.fill();
}

/** The lake: depth gradient, moving swell lines, sparkles, ripple rings. */
export function drawWater(ctx, phase, t, W, H, ripples) {
  const p = PALETTES[phase];
  const g = ctx.createLinearGradient(0, WATER_TOP, 0, H);
  g.addColorStop(0, p.waterTop);
  g.addColorStop(1, p.waterDeep);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_TOP, W, H - WATER_TOP);

  // Sun path shimmering on the water under the sun.
  const sx = p.sunX * W;
  const shimmer = ctx.createLinearGradient(sx - 130, 0, sx + 130, 0);
  shimmer.addColorStop(0, 'rgba(255, 255, 255, 0)');
  shimmer.addColorStop(0.5, p.sparkle);
  shimmer.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = shimmer;
  ctx.globalAlpha = 0.16;
  ctx.fillRect(sx - 130, WATER_TOP + 6, 260, H - WATER_TOP - 6);
  ctx.globalAlpha = 1;

  // Slow swell lines, three layers drifting at different speeds.
  ctx.lineWidth = 1.6;
  for (let layer = 0; layer < 3; layer += 1) {
    const yBase = WATER_TOP + 34 + layer * 108;
    const amp = 3 + layer * 1.5;
    const speed = 14 + layer * 9;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.14 - layer * 0.03})`;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 12) {
      const y = yBase + Math.sin(x * 0.016 + t * 0.9 + layer * 2.1) * amp
        + Math.sin(x * 0.043 - t * 1.4 + layer) * amp * 0.5;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // Sparkles: tiny glints that wander with the swell.
  ctx.fillStyle = p.sparkle;
  for (let i = 0; i < 46; i += 1) {
    const sx2 = (i * 197.3 + Math.sin(t * 0.7 + i) * 22) % W;
    const sy2 = WATER_TOP + 18 + ((i * 89.7) % (H - WATER_TOP - 30));
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.3 + i * 1.7));
    ctx.globalAlpha = tw * 0.5;
    ctx.fillRect(sx2, sy2, 3, 1.6);
  }
  ctx.globalAlpha = 1;

  // Ripple rings.
  for (const rp of ripples) {
    const fade = 1 - rp.r / rp.maxR;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 * fade})`;
    ctx.lineWidth = rp.width * fade + 0.5;
    ctx.beginPath();
    ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.lineWidth = 1;
}
