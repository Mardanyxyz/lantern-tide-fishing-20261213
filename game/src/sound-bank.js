// Every sound is synthesised with WebAudio: no files, no network.
let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function audio() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const g = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ac.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur, gain = 0.1, lowpass = 900, delay = 0) {
  if (muted) return;
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + delay;
  const len = Math.max(1, Math.floor(ac.sampleRate * dur));
  const buffer = ac.createBuffer(1, len, ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource(); src.buffer = buffer;
  const filter = ac.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowpass;
  const g = ac.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  castWhoosh() { noiseBurst(0.35, 0.06, 1600); },
  splash() { noiseBurst(0.28, 0.14, 700); tone(320, 0.18, 'sine', 0.05, 140); },
  nibble() { tone(660, 0.07, 'triangle', 0.05); },
  bite() { tone(880, 0.12, 'square', 0.06); tone(1174, 0.16, 'square', 0.06, null, 0.09); },
  hookPerfect() { tone(1046, 0.14, 'triangle', 0.12); tone(1568, 0.22, 'triangle', 0.12, null, 0.08); },
  reelClick() { tone(1900 + Math.random() * 500, 0.03, 'square', 0.02); },
  surge() { tone(196, 0.3, 'sawtooth', 0.05, 130); },
  lineSnap() { tone(1400, 0.2, 'sawtooth', 0.1, 300); noiseBurst(0.15, 0.08, 2400); },
  catchJingle(rare) {
    const notes = rare ? [523, 659, 784, 1046, 1318] : [523, 659, 784];
    notes.forEach((n, i) => tone(n, 0.28, 'triangle', 0.12, null, i * 0.11));
    noiseBurst(0.4, 0.1, 800, 0.05);
  },
  coin() { tone(1568, 0.1, 'square', 0.05); tone(2093, 0.22, 'square', 0.05, null, 0.07); },
  buy() { tone(784, 0.12, 'triangle', 0.1); tone(1046, 0.2, 'triangle', 0.1, null, 0.09); },
  denied() { tone(220, 0.18, 'square', 0.06, 174); },
  dayBell() { tone(659, 0.7, 'sine', 0.12); tone(659, 0.7, 'sine', 0.06, null, 0.45); },
};
