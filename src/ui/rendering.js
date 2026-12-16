import { ctx, W, H, getRoadOffset } from '../core/constants.js';
import { drawRoundedRect, getSpeedKmh } from '../utils/helpers.js';
import { state, ui } from '../core/state.js';

export function drawRoad() {
  ctx.fillStyle = "brown";
  ctx.fillRect(0, 0, W, H);

  // Road is centred with an equal footpath on both sides.
  const roadW = W * 0.9;
  const roadX = W * 0.05;
  ctx.fillStyle = "gray";
  ctx.fillRect(roadX, 0, roadW, H);

  ctx.strokeStyle = "#bfbfbf";
  ctx.lineWidth = 6;
  ctx.setLineDash([50, 110]);
  ctx.lineDashOffset = -getRoadOffset();
  ctx.beginPath();
  ctx.moveTo(W / 3, 0);
  ctx.lineTo(W / 3, H);
  ctx.moveTo(2 * W / 3, 0);
  ctx.lineTo(2 * W / 3, H);
  ctx.stroke();
  ctx.setLineDash([]);
}

export function drawStartScreen() {
  const btnW = 520;
  const btnH = 110;
  const btnX = (W - btnW) / 2;
  const easyBtnY = H / 2 + 10;
  const hardBtnY = easyBtnY + btnH + 28;

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, 0, W, H);

  const title = "ROAD FIGHTER";
  const colors = ["#EA4335", "#4285F4", "#FBBC04", "#34A853", "#EA4335", "#4285F4", "#FBBC04", "#34A853", "#EA4335", "#4285F4", "#FBBC04", "#34A853"];
  const titleFontSize = 64;
  const titleY = H / 2 - 120;

  ctx.font = `bold ${titleFontSize}px sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const titleWidth = ctx.measureText(title).width;
  const boxPadding = 30;
  const boxX = W / 2 - titleWidth / 2 - boxPadding;
  const boxY = titleY - titleFontSize / 2 - boxPadding;
  const boxW = titleWidth + boxPadding * 2;
  const boxH = titleFontSize + boxPadding * 2;

  ctx.fillStyle = "rgba(255, 255, 255, 0.1)";
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  drawRoundedRect(ctx, boxX, boxY, boxW, boxH, 15);
  ctx.fill();
  ctx.stroke();

  let xOffset = W / 2 - titleWidth / 2;
  const timeOffset = Date.now() / 150; // Speed of the dance
  
  for (let i = 0; i < title.length; i++) {
    const char = title[i];
    ctx.fillStyle = colors[i % colors.length];
    
    // Calculate a bouncing wave effect for each letter
    const waveY = titleY + Math.sin(i * 0.5 + timeOffset) * 12;
    
    ctx.fillText(char, xOffset + ctx.measureText(title.substring(0, i)).width + ctx.measureText(char).width / 2, waveY);
  }

  // Easy Button
  ctx.fillStyle = "#00c853";
  drawRoundedRect(ctx, btnX, easyBtnY, btnW, btnH, 20);
  ctx.fill();

  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = "#fff";
  ctx.font = "bold 42px sans-serif";
  ctx.fillText("EASY (Day Only)", W / 2, easyBtnY + btnH/2 + 2);

  // Hard Button
  ctx.fillStyle = "#EA4335";
  drawRoundedRect(ctx, btnX, hardBtnY, btnW, btnH, 20);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#fff";
  ctx.fillText("HARD (Day/Night)", W / 2, hardBtnY + btnH/2 + 2);

  ctx.restore();
}

export function drawHUD() {
  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.65)";
  ctx.fillRect(0, 0, W, 38);

  // Bold yellow text with a dark outline so it stays readable on any road colour.
  ctx.font = "bold 30px Arial";
  ctx.lineWidth = 4;
  ctx.lineJoin = "round";
  ctx.strokeStyle = "rgba(0,0,0,0.85)";
  ctx.fillStyle = "#ffe600";
  const drawText = (text, x, align) => {
    ctx.textAlign = align;
    ctx.strokeText(text, x, 30);
    ctx.fillText(text, x, 30);
  };
  drawText("Lv: " + state.level, 10, "left");
  drawText("Dist: " + Math.floor(state.distance) + "m", 87, "left");
  drawText("Speed: " + getSpeedKmh(state.speed) + " km/h", W / 2, "center");
  drawText("Score: " + state.score, W - 70, "right");
  ctx.restore();
}

export function drawLoadingScreen(pct) {
  ctx.clearRect(0, 0, W, H);
  ctx.fillStyle = '#111';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#fff';
  ctx.font = '30px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Loading ' + pct + '%', W / 2, H / 2 - 40);

  const bw = Math.min(600, W * 0.7);
  const bh = 24;
  const bx = (W - bw) / 2;
  const by = H / 2 + 20;
  ctx.fillStyle = '#333';
  ctx.fillRect(bx, by, bw, bh);
  ctx.fillStyle = '#0a8';
  ctx.fillRect(bx, by, Math.round(bw * pct / 100), bh);
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.strokeRect(bx, by, bw, bh);
}

// Brief hint at the start of a run explaining the tap-to-steer zones.
export function drawSteerHint() {
  if (!state.running || state.frames > 240) return;
  const alpha = Math.min(1, (240 - state.frames) / 60) * 0.85;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 3;
  ctx.setLineDash([14, 14]);
  ctx.beginPath();
  ctx.moveTo(W / 2, 140);
  ctx.lineTo(W / 2, H - 330);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.font = 'bold 40px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 6;
  ctx.fillText('\u25C0  TAP', W * 0.25, H * 0.42);
  ctx.fillText('TAP  \u25B6', W * 0.75, H * 0.42);
  ctx.restore();
}
