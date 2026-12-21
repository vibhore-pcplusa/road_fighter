export const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d');

// The logical canvas is 720 wide. Its height adapts to the screen's aspect ratio so tall
// phones are filled instead of letterboxed. In landscape (or on wide screens) it stays 1200
// and the whole canvas is simply scaled to fit, so the game works in every orientation.
const BASE_W = 720;
const MIN_H = 1200;
const MAX_H = 1700;

// ---- Safe area -------------------------------------------------------------------------
// On many phones (and in the installed Android app) the page is drawn *under* the status bar
// (clock / battery) and the bottom navigation bar, so anything placed there looks overlaid and
// taps land on the system UI instead of the game. We measure those bars and keep the whole game
// inside the free rectangle.
let probe = null;
function readEnvInsets() {
  if (!probe) {
    probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
  }
  const cs = getComputedStyle(probe);
  return {
    top: parseFloat(cs.paddingTop) || 0,
    right: parseFloat(cs.paddingRight) || 0,
    bottom: parseFloat(cs.paddingBottom) || 0,
    left: parseFloat(cs.paddingLeft) || 0
  };
}

function isStandaloneDisplay() {
  try {
    return ['fullscreen', 'standalone', 'minimal-ui'].some(m => window.matchMedia('(display-mode: ' + m + ')').matches) ||
      window.navigator.standalone === true;
  } catch (e) { return false; }
}

export function getSafeInsets() {
  const ins = readEnvInsets();
  const touch = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;
  // Fallback when the browser reports no insets but the page clearly covers the whole screen
  // (edge-to-edge / fullscreen / installed app on a phone): reserve room for the system bars.
  if (touch && ins.top === 0 && ins.bottom === 0) {
    const coversScreen = window.innerHeight >= screen.height - 1 || isStandaloneDisplay();
    if (coversScreen && window.innerHeight > window.innerWidth) {
      ins.top = 32;
      ins.bottom = 32;
    }
  }
  return ins;
}

// The free rectangle (CSS px) inside the system bars.
export function getAvailableArea() {
  const ins = getSafeInsets();
  const vw = window.innerWidth, vh = window.innerHeight;
  const w = Math.max(100, vw - ins.left - ins.right);
  const h = Math.max(100, vh - ins.top - ins.bottom);
  return { left: ins.left, top: ins.top, width: w, height: h, insets: ins };
}

export function computeLogicalHeight() {
  const area = getAvailableArea();
  const iw = area.width, ih = area.height;
  if (iw > 0 && ih > iw) {
    return Math.round(Math.min(MAX_H, Math.max(MIN_H, BASE_W * ih / iw)));
  }
  return MIN_H;
}

canvas.height = computeLogicalHeight();

export const W = canvas.width;
// `let` exports are live bindings: every module that imports H sees the new value after a change.
export let H = canvas.height;

export function setLogicalHeight(h) {
  canvas.height = h; // resizing a canvas clears it; the game redraws every frame
  H = h;
}

export const lanes = [W * 0.18, W * 0.5, W * 0.82];
export let roadOffset = 0;

export function setRoadOffset(value) {
  roadOffset = value;
}

export function getRoadOffset() {
  return roadOffset;
}
