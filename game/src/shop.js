// shop.js — tackle the coins can buy, and the rotating daily quests. Gear
// genuinely changes the cast: bait picks the depth and the species table,
// the strong line forgives a heavier hand on the reel.

export const BAITS = {
  worm: { label: 'Worm', depth: 0.78, maxCast: 0.72, blurb: 'sinks deep · catfish' },
  spinner: { label: 'Spinner', depth: 0.45, maxCast: 1.0, blurb: 'casts far · pike & bass' },
  fly: { label: 'Dry Fly', depth: 0.1, maxCast: 0.6, blurb: 'floats · trout rise' },
};

export const GEAR = [
  { id: 'spinner', name: 'Spinner Lure', price: 40, desc: 'Far casts, mid-water', kind: 'bait' },
  { id: 'fly', name: 'Dry Fly', price: 70, desc: 'Surface casts for trout', kind: 'bait' },
  { id: 'line', name: 'Strong Line', price: 60, desc: 'Tension rises 40% slower', kind: 'upgrade' },
  { id: 'lucky', name: 'Lucky Bait', price: 90, desc: 'Golden koi bite far more', kind: 'upgrade' },
];

// Each quest: text for the panel, a test against a catch, a target count and
// the coin reward. They rotate so there is always a next goal on the panel.
export const QUESTS = [
  { id: 'perch3', text: 'Catch 3 Yellow Perch', target: 3, reward: 60, test: (c) => c.species.id === 'perch' },
  { id: 'heavy', text: 'Land a fish over 2.5 kg', target: 1, reward: 80, test: (c) => c.kg > 2.5 },
  { id: 'dusk2', text: 'Catch 2 fish at dusk', target: 2, reward: 70, test: (c) => c.time === 'dusk' },
  { id: 'deep2', text: 'Catch 2 fish in deep water', target: 2, reward: 70, test: (c) => c.spot === 'deep' },
  { id: 'value', text: 'One catch worth 120+ coins', target: 1, reward: 90, test: (c) => c.value >= 120 },
  { id: 'species', text: 'Catch 3 different species', target: 3, reward: 100, distinct: true },
];
