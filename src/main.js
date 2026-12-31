import { state, ui, gameConfig } from './core/state.js';
import { canvas, ctx, W, H, lanes, getRoadOffset, setRoadOffset, computeLogicalHeight, setLogicalHeight, getAvailableArea } from './core/constants.js';
import { loadTreeImages, loadSprites, loadDeferredSprites, loadControlImages, getAllAssets, getTrees, getImages, getControlImages } from './assets/imageLoader.js';
import { playSound, stopAllActiveSounds, playBgMusic, stopBgMusic } from './audio/soundManager.js';
import { collides, rectContains } from './utils/collision.js';
import { clampSpeed, drawRoundedRect, $id, getSpeedKmh } from './utils/helpers.js';
import { loadSettings, saveSettings, loadLeadersFromStorage, saveLeadersToStorage, addLeaderEntry, loadPlayerStats, savePlayerStats, loadInventory, saveInventory } from './utils/storage.js';
import { checkDailyReset, loadDailyData, getActiveMissions, claimDailyLogin, claimDailyMission, canPlayRPS, getRPSPlays, getRPSPlaysLeft, incrementRPSPlays, addRPSBonusPlay } from './utils/dailyTracker.js';
import { getCPUChoice, playRPS, RPS_CHOICES, RPS_RESULTS } from './utils/rpsGame.js';
import { tiltAmount, startTilt, recalibrateTilt } from './game/tilt.js';
import { nfsWreck, nfsFinish, NITRO_SPEED_FACTOR } from './game/nfs.js';
import { createPlayer, moveLeft, moveRight, steerFree, nearestLane, updatePlayerPosition } from './game/player.js';
import { spawnObstacle, updateObstacles } from './game/obstacles.js';
import { spawnCoin, updateCoins } from './game/coins.js';
import { updatePowerupSystems, launchMissile, destroyObstacle, SHIELD_MAX_LEVEL, SHIELD_UPGRADE_COST } from './game/powerups.js';
import { shootBullet, updateBullets, spawnAmmo, updateAmmo } from './game/bullets.js';
import { spawnTree, updateTrees } from './game/trees.js';
import { addFloatingText, updateFloatingTexts } from './game/floatingText.js';
import { resetToIdleScreen, startGame, togglePause } from './game/gameLoop.js';
import { drawRoad, drawStartScreen, getStartButtons, getControlsSetupRect, drawHUD, drawLoadingScreen, drawSteerHint } from './ui/rendering.js';
import { drawGameOverOverlay, getNamePromptRect, drawReviveOffer, getReviveRects } from './ui/gameOverScreen.js';
import { HELP_PANEL, SETTINGS_PANEL, settingsHitTest, drawSettingsPanel, LEADERS_PANEL, drawLeadersPanel, drawControlsPanel, drawStatsPanel, drawShopPanel, drawDailyPanel, GUN_UPGRADE_COST } from './ui/panels.js';
import { isRace, is3D, isNFS, updateRace, COUNTDOWN_FRAMES, COUNTDOWN_GO, COUNTDOWN_NUM_FRAMES, RACE_DISTANCE, raceSecondsUsed, raceSecondsLeft, REVIVE_TIME_SECONDS, REVIVE_SHIELD_SECONDS } from './game/race.js';
import { drawRaceLines, drawSuperman, drawRaceHUD, drawRaceCountdown } from './ui/raceRenderer.js';
import { renderGameObjects, renderCanvasControls, renderExplosion } from './ui/gameRenderer.js';
import { drawShieldChip } from './ui/powerupRenderer.js';

let assetsReady = false;
let _assetsProgress = 0;
let _assetsLoadingStuck = false;

const trees = loadTreeImages();
const images = loadSprites();
const controlImgs = loadControlImages();

state.player = createPlayer();

let _overlaysVisible = true;
function setGameOverlaysVisible(visible) {
  if (visible === _overlaysVisible) return;
  _overlaysVisible = visible;
  const gun = document.getElementById('gunOverlay');
  if (gun) gun.style.visibility = visible ? 'visible' : 'hidden';
}

// The missile button only exists while the player is carrying at least one missile.
let _missileShown = -1;
function updateMissileButton() {
  const wrap = document.getElementById('missileOverlay');
  if (!wrap) return;
  const n = state.running ? state.missiles : 0;
  if (n === _missileShown) return;
  _missileShown = n;
  wrap.style.display = n > 0 ? 'block' : 'none';
  const badge = document.getElementById('missileCount');
  if (badge) badge.textContent = String(n);
}

function setDailyBadge(on) {
  const t = document.getElementById('settingsToggle');
  const d = document.querySelector('.quick-action[data-panel="daily"]');
  if (t) t.classList.toggle('has-reward', on);
  if (d) d.classList.toggle('has-reward', on);
}

function drawToastMessage() {
  if (!ui.toast) return;
  ctx.save();

  ctx.font = 'bold 22px sans-serif';
  const textW = ctx.measureText(ui.toast).width;
  const boxW = Math.max(320, textW + 60);
  const boxX = W / 2 - boxW / 2;
  const boxY = 165;
  const boxH = 55;
  const borderRadius = 10;

  // Draw rounded rectangle background
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(boxX + borderRadius, boxY);
  ctx.lineTo(boxX + boxW - borderRadius, boxY);
  ctx.quadraticCurveTo(boxX + boxW, boxY, boxX + boxW, boxY + borderRadius);
  ctx.lineTo(boxX + boxW, boxY + boxH - borderRadius);
  ctx.quadraticCurveTo(boxX + boxW, boxY + boxH, boxX + boxW - borderRadius, boxY + boxH);
  ctx.lineTo(boxX + borderRadius, boxY + boxH);
  ctx.quadraticCurveTo(boxX, boxY + boxH, boxX, boxY + boxH - borderRadius);
  ctx.lineTo(boxX, boxY + borderRadius);
  ctx.quadraticCurveTo(boxX, boxY, boxX + borderRadius, boxY);
  ctx.closePath();
  ctx.fill();

  // Determine text color based on message type
  let textColor = '#000000';
  if (ui.toast.includes('blank') || ui.toast.includes('failed') || ui.toast.includes('error')) {
    textColor = '#ff0000';
  } else if (ui.toast.includes('Saved')) {
    textColor = '#00aa00';
  }

  // Draw border
  ctx.strokeStyle = '#333333';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Draw text
  ctx.fillStyle = textColor;
  ctx.textAlign = 'center';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(ui.toast, W / 2, 198);
  ctx.restore();
}

// three.js is only downloaded when the player starts a 3D race
let race3dMod = null;
function start3DRace(mode = 'race3d') {
  const go = () => { startGame(mode); };
  if (race3dMod) { go(); return; }
  ui.toast = 'Loading 3D...';
  import('./three/race3d.js').then((m) => {
    m.ensure3D();
    race3dMod = m;
    ui.toast = null;
    go();
  }).catch((err) => {
    console.warn('3D race unavailable', err);
    ui.toast = '3D is not supported on this device';
    setTimeout(() => ui.toast = null, 2500);
  });
}

function render() {
  if (!assetsReady) {
    drawLoadingScreen(_assetsProgress || 0);
    return;
  }

  ctx.clearRect(0, 0, W, H);
  const raceOn = isRace(state) && (state.running || !state.player.alive);
  // Single Race (3D): the world is drawn by three.js on a canvas behind this one
  const use3D = raceOn && is3D(state) && !!race3dMod;
  if (race3dMod) race3dMod.set3DVisible(use3D);
  if (use3D) {
    race3dMod.render3D();
    race3dMod.drawFloatingTexts3D();
    drawShieldChip();
    if (state.explosion && state.player) { // put the 2D "BOOM" over the projected car
      const pt = race3dMod.projectToCanvas(state.player.x, state.player.y + state.player.height / 2, 1.2);
      state.explosion.x = pt.x; state.explosion.y = pt.y;
    }
  } else {
    drawRoad();
    if (raceOn) drawRaceLines();
    renderGameObjects(images, trees, controlImgs);
    if (raceOn) drawSuperman();
  }
  const idleStart = !state.running && state.player.alive;
  if (!idleStart) {
    drawHUD();
    if (raceOn) { drawRaceHUD(images); drawRaceCountdown(); }
    renderCanvasControls(controlImgs);
  }
  setGameOverlaysVisible(!idleStart && !isNFS(state)); // NFS Race has no gun button
  updateMissileButton();
  drawSteerHint();

  if (idleStart) {
    drawStartScreen();
  }

  drawTopmostPanels();
  renderExplosion();

  if (!state.running && !state.player.alive) {
    if (state.reviveOffer) drawReviveOffer(renderExplosion); else drawGameOverOverlay(renderExplosion);
  }

  drawToastMessage();
}

// Start screen: keep the road alive with scrolling lines, trees, oncoming cars and potholes.
let idleFrames = 0;
function updateIdleAmbient() {
  idleFrames++;
  const speed = 5;
  state.speed = speed;
  setRoadOffset(getRoadOffset() + speed * 0.8);
  if (idleFrames % 28 === 0) spawnTree(state);
  if (idleFrames % 70 === 0) spawnObstacle(state); // spawnObstacle skips a lane that is still busy
  for (let i = state.trees.length - 1; i >= 0; i--) {
    state.trees[i].y += speed;
    if (state.trees[i].y > H + 100) state.trees.splice(i, 1);
  }
  for (let i = state.obstacles.length - 1; i >= 0; i--) {
    const o = state.obstacles[i];
    o.y += speed;
    if (o.y > H + 200) state.obstacles.splice(i, 1);
  }
}

const MIN_MANUAL_SPEED = 1;
// Hard cap: 200 km/h (the HUD shows speed * 10), so auto-mode can't ramp up forever.
const MAX_SPEED_CAP = 20;

function update() {
  if (!state.running && state.player.alive) { updateIdleAmbient(); return; }
  if (!state.running || state.paused) return;

  // Single race: the car waits on the start line during 3 - 2 - 1, and is released on GO!
  if (isRace(state) && state.raceCountdown > 0) {
    const r = state.raceCountdown--;
    if (r > COUNTDOWN_GO && (COUNTDOWN_FRAMES - r) % COUNTDOWN_NUM_FRAMES === 0) playSound('raceBeep');
    if (r === COUNTDOWN_GO) playSound('raceGo');
    if (r > COUNTDOWN_GO) return;
  }

  state.frames++;
  const isBraking = ui.activeControls.down;

  const anyActive = ui.activeControls.up || ui.activeControls.down || ui.activeControls.left || ui.activeControls.right;
  if (anyActive) {
    ui.holdFrames++;
  } else {
    ui.holdFrames = 0;
  }

  if (ui.settings.speedMode === 'manual') {
    // Manual: the speed you set is held until you change it (no drifting back on its own).
    if (ui.activeControls.up) {
      state.speedTarget = Math.min(state.maxSpeed, state.speedTarget + 0.08);
    } else if (ui.activeControls.down) {
      state.speedTarget = Math.max(MIN_MANUAL_SPEED, state.speedTarget - 0.2);
    }
  } else {
    // Auto: the system sets the pace. Each level raises the base speed (minSpeed) and speed then
    // climbs smoothly through the level (every 400m) toward the next level's base.
    const progress = (state.distance % 400) / 400;
    state.speedTarget = Math.min(state.maxSpeed, state.minSpeed + 1 + 2 * progress);
  }
  // NFS Race: nitro boost (the tank state itself is updated in updateRace below)
  const nitroHeld = !!(ui.activeControls.nitro || keys['n'] || keys['shift']);
  const nitroOn = isNFS(state) && state.nitro && state.nitro.active;
  // nitro boosts the speed we are heading for, without touching the speed the player has set
  const driveTarget = nitroOn ? state.speedTarget * NITRO_SPEED_FACTOR + 1 : state.speedTarget;

  if (ui.settings.steerMode === 'tilt') {
    // tilt the phone to steer (keyboard still works for testing on a computer)
    steerFree(state, tiltAmount() * 1.1);
    if (keys['arrowleft'] || keys['a']) steerFree(state, -1);
    if (keys['arrowright'] || keys['d']) steerFree(state, 1);
  } else if (ui.settings.steerMode === 'free') {
    if (ui.activeControls.left || keys['arrowleft'] || keys['a']) steerFree(state, -1);
    if (ui.activeControls.right || keys['arrowright'] || keys['d']) steerFree(state, 1);
  } else {
    if (ui.activeControls.left && ui.holdFrames % 12 === 0) moveLeft(state, playSound);
    if (ui.activeControls.right && ui.holdFrames % 12 === 0) moveRight(state, playSound);
  }

  state.speed += (driveTarget - state.speed) * 0.12;
  if (Math.abs(driveTarget - state.speed) < 0.001) {
    state.speed = driveTarget;
  }

  state.speed = Math.max(0, Math.min(nitroOn ? state.maxSpeed * NITRO_SPEED_FACTOR + 1 : state.maxSpeed, state.speed));

  state.spawnTimer++;
  if (state.spawnTimer >= state.spawnInterval) {
    state.spawnTimer = 0;
    if (!(isRace(state) && state.distance > RACE_DISTANCE - 50)) spawnObstacle(state); // keep the finish clear
    if (Math.random() < 0.3) spawnCoin(state);
    spawnTree(state);
    spawnTree(state);

    if (state.spawnInterval > 36 && state.frames % 600 === 0) {
      state.spawnInterval -= 6;
    }
  }

  updateObstacles(state);
  updateTrees(state);
  updateCoins(state, collides);
  updateBullets(state);
  updateAmmo(state, collides);
  updateFloatingTexts(state);
  updatePowerupSystems(state);

  state.distance += state.speed * 0.1;

  if (isRace(state)) {
    const nitroWas = !!(state.nitro && state.nitro.active);
    const result = updateRace(state, collides, nitroHeld);
    if (isNFS(state) && state.nitro && state.nitro.active && !nitroWas) playSound('nitro');
    if (result) {
      state.raceResult = result;
      state.player.alive = false;
      state.running = false;
      stopBgMusic();
      if (isNFS(state)) {
        // finishing place decides the prize: 1st 300, 2nd 200, 3rd 100, 4th 50 coins
        const pos = nfsFinish(state);
        state.raceBonus = state.nfsPrize;
        state.scoreFromCoins = (state.scoreFromCoins || 0) + state.nfsPrize;
        state.score += state.nfsPrize;
        playSound(pos <= 3 ? 'raceWin' : 'claim');
      } else if (result === 'win') {
        // faster finish = bigger bonus: 10 points per second left on the clock
        state.raceBonus = Math.round(raceSecondsLeft(state) * 10);
        state.score += state.raceBonus;
        playSound('raceWin');
      } else {
        playSound('crash');
        if (offerRevive('timeup')) return;
      }
      prepareGameOverState();
      return;
    }
  }

  // Calculate day/night cycle based on 800m intervals (0 = day, 1 = night)
  if (state.difficultyMode === 'hard') {
    state.nightMode = (-Math.cos(state.distance * Math.PI / 800) + 1) / 2;
  } else {
    state.nightMode = 0;
  }

  if (state.distance >= state.lastAmmoDistance + 200) {
    state.lastAmmoDistance += 200;
    if (!isNFS(state)) spawnAmmo(state); // no ammo pickups in NFS Race
  }

  const distanceScore = Math.floor(state.distance);
  if (!state.scoreFromCoins) state.scoreFromCoins = 0;
  state.score = distanceScore + state.scoreFromCoins + (state.superBonus || 0);

  const newLevel = Math.floor(state.distance / 400) + 1;
  if (newLevel !== state.level) {
    state.level = newLevel;
    state.speed += 0.6;
    state.minSpeed = 2 + (state.level - 1) * 2;
    state.maxSpeed = Math.min(MAX_SPEED_CAP, 12 + (state.level - 1) * 2);
  }

  let roadOffset = getRoadOffset();
  setRoadOffset(roadOffset + state.speed * 0.8);

  for (let oi = state.obstacles.length - 1; oi >= 0; oi--) {
    if (!state.running) break;
    const o = state.obstacles[oi];
    const objBox = {
      x: o.x,
      y: o.y + o.height / 2,
      width: o.width,
      height: o.height
    };
    const pBox = {
      x: state.player.x,
      y: state.player.y + state.player.height / 2,
      width: state.player.width,
      height: state.player.height
    };

    if (collides(objBox, pBox)) {
      if (isNFS(state)) {
        // NFS: no game over. A hit is a wreck: the car is thrown clear of the traffic and loses speed.
        if (state.invuln > 0 || state.shieldFrames > 0) {
          if (state.shieldFrames > 0) destroyObstacle(state, oi, o.type === 'car' ? 50 : 10, true);
          continue;
        }
        destroyObstacle(state, oi, 0, true);
        nfsWreck(state);
        continue;
      }
      if (state.shieldFrames > 0) {
        // shield active: nothing can hurt us, and ramming a car destroys it
        destroyObstacle(state, oi, o.type === 'car' ? 50 : 10, true);
        continue;
      }
      state.player.alive = false;
      state.running = false;
      if (isRace(state)) state.raceResult = 'crash';
      state.explosion = {
        start: Date.now(),
        x: state.player.x,
        y: state.player.y
      };
      playSound("crash");
      stopBgMusic();
      if (offerRevive('crash')) break;
      prepareGameOverState();
      break;
    }
  }

  updatePlayerPosition(state.player);
}

function handleInput() {
  if (!state.running) return;
  if (ui.settings.speedMode !== 'manual') return;
  if (keys["arrowup"] || keys["w"]) state.speedTarget = Math.min(state.maxSpeed, state.speedTarget + 0.08);
  if (keys["arrowdown"] || keys["s"]) state.speedTarget = Math.max(MIN_MANUAL_SPEED, state.speedTarget - 0.2);
}

function drawTopmostPanels() {
  if (ui.panels.leaders) drawLeadersPanel();
  if (ui.panels.controls) drawControlsPanel();
  if (ui.panels.stats) drawStatsPanel();
  if (ui.panels.shop) drawShopPanel();
  if (ui.panels.daily) drawDailyPanel();
  if (ui.panels.settings) drawSettingsPanel();
}

let _ammoTxt = '';
function syncGunAmmo() {
  const el = document.getElementById('gunAmmo');
  if (!el) return;
  const t = state.bulletsRemaining + '/' + ((state.gunLevel || 1) * 10);
  if (t !== _ammoTxt) { _ammoTxt = t; el.textContent = t; }
}

function loop() {
  requestAnimationFrame(loop);
  // Rock Paper Scissors covers the whole screen: don't update or redraw the game behind it.
  if (ui.rpsOpen) return;
  handleInput();
  update();
  render();
  syncNameInput();
  syncGunAmmo();
}

const keys = {};

window.addEventListener('keydown', e => {
  keys[e.key.toLowerCase()] = true;
  if (e.key.toLowerCase() === 'm' && e.target.tagName !== 'INPUT') launchMissile(state);
  const isTyping = e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA';

  if (!isTyping && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", " "].includes(e.key)) e.preventDefault();

  switch (e.key) {
    case "ArrowLeft":
      moveLeft(state, playSound);
      break;
    case "ArrowUp":
      if (ui.settings.speedMode === 'manual') {
        state.speedTarget = Math.min(state.maxSpeed, state.speedTarget + 0.4);
        playSound("accelerate");
      }
      break;
    case "ArrowDown":
      if (ui.settings.speedMode === 'manual') {
        state.speedTarget = Math.max(MIN_MANUAL_SPEED, state.speedTarget - 0.4);
        playSound("brake");
      }
      break;
    case "ArrowRight":
      moveRight(state, playSound);
      break;
  }
});

window.addEventListener('keyup', e => {
  keys[e.key.toLowerCase()] = false;
});

function preloadAssets(options) {
  options = options || {};
  const timeoutMs = options.timeoutMs || 30000;
  const imgs = getAllAssets();
  const audios = Object.values({ accelerate: new Audio(), brake: new Audio(), move: new Audio(), crash: new Audio(), pause: new Audio(), bg: new Audio() });

  const totalImages = imgs.length;
  if (totalImages === 0) {
    assetsReady = true;
    _assetsProgress = 100;
    return Promise.resolve();
  }

  let loadedImages = 0;
  const markImageLoaded = function () {
    loadedImages++;
    _assetsProgress = Math.round(loadedImages / totalImages * 100);
    if (_assetsProgress > 100) _assetsProgress = 100;
  };

  return new Promise((resolve) => {
    let finished = false;
    const failedImages = [];
    const tryFinish = function () {
      if (finished) return;
      if (loadedImages >= totalImages) {
        finished = true;
        assetsReady = true;
        _assetsProgress = 100;
        resolve();
      }
    };

    imgs.forEach(function (img) {
      if (!img) {
        markImageLoaded();
        tryFinish();
        return;
      }
      if (img.complete && img.naturalWidth && img.naturalWidth > 0) {
        markImageLoaded();
        tryFinish();
        return;
      }
      const onl = function () {
        if (img.naturalWidth && img.naturalWidth > 0) {
          img.removeEventListener('load', onl);
          img.removeEventListener('error', one);
          markImageLoaded();
          tryFinish();
        } else {
          one();
        }
      };
      const one = function () {
        img.removeEventListener('load', onl);
        img.removeEventListener('error', one);
        failedImages.push(img && img.src);
        markImageLoaded();
        tryFinish();
        if (_assetsLoadingStuck) _assetsLoadingStuck = false;
      };
      img.addEventListener('load', onl);
      img.addEventListener('error', one);
      try {
        if (!img.src) img.src = img.getAttribute && img.getAttribute('data-src') || img.src || '';
      } catch (e) { }
    });

    setTimeout(function () {
      if (finished) return;
      _assetsLoadingStuck = true;
      _assetsProgress = Math.round(loadedImages / totalImages * 100);
    }, timeoutMs);
  });
}

function evaluateHighScore() {
  const list = state.leaders || [];
  if (list.length < 10) {
    ui.showHighScorePrompt = true;
  } else {
    const lowest = list[list.length - 1];
    ui.showHighScorePrompt = state.score > (lowest.score || 0);
  }
  ui.highScoreChecked = true;
  if (ui.showHighScorePrompt) {
    ui.saveName = '';
    ui.inputActive = false;
  }
}

// ---- Rewarded ads (the Android app reports the result through window.onRewardEarned / onRewardFailed) ----
const rewardedAdsAvailable = () => !!(window.AndroidApp && typeof window.AndroidApp.showRewardedAd === 'function');
let _rewardBusy = false;
function requestRewardedAd(cb) {
  if (_rewardBusy) return;
  _rewardBusy = true;
  let done = false;
  const end = (earned) => {
    if (done) return;
    done = true;
    clearTimeout(guard);
    window.onRewardEarned = window.onRewardFailed = null;
    _rewardBusy = false;
    cb(earned);
  };
  window.onRewardEarned = () => end(true);
  window.onRewardFailed = () => end(false);
  const guard = setTimeout(() => end(false), 120000); // never leave a button stuck
  try { window.AndroidApp.showRewardedAd(); } catch (e) { end(false); }
}

// ---- Single Race: revive after a crash / time-up by watching a rewarded ad (once per race) ----
function offerRevive(reason) {
  if (!isRace(state) || state.reviveUsed || !rewardedAdsAvailable()) return false;
  state.reviveOffer = { reason };
  ui.reviveBusy = false;
  ui.reviveMsg = '';
  return true; // run is paused on the offer; the game-over is deferred
}

function declineRevive() {
  state.reviveOffer = null;
  ui.reviveMsg = '';
  prepareGameOverState();
}

function watchAdToRevive() {
  if (ui.reviveBusy || !state.reviveOffer) return;
  ui.reviveBusy = true;
  ui.reviveMsg = '';
  requestRewardedAd((earned) => {
    ui.reviveBusy = false;
    if (!state.reviveOffer) return;
    if (earned) applyRevive();
    else ui.reviveMsg = 'No ad was ready, or it was closed early. Try again?';
  });
}

function applyRevive() {
  const reason = state.reviveOffer.reason;
  state.reviveOffer = null;
  state.reviveUsed = true; // this run will skip the game-over interstitial and reset its counter
  state.explosion = null;
  state.player.alive = true;
  state.running = true;
  state.paused = false;
  if (reason === 'crash') {
    state.obstacles.length = 0; // clear the wreckage ahead
    state.shieldFrames = REVIVE_SHIELD_SECONDS * 60;
    state.speed = Math.max(state.minSpeed || 2, 4);
    state.speedTarget = state.speed;
    addFloatingText(state, state.player.x, state.player.y - 90, 'REVIVED!', 1800, '#7CFF6B');
  } else {
    state.raceFramesLeft = REVIVE_TIME_SECONDS * 60;
    state.shieldFrames = 120;
    addFloatingText(state, state.player.x, state.player.y - 90, '+' + REVIVE_TIME_SECONDS + 's TIME', 1800, '#7CFF6B');
  }
  playSound('claim');
  playBgMusic();
}

function prepareGameOverState() {
  ui.showHighScorePrompt = false;
  ui.highScoreChecked = false;

  // Save coins and run stats
  state.totalCoins += state.scoreFromCoins;
  const run = {
    score: state.score,
    distance: Math.floor(state.distance),
    coins: state.scoreFromCoins,
    date: Date.now()
  };
  if (isRace(state)) {
    run.mode = 'race';
    run.d3 = is3D(state);
    run.won = state.raceResult === 'win';
    if (isNFS(state)) { run.mode = 'nfs'; run.pos = state.nfsPos; run.won = state.nfsPos === 1; }
    run.time = Math.round(raceSecondsUsed(state) * 10) / 10;
  }
  state.lastRuns.unshift(run);
  savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });

  // AdMob Interstitial Ad logic
  let adCounter = parseInt(localStorage.getItem('adGameOverCounter') || '0', 10);
  adCounter++;

  if (state.reviveUsed) {
    // the player already watched a revive ad this run: no interstitial now, start the count over
    adCounter = 0;
  } else if (adCounter >= 4) {
    if (window.AndroidApp && typeof window.AndroidApp.showInterstitialAd === 'function') {
      window.AndroidApp.showInterstitialAd();
    }
    adCounter = 0; // Reset after showing ad
  }
  localStorage.setItem('adGameOverCounter', adCounter.toString());

  // Race results are not mixed into the endless-mode leaderboard
  if (isRace(state)) return;
  evaluateHighScore();
  fetchLeaders().then(() => evaluateHighScore()).catch(() => { });
}

function saveScoreByName(name) {
  name = (name || 'Player').substring(0, 20);
  return fetch('save_score.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, score: state.score })
  }).then(r => r.json()).then(j => {
    if (j.success) {
      ui.toast = 'Saved!';
      setTimeout(() => ui.toast = null, 1200);
      fetchLeaders();
    } else {
      ui.toast = 'Save failed';
      setTimeout(() => ui.toast = null, 1200);
    }
  }).catch(e => {
    ui.toast = 'Save error';
    setTimeout(() => ui.toast = null, 1200);
  });
}

function fetchLeaders() {
  return fetch('get_scores.php').then(r => r.json()).then(list => {
    state.leaders = list || [];
    try { saveLeadersToStorage(state.leaders); } catch (e) {}   // remember for offline play
  }).catch(e => {
    // offline: show the last leaderboard we saw instead of an empty one
    try { state.leaders = loadLeadersFromStorage() || []; } catch (err) { state.leaders = []; }
  });
}

function getControlKey(x, y) {
  if (ui.panels.save || ui.panels.leaders || ui.panels.controls || ui.panels.stats || ui.panels.shop || ui.panels.daily || ui.panels.settings) {
    return null;
  }
  if (!state.running || state.paused) {
    return null;
  }
  if (ui._controlPos) {
    // Pick the nearest button whose (slightly enlarged) touch area contains the point.
    let best = null, bestDist = Infinity;
    for (const k of ['up', 'down', 'left', 'right', 'nitro']) {
      if ((k === 'up' || k === 'down') && ui.settings.speedMode !== 'manual') continue; // hidden in auto mode
      if (k === 'nitro' && !isNFS(state)) continue;
      if ((k === 'left' || k === 'right') && ui.settings.steerMode === 'tilt') continue; // no arrow buttons in tilt mode
      const p = ui._controlPos[k];
      const d = Math.hypot(x - p.x, y - p.y);
      if (d <= p.r * 1.2 && d < bestDist) {
        best = k;
        bestDist = d;
      }
    }
    if (best) return best;
  }

  // Tap-to-steer: anywhere else on the screen, the left half steers left and the right half
  // steers right (the Pause button area is excluded so it stays tappable).
  const onPauseButton = x < 160 && y < 115;
  if (!onPauseButton && ui.settings.steerMode !== 'tilt') {
    return x < W / 2 ? 'left' : 'right';
  }
  return null;
}

function applySetting(key, value) {
  ui.settings[key] = value;
  saveSettings(ui.settings);
  if (key === 'steerMode' && value === 'tilt') {
    // needs the motion sensor (and, on iPhone, a permission tap): fall back to lane steering if unavailable
    startTilt().then((ok) => {
      if (ok) { recalibrateTilt(); ui.toast = 'Tilt on: hold your phone how you like'; }
      else {
        ui.settings.steerMode = 'lane';
        saveSettings(ui.settings);
        ui.toast = 'Tilt is not available on this device';
      }
      setTimeout(() => ui.toast = null, 2400);
    });
  }
  if (key === 'steerMode' && value === 'lane' && state.player) {
    // leaving free steering: snap to the nearest lane
    state.player.lane = nearestLane(state.player.x);
    state.player.targetX = lanes[state.player.lane];
  }
  if (key === 'speedMode') {
    ui.activeControls.up = false;
    ui.activeControls.down = false;
  }
}

function handleCanvasPointer(x, y) {
  if (ui.panels.settings) {
    const hit = settingsHitTest(x, y);
    if (hit === 'close') { ui.panels.settings = false; ui.inputActive = false; }
    else if (hit) applySetting(hit.key, hit.value);
    return;
  }

  if (ui.panels.leaders) {
    const { w, h } = LEADERS_PANEL;
    const sx = (W - w) / 2, sy = (H - h) / 2;
    const closeX = sx + w - 48;
    const closeY = sy + 48;
    if (rectContains(closeX - 40, closeY - 40, 80, 80, x, y) || !rectContains(sx, sy, w, h, x, y)) {
      ui.panels.leaders = false;
      ui.inputActive = false;
    }
    return;
  }

  if (ui.panels.stats) {
    const w = 560, h = 660; // increased height
    const sx = (W - w) / 2, sy = (H - h) / 2 - 100; // moved up
    const closeX = sx + w - 40;
    const closeY = sy + 40;
    if (rectContains(closeX - 36, closeY - 36, 72, 72, x, y) || !rectContains(sx, sy, w, h, x, y)) {
      ui.panels.stats = false;
      ui.inputActive = false;
    }
    return;
  }

  if (ui.panels.daily) {
    const w = 620, h = 600;
    const sx = (W - w) / 2, sy = (H - h) / 2;
    const closeX = sx + w - 44;
    const closeY = sy + 38;

    // Close button or outside click
    if (rectContains(closeX - 32, closeY - 32, 64, 64, x, y) || !rectContains(sx, sy, w, h, x, y)) {
      ui.panels.daily = false;
      ui.inputActive = false;
      return;
    }

    // Check Login claim button
    const loginBtnW = 160, loginBtnH = 50;
    const loginBtnX = sx + w - loginBtnW - 26;
    const loginBtnY = sy + 85;
    if (rectContains(loginBtnX, loginBtnY, loginBtnW, loginBtnH, x, y)) {
      if (claimDailyLogin()) {
        setDailyBadge(false);
        playSound('claim');
        ui.toast = 'Daily Login Claimed!';
        setTimeout(() => ui.toast = null, 1500);
      }
      return;
    }

    // Check Missions claim buttons
    const missions = getActiveMissions(loadDailyData()).map(m => m.id);
    let my = sy + 280;
    for (let m of missions) {
      const mBtnW = 140, mBtnH = 46;
      const mBtnX = sx + w - mBtnW - 40;
      const mBtnY = my + 22;

      if (rectContains(mBtnX, mBtnY, mBtnW, mBtnH, x, y)) {
        if (claimDailyMission(m)) {
          playSound('claim');
          ui.toast = 'Mission Reward Claimed!';
          setTimeout(() => ui.toast = null, 1500);
        }
        return; // Click handled
      }
      my += 105;
    }
    return;
  }

  if (ui.panels.shop) {
    const w = 560, h = 660; // Fixed to match panels.js rendering
    const sx = (W - w) / 2, sy = (H - h) / 2;
    const closeX = sx + w - 40;
    const closeY = sy + 40;
    if (rectContains(closeX - 36, closeY - 36, 72, 72, x, y)) {
      ui.panels.shop = false;
      ui.inputActive = false;
      return;
    }
    if (!rectContains(sx, sy, w, h, x, y)) {
      ui.panels.shop = false;
      ui.inputActive = false;
      return;
    }

    const tabY = sy + 80;
    const tabW = (w - 32) / 3;
    const shopTabs = ['cars', 'upgrades', 'drivers'];
    for (let ti = 0; ti < shopTabs.length; ti++) {
      if (rectContains(sx + 16 + ti * tabW, tabY, tabW, 40, x, y)) {
        ui.shopTab = shopTabs[ti];
        ui.shopScrollY = 0;
        return;
      }
    }

    const startY = sy + 130;
    const scrollOffset = ui.shopScrollY || 0;
    const itemHeight = 100;

    if (ui.shopTab === 'cars') {
      const cars = [
        { id: 'mycar', price: 0 },
        { id: 'red', price: 5000 },
        { id: 'blue', price: 15000 },
        { id: 'green', price: 50000 }
      ];
      for (let i = 0; i < cars.length; i++) {
        const car = cars[i];
        const itemY = startY - scrollOffset + i * itemHeight;
        if (itemY > sy + h - 20 || itemY + itemHeight < startY) continue;

        const btnW = 140, btnH = 46;
        const btnX = sx + w - 30 - btnW;
        const btnY = itemY + 27;

        if (rectContains(btnX, btnY, btnW, btnH, x, y)) {
          if (state.unlockedCars.includes(car.id)) {
            state.selectedCar = car.id;
            saveInventory({ unlockedCars: state.unlockedCars, selectedCar: state.selectedCar, unlockedDrivers: state.unlockedDrivers, selectedDriver: state.selectedDriver, gunLevel: state.gunLevel, shieldLevel: state.shieldLevel });
          } else if (state.totalCoins >= car.price) {
            state.totalCoins -= car.price;
            state.unlockedCars.push(car.id);
            state.selectedCar = car.id;
            savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });
            saveInventory({ unlockedCars: state.unlockedCars, selectedCar: state.selectedCar, unlockedDrivers: state.unlockedDrivers, selectedDriver: state.selectedDriver, gunLevel: state.gunLevel, shieldLevel: state.shieldLevel });
          } else {
            ui.toast = 'Not enough coins!';
            setTimeout(() => ui.toast = null, 1500);
          }
          return;
        }
      }
    } else if (ui.shopTab === 'upgrades') {
      const gunItemY = startY - scrollOffset;
      if (gunItemY <= sy + h - 20 && gunItemY + itemHeight >= startY) {
        const uBtnW = 140, uBtnH = 46;
        const uBtnX = sx + w - 30 - uBtnW;
        const uBtnY = gunItemY + 27;

        if (rectContains(uBtnX, uBtnY, uBtnW, uBtnH, x, y)) {
          const lvl = state.gunLevel || 1;
          const upgradeCost = GUN_UPGRADE_COST;
          if (state.totalCoins >= upgradeCost) {
            state.totalCoins -= upgradeCost;
            state.gunLevel = lvl + 1;
            savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });
            saveInventory({ unlockedCars: state.unlockedCars, selectedCar: state.selectedCar, unlockedDrivers: state.unlockedDrivers, selectedDriver: state.selectedDriver, gunLevel: state.gunLevel, shieldLevel: state.shieldLevel });
          } else {
            ui.toast = 'Not enough coins!';
            setTimeout(() => ui.toast = null, 1500);
          }
          return;
        }
      }

      // Shield upgrade row (below the gun row): flat price, +1s each, max level 5
      const shieldItemY = startY - scrollOffset + itemHeight;
      if (shieldItemY <= sy + h - 20 && shieldItemY + itemHeight >= startY) {
        const uBtnW = 140, uBtnH = 46;
        const uBtnX = sx + w - 30 - uBtnW;
        const uBtnY = shieldItemY + 27;
        if (rectContains(uBtnX, uBtnY, uBtnW, uBtnH, x, y)) {
          const sLvl = state.shieldLevel || 0;
          if (sLvl >= SHIELD_MAX_LEVEL) {
            ui.toast = 'Shield is already max level!';
            setTimeout(() => ui.toast = null, 1500);
          } else if (state.totalCoins >= SHIELD_UPGRADE_COST) {
            state.totalCoins -= SHIELD_UPGRADE_COST;
            state.shieldLevel = sLvl + 1;
            savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });
            saveInventory({ unlockedCars: state.unlockedCars, selectedCar: state.selectedCar, unlockedDrivers: state.unlockedDrivers, selectedDriver: state.selectedDriver, gunLevel: state.gunLevel, shieldLevel: state.shieldLevel });
          } else {
            ui.toast = 'Not enough coins!';
            setTimeout(() => ui.toast = null, 1500);
          }
          return;
        }
      }
    } else if (ui.shopTab === 'drivers') {
      const drivers = [
        { id: 'driver_none', price: 0 },
        { id: 'driver_alex', price: 10000 },
        { id: 'driver_gaurav', price: 20000 },
        { id: 'driver_helina', price: 30000 },
        { id: 'driver_jasmine', price: 40000 },
        { id: 'driver_mathew', price: 50000 },
        { id: 'driver_nina', price: 60000 },
        { id: 'driver_paul', price: 70000 },
        { id: 'driver_rahul', price: 80000 },
        { id: 'driver_vibhore', price: 90000 }
      ];
      for (let i = 0; i < drivers.length; i++) {
        const driver = drivers[i];
        const itemY = startY - scrollOffset + i * itemHeight;
        if (itemY > sy + h - 20 || itemY + itemHeight < startY) continue;

        const btnW = 140, btnH = 46;
        const btnX = sx + w - 30 - btnW;
        const btnY = itemY + 27;

        if (rectContains(btnX, btnY, btnW, btnH, x, y)) {
          if (driver.id === 'driver_none' || state.unlockedDrivers.includes(driver.id)) {
            state.selectedDriver = driver.id === 'driver_none' ? null : driver.id;
            saveInventory({ unlockedCars: state.unlockedCars, selectedCar: state.selectedCar, unlockedDrivers: state.unlockedDrivers, selectedDriver: state.selectedDriver, gunLevel: state.gunLevel, shieldLevel: state.shieldLevel });
          } else if (state.totalCoins >= driver.price) {
            state.totalCoins -= driver.price;
            state.unlockedDrivers.push(driver.id);
            state.selectedDriver = driver.id;
            savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });
            saveInventory({ unlockedCars: state.unlockedCars, selectedCar: state.selectedCar, unlockedDrivers: state.unlockedDrivers, selectedDriver: state.selectedDriver, gunLevel: state.gunLevel, shieldLevel: state.shieldLevel });
          } else {
            ui.toast = 'Not enough coins!';
            setTimeout(() => ui.toast = null, 1500);
          }
          return;
        }
      }
    }

    return;
  }

  if (ui.panels.controls) {
    const { w, h } = HELP_PANEL;
    const sx = (W - w) / 2, sy = (H - h) / 2;
    const closeX = sx + w - 48;
    const closeY = sy + 48;
    if (rectContains(closeX - 40, closeY - 40, 80, 80, x, y) || !rectContains(sx, sy, w, h, x, y)) {
      ui.panels.controls = false;
      ui.inputActive = false;
    }
    return;
  }

  if (!state.running && state.player.alive) {
    const sb = getStartButtons();

    const cs = getControlsSetupRect();
    if (rectContains(cs.x, cs.y, cs.w, cs.h, x, y)) {
      ui.panels.settings = true;
      playSound('pause');
    } else if (rectContains(sb.easy.x, sb.easy.y, sb.easy.w, sb.easy.h, x, y)) {
      startGame('easy');
    } else if (rectContains(sb.hard.x, sb.hard.y, sb.hard.w, sb.hard.h, x, y)) {
      startGame('hard');
    } else if (rectContains(sb.race.x, sb.race.y, sb.race.w, sb.race.h, x, y)) {
      startGame('race');
    } else if (rectContains(sb.race3d.x, sb.race3d.y, sb.race3d.w, sb.race3d.h, x, y)) {
      start3DRace('race3d');
    } else if (rectContains(sb.nfs.x, sb.nfs.y, sb.nfs.w, sb.nfs.h, x, y)) {
      start3DRace('nfs');
    }
    return;
  }

  if (state.reviveOffer && !state.running && !state.player.alive) {
    const rr = getReviveRects();
    if (rectContains(rr.watch.x, rr.watch.y, rr.watch.w, rr.watch.h, x, y)) {
      watchAdToRevive();
    } else if (rectContains(rr.cancel.x, rr.cancel.y, rr.cancel.w, rr.cancel.h, x, y) && !ui.reviveBusy) {
      declineRevive();
    }
    return;
  }

  if (!state.running && !state.player.alive) {
    const panelW = Math.min(520, W - 40);
    const panelH = 380;
    const panelX = (W - panelW) / 2;
    const panelY = (H - panelH) / 2 - 150;
    const buttonW = 220;
    const buttonH = 62;
    const buttonX = (W - buttonW) / 2;
    const buttonY = panelY + panelH - 96;
    const closeX = panelX + panelW - 34;
    const closeY = panelY + 24;

    if (rectContains(closeX - 40, closeY - 40, 80, 80, x, y)) {
      resetToIdleScreen();
      return;
    }

    if (ui.showHighScorePrompt) {
      const promptX = panelX + 24;
      const promptWidth = panelW - 48;
      const promptY = panelY + 210;
      const promptHeight = 64;
      const saveX = W / 2 - 160 - 10;
      const cancelX = W / 2 + 10;
      const promptBtnY = panelY + panelH - 90;

      if (rectContains(promptX, promptY, promptWidth, promptHeight, x, y)) {
        activateSaveNameInput();
        return;
      }
      if (rectContains(saveX, promptBtnY, 160, 52, x, y)) {
        if (!ui.saveName || !ui.saveName.trim()) {
          ui.toast = 'Name cannot be blank';
          setTimeout(() => ui.toast = null, 2400);
          return;
        }
        saveScoreByName(ui.saveName || 'Player');
        ui.showHighScorePrompt = false;
        ui.inputActive = false;
        return;
      }
      if (rectContains(cancelX, promptBtnY, 160, 52, x, y)) {
        ui.showHighScorePrompt = false;
        ui.inputActive = false;
        return;
      }
    }

    if (rectContains(buttonX, buttonY, buttonW, buttonH, x, y)) {
      startGame();
      return;
    }
  }

  if (ui._resumeBtn && state.paused && state.running) {
    const btn = ui._resumeBtn;
    if (rectContains(btn.x, btn.y, btn.w, btn.h, x, y)) {
      togglePause();
      return;
    }
  }

  // Control handling moved to getControlKey and pointerdown

  const btnW = 120, btnH = 44;
  const bx = 18, by = 48;
  if (rectContains(bx, by, btnW, btnH, x, y)) {
    togglePause();
    return;
  }
}

// The name box on the game-over popup is a REAL <input> laid exactly over the canvas box.
// Tapping it focuses it natively, so the keyboard always opens (the old approach focused an
// off-screen input from a canvas tap, which phones with overlaid system bars often ignored).
function ensureHiddenTextInput() {
  if (ui.hiddenInput) return ui.hiddenInput;
  const input = document.createElement('input');
  input.type = 'text';
  input.inputMode = 'text';
  input.name = 'vjname';
  input.maxLength = 13;
  input.autocapitalize = 'words';
  input.autocorrect = 'off';
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.enterKeyHint = 'done';
  input.placeholder = 'Tap here to type your name';
  input.setAttribute('aria-label', 'Save your score name');
  input.style.cssText = 'position:fixed;display:none;box-sizing:border-box;margin:0;z-index:10001;' +
    'background:#fff;color:#000;border:3px solid #ffd166;border-radius:0;outline:none;' +
    'font-family:sans-serif;padding:0 12px;touch-action:manipulation;-webkit-appearance:none;appearance:none;';

  input.addEventListener('input', function () {
    ui.saveName = input.value.trimStart();
  });
  input.addEventListener('focus', function () { ui.inputActive = true; });
  input.addEventListener('blur', function () { ui.inputActive = false; });

  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (!ui.saveName || !ui.saveName.trim()) {
        ui.toast = 'Name cannot be blank';
        setTimeout(() => ui.toast = null, 1400);
        return;
      }
      saveScoreByName(ui.saveName || 'Player');
      ui.showHighScorePrompt = false;
      input.blur();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      input.blur();
    }
  });

  document.body.appendChild(input);
  ui.hiddenInput = input;
  return input;
}

// Show/position/hide the name input each frame so it always matches the canvas popup,
// whatever the screen size, safe-area or orientation.
let _nameInputKey = '';
function syncNameInput() {
  const wantShow = ui.showHighScorePrompt && !state.running &&
    !Object.values(ui.panels).some(Boolean);
  if (!wantShow) {
    if (ui.hiddenInput && ui.hiddenInput.style.display !== 'none') {
      ui.hiddenInput.style.display = 'none';
      ui.hiddenInput.blur();
      ui.inputActive = false;
      _nameInputKey = '';
    }
    return;
  }
  const input = ensureHiddenTextInput();
  const cr = canvas.getBoundingClientRect();
  if (!cr.width) return;
  const r = getNamePromptRect();
  const k = cr.width / canvas.width;
  const left = cr.left + r.x * k, top = cr.top + r.y * k, w = r.w * k, h = r.h * k;
  const fs = Math.max(16, Math.round(26 * k)); // >=16px stops iOS zooming on focus
  const key = [left, top, w, h, fs].map(v => Math.round(v)).join(',');
  if (input.style.display === 'none') {
    input.style.display = 'block';
    input.value = ui.saveName || '';
  }
  if (key !== _nameInputKey) {
    _nameInputKey = key;
    input.style.left = left + 'px';
    input.style.top = top + 'px';
    input.style.width = w + 'px';
    input.style.height = h + 'px';
    input.style.fontSize = fs + 'px';
  }
}

// Fallback: a tap on the canvas box also focuses the input.
function activateSaveNameInput() {
  syncNameInput();
  const input = ensureHiddenTextInput();
  input.focus();
}

function setupRPSGame() {
  const rpsBtn = document.getElementById('rpsGameBtn');
  if (rpsBtn) {
    rpsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      if (!canPlayRPS() && !rpsAdsAvailable()) {
        ui.toast = 'Limit reached. Come back tomorrow!';
        setTimeout(() => ui.toast = null, 2000);
        return;
      }
      openRPSGame();
    });
  }
}

function setupUI() {
  // Add a generic click sound to all UI buttons
  document.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      if (btn.id !== 'gunToggle' && !btn.closest('#rpsOverlay')) playSound('pause');
    });
  });

  // Gun button
  const gunToggle = document.getElementById('gunToggle');
  if (gunToggle) {
    const fireAction = function (e) {
      e.stopPropagation();
      if (e.cancelable && e.type === 'touchstart') e.preventDefault(); // prevent synthesized click and canvas interruption
      shootBullet(state, ui);
    };
    gunToggle.addEventListener('touchstart', fireAction, { passive: false });
    gunToggle.addEventListener('mousedown', fireAction);
  }

  const missileBtn = document.getElementById('missileToggle');
  if (missileBtn) {
    const fireMissile = function (e) {
      e.stopPropagation();
      if (e.cancelable && e.type === 'touchstart') e.preventDefault();
      launchMissile(state);
    };
    missileBtn.addEventListener('touchstart', fireMissile, { passive: false });
    missileBtn.addEventListener('mousedown', fireMissile);
  }

  // Settings menu toggle
  const settingsToggle = document.getElementById('settingsToggle');
  const quickMenu = document.getElementById('quickMenu');
  if (settingsToggle) {
    settingsToggle.addEventListener('click', function (e) {
      e.stopPropagation();
      const isOpen = quickMenu.classList.toggle('open');
      settingsToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
  }

  // Quick menu action buttons (Help, Leaders, Share)
  if (quickMenu) {
    quickMenu.querySelectorAll('.quick-action').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        const panel = btn.getAttribute('data-panel');
        if (panel !== 'settings') ui.panels.settings = false;
        if (panel === 'controls') {
          ui.panels.controls = !ui.panels.controls;
          ui.panels.leaders = false;
          ui.panels.stats = false;
          ui.panels.shop = false;
        } else if (panel === 'settings') {
          ui.panels.settings = !ui.panels.settings;
          ui.panels.controls = false;
          ui.panels.leaders = false;
          ui.panels.stats = false;
          ui.panels.shop = false;
          ui.panels.daily = false;
        } else if (panel === 'leaders') {
          ui.panels.leaders = !ui.panels.leaders;
          ui.panels.controls = false;
          ui.panels.stats = false;
          ui.panels.shop = false;
          ui.panels.daily = false;
        } else if (panel === 'stats') {
          ui.panels.stats = !ui.panels.stats;
          ui.panels.leaders = false;
          ui.panels.controls = false;
          ui.panels.shop = false;
          ui.panels.daily = false;
        } else if (panel === 'daily') {
          ui.panels.daily = !ui.panels.daily;
          ui.panels.leaders = false;
          ui.panels.controls = false;
          ui.panels.stats = false;
          ui.panels.shop = false;
        } else if (panel === 'rps') {
          if (!canPlayRPS() && !rpsAdsAvailable()) {
            ui.toast = 'Limit reached. Come back tomorrow!';
            setTimeout(() => ui.toast = null, 2000);
            return;
          }
          openRPSGame();
        } else if (panel === 'shop') {
          ui.panels.shop = !ui.panels.shop;
          ui.panels.controls = false;
          ui.panels.leaders = false;
          ui.panels.stats = false;
        } else if (panel === 'share') {
          const shareUrl = 'https://play.google.com/store/apps/details?id=com.vibhorejain.road_fighter';
          const shareText = 'Check out this awesome game!';
          const shareTitle = 'Road Fighter';

          if (window.AndroidApp && window.AndroidApp.shareUrl) {
            window.AndroidApp.shareUrl(shareTitle, shareText, shareUrl);
          } else if (navigator.share) {
            navigator.share({
              title: shareTitle,
              text: shareText,
              url: shareUrl
            }).catch(console.error);
          } else {
            window.open(shareUrl, '_blank');
          }
        }
        if (panel === 'exit') {
          try { window.AndroidApp.exitApp(); } catch (e) { }
        }
        quickMenu.classList.remove('open');
        settingsToggle.setAttribute('aria-expanded', 'false');
      });
    });
    // "Exit" only makes sense inside the Android app (a browser tab can't be closed by a page)
    const exitBtn = document.getElementById('exitAppBtn');
    if (exitBtn && window.AndroidApp && typeof window.AndroidApp.exitApp === 'function') exitBtn.style.display = '';
  }

  // Dim the game behind the quick menu while it is open (and keep it in sync however it closes).
  if (quickMenu) {
    const wrap = document.getElementById('game-wrap');
    new MutationObserver(function () {
      if (wrap) wrap.classList.toggle('menu-open', quickMenu.classList.contains('open'));
    }).observe(quickMenu, { attributes: true, attributeFilter: ['class'] });
  }

  // Close menu when clicking outside
  document.addEventListener('click', function (e) {
    if (!e.target.closest('.hud-overlay') && quickMenu) {
      quickMenu.classList.remove('open');
      if (settingsToggle) settingsToggle.setAttribute('aria-expanded', 'false');
    }
  });

  let isDraggingStats = false;
  let lastTouchY = 0;

  canvas.addEventListener('wheel', function (e) {
    if (ui.panels.stats) {
      ui.statsScrollY -= e.deltaY;
      const listLength = state.lastRuns ? state.lastRuns.length : 0;
      const rowHeight = 70;
      const maxScroll = Math.max(0, listLength * rowHeight + 430 - 400);
      ui.statsScrollY = Math.max(-maxScroll, Math.min(0, ui.statsScrollY));
      e.preventDefault();
    } else if (ui.panels.shop) {
      if (!ui.shopScrollY) ui.shopScrollY = 0;
      ui.shopScrollY += e.deltaY;
      const itemCount = ui.shopTab === 'cars' ? 4 : ui.shopTab === 'upgrades' ? 2 : 10; // 4 cars | gun + shield | 10 drivers
      const maxScroll = Math.max(0, itemCount * 100 + 130 - 640);
      ui.shopScrollY = Math.max(0, Math.min(maxScroll, ui.shopScrollY));
      e.preventDefault();
    }
  }, { passive: false });

  canvas.addEventListener('pointerdown', function (e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);

    if (ui.panels.stats) {
      isDraggingStats = true;
      lastTouchY = e.clientY;
    } else if (ui.panels.shop) {
      isDraggingStats = true; // reuse flag for shop scroll
      lastTouchY = e.clientY;
    }

    const ctrlKey = getControlKey(x, y);
    if (ctrlKey) {
      ui.activePointers[e.pointerId] = ctrlKey;
      ui.activeControls[ctrlKey] = true;
      if (ctrlKey === 'left' || ctrlKey === 'right') {
        if (ctrlKey === 'left') moveLeft(state, playSound);
        if (ctrlKey === 'right') moveRight(state, playSound);
        ui.holdFrames = 0;
      } else if (ctrlKey === 'up') {
        state.speedTarget = Math.min(state.maxSpeed, state.speedTarget + 1);
      } else if (ctrlKey === 'down') {
        state.speedTarget = Math.max(MIN_MANUAL_SPEED, state.speedTarget - 1);
      }
      return;
    }

    handleCanvasPointer(x, y);
  });

  canvas.addEventListener('pointermove', function (e) {
    if (isDraggingStats) {
      const deltaY = e.clientY - lastTouchY;
      const rect = canvas.getBoundingClientRect();
      const scale = canvas.height / rect.height;

      if (ui.panels.stats) {
        ui.statsScrollY += deltaY * scale;
        const listLength = state.lastRuns ? state.lastRuns.length : 0;
        const rowHeight = 70;
        const maxScroll = Math.max(0, listLength * rowHeight + 430 - 400);
        ui.statsScrollY = Math.max(-maxScroll, Math.min(0, ui.statsScrollY));
      } else if (ui.panels.shop) {
        if (!ui.shopScrollY) ui.shopScrollY = 0;
        ui.shopScrollY -= deltaY * scale; // inverted drag scroll logic compared to stats? Wait, stats does += deltaY, meaning dragging down increases scrollY.
        const itemCount = ui.shopTab === 'cars' ? 4 : ui.shopTab === 'upgrades' ? 2 : 10;
        const maxScroll = Math.max(0, itemCount * 100 + 130 - 640);
        ui.shopScrollY = Math.max(0, Math.min(maxScroll, ui.shopScrollY));
      }

      lastTouchY = e.clientY;
    } else if (e.pointerType === 'touch' || e.pointerType === 'mouse') {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) * (canvas.width / rect.width);
      const y = (e.clientY - rect.top) * (canvas.height / rect.height);
      const ctrlKey = getControlKey(x, y);
      
      if (ui.activePointers[e.pointerId] !== undefined || ctrlKey) {
        const oldKey = ui.activePointers[e.pointerId];
        if (oldKey && oldKey !== ctrlKey) {
          ui.activeControls[oldKey] = false;
        }
        if (ctrlKey) {
          if (oldKey !== ctrlKey) {
            if (ctrlKey === 'left') moveLeft(state, playSound);
            if (ctrlKey === 'right') moveRight(state, playSound);
            if (ctrlKey === 'left' || ctrlKey === 'right') ui.holdFrames = 0;
          }
          ui.activePointers[e.pointerId] = ctrlKey;
          ui.activeControls[ctrlKey] = true;
        } else {
          delete ui.activePointers[e.pointerId];
        }
      }
    }
  });

  function handlePointerUp(e) {
    isDraggingStats = false;
    const key = ui.activePointers[e.pointerId];
    if (key) {
      ui.activeControls[key] = false;
      delete ui.activePointers[e.pointerId];
    }
    if (Object.keys(ui.activePointers).length === 0) {
      ui.holdFrames = 0;
    }
  }

  canvas.addEventListener('pointerup', handlePointerUp);
  canvas.addEventListener('pointercancel', handlePointerUp);
}

window.startGame = startGame;
window.togglePause = togglePause;

preloadAssets().then(() => {
  loadDeferredSprites();
  setTimeout(function () {
    const stats = loadPlayerStats();
    state.totalCoins = stats.totalCoins;
    state.lastRuns = stats.lastRuns;

    ui.settings = loadSettings();
    if (ui.settings.steerMode === 'tilt') {
      // restore tilt steering after a restart; if the sensor is not available fall back to lanes
      startTilt().then((ok) => { if (!ok) { ui.settings.steerMode = 'lane'; saveSettings(ui.settings); } });
    }
    const inv = loadInventory();
    state.unlockedCars = inv.unlockedCars;
    state.selectedCar = inv.selectedCar;
    state.unlockedDrivers = inv.unlockedDrivers;
    state.selectedDriver = inv.selectedDriver;
    state.gunLevel = inv.gunLevel || 1;
    state.shieldLevel = inv.shieldLevel || 0;
    state.bulletsRemaining = 10;

    const dailyData = checkDailyReset();

    setupUI();

    // Don't cover the start screen with a popup: flag the unclaimed reward on the menu button instead.
    if (!dailyData.loginClaimed) {
      setDailyBadge(true);
    }
    fetchLeaders();
  }, 180);
});

loop();

document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (!state.paused) {
      togglePause();
    }
  }
});

function resizeCanvas() {
  // Re-fit the logical height to the new screen shape (e.g. after rotating the phone), but never
  // mid-run or while the on-screen keyboard is open, so nothing jumps under the player.
  if (!state.running && !ui.inputActive) {
    const wantH = computeLogicalHeight();
    if (wantH !== canvas.height) {
      setLogicalHeight(wantH);
      if (state.player) state.player.y = wantH - 450;
    }
  }
  const gameWidth = canvas.width;
  const gameHeight = canvas.height;
  // Fit inside the free area (inside the status bar / navigation bar), not the raw window.
  const area = getAvailableArea();
  const scale = Math.min(area.width / gameWidth, area.height / gameHeight);
  canvas.style.width = `${gameWidth * scale}px`;
  canvas.style.height = `${gameHeight * scale}px`;
  const wrap = document.getElementById('game-wrap');
  if (wrap) {
    wrap.style.width = `${gameWidth * scale}px`;
    wrap.style.height = `${gameHeight * scale}px`;
    // game-wrap is centred with translate(-50%,-50%): centre it on the free area
    wrap.style.left = `${area.left + area.width / 2}px`;
    wrap.style.top = `${area.top + area.height / 2}px`;
  }

  // Scale the gun overlay to follow the resolution of the canvas
  const gunOverlay = document.getElementById('gunOverlay');
  if (gunOverlay) {
    gunOverlay.style.transformOrigin = 'bottom left';
    gunOverlay.style.transform = `scale(${Math.max(1, scale * 1.5)})`;
  }
  syncNameInput();
}

window.addEventListener('resize', resizeCanvas);
window.addEventListener('orientationchange', () => setTimeout(resizeCanvas, 150));
if (window.visualViewport) window.visualViewport.addEventListener('resize', resizeCanvas);
resizeCanvas();

// ==========================================
// RPS Mini Game Logic
// ==========================================

let currentRPSBet = 0;

// ---- Watch an ad for one more Rock Paper Scissors play ----
// Only the Android app can show ads (window.AndroidApp). It has no "ad finished" callback, so we
// treat the ad as watched when the game page is covered by the ad and then comes back.
function rpsAdsAvailable() {
  return !!(window.AndroidApp && typeof window.AndroidApp.showInterstitialAd === 'function');
}

function hideRPSAdPrompt() {
  const p = document.getElementById('rpsAdPrompt');
  if (p) p.classList.add('hidden');
}

function showRPSAdPrompt() {
  const p = document.getElementById('rpsAdPrompt');
  if (!p) return;
  const text = document.getElementById('rpsAdText');
  const watch = document.getElementById('rpsWatchAdBtn');
  const cancel = document.getElementById('rpsAdCancelBtn');
  const ads = rpsAdsAvailable();
  text.textContent = ads
    ? 'You have used all your plays. Watch a short ad to get 1 more play!'
    : 'You have used all your plays. Come back tomorrow!';
  watch.style.display = ads ? '' : 'none';
  watch.disabled = false;
  watch.textContent = '\u25B6 Watch Ad  (+1 play)';
  watch.onclick = () => watchAdForRPSPlay();
  cancel.textContent = ads ? 'Not now' : 'OK';
  cancel.onclick = () => {
    hideRPSAdPrompt();
    document.getElementById('rpsOverlay').classList.add('hidden');
    ui.rpsOpen = false;
  };
  p.classList.remove('hidden');
}

let _rpsAdBusy = false;
function watchAdForRPSPlay() {
  if (_rpsAdBusy || !rpsAdsAvailable()) return;
  if (typeof window.AndroidApp.showRewardedAd === 'function') return watchRewardedAdForRPSPlay();
  _rpsAdBusy = true;
  const watch = document.getElementById('rpsWatchAdBtn');
  const text = document.getElementById('rpsAdText');
  watch.disabled = true;
  watch.textContent = 'Loading ad...';

  let covered = false, finished = false, timer = null, poll = null;
  const finish = (watched) => {
    if (finished) return;
    finished = true;
    clearTimeout(timer);
    clearInterval(poll);
    document.removeEventListener('visibilitychange', onVis);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('focus', onFocus);
    window.removeEventListener('pageshow', onFocus);
    document.removeEventListener('pointerdown', onTouch, true);
    document.removeEventListener('touchstart', onTouch, true);
    _rpsAdBusy = false;
    if (watched) {
      addRPSBonusPlay();
      playSound('claim');
      document.getElementById('rpsPlaysText').textContent = `Plays left today: ${getRPSPlaysLeft()}`;
      hideRPSAdPrompt();
      showRPSToast('+1 play added! Good luck!');
    } else {
      watch.disabled = false;
      watch.textContent = '\u25B6 Watch Ad  (+1 play)';
      text.textContent = 'No ad is ready right now. Please try again in a moment.';
    }
  };
  const onVis = () => { if (document.visibilityState === 'hidden') covered = true; else if (covered) finish(true); };
  const onBlur = () => { covered = true; };
  const onFocus = () => { if (covered) finish(true); };
  // any touch after the ad covered the page means the ad was closed and the user is back
  const onTouch = () => { if (covered) finish(true); };
  document.addEventListener('visibilitychange', onVis);
  window.addEventListener('blur', onBlur);
  window.addEventListener('focus', onFocus);
  window.addEventListener('pageshow', onFocus);
  document.addEventListener('pointerdown', onTouch, true);
  document.addEventListener('touchstart', onTouch, true);
  // blur/visibility events are not always fired when the ad activity opens: also poll focus
  poll = setInterval(() => {
    const away = document.visibilityState === 'hidden' || !document.hasFocus();
    if (away) covered = true;
    else if (covered) finish(true);
  }, 250);
  // if the page is not covered within 8 seconds, no ad was shown (none loaded yet): no reward
  timer = setTimeout(() => { if (!covered) finish(false); }, 8000);
  try { window.AndroidApp.showInterstitialAd(); } catch (e) { finish(false); }
}

// Rewarded-ad flow (new app builds): the app tells us exactly when the reward is earned
function watchRewardedAdForRPSPlay() {
  if (_rpsAdBusy) return;
  _rpsAdBusy = true;
  const watch = document.getElementById('rpsWatchAdBtn');
  const text = document.getElementById('rpsAdText');
  watch.disabled = true;
  watch.textContent = 'Loading ad...';
  requestRewardedAd((earned) => {
    _rpsAdBusy = false;
    if (earned) {
      addRPSBonusPlay();
      playSound('claim');
      document.getElementById('rpsPlaysText').textContent = `Plays left today: ${getRPSPlaysLeft()}`;
      hideRPSAdPrompt();
      showRPSToast('+1 play added! Good luck!');
    } else {
      watch.disabled = false;
      watch.textContent = '\u25B6 Watch Ad  (+1 play)';
      text.textContent = 'Watch the full ad to earn a play. No ad ready? Try again in a moment.';
    }
  });
}

function showRPSToast(msg, isError = false) {
  const el = document.getElementById('rpsToast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  el.style.color = isError ? '#d32f2f' : '#2e7d32';

  if (el.timeoutId) clearTimeout(el.timeoutId);
  el.timeoutId = setTimeout(() => {
    el.classList.add('hidden');
  }, 2500);
}

window.openRPSGame = function () {
  const overlay = document.getElementById('rpsOverlay');
  const betSelection = document.getElementById('rpsBetSelection');
  const arena = document.getElementById('rpsArena');
  const playsText = document.getElementById('rpsPlaysText');
  const closeBtn = document.getElementById('rpsCloseBtn');
  const playAgainBtn = document.getElementById('rpsPlayAgainBtn');

  if (!overlay) return;

  // Battery saver: pause a running game while Rock Paper Scissors is open. When the player comes
  // back, the usual RESUME button is waiting in the middle of the screen.
  if (state.running && !state.paused) togglePause();
  ui.rpsOpen = true;

  overlay.classList.remove('hidden');
  betSelection.classList.remove('hidden');
  arena.classList.add('hidden');
  playAgainBtn.classList.add('hidden');

  playsText.textContent = `Plays left today: ${getRPSPlaysLeft()}`;
  const totalCoinsText = document.getElementById('rpsTotalCoins');
  if (totalCoinsText) totalCoinsText.textContent = `Coins: ${state.totalCoins}`;

  closeBtn.onclick = () => { hideRPSAdPrompt(); overlay.classList.add('hidden'); ui.rpsOpen = false; };
  hideRPSAdPrompt();
  if (!canPlayRPS()) showRPSAdPrompt(); // out of plays: offer an ad for one more

  // ---- Bet slider (10-coin steps, up to your coins, capped at 10,000) ----
  const slider = document.getElementById('rpsBetSlider');
  const valueEl = document.getElementById('rpsBetValue');
  const placeBtn = document.getElementById('rpsPlaceBet');
  const chips = document.querySelectorAll('.rps-bet-btn');
  const STEP = 10, MIN_BET = 10, CAP = 10000;
  const maxBet = Math.floor(Math.min(state.totalCoins, CAP) / STEP) * STEP;
  const canBet = maxBet >= MIN_BET;

  slider.min = MIN_BET;
  slider.max = canBet ? maxBet : MIN_BET;
  slider.step = STEP;
  slider.disabled = !canBet;
  placeBtn.disabled = !canBet;
  document.getElementById('rpsBetMin').textContent = MIN_BET;
  document.getElementById('rpsBetMax').textContent = canBet ? maxBet : MIN_BET;

  const refreshBet = () => {
    const v = parseInt(slider.value) || MIN_BET;
    valueEl.textContent = v;
    document.getElementById('rpsBetWin').textContent = '+' + v;
    document.getElementById('rpsBetLose').textContent = '-' + v;
    const pct = (v - slider.min) / Math.max(1, slider.max - slider.min) * 100;
    slider.style.setProperty('--pct', pct + '%');
    chips.forEach(c => {
      const cv = c.dataset.bet === 'max' ? maxBet : parseInt(c.dataset.bet);
      c.classList.toggle('selected', cv === v);
    });
  };
  slider.value = canBet ? Math.min(100, maxBet) : MIN_BET;
  slider.oninput = refreshBet;
  refreshBet();
  if (!canBet) showRPSToast('You need at least 10 coins to play', true);

  // quick-pick chips just move the slider
  chips.forEach(btn => {
    btn.onclick = () => {
      if (!canBet) return;
      const want = btn.dataset.bet === 'max' ? maxBet : parseInt(btn.dataset.bet);
      if (want > maxBet) { showRPSToast('Not enough coins!', true); return; }
      playSound('rpsSelect');
      slider.value = want;
      refreshBet();
    };
  });

  placeBtn.onclick = () => {
    if (placeBtn.disabled) return;
    const bet = parseInt(slider.value);
    if (!bet || state.totalCoins < bet) {
      showRPSToast('Not enough coins!', true);
      return;
    }
    playSound('rpsBet');
    placeBtn.disabled = true;
    currentRPSBet = bet;
    document.getElementById('rpsCurrentBet').textContent = bet;
    state.totalCoins -= bet;
    if (totalCoinsText) totalCoinsText.textContent = `Coins: ${state.totalCoins}`;
    savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });

    betSelection.classList.add('bet-animating');
    setTimeout(() => {
      betSelection.classList.remove('bet-animating');
      betSelection.classList.add('hidden');
      arena.classList.remove('hidden');
      resetRPSArena();
    }, 500);
  };

  document.querySelectorAll('.rps-action-btn').forEach(btn => {
    btn.onclick = (e) => {
      playSound('rpsSelect');
      document.querySelectorAll('.rps-action-btn').forEach(b => b.disabled = true);
      const playerChoice = parseInt(e.currentTarget.getAttribute('data-choice'));
      playRPSMatch(playerChoice);
    };
  });

  playAgainBtn.onclick = () => {
    if (!canPlayRPS() && !rpsAdsAvailable()) {
      showRPSToast('Daily limit reached! Come back tomorrow.', true);
      return;
    }
    window.openRPSGame();
  };
}

function resetRPSArena() {
  const playerChoice = document.getElementById('rpsPlayerChoice');
  const cpuChoice = document.getElementById('rpsCpuChoice');
  playerChoice.textContent = '❓';
  cpuChoice.textContent = '🐻‍❄️';
  playerChoice.classList.remove('fly-to-center');
  cpuChoice.classList.remove('fly-to-center');

  const resultText = document.getElementById('rpsResultText');
  resultText.textContent = 'VS';
  resultText.style.color = '#ffd166';
  resultText.classList.remove('win-animating');

  document.querySelectorAll('.rps-action-btn').forEach(b => b.disabled = false);
  document.getElementById('rpsPlayAgainBtn').classList.add('hidden');
}

function playRPSMatch(playerChoice) {
  incrementRPSPlays();
  document.getElementById('rpsPlaysText').textContent = `Plays left today: ${getRPSPlaysLeft()}`;

  const cpuChoice = getCPUChoice();
  const emojis = ['🪨', '📄', '✂️'];

  const playerEmojiEl = document.getElementById('rpsPlayerChoice');
  const cpuEmojiEl = document.getElementById('rpsCpuChoice');
  const resultText = document.getElementById('rpsResultText');
  const playAgainBtn = document.getElementById('rpsPlayAgainBtn');

  playerEmojiEl.textContent = emojis[playerChoice];
  cpuEmojiEl.textContent = emojis[cpuChoice];

  playSound('rpsShake'); // hands shaking
  setTimeout(() => playSound('rpsReveal'), 1500);
  playerEmojiEl.classList.add('fly-to-center');
  cpuEmojiEl.classList.add('fly-to-center');
  resultText.textContent = ''; // Clear VS during animation

  setTimeout(() => {
    playerEmojiEl.classList.remove('fly-to-center');
    cpuEmojiEl.classList.remove('fly-to-center');

    const result = playRPS(playerChoice, cpuChoice);

    if (result === RPS_RESULTS.WIN) {
      playSound('rpsWin');
      resultText.textContent = `YOU WIN +${currentRPSBet * 2}!`;
      resultText.style.color = '#4CAF50';
      resultText.classList.add('win-animating');
      state.totalCoins += currentRPSBet * 2;
    } else if (result === RPS_RESULTS.DRAW) {
      playSound('rpsDraw');
      resultText.textContent = `DRAW! Refunded ${currentRPSBet}`;
      resultText.style.color = '#FF9800';
      state.totalCoins += currentRPSBet;
    } else {
      playSound('rpsLose');
      resultText.textContent = `YOU LOSE! -${currentRPSBet}`;
      resultText.style.color = '#F44336';
    }

    const totalCoinsText = document.getElementById('rpsTotalCoins');
    if (totalCoinsText) totalCoinsText.textContent = `Coins: ${state.totalCoins}`;

    savePlayerStats({ totalCoins: state.totalCoins, lastRuns: state.lastRuns });

    setTimeout(() => {
      playAgainBtn.classList.remove('hidden');
    }, 2000);
  }, 2000); // 2 second flying animation
}
