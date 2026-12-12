// Synthesised sound: no audio files, just oscillators shaped into drips,
// chimes, creaks and a low drowned pad. Starts on the first real input so
// the browser never blocks it, and stays silent in screenshot modes.

let ctx = null;
let master = null;
let padNodes = null;

export function startAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return;
  }
  const AudioCtor = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtor) return;
  ctx = new AudioCtor();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startAmbientPad();
}

function tone({ freq, end, type = 'sine', dur = 0.2, gain = 0.15, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (end) osc.frequency.exponentialRampToValueAtTime(Math.max(20, end), t0 + dur);
  amp.gain.setValueAtTime(0, t0);
  amp.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.15, gain = 0.1, freq = 800, delay = 0 }) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = freq;
  const amp = ctx.createGain();
  amp.gain.value = gain;
  source.connect(filter).connect(amp).connect(master);
  source.start(t0);
}

// Two detuned low oscillators through a slow filter: the sound of a large
// wet room that does not care about you.
function startAmbientPad() {
  const gain = ctx.createGain();
  gain.gain.value = 0.035;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  for (const freq of [55, 82.4, 110.3]) {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.value = freq;
    osc.connect(filter);
    osc.start();
  }
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.value = 0.07;
  lfoGain.gain.value = 140;
  lfo.connect(lfoGain).connect(filter.frequency);
  lfo.start();
  filter.connect(gain).connect(master);
  padNodes = { gain };
}

export const sfx = {
  step() { noiseBurst({ dur: 0.05, gain: 0.03, freq: 300 + Math.random() * 160 }); },
  bump() { tone({ freq: 90, end: 55, type: 'triangle', dur: 0.09, gain: 0.08 }); },
  gem() {
    tone({ freq: 1318, dur: 0.22, gain: 0.10 });
    tone({ freq: 1975, dur: 0.3, gain: 0.07, delay: 0.06 });
  },
  key() {
    tone({ freq: 880, type: 'triangle', dur: 0.14, gain: 0.12 });
    tone({ freq: 1174, type: 'triangle', dur: 0.22, gain: 0.12, delay: 0.09 });
  },
  gate() {
    tone({ freq: 140, end: 70, type: 'sawtooth', dur: 0.55, gain: 0.06 });
    noiseBurst({ dur: 0.4, gain: 0.05, freq: 500 });
    tone({ freq: 523, type: 'triangle', dur: 0.3, gain: 0.08, delay: 0.35 });
  },
  locked() { tone({ freq: 196, type: 'square', dur: 0.1, gain: 0.05 }); },
  oil() { tone({ freq: 392, end: 587, type: 'sine', dur: 0.25, gain: 0.10 }); },
  spike() { noiseBurst({ dur: 0.12, gain: 0.12, freq: 2400 }); },
  wraith() {
    tone({ freq: 740, end: 185, type: 'sawtooth', dur: 0.5, gain: 0.07 });
    tone({ freq: 1108, end: 277, type: 'sine', dur: 0.5, gain: 0.06 });
  },
  drip() { tone({ freq: 900 + Math.random() * 500, end: 300, dur: 0.12, gain: 0.025 }); },
  clear() {
    [523, 659, 784, 1046].forEach((freq, i) =>
      tone({ freq, type: 'triangle', dur: 0.45, gain: 0.11, delay: i * 0.13 }));
  },
  victory() {
    [392, 523, 659, 784, 1046, 1318].forEach((freq, i) =>
      tone({ freq, type: 'triangle', dur: 0.7, gain: 0.11, delay: i * 0.16 }));
  },
};

export function setPadDepth(depthIndex) {
  if (padNodes) padNodes.gain.gain.value = 0.03 + depthIndex * 0.012;
}
