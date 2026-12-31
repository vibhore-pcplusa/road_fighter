// Dynamic max bullets calculated via state.gunLevel * 10

export const state = {
  running: false,
  paused: false,
  score: 0,
  distance: 0,
  lastAmmoDistance: 0,
  level: 1,
  speed: 3,
  speedTarget: 3,
  spawnTimer: 0,
  spawnInterval: 90,
  obstacles: [],
  bullets: [],
  ammos: [],
  bulletsRemaining: 10,
  coins: [],
  floatingTexts: [],
  trees: [],
  obstaclePool: [],
  bulletPool: [],
  coinPool: [],
  ammoPool: [],
  treePool: [],
  textPool: [],
  player: null,
  nightMode: 0,
  difficultyMode: 'easy',
  frames: 0,
  minSpeed: 2,
  maxSpeed: 12,
  explosion: null,
  leaders: [],
  scoreFromCoins: 0,
  totalCoins: 0,
  unlockedCars: ['mycar'],
  selectedCar: 'mycar',
  unlockedDrivers: [],
  selectedDriver: null,
  gunLevel: 1,
  shieldLevel: 0, // 0..5 upgrades; each adds 1s to the shield (3s base)
  lastRuns: [],
  // single race mode (see game/race.js)
  raceFramesLeft: 0,
  raceElapsed: 0,
  raceResult: null,
  raceBonus: 0,
  superBonus: 0,
  raceCountdown: 0,
  superman: null,
  supermanSpawned: false,
  // super powers (see game/powerups.js)
  powerups: [],
  shieldFrames: 0,
  laser: null,
  missiles: 0,
  missileShots: [],
  bursts: [],
  nextPowerupDistance: 120,
  lastMissileFrame: -999
};

export const ui = {
  pauseLabel: 'Pause',
  panels: { save: false, leaders: false, controls: false, stats: false, shop: false, daily: false, settings: false },
  // speedMode: 'auto' (system controls speed) | 'manual' (accelerator + brake)
  // steerMode: 'lane' (snap lane to lane) | 'free' (move pixel by pixel while held) | 'tilt' (tilt the phone)
  settings: { speedMode: 'auto', steerMode: 'lane' },
  shopTab: 'cars',
  toast: null,
  touchVisible: false,
  saveMessage: '',
  inputActive: false,
  hiddenInput: null,
  rpsOpen: false,
  quickMenuOpen: false,
  showHighScorePrompt: false,
  highScoreChecked: false,
  cursorVisible: true,
  lastCursorToggle: Date.now(),
  activeControls: { up: false, down: false, left: false, right: false },
  activePointers: {},
  holdFrames: 0,
  lastShotFrame: -Infinity,
  startLabel: 'Running',
  saveName: '',
  _controlPos: null,
  _resumeBtn: null,
  statsScrollY: 0
};

export const gameConfig = {
  MIN_REVERSE_SPEED: 0,
  GUN_COOLDOWN_FRAMES: 15,
  COIN_COLORS: {
    500: '#FFD700',
    200: '#FF6B6B',
    100: '#4ECDC4',
    50: '#9D84B7'
  }
};
