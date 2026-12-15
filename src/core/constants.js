export const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d');

// The logical canvas is 720 wide. Its height adapts to the screen's aspect ratio so tall
// phones are filled instead of letterboxed. In landscape (or on wide screens) it stays 1200
// and the whole canvas is simply scaled to fit, so the game works in every orientation.
const BASE_W = 720;
const MIN_H = 1200;
const MAX_H = 1700;

export function computeLogicalHeight() {
  const iw = window.innerWidth, ih = window.innerHeight;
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
