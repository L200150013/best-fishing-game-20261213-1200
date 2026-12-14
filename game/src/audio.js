// audio.js — every sound is synthesised with WebAudio: no audio files, no
// network. The context is created on the first user gesture, as browsers ask.

let ctx = null;
let master = null;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
}

function tone(freqFrom, freqTo, dur, type = 'sine', vol = 0.25, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, t0);
  osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, filterFreq, vol = 0.3, delay = 0) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  cast() { noise(0.35, 1800, 0.12); tone(900, 300, 0.3, 'sine', 0.05); },
  splash(big = false) { noise(big ? 0.5 : 0.28, big ? 700 : 1100, big ? 0.45 : 0.3); },
  nibble() { tone(520, 380, 0.09, 'sine', 0.12); },
  bite() { tone(880, 880, 0.12, 'square', 0.1); tone(1174, 1174, 0.18, 'square', 0.1, 0.12); noise(0.3, 900, 0.3); },
  hook() { tone(300, 720, 0.16, 'triangle', 0.25); },
  reelTick() { tone(1400, 1200, 0.03, 'square', 0.04); },
  surge() { tone(180, 90, 0.35, 'sawtooth', 0.1); noise(0.35, 500, 0.2); },
  snap() { noise(0.12, 3200, 0.4); tone(1200, 200, 0.3, 'sawtooth', 0.12); },
  escape() { tone(600, 240, 0.4, 'sine', 0.16); },
  catchJingle(rare = false) {
    const notes = rare ? [659, 784, 988, 1319, 1568] : [523, 659, 784, 1047];
    notes.forEach((f, i) => tone(f, f, 0.32, 'triangle', 0.22, i * 0.11));
  },
  coin() { tone(1568, 1568, 0.09, 'square', 0.08); tone(2093, 2093, 0.22, 'square', 0.08, 0.08); },
  buy() { tone(784, 784, 0.1, 'triangle', 0.2); tone(1047, 1047, 0.2, 'triangle', 0.2, 0.09); },
  denied() { tone(220, 180, 0.2, 'square', 0.1); },
  quest() { [587, 880, 1175].forEach((f, i) => tone(f, f, 0.3, 'triangle', 0.2, i * 0.12)); },
};
