// Synthesized sound: sea wash, card paper, lantern glass, bell tolls.
// WebAudio only — no audio files, nothing fetched. Starts on first input.

let ctx = null;
let master = null;
let muted = false;
let ambienceOn = false;

export function setMuted(v) {
  muted = v;
  if (master) master.gain.value = muted ? 0 : 0.5;
}
export function isMuted() { return muted; }

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  startAmbience();
}

function tone(freq, dur, { type = 'sine', gain = 0.2, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noise(dur, { gain = 0.15, freq = 800, q = 0.7, delay = 0, type = 'bandpass' } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = type; filter.frequency.value = freq; filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// A slow wash of filtered noise, like surf under the rocks.
function startAmbience() {
  if (!ctx || ambienceOn) return;
  ambienceOn = true;
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; data[i] = last * 3.2; }
  const src = ctx.createBufferSource(); src.buffer = buffer; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain(); lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start(); lfo.start();
}

export const sfx = {
  click() { tone(660, 0.07, { type: 'triangle', gain: 0.08 }); },
  draw() { noise(0.12, { gain: 0.05, freq: 2400, q: 0.5 }); },
  play() { noise(0.16, { gain: 0.10, freq: 1400 }); tone(392, 0.14, { type: 'triangle', gain: 0.07 }); },
  attack() { noise(0.18, { gain: 0.16, freq: 900, slide: 0 }); tone(160, 0.16, { type: 'sawtooth', gain: 0.05, slide: -70 }); },
  block() { tone(220, 0.18, { type: 'triangle', gain: 0.12 }); tone(330, 0.14, { type: 'sine', gain: 0.06, delay: 0.03 }); },
  hurt() { tone(110, 0.25, { type: 'sawtooth', gain: 0.10, slide: -40 }); noise(0.15, { gain: 0.08, freq: 500 }); },
  poison() { tone(520, 0.3, { type: 'sine', gain: 0.06, slide: -260 }); },
  power() { [523, 659, 784].forEach((f, i) => tone(f, 0.35, { type: 'sine', gain: 0.07, delay: i * 0.07 })); },
  coin() { tone(1320, 0.09, { type: 'square', gain: 0.04 }); tone(1760, 0.16, { type: 'square', gain: 0.04, delay: 0.06 }); },
  bell() { tone(196, 1.6, { type: 'sine', gain: 0.16 }); tone(294, 1.2, { type: 'sine', gain: 0.07 }); tone(392, 0.8, { type: 'sine', gain: 0.04 }); },
  heal() { [440, 554, 659].forEach((f, i) => tone(f, 0.3, { type: 'sine', gain: 0.06, delay: i * 0.08 })); },
  die() { tone(300, 0.5, { type: 'triangle', gain: 0.10, slide: -220 }); noise(0.4, { gain: 0.08, freq: 350, type: 'lowpass' }); },
  turn() { tone(494, 0.12, { type: 'triangle', gain: 0.07 }); },
  victory() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.09, delay: i * 0.12 })); },
  defeat() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.6, { type: 'triangle', gain: 0.09, delay: i * 0.16 })); },
};
