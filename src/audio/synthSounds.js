// Small built-in sound effects made with the Web Audio API: no files to download, so nothing
// slows loading. Used for Rock Paper Scissors, power-up pickups and reward claims.
let actx = null;
function ac() {
  if (!actx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    actx = new AC();
  }
  if (actx.state === 'suspended') actx.resume().catch(() => {});
  return actx;
}

export function audioContext() { return ac(); }

// One note: frequency (or [from,to] glide), start offset, length, wave shape, volume.
function tone(c, freq, at, dur, type = 'sine', vol = 0.25) {
  const t0 = c.currentTime + at;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  if (Array.isArray(freq)) {
    o.frequency.setValueAtTime(freq[0], t0);
    o.frequency.exponentialRampToValueAtTime(Math.max(1, freq[1]), t0 + dur);
  } else {
    o.frequency.setValueAtTime(freq, t0);
  }
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.05);
}

function noise(c, at, dur, vol = 0.15, from = 1800, to = 300) {
  const t0 = c.currentTime + at;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.setValueAtTime(from, t0);
  f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(f).connect(g).connect(c.destination);
  src.start(t0);
}

const NOTE = { C5: 523.25, D5: 587.33, E5: 659.25, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G4: 392, E4: 329.63, C4: 261.63 };

const SOUNDS = {
  // Rock Paper Scissors
  rpsSelect: (c) => { tone(c, 660, 0, 0.08, 'triangle', 0.22); tone(c, 880, 0.06, 0.1, 'triangle', 0.22); },
  rpsBet:    (c) => { tone(c, 1568, 0, 0.09, 'square', 0.12); tone(c, 2093, 0.07, 0.18, 'square', 0.12); },
  rpsShake:  (c) => { for (let i = 0; i < 4; i++) { tone(c, i % 2 ? 180 : 140, i * 0.3, 0.12, 'triangle', 0.3); noise(c, i * 0.3, 0.14, 0.12, 900, 200); } },
  rpsReveal: (c) => { noise(c, 0, 0.35, 0.18, 400, 2600); tone(c, [300, 900], 0, 0.3, 'sawtooth', 0.08); },
  rpsWin:    (c) => { [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) => tone(c, f, i * 0.11, 0.3, 'triangle', 0.26)); tone(c, NOTE.C6, 0.6, 0.6, 'sine', 0.2); },
  rpsLose:   (c) => { [NOTE.G4, NOTE.E4, NOTE.C4].forEach((f, i) => tone(c, f, i * 0.2, 0.34, 'sawtooth', 0.14)); tone(c, [200, 70], 0.62, 0.6, 'sawtooth', 0.14); },
  rpsDraw:   (c) => { tone(c, NOTE.E5, 0, 0.18, 'square', 0.12); tone(c, NOTE.E5, 0.22, 0.18, 'square', 0.12); },
  // Single race finish fanfare
  raceWin:   (c) => { [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6].forEach((f, i) => tone(c, f, i * 0.14, 0.3, 'triangle', 0.26)); [NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) => tone(c, f, 0.62 + i * 0.12, 0.5, 'square', 0.13)); },
  // Single race: countdown beeps, GO, and Superman's flyby (rising whoosh + heroic fanfare)
  raceBeep:  (c) => { tone(c, 440, 0, 0.2, 'square', 0.16); },
  raceGo:    (c) => { tone(c, 880, 0, 0.45, 'square', 0.18); tone(c, 1318.5, 0.04, 0.45, 'triangle', 0.18); },
  superman:  (c) => { noise(c, 0, 0.9, 0.2, 300, 3200); tone(c, [150, 900], 0, 0.8, 'sawtooth', 0.1);
                      [NOTE.G4, NOTE.C5, NOTE.G5].forEach((f, i) => tone(c, f, 0.12 + i * 0.16, 0.5, 'sawtooth', 0.12)); tone(c, NOTE.C6, 0.62, 0.7, 'triangle', 0.18); },
  // heard as Superman draws level with the car: doppler whoosh + heroic rising fanfare + sparkle
  supermanPass: (c) => { noise(c, 0, 1.3, 0.22, 2600, 250); tone(c, [700, 180], 0, 1.2, 'sawtooth', 0.09);
                      [NOTE.C5, NOTE.E5, NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) => tone(c, f, 0.05 + i * 0.11, 0.55, 'square', 0.1));
                      [1568, 2093, 2637].forEach((f, i) => tone(c, f, 0.6 + i * 0.1, 0.4, 'triangle', 0.12)); },
  nitro:     (c) => { noise(c, 0, 0.7, 0.24, 400, 4200); tone(c, [200, 1100], 0, 0.6, 'sawtooth', 0.12); },
  overtake:  (c) => { tone(c, NOTE.G5, 0, 0.12, 'square', 0.12); tone(c, NOTE.C6, 0.08, 0.2, 'square', 0.12); },
  // Rewards / pickups
  coin:      (c) => { tone(c, 988, 0, 0.09, 'square', 0.14); tone(c, 1319, 0.08, 0.3, 'square', 0.14); },
  claim:     (c) => { [NOTE.G5, NOTE.C6, NOTE.E6].forEach((f, i) => tone(c, f, i * 0.09, 0.22, 'triangle', 0.24)); },
  shield:    (c) => { tone(c, [300, 900], 0, 0.35, 'sine', 0.26); tone(c, [450, 1350], 0.05, 0.35, 'sine', 0.14); },
  laser:     (c) => { tone(c, [1800, 200], 0, 0.4, 'sawtooth', 0.15); tone(c, [900, 100], 0.02, 0.4, 'square', 0.08); },
  missile:   (c) => { noise(c, 0, 0.5, 0.22, 500, 100); tone(c, [120, 400], 0, 0.45, 'sawtooth', 0.12); }
};

export function hasSynthSound(name) { return !!SOUNDS[name]; }

export function playSynth(name) {
  const fn = SOUNDS[name];
  if (!fn) return;
  try {
    const c = ac();
    if (c) fn(c);
  } catch (e) {}
}
