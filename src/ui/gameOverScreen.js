import { ctx, W, H } from '../core/constants.js';
import { drawRoundedRect } from '../utils/helpers.js';
import { state, ui } from '../core/state.js';
import { isRace, is3D, isNFS, raceSecondsUsed, REVIVE_TIME_SECONDS, REVIVE_SHIELD_SECONDS } from '../game/race.js';

// Canvas-space rectangle of the name box (the DOM <input> is laid exactly over it).
export function getNamePromptRect() {
  const panelW = Math.min(520, W - 40);
  const panelH = 380;
  const panelX = (W - panelW) / 2;
  const panelY = (H - panelH) / 2 - 150;
  return { x: panelX + 24, y: panelY + 210, w: panelW - 48, h: 64 };
}

export function drawGameOverOverlay(drawExplosion) {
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

  ctx.save();
  ctx.fillStyle = "rgba(3, 8, 18, 0.76)";
  ctx.fillRect(0, 0, W, H);

  ctx.save();
  const panelGradient = ctx.createLinearGradient(0, panelY, 0, panelY + panelH);
  panelGradient.addColorStop(0, "#223255");
  panelGradient.addColorStop(1, "#0d1426");
  ctx.fillStyle = panelGradient;
  ctx.strokeStyle = (isNFS(state) ? (state.nfsPos || 6) <= 3 : (isRace(state) && state.raceResult === 'win')) ? "#4cd964" : "#ffcf5c";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 24);
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // The name-entry variant needs more room below the header, so it uses tighter header spacing.
  const entry = ui.showHighScorePrompt;
  const titleOff = entry ? 72 : 90;
  const distOff = entry ? 106 : 140;
  const scoreOff = entry ? 144 : 188;

  const race = isRace(state);
  const won = race && state.raceResult === 'win';
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffffff";
  let distanceText;
  if (state.distance >= 1000) {
    distanceText = "Distance: " + (Math.floor(state.distance / 100) / 10).toFixed(1) + " Km";
  } else {
    distanceText = "Distance: " + Math.floor(state.distance) + " m";
  }

  if (isNFS(state)) {
    // NFS Race result: your finishing place among six racers
    const pos = state.nfsPos || 6;
    const names = ['1ST PLACE!', '2ND PLACE', '3RD PLACE', '4TH PLACE', '5TH PLACE', '6TH PLACE'];
    ctx.fillStyle = pos === 1 ? '#ffd54f' : pos <= 3 ? '#7CFC9A' : '#ffffff';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(names[Math.min(5, pos - 1)], W / 2, panelY + 84);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(pos === 1 ? '\uD83C\uDFC6 NFS Race champion!' : pos <= 3 ? '\uD83E\uDD48 On the podium!' : 'Rivals were faster this time', W / 2, panelY + 126);
    ctx.fillStyle = '#87CEEB';
    ctx.font = '24px sans-serif';
    ctx.fillText('2 Km in ' + (Math.round(raceSecondsUsed(state) * 10) / 10) + 's  \u2022  beat ' + (6 - pos) + ' of 5 rivals', W / 2, panelY + 164);
    ctx.fillStyle = '#cfe8ff';
    ctx.font = '22px sans-serif';
    ctx.fillText('Prize +' + (state.nfsPrize || 0) + ' coins', W / 2, panelY + 196);
    ctx.fillStyle = '#ffd166';
    ctx.font = '30px sans-serif';
    ctx.fillText('Final Score: ' + state.score, W / 2, panelY + 238);
  } else if (won) {
    // Single race, finished in time
    const used = Math.round(raceSecondsUsed(state) * 10) / 10;
    const times = (state.lastRuns || []).filter((r) => r.mode === 'race' && r.won && !!r.d3 === is3D(state)).map((r) => r.time);
    const best = times.length ? Math.min(...times) : used;
    ctx.fillStyle = "#7CFC9A";
    ctx.font = "bold 40px sans-serif";
    ctx.fillText("CONGRATULATIONS!", W / 2, panelY + 84);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText("\uD83C\uDFC6 You win!" + (is3D(state) ? "  (3D)" : ""), W / 2, panelY + 126);
    ctx.fillStyle = "#87CEEB";
    ctx.font = "24px sans-serif";
    ctx.fillText("2 Km in " + used + "s  \u2022  Best " + best + "s", W / 2, panelY + 164);
    ctx.fillStyle = "#cfe8ff";
    ctx.font = "22px sans-serif";
    ctx.fillText("Time bonus +" + (state.raceBonus || 0), W / 2, panelY + 196);
    ctx.fillStyle = "#ffd166";
    ctx.font = "30px sans-serif";
    ctx.fillText("Final Score: " + state.score, W / 2, panelY + 238);
  } else {
    ctx.font = "bold 54px sans-serif";
    ctx.fillText("GAME OVER", W / 2, panelY + titleOff);
    ctx.fillStyle = "#87CEEB";
    ctx.font = "24px sans-serif";
    const reason = race ? (state.raceResult === 'timeup' ? "Time's up!  " : "You crashed!  ") : "";
    ctx.fillText(reason + distanceText, W / 2, panelY + distOff);
    ctx.fillStyle = "#ffd166";
    ctx.font = "30px sans-serif";
    ctx.fillText("Final Score: " + state.score, W / 2, panelY + scoreOff);
  }

  if (ui.showHighScorePrompt) {
    drawHighScorePrompt(panelX, panelY, panelW, panelH);
  } else {
    ctx.fillStyle = "#dbe7ff";
    ctx.font = "28px sans-serif";
    ctx.fillText(isNFS(state) ? ((state.nfsPos || 6) === 1 ? "Defend your title!" : "Beat them next time!") : race ? (won ? "Can you go even faster?" : "Try again, you can make it!") : "Tap the button below to race again", W / 2, panelY + (won || isNFS(state) ? 268 : 242));

    ctx.fillStyle = "#ff5d73";
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, buttonX, buttonY, buttonW, buttonH, 18);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px sans-serif";
    ctx.fillText(race ? ((won || isNFS(state)) ? "Race Again" : "Try Again") : "Restart", W / 2, buttonY + 39);
  }

  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.arc(closeX, closeY, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#0d1426";
  ctx.font = "bold 28px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("X", closeX, closeY + 8);
  ctx.restore();

  drawExplosion();
}

function drawHighScorePrompt(panelX, panelY, panelW, panelH) {
  const promptX = panelX + 24;
  const promptWidth = panelW - 48;
  const promptY = panelY + 210;
  const promptHeight = 64;
  const saveX = W / 2 - 160 - 10;
  const cancelX = W / 2 + 10;
  const promptBtnY = panelY + panelH - 90; // matches the tap area in main.js

  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('Congratulations! 🎉 New High Score', W / 2, panelY + 188);

  // Bright input box
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(promptX, promptY, promptWidth, promptHeight);
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.strokeRect(promptX, promptY, promptWidth, promptHeight);

  ctx.fillStyle = '#000000';
  ctx.font = '26px sans-serif';
  ctx.textAlign = 'left';
  const displayText = ui.saveName || 'Tap here to type your name';
  ctx.fillText(displayText, promptX + 14, promptY + 38);

  // Cursor
  if (ui.inputActive) {
    const now = Date.now();
    if (now - ui.lastCursorToggle > 500) {
      ui.cursorVisible = !ui.cursorVisible;
      ui.lastCursorToggle = now;
    }
    if (ui.cursorVisible) {
      const textWidth = ctx.measureText(ui.saveName || '').width;
      const cursorX = promptX + 14 + textWidth + 2;
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cursorX, promptY + 16);
      ctx.lineTo(cursorX, promptY + 48);
      ctx.stroke();
    }
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(43,190,120,0.96)';
  drawRoundedRect(ctx, saveX, promptBtnY, 160, 52, 18);
  ctx.fill();
  ctx.strokeStyle = '#eff8ff';
  ctx.stroke();
  ctx.fillStyle = '#0d1426';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Save', saveX + 80, promptBtnY + 34);

  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  drawRoundedRect(ctx, cancelX, promptBtnY, 160, 52, 18);
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.fillText('Cancel', cancelX + 80, promptBtnY + 34);
}

// Canvas rectangles of the revive prompt (shared with the tap handling in main.js)
export function getReviveRects() {
  const panelW = Math.min(520, W - 40);
  const panelH = 400;
  const panelX = (W - panelW) / 2;
  const panelY = (H - panelH) / 2 - 150;
  return {
    panel: { x: panelX, y: panelY, w: panelW, h: panelH },
    watch: { x: W / 2 - 150, y: panelY + panelH - 150, w: 300, h: 64 },
    cancel: { x: W / 2 - 110, y: panelY + panelH - 70, w: 220, h: 48 }
  };
}

// Shown right after a crash / time-up in a Single Race, before the run is really over.
export function drawReviveOffer(drawExplosion) {
  const r = getReviveRects();
  const crash = state.reviveOffer && state.reviveOffer.reason === 'crash';
  ctx.save();
  ctx.fillStyle = 'rgba(3, 8, 18, 0.76)';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, r.panel.y, 0, r.panel.y + r.panel.h);
  g.addColorStop(0, '#223255');
  g.addColorStop(1, '#0d1426');
  ctx.fillStyle = g;
  ctx.strokeStyle = '#ffcf5c';
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, r.panel.x, r.panel.y, r.panel.w, r.panel.h, 24);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText(crash ? 'YOU CRASHED!' : "TIME'S UP!", W / 2, r.panel.y + 76);
  ctx.fillStyle = '#87CEEB';
  ctx.font = '24px sans-serif';
  ctx.fillText('Distance: ' + Math.floor(state.distance) + ' m  of  2000 m', W / 2, r.panel.y + 116);
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('Watch an ad to revive?', W / 2, r.panel.y + 170);
  ctx.fillStyle = '#cfe8ff';
  ctx.font = '22px sans-serif';
  ctx.fillText(crash ? 'Back on the road with a ' + REVIVE_SHIELD_SECONDS + 's shield'
                     : '+' + REVIVE_TIME_SECONDS + ' seconds on the clock', W / 2, r.panel.y + 204);
  if (ui.reviveMsg) {
    ctx.fillStyle = '#ff8a80';
    ctx.font = '19px sans-serif';
    ctx.fillText(ui.reviveMsg, W / 2, r.panel.y + 228);
  }

  const w = r.watch;
  const busy = !!ui.reviveBusy;
  ctx.fillStyle = busy ? '#6b8f6b' : '#2e9e4f';
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, w.x, w.y, w.w, w.h, 18);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(busy ? 'Loading ad...' : '\u25B6  Watch Ad & Revive', W / 2, w.y + 41);

  const c = r.cancel;
  ctx.fillStyle = 'rgba(255,255,255,0.12)';
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  drawRoundedRect(ctx, c.x, c.y, c.w, c.h, 14);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#dbe7ff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('No thanks', W / 2, c.y + 32);
  ctx.restore();
  if (drawExplosion) drawExplosion();
}
