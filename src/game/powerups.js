import { lanes, H } from '../core/constants.js';
import { addFloatingText } from './floatingText.js';
import { incrementMissionProgress } from '../utils/dailyTracker.js';
import { playSound } from '../audio/soundManager.js';
import { COUNTDOWN_GO } from './raceConfig.js';

// Super powers found on the road as lettered circles:
//   S = shield   : 3 seconds of immunity (+1s per shield upgrade, max 8s); ramming cars destroys them
//   L = laser    : a line sweeps up the road and wipes out everything it touches
//   M = missile  : collected into an inventory; fire from the missile button, it flies straight
//                  and destroys everything in its path
// Time is counted in game frames (60 per second), like the rest of the game.
export const SHIELD_BASE_SECONDS = 3;
export const SHIELD_MAX_LEVEL = 5;
export const SHIELD_UPGRADE_COST = 5000;
export const shieldSeconds = (state) => SHIELD_BASE_SECONDS + Math.min(SHIELD_MAX_LEVEL, state.shieldLevel || 0);
export const MAX_MISSILES = 5;
const LASER_SPEED = 7.5; // +50% faster sweep up the screen
const MISSILE_COOLDOWN = 20;

export function resetPowerups(state) {
  state.powerups = [];
  state.shieldFrames = 0;
  state.laser = null;
  state.missiles = 0;
  state.missileShots = [];
  state.bursts = [];
  state.nextPowerupDistance = 120;
  state.lastMissileFrame = -999;
}

function addBurst(state, x, y, big) {
  state.bursts.push({ x, y, age: 0, max: big ? 30 : 22 });
}

// Remove an obstacle with an explosion and a flash message showing the bonus at the spot.
export function destroyObstacle(state, index, bonus, big) {
  const o = state.obstacles[index];
  if (!o) return;
  const cx = o.x, cy = o.y + o.height / 2;
  incrementMissionProgress(o.type === 'car' ? 'carsShot' : 'oilDestroyed');
  addBurst(state, cx, cy, big);
  if (bonus > 0) {
    state.scoreFromCoins = (state.scoreFromCoins || 0) + bonus;
    addFloatingText(state, cx, cy, 'BONUS +' + bonus, 1400, '#7CFF6B');
  }
  state.obstacles.splice(index, 1);
  if (!state.obstaclePool) state.obstaclePool = [];
  state.obstaclePool.push(o);
}

export function spawnPowerup(state) {
  const lane = Math.floor(Math.random() * 3);
  // laser pickups are 30% rarer (weight 0.30 -> 0.21); shield/missile weights unchanged
  const wShield = 0.35, wLaser = 0.30 * 0.7, wMissile = 0.35;
  const r = Math.random() * (wShield + wLaser + wMissile);
  let type = r < wShield ? 'shield' : r < wShield + wLaser ? 'laser' : 'missile';
  if (state.difficultyMode === 'nfs') type = 'shield'; // NFS Race: only the shield pickup, no weapons
  state.powerups.push({ lane, x: lanes[lane], y: -60, r: 46, type });
}

export function launchMissile(state) {
  if (state.difficultyMode === 'nfs') return; // no missiles in NFS Race
  if (state.raceCountdown > COUNTDOWN_GO) return; // still on the start line
  if (!state.running || state.paused || !state.player.alive) return;
  if (state.missiles <= 0) return;
  if (state.frames - state.lastMissileFrame < MISSILE_COOLDOWN) return;
  state.lastMissileFrame = state.frames;
  state.missiles--;
  state.missileShots.push({ x: state.player.x, y: state.player.y, speed: 4 });
  playSound('shoot');
}

function collect(state, pu) {
  const p = state.player;
  incrementMissionProgress(pu.type === 'shield' ? 'shieldsCollected' : pu.type === 'laser' ? 'lasersCollected' : 'missilesCollected');
  if (pu.type === 'shield') {
    const secs = shieldSeconds(state);
    state.shieldFrames = secs * 60;
    addFloatingText(state, pu.x, pu.y, 'SHIELD ' + secs + 's', 1600, '#4fc3f7');
  } else if (pu.type === 'laser') {
    state.laser = { y: p.y };
    addFloatingText(state, pu.x, pu.y, 'LASER!', 1600, '#ff8a50');
  } else {
    state.missiles = Math.min(MAX_MISSILES, state.missiles + 1);
    addFloatingText(state, pu.x, pu.y, 'MISSILE +1', 1600, '#81c784');
  }
  playSound(pu.type); // shield / laser / missile pickup sounds
}

export function updatePowerupSystems(state) {
  const p = state.player;

  // spawn
  if (state.distance >= state.nextPowerupDistance) {
    spawnPowerup(state);
    state.nextPowerupDistance = state.distance + 150 + Math.random() * 150;
  }

  // pickups drift down with the road and are collected on contact
  const pcy = p.y + p.height / 2;
  for (let i = state.powerups.length - 1; i >= 0; i--) {
    const pu = state.powerups[i];
    pu.y += state.speed;
    if (pu.y > H + 60) { state.powerups.splice(i, 1); continue; }
    if (Math.abs(pu.x - p.x) < pu.r + p.width * 0.4 && Math.abs(pu.y - pcy) < pu.r + p.height * 0.5) {
      collect(state, pu);
      state.powerups.splice(i, 1);
    }
  }

  if (state.shieldFrames > 0) state.shieldFrames--;

  // laser: a horizontal line moving slowly up the road, destroying everything it crosses
  if (state.laser) {
    state.laser.y -= LASER_SPEED;
    const ly = state.laser.y;
    for (let j = state.obstacles.length - 1; j >= 0; j--) {
      const o = state.obstacles[j];
      if (o.y < ly + 22 && o.y + o.height > ly - 22) destroyObstacle(state, j, o.type === 'car' ? 50 : 10, true);
    }
    if (ly < -30) state.laser = null;
  }

  // missiles: slow start, speeding up, straight line, destroy everything in the way
  for (let i = state.missileShots.length - 1; i >= 0; i--) {
    const m = state.missileShots[i];
    m.speed = Math.min(10, m.speed + 0.12);
    m.y -= m.speed;
    for (let j = state.obstacles.length - 1; j >= 0; j--) {
      const o = state.obstacles[j];
      if (Math.abs(o.x - m.x) < o.width / 2 + 24 && m.y > o.y - 24 && m.y < o.y + o.height + 24) {
        destroyObstacle(state, j, o.type === 'car' ? 50 : 10, true);
      }
    }
    if (m.y < -80) state.missileShots.splice(i, 1);
  }

  for (let i = state.bursts.length - 1; i >= 0; i--) {
    if (++state.bursts[i].age > state.bursts[i].max) state.bursts.splice(i, 1);
  }
}
