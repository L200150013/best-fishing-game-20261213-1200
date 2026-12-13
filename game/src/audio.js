// audio.js — every sound is synthesized, no audio files.
// One job: small WebAudio sketches — a cast whoosh, a plip, a bite alarm, reel
// clicks, a splash and a coin arpeggio. The context is created lazily on the
// first user gesture, so nothing plays (or errors) before the player acts.

let actx = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ctx() {
  if (typeof window === 'undefined') return null;
  if (!actx) {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      actx = new AC();
    } catch {
      return null;
    }
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  gain.gain.setValueAtTime(0, t0);
  gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noise(dur, vol = 0.15, filterFreq = 1200, delay = 0) {
  if (muted) return;
  const ac = ctx();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = filterFreq;
  const gain = ac.createGain();
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(gain).connect(ac.destination);
  src.start(t0);
}

export const Sfx = {
  cast() { noise(0.28, 0.10, 2400); tone(320, 0.22, 'sine', 0.05, 640); },
  plip() { tone(520, 0.1, 'sine', 0.10, 260); noise(0.08, 0.06, 900); },
  bite() { tone(880, 0.12, 'square', 0.09); tone(1174, 0.16, 'square', 0.09, null, 0.11); },
  hook() { tone(220, 0.08, 'triangle', 0.12, 440); },
  reelTick() { tone(1400 + Math.random() * 500, 0.03, 'square', 0.035); },
  splash() { noise(0.45, 0.2, 800); tone(180, 0.3, 'sine', 0.08, 60); },
  jump() { noise(0.3, 0.14, 1400); },
  snap() { noise(0.18, 0.2, 3000); tone(140, 0.25, 'sawtooth', 0.1, 50); },
  escape() { tone(392, 0.25, 'sine', 0.08, 196); },
  coin() {
    tone(988, 0.1, 'triangle', 0.1);
    tone(1319, 0.12, 'triangle', 0.1, null, 0.09);
    tone(1568, 0.2, 'triangle', 0.1, null, 0.18);
  },
  buy() { tone(659, 0.1, 'triangle', 0.1); tone(988, 0.18, 'triangle', 0.1, null, 0.08); },
  denied() { tone(220, 0.18, 'square', 0.07, 160); },
};
