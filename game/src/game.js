// game.js — Sunfall Lake: the day loop. Aim and cast, watch the fish come to
// the bait, strike on the bite, then reel in bursts — holding through a surge
// snaps the line, leaving it slack lets the fish shake free. Catches fill the
// day log and the species collection; coins buy gear that changes the cast;
// quests and a catch streak keep the next cast tempting.

import { SPECIES, speciesById, pickSpecies, rollWeight } from './fish.js';
import { SURFACE_Y, SPOTS } from './water.js';
import { BAITS, GEAR, QUESTS } from './shop.js';
import { castTarget, bobberFlight, biteTiming, fightStep, HOOK_WINDOW, ANGLER_X } from './casting.js';
import { drawScene, SPOT_BTNS, TIME_BTN, SHOP_ROWS, BAIT_BTNS, W, H } from './render.js';
import { ensureAudio, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');

// Deterministic rand for screenshot states; ordinary play uses Math.random.
let seed = 987654321;
const shotRand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
const rand = SHOT ? shotRand : Math.random;

const TIMES_ORDER = ['dawn', 'noon', 'dusk'];

const state = {
  spot: 'dock', time: 'noon', bait: 'worm',
  phase: 'idle', aimX: 640, castK: 0, castFrom: 0, castTo: 640,
  bobber: { x: 640, y: SURFACE_Y }, nibbleDip: 0,
  target: null, waitT: 0, nibbleAt: [], biteT: 0,
  fight: null, holding: false, slackT: 0,
  coins: 30, dayValue: 0, caught: 0, streak: 0,
  owned: {}, log: [], collection: {},
  questIndex: 0, quest: QUESTS[0], questProgress: 0, questSpecies: new Set(),
  ambient: [], particles: [], ripples: [],
  toast: '', toastT: 0, lastCatch: null, catchesThisTime: 0,
};
window.__sunfallState = state;

function announce(msg) { statusEl.textContent = msg; }
function toast(msg) { state.toast = msg; state.toastT = 2.6; announce(msg); }

// ---- ambient school: visible fish tell the player where to cast ----
const SCHOOLS = {
  dock: ['perch', 'perch', 'bass', 'sunfish', 'trout', 'perch', 'bass'],
  reeds: ['sunfish', 'sunfish', 'bass', 'perch', 'sunfish', 'pike', 'bass'],
  deep: ['catfish', 'pike', 'trout', 'bass', 'trout', 'catfish', 'perch'],
};
const DEPTH_Y = { perch: 430, sunfish: 470, trout: 400, bass: 460, pike: 500, catfish: 590, koi: 480 };

function makeAmbient() {
  const list = [];
  SCHOOLS[state.spot].forEach((id, i) => {
    const sp = speciesById(id);
    const dir = i % 2 ? -1 : 1;
    list.push({
      species: sp, far: false, dir,
      x: 330 + i * 92 + rand() * 70,
      y: DEPTH_Y[id] + (rand() - 0.5) * 70,
      size: (id === 'pike' ? 165 : id === 'catfish' ? 148 : 140) + rand() * 50,
      speed: (14 + rand() * 20) * dir, wig: 5 + rand() * 3, phase: rand() * 6.28,
    });
  });
  for (let i = 0; i < 5; i++) {
    const sp = SPECIES[Math.floor(rand() * 6)];
    const dir = i % 2 ? 1 : -1;
    list.push({
      species: sp, far: true, dir,
      x: 120 + rand() * 860, y: 380 + rand() * 240,
      size: 80 + rand() * 60, speed: (9 + rand() * 12) * dir,
      wig: 4 + rand() * 2, phase: rand() * 6.28,
    });
  }
  if (state.spot === 'deep' && state.time === 'dusk') {
    list.push({
      species: speciesById('koi'), far: true, dir: 1, x: 830, y: 540,
      size: 150, speed: 13, wig: 5, phase: 1,
    });
  }
  state.ambient = list;
}

function splash(x, y, count, power = 1) {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI * (0.15 + rand() * 0.7);
    const v = (90 + rand() * 190) * power;
    state.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v,
      r: 2 + rand() * 3.6, life: 0.7 + rand() * 0.5,
      color: rand() > 0.35 ? '#eafcff' : '#bfe9f7',
    });
  }
  state.ripples.push({ x, r: 12, alpha: 0.75 });
  state.ripples.push({ x, r: 30, alpha: 0.5 });
}

// ---- cast cycle ----
function startCast() {
  state.castTo = castTarget(state.aimX, BAITS[state.bait]);
  state.castK = 0;
  state.phase = 'casting';
  sfx.cast();
  announce('Cast away. Watch the bobber.');
}

function landCast() {
  const x = state.castTo;
  state.bobber = { x, y: SURFACE_Y };
  splash(x, SURFACE_Y, 22, 0.8);
  sfx.splash();
  const nearFish = state.ambient.some((f) => !f.far && Math.abs(f.x - x) < 150);
  const species = pickSpecies(state.spot, state.time, state.bait, state.owned.lucky, rand);
  const baitY = SURFACE_Y + 40 + BAITS[state.bait].depth * 230;
  const fromLeft = rand() > 0.5;
  state.target = {
    species, size: 140 + rand() * 45, dir: fromLeft ? 1 : -1,
    x: x + (fromLeft ? -260 : 260), y: baitY + 26, homeY: baitY + 26,
  };
  const timing = biteTiming(nearFish, rand);
  state.waitT = timing.wait;
  state.nibbleAt = Array.from({ length: timing.nibbles }, (_, i) =>
    timing.wait * (0.35 + 0.55 * (i + rand() * 0.7) / timing.nibbles)).sort((a, b) => b - a);
  state.phase = 'waiting';
  if (nearFish) toast('A fish is watching your bait…');
}

function startBite() {
  state.phase = 'bite';
  state.biteT = HOOK_WINDOW;
  splash(state.bobber.x, SURFACE_Y, 30, 1);
  sfx.bite();
  announce('Bite! Set the hook!');
}

function hookFish() {
  const species = state.target.species;
  const kg = rollWeight(species, rand);
  state.fight = {
    species, kg,
    size: Math.min(235, 140 + kg * 15),
    dist: Math.max(300, state.bobber.x - ANGLER_X),
    x: state.bobber.x, y: state.target.y,
    tension: 34, strength: species.strength * (0.75 + kg / 9),
    surgeT: 0, nextSurge: 1.6 + rand() * 1.6,
  };
  state.target = null;
  state.slackT = 0;
  state.phase = 'fighting';
  splash(state.fight.x, SURFACE_Y, 42, 1.25);
  sfx.hook();
  sfx.splash(true);
  announce(`Hooked a ${species.name}! Hold space to reel, ease off on surges.`);
}

function missFish(reason) {
  state.phase = 'idle';
  state.target = null;
  state.fight = null;
  state.holding = false;
  toast(reason);
}

function landFish() {
  const f = state.fight;
  state.streak += 1;
  const base = Math.round(f.kg * f.species.coinsPerKg);
  const streakBonus = Math.round(base * (state.streak - 1) * 0.1);
  const value = base + streakBonus;
  const isNew = !state.collection[f.species.id];
  state.collection[f.species.id] = (state.collection[f.species.id] || 0) + 1;
  state.coins += value;
  state.dayValue += value;
  state.caught += 1;
  const entry = { species: f.species, kg: f.kg, value, spot: state.spot, time: state.time, isNew, streakBonus };
  state.log.unshift(entry);
  state.lastCatch = entry;
  state.fight = null;
  state.holding = false;
  state.phase = 'caught';
  splash(300, SURFACE_Y, 46, 1.3);
  sfx.splash(true);
  sfx.catchJingle(f.species.rare);
  setTimeout(() => sfx.coin(), 420);
  announce(`Caught a ${f.species.name}, ${f.kg.toFixed(1)} kilograms, worth ${value} coins.`);
  checkQuest(entry);
  state.catchesThisTime += 1;
  if (state.catchesThisTime >= 4) {
    state.catchesThisTime = 0;
    advanceTime();
  }
}

function checkQuest(entry) {
  const q = state.quest;
  let progressed = false;
  if (q.distinct) {
    if (!state.questSpecies.has(entry.species.id)) {
      state.questSpecies.add(entry.species.id);
      state.questProgress = state.questSpecies.size;
      progressed = true;
    }
  } else if (q.test(entry)) {
    state.questProgress += 1;
    progressed = true;
  }
  if (state.questProgress >= q.target) {
    state.coins += q.reward;
    state.dayValue += q.reward;
    toast(`★ Quest done! +${q.reward} coins`);
    sfx.quest();
    state.questIndex = (state.questIndex + 1) % QUESTS.length;
    state.quest = QUESTS[state.questIndex];
    state.questProgress = 0;
    state.questSpecies = new Set();
  } else if (progressed) {
    toast(`Quest: ${state.questProgress}/${q.target} — ${q.text}`);
  }
}

function advanceTime() {
  const next = TIMES_ORDER[(TIMES_ORDER.indexOf(state.time) + 1) % 3];
  state.time = next;
  makeAmbient();
  toast(next === 'dawn' ? 'A new dawn on Sunfall Lake' : `The light turns to ${next}…`);
}

function setSpot(spot) {
  if (state.spot === spot) return;
  state.spot = spot;
  state.phase = 'idle';
  state.target = null;
  state.fight = null;
  makeAmbient();
  toast(`${SPOTS[spot].label} — ${SPOTS[spot].hint}`);
}

function buyOrEquip(id) {
  const gear = GEAR.find((g) => g.id === id);
  if (state.owned[id]) {
    if (gear.kind === 'bait') {
      state.bait = id;
      toast(`${gear.name} equipped — ${BAITS[id].blurb}`);
      sfx.buy();
    } else toast(`${gear.name} already yours`);
    return;
  }
  if (state.coins < gear.price) {
    toast(`Need ${gear.price} coins for ${gear.name} (you have ${state.coins})`);
    sfx.denied();
    return;
  }
  state.coins -= gear.price;
  state.owned[id] = true;
  if (gear.kind === 'bait') state.bait = id;
  toast(`Bought ${gear.name}! ${gear.desc}`);
  sfx.buy();
  sfx.coin();
}

// ---- per-frame update ----
let last = performance.now();
let clock = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  clock += dt;
  update(dt);
  drawScene(ctx, state, clock);
  requestAnimationFrame(frame);
}

function update(dt) {
  for (const f of state.ambient) {
    f.x += f.speed * dt;
    if (f.x > 1060) { f.x = 1060; f.speed = -Math.abs(f.speed); f.dir = -1; }
    if (f.x < 60) { f.x = 60; f.speed = Math.abs(f.speed); f.dir = 1; }
  }
  state.particles = state.particles.filter((p) => {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 620 * dt;
    p.life -= dt;
    return p.life > 0 && p.y < SURFACE_Y + 26;
  });
  state.ripples = state.ripples.filter((r) => {
    r.r += 62 * dt;
    r.alpha -= dt * 0.55;
    return r.alpha > 0;
  });
  if (state.toastT > 0) state.toastT -= dt;
  state.nibbleDip = Math.max(0, state.nibbleDip - dt * 26);

  if (SHOT) {
    // Screenshot states hold their moment; only splashes keep renewing.
    if ((SHOT === 'cover' || SHOT === 'dusk') && state.particles.length < 14 && state.fight) {
      splash(state.fight.x, SURFACE_Y, 20, 1.1);
    }
    if (SHOT === 'bite' && state.particles.length < 22) splash(state.bobber.x, SURFACE_Y, 18, 0.95);
    return;
  }

  if (state.phase === 'casting') {
    state.castK += dt / 0.72;
    state.bobber = bobberFlight(Math.min(1, state.castK), state.castTo, SURFACE_Y);
    if (state.castK >= 1) landCast();
  } else if (state.phase === 'waiting') {
    const tg = state.target;
    const goalX = state.bobber.x - tg.dir * 66;
    tg.x += Math.sign(goalX - tg.x) * Math.min(Math.abs(goalX - tg.x), 95 * dt);
    tg.y += (tg.homeY + Math.sin(clock * 2.2) * 7 - tg.y) * dt * 3;
    state.waitT -= dt;
    if (state.nibbleAt.length && state.waitT <= state.nibbleAt[0]) {
      state.nibbleAt.shift();
      state.nibbleDip = 8;
      state.ripples.push({ x: state.bobber.x, r: 10, alpha: 0.6 });
      sfx.nibble();
    }
    if (state.waitT <= 0) startBite();
  } else if (state.phase === 'bite') {
    state.biteT -= dt;
    if (state.biteT <= 0) {
      state.streak = 0;
      missFish('Too slow — it spat the hook!');
      sfx.escape();
    }
  } else if (state.phase === 'fighting') {
    const f = state.fight;
    f.nextSurge -= dt;
    if (f.nextSurge <= 0 && f.surgeT <= 0) {
      f.surgeT = 0.85 + rand() * 0.4;
      f.nextSurge = 2.1 + rand() * 1.7;
      splash(f.x, SURFACE_Y, 26, 1);
      sfx.surge();
    }
    if (f.surgeT > 0) f.surgeT -= dt;
    const next = fightStep(f, state.holding, dt, state.owned.line);
    f.dist = next.dist;
    f.tension = next.tension;
    f.x = ANGLER_X + f.dist;
    const depthY = SURFACE_Y + 34 + Math.min(1, f.dist / 700) * 190;
    f.y += (depthY - f.y) * dt * 2.4;
    if (state.holding && Math.random() < dt * 9) sfx.reelTick();
    if (state.holding) state.slackT = 0;
    else if (f.tension < 9) state.slackT += dt;
    if (f.tension >= 100) {
      state.streak = 0;
      splash(f.x, SURFACE_Y, 30, 1);
      missFish('SNAP! The line broke — ease off on surges!');
      sfx.snap();
    } else if (state.slackT > 2.4) {
      state.streak = 0;
      missFish('Too much slack — it shook free!');
      sfx.escape();
    } else if (f.dist <= 155) {
      landFish();
    }
  }
}

// ---- input ----
function pointerPos(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (e.clientX - rect.left) / rect.width * W,
    y: (e.clientY - rect.top) / rect.height * H,
  };
}
const hit = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;

function pressAction() {
  ensureAudio();
  if (state.phase === 'idle') startCast();
  else if (state.phase === 'bite') hookFish();
  else if (state.phase === 'waiting') {
    state.streak = 0;
    missFish('You struck too early and spooked it!');
    sfx.escape();
  } else if (state.phase === 'fighting') state.holding = true;
  else if (state.phase === 'caught') state.phase = 'idle';
}

canvas.addEventListener('pointermove', (e) => {
  const p = pointerPos(e);
  state.aimX = castTarget(p.x, BAITS[state.bait]);
});
canvas.addEventListener('pointerdown', (e) => {
  ensureAudio();
  const p = pointerPos(e);
  const spotBtn = SPOT_BTNS.find((b) => hit(p, b));
  if (spotBtn) { setSpot(spotBtn.id); return; }
  if (hit(p, TIME_BTN)) { advanceTime(); return; }
  const shopRow = SHOP_ROWS.find((r) => hit(p, r));
  if (shopRow) { buyOrEquip(shopRow.id); return; }
  const baitBtn = BAIT_BTNS.find((b) => hit(p, b));
  if (baitBtn) {
    if (baitBtn.id === 'worm' || state.owned[baitBtn.id]) {
      state.bait = baitBtn.id;
      toast(`${BAITS[baitBtn.id].label} — ${BAITS[baitBtn.id].blurb}`);
    } else toast(`${BAITS[baitBtn.id].label} is in the tackle shop →`);
    return;
  }
  state.aimX = castTarget(p.x, BAITS[state.bait]);
  pressAction();
});
window.addEventListener('pointerup', () => { state.holding = false; });

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  if (e.code === 'Space') {
    e.preventDefault();
    pressAction();
  } else if (e.key === '1') setSpot('dock');
  else if (e.key === '2') setSpot('reeds');
  else if (e.key === '3') setSpot('deep');
  else if (e.key === 't' || e.key === 'T') advanceTime();
  else if (e.key === 'ArrowLeft') state.aimX = castTarget(state.aimX - 36, BAITS[state.bait]);
  else if (e.key === 'ArrowRight') state.aimX = castTarget(state.aimX + 36, BAITS[state.bait]);
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') state.holding = false;
});

// ---- screenshot states: real game states, posed at the good moment ----
function richDay() {
  state.coins = 186;
  state.dayValue = 342;
  state.caught = 9;
  state.streak = 3;
  state.owned = { spinner: true, line: true };
  state.bait = 'spinner';
  state.collection = { perch: 3, sunfish: 2, trout: 1, bass: 2 };
  state.log = [
    { species: speciesById('bass'), kg: 2.4, value: 94 },
    { species: speciesById('perch'), kg: 0.9, value: 24 },
    { species: speciesById('trout'), kg: 1.8, value: 67 },
    { species: speciesById('sunfish'), kg: 0.6, value: 17 },
    { species: speciesById('perch'), kg: 1.1, value: 27 },
    { species: speciesById('bass'), kg: 1.6, value: 63 },
  ];
  state.quest = QUESTS[0];
  state.questProgress = 2;
}

function setupShot() {
  richDay();
  if (SHOT === 'cover') {
    state.spot = 'reeds';
    state.time = 'noon';
    makeAmbient();
    state.phase = 'fighting';
    state.holding = true;
    state.fight = {
      species: speciesById('pike'), kg: 4.2, size: 205, dist: 472,
      x: 640, y: SURFACE_Y + 42, tension: 68, strength: 1.6, surgeT: 0, nextSurge: 9,
    };
    splash(640, SURFACE_Y, 44, 1.3);
  } else if (SHOT === 'bite') {
    state.spot = 'dock';
    state.time = 'dawn';
    makeAmbient();
    state.phase = 'bite';
    state.bobber = { x: 660, y: SURFACE_Y };
    state.target = { species: speciesById('bass'), size: 185, dir: -1, x: 742, y: SURFACE_Y + 96, homeY: SURFACE_Y + 96 };
    splash(660, SURFACE_Y, 34, 1.05);
  } else if (SHOT === 'dusk') {
    state.spot = 'deep';
    state.time = 'dusk';
    state.owned.lucky = true;
    makeAmbient();
    state.phase = 'fighting';
    state.holding = true;
    state.fight = {
      species: speciesById('koi'), kg: 3.1, size: 195, dist: 452,
      x: 620, y: SURFACE_Y + 52, tension: 47, strength: 1.3, surgeT: 0, nextSurge: 9,
    };
    splash(620, SURFACE_Y, 38, 1.15);
  } else if (SHOT === 'shop') {
    state.spot = 'dock';
    state.time = 'noon';
    state.coins = 264;
    state.bait = 'worm';
    state.owned = { spinner: true };
    state.collection = { perch: 3, sunfish: 2, trout: 1, bass: 2, catfish: 1 };
    makeAmbient();
    state.phase = 'idle';
    state.aimX = 620;
    toast('Gear changes your cast — spinner for pike!');
    state.toastT = 99;
  }
}

if (SHOT) setupShot();
else {
  makeAmbient();
  toast('Click the water to cast — watch the fish below!');
}
requestAnimationFrame(frame);
