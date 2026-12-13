// shop.js — the day log and the tackle shop.
// One job: turn a day of fishing into numbers the player can feel. Every
// catch lands in the day log (species, weight, value); the log totals the day;
// the shop spends the coins on gear that changes what bites next.

export const GEAR = {
  worm: { name: 'Worm Bait', desc: 'Shallow. Patient fish.', price: 0, depth: 'shallow' },
  spinner: { name: 'Spinner Lure', desc: 'Mid-depth. Flashy, bold fish.', price: 25, depth: 'mid' },
  fly: { name: 'Fly Kit', desc: 'Surface. Dawn & dusk risers.', price: 40, depth: 'surface' },
};

export const SHOP_ITEMS = [
  {
    id: 'spinner', kind: 'gear', name: 'Spinner Lure', price: 25,
    desc: 'Mid-depth lure. Bass, pike and walleye strike it.',
  },
  {
    id: 'fly', kind: 'gear', name: 'Fly Kit', price: 40,
    desc: 'Surface flies. Trout and the Golden Koi rise for these.',
  },
  {
    id: 'line', kind: 'upgrade', name: 'Stronger Line', price: 30,
    desc: 'Snaps at 125 tension instead of 100. Reel harder.',
  },
  {
    id: 'bait', kind: 'consumable', name: 'Lucky Bait x3', price: 15,
    desc: 'Next 3 bites come twice as fast.',
  },
];

/** Buy an item. Returns { ok, reason } and mutates the state in place. */
export function buyItem(state, id) {
  const item = SHOP_ITEMS.find((i) => i.id === id);
  if (!item) return { ok: false, reason: 'no such item' };
  if (item.kind === 'gear' && state.ownedGear.includes(id)) {
    return { ok: false, reason: 'already owned' };
  }
  if (item.kind === 'upgrade' && state.strongLine) {
    return { ok: false, reason: 'already owned' };
  }
  if (state.coins < item.price) return { ok: false, reason: 'not enough coins' };
  state.coins -= item.price;
  if (item.kind === 'gear') {
    state.ownedGear.push(id);
    state.gear = id;
  } else if (item.kind === 'upgrade') {
    state.strongLine = true;
  } else if (item.kind === 'consumable') {
    state.luckyBait += 3;
  }
  return { ok: true, reason: '' };
}

/** Add a catch to the day log and the running totals. */
export function logCatch(state, caught) {
  state.log.push({
    name: caught.name, weight: caught.weight, value: caught.value,
    spot: state.spot, phase: state.phase,
  });
  state.dayValue += caught.value;
  state.coins += caught.value;
  state.caughtCount += 1;
  if (!state.bestCatch || caught.value > state.bestCatch.value) {
    state.bestCatch = { ...caught };
  }
}

/** Close the day: keep coins and lifetime count, start a fresh log. */
export function endDay(state) {
  const summary = {
    day: state.day, value: state.dayValue,
    catches: state.caughtCount - state.dayStartCatches,
    best: state.bestCatch,
  };
  state.day += 1;
  state.dayValue = 0;
  state.log = [];
  state.dayStartCatches = state.caughtCount;
  state.phase = 'dawn';
  state.phaseT = 0;
  return summary;
}
