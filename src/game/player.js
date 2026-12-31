import { lanes, H, W } from '../core/constants.js';
import { ui } from '../core/state.js';

// 'lane' snaps lane to lane; 'free' (hold buttons) and 'tilt' (tilt the phone) steer pixel by pixel
export const isFreeSteer = () => ui.settings.steerMode !== 'lane';

export function createPlayer() {
  return {
    lane: 1,
    x: lanes[1],
    y: H - 450,
    width: 88,
    height: 120,
    targetX: lanes[1],
    speedX: 8,
    color: "#00cc66",
    alive: true
  };
}

export function moveLeft(state, playSound) {
  if (isFreeSteer()) return;
  if (!state.running || state.paused || state.gameOver) return;
  // if (playSound) playSound("move", 0.5); // steering sound disabled for now (annoying)
  const p = state.player;
  p.lane = Math.max(0, p.lane - 1);
  p.targetX = lanes[p.lane];
}

export function moveRight(state, playSound) {
  if (isFreeSteer()) return;
  if (!state.running || state.paused || state.gameOver) return;
  // if (playSound) playSound("move", 0.5); // steering sound disabled for now (annoying)
  const p = state.player;
  p.lane = Math.min(2, p.lane + 1);
  p.targetX = lanes[p.lane];
}

export function updatePlayerPosition(player) {
  player.x += (player.targetX - player.x) * 0.25;
  if (isFreeSteer()) player.lane = nearestLane(player.x);
}

// Free steering: nudge the car sideways a few pixels per frame (called every frame while a
// left/right control is held). Kept inside the road; `lane` follows the nearest lane.
const FREE_STEP = 9;
export function steerFree(state, dir) {
  if (!state.running || state.paused || state.gameOver) return;
  const p = state.player;
  const minX = W * 0.05 + p.width / 2 + 4;
  const maxX = W * 0.95 - p.width / 2 - 4;
  // dir is -1 / +1 for buttons, or a fraction (-1..1) when steering by tilt
  p.targetX = Math.max(minX, Math.min(maxX, p.targetX + dir * FREE_STEP));
}

export function nearestLane(x) {
  let best = 0;
  for (let i = 1; i < lanes.length; i++) {
    if (Math.abs(lanes[i] - x) < Math.abs(lanes[best] - x)) best = i;
  }
  return best;
}
