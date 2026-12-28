import { loadPlayerStats, savePlayerStats } from './storage.js';
import { state } from '../core/state.js';

const DAILY_KEY = 'rf_daily_v1';

function getTodayString() {
  const d = new Date();
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
}

function getYesterdayString() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${(d.getMonth() + 1).toString().padStart(2, '0')}-${d.getDate().toString().padStart(2, '0')}`;
}

export function loadDailyData() {
  try {
    const raw = localStorage.getItem(DAILY_KEY);
    if (!raw) return createDefaultDailyData();
    const parsed = JSON.parse(raw);
    
    // Ensure all mission fields exist in case of old save format
    if (!parsed.missions) {
      parsed.missions = createDefaultMissions();
    }
    for (const m of MISSION_POOL) {
      if (!parsed.missions[m.id]) parsed.missions[m.id] = { progress: 0, claimed: false };
    }
    if (!Array.isArray(parsed.missionIds)) {
      parsed.missionIds = pickMissionIds(parsed.lastDate || getTodayString());
    }
    if (typeof parsed.rpsPlaysToday !== 'number') {
      parsed.rpsPlaysToday = 0;
    }
    if (typeof parsed.rpsBonusPlays !== 'number') {
      parsed.rpsBonusPlays = 0;
    }
    return parsed;
  } catch (e) {
    return createDefaultDailyData();
  }
}

export function saveDailyData(data) {
  try {
    localStorage.setItem(DAILY_KEY, JSON.stringify(data));
  } catch(e) {}
}

// Every mission the game can offer. Each day 3 of these are picked (see pickMissionIds).
export const MISSION_POOL = [
  { id: 'carsShot', label: 'Shoot Cars', icon: '🔫' },
  { id: 'oilDestroyed', label: 'Destroy Oil', icon: '🛢️' },
  { id: 'ammosCollected', label: 'Collect Ammo', icon: '🎯' },
  { id: 'shieldsCollected', label: 'Collect Shields', icon: '🛡️', powerup: true },
  { id: 'lasersCollected', label: 'Collect Lasers', icon: '⚡', powerup: true },
  { id: 'missilesCollected', label: 'Collect Missiles', icon: '🚀', powerup: true }
];

// Same date => same 3 missions all day (and on every device); a different mix each day.
// One power-up mission is always included so the new power-ups get used.
export function pickMissionIds(dateStr) {
  let seed = 0;
  for (const ch of dateStr) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const shuffle = (arr) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const power = shuffle(MISSION_POOL.filter(m => m.powerup));
  const basic = shuffle(MISSION_POOL.filter(m => !m.powerup));
  return shuffle([power[0], basic[0], basic[1]]).map(m => m.id);
}

export function getActiveMissions(data) {
  const ids = data.missionIds || pickMissionIds(data.lastDate || getTodayString());
  return ids.map(id => MISSION_POOL.find(m => m.id === id)).filter(Boolean);
}

function createDefaultMissions() {
  const o = {};
  for (const m of MISSION_POOL) o[m.id] = { progress: 0, claimed: false };
  return o;
}

function createDefaultDailyData() {
  return {
    lastDate: getTodayString(),
    streakDay: 1,
    loginClaimed: false,
    missions: createDefaultMissions(),
    missionIds: pickMissionIds(getTodayString()),
    rpsPlaysToday: 0,
    rpsBonusPlays: 0 // extra plays earned today by watching ads
  };
}

export function checkDailyReset() {
  const data = loadDailyData();
  const today = getTodayString();
  const yesterday = getYesterdayString();

  if (data.lastDate !== today) {
    if (data.lastDate === yesterday) {
      // Continued streak
      data.streakDay = Math.min(10, data.streakDay + 1);
    } else {
      // Missed a day
      data.streakDay = 1;
    }
    // Reset daily state
    data.lastDate = today;
    data.loginClaimed = false;
    data.missions = createDefaultMissions();
    data.missionIds = pickMissionIds(today);
    data.rpsPlaysToday = 0;
    data.rpsBonusPlays = 0;
    saveDailyData(data);
  }
  return data;
}

// Power-ups appear far less often than cars/oil/ammo, so their targets are much smaller.
export function getMissionTarget(streakDay, id) {
  const def = MISSION_POOL.find(m => m.id === id);
  return def && def.powerup ? streakDay + 2 : streakDay * 5;
}

export function getMissionReward(streakDay) {
  return 50 * streakDay;
}

export function getLoginReward(streakDay) {
  return streakDay * 100; // 100, 200, ..., 1000
}

export function claimDailyLogin() {
  const data = loadDailyData();
  if (data.loginClaimed) return false;
  
  data.loginClaimed = true;
  saveDailyData(data);
  
  // Give reward
  const reward = getLoginReward(data.streakDay);
  state.totalCoins += reward;
  savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });
  return reward;
}

export function claimDailyMission(type) {
  const data = loadDailyData();
  const target = getMissionTarget(data.streakDay, type);
  const mission = data.missions[type];
  
  if (!mission || mission.claimed || mission.progress < target) {
    return false;
  }
  
  mission.claimed = true;
  saveDailyData(data);
  
  const reward = getMissionReward(data.streakDay);
  state.totalCoins += reward;
  savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });
  return reward;
}

export function incrementMissionProgress(type) {
  const data = loadDailyData();
  if (!data.missions[type]) return;
  
  const target = getMissionTarget(data.streakDay, type);
  if (data.missions[type].progress < target) {
    data.missions[type].progress++;
    saveDailyData(data);
  }
}

// 5 free plays a day, plus one extra play for every ad watched (no limit on ads).
export const RPS_FREE_PLAYS = 5;

function rpsCap(data) {
  return RPS_FREE_PLAYS + (data.rpsBonusPlays || 0);
}

export function canPlayRPS() {
  const data = loadDailyData();
  return data.rpsPlaysToday < rpsCap(data);
}

export function getRPSPlays() {
  const data = loadDailyData();
  return data.rpsPlaysToday;
}

export function getRPSPlaysLeft() {
  const data = loadDailyData();
  return Math.max(0, rpsCap(data) - data.rpsPlaysToday);
}

export function incrementRPSPlays() {
  const data = loadDailyData();
  if (data.rpsPlaysToday < rpsCap(data)) {
    data.rpsPlaysToday++;
    saveDailyData(data);
  }
}

// Called after an ad has been watched.
export function addRPSBonusPlay() {
  const data = loadDailyData();
  data.rpsBonusPlays = (data.rpsBonusPlays || 0) + 1;
  saveDailyData(data);
}
