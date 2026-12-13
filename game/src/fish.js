// fish.js — the fish of Lake Merriwa.
// One job: know every species (where it lives, when it bites, what gear it
// likes, how hard it fights) and draw each one so it reads as its species —
// body shape, tail, stripes and belly colour, not a generic oval.
// Fight AI lives here too: runs, dives and jumps while hooked.

export const SPECIES = {
  bluegill: {
    name: 'Bluegill', body: '#5d8a6a', belly: '#e8c96a', stripe: '#2f5d43',
    len: 46, tall: 20, spots: ['dock', 'reeds'], times: ['dawn', 'noon', 'dusk'],
    gears: ['worm', 'spinner'], minW: 0.1, maxW: 0.4, minV: 2, maxV: 5,
    strength: 0.7, jumpy: 0.2, depth: [350, 440], rare: 0.30,
  },
  perch: {
    name: 'Yellow Perch', body: '#c9a13b', belly: '#f2e3a0', stripe: '#5a4a1a',
    len: 58, tall: 20, spots: ['dock', 'deep'], times: ['noon', 'dawn'],
    gears: ['worm', 'spinner'], minW: 0.3, maxW: 0.8, minV: 4, maxV: 9,
    strength: 0.9, jumpy: 0.3, depth: [380, 480], rare: 0.24,
  },
  bass: {
    name: 'Largemouth Bass', body: '#4d7a45', belly: '#dfe8c8', stripe: '#2c4a26',
    len: 84, tall: 26, spots: ['reeds', 'deep'], times: ['dawn', 'dusk'],
    gears: ['spinner', 'fly'], minW: 0.8, maxW: 2.5, minV: 10, maxV: 25,
    strength: 1.5, jumpy: 0.6, depth: [400, 520], rare: 0.18,
  },
  trout: {
    name: 'Rainbow Trout', body: '#7d94a6', belly: '#e8b7a0', stripe: '#c65a6e',
    len: 72, tall: 22, spots: ['deep'], times: ['dawn'],
    gears: ['fly', 'spinner'], minW: 0.5, maxW: 1.8, minV: 12, maxV: 22,
    strength: 1.4, jumpy: 0.8, depth: [380, 470], rare: 0.16,
  },
  catfish: {
    name: 'Channel Catfish', body: '#5a5a66', belly: '#cfc8bd', stripe: '#33333c',
    len: 96, tall: 24, spots: ['dock'], times: ['dusk'],
    gears: ['worm'], minW: 1.5, maxW: 4.0, minV: 15, maxV: 30,
    strength: 1.9, jumpy: 0.1, depth: [480, 580], rare: 0.12,
  },
  pike: {
    name: 'Northern Pike', body: '#5f7d3a', belly: '#e6e2b8', stripe: '#d8d8a0',
    len: 110, tall: 22, spots: ['reeds'], times: ['noon'],
    gears: ['spinner'], minW: 2.0, maxW: 5.0, minV: 20, maxV: 40,
    strength: 2.1, jumpy: 0.4, depth: [420, 540], rare: 0.10,
  },
  walleye: {
    name: 'Walleye', body: '#8a7a3a', belly: '#e8e0c0', stripe: '#4a3f1c',
    len: 88, tall: 24, spots: ['deep'], times: ['dusk'],
    gears: ['spinner'], minW: 1.0, maxW: 3.0, minV: 18, maxV: 35,
    strength: 1.7, jumpy: 0.5, depth: [460, 580], rare: 0.10,
  },
  'golden-koi': {
    name: 'Golden Koi', body: '#e8a020', belly: '#ffe9a8', stripe: '#fff3cf',
    len: 66, tall: 24, spots: ['deep'], times: ['dusk'],
    gears: ['fly'], minW: 0.5, maxW: 1.2, minV: 50, maxV: 80,
    strength: 1.2, jumpy: 0.9, depth: [340, 420], rare: 0.05,
  },
};

/** Pick which species bites, given spot + time + gear. Weighted by `rare`. */
export function pickSpecies(rng, spot, phase, gear) {
  const pool = Object.entries(SPECIES).filter(([, s]) =>
    s.spots.includes(spot) && s.times.includes(phase) && s.gears.includes(gear));
  const list = pool.length > 0 ? pool : Object.entries(SPECIES).filter(([, s]) =>
    s.spots.includes(spot) && s.times.includes(phase));
  let total = 0;
  for (const [, s] of list) total += s.rare;
  let roll = rng() * total;
  for (const [id, s] of list) {
    roll -= s.rare;
    if (roll <= 0) return id;
  }
  return list[list.length - 1][0];
}

/** Roll this fish's weight and value inside its species range. */
export function rollCatch(rng, id) {
  const s = SPECIES[id];
  const weight = s.minW + rng() * (s.maxW - s.minW);
  const value = Math.round(s.minV + rng() * (s.maxV - s.minV));
  return { id, name: s.name, weight: Math.round(weight * 10) / 10, value };
}

/** A hooked fish: position, stamina, distance to the angler, fight state. */
export function createFish(rng, id, x, y) {
  const s = SPECIES[id];
  return {
    id, spec: s, x, y,
    baseY: y,
    stamina: 100,
    distance: 55 + rng() * 15,
    runT: 0, runDir: 1, runDur: 0,
    jumpT: -1, diveT: 0,
    nextMove: 1.5 + rng() * 2.0,
    wiggle: rng() * Math.PI * 2,
  };
}

// Fight step. `reeling` is true while the player holds the reel key/button.
// Returns events: 'jump' | 'run' | null, so the game can splash and play sound.
export function updateFish(fish, dt, reeling, rng) {
  const s = fish.spec;
  fish.wiggle += dt * 9;
  fish.nextMove -= dt;
  let event = null;

  if (fish.runT > 0) {
    fish.runT -= dt;
    fish.x += fish.runDir * 90 * s.strength * dt;
    fish.y += 26 * dt;
    if (fish.runT <= 0) fish.y = fish.baseY;
  } else if (fish.jumpT >= 0) {
    fish.jumpT -= dt;
    const k = 1 - Math.abs(fish.jumpT - 0.35) / 0.35;
    fish.y = fish.baseY - 46 * Math.max(0, k);
    if (fish.jumpT < 0) fish.y = fish.baseY;
  } else if (fish.nextMove <= 0) {
    // Decide the next move: a run, a jump, or a dive-and-hold.
    const roll = rng();
    if (roll < 0.45) {
      fish.runT = 0.8 + rng() * 0.7;
      fish.runDur = fish.runT;
      fish.runDir = rng() < 0.5 ? -1 : 1;
      event = 'run';
    } else if (roll < 0.45 + s.jumpy * 0.45) {
      fish.jumpT = 0.7;
      event = 'jump';
    } else {
      fish.diveT = 0.9 + rng() * 0.6;
    }
    fish.nextMove = 1.6 + rng() * 2.2;
  }
  if (fish.diveT > 0) {
    fish.diveT -= dt;
    fish.y = fish.baseY + 34 * Math.sin((fish.diveT / 1.2) * Math.PI);
  }

  // Stamina: reeling wears the fish down; slack lets it recover a little.
  fish.stamina += reeling ? -9 * dt : 3.5 * dt;
  fish.stamina = Math.max(0, Math.min(100, fish.stamina));
  return event;
}

/** Draw one fish, side view, facing left or right. `t` is the clock (wiggle). */
export function drawFish(ctx, fish, t, facing = 1) {
  const s = fish.spec;
  const L = s.len;
  const Hh = s.tall;
  const wag = Math.sin(fish.wiggle) * 0.22;
  ctx.save();
  ctx.translate(fish.x, fish.y);
  ctx.scale(facing, 1);
  ctx.rotate(wag * 0.35);
  ctx.globalAlpha = 0.92;

  // Tail fin.
  ctx.fillStyle = s.body;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 0);
  ctx.lineTo(-L * 0.62, -Hh * 0.62 + wag * 8);
  ctx.lineTo(-L * 0.62, Hh * 0.62 + wag * 8);
  ctx.closePath();
  ctx.fill();

  // Body: a smooth tapered silhouette.
  ctx.beginPath();
  ctx.moveTo(L * 0.5, 0);
  ctx.bezierCurveTo(L * 0.32, -Hh * 0.62, -L * 0.18, -Hh * 0.55, -L * 0.44, 0);
  ctx.bezierCurveTo(-L * 0.18, Hh * 0.55, L * 0.32, Hh * 0.62, L * 0.5, 0);
  ctx.fill();

  // Belly.
  ctx.fillStyle = s.belly;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(L * 0.42, Hh * 0.1);
  ctx.bezierCurveTo(L * 0.2, Hh * 0.5, -L * 0.2, Hh * 0.48, -L * 0.38, Hh * 0.08);
  ctx.bezierCurveTo(-L * 0.1, Hh * 0.3, L * 0.18, Hh * 0.32, L * 0.42, Hh * 0.1);
  ctx.fill();
  ctx.globalAlpha = 0.92;

  // Species marks: vertical bars for perch/pike, lateral stripe for trout/koi.
  ctx.fillStyle = s.stripe;
  if (fish.id === 'perch' || fish.id === 'pike') {
    for (let i = 0; i < 4; i += 1) {
      const bx = L * 0.22 - i * L * 0.13;
      ctx.globalAlpha = 0.55;
      ctx.fillRect(bx - 3, -Hh * 0.42, 6, Hh * 0.8);
    }
    ctx.globalAlpha = 0.92;
  } else if (fish.id === 'trout' || fish.id === 'golden-koi') {
    ctx.globalAlpha = 0.75;
    ctx.fillRect(-L * 0.34, -Hh * 0.12, L * 0.68, Hh * 0.2);
    ctx.globalAlpha = 0.92;
  } else if (fish.id === 'bass') {
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.ellipse(0, -Hh * 0.05, L * 0.3, Hh * 0.14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.92;
  } else if (fish.id === 'catfish') {
    // Whiskers.
    ctx.strokeStyle = s.stripe;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(L * 0.48, -2);
    ctx.quadraticCurveTo(L * 0.66, -8, L * 0.78, -14);
    ctx.moveTo(L * 0.48, 3);
    ctx.quadraticCurveTo(L * 0.66, 9, L * 0.76, 15);
    ctx.stroke();
  }

  // Dorsal fin.
  ctx.fillStyle = s.body;
  ctx.beginPath();
  ctx.moveTo(-L * 0.05, -Hh * 0.5);
  ctx.quadraticCurveTo(L * 0.08, -Hh * 0.95, L * 0.2, -Hh * 0.48);
  ctx.closePath();
  ctx.fill();

  // Eye.
  ctx.fillStyle = '#101418';
  ctx.beginPath();
  ctx.arc(L * 0.36, -Hh * 0.12, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(L * 0.37, -Hh * 0.16, 1, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
