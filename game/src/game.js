// game.js — Lake Merriwa: a quiet day of fishing.
// One job: run the game. State machine (title → aim → cast → wait → bite →
// fight → caught, plus day end), input (mouse aim/cast, hold to reel, keys
// for gear/spot/time), the clock, and the ?shot= scenes: each one plays the
// real rules forward from a fresh world with a seeded autopilot, so the frame
// a screenshot shows is a frame a real game actually reaches.

import { drawGame, W, H } from './render.js';
import { WATER_TOP, PALETTES, makeRipple, stepRipples } from './water.js';
import { SPECIES, pickSpecies, rollCatch, createFish, updateFish } from './fish.js';
import {
  ANGLER, ROD_TIP_IDLE, CAST_ZONES, clampAim, startCast, castPos,
  stepTension, stepDistance, drawBobber,
} from './casting.js';
import { GEAR, buyItem, logCatch, endDay } from './shop.js';
import { Sfx, toggleMute } from './audio.js';

void drawBobber;

const PHASE_ORDER = ['dawn', 'noon', 'dusk'];
const PHASE_LENGTH = 75; // seconds of real time per phase
const STEP = 1 / 60;

/** Deterministic RNG (mulberry32) so ?shot= scenes reproduce exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rng() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createState(seed) {
  return {
    seed,
    rng: mulberry32(seed),
    t: 0,
    day: 1,
    phase: 'dawn',
    phaseT: 0,
    spot: 'dock',
    gear: 'worm',
    ownedGear: ['worm'],
    strongLine: false,
    luckyBait: 0,
    coins: 20,
    dayValue: 0,
    caughtCount: 0,
    dayStartCatches: 0,
    log: [],
    bestCatch: null,
    screen: 'title',
    castPhase: 'aim',
    castFlight: null,
    castFlightPos: null,
    bobber: { x: 380, y: 420 },
    aim: { x: 380, y: 420 },
    rodTip: { ...ROD_TIP_IDLE },
    fish: null,
    tension: 0,
    slackT: 0,
    biteTimer: 0,
    biteWindow: 0,
    caughtT: 0,
    lastCatch: null,
    daySummary: null,
    ripples: [],
    input: { reeling: false, mouseX: 380, mouseY: 420 },
    forceSpecies: null,
    shopRects: [],
    spotRects: [],
    timeRect: null,
    endDayRect: null,
    msg: '',
    msgT: 0,
  };
}

function note(s, msg) {
  s.msg = msg;
  s.msgT = 2.5;
}

function doCast(s, target) {
  s.castFlight = startCast(s.rodTip, target);
  s.castPhase = 'flying';
  s.bobber = { x: target.x, y: target.y };
  Sfx.cast();
}

function doHook(s) {
  if (s.castPhase !== 'bite') return;
  const id = s.forceSpecies || pickSpecies(s.rng, s.spot, s.phase, s.gear);
  s.forceSpecies = null;
  const depth = SPECIES[id].depth;
  const fy = depth[0] + s.rng() * (depth[1] - depth[0]);
  s.fish = createFish(s.rng, id, s.bobber.x + (s.rng() < 0.5 ? -30 : 30), fy);
  s.fish.baseY = fy;
  s.castPhase = 'fight';
  s.tension = 34;
  s.slackT = 0;
  s.ripples.push(makeRipple(s.bobber.x, s.bobber.y, 60, 90));
  Sfx.hook();
  Sfx.splash();
}

function doCatch(s) {
  const caught = rollCatch(s.rng, s.fish.id);
  s.lastCatch = caught;
  logCatch(s, caught);
  s.ripples.push(makeRipple(s.fish.x, WATER_TOP + 4, 80, 120));
  s.fish = null;
  s.castPhase = 'caught';
  s.caughtT = 2.8;
  Sfx.splash();
  Sfx.coin();
}

function doSnap(s) {
  s.fish = null;
  s.castPhase = 'aim';
  s.tension = 0;
  note(s, 'The line snapped! Too much tension.');
  Sfx.snap();
}

function doEscape(s) {
  s.fish = null;
  s.castPhase = 'aim';
  s.tension = 0;
  note(s, 'Too slack — the fish slipped away.');
  Sfx.escape();
}

function cyclePhase(s) {
  const i = PHASE_ORDER.indexOf(s.phase);
  s.phase = PHASE_ORDER[(i + 1) % PHASE_ORDER.length];
  s.phaseT = 0;
  note(s, 'Time of day: ' + PALETTES[s.phase].label + '. Different fish are biting now.');
}

/** One fixed step of the world. Shared by the live loop and the ?shot= stager. */
export function step(s, dt) {
  s.t += dt;
  if (s.msgT > 0) s.msgT -= dt;
  s.ripples = stepRipples(s.ripples, dt);

  // Time of day drifts on its own.
  if (s.screen === 'play') {
    s.phaseT += dt;
    if (s.phaseT >= PHASE_LENGTH) {
      s.phaseT = 0;
      const i = PHASE_ORDER.indexOf(s.phase);
      s.phase = PHASE_ORDER[(i + 1) % PHASE_ORDER.length];
    }
  }

  // Rod tip leans toward the fish while fighting.
  const target = s.castPhase === 'fight' && s.fish
    ? { x: ROD_TIP_IDLE.x + (s.fish.x - ROD_TIP_IDLE.x) * 0.1, y: ROD_TIP_IDLE.y + 14 }
    : { ...ROD_TIP_IDLE };
  s.rodTip.x += (target.x - s.rodTip.x) * Math.min(1, dt * 6);
  s.rodTip.y += (target.y - s.rodTip.y) * Math.min(1, dt * 6);

  if (s.screen !== 'play') return;

  if (s.castPhase === 'flying' && s.castFlight) {
    s.castFlight.t += dt;
    const pos = castPos(s.castFlight);
    s.castFlightPos = pos;
    if (pos.done) {
      s.castPhase = 'waiting';
      s.bobber = { x: s.castFlight.to.x, y: s.castFlight.to.y };
      s.castFlight = null;
      // Bite delay: 3–9 s, halved while lucky bait lasts.
      const base = 3 + s.rng() * 6;
      s.biteTimer = s.luckyBait > 0 ? base / 2 : base;
      if (s.luckyBait > 0) s.luckyBait -= 1;
      s.ripples.push(makeRipple(s.bobber.x, s.bobber.y, 40, 50));
      Sfx.plip();
    }
  } else if (s.castPhase === 'waiting') {
    s.biteTimer -= dt;
    if (s.biteTimer <= 0) {
      s.castPhase = 'bite';
      s.biteWindow = 1.5;
      s.ripples.push(makeRipple(s.bobber.x, s.bobber.y, 52, 80));
      Sfx.bite();
    }
  } else if (s.castPhase === 'bite') {
    s.biteWindow -= dt;
    if (s.biteWindow <= 0) {
      s.castPhase = 'aim';
      note(s, 'Too slow — the fish took the bait and left.');
    }
  } else if (s.castPhase === 'fight' && s.fish) {
    const fish = s.fish;
    const event = updateFish(fish, dt, s.input.reeling, s.rng);
    const running = fish.runT > 0;
    const stepped = stepTension(s.tension, s.slackT, dt, s.input.reeling, running, fish.spec.strength);
    s.tension = stepped.tension;
    s.slackT = stepped.slackT;
    fish.distance = stepDistance(fish.distance, dt, s.input.reeling, running, fish.stamina, fish.spec.strength);
    if (event === 'jump') {
      s.ripples.push(makeRipple(fish.x, WATER_TOP + 2, 56, 100));
      Sfx.jump();
    } else if (event === 'run') {
      Sfx.reelTick();
    }
    if (s.input.reeling && Math.random() < dt * 8) Sfx.reelTick();
    const maxTension = s.strongLine ? 125 : 100;
    if (s.tension >= maxTension) doSnap(s);
    else if (s.slackT > 2.5) doEscape(s);
    else if (fish.distance <= 0) doCatch(s);
  } else if (s.castPhase === 'caught') {
    s.caughtT -= dt;
    if (s.caughtT <= 0) {
      s.castPhase = 'aim';
      s.lastCatch = null;
    }
  }
}

// ---- input ---------------------------------------------------------------

function hitRects(s, x, y) {
  for (const r of s.spotRects || []) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'spot', id: r.id };
  }
  if (s.timeRect && x >= s.timeRect.x && x <= s.timeRect.x + s.timeRect.w && y >= s.timeRect.y && y <= s.timeRect.y + s.timeRect.h) {
    return { kind: 'time' };
  }
  for (const r of s.shopRects || []) {
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return { kind: 'shop', id: r.id };
  }
  if (s.endDayRect && x >= s.endDayRect.x && x <= s.endDayRect.x + s.endDayRect.w && y >= s.endDayRect.y && y <= s.endDayRect.y + s.endDayRect.h) {
    return { kind: 'endday' };
  }
  return null;
}

function onPress(s, x, y) {
  if (s.screen === 'title') {
    s.screen = 'play';
    return;
  }
  if (s.screen === 'dayend') {
    s.screen = 'play';
    s.castPhase = 'aim';
    return;
  }
  const hit = hitRects(s, x, y);
  if (hit) {
    if (hit.kind === 'spot') {
      s.spot = hit.id;
      s.castPhase = 'aim';
      s.fish = null;
      note(s, 'Moved to the ' + CAST_ZONES[hit.id].label + '.');
    } else if (hit.kind === 'time') {
      cyclePhase(s);
    } else if (hit.kind === 'shop') {
      const res = buyItem(s, hit.id);
      if (res.ok) Sfx.buy();
      else {
        note(s, res.reason === 'not enough coins' ? 'Not enough coins yet — catch more fish.' : res.reason);
        Sfx.denied();
      }
    } else if (hit.kind === 'endday') {
      s.daySummary = endDay(s);
      s.screen = 'dayend';
      s.castPhase = 'aim';
      s.fish = null;
    }
    return;
  }
  if (s.castPhase === 'bite') {
    doHook(s);
  } else if (s.castPhase === 'aim') {
    const target = clampAim(s.spot, x, y);
    if (y > WATER_TOP + 10) doCast(s, target);
  }
}

function onKey(s, key) {
  const k = key.toLowerCase();
  if (k === ' ') {
    if (s.screen === 'title') { s.screen = 'play'; return; }
    if (s.screen === 'dayend') { s.screen = 'play'; s.castPhase = 'aim'; return; }
    if (s.castPhase === 'bite') doHook(s);
    s.input.reeling = true;
    return;
  }
  if (k === '1' || k === '2' || k === '3') {
    const gear = ['worm', 'spinner', 'fly'][Number(k) - 1];
    if (s.ownedGear.includes(gear)) {
      s.gear = gear;
      note(s, 'Gear: ' + GEAR[gear].name + ' — ' + GEAR[gear].desc);
    } else {
      note(s, GEAR[gear].name + ' costs $' + GEAR[gear].price + ' — buy it in the tackle shop.');
      Sfx.denied();
    }
    return;
  }
  if (k === 'q' || k === 'w' || k === 'e') {
    const spot = { q: 'dock', w: 'reeds', e: 'deep' }[k];
    s.spot = spot;
    s.castPhase = 'aim';
    s.fish = null;
    note(s, 'Moved to the ' + CAST_ZONES[spot].label + '.');
    return;
  }
  if (k === 't') { cyclePhase(s); return; }
  if (k === 'n') {
    if (s.screen === 'dayend') { s.screen = 'play'; s.castPhase = 'aim'; return; }
    s.daySummary = endDay(s);
    s.screen = 'dayend';
    s.castPhase = 'aim';
    s.fish = null;
    return;
  }
  if (k === 'm') {
    const m = toggleMute();
    note(s, m ? 'Sound off.' : 'Sound on.');
  }
}

// ---- ?shot= scenes --------------------------------------------------------
// Each scene plays the real rules forward with a seeded autopilot, then
// freezes on the frame the screenshot needs. No mocks: casts, bites, fights
// and catches all go through step().

function autopilotCatch(s, maxSeconds = 90) {
  const z = CAST_ZONES[s.spot];
  const tx = z.x0 + 0.25 * (z.x1 - z.x0) + s.rng() * 0.5 * (z.x1 - z.x0);
  const ty = z.y0 + 0.25 * (z.y1 - z.y0) + s.rng() * 0.5 * (z.y1 - z.y0);
  doCast(s, { x: tx, y: ty });
  let guard = 0;
  while (s.castPhase === 'flying' && guard++ < 60 * 5) step(s, STEP);
  guard = 0;
  while (s.castPhase === 'waiting' && guard++ < 60 * 40) step(s, STEP);
  if (s.castPhase === 'bite') doHook(s);
  guard = 0;
  while (s.castPhase === 'fight' && guard++ < 60 * maxSeconds) {
    s.input.reeling = s.tension < 68;
    step(s, STEP);
  }
  s.input.reeling = false;
  guard = 0;
  while (s.castPhase === 'caught' && guard++ < 60 * 5) step(s, STEP);
}

function stageShot(name, seed) {
  const s = createState(seed);
  s.screen = 'play';
  if (name === 'bite') {
    s.phase = 'noon';
    autopilotCastToBite(s);
    return s;
  }
  if (name === 'shop') {
    autopilotCatch(s);
    autopilotCatch(s);
    autopilotCatch(s);
    autopilotCatch(s);
    return s;
  }
  if (name === 'dusk') {
    s.phase = 'dusk';
    s.spot = 'deep';
    s.gear = 'fly';
    s.ownedGear = ['worm', 'spinner', 'fly'];
    s.coins = 64;
    s.forceSpecies = 'golden-koi';
    autopilotCatch(s);
    // If the forced fight ended early, run one more; then stage mid-fight.
    if (s.castPhase !== 'fight') {
      s.forceSpecies = 'golden-koi';
      autopilotFightTo(s, 30);
    }
    return s;
  }
  // cover (default): three real catches, then a fourth fight frozen mid-reel.
  s.phase = 'dawn';
  autopilotCatch(s);
  autopilotCatch(s);
  autopilotCatch(s);
  autopilotFightTo(s, 26);
  return s;
}

function autopilotCastToBite(s) {
  const z = CAST_ZONES[s.spot];
  doCast(s, { x: (z.x0 + z.x1) / 2, y: (z.y0 + z.y1) / 2 + 40 });
  let guard = 0;
  while (s.castPhase === 'flying' && guard++ < 60 * 5) step(s, STEP);
  guard = 0;
  while (s.castPhase === 'waiting' && guard++ < 60 * 40) step(s, STEP);
  // Let the bobber plunge for a few frames so the bite reads in the frame.
  for (let i = 0; i < 14; i += 1) step(s, STEP);
}

function autopilotFightTo(s, targetDistance) {
  const z = CAST_ZONES[s.spot];
  const tx = z.x0 + 0.3 * (z.x1 - z.x0) + s.rng() * 0.4 * (z.x1 - z.x0);
  const ty = z.y0 + 0.3 * (z.y1 - z.y0) + s.rng() * 0.4 * (z.y1 - z.y0);
  doCast(s, { x: tx, y: ty });
  let guard = 0;
  while (s.castPhase === 'flying' && guard++ < 60 * 5) step(s, STEP);
  guard = 0;
  while (s.castPhase === 'waiting' && guard++ < 60 * 40) step(s, STEP);
  if (s.castPhase === 'bite') doHook(s);
  guard = 0;
  while (s.castPhase === 'fight' && guard++ < 60 * 90) {
    s.input.reeling = s.tension < 70;
    step(s, STEP);
    if (s.fish && s.fish.distance <= targetDistance && s.tension > 45 && s.tension < 80) break;
  }
  s.input.reeling = false;
}

// ---- boot -----------------------------------------------------------------

function boot() {
  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d');
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || '7');

  let state;
  if (shot) {
    state = stageShot(shot, seed);
    drawGame(ctx, state);
    window.__shotReady = true;
    window.__game = state;
    return;
  }

  state = createState((Date.now() % 2147483647) || 1);
  window.__game = state;

  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * W,
      y: ((e.clientY - r.top) / r.height) * H,
    };
  };

  canvas.addEventListener('mousemove', (e) => {
    const p = toGame(e);
    state.input.mouseX = p.x;
    state.input.mouseY = p.y;
    if (state.castPhase === 'aim') state.aim = clampAim(state.spot, p.x, p.y);
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toGame(e);
    state.input.reeling = true;
    onPress(state, p.x, p.y);
  });
  window.addEventListener('mouseup', () => { state.input.reeling = false; });
  window.addEventListener('keydown', (e) => {
    if (e.key === ' ') e.preventDefault();
    if (!e.repeat) onKey(state, e.key);
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') state.input.reeling = false;
  });

  let last = performance.now();
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step(state, dt);
    drawGame(ctx, state);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') boot();
