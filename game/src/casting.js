// casting.js — the physics and timing of one cast: the bobber's flight, how
// long a fish takes to find the bait, the bite window, and the tug-of-war
// while reeling (hold to gain line, ease off when the fish surges).

export const ROD_TIP = { x: 306, y: 140 };
export const ANGLER_X = 168;
export const CAST_MIN_X = 330;
export const CAST_MAX_X = 940;

// Where a cast aimed at `aimX` lands, once the bait's reach is applied.
export function castTarget(aimX, bait) {
  const maxX = CAST_MIN_X + (CAST_MAX_X - CAST_MIN_X) * bait.maxCast;
  return Math.max(CAST_MIN_X, Math.min(maxX, aimX));
}

// Bobber position along its arc, k from 0 (rod tip) to 1 (splashdown).
export function bobberFlight(k, targetX, surfaceY) {
  const x = ROD_TIP.x + (targetX - ROD_TIP.x) * k;
  const arc = Math.sin(k * Math.PI) * (120 + (targetX - ROD_TIP.x) * 0.16);
  const y = ROD_TIP.y + (surfaceY - ROD_TIP.y) * k * k - arc * (1 - k * 0.35);
  return { x, y };
}

// Seconds until the bite, and how many warning nibbles come first. A cast
// that lands near a visible fish bites sooner — reading the water pays.
export function biteTiming(nearFish, rand) {
  const base = nearFish ? 1.6 + rand() * 1.8 : 3.2 + rand() * 3.4;
  return { wait: base, nibbles: 1 + Math.floor(rand() * 3) };
}

export const HOOK_WINDOW = 0.95; // seconds to strike once the banner shows

// One step of the fight. `holding` is the reel input; the fish surges in
// bursts the player can see coming (it thrashes and the banner warns).
// Returns the new distance (px from the angler) and line tension 0..100.
export function fightStep(fight, holding, dt, strongLine) {
  const surge = fight.surgeT > 0;
  let { dist, tension } = fight;
  if (holding) {
    const pull = surge ? 26 : 92;
    dist -= pull * dt;
    const rise = (surge ? 46 : 17) * fight.strength * (strongLine ? 0.6 : 1);
    tension += rise * dt;
  } else {
    dist += (surge ? 58 : 15) * fight.strength * dt;
    tension -= 34 * dt;
  }
  // A fish close to the pier tires; a far fish has room to run.
  if (dist < 300) tension -= 6 * dt;
  dist = Math.max(120, Math.min(980, dist));
  tension = Math.max(0, Math.min(112, tension));
  return { dist, tension };
}

// How the line should look for a given tension: slack curve when loose,
// bar-straight and red when it is about to snap.
export function lineStyle(tension) {
  if (tension > 78) return { color: '#ff3b30', width: 3, sag: 4 };
  if (tension > 52) return { color: '#ffb020', width: 2.6, sag: 14 };
  if (tension > 24) return { color: '#f5f0d8', width: 2.2, sag: 34 };
  return { color: 'rgba(245,240,216,0.75)', width: 2, sag: 66 };
}
