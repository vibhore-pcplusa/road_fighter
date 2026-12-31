import { lanes } from '../core/constants.js';
import { ui } from '../core/state.js';
import { addFloatingText } from './floatingText.js';
import { playSound } from '../audio/soundManager.js';
import { nearestLane } from './player.js';

// "NFS Race": a night-time street race against AI rivals (always rendered in 3D).
//   - 2 km, no clock: you finish 1st..6th among 5 rivals
//   - hitting traffic is a wreck, not game over: you lose most of your speed and some nitro
//   - hold NITRO for a 3 second boost, it recharges while you drive
// Rivals are "ghost" racers: they weave around traffic and around you but never collide.
export const NFS_DISTANCE = 2000;
export const NFS_PRIZES = [300, 200, 100, 50, 0, 0];    // coins for 1st..6th place
export const NITRO_SECONDS = 3;                          // a full tank lasts this long
export const NITRO_REFILL_SECONDS = 18;                  // and refills in this time
export const NITRO_SPEED_FACTOR = 1.45;
const PX_PER_METRE = 10;

const GRID = [
  { name: 'VIPER', style: 'muscle', color: 0xd32f2f, lane: 0, start: 6, f: 1.015 },    // unchanged
  { name: 'NOVA', style: 'sport', color: 0x1e63d6, lane: 2, start: 6, f: 1.188 },      // 20% faster than before (0.99)
  { name: 'GHOST', style: 'sport', color: 0x9c27b0, lane: 1, start: 18, f: 1.2875 },   // 25% faster than before (1.03)
  { name: 'RAZOR', style: 'muscle', color: 0x00bcd4, lane: 0, start: -4, f: 0.90 },    // x0.90 (10% slower than the pace); starts behind you
  { name: 'BLAZE', style: 'sport', color: 0xff6d00, lane: 2, start: 28, f: 1.15 }      // 15% faster than before (1.0)
];

export function initNFS(state) {
  state.rivals = GRID.map((g, i) => ({
    name: g.name, style: g.style, color: g.color, lane: g.lane, f: g.f,
    dist: g.start, x: lanes[g.lane], finished: false, finishAt: 0,
    nextWeave: 120 + i * 47
  }));
  state.nitro = { charge: 100, active: false };
  state.invuln = 0;
  state.shake = 0;
  state.nfsPos = 1 + state.rivals.filter((r) => r.dist > 0).length; // 5th at the start: RAZOR starts behind you
  state.nfsPrize = 0;
}

// The pace the rivals follow. Auto speed: the usual curve that rises with every 400 m level.
// Manual speed: the speed YOU have set (without nitro or wrecks), so they stay close however you drive.
function paceSpeed(state) {
  if (ui.settings.speedMode === 'manual') return Math.max(1, state.speedTarget);
  const progress = (state.distance % 400) / 400;
  return Math.min(state.maxSpeed, state.minSpeed + 1 + 2 * progress);
}

export const nfsPosition = (state) => 1 + state.rivals.filter((r) => r.dist > state.distance).length;

function pickLane(r, danger) {
  if (!danger.has(r.lane)) return r.lane;
  const order = r.lane === 1 ? [0, 2] : [1, r.lane === 0 ? 2 : 0];
  for (const l of order) if (!danger.has(l) && Math.abs(l - r.lane) <= 1) return l;
  for (const l of order) if (!danger.has(l)) return l;
  return r.lane;
}

// Called once per running frame (after the player's distance has advanced).
// Returns 'win' (any finishing place) once the player crosses the line.
export function updateNFS(state, wantNitro, canBoost) {
  state.raceElapsed++;
  if (state.invuln > 0) state.invuln--;
  if (state.shake > 0) state.shake--;

  // nitro tank
  const n = state.nitro;
  n.active = !!wantNitro && canBoost && n.charge > 0;
  if (n.active) n.charge = Math.max(0, n.charge - 100 / (NITRO_SECONDS * 60));
  else n.charge = Math.min(100, n.charge + 100 / (NITRO_REFILL_SECONDS * 60));

  // rivals
  const p = state.player;
  const pcy = p.y + p.height / 2;
  const pace = paceSpeed(state) * 6; // metres per second
  const playerLane = nearestLane(p.x);
  for (const r of state.rivals) {
    const gap = r.dist - state.distance; // > 0: ahead of the player
    // rubber band (half as strong as before): slower when far ahead, quicker when far behind
    const band = Math.max(-0.07, Math.min(0.06, -gap / 2800));
    r.dist += pace * (r.f + band) / 60;
    if (!r.finished && r.dist >= NFS_DISTANCE) { r.finished = true; r.finishAt = state.raceElapsed; }

    // lane choice: only matters while the rival is on screen
    const ry = pcy + (state.distance - r.dist) * PX_PER_METRE;
    if (ry > -260 && ry < pcy + 500) {
      const danger = new Set();
      for (const o of state.obstacles) {
        const oy = o.y + o.height / 2;
        if (oy < ry + 70 && ry - oy < 420) danger.add(o.lane);
      }
      if (Math.abs(ry - pcy) < 330) danger.add(playerLane);
      let want = pickLane(r, danger);
      if (want === r.lane && --r.nextWeave <= 0) { // now and then, change lane for show
        r.nextWeave = 200 + Math.floor(Math.random() * 260);
        const alt = r.lane === 1 ? (Math.random() < 0.5 ? 0 : 2) : 1;
        if (!danger.has(alt)) want = alt;
      }
      r.lane = want;
    }
    r.x += (lanes[r.lane] - r.x) * 0.07;
  }

  // position changes
  const pos = nfsPosition(state);
  if (pos !== state.nfsPos) {
    if (pos < state.nfsPos && state.raceCountdown <= 0) {
      addFloatingText(state, p.x, p.y - 100, 'OVERTAKE!  P' + pos, 1500, '#7CFF6B');
      playSound('overtake');
    }
    state.nfsPos = pos;
  }

  if (state.distance >= NFS_DISTANCE) {
    state.distance = NFS_DISTANCE;
    return 'win';
  }
  return null;
}

// Bump into traffic: a wreck. You keep racing, but lose speed and nitro.
export function nfsWreck(state) {
  state.speed = Math.max(0.5, state.speed * 0.3);
  state.invuln = 90;
  state.shake = 26;
  state.nitro.charge = Math.max(0, state.nitro.charge - 30);
  addFloatingText(state, state.player.x, state.player.y - 90, 'WRECKED!', 1400, '#ff5252');
  playSound('crash');
}

export function nfsFinish(state) {
  const pos = nfsPosition(state);
  state.nfsPos = pos;
  state.nfsPrize = NFS_PRIZES[Math.min(NFS_PRIZES.length - 1, pos - 1)] || 0;
  return pos;
}
