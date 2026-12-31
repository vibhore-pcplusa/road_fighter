import { ctx, W, H, getRoadOffset } from '../core/constants.js';
import { drawRoundedRect, getSpeedKmh } from '../utils/helpers.js';
import { state, ui } from '../core/state.js';
import { COUNTDOWN_GO } from '../game/raceConfig.js';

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

// "Controls Setup" shortcut shown above the dancing title, half the size of the title box.
// Returns its rectangle in canvas coordinates (also used for tap detection in main.js).
// the whole start menu (Controls Setup, title, mode buttons) sits this many px higher than centre
const START_MENU_LIFT = 80;

export function getControlsSetupRect() {
  const titleFontSize = 64, boxPadding = 30;
  ctx.save();
  ctx.font = `bold ${titleFontSize}px sans-serif`;
  const boxW = ctx.measureText("ROAD FIGHTER").width + boxPadding * 2;
  ctx.restore();
  const boxH = titleFontSize + boxPadding * 2;
  const titleBoxY = H / 2 - START_MENU_LIFT - 120 - titleFontSize / 2 - boxPadding;
  const w = boxW / 2, h = boxH / 2;
  return { x: (W - w) / 2, y: titleBoxY - 28 - h, w, h };
}

// Start-screen buttons (Easy, Hard, Single Race), 60% of the original size.
// Shared with the tap handling in main.js so the hit areas always match what is drawn.
export function getStartButtons() {
  const w = 312, h = 66, gap = 14;
  const x = (W - w) / 2;
  const easyY = H / 2 - START_MENU_LIFT - 10;
  const hardY = easyY + h + gap;
  const raceY = hardY + h + gap;
  const race3dY = raceY + h + gap;
  const nfsY = race3dY + h + gap;
  return {
    easy: { x, y: easyY, w, h },
    hard: { x, y: hardY, w, h },
    race: { x, y: raceY, w, h },
    race3d: { x, y: race3dY, w, h },
    nfs: { x, y: nfsY, w, h }
  };
}

export function drawStartScreen() {
  const sb = getStartButtons();

  ctx.save();
  ctx.fillStyle = "rgba(0,0,0,0.45)";
  ctx.fillRect(0, 0, W, H);

  const title = "ROAD FIGHTER";
  const colors = ["#EA4335", "#4285F4", "#FBBC04", "#34A853", "#EA4335", "#4285F4", "#FBBC04", "#34A853", "#EA4335", "#4285F4", "#FBBC04", "#34A853"];
  const titleFontSize = 64;
  const titleY = H / 2 - START_MENU_LIFT - 120;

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

  // Controls Setup shortcut (people often don't know the controls can be changed)
  {
    const r = getControlsSetupRect();
    const pulse = 1 + Math.sin(Date.now() / 350) * 0.025;
    ctx.save();
    ctx.translate(r.x + r.w / 2, r.y + r.h / 2);
    ctx.scale(pulse, pulse);
    const g = ctx.createLinearGradient(0, -r.h / 2, 0, r.h / 2);
    g.addColorStop(0, "#5c6bc0");
    g.addColorStop(1, "#303f9f");
    ctx.fillStyle = g;
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    drawRoundedRect(ctx, -r.w / 2, -r.h / 2, r.w, r.h, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 26px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("🎮 Controls Setup", 0, -9);
    ctx.font = "16px sans-serif";
    ctx.fillStyle = "rgba(255,255,255,0.8)";
    ctx.fillText("Tap to customise", 0, 18);
    ctx.restore();
  }

  const drawStartBtn = (r, color, label) => {
    ctx.fillStyle = color;
    drawRoundedRect(ctx, r.x, r.y, r.w, r.h, 14);
    ctx.fill();
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 25px sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(label, r.x + r.w / 2, r.y + r.h / 2 + 1);
  };
  drawStartBtn(sb.easy, "#00c853", "EASY (Day Only)");
  drawStartBtn(sb.hard, "#EA4335", "HARD (Day/Night)");
  drawStartBtn(sb.race, "#fb8c00", "\uD83C\uDFC1 SINGLE RACE (2 Km)");
  drawStartBtn(sb.race3d, "#7e57c2", "\uD83C\uDFC1 SINGLE RACE (3D)");
  drawStartBtn(sb.nfs, "#00acc1", "\uD83C\uDFCE\uFE0F NFS RACE (3D)");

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
  // Icons instead of words ("Lv:", "Dist:", "Speed:", "Score:") keep the bar short and tidy.
  const drawText = (text, x, align) => {
    ctx.textAlign = align;
    ctx.strokeText(text, x, 30);
    ctx.fillText(text, x, 30);
  };
  const item = (icon, value, x, align) => {
    ctx.textAlign = "left";
    const iconW = 40;
    if (align === "right") {
      const vw = ctx.measureText(value).width;
      x = x - vw - iconW;
    }
    ctx.fillText(icon, x, 30);             // emoji icon (no outline)
    drawText(value, x + iconW, "left");
  };
  item("⭐", String(state.level), 12, "left");
  item("📍", Math.floor(state.distance) + "m", 120, "left");
  item("🏎️", getSpeedKmh(state.speed) + " km/h", 300, "left");
  item("🏆", String(state.score), W - 14, "right");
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
  if (!state.running || state.frames > 240 || state.raceCountdown > COUNTDOWN_GO) return;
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
  if (ui.settings.steerMode === 'tilt') {
    ctx.fillText('\u25C0  TILT LEFT', W * 0.25, H * 0.42);
    ctx.fillText('TILT RIGHT  \u25B6', W * 0.75, H * 0.42);
  } else {
    ctx.fillText('\u25C0  TAP', W * 0.25, H * 0.42);
    ctx.fillText('TAP  \u25B6', W * 0.75, H * 0.42);
  }
  ctx.restore();
}
