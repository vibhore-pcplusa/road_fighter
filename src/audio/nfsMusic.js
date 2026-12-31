// NFS Race soundtrack: a driving synthwave / electro loop made live with the Web Audio API
// (no audio file to download, no licensing). 126 BPM in A minor: four-on-the-floor kick, claps,
// off-beat hats, a pulsing bass, an echoing arpeggio and a warm pad over Am - F - C - G.
import { audioContext } from './synthSounds.js';

const BPM = 126;
const STEP = 60 / BPM / 4;            // one 16th note, in seconds
const CHORDS = [                      // [bass root, chord tones for pad + arpeggio]
  { root: 110.0, tones: [220.0, 261.63, 329.63, 440.0] },   // Am
  { root: 87.31, tones: [174.61, 220.0, 261.63, 349.23] },  // F
  { root: 130.81, tones: [261.63, 329.63, 392.0, 523.25] }, // C
  { root: 98.0, tones: [196.0, 246.94, 293.66, 392.0] }     // G
];
const ARP = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 3, 2]; // chord-tone order for each 16th

function env(g, t0, attack, dur, vol) {
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

let noiseBuf = null;
function noiseBuffer(c) {
  if (noiseBuf && noiseBuf.sampleRate === c.sampleRate) return noiseBuf;
  const len = c.sampleRate; // 1 second of white noise, reused for every hat / clap
  noiseBuf = c.createBuffer(1, len, c.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function kick(c, out, t) {
  const o = c.createOscillator(), g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(160, t);
  o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
  env(g, t, 0.004, 0.26, 0.95);
  o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
}

function clap(c, out, t) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuffer(c);
  f.type = 'bandpass'; f.frequency.value = 1900; f.Q.value = 0.9;
  env(g, t, 0.004, 0.2, 0.42);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, 0.25);
}

function hat(c, out, t, vol, len) {
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = noiseBuffer(c);
  f.type = 'highpass'; f.frequency.value = 7000;
  env(g, t, 0.002, len, vol);
  s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.5, len + 0.02);
}

function bass(c, out, t, freq, dur, vol) {
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(freq, t);
  f.type = 'lowpass'; f.Q.value = 4;
  f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(220, t + dur);
  env(g, t, 0.006, dur, vol);
  o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + dur + 0.05);
}

function lead(c, out, t, freq, vol) {
  const o = c.createOscillator(), f = c.createBiquadFilter(), g = c.createGain();
  o.type = 'sawtooth'; o.frequency.setValueAtTime(freq * 2, t);
  f.type = 'lowpass'; f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(900, t + STEP * 1.6);
  env(g, t, 0.004, STEP * 1.7, vol);
  o.connect(f).connect(g).connect(out); o.start(t); o.stop(t + STEP * 2);
}

function pad(c, out, t, tones, dur, vol) {
  const g = c.createGain(), f = c.createBiquadFilter();
  f.type = 'lowpass'; f.frequency.value = 1300;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol, t + 0.5);
  g.gain.setValueAtTime(vol, t + dur - 0.5);
  g.gain.linearRampToValueAtTime(0.0001, t + dur);
  f.connect(g); g.connect(out);
  for (const fr of tones) for (const det of [-7, 7]) {
    const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = fr; o.detune.value = det;
    o.connect(f); o.start(t); o.stop(t + dur + 0.05);
  }
}

// Schedules step number `n` (0-based, counted in 16ths from the start) at time `t`.
function scheduleStep(c, mix, echo, n, t) {
  const s = n % 16, bar = Math.floor(n / 16) % 4;
  const ch = CHORDS[bar];
  if (s % 4 === 0) kick(c, mix, t);
  if (s === 4 || s === 12) clap(c, mix, t);
  if (s % 4 === 2) hat(c, mix, t, 0.2, 0.05);           // open-ish off-beat hat
  else hat(c, mix, t, s % 2 ? 0.05 : 0.09, 0.02);       // quiet 16ths
  // pulsing bass: root on every 16th except the kick, octave jump on the "and" of 2 and 4
  if (s % 4 !== 0) bass(c, mix, t, (s === 6 || s === 14) ? ch.root * 2 : ch.root, STEP * 1.1, 0.34);
  else bass(c, mix, t, ch.root, STEP * 0.9, 0.3);
  // echoing arpeggio (the second half of the loop plays it, so the first bars stay open)
  if (n >= 32 || n % 64 >= 32) lead(c, echo, t, ch.tones[ARP[s]], 0.11);
  if (s === 0) pad(c, mix, t, ch.tones, STEP * 16, 0.055);
}

function buildBus(c, dest) {
  const comp = c.createDynamicsCompressor(); comp.connect(dest);
  const mix = c.createGain(); mix.gain.value = 0.9; mix.connect(comp);
  const echo = c.createGain(); echo.gain.value = 1; echo.connect(mix);
  const delay = c.createDelay(1), fb = c.createGain();
  delay.delayTime.value = STEP * 3; fb.gain.value = 0.35;   // dotted-eighth echo
  echo.connect(delay); delay.connect(fb); fb.connect(delay); delay.connect(mix);
  return { mix, echo };
}

// Renders `steps` 16th notes into any audio context (used by the offline preview / tests).
export function scheduleNFSSteps(c, dest, startAt, steps) {
  const { mix, echo } = buildBus(c, dest);
  for (let i = 0; i < steps; i++) scheduleStep(c, mix, echo, i, startAt + i * STEP);
}

let timer = null, master = null, bus = null, nextStep = 0, nextTime = 0;

export function startNFSMusic() {
  stopNFSMusic();
  const c = audioContext();
  if (!c) return;
  master = c.createGain();
  master.gain.value = 0.55;
  master.connect(c.destination);
  bus = buildBus(c, master);
  nextStep = 0;
  nextTime = c.currentTime + 0.08;
  const pump = () => {
    // schedule a little ahead of time, step by step (the standard Web Audio look-ahead loop)
    while (nextTime < c.currentTime + 0.5) {
      scheduleStep(c, bus.mix, bus.echo, nextStep, nextTime);
      nextStep++; nextTime += STEP;
    }
  };
  pump();
  timer = setInterval(pump, 100);
}

export function stopNFSMusic() {
  if (timer) { clearInterval(timer); timer = null; }
  if (master) {
    try { master.gain.cancelScheduledValues(0); master.gain.value = 0; master.disconnect(); } catch (e) {}
    master = null;
  }
  bus = null;
}
