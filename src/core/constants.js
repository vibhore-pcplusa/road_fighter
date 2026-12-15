export const canvas = document.getElementById('game');
export const ctx = canvas.getContext('2d');

// Adapt the logical canvas height to the device's aspect ratio so tall phones
// (e.g. 9:19.5) are filled instead of letterboxed. Width stays 720.
const BASE_W = 720;
const MIN_H = 1200;
const MAX_H = 1700;
if (window.innerWidth > 0 && window.innerHeight > window.innerWidth) {
  canvas.height = Math.round(Math.min(MAX_H, Math.max(MIN_H, BASE_W * window.innerHeight / window.innerWidth)));
}

export const W = canvas.width;
export const H = canvas.height;

export const lanes = [W * 0.18, W * 0.5, W * 0.82];
export let roadOffset = 0;

export function setRoadOffset(value) {
  roadOffset = value;
}

export function getRoadOffset() {
  return roadOffset;
}
