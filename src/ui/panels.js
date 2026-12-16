import { ctx, W, H } from '../core/constants.js';
import { drawRoundedRect } from '../utils/helpers.js';
import { state, ui } from '../core/state.js';
import { getImages } from '../assets/imageLoader.js';
import { loadDailyData, getMissionTarget, getMissionReward, getLoginReward } from '../utils/dailyTracker.js';

function getAppVersionText() {
  if (window.appVersion) {
    return 'App: ' + window.appVersion;
  }

  if (window.AndroidApp && typeof window.AndroidApp.getAppVersion === 'function') {
    try {
      const version = window.AndroidApp.getAppVersion();
      if (version) return 'App: ' + version;
    } catch (error) {
      // Ignore bridge errors and fall back to default value.
    }
  }

  return 'App: unknown';
}

export const LEADERS_PANEL = { w: 640, h: 790 };

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function fitText(text, maxW) {
  if (ctx.measureText(text).width <= maxW) return text;
  while (text.length > 1 && ctx.measureText(text + '…').width > maxW) text = text.slice(0, -1);
  return text + '…';
}

export function drawLeadersPanel() {
  const { w, h } = LEADERS_PANEL;
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.save();

  // dim everything behind the panel
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, W, H);

  // card
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 30;
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#1b2a4a');
  bg.addColorStop(1, '#0d1427');
  ctx.fillStyle = bg;
  roundRectPath(x, y, w, h, 28);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#f5c518';
  ctx.lineWidth = 3;
  roundRectPath(x, y, w, h, 28);
  ctx.stroke();

  // title
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5c518';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('🏆 LEADERBOARD', x + w / 2, y + 62);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '22px sans-serif';
  ctx.fillText('Top 10 players', x + w / 2, y + 108);

  // close button (inside the card)
  const cx = x + w - 48, cy = y + 48;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9);
  ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9);
  ctx.stroke();

  const list = state.leaders && state.leaders.length ? state.leaders : [];
  if (!list.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '28px sans-serif';
    ctx.fillText('No scores yet.', x + w / 2, y + h / 2 - 20);
    ctx.fillText('Play to save your best run!', x + w / 2, y + h / 2 + 24);
    ctx.restore();
    return;
  }

  // column headers
  const colRank = x + 62, colName = x + 118, colScore = x + 410, colDate = x + w - 36;
  const headY = y + 158;
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = 'bold 20px sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('RANK', colRank, headY);
  ctx.textAlign = 'left';   ctx.fillText('PLAYER', colName, headY);
  ctx.textAlign = 'right';  ctx.fillText('SCORE', colScore, headY);
  ctx.fillText('DATE', colDate, headY);
  ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 28, headY + 22); ctx.lineTo(x + w - 28, headY + 22); ctx.stroke();

  const medals = ['#ffd700', '#cfd8e3', '#e0905a'];
  const rowH = 58, firstY = headY + 36;
  const maxRows = Math.min(10, list.length);
  const fmt = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', day: 'numeric', month: 'short', year: '2-digit' });
  for (let i = 0; i < maxRows; i++) {
    const it = list[i];
    const top = firstY + i * rowH;
    const mid = top + rowH / 2 - 4;
    // row background
    ctx.fillStyle = i < 3 ? 'rgba(245,197,24,' + (0.16 - i * 0.04) + ')' : (i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)');
    roundRectPath(x + 22, top, w - 44, rowH - 6, 12);
    ctx.fill();
    // rank
    if (i < 3) {
      ctx.fillStyle = medals[i];
      ctx.beginPath(); ctx.arc(colRank, mid, 19, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1b2a4a'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), colRank, mid + 1);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = 'bold 24px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(String(i + 1), colRank, mid + 1);
    }
    // name
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.font = (i < 3 ? 'bold ' : '') + '26px sans-serif';
    ctx.fillText(fitText(String(it.name), 190), colName, mid + 1);
    // score
    ctx.textAlign = 'right';
    ctx.fillStyle = i < 3 ? medals[i] : '#7fe3ff';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText(String(it.score), colScore, mid + 1);
    // date
    ctx.fillStyle = 'rgba(255,255,255,0.6)';
    ctx.font = '20px sans-serif';
    const d = new Date(it.created_at);
    ctx.fillText(isNaN(d) ? '' : fmt.format(d), colDate, mid + 1);
  }
  ctx.restore();
}

// ---- Controls Setup panel (speed mode + steering mode) ----
export const SETTINGS_PANEL = { w: 640, h: 800 };

const SETTINGS_SECTIONS = [
  {
    key: 'speedMode', title: 'SPEED',
    options: [
      { value: 'auto', label: 'AUTO', desc: 'Recommended. The game controls your speed and it rises with every level. No pedals.' },
      { value: 'manual', label: 'MANUAL', desc: 'You control speed with the accelerator ▲ and brake ▼ buttons. Speed holds when you let go.' }
    ]
  },
  {
    key: 'steerMode', title: 'STEERING',
    options: [
      { value: 'lane', label: 'LANE', desc: 'Recommended. Each tap snaps the car to the next lane. Easy and precise.' },
      { value: 'free', label: 'FREE', desc: 'Hold left or right to slide the car pixel by pixel. Release to stop.' }
    ]
  }
];

function settingsLayout() {
  const { w, h } = SETTINGS_PANEL;
  const x = (W - w) / 2, y = (H - h) / 2;
  const boxes = [];
  SETTINGS_SECTIONS.forEach((sec, si) => {
    const top = y + 150 + si * 315;
    const btnW = (w - 80 - 20) / 2;
    sec.options.forEach((opt, oi) => {
      boxes.push({ key: sec.key, value: opt.value, label: opt.label, desc: opt.desc,
        x: x + 40 + oi * (btnW + 20), y: top + 44, w: btnW, h: 84, secTop: top, secTitle: sec.title, oi });
    });
  });
  return { x, y, w, h, boxes };
}

export function settingsHitTest(px, py) {
  const L = settingsLayout();
  const cx = L.x + L.w - 48, cy = L.y + 48;
  if (Math.hypot(px - cx, py - cy) <= 40) return 'close';
  if (px < L.x || px > L.x + L.w || py < L.y || py > L.y + L.h) return 'close';
  for (const b of L.boxes) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return { key: b.key, value: b.value };
  }
  return null;
}

function wrapLines(text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const wd of words) {
    const t = line ? line + ' ' + wd : wd;
    if (ctx.measureText(t).width > maxW && line) { lines.push(line); line = wd; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export function drawSettingsPanel() {
  const L = settingsLayout();
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, W, H);

  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 30;
  const bg = ctx.createLinearGradient(0, L.y, 0, L.y + L.h);
  bg.addColorStop(0, '#1b2a4a');
  bg.addColorStop(1, '#0d1427');
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, L.x, L.y, L.w, L.h, 28);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#f5c518';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5c518';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('CONTROLS SETUP', L.x + L.w / 2, L.y + 62);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '22px sans-serif';
  ctx.fillText('Pick how you want to drive', L.x + L.w / 2, L.y + 106);

  const cx = L.x + L.w - 48, cy = L.y + 48;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9);
  ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9);
  ctx.stroke();

  let lastTop = null;
  for (const b of L.boxes) {
    if (b.secTop !== lastTop) {
      lastTop = b.secTop;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = 'bold 22px sans-serif';
      ctx.fillText(b.secTitle, L.x + 44, b.secTop + 16);
    }
    const on = ui.settings[b.key] === b.value;
    ctx.fillStyle = on ? '#f5c518' : 'rgba(255,255,255,0.1)';
    drawRoundedRect(ctx, b.x, b.y, b.w, b.h, 18);
    ctx.fill();
    if (!on) { ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 2; ctx.stroke(); }
    ctx.fillStyle = on ? '#1b2a4a' : '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText((on ? '✓ ' : '') + b.label, b.x + b.w / 2, b.y + b.h / 2 + 1);
    if (on) {
      // description of the selected option
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '24px sans-serif';
      ctx.textAlign = 'left';
      const lines = wrapLines(b.desc, L.w - 88);
      lines.forEach((ln, i) => ctx.fillText(ln, L.x + 44, b.y + b.h + 36 + i * 32));
    }
  }
  ctx.restore();
}


export const HELP_PANEL = { w: 640, h: 1000 };

export function drawControlsPanel() {
  const { w, h } = HELP_PANEL;
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, W, H);

  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 30;
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#1b2a4a');
  bg.addColorStop(1, '#0d1427');
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, x, y, w, h, 28);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = '#f5c518';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5c518';
  ctx.font = 'bold 46px sans-serif';
  ctx.fillText('HOW TO PLAY', x + w / 2, y + 62);
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.font = '22px sans-serif';
  ctx.fillText('Drive far, dodge traffic, collect coins', x + w / 2, y + 106);

  // close button
  const cx = x + w - 48, cy = y + 48;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(cx, cy, 24, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9);
  ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9);
  ctx.stroke();

  const rows = [
    { icon: '👆', color: '#4fc3f7', title: 'Steer', text: 'Tap the left or right half of the screen' },
    { icon: '🚦', color: '#81c784', title: 'Speed', text: 'Rises each level. Manual mode in Controls Setup' },
    { icon: '🏁', color: '#ffb74d', title: 'Levels', text: 'Level up every 400m, traffic gets faster' },
    { icon: '🔫', color: '#ef5350', title: 'Shoot', text: 'Gun hits cars only (bonus points). Not potholes' },
    { icon: '⭐', color: '#4fc3f7', title: 'Power-ups', text: 'S = shield 10s. L = laser clears the road' },
    { icon: '🚀', color: '#81c784', title: 'Missile', text: 'Pick one up, tap the rocket to fire it straight' },
    { icon: '🪙', color: '#ffd54f', title: 'Coins', text: 'Collect coins, spend them in the Shop' },
    { icon: '⚠️', color: '#bdbdbd', title: 'Avoid', text: 'Cars and potholes end your run' }
  ];
  const rowH = 96, top = y + 142;
  rows.forEach((r, i) => {
    const ry = top + i * rowH;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)';
    drawRoundedRect(ctx, x + 22, ry, w - 44, rowH - 10, 16);
    ctx.fill();
    // icon badge
    ctx.fillStyle = r.color;
    ctx.globalAlpha = 0.22;
    ctx.beginPath(); ctx.arc(x + 80, ry + (rowH - 10) / 2, 32, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#fff';
    ctx.font = '36px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(r.icon, x + 80, ry + (rowH - 10) / 2 + 2);
    // text
    ctx.textAlign = 'left';
    ctx.fillStyle = r.color;
    ctx.font = 'bold 26px sans-serif';
    ctx.fillText(r.title, x + 134, ry + 28);
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.font = '21px sans-serif';
    ctx.fillText(fitText(r.text, w - 134 - 40), x + 134, ry + 62);
  });

  // footer
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.font = '20px sans-serif';
  ctx.fillText('Developed by Vibhore Jain', x + w / 2, y + h - 62);
  ctx.fillText('vibhore.mit@gmail.com', x + w / 2, y + h - 32);

  ctx.restore();
}

// ---- shared look for Stats / Shop (same navy + gold theme as Leaderboard, Help, Controls Setup) ----
function drawPanelFrame(x, y, w, h, title, accent) {
  ctx.fillStyle = 'rgba(0,0,0,0.72)';
  ctx.fillRect(0, 0, W, H);
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 30;
  const bg = ctx.createLinearGradient(0, y, 0, y + h);
  bg.addColorStop(0, '#1b2a4a');
  bg.addColorStop(1, '#0d1427');
  ctx.fillStyle = bg;
  drawRoundedRect(ctx, x, y, w, h, 28);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = accent;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = accent;
  ctx.font = 'bold 38px sans-serif';
  ctx.fillText(title, x + 30, y + 44);
  // close button (centre = x + w - 40, y + 40)
  const cx = x + w - 40, cy = y + 40;
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.beginPath(); ctx.arc(cx, cy, 22, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy - 8); ctx.lineTo(cx + 8, cy + 8);
  ctx.moveTo(cx + 8, cy - 8); ctx.lineTo(cx - 8, cy + 8);
  ctx.stroke();
}

function drawCoinPill(rightX, cy) {
  const text = Number(state.totalCoins || 0).toLocaleString('en-US');
  ctx.font = 'bold 26px sans-serif';
  const tw = ctx.measureText(text).width;
  const pw = tw + 62, ph = 44;
  const px = rightX - pw;
  ctx.fillStyle = 'rgba(245,197,24,0.16)';
  drawRoundedRect(ctx, px, cy - ph / 2, pw, ph, 22);
  ctx.fill();
  ctx.strokeStyle = 'rgba(245,197,24,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#f5c518';
  ctx.beginPath(); ctx.arc(px + 26, cy, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#1b2a4a';
  ctx.font = 'bold 16px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('$', px + 26, cy + 1);
  ctx.fillStyle = '#f5c518';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(text, px + 48, cy + 1);
}

export function drawStatsPanel() {
  const w = 560, h = 660;
  const x = (W - w) / 2, y = (H - h) / 2 - 100;

  ctx.save();
  drawPanelFrame(x, y, w, h, 'PLAYER STATS', '#ffb74d');
  drawCoinPill(x + w - 90, y + 40);

  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = 'rgba(255,255,255,0.45)';
  ctx.font = '20px sans-serif';
  ctx.fillText(getAppVersionText(), x + 30, y + 120);

  const list = state.lastRuns || [];
  const listAreaY = y + 150;
  const listAreaH = h - 170;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 16, listAreaY, w - 32, listAreaH);
  ctx.clip();

  if (!list.length) {
    ctx.fillStyle = 'rgba(255,255,255,0.8)';
    ctx.font = '26px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('No runs yet. Go set a score!', x + w / 2, y + 260);
  } else {
    let currentY = listAreaY + 10 + (ui.statsScrollY || 0);
    const topRuns = [...list].sort((a, b) => b.score - a.score).slice(0, 5);
    const renderItems = [{ type: 'header', text: 'TOP 5 BEST RUNS' }];
    topRuns.forEach((r, idx) => renderItems.push({ type: 'run', run: r, index: idx, best: true }));
    renderItems.push({ type: 'header', text: 'RECENT HISTORY (LAST 100 GAMES)' });
    list.forEach((r, idx) => renderItems.push({ type: 'run', run: r, index: idx }));

    const medals = ['#ffd700', '#cfd8e3', '#e0905a'];
    for (const item of renderItems) {
      const itemHeight = item.type === 'header' ? 40 : 70;
      if (currentY + itemHeight > listAreaY && currentY < listAreaY + listAreaH) {
        if (item.type === 'header') {
          ctx.textAlign = 'left';
          ctx.fillStyle = '#ffb74d';
          ctx.font = 'bold 20px sans-serif';
          ctx.fillText(item.text, x + 30, currentY + 22);
        } else {
          const run = item.run, i = item.index;
          ctx.fillStyle = item.best && i < 3 ? 'rgba(245,197,24,' + (0.16 - i * 0.04) + ')' : (i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)');
          drawRoundedRect(ctx, x + 22, currentY, w - 44, itemHeight - 6, 12);
          ctx.fill();
          const mid = currentY + (itemHeight - 6) / 2;
          // rank badge
          const bx = x + 56;
          if (item.best && i < 3) {
            ctx.fillStyle = medals[i];
            ctx.beginPath(); ctx.arc(bx, mid, 17, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = '#1b2a4a';
          } else {
            ctx.fillStyle = 'rgba(255,255,255,0.6)';
          }
          ctx.font = 'bold 22px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(String(i + 1), bx, mid + 1);

          const date = new Date(run.date);
          const timeStr = isNaN(date) ? '' : date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          const dateStr = isNaN(date) ? '' : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
          ctx.textAlign = 'left';
          ctx.fillStyle = '#7fe3ff';
          ctx.font = 'bold 26px sans-serif';
          ctx.fillText(String(run.score), x + 92, mid - 12);
          ctx.fillStyle = 'rgba(255,255,255,0.65)';
          ctx.font = '20px sans-serif';
          ctx.fillText(`${run.distance}m  •  ${run.coins} coins`, x + 92, mid + 14);
          ctx.textAlign = 'right';
          ctx.fillStyle = 'rgba(255,255,255,0.8)';
          ctx.fillText(dateStr, x + w - 36, mid - 12);
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.fillText(timeStr, x + w - 36, mid + 14);
        }
      }
      currentY += itemHeight;
    }
  }
  ctx.restore(); // end clip
  ctx.restore();
}

function drawShopButton(bx, by, bw, bh, label, fill, textColor) {
  ctx.fillStyle = fill;
  drawRoundedRect(ctx, bx, by, bw, bh, 14);
  ctx.fill();
  ctx.fillStyle = textColor || '#fff';
  ctx.font = 'bold 21px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, bx + bw / 2, by + bh / 2 + 1);
}

function drawShopRow(x, w, itemY, itemHeight, i, opts) {
  ctx.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(255,255,255,0.08)';
  drawRoundedRect(ctx, x + 22, itemY + 3, w - 44, itemHeight - 8, 16);
  ctx.fill();
  // thumbnail tile
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  drawRoundedRect(ctx, x + 34, itemY + 12, 76, itemHeight - 26, 12);
  ctx.fill();
  const img = opts.img;
  if (img && img.complete && img.naturalWidth) {
    const scale = Math.min(66 / img.height, 64 / img.width);
    const iw = img.width * scale, ih = img.height * scale;
    ctx.drawImage(img, x + 34 + (76 - iw) / 2, itemY + 12 + (itemHeight - 26 - ih) / 2, iw, ih);
  } else {
    ctx.fillStyle = opts.tileColor || 'rgba(255,255,255,0.25)';
    ctx.font = 'bold 18px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(opts.tileText || '?', x + 72, itemY + itemHeight / 2 - 2);
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(opts.name, x + 130, itemY + 36);
  ctx.fillStyle = opts.subColor || '#f5c518';
  ctx.font = '21px sans-serif';
  ctx.fillText(opts.sub, x + 130, itemY + 68);
  drawShopButton(x + w - 30 - 140, itemY + 27, 140, 46, opts.btnLabel, opts.btnColor, opts.btnText);
}

export function drawShopPanel() {
  const w = 560, h = 660;
  const x = (W - w) / 2, y = (H - h) / 2;
  ctx.save();
  drawPanelFrame(x, y, w, h, 'GARAGE SHOP', '#f5c518');
  drawCoinPill(x + w - 80, y + 40);

  // tabs
  const tabY = y + 80;
  const tabW = (w - 32) / 2;
  [['cars', 'Cars & Upgrades'], ['drivers', 'Drivers']].forEach(([id, label], ti) => {
    const on = ui.shopTab === id;
    ctx.fillStyle = on ? '#f5c518' : 'rgba(255,255,255,0.1)';
    drawRoundedRect(ctx, x + 18 + ti * tabW, tabY, tabW - 4, 40, 14);
    ctx.fill();
    ctx.fillStyle = on ? '#1b2a4a' : '#fff';
    ctx.font = 'bold 23px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 18 + ti * tabW + (tabW - 4) / 2, tabY + 21);
  });

  const images = getImages();
  const startY = tabY + 50;
  const itemHeight = 100;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x + 16, startY, w - 32, h - (startY - y) - 20);
  ctx.clip();

  if (!ui.shopScrollY) ui.shopScrollY = 0;
  const scrollOffset = ui.shopScrollY;
  const btnFor = (unlocked, selected, price) => selected
    ? { btnLabel: '✓ Selected', btnColor: 'rgba(255,255,255,0.18)', btnText: 'rgba(255,255,255,0.8)' }
    : unlocked
      ? { btnLabel: 'Select', btnColor: '#2196F3' }
      : { btnLabel: 'Buy', btnColor: state.totalCoins >= price ? '#2e9e5b' : '#b23b3b' };

  if (ui.shopTab === 'cars') {
    const cars = [
      { id: 'mycar', name: 'Default', price: 0 },
      { id: 'red', name: 'Red Car', price: 5000 },
      { id: 'blue', name: 'Blue Car', price: 15000 },
      { id: 'green', name: 'Green Car', price: 50000 }
    ];
    cars.forEach((car, i) => {
      const itemY = startY - scrollOffset + i * itemHeight;
      if (itemY > startY + h || itemY + itemHeight < startY) return;
      drawShopRow(x, w, itemY, itemHeight, i, {
        img: images[car.id], name: car.name,
        sub: car.price > 0 ? Number(car.price).toLocaleString('en-US') + ' coins' : 'Free',
        subColor: car.price > 0 ? '#f5c518' : 'rgba(255,255,255,0.5)',
        ...btnFor(state.unlockedCars.includes(car.id), state.selectedCar === car.id, car.price)
      });
    });
    const i = cars.length;
    const gunY = startY - scrollOffset + i * itemHeight;
    const lvl = state.gunLevel || 1;
    const cost = 10000 * Math.pow(2, lvl - 1);
    drawShopRow(x, w, gunY, itemHeight, i, {
      tileText: 'AMMO', tileColor: '#2ecc71',
      name: 'Gun Upgrade (Lv ' + lvl + ')',
      sub: Number(cost).toLocaleString('en-US') + ' coins (+10 max)',
      btnLabel: 'Upgrade', btnColor: state.totalCoins >= cost ? '#9C27B0' : '#b23b3b'
    });
  } else {
    const drivers = [
      { id: 'driver_none', name: 'No Driver', price: 0 },
      { id: 'driver_alex', name: 'Alex', price: 10000 },
      { id: 'driver_gaurav', name: 'Gaurav', price: 20000 },
      { id: 'driver_helina', name: 'Helina', price: 30000 },
      { id: 'driver_jasmine', name: 'Jasmine', price: 40000 },
      { id: 'driver_mathew', name: 'Mathew', price: 50000 },
      { id: 'driver_nina', name: 'Nina', price: 60000 },
      { id: 'driver_paul', name: 'Paul', price: 70000 },
      { id: 'driver_rahul', name: 'Rahul', price: 80000 },
      { id: 'driver_vibhore', name: 'Vibhore', price: 90000 }
    ];
    drivers.forEach((d, i) => {
      const itemY = startY - scrollOffset + i * itemHeight;
      if (itemY > startY + h || itemY + itemHeight < startY) return;
      const unlocked = d.id === 'driver_none' || state.unlockedDrivers.includes(d.id);
      const selected = (d.id === 'driver_none' && state.selectedDriver === null) || state.selectedDriver === d.id;
      drawShopRow(x, w, itemY, itemHeight, i, {
        img: images[d.id], tileText: d.id === 'driver_none' ? 'NONE' : '', name: d.name,
        sub: d.price > 0 ? Number(d.price).toLocaleString('en-US') + ' coins' : 'Free',
        subColor: d.price > 0 ? '#f5c518' : 'rgba(255,255,255,0.5)',
        ...btnFor(unlocked, selected, d.price)
      });
    });
  }
  ctx.restore();
  ctx.restore();
}

export function drawDailyPanel() {
  const data = loadDailyData();
  const w = 620, h = 600;
  const x = (W - w) / 2, y = (H - h) / 2;
  
  ctx.save();
  // Panel background
  ctx.fillStyle = 'rgba(233, 30, 99, 0.95)'; // Pink 500
  ctx.beginPath();
  ctx.moveTo(x + 20, y);
  ctx.lineTo(x + w - 20, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + 20);
  ctx.lineTo(x + w, y + h - 20);
  ctx.quadraticCurveTo(x + w, y + h, x + w - 20, y + h);
  ctx.lineTo(x + 20, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - 20);
  ctx.lineTo(x, y + 20);
  ctx.quadraticCurveTo(x, y, x + 20, y);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(194, 24, 91, 0.96)'; // Pink 700
  ctx.fillRect(x + 16, y + 16, w - 32, 56);
  ctx.fillStyle = '#fff';
  ctx.font = '32px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Daily Rewards & Missions', x + 26, y + 48);

  const closeX = x + w - 40;
  const closeY = y + 16;
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.beginPath();
  ctx.arc(closeX, closeY, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#C2185B'; // Pink 700
  ctx.font = 'bold 22px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('X', closeX, closeY + 8);
  ctx.restore();

  // Streak section
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Daily Login (Streak: Day ${data.streakDay})`, x + 26, y + 110);
  
  const loginReward = getLoginReward(data.streakDay);
  const loginBtnW = 160, loginBtnH = 50;
  const loginBtnX = x + w - loginBtnW - 26;
  const loginBtnY = y + 85;

  if (data.loginClaimed) {
    ctx.fillStyle = '#4CAF50';
    drawRoundedRect(ctx, loginBtnX, loginBtnY, loginBtnW, loginBtnH, 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('Claimed', loginBtnX + loginBtnW / 2, loginBtnY + 32);
  } else {
    ctx.fillStyle = '#C2185B'; // Pink 700
    drawRoundedRect(ctx, loginBtnX, loginBtnY, loginBtnW, loginBtnH, 8);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 20px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`Claim +${loginReward}`, loginBtnX + loginBtnW / 2, loginBtnY + 32);
  }

  // Draw timeline
  const timelineY = y + 160;
  for (let i = 1; i <= 10; i++) {
    const tx = x + 30 + (i - 1) * 55;
    ctx.fillStyle = i <= data.streakDay ? '#FFD700' : 'rgba(255,255,255,0.3)';
    ctx.beginPath();
    ctx.arc(tx, timelineY, 18, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = i <= data.streakDay ? '#000' : '#fff';
    ctx.font = '14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(i.toString(), tx, timelineY + 5);
  }

  // Divider
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  ctx.fillRect(x + 20, y + 210, w - 40, 2);

  // Missions section
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Daily Missions', x + 26, y + 250);

  const missions = [
    { id: 'carsShot', label: 'Shoot Cars' },
    { id: 'oilDestroyed', label: 'Destroy Oil' },
    { id: 'ammosCollected', label: 'Collect Ammo' }
  ];

  const target = getMissionTarget(data.streakDay);
  const missionReward = getMissionReward(data.streakDay);
  let my = y + 280;

  for (let m of missions) {
    const prog = data.missions[m.id].progress;
    const claimed = data.missions[m.id].claimed;
    
    ctx.fillStyle = 'rgba(255,255,255,0.15)';
    ctx.fillRect(x + 26, my, w - 52, 90);
    
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 22px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${m.label} (${prog}/${target})`, x + 40, my + 35);
    
    // Progress bar
    const barW = 350;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    drawRoundedRect(ctx, x + 40, my + 55, barW, 20, 10);
    ctx.fill();
    const fillW = Math.min(prog / target, 1) * barW;
    ctx.fillStyle = '#4CAF50';
    if (fillW > 0) {
      drawRoundedRect(ctx, x + 40, my + 55, fillW, 20, 10);
      ctx.fill();
    }

    const mBtnW = 140, mBtnH = 46;
    const mBtnX = x + w - mBtnW - 40;
    const mBtnY = my + 22;

    if (claimed) {
      ctx.fillStyle = '#4CAF50';
      drawRoundedRect(ctx, mBtnX, mBtnY, mBtnW, mBtnH, 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Claimed', mBtnX + mBtnW / 2, mBtnY + 30);
    } else if (prog >= target) {
      ctx.fillStyle = '#C2185B'; // Pink 700
      drawRoundedRect(ctx, mBtnX, mBtnY, mBtnW, mBtnH, 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`Claim +${missionReward}`, mBtnX + mBtnW / 2, mBtnY + 30);
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.3)';
      drawRoundedRect(ctx, mBtnX, mBtnY, mBtnW, mBtnH, 8);
      ctx.fillStyle = '#fff';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Not Done', mBtnX + mBtnW / 2, mBtnY + 30);
    }

    my += 105;
  }

  ctx.restore();
}
