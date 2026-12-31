import { ctx, W, H } from '../core/constants.js';
import { state } from '../core/state.js';
import { drawRoundedRect } from '../utils/helpers.js';
import { RACE_DISTANCE, SUPERMAN_AT, PX_PER_METRE, raceSecondsLeft, isNFS } from '../game/race.js';
import { COUNTDOWN_FRAMES, COUNTDOWN_GO, COUNTDOWN_NUM_FRAMES as NUM } from '../game/raceConfig.js';

const ROAD_X = W * 0.05, ROAD_W = W * 0.9;

// Chequered band across the whole road, centred on y.
function drawLine(y, label, labelBelow) {
  const size = 22, rows = 2;
  const top = y - size;
  ctx.save();
  const cols = Math.ceil(ROAD_W / size);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      ctx.fillStyle = (r + c) % 2 ? '#111' : '#fff';
      ctx.fillRect(ROAD_X + c * size, top + r * size, Math.min(size, ROAD_X + ROAD_W - (ROAD_X + c * size)), size);
    }
  }
  ctx.font = 'bold 30px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 5;
  ctx.strokeStyle = 'rgba(0,0,0,0.8)';
  ctx.fillStyle = '#fff';
  const ly = labelBelow ? top + size * rows + 78 : top - 24;
  ctx.strokeText(label, W / 2, ly);
  ctx.fillText(label, W / 2, ly);
  ctx.restore();
}

// Start and finish lines live in the world, so they scroll with the road (drawn under the cars).
export function drawRaceLines() {
  const p = state.player;
  if (!p) return;
  const d = state.distance;
  // the car sits on the start line (centre of the car on the band) and drives away from it
  const startY = p.y + p.height / 2 + d * PX_PER_METRE;
  if (startY - 80 < H) drawLine(startY, 'START', true);
  const finishY = p.y + p.height / 2 + (d - RACE_DISTANCE) * PX_PER_METRE;
  if (finishY > -90 && finishY < H + 60) drawLine(finishY, 'FINISH');
}

// Superman, flying head-first up the road (cape trailing behind him).
export function drawSuperman() {
  const s = state.superman;
  if (!s) return;
  ctx.save();
  // speed trail streaming out behind him (below, since he is flying up the screen)
  const tr = ctx.createLinearGradient(0, s.y, 0, s.y + 340);
  tr.addColorStop(0, 'rgba(160,220,255,0.75)');
  tr.addColorStop(1, 'rgba(160,220,255,0)');
  ctx.fillStyle = tr;
  for (const dx of [-13, -4.5, 4.5, 13]) {
    ctx.fillRect(s.x + dx - 2, s.y + 30, 4, 250 + (dx % 2 ? 60 : 0));
  }
  ctx.translate(s.x, s.y);
  ctx.scale(0.575, 1.15); // half as wide as before
  // glow so he stands out
  const g = ctx.createRadialGradient(0, 0, 10, 0, 0, 80);
  g.addColorStop(0, 'rgba(255,230,102,0.55)');
  g.addColorStop(1, 'rgba(255,230,102,0)');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.fill();
  // cape (behind = lower on screen), fluttering
  const flap = Math.sin(s.age / 1.5) * 10;
  ctx.fillStyle = '#d32f2f';
  ctx.beginPath();
  ctx.moveTo(-22, 8);
  ctx.quadraticCurveTo(-34 + flap, 50, -14, 74);
  ctx.lineTo(14, 74);
  ctx.quadraticCurveTo(34 + flap, 50, 22, 8);
  ctx.closePath(); ctx.fill();
  // legs
  ctx.fillStyle = '#1565c0';
  drawRoundedRect(ctx, -16, 26, 13, 38, 6); ctx.fill();
  drawRoundedRect(ctx, 3, 26, 13, 38, 6); ctx.fill();
  // boots
  ctx.fillStyle = '#c62828';
  drawRoundedRect(ctx, -17, 58, 15, 10, 4); ctx.fill();
  drawRoundedRect(ctx, 2, 58, 15, 10, 4); ctx.fill();
  // torso
  ctx.fillStyle = '#1976d2';
  drawRoundedRect(ctx, -22, -12, 44, 44, 12); ctx.fill();
  // belt
  ctx.fillStyle = '#ffd600';
  ctx.fillRect(-22, 24, 44, 5);
  // outstretched arms (flying pose, fists forward)
  ctx.fillStyle = '#1976d2';
  drawRoundedRect(ctx, -34, -34, 13, 38, 6); ctx.fill();
  drawRoundedRect(ctx, 21, -34, 13, 38, 6); ctx.fill();
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath(); ctx.arc(-27.5, -36, 7, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(27.5, -36, 7, 0, Math.PI * 2); ctx.fill();
  // head + hair
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath(); ctx.arc(0, -24, 14, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1a1a1a';
  ctx.beginPath(); ctx.arc(0, -27, 14, Math.PI, Math.PI * 2); ctx.fill();
  // big S emblem filling the chest (drawn wider than tall to offset the thin body scale)
  ctx.fillStyle = '#ffd600';
  ctx.beginPath();
  ctx.moveTo(-21, -11); ctx.lineTo(21, -11); ctx.lineTo(17, 18); ctx.lineTo(0, 31); ctx.lineTo(-17, 18);
  ctx.closePath(); ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = '#c62828'; ctx.stroke();
  ctx.save();
  ctx.scale(1.6, 1);
  ctx.fillStyle = '#c62828';
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('S', 0, 9);
  ctx.restore();
  ctx.restore();
}

// Vertical progress bar on the right edge + countdown timer chip.
export function drawRaceHUD(images) {
  const barX = W - 22;
  const top = 210, bottom = H - 430; // starts below the settings gear
  const frac = Math.max(0, Math.min(1, state.distance / RACE_DISTANCE));

  ctx.save();
  // backdrop
  ctx.fillStyle = 'rgba(0,0,0,0.55)';
  drawRoundedRect(ctx, barX - 17, top - 34, 34, bottom - top + 68, 17);
  ctx.fill();
  // track
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  drawRoundedRect(ctx, barX - 4, top, 8, bottom - top, 4);
  ctx.fill();
  // filled part (from the start at the bottom up to the car)
  const carY = bottom - (bottom - top) * frac;
  ctx.fillStyle = '#4cd964';
  drawRoundedRect(ctx, barX - 4, carY, 8, bottom - carY, 4);
  ctx.fill();
  // halfway marker (Superman)
  if (!isNFS(state)) SUPERMAN_AT.forEach((at, i) => {
    const midY = bottom - (bottom - top) * (at / RACE_DISTANCE);
    ctx.fillStyle = state.supermanSpawned > i ? '#9e9e9e' : '#1976d2';
    ctx.beginPath(); ctx.arc(barX, midY, 9, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffd600';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('S', barX, midY + 1);
  });
  // NFS: a dot for every rival on the progress bar
  if (isNFS(state)) {
    for (const r of state.rivals) {
      const f = Math.max(0, Math.min(1, r.dist / RACE_DISTANCE));
      ctx.fillStyle = '#' + r.color.toString(16).padStart(6, '0');
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(barX, bottom - (bottom - top) * f, 7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }
  // flags
  ctx.font = '20px sans-serif';
  ctx.fillText('\uD83C\uDFC1', barX, top - 18);   // finish
  ctx.fillText('\uD83D\uDEA6', barX, bottom + 20); // start
  // mini car
  const img = images && (images[state.selectedCar] || images.mycar);
  const cw = 18, ch = 32;
  ctx.save();
  ctx.translate(barX, carY);
  if (state.selectedCar === 'green' || state.selectedCar === 'blue') ctx.rotate(Math.PI);
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 4;
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, -cw / 2, -ch / 2, cw, ch);
  } else {
    ctx.fillStyle = '#ff5252';
    ctx.fillRect(-cw / 2, -ch / 2, cw, ch);
  }
  ctx.restore();

  if (isNFS(state)) { drawNFSChip(); ctx.restore(); return; }
  // timer chip
  const left = raceSecondsLeft(state);
  const low = left <= 10;
  const pulse = low && Math.floor(state.frames / 15) % 2 === 0;
  const chipW = 170, chipH = 44, chipX = 372, chipY = 50; // between the shield chip and the settings gear
  ctx.fillStyle = low ? (pulse ? 'rgba(244,67,54,0.95)' : 'rgba(183,28,28,0.9)') : 'rgba(0,0,0,0.65)';
  drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 22);
  ctx.fill();
  ctx.strokeStyle = low ? '#fff' : 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('\u23F1 ' + (low ? left.toFixed(1) : Math.ceil(left)) + 's', chipX + chipW / 2, chipY + chipH / 2 + 1);
  ctx.restore();
}

// 3 - 2 - 1 - GO! while the car waits on the start line.
export function drawRaceCountdown() {
  const r = state.raceCountdown;
  if (!r || r <= 0) return;
  const go = r <= COUNTDOWN_GO;
  const idx = go ? 3 : Math.floor((COUNTDOWN_FRAMES - r) / NUM); // 0,1,2 = "3","2","1"
  const label = go ? 'GO!' : String(3 - idx);
  const phaseLen = go ? COUNTDOWN_GO : NUM;
  const start = go ? COUNTDOWN_GO : COUNTDOWN_FRAMES - idx * NUM;
  const t = Math.min(1, (start - r) / phaseLen); // 0..1 within this number
  const scale = 1.5 - 0.5 * Math.min(1, t * 3);   // pops in, then settles
  const alpha = label === 'GO!' ? 1 - t * t : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(W / 2, H * 0.33);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + (go ? 150 : 220) + 'px sans-serif';
  ctx.lineWidth = 14;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,0.85)';
  ctx.shadowColor = go ? 'rgba(76,217,100,0.9)' : 'rgba(255,214,0,0.8)';
  ctx.shadowBlur = 30;
  ctx.fillStyle = go ? '#4cd964' : '#ffd600';
  ctx.strokeText(label, 0, 0);
  ctx.fillText(label, 0, 0);
  ctx.restore();
  if (!go) {
    ctx.save();
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.8)';
    ctx.lineWidth = 6;
    ctx.strokeText('Get ready!', W / 2, H * 0.33 + 150);
    ctx.fillText('Get ready!', W / 2, H * 0.33 + 150);
    ctx.restore();
  }
}

const ORD = ['1ST', '2ND', '3RD', '4TH', '5TH', '6TH'];
// NFS Race: race position chip (where the timer sits in the other race modes)
function drawNFSChip() {
  const pos = state.nfsPos || 1;
  const total = (state.rivals ? state.rivals.length : 5) + 1;
  const chipW = 170, chipH = 44, chipX = 372, chipY = 50;
  ctx.fillStyle = pos === 1 ? 'rgba(255,193,7,0.95)' : 'rgba(0,0,0,0.65)';
  drawRoundedRect(ctx, chipX, chipY, chipW, chipH, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.6)'; ctx.lineWidth = 2; ctx.stroke();
  ctx.fillStyle = pos === 1 ? '#1b1b1b' : '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('\uD83C\uDFC1 ' + ORD[Math.min(5, pos - 1)] + ' / ' + total, chipX + chipW / 2, chipY + chipH / 2 + 1);
}
