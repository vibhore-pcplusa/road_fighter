import { ctx, W, H, getRoadOffset } from '../core/constants.js';
import { state, ui } from '../core/state.js';
import { renderPowerups } from './powerupRenderer.js';

export function renderGameObjects(images, trees, controlImgs) {
  for (const tree of state.trees) {
    const img = trees[tree.sprite];
    if (img && img.complete && img.naturalWidth && img.naturalWidth > 0) {
      ctx.drawImage(img, tree.x, tree.y, tree.width, tree.height);
    }
  }

  for (const o of state.obstacles) {
    ctx.save();
    ctx.translate(o.x - o.width / 2, o.y);
    if (o.type === "car") {
      const fallbackColors = ['red', 'blue', 'green'];
      const cType = o.carColor || fallbackColors[o.lane % fallbackColors.length];

      let img;
      let applyFilter = false;
      if (cType === 'yellow') {
        img = images.red;
        applyFilter = true;
      } else {
        img = images[cType];
      }

      if (img && img.complete && img.naturalWidth && img.naturalWidth > 0) {
        if (applyFilter) ctx.filter = 'hue-rotate(60deg)';
        ctx.drawImage(img, 0, 0, o.width, o.height);
        if (applyFilter) ctx.filter = 'none';
      } else {
        ctx.fillStyle = o.color;
        ctx.fillRect(0, 0, o.width, o.height);
      }
    } else if (o.type === "oil") {
      if (images.gadda && images.gadda.complete && images.gadda.naturalWidth && images.gadda.naturalWidth > 0) {
        ctx.drawImage(images.gadda, 0, 0, o.width, o.height);
      } else {
        ctx.fillStyle = "#444";
        ctx.fillRect(0, 0, o.width, o.height);
      }
    }
    ctx.restore();
  }

  const p = state.player;
  ctx.save();
  ctx.translate(p.x - p.width / 2, p.y);

  if (state.selectedCar === 'green' || state.selectedCar === 'blue') {
    ctx.translate(p.width / 2, p.height / 2);
    ctx.rotate(Math.PI);
    ctx.translate(-p.width / 2, -p.height / 2);
  }

  const carImg = images[state.selectedCar] || images.mycar;
  if (carImg && carImg.complete && carImg.naturalWidth && carImg.naturalWidth > 0) {
    ctx.drawImage(carImg, 0, 0, p.width, p.height);
    
    // Draw driver if selected
    if (state.selectedDriver) {
      const driverImg = images[state.selectedDriver];
      if (driverImg && driverImg.complete && driverImg.naturalWidth && driverImg.naturalWidth > 0) {
        const dw = p.width * 0.7; // 70% of car width
        const dh = p.height * 0.7; // 70% of car height
        const dx = (p.width - dw) / 2; // Center horizontally
        const dy = p.height * 0.15; // Slightly above center
        ctx.drawImage(driverImg, dx, dy, dw, dh);
      }
    }
  } else {
    ctx.fillStyle = p.color;
    ctx.fillRect(0, 0, p.width, p.height);
  }
  ctx.fillStyle = "rgba(255,255,255,0.2)";
  ctx.fillRect(8, 18, p.width - 16, 18);
  ctx.fillStyle = "#111";
  ctx.fillRect(6, p.height - 12, 12, 8);
  ctx.fillRect(p.width - 18, p.height - 12, 12, 8);
  ctx.restore();

  for (const c of state.coins) {
    ctx.save();
    ctx.fillStyle = c.color;
    ctx.shadowColor = 'rgba(255, 255, 0, 0.5)';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(c.x, c.y, c.width / 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#000';
    ctx.font = 'bold 30px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(c.value, c.x, c.y);
    ctx.restore();
  }

  for (const a of state.ammos || []) {
    ctx.save();
    ctx.fillStyle = 'rgba(255, 215, 0, 0.8)'; // Golden circle
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 10;
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.width / 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#000';
    ctx.shadowBlur = 0;
    ctx.font = '60px Arial'; // Doubled size of the gun
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('🔫', a.x, a.y + 6); // Shifted slightly down for better vertical centering
    ctx.restore();
  }

  renderPowerups();

  // Day/Night Overlay with Headlights
  if (state.nightMode > 0) {
    ctx.save();
    const p = state.player;
    if (p && p.alive) {
      const hX = p.x;
      const hY = p.y - p.height; // Center of lights slightly ahead of car
      const grad = ctx.createRadialGradient(hX, hY, 50, hX, hY, 450);
      grad.addColorStop(0, 'rgba(0, 0, 15, 0)'); // Clear near car
      grad.addColorStop(0.4, `rgba(0, 0, 15, ${state.nightMode * 0.4})`); // Semi-dark transition
      grad.addColorStop(1, `rgba(0, 0, 15, ${state.nightMode * 0.8})`); // Max 80% darkness
      
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);
    } else {
      // If player is dead, just draw flat darkness
      ctx.fillStyle = `rgba(0, 0, 15, ${state.nightMode * 0.8})`;
      ctx.fillRect(0, 0, W, H);
    }
    ctx.restore();
  }

  for (const t of state.floatingTexts) {
    const elapsed = Date.now() - t.startTime;
    const progress = elapsed / t.duration;
    const alpha = Math.max(0, 1 - progress);
    const offsetY = progress * 40;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = t.color || '#FFD700';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(t.text, t.x, t.y - offsetY);
    ctx.fillText(t.text, t.x, t.y - offsetY);
    ctx.restore();
  }

  for (const b of state.bullets) {
    ctx.save();
    ctx.fillStyle = '#ffe066';
    ctx.shadowColor = '#ff9900';
    ctx.shadowBlur = 8;
    ctx.beginPath();
    ctx.ellipse(b.x, b.y, 5, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function roundRectPath(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Glossy rounded button: vertical gradient, top highlight, soft shadow, light rim.
function drawGlassButton(x, y, w, h, [c1, c2], _ink, glow) {
  const r = h / 2;
  ctx.save();
  ctx.shadowColor = glow ? 'rgba(93,255,138,0.55)' : 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = glow ? 24 : 8;
  ctx.shadowOffsetY = glow ? 0 : 3;
  const g = ctx.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, c1);
  g.addColorStop(1, c2);
  ctx.fillStyle = g;
  roundRectPath(x, y, w, h, r);
  ctx.fill();
  ctx.restore();
  // gloss
  ctx.save();
  roundRectPath(x, y, w, h, r);
  ctx.clip();
  const gl = ctx.createLinearGradient(0, y, 0, y + h / 2);
  gl.addColorStop(0, 'rgba(255,255,255,0.55)');
  gl.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gl;
  ctx.fillRect(x, y, w, h / 2);
  ctx.restore();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  roundRectPath(x + 1, y + 1, w - 2, h - 2, r);
  ctx.stroke();
}

// Pause bars (running) or play triangle (paused), centred on (cx, cy), size = height.
function drawPauseIcon(cx, cy, size, showPlay) {
  const h = size, hw = size * 0.32;
  if (showPlay) {
    ctx.beginPath();
    ctx.moveTo(cx - hw * 0.8, cy - h / 2);
    ctx.lineTo(cx + hw * 1.4, cy);
    ctx.lineTo(cx - hw * 0.8, cy + h / 2);
    ctx.closePath();
    ctx.fill();
  } else {
    roundRectPath(cx - hw * 1.3, cy - h / 2, hw, h, 2); ctx.fill();
    roundRectPath(cx + hw * 0.3, cy - h / 2, hw, h, 2); ctx.fill();
  }
}

export function renderCanvasControls(controlImgs) {
  ctx.save();
  const btnW = 120, btnH = 44;
  const x = 18, y = 48;
  const isPaused = state.paused && state.running;
  drawGlassButton(x, y, btnW, btnH, isPaused ? ['#5dff8a', '#12b34a'] : ['#ffe066', '#ff9f1a'], isPaused ? '#0b3d1c' : '#3b2400');
  // Icon (bars when running, play triangle when paused) + label
  ctx.fillStyle = isPaused ? '#0b3d1c' : '#3b2400';
  ctx.font = 'bold 18px sans-serif';
  const labelW = ctx.measureText(ui.pauseLabel).width;
  const iconW = 14, gap = 8;
  const startX = x + (btnW - (iconW + gap + labelW)) / 2; // centre icon + label inside the pill
  drawPauseIcon(startX + iconW / 2, y + btnH / 2, 15, isPaused);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(ui.pauseLabel, startX + iconW + gap, y + btnH / 2 + 1);
  ctx.restore();
  ctx.save();

  // Steering (left/right) is the main action, so those buttons are big.
  // Up/down (accelerate/brake) are smaller. Radii are stored for hit-testing.
  const cx = W - 190;
  const cy = H - 225; // raised 50px
  const positions = {
    up: { x: cx, y: cy - 110, r: 50 },
    down: { x: cx, y: cy + 110, r: 50 },
    left: { x: cx - 105, y: cy, r: 70 },
    right: { x: cx + 105, y: cy, r: 70 },
    nitro: { x: 110, y: H - 520, r: 62 } // NFS Race only
  };
  ui._controlPos = positions;

  for (const k of ['up', 'down', 'left', 'right', 'nitro']) {
    if (k === 'nitro') { if (state.difficultyMode === 'nfs') drawNitroButton(positions.nitro); continue; }
    if ((k === 'up' || k === 'down') && ui.settings.speedMode !== 'manual') continue; // auto speed: no pedals
    if ((k === 'left' || k === 'right') && ui.settings.steerMode === 'tilt') continue; // tilt steering: no arrow buttons
    const img = controlImgs[k];
    const p = positions[k];
    const radius = p.r;

    ctx.save();
    
    // Draw button shadow/glow
    // Draw button drop shadow (using solid shape instead of expensive blur)
    ctx.beginPath();
    ctx.arc(p.x, p.y + 4, radius + 2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
    ctx.fill();
    
    // Draw button base
    
    // Draw nice gradient background
    const grad = ctx.createRadialGradient(p.x, p.y - radius/3, radius/4, p.x, p.y, radius);
    grad.addColorStop(0, 'rgba(60, 70, 90, 0.9)');
    grad.addColorStop(1, 'rgba(20, 25, 35, 0.9)');
    ctx.fillStyle = grad;
    ctx.fill();
    
    // Draw border highlight (inset rim)
    ctx.shadowColor = 'transparent';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.stroke();

    // Draw arrows with solid offset shadow instead of blur
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.font = 'bold ' + Math.round(radius * 0.7) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const symbols = { up: '▲', down: '▼', left: '◀', right: '▶' };
    ctx.fillText(symbols[k], p.x, p.y + 5); // Shadow offset
    
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(symbols[k], p.x, p.y + 3); // Main text
    
    ctx.restore();
  }

  if (state.paused && state.running) {
    // Dim the road so the pause card stands out
    ctx.fillStyle = 'rgba(5, 8, 20, 0.55)';
    ctx.fillRect(0, 0, W, H);

    const resumeBtnW = 240, resumeBtnH = 76;
    const resumeBtnX = (W - resumeBtnW) / 2, resumeBtnY = (H - resumeBtnH) / 2;
    ui._resumeBtn = { x: resumeBtnX, y: resumeBtnY, w: resumeBtnW, h: resumeBtnH };

    // Card behind the button
    const cardW = 320, cardH = 220;
    const cardX = (W - cardW) / 2, cardY = resumeBtnY - 90;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 10;
    const card = ctx.createLinearGradient(0, cardY, 0, cardY + cardH);
    card.addColorStop(0, 'rgba(38, 46, 72, 0.95)');
    card.addColorStop(1, 'rgba(14, 18, 32, 0.95)');
    ctx.fillStyle = card;
    roundRectPath(cardX, cardY, cardW, cardH, 28);
    ctx.fill();
    ctx.restore();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    roundRectPath(cardX, cardY, cardW, cardH, 28);
    ctx.stroke();

    ctx.fillStyle = '#fff';
    ctx.font = 'bold 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSED', W / 2, cardY + 40);
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.font = '16px sans-serif';
    ctx.fillText('Take a breather, racer', W / 2, cardY + 68);

    drawGlassButton(resumeBtnX, resumeBtnY + 20, resumeBtnW, resumeBtnH, ['#5dff8a', '#12b34a'], '#0b3d1c', true);
    ui._resumeBtn = { x: resumeBtnX, y: resumeBtnY + 20, w: resumeBtnW, h: resumeBtnH };
    ctx.fillStyle = '#0b3d1c';
    drawPauseIcon(W / 2 - 62, resumeBtnY + 20 + resumeBtnH / 2, 28, true);
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('RESUME', W / 2 - 36, resumeBtnY + 20 + resumeBtnH / 2 + 2);
  }

  ctx.restore();
}

export function renderExplosion() {
  if (!state.explosion) return;
  const elapsed = Date.now() - state.explosion.start;
  if (elapsed >= 3500) {
    state.explosion = null;
    return;
  }

  const progress = elapsed / 3500;
  const size = 80 + progress * 60;
  const alpha = 1 - progress;
  const ex = state.explosion.x || W / 2;
  const ey = state.explosion.y || H / 2;

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.fillStyle = 'rgba(255,100,0,' + (0.8 * alpha) + ')';
  ctx.beginPath();
  ctx.arc(ex, ey, size * 0.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,200,0,' + (0.9 * alpha) + ')';
  ctx.beginPath();
  ctx.arc(ex, ey, size * 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255,255,100,' + (1 * alpha) + ')';
  ctx.beginPath();
  ctx.arc(ex, ey, size * 0.12, 0, Math.PI * 2);
  ctx.fill();

  const textY = ey - 20 + Math.sin(elapsed / 200) * 8;

  ctx.globalAlpha = alpha;
  ctx.shadowColor = 'rgb(244, 66, 7)';
  ctx.shadowBlur = 20;
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.font = 'bold 48px sans-serif';
  ctx.textAlign = 'center';

  for (let i = 0; i < 5; i++) {
    ctx.fillText('BOOM!', ex, textY);
  }

  ctx.shadowBlur = 0;
  ctx.fillStyle = `rgba(255,255,255,${alpha})`;
  ctx.fillText('BOOM!', ex, textY);
  ctx.restore();
}


// NFS Race: big NITRO button with a charge ring around it (hold to boost)
function drawNitroButton(p) {
  const n = state.nitro || { charge: 0, active: false };
  const held = !!ui.activeControls.nitro;
  const charge = Math.max(0, Math.min(1, n.charge / 100));
  ctx.save();
  ctx.beginPath(); ctx.arc(p.x, p.y + 4, p.r + 2, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(0,0,0,0.45)'; ctx.fill();
  const g = ctx.createRadialGradient(p.x, p.y - p.r / 3, p.r / 5, p.x, p.y, p.r);
  if (n.active || held) { g.addColorStop(0, '#ffcc4d'); g.addColorStop(1, '#ff5a00'); }
  else { g.addColorStop(0, 'rgba(30,70,140,0.95)'); g.addColorStop(1, 'rgba(10,25,60,0.95)'); }
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
  ctx.fillStyle = g; ctx.fill();
  // charge ring
  ctx.lineWidth = 9; ctx.lineCap = 'round';
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 3, 0, Math.PI * 2); ctx.stroke();
  ctx.strokeStyle = charge > 0.25 ? '#4fc3f7' : '#ff5252';
  ctx.beginPath(); ctx.arc(p.x, p.y, p.r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * charge); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText('\u26A1', p.x, p.y - 8);
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('NITRO', p.x, p.y + 28);
  ctx.restore();
}
