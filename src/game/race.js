import { lanes, H } from '../core/constants.js';
import { addFloatingText } from './floatingText.js';
import { playSound } from '../audio/soundManager.js';
import { destroyObstacle } from './powerups.js';
import { COUNTDOWN_FRAMES, COUNTDOWN_GO, COUNTDOWN_NUM_FRAMES } from './raceConfig.js';

// "Single Race" mode: drive 2 km before a 70 second countdown reaches zero.
// Halfway (500 m) Superman flies up the left side of the road from behind your car and
// earns you a +500 bonus as he passes. A 3-2-1-GO countdown holds the car on the start line.
// Distance is in metres (the game adds speed * 0.1 per frame = 10 canvas pixels per metre).
export const RACE_DISTANCE = 2000;
export const RACE_SECONDS = 70;
export const SUPERMAN_AT = [500, 1500]; // Superman flies by at these distances (m)
export const SUPERMAN_BONUS_SECONDS = 5;
export const SUPERMAN_BONUS = 500;
const SUPERMAN_SPEED = 5.3; // canvas px per frame (a third of the original 16)
export { COUNTDOWN_FRAMES, COUNTDOWN_GO, COUNTDOWN_NUM_FRAMES };
export const PX_PER_METRE = 10;
const FPS = 60;

// 'race' = Single Race (2D), 'race3d' = Single Race (3D): identical rules, different renderer
export const isRace = (state) => state.difficultyMode === 'race' || state.difficultyMode === 'race3d';
export const is3D = (state) => state.difficultyMode === 'race3d';

export function resetRace(state) {
  state.raceFramesLeft = RACE_SECONDS * FPS;
  state.raceElapsed = 0;
  state.raceResult = null; // null while racing, then 'win' | 'timeup' | 'crash'
  state.raceBonus = 0;
  state.superBonus = 0;
  state.raceCountdown = isRace(state) ? COUNTDOWN_FRAMES : 0;
  state.superman = null;
  state.supermanSpawned = 0; // how many Supermen have appeared so far
}

// Called once per running frame (after distance has been advanced).
// Returns 'win' or 'timeup' when the race has just ended, otherwise null.
export function updateRace(state, collides) {
  state.raceElapsed++;
  state.raceFramesLeft--;

  // Superman appears once, at the halfway mark: he starts below the screen, behind the car,
  // in the left lane. Each flyby gives +500 points and +5 seconds.
  if (state.supermanSpawned < SUPERMAN_AT.length && state.distance >= SUPERMAN_AT[state.supermanSpawned]) {
    state.supermanSpawned++;
    state.superman = { x: lanes[0], y: H + 140, age: 0, passed: false };
    playSound('superman');
  }

  const sm = state.superman;
  if (sm) {
    sm.age++;
    sm.y -= SUPERMAN_SPEED;
    // like the laser, he wipes out anything in his path
    for (let j = state.obstacles.length - 1; j >= 0; j--) {
      const o = state.obstacles[j];
      if (Math.abs(o.x - sm.x) < o.width / 2 + 45 && o.y < sm.y + 50 && o.y + o.height > sm.y - 50) {
        destroyObstacle(state, j, 0, true);
      }
    }
    // the moment he draws level with the car: bonus
    const p = state.player;
    if (!sm.passed && sm.y <= p.y + p.height / 2) {
      sm.passed = true;
      state.superBonus += SUPERMAN_BONUS;
      state.raceFramesLeft += SUPERMAN_BONUS_SECONDS * FPS;
      addFloatingText(state, sm.x + 60, sm.y - 40, '+' + SUPERMAN_BONUS + ' BONUS!', 2400, '#ffe066');
      addFloatingText(state, sm.x + 60, sm.y + 10, '+' + SUPERMAN_BONUS_SECONDS + 's TIME', 2400, '#7CFF6B');
      playSound('claim');
    }
    if (sm.y < -160) state.superman = null;
  }

  if (state.distance >= RACE_DISTANCE) {
    state.distance = RACE_DISTANCE;
    return 'win';
  }
  if (state.raceFramesLeft <= 0) {
    state.raceFramesLeft = 0;
    return 'timeup';
  }
  return null;
}

export const raceSecondsLeft = (state) => Math.max(0, state.raceFramesLeft) / FPS;
export const raceSecondsUsed = (state) => state.raceElapsed / FPS;
