import { ctx, W, H } from '../core/constants.js';
import { state } from '../core/state.js';

const COLORS = { shield: '#2196F3', laser: '#ff5722', missile: '#43a047' };

function drawRocket(x, y, scale, flame) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (flame) {
    const f = 18 + Math.random() * 10;
    const g = ctx.createLinearGradient(0, 22, 0, 22 + f);
    g.addColorStop(0, '#fff3b0'); g.addColorStop(0.5, '#ff9800'); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.moveTo(-7, 22); ctx.lineTo(0, 22 + f); ctx.lineTo(7, 22); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#cfd8dc';
  ctx.beginPath(); ctx.moveTo(-9, 22); ctx.lineTo(-9, -12); ctx.lineTo(0, -30); ctx.lineTo(9, -12); ctx.lineTo(9, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e53935';
  ctx.beginPath(); ctx.moveTo(-9, -12); ctx.lineTo(0, -30); ctx.lineTo(9, -12); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b0bec5';
  ctx.beginPath(); ctx.moveTo(-9, 10); ctx.lineTo(-17, 24); ctx.lineTo(-9, 22); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(9, 10); ctx.lineTo(17, 24); ctx.lineTo(9, 22); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#4fc3f7';
  ctx.beginPath(); ctx.arc(0, -2, 4.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function drawPickup(pu) {
  const pulse = 1 + Math.sin(state.frames * 0.15) * 0.06;
  const r = pu.r * pulse;
  ctx.save();
  ctx.shadowColor = COLORS[pu.type];
  ctx.shadowBlur = 22;
  const g = ctx.createRadialGradient(pu.x - r * 0.3, pu.y - r * 0.3, r * 0.1, pu.x, pu.y, r);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.25, COLORS[pu.type]); g.addColorStop(1, '#0d1b2a');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(pu.x, pu.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.lineWidth = 5; ctx.strokeStyle = '#fff';
  ctx.beginPath(); ctx.arc(pu.x, pu.y, r, 0, Math.PI * 2); ctx.stroke();
  if (pu.type === 'missile') {
    drawRocket(pu.x, pu.y + 2, 0.78, false);
  } else {
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 6;
    ctx.font = 'bold 56px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ch = pu.type === 'shield' ? 'S' : 'L';
    ctx.strokeText(ch, pu.x, pu.y + 3);
    ctx.fillText(ch, pu.x, pu.y + 3);
  }
  ctx.restore();
}

export function renderPowerups() {
  for (const pu of state.powerups || []) drawPickup(pu);

  const p = state.player;
  // shield bubble (blinks during the last 2 seconds)
  if (state.shieldFrames > 0 && p && p.alive && (state.shieldFrames > 120 || Math.floor(state.frames / 6) % 2 === 0)) {
    const cx = p.x, cy = p.y + p.height / 2, r = 92;
    ctx.save();
    const g = ctx.createRadialGradient(cx, cy, r * 0.4, cx, cy, r);
    g.addColorStop(0, 'rgba(79,195,247,0.05)'); g.addColorStop(1, 'rgba(79,195,247,0.5)');
    ctx.fillStyle = g;
    ctx.shadowColor = '#4fc3f7'; ctx.shadowBlur = 24;
    ctx.beginPath(); ctx.arc(cx, cy, r + Math.sin(state.frames * 0.2) * 3, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(200,240,255,0.9)'; ctx.stroke();
    ctx.restore();
  }

  // laser line
  if (state.laser) {
    const y = state.laser.y, x0 = W * 0.05, x1 = W * 0.95;
    ctx.save();
    const g = ctx.createLinearGradient(0, y - 26, 0, y + 26);
    g.addColorStop(0, 'rgba(255,60,0,0)'); g.addColorStop(0.5, 'rgba(255,90,40,0.55)'); g.addColorStop(1, 'rgba(255,60,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x0, y - 26, x1 - x0, 52);
    ctx.shadowColor = '#ff3d00'; ctx.shadowBlur = 20;
    ctx.fillStyle = '#fff3e0'; ctx.fillRect(x0, y - 4, x1 - x0, 8);
    ctx.restore();
  }

  for (const m of state.missileShots || []) drawRocket(m.x, m.y, 1, true);

  for (const b of state.bursts || []) {
    const t = b.age / b.max;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.fillStyle = '#ffb300';
    ctx.beginPath(); ctx.arc(b.x, b.y, 18 + t * 60, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6 * (1 - t) + 1;
    ctx.beginPath(); ctx.arc(b.x, b.y, 10 + t * 80, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  drawShieldChip();
}

// shield countdown chip (next to the Pause button); also used by the 3D race
export function drawShieldChip() {
  if (state.shieldFrames > 0) {
    ctx.save();
    ctx.fillStyle = 'rgba(33,150,243,0.85)';
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(158, 52, 190, 40, 20) : ctx.rect(158, 52, 190, 40); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = 'bold 22px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SHIELD ' + Math.ceil(state.shieldFrames / 60) + 's', 253, 73);
    ctx.restore();
  }
}
