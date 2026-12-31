// Tilt steering: tilt the phone left / right to steer (like FREE mode, but without touching the screen).
// Reads the device orientation sensor. Readings are relative to the phone's angle when the run starts,
// so it works however the player is holding the phone.
let listening = false;
let supported = false;      // true once a real sensor reading has arrived
let raw = 0;                // latest left/right tilt in degrees (screen-corrected)
let base = null;            // neutral angle captured at the start of a run
let sample = 0;

function angleOffset() {
  const a = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
  return ((a % 360) + 360) % 360;
}

function onOrientation(e) {
  if (e.gamma == null && e.beta == null) return;
  supported = true;
  // portrait (0 / 180): left-right tilt is gamma; landscape (90 / 270): it is beta
  const a = angleOffset();
  let t;
  if (a === 90) t = -(e.beta || 0);
  else if (a === 270) t = (e.beta || 0);
  else if (a === 180) t = -(e.gamma || 0);
  else t = (e.gamma || 0);
  raw = t;
  sample++;
  if (base === null) base = raw;
}

// Must be called from a user tap (iOS asks for motion permission there). Resolves true if tilt can work.
export async function startTilt() {
  try {
    const D = window.DeviceOrientationEvent;
    if (D && typeof D.requestPermission === 'function') {
      const res = await D.requestPermission();
      if (res !== 'granted') return false;
    }
  } catch (e) { return false; }
  if (!listening) {
    window.addEventListener('deviceorientation', onOrientation);
    listening = true;
  }
  const before = sample;
  await new Promise((r) => setTimeout(r, 1200)); // wait for the first sensor reading
  return supported || sample > before;
}

export function stopTilt() {
  if (listening) window.removeEventListener('deviceorientation', onOrientation);
  listening = false;
}

// Call when a run starts: the current angle becomes "straight ahead".
export function recalibrateTilt() { base = supported ? raw : null; }

const DEAD_ZONE = 4;   // degrees ignored around neutral
const FULL_TILT = 24;  // degrees for full steering speed

// -1 (full left) .. +1 (full right)
export function tiltAmount() {
  if (!listening || !supported) return 0;
  if (base === null) base = raw;
  const d = raw - base;
  const m = Math.abs(d);
  if (m <= DEAD_ZONE) return 0;
  return Math.sign(d) * Math.min(1, (m - DEAD_ZONE) / (FULL_TILT - DEAD_ZONE));
}
