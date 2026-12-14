// fish.js — the six species of Sunfall Lake: their data (where and when they
// bite, how hard they fight, what they are worth) and how each one is drawn.
// Every species has its own silhouette and markings so a player can tell at a
// glance what is swimming under the bobber before casting.

export const SPECIES = [
  {
    id: 'perch', name: 'Yellow Perch', pattern: 'stripes',
    body: '#e8b93c', belly: '#f7e3a1', fin: '#e06426', mark: '#4a5d23',
    len: 0.62, depth: 0.34, kg: [0.3, 1.1], coinsPerKg: 22, strength: 0.55,
    spots: { dock: 5, reeds: 4, deep: 1 }, times: { dawn: 3, noon: 5, dusk: 3 },
    baits: { worm: 5, spinner: 2, fly: 1 },
  },
  {
    id: 'sunfish', name: 'Pumpkin Sunfish', pattern: 'round',
    body: '#e8842c', belly: '#f6c453', fin: '#2e7f86', mark: '#1d5c63',
    len: 0.5, depth: 0.62, kg: [0.2, 0.8], coinsPerKg: 26, strength: 0.5,
    spots: { dock: 3, reeds: 6, deep: 0 }, times: { dawn: 4, noon: 4, dusk: 2 },
    baits: { worm: 4, spinner: 1, fly: 3 },
  },
  {
    id: 'trout', name: 'Rainbow Trout', pattern: 'spots',
    body: '#7fa8a0', belly: '#e8e4d2', fin: '#5d857c', mark: '#31473f',
    len: 0.95, depth: 0.3, kg: [0.8, 2.6], coinsPerKg: 34, strength: 0.85,
    spots: { dock: 2, reeds: 2, deep: 4 }, times: { dawn: 6, noon: 2, dusk: 5 },
    baits: { worm: 1, spinner: 3, fly: 7 },
  },
  {
    id: 'bass', name: 'Largemouth Bass', pattern: 'lateral',
    body: '#5d8a3c', belly: '#dfe6b8', fin: '#44652b', mark: '#2c471c',
    len: 1.0, depth: 0.38, kg: [1.0, 3.4], coinsPerKg: 36, strength: 1.0,
    spots: { dock: 3, reeds: 5, deep: 2 }, times: { dawn: 4, noon: 3, dusk: 6 },
    baits: { worm: 3, spinner: 6, fly: 1 },
  },
  {
    id: 'pike', name: 'Northern Pike', pattern: 'pike',
    body: '#6b7f35', belly: '#cfd6a4', fin: '#93a04b', mark: '#e6e9c8',
    len: 1.55, depth: 0.24, kg: [2.0, 6.5], coinsPerKg: 42, strength: 1.35,
    spots: { dock: 1, reeds: 3, deep: 5 }, times: { dawn: 5, noon: 2, dusk: 6 },
    baits: { worm: 1, spinner: 7, fly: 0 },
  },
  {
    id: 'catfish', name: 'Channel Catfish', pattern: 'catfish',
    body: '#5b6b7a', belly: '#c9d2d8', fin: '#46545f', mark: '#39464f',
    len: 1.25, depth: 0.4, kg: [1.8, 7.0], coinsPerKg: 38, strength: 1.2,
    spots: { dock: 2, reeds: 1, deep: 6 }, times: { dawn: 3, noon: 1, dusk: 7 },
    baits: { worm: 7, spinner: 1, fly: 0 },
  },
  {
    id: 'koi', name: 'Golden Koi', pattern: 'koi',
    body: '#f2a81d', belly: '#ffe9b0', fin: '#f7c948', mark: '#fff6dd',
    len: 1.1, depth: 0.42, kg: [1.5, 4.0], coinsPerKg: 160, strength: 1.05,
    spots: { dock: 0, reeds: 1, deep: 2 }, times: { dawn: 2, noon: 1, dusk: 3 },
    baits: { worm: 2, spinner: 1, fly: 2 }, rare: true,
  },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

// Pick which species bites, weighted by spot, time of day and bait. Lucky
// bait multiplies the rare koi's weight. `rand` is a () => [0,1) function.
export function pickSpecies(spot, time, bait, lucky, rand) {
  let total = 0;
  const weights = SPECIES.map((s) => {
    let w = (s.spots[spot] || 0) * (s.times[time] || 0) * (s.baits[bait] || 0);
    if (s.rare) w *= lucky ? 6 : 0.55;
    total += w;
    return w;
  });
  if (total <= 0) return SPECIES[0];
  let roll = rand() * total;
  for (let i = 0; i < SPECIES.length; i++) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[SPECIES.length - 1];
}

export function rollWeight(species, rand) {
  const [lo, hi] = species.kg;
  // Skew small: most fish are modest, a heavy one is an event.
  const kg = lo + (hi - lo) * Math.pow(rand(), 1.6);
  return Math.round(kg * 10) / 10;
}

// Draw one fish centred on (x, y), `size` px long, facing `dir` (1 = right).
// `wiggle` bends the tail; `alpha` fades distant fish into the water.
export function drawFish(ctx, sp, x, y, size, dir, wiggle, alpha = 1, silhouette = false) {
  const L = size * sp.len;
  const H = L * sp.depth;
  const sway = Math.sin(wiggle) * H * 0.16;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  const body = silhouette ? 'rgba(16,42,52,0.85)' : sp.body;
  const belly = silhouette ? body : sp.belly;
  const fin = silhouette ? body : sp.fin;
  const mark = silhouette ? body : sp.mark;

  // Tail fin, forked, sweeping with the wiggle.
  ctx.fillStyle = fin;
  ctx.beginPath();
  ctx.moveTo(-L * 0.42, 0);
  ctx.quadraticCurveTo(-L * 0.62, -H * 0.55 + sway, -L * 0.72, -H * 0.78 + sway);
  ctx.quadraticCurveTo(-L * 0.6, sway * 0.6, -L * 0.58, sway * 0.5);
  ctx.quadraticCurveTo(-L * 0.6, H * 0.4 + sway, -L * 0.7, H * 0.72 + sway);
  ctx.quadraticCurveTo(-L * 0.58, H * 0.4 + sway * 0.7, -L * 0.42, H * 0.12);
  ctx.closePath();
  ctx.fill();

  // Dorsal fin.
  ctx.beginPath();
  ctx.moveTo(-L * 0.28, -H * 0.42);
  ctx.quadraticCurveTo(-L * 0.02, -H * (sp.pattern === 'round' ? 0.95 : 0.78), L * 0.22, -H * 0.4);
  ctx.quadraticCurveTo(-L * 0.05, -H * 0.3, -L * 0.28, -H * 0.42);
  ctx.fill();

  // Body: a tapered oval, longer-nosed for the pike, blunt for the catfish.
  const nose = sp.pattern === 'pike' ? 0.62 : sp.pattern === 'catfish' ? 0.46 : 0.5;
  const grad = ctx.createLinearGradient(0, -H / 2, 0, H / 2);
  grad.addColorStop(0, body);
  grad.addColorStop(0.55, body);
  grad.addColorStop(1, belly);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(L * nose, 0);
  ctx.quadraticCurveTo(L * 0.34, -H * 0.58, -L * 0.05, -H * 0.5);
  ctx.quadraticCurveTo(-L * 0.4, -H * 0.34 + sway * 0.4, -L * 0.46, sway * 0.5);
  ctx.quadraticCurveTo(-L * 0.4, H * 0.36 + sway * 0.4, -L * 0.02, H * 0.5);
  ctx.quadraticCurveTo(L * 0.32, H * 0.56, L * nose, 0);
  ctx.fill();

  // Markings, clipped to the body.
  if (!silhouette) {
    ctx.save();
    ctx.clip();
    ctx.fillStyle = mark;
    if (sp.pattern === 'stripes') {
      for (let i = 0; i < 6; i++) {
        const bx = L * (0.3 - i * 0.13);
        ctx.beginPath();
        ctx.ellipse(bx, 0, L * 0.035, H * 0.55, 0.25, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (sp.pattern === 'spots' || sp.pattern === 'pike') {
      // Deterministic speckle so a fish keeps its spots frame to frame.
      let seed = sp.id.length * 977 + Math.round(L);
      const rnd = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      const n = sp.pattern === 'pike' ? 26 : 42;
      for (let i = 0; i < n; i++) {
        const sx = -L * 0.42 + rnd() * L * 0.85;
        const sy = (rnd() - 0.5) * H * 0.8;
        ctx.beginPath();
        ctx.ellipse(sx, sy, L * 0.011, H * 0.045, 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
      if (sp.pattern === 'spots') {
        ctx.fillStyle = 'rgba(226,110,140,0.75)';
        ctx.fillRect(-L * 0.46, -H * 0.1, L * 0.95, H * 0.2);
      }
    } else if (sp.pattern === 'lateral') {
      ctx.beginPath();
      ctx.ellipse(-L * 0.02, -H * 0.02, L * 0.44, H * 0.11, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (sp.pattern === 'round') {
      ctx.fillStyle = 'rgba(46,127,134,0.55)';
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(L * (0.22 - i * 0.16), 0, L * 0.03, H * 0.5, 0.15, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#17323a';
      ctx.beginPath();
      ctx.ellipse(L * 0.34, -H * 0.08, L * 0.07, H * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (sp.pattern === 'koi') {
      ctx.fillStyle = sp.mark;
      const patches = [[0.28, -0.12, 0.1], [0.02, 0.14, 0.12], [-0.26, -0.1, 0.09], [-0.05, -0.28, 0.08], [0.14, 0.3, 0.07]];
      for (const [px, py, pr] of patches) {
        ctx.beginPath();
        ctx.ellipse(L * px, H * py, L * pr * 0.6, H * pr, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Pectoral fin, flapping gently.
  ctx.fillStyle = fin;
  ctx.save();
  ctx.translate(L * 0.16, H * 0.18);
  ctx.rotate(0.5 + Math.sin(wiggle * 1.7) * 0.35);
  ctx.beginPath();
  ctx.ellipse(-L * 0.07, 0, L * 0.11, H * 0.14, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Gill curve and mouth.
  ctx.strokeStyle = silhouette ? body : 'rgba(20,40,40,0.45)';
  ctx.lineWidth = Math.max(1.5, H * 0.045);
  ctx.beginPath();
  ctx.arc(L * (sp.pattern === 'pike' ? 0.42 : 0.3), 0, H * 0.42, -1.1, 1.1);
  ctx.stroke();
  ctx.beginPath();
  if (sp.pattern === 'pike') {
    ctx.moveTo(L * 0.62, H * 0.02);
    ctx.quadraticCurveTo(L * 0.44, H * 0.16, L * 0.34, H * 0.1);
  } else if (sp.pattern === 'lateral') {
    ctx.moveTo(L * 0.5, -H * 0.05);
    ctx.quadraticCurveTo(L * 0.36, H * 0.28, L * 0.28, H * 0.22);
  } else {
    ctx.moveTo(L * nose, H * 0.04);
    ctx.quadraticCurveTo(L * (nose - 0.1), H * 0.18, L * (nose - 0.16), H * 0.1);
  }
  ctx.stroke();

  // Catfish whiskers.
  if (sp.pattern === 'catfish') {
    ctx.strokeStyle = silhouette ? body : '#2e3a42';
    ctx.lineWidth = Math.max(1.5, H * 0.05);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L * 0.44, H * 0.1 * s);
      ctx.quadraticCurveTo(L * 0.62, H * 0.3 * s, L * 0.78, H * 0.42 * s + Math.sin(wiggle + s) * 3);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(L * 0.42, H * 0.16 * s);
      ctx.quadraticCurveTo(L * 0.56, H * 0.42 * s, L * 0.66, H * 0.58 * s);
      ctx.stroke();
    }
  }

  // Eye.
  if (!silhouette) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(L * (sp.pattern === 'pike' ? 0.47 : 0.36), -H * 0.14, Math.min(7.5, Math.max(2.5, H * 0.085)), 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#14202a';
    ctx.beginPath();
    ctx.arc(L * (sp.pattern === 'pike' ? 0.49 : 0.38), -H * 0.14, Math.min(5, Math.max(1.4, H * 0.05)), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
