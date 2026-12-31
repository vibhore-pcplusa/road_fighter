import * as THREE from '../vendor/three.module.min.js';
import { canvas, ctx, W, H } from '../core/constants.js';
import { state } from '../core/state.js';
import { RACE_DISTANCE, isNFS } from '../game/race.js';

// 3D renderer for "Single Race (3D)". The game logic (state, traffic, timer, Superman...) is the
// same as the 2D race; this module only DRAWS that state in 3D, on a WebGL canvas that sits
// behind the normal 2D canvas (which keeps drawing the HUD, buttons and panels on top).
//
// Mapping from the 2D game's pixel coordinates to world units:
//   x:  (x - 360) / 70   -> three lanes at -3.29, 0, +3.29
//   z:  (y - carCentreY) / 40  -> the car is at z = 0, things ahead have negative z
const XS = 1 / 70, ZS = 1 / 40;
const ROAD_W = 648 * XS;        // road is 90% of the 720px canvas
const SKY = 0x8ecbff;

let renderer = null, scene = null, camera = null;
let el3d = null;
let sizeW = 0, sizeH = 0;
let pcy = 0; // player's centre y (2D px), refreshed every frame

// ---------- shared materials / geometries ----------
const mat = (color, extra) => new THREE.MeshLambertMaterial(Object.assign({ color }, extra));
const M = {};
const G = {};

function buildShared() {
  G.carBody = new THREE.BoxGeometry(1.5, 0.55, 3.0);
  G.carCabin = new THREE.BoxGeometry(1.25, 0.5, 1.5);
  G.wheel = new THREE.CylinderGeometry(0.34, 0.34, 0.28, 14);
  G.light = new THREE.BoxGeometry(0.32, 0.18, 0.06);
  G.coin = new THREE.CylinderGeometry(0.62, 0.62, 0.14, 20);
  G.sphere = new THREE.SphereGeometry(1, 20, 14);
  G.trunk = new THREE.CylinderGeometry(0.18, 0.26, 1.1, 7);
  G.cone = new THREE.ConeGeometry(1, 2, 8);
  G.box = new THREE.BoxGeometry(1, 1, 1);
  G.oil = new THREE.CircleGeometry(1, 24);
  M.wheel = mat(0x15151a);
  M.glass = mat(0x223344);
  M.head = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
  M.tail = new THREE.MeshBasicMaterial({ color: 0xff3030 });
  M.trunk = mat(0x6b4a2b);
  M.leaf1 = mat(0x2e7d32);
  M.leaf2 = mat(0x388e3c);
  M.leaf3 = mat(0x1b5e20);
  M.oil = new THREE.MeshLambertMaterial({ color: 0x0a0a0f, transparent: true, opacity: 0.92 });
}

const CAR_COLORS = { red: 0xd32f2f, blue: 0x1e63d6, green: 0x2e9e45, yellow: 0xffc107, mycar: 0xd7e600 };

function makeCar(colorHex) {
  const g = new THREE.Group();
  const body = new THREE.Mesh(G.carBody, mat(colorHex));
  body.position.y = 0.55;
  g.add(body);
  const cabin = new THREE.Mesh(G.carCabin, M.glass);
  cabin.position.set(0, 1.0, 0.25);
  g.add(cabin);
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.06, 1.5), mat(colorHex));
  roof.position.set(0, 1.27, 0.25);
  g.add(roof);
  for (const [x, z] of [[-0.78, -0.95], [0.78, -0.95], [-0.78, 0.95], [0.78, 0.95]]) {
    const w = new THREE.Mesh(G.wheel, M.wheel);
    w.rotation.z = Math.PI / 2;
    w.position.set(x, 0.34, z);
    g.add(w);
  }
  for (const x of [-0.5, 0.5]) {
    const h = new THREE.Mesh(G.light, M.head); h.position.set(x, 0.62, -1.5); g.add(h);
    const t = new THREE.Mesh(G.light, M.tail); t.position.set(x, 0.62, 1.5); g.add(t);
  }
  return g;
}

// ---------- textures ----------
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function roadTexture() {
  // one 4-unit period: asphalt with the lane dashes (the road scrolls by moving the texture)
  const t = canvasTexture(512, 128, (c, w, h) => {
    c.fillStyle = '#4a4a50'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},${Math.random() < 0.5 ? 255 : 0},0.03)`; c.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    c.fillStyle = '#e8e8e8';
    c.fillRect(w * 0.012, 0, 8, h);            // edge lines
    c.fillRect(w * 0.988 - 8, 0, 8, h);
    for (const fx of [0.315, 0.685]) c.fillRect(w * fx - 4, 0, 8, h * 0.34); // lane dashes
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function checkerTexture() {
  return canvasTexture(256, 32, (c, w, h) => {
    const s = 16;
    for (let y = 0; y < h / s; y++) for (let x = 0; x < w / s; x++) { c.fillStyle = (x + y) % 2 ? '#111' : '#fff'; c.fillRect(x * s, y * s, s, s); }
  });
}

function bannerTexture(text, bg) {
  return canvasTexture(512, 96, (c, w, h) => {
    c.fillStyle = bg; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(text, w / 2, h / 2 + 4);
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.strokeRect(3, 3, w - 6, h - 6);
  });
}

function letterTexture(ch, color) {
  return canvasTexture(128, 128, (c, w, h) => {
    c.fillStyle = color; c.beginPath(); c.arc(64, 64, 60, 0, Math.PI * 2); c.fill();
    c.lineWidth = 8; c.strokeStyle = '#fff'; c.stroke();
    c.fillStyle = '#fff'; c.font = 'bold 76px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText(ch, 64, 70);
  });
}

// ---------- NFS Race (night city) assets ----------
function nightRoadTexture() {
  const t = canvasTexture(512, 128, (c, w, h) => {
    c.fillStyle = '#14161f'; c.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`; c.fillRect(Math.random() * w, Math.random() * h, 3, 2); }
    c.shadowBlur = 14;
    c.shadowColor = '#00e5ff'; c.fillStyle = '#7df3ff'; c.fillRect(w * 0.012, 0, 8, h);   // neon edge lines
    c.shadowColor = '#ff2bd6'; c.fillStyle = '#ff8cf0'; c.fillRect(w * 0.988 - 8, 0, 8, h);
    c.shadowBlur = 0; c.fillStyle = '#d9dde6';
    for (const fx of [0.315, 0.685]) c.fillRect(w * fx - 4, 0, 8, h * 0.34);              // lane dashes
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

function windowTexture(wu, hu, tint) {
  const px = 22; // pixels per world unit
  return canvasTexture(Math.round(wu * px), Math.round(hu * px), (c, w, h) => {
    c.fillStyle = '#0b0d1a'; c.fillRect(0, 0, w, h);
    const cols = Math.max(2, Math.round(wu / 0.75)), rows = Math.round(hu / 0.95);
    const cw = w / cols, rh = h / rows;
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const r = Math.random();
      if (r < 0.52) continue; // dark window
      c.fillStyle = r < 0.8 ? '#ffd88a' : r < 0.93 ? tint : '#a9e6ff';
      c.fillRect(x * cw + cw * 0.18, y * rh + rh * 0.2, cw * 0.64, rh * 0.55);
    }
    c.fillStyle = tint; c.globalAlpha = 0.9; c.fillRect(0, 0, w, 3); // neon roof line
  });
}

function glowTexture(color) {
  return canvasTexture(64, 64, (c, w, h) => {
    const g = c.createRadialGradient(32, 32, 1, 32, 32, 32);
    g.addColorStop(0, color); g.addColorStop(0.35, color.replace('1)', '0.35)')); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = g; c.fillRect(0, 0, 64, 64);
  });
}

function beamTexture() {
  return canvasTexture(64, 128, (c, w, h) => {
    const g = c.createLinearGradient(0, h, 0, 0); // bottom = at the car, top = far ahead
    g.addColorStop(0, 'rgba(255,244,200,0.55)'); g.addColorStop(1, 'rgba(255,244,200,0)');
    c.fillStyle = g; c.fillRect(0, 0, w, h);
  });
}

const N = {}; // night-only resources, built the first time the NFS theme is used
const BUILDING_KINDS = [
  { w: 3.4, h: 6.5, tint: '#00e5ff' }, { w: 4.2, h: 11, tint: '#ff2bd6' }, { w: 3.0, h: 16, tint: '#ffd54a' }
];

function buildNight() {
  N.road = nightRoadTexture();
  N.road.repeat.set(1, 600 / 4);
  N.bTex = BUILDING_KINDS.map((k) => windowTexture(k.w, k.h, k.tint));
  N.bMat = N.bTex.map((t) => new THREE.MeshBasicMaterial({ map: t }));
  N.bRoof = new THREE.MeshBasicMaterial({ color: 0x0b0d1a });
  N.lampGlow = glowTexture('rgba(255,214,130,1)');
  N.pole = mat(0x2a2d3a);
  N.head = new THREE.MeshBasicMaterial({ color: 0xfff2c4 });
  N.flameMat = new THREE.MeshBasicMaterial({ color: 0x66e0ff, transparent: true, opacity: 0.9, depthWrite: false });
  N.flameCore = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, depthWrite: false });
  N.beamTex = beamTexture();
  N.neonCyan = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
  N.neonPink = new THREE.MeshBasicMaterial({ color: 0xff2bd6 });
  N.streakMat = new THREE.MeshBasicMaterial({ color: 0xcfeaff, transparent: true, opacity: 0.0, depthWrite: false });
}

function makeBuilding(t) {
  const kind = BUILDING_KINDS[hash(String(t.sprite) + Math.round(t.y / 7)) % BUILDING_KINDS.length];
  const idx = BUILDING_KINDS.indexOf(kind);
  const g = new THREE.Group();
  const b = new THREE.Mesh(G.box, [N.bMat[idx], N.bMat[idx], N.bRoof, N.bRoof, N.bMat[idx], N.bMat[idx]]);
  b.scale.set(kind.w, kind.h, kind.w);
  b.position.y = kind.h / 2;
  g.add(b);
  g.userData.half = kind.w / 2;
  return g;
}

function makeLamp() {
  const g = new THREE.Group();
  const pole = new THREE.Mesh(G.trunk, N.pole); pole.scale.set(0.5, 4.2, 0.5); pole.position.y = 2.3; g.add(pole);
  const arm = new THREE.Mesh(G.box, N.pole); arm.scale.set(1.1, 0.1, 0.1); arm.position.set(-0.5, 4.7, 0); g.add(arm);
  const lamp = new THREE.Mesh(G.sphere, N.head); lamp.scale.set(0.22, 0.12, 0.22); lamp.position.set(-1.0, 4.62, 0); g.add(lamp);
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: N.lampGlow, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(4.5, 4.5, 1); glow.position.set(-1.0, 4.5, 0); g.add(glow);
  return g;
}

// ---------- scene objects ----------
let roadTex, roadMesh, startGate, finishGate, playerCar, shieldMesh, laserMesh, supermanMesh, explosionGroup;
let hemiLight, sunLight, grassMesh, kerbL, kerbR, roadTexDay, flameGroup, beamMesh, streaks = [], theme = 'day', fovK = 0;
const maps = { trees: new Map(), obstacles: new Map(), coins: new Map(), ammos: new Map(), powerups: new Map(), bullets: new Map(), missiles: new Map(), bursts: new Map(), rivals: new Map() };
const puTex = {};

function makeGate(label, bg) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 1.3), new THREE.MeshBasicMaterial({ map: checkerTexture() }));
  band.rotation.x = -Math.PI / 2; band.position.y = 0.03;
  g.add(band);
  const postM = mat(0xdddddd);
  for (const sx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.35, 6.2, 0.35), postM);
    post.position.set(sx * (ROAD_W / 2 + 0.4), 3.1, 0);
    g.add(post);
  }
  const banner = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W + 1.2, 1.7), new THREE.MeshBasicMaterial({ map: bannerTexture(label, bg), side: THREE.DoubleSide }));
  banner.position.set(0, 5.6, 0);
  g.add(banner);
  return g;
}

function makeSuperman() {
  const g = new THREE.Group();
  const blue = mat(0x1976d2), red = mat(0xd32f2f), skin = mat(0xf1c27d), yellow = new THREE.MeshBasicMaterial({ color: 0xffd600 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.55, 1.5), blue); g.add(body);
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.1, 0.12), yellow); belt.position.set(0, 0, 0.45); g.add(belt);
  // big "S" chest emblem (texture is stretched wide to offset the thin body scale)
  const ec = document.createElement('canvas'); ec.width = ec.height = 128;
  const ex = ec.getContext('2d');
  ex.fillStyle = '#ffd600';
  ex.beginPath(); ex.moveTo(4, 6); ex.lineTo(124, 6); ex.lineTo(104, 92); ex.lineTo(64, 124); ex.lineTo(24, 92); ex.closePath(); ex.fill();
  ex.lineWidth = 6; ex.strokeStyle = '#c62828'; ex.stroke();
  ex.scale(2, 1); ex.fillStyle = '#c62828'; ex.font = 'bold 92px sans-serif'; ex.textAlign = 'center'; ex.textBaseline = 'middle'; ex.fillText('S', 32, 58);
  const chest = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 0.9), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(ec), transparent: true }));
  chest.rotation.x = -Math.PI / 2; chest.position.set(0, 0.29, -0.15); g.add(chest);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10), skin); head.position.set(0, 0.05, -1.0); g.add(head);
  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.31, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), mat(0x1a1a1a)); hair.position.set(0, 0.1, -1.0); g.add(hair);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 1.0), blue); arm.position.set(sx * 0.25, 0.08, -1.45); g.add(arm);
    const fist = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skin); fist.position.set(sx * 0.25, 0.08, -1.98); g.add(fist);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 1.2), blue); leg.position.set(sx * 0.2, -0.05, 1.25); g.add(leg);
    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.3, 0.3), red); boot.position.set(sx * 0.2, -0.05, 1.9); g.add(boot);
  }
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 2.4, 1, 6), new THREE.MeshLambertMaterial({ color: 0xd32f2f, side: THREE.DoubleSide }));
  cape.rotation.x = -Math.PI / 2; cape.position.set(0, 0.32, 1.2); cape.name = 'cape'; g.add(cape);
  const glow = new THREE.Mesh(new THREE.SphereGeometry(1.8, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffe066, transparent: true, opacity: 0.18 }));
  g.add(glow);
  // speed streaks
  for (const sx of [-0.6, -0.2, 0.2, 0.6]) {
    const s = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 5), new THREE.MeshBasicMaterial({ color: 0xbfe6ff, transparent: true, opacity: 0.55 }));
    s.rotation.x = -Math.PI / 2; s.position.set(sx, 0, 4.4);
    g.add(s);
  }
  g.scale.set(0.475, 0.95, 0.95); // half as wide
  return g;
}

function init() {
  buildShared();
  const wrap = document.getElementById('game-wrap');
  el3d = document.createElement('canvas');
  el3d.id = 'game3d';
  el3d.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;pointer-events:none;display:none;z-index:0;';
  wrap.insertBefore(el3d, canvas);
  renderer = new THREE.WebGLRenderer({ canvas: el3d, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  scene = new THREE.Scene();
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 22, 62);
  camera = new THREE.PerspectiveCamera(76, W / H, 0.1, 120);
  hemiLight = new THREE.HemisphereLight(0xffffff, 0x557755, 0.95);
  scene.add(hemiLight);
  sunLight = new THREE.DirectionalLight(0xffffff, 0.8);
  sunLight.position.set(-6, 12, 8);
  scene.add(sunLight);

  // ground (grass), road
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(140, 600), mat(0x3f8f3a));
  grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.02, -250);
  scene.add(grass);
  grassMesh = grass;
  roadTex = roadTexture();
  roadTexDay = roadTex;
  roadTex.repeat.set(1, 600 / 4);
  roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_W, 600), new THREE.MeshLambertMaterial({ map: roadTex }));
  roadMesh.rotation.x = -Math.PI / 2; roadMesh.position.set(0, 0, -250);
  scene.add(roadMesh);
  for (const sx of [-1, 1]) { // kerbs
    const k = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.12, 600), mat(0xcfcfcf));
    k.position.set(sx * (ROAD_W / 2 + 0.17), 0.05, -250);
    scene.add(k);
    if (sx < 0) kerbL = k; else kerbR = k;
  }

  startGate = makeGate('START', '#2e7d32'); scene.add(startGate);
  finishGate = makeGate('FINISH', '#c62828'); scene.add(finishGate);

  playerCar = new THREE.Group(); // body is rebuilt when the selected car changes
  scene.add(playerCar);

  shieldMesh = new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.28, depthWrite: false }));
  shieldMesh.scale.set(2.6, 2.2, 3.0); shieldMesh.visible = false;
  scene.add(shieldMesh);

  laserMesh = new THREE.Group();
  const lw = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W, 1.4, 0.5), new THREE.MeshBasicMaterial({ color: 0xff5a28, transparent: true, opacity: 0.35, depthWrite: false }));
  lw.position.y = 0.8; laserMesh.add(lw);
  const lb = new THREE.Mesh(new THREE.BoxGeometry(ROAD_W, 0.12, 0.2), new THREE.MeshBasicMaterial({ color: 0xfff3e0 }));
  lb.position.y = 0.8; laserMesh.add(lb);
  laserMesh.visible = false; scene.add(laserMesh);

  supermanMesh = makeSuperman(); supermanMesh.visible = false; scene.add(supermanMesh);

  explosionGroup = new THREE.Group(); explosionGroup.visible = false;
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ color: [0xff6a00, 0xffc400, 0xfff59d][i], transparent: true, opacity: 0.9, depthWrite: false }));
    explosionGroup.add(m);
  }
  scene.add(explosionGroup);

  puTex.shield = letterTexture('S', '#2196F3');
  puTex.laser = letterTexture('L', '#ff5722');
  puTex.missile = letterTexture('\u2191', '#43a047');
}

let carKey = '';
let kerbDayMat = null, stars = null;
function buildNightObjects() {
  // stars
  const n = 260, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 85 + Math.random() * 10;
    pos[i * 3] = Math.cos(a) * r * 0.9; pos[i * 3 + 1] = 12 + Math.random() * 55; pos[i * 3 + 2] = -Math.abs(Math.sin(a)) * r - 10;
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: 0xffffff, size: 0.9, sizeAttenuation: false, fog: false }));
  scene.add(stars);
  // nitro flames
  flameGroup = new THREE.Group();
  for (const x of [-0.45, 0.45]) {
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.26, 2.0, 10), N.flameMat); outer.rotation.x = Math.PI / 2; outer.position.set(x, 0.5, 2.5);
    const core = new THREE.Mesh(new THREE.ConeGeometry(0.12, 1.2, 8), N.flameCore); core.rotation.x = Math.PI / 2; core.position.set(x, 0.5, 2.1);
    flameGroup.add(outer, core);
  }
  flameGroup.visible = false; scene.add(flameGroup);
  // headlight beam on the road
  beamMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 24), new THREE.MeshBasicMaterial({ map: N.beamTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  beamMesh.rotation.x = -Math.PI / 2; beamMesh.position.set(0, 0.07, -13.5);
  beamMesh.visible = false; scene.add(beamMesh);
  // nitro speed streaks
  for (let i = 0; i < 40; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 5 + Math.random() * 4), N.streakMat);
    m.rotation.x = -Math.PI / 2;
    const side = Math.random() < 0.5 ? -1 : 1;
    m.position.set(side * (1.5 + Math.random() * 8), 0.3 + Math.random() * 3.5, -50 + Math.random() * 62);
    m.visible = false; scene.add(m); streaks.push(m);
  }
}

function applyTheme(name) {
  theme = name;
  const night = name === 'nfs';
  if (night && !N.road) { buildNight(); buildNightObjects(); kerbDayMat = kerbL.material; }
  const bg = night ? 0x12102b : SKY;
  scene.background = new THREE.Color(bg);
  scene.fog = night ? new THREE.Fog(bg, 12, 50) : new THREE.Fog(bg, 22, 62);
  hemiLight.color.set(night ? 0x7a84d8 : 0xffffff); hemiLight.groundColor.set(night ? 0x1a1a33 : 0x557755); hemiLight.intensity = night ? 0.8 : 0.95;
  sunLight.color.set(night ? 0x9ab0ff : 0xffffff); sunLight.intensity = night ? 0.4 : 0.8;
  grassMesh.material.color.set(night ? 0x0a0b17 : 0x3f8f3a);
  roadTex = night ? N.road : roadTexDay;
  roadMesh.material.map = roadTex; roadMesh.material.needsUpdate = true;
  if (kerbDayMat) { kerbL.material = night ? N.neonCyan : kerbDayMat; kerbR.material = night ? N.neonPink : kerbDayMat; }
  if (stars) stars.visible = night;
  if (!night) { flameGroup && (flameGroup.visible = false); beamMesh && (beamMesh.visible = false); streaks.forEach((m) => { m.visible = false; }); }
  // drop cached scenery so it is rebuilt in the new style
  for (const k of ['trees', 'rivals']) { for (const m of maps[k].values()) scene.remove(m); maps[k].clear(); }
  carKey = ''; // the player car is rebuilt too (new lighting)
}

// ---------- per-frame syncing ----------
function syncList(map, items, make, update, key) {
  const seen = new Set();
  for (const it of items) {
    let m = map.get(it);
    const k = key ? key(it) : '';
    if (m && m.userData.k !== k) { scene.remove(m); map.delete(it); m = null; }
    if (!m) { m = make(it); m.userData.k = k; scene.add(m); map.set(it, m); }
    update(m, it);
    seen.add(it);
  }
  for (const [it, m] of map) if (!seen.has(it)) { scene.remove(m); map.delete(it); }
}

const wx = (x) => (x - W / 2) * XS;
const lanesX = (l) => [W * 0.18, W * 0.5, W * 0.82][l];
const wz = (y) => (y - pcy) * ZS;
const hash = (s) => { let h = 0; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); };

function makeTree(t) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(G.trunk, M.trunk); trunk.position.y = 0.55; g.add(trunk);
  const kind = hash(t.sprite || 't1') % 3;
  const leaf = [M.leaf1, M.leaf2, M.leaf3][kind];
  const s = 0.9 + (hash((t.sprite || '') + Math.round(t.x)) % 40) / 100;
  if (kind === 1) {
    const top = new THREE.Mesh(G.sphere, leaf); top.scale.set(1.3 * s, 1.2 * s, 1.3 * s); top.position.y = 2.2; g.add(top);
  } else {
    for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(G.cone, leaf); c.scale.set(1.35 * s - i * 0.3, 0.9 * s, 1.35 * s - i * 0.3); c.position.y = 1.5 + i * 0.85; g.add(c); }
  }
  return g;
}

export function projectToCanvas(x2d, y2d, yWorld = 1) {
  const v = new THREE.Vector3(wx(x2d), yWorld, wz(y2d));
  v.project(camera);
  return { x: (v.x * 0.5 + 0.5) * W, y: (-v.y * 0.5 + 0.5) * H };
}

export function render3D() {
  if (!renderer) return;
  const p = state.player;
  if (!p) return;
  // keep the WebGL canvas at the 2D canvas' logical size
  if (sizeW !== canvas.width || sizeH !== canvas.height) {
    sizeW = canvas.width; sizeH = canvas.height;
    renderer.setSize(sizeW, sizeH, false);
    camera.aspect = sizeW / sizeH; camera.updateProjectionMatrix();
  }
  pcy = p.y + p.height / 2;
  const t = performance.now() / 1000;
  const px = wx(p.x);
  const nfs = isNFS(state);
  if ((nfs ? 'nfs' : 'day') !== theme) applyTheme(nfs ? 'nfs' : 'day');

  // road scroll: 10 px per metre / 40 px per unit; one texture period = 4 units
  roadTex.offset.y = ((state.distance * 10 * ZS) / 4) % 1;

  // player car
  const wantKey = state.selectedCar || 'mycar';
  if (carKey !== wantKey) {
    carKey = wantKey;
    while (playerCar.children.length) playerCar.remove(playerCar.children[0]);
    playerCar.add(makeCar(CAR_COLORS[wantKey === 'mycar' ? 'mycar' : wantKey] || CAR_COLORS.mycar));
  }
  playerCar.position.set(px, 0, 0);
  playerCar.rotation.y = -(p.targetX - p.x) * 0.0018;  // lean into the lane change
  playerCar.visible = !(nfs && state.invuln > 0 && Math.floor(state.frames / 4) % 2 === 0); // blink after a wreck

  // start / finish gates
  startGate.position.set(0, 0, state.distance * 10 * ZS);
  startGate.visible = startGate.position.z < 40;
  startGate.children.forEach((c, i) => { c.visible = !nfs || i === 0; }); // NFS: just the checkered grid line
  finishGate.position.set(0, 0, (state.distance - RACE_DISTANCE) * 10 * ZS);
  finishGate.visible = finishGate.position.z > -70;

  // chase camera: behind and above the car, following it a little sideways
  const cx = px * 0.55;
  if (nfs) {
    // low, close chase camera: speed feels much faster. The FOV opens up and the camera drops back on nitro.
    const boost = state.nitro && state.nitro.active ? 1 : 0;
    fovK += (boost - fovK) * 0.08;
    const fov = 70 + fovK * 16;
    if (Math.abs(camera.fov - fov) > 0.05) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.position.set(cx, 5.4 + fovK * 0.4, 12.8 + fovK * 2.2);
    if (state.shake > 0) { const k = state.shake / 26; camera.position.x += (Math.random() - 0.5) * 0.7 * k; camera.position.y += (Math.random() - 0.5) * 0.5 * k; }
    camera.lookAt(cx * 0.85, 1.3, -16);
  } else {
    if (camera.fov !== 76) { camera.fov = 76; camera.updateProjectionMatrix(); }
    camera.position.set(cx, 9.6, 16.5);
    camera.lookAt(cx * 0.8, 0.3, -9);
  }

  if (nfs) {
    // headlight beam, nitro flames and speed streaks
    beamMesh.visible = true; beamMesh.position.x = px;
    const on = !!(state.nitro && state.nitro.active) && p.alive;
    flameGroup.visible = on;
    if (on) { flameGroup.position.set(px, 0, 0); const f = 0.8 + Math.random() * 0.5; flameGroup.scale.set(1, 1, f); }
    N.streakMat.opacity = Math.min(0.5, fovK * 0.6);
    const step = state.speed * ZS * 1.5;
    for (const m of streaks) {
      m.visible = fovK > 0.05;
      m.position.z += step;
      if (m.position.z > 14) m.position.z -= 62;
    }
  }

  syncList(maps.trees, state.trees, nfs ? (tr) => (hash(String(tr.sprite)) % 3 === 0 ? makeLamp() : makeBuilding(tr)) : makeTree, (m, tr) => {
    const side = (tr.x + tr.width / 2) < W / 2 ? -1 : 1;
    if (nfs) {
      const lamp = !m.userData.half;
      const off = lamp ? ROAD_W / 2 + 0.9 : ROAD_W / 2 + 1.1 + m.userData.half + (hash(String(tr.sprite)) % 14) / 10;
      m.position.set(side * off, 0, wz(tr.y + tr.height / 2));
      if (lamp) m.rotation.y = side < 0 ? Math.PI : 0; // lamp arm reaches over the road
    } else {
      const off = 5.7 + (hash(String(tr.sprite)) % 30) / 10;
      m.position.set(side * off, 0, wz(tr.y + tr.height / 2));
    }
  }, (tr) => (nfs ? 'n' : 'd') + String(tr.sprite));

  // NFS rivals: ghost racers positioned by how far ahead / behind they are
  syncList(maps.rivals, nfs ? (state.rivals || []) : [], (r) => {
    const g = makeCar(r.color);
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.6), new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.22, depthWrite: false }));
    glow.rotation.x = -Math.PI / 2; glow.position.y = 0.05; g.add(glow); // neon underglow
    return g;
  }, (m, r) => {
    const z = (state.distance - r.dist) * 10 * ZS;
    m.position.set(wx(r.x), 0, z);
    m.rotation.y = -(lanesX(r.lane) - r.x) * 0.002;
    m.visible = z < 11 && z > -62;
  }, (r) => String(r.color));

  syncList(maps.obstacles, state.obstacles, (o) => {
    if (o.type === 'oil') {
      const m = new THREE.Mesh(G.oil, M.oil); m.rotation.x = -Math.PI / 2; m.scale.set(1.5, 0.9, 1);
      const g = new THREE.Group(); m.position.y = 0.04; g.add(m); return g;
    }
    return makeCar(CAR_COLORS[o.carColor] || CAR_COLORS.red);
  }, (m, o) => m.position.set(wx(o.x), 0, wz(o.y + o.height / 2)), (o) => o.type + ':' + (o.carColor || ''));

  syncList(maps.coins, state.coins, (c) => {
    const m = new THREE.Mesh(G.coin, new THREE.MeshLambertMaterial({ color: new THREE.Color(c.color || '#ffd700'), emissive: new THREE.Color(c.color || '#ffd700'), emissiveIntensity: 0.35 }));
    m.rotation.z = Math.PI / 2;
    const g = new THREE.Group(); m.position.y = 0; g.add(m); return g;
  }, (m, c) => { m.position.set(wx(c.x), 1.0 + Math.sin(t * 3 + c.x) * 0.1, wz(c.y)); m.rotation.y = t * 3; }, (c) => String(c.color));

  syncList(maps.ammos, state.ammos || [], () => {
    const g = new THREE.Group();
    const orb = new THREE.Mesh(G.sphere, new THREE.MeshLambertMaterial({ color: 0xffd54a, emissive: 0xffa000, emissiveIntensity: 0.5 })); orb.scale.setScalar(0.7); g.add(orb);
    const gun = new THREE.Mesh(G.box, mat(0x222222)); gun.scale.set(0.2, 0.28, 0.75); gun.position.set(0, 0.05, 0); g.add(gun);
    return g;
  }, (m, a) => { m.position.set(wx(a.x), 1.0 + Math.sin(t * 3) * 0.12, wz(a.y)); m.rotation.y = t * 2; });

  syncList(maps.powerups, state.powerups || [], (pu) => {
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: puTex[pu.type], depthWrite: false }));
    spr.scale.set(2.1, 2.1, 1);
    const g = new THREE.Group(); g.add(spr); return g;
  }, (m, pu) => m.position.set(wx(pu.x), 1.5 + Math.sin(t * 3) * 0.2, wz(pu.y)), (pu) => pu.type);

  syncList(maps.bullets, state.bullets || [], () => {
    const m = new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ color: 0xffe066 })); m.scale.set(0.12, 0.12, 0.55); return m;
  }, (m, b) => m.position.set(wx(b.x), 0.9, wz(b.y)));

  syncList(maps.missiles, state.missileShots || [], () => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.1, 10), mat(0xeeeeee)); body.rotation.x = Math.PI / 2; g.add(body);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.4, 10), mat(0xe53935)); tip.rotation.x = -Math.PI / 2; tip.position.z = -0.75; g.add(tip);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.7, 8), new THREE.MeshBasicMaterial({ color: 0xffa000 })); flame.rotation.x = Math.PI / 2; flame.position.z = 0.85; g.add(flame);
    return g;
  }, (m, ms) => m.position.set(wx(ms.x), 0.9, wz(ms.y)));

  syncList(maps.bursts, state.bursts || [], () => {
    return new THREE.Mesh(G.sphere, new THREE.MeshBasicMaterial({ color: 0xffb300, transparent: true, opacity: 0.8, depthWrite: false }));
  }, (m, b) => { const k = b.age / b.max; m.position.set(wx(b.x), 1.0, wz(b.y)); m.scale.setScalar(0.5 + k * 2.2); m.material.opacity = 0.85 * (1 - k); });

  // shield bubble (blinks in its last 2 seconds, like the 2D version)
  const shieldOn = state.shieldFrames > 0 && p.alive && (state.shieldFrames > 120 || Math.floor(state.frames / 6) % 2 === 0);
  shieldMesh.visible = shieldOn;
  if (shieldOn) { shieldMesh.position.set(px, 1.0, 0); const s = 1 + Math.sin(state.frames * 0.2) * 0.03; shieldMesh.scale.set(2.6 * s, 2.2 * s, 3.0 * s); }

  // laser
  laserMesh.visible = !!state.laser;
  if (state.laser) laserMesh.position.set(0, 0, wz(state.laser.y));

  // Superman: flies along the left lane, lying flat, head forward
  const sm = state.superman;
  supermanMesh.visible = !!sm;
  if (sm) {
    supermanMesh.position.set(wx(sm.x), 2.1 + Math.sin(sm.age / 12) * 0.12, wz(sm.y));
    const cape = supermanMesh.getObjectByName('cape');
    if (cape) cape.rotation.x = -Math.PI / 2 + Math.sin(sm.age / 2) * 0.25;
  }

  // crash explosion
  const ex = state.explosion;
  explosionGroup.visible = !!ex;
  if (ex) {
    const k = Math.min(1, (Date.now() - ex.start) / 1400);
    explosionGroup.position.set(px, 1.2, 0);
    explosionGroup.children.forEach((m, i) => { m.scale.setScalar((1.2 + k * 3.2) * (1 - i * 0.28)); m.material.opacity = 0.9 * (1 - k * 0.9); });
    playerCar.visible = k < 0.25;
  }

  renderer.render(scene, camera);
}

// Floating texts (+BONUS, SUPERMAN...) are 2D overlays, positioned over the projected 3D spot.
export function drawFloatingTexts3D() {
  if (isNFS(state) && state.rivals) {
    for (const r of state.rivals) {
      const z = (state.distance - r.dist) * 10 * ZS;
      if (z > 6 || z < -40) continue;
      const pt = projectToCanvas(r.x, pcy + z / ZS, 2.6);
      const k = Math.max(0.55, 1 - Math.abs(z) / 60);
      ctx.save();
      ctx.font = 'bold ' + Math.round(22 * k) + 'px sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(0,0,0,0.8)'; ctx.lineJoin = 'round';
      ctx.fillStyle = '#' + r.color.toString(16).padStart(6, '0');
      ctx.strokeText(r.name, pt.x, pt.y); ctx.fillText(r.name, pt.x, pt.y);
      ctx.restore();
    }
  }
  for (const tx of state.floatingTexts) {
    const elapsed = Date.now() - tx.startTime;
    const progress = elapsed / tx.duration;
    const pt = projectToCanvas(tx.x, tx.y, 1.6);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - progress);
    ctx.fillStyle = tx.color || '#FFD700';
    ctx.strokeStyle = 'rgba(0,0,0,0.75)';
    ctx.lineWidth = 6;
    ctx.lineJoin = 'round';
    ctx.font = 'bold 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeText(tx.text, pt.x, pt.y - progress * 40);
    ctx.fillText(tx.text, pt.x, pt.y - progress * 40);
    ctx.restore();
  }
}

// ---------- public control ----------
let ready = false;
export function ensure3D() {
  if (ready) return true;
  init();
  ready = true;
  return true;
}

let shown = false;
export function set3DVisible(on) {
  if (!ready || on === shown) return;
  shown = on;
  el3d.style.display = on ? 'block' : 'none';
  canvas.style.background = on ? 'transparent' : '';
  canvas.style.position = on ? 'relative' : '';
  canvas.style.zIndex = on ? '1' : '';
}
