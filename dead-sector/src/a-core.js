/* ============================================================
   死区值班 DEAD SECTOR — 核心：工具 / 存档 / 音效 / 输入 / 渲染基础
   ============================================================ */
'use strict';

const VIEW_W = 960, VIEW_H = 600;
const WORLD_W = 1400, WORLD_H = 900;
const TAU = Math.PI * 2;
/* 仅调试用：地址后加 ?dev=1 才启用 L/ K / V 三个测试键与低经验门槛 */
const DEV = /[?&]dev=1(?:&|$)/.test(location.search);

/* 运行期错误收集：冒烟测试通过它判断有没有抛异常，也方便现场排障 */
const BootErrors = [];
window.__err = BootErrors;
addEventListener('error', (e) => { BootErrors.push(String(e.message || e.error)); });
addEventListener('unhandledrejection', (e) => { BootErrors.push('rejection: ' + String(e.reason)); });

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a = 1, b = 0) => b + Math.random() * (a - b);
const randi = (a, b) => Math.floor(rand(b + 1, a));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dist2 = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay; return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
const angTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const fmtTime = (s) => { s = Math.max(0, Math.floor(s)); return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'); };
const shuffle = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/* ---------------- 存档 ---------------- */
const Save = {
  KEY: 'deadsector.save.v1',
  d: { bestWave: 0, bestScore: 0, bestKills: 0, totalRuns: 0, muted: false, seen: false },
  load() {
    try {
      const raw = localStorage.getItem(this.KEY);
      if (raw) Object.assign(this.d, JSON.parse(raw));
    } catch (e) { /* 存档损坏时静默回退 */ }
    return this.d;
  },
  save() { try { localStorage.setItem(this.KEY, JSON.stringify(this.d)); } catch (e) {} },
  submit(run) {
    const d = this.d;
    d.bestWave = Math.max(d.bestWave, run.wave);
    d.bestScore = Math.max(d.bestScore, run.score);
    d.bestKills = Math.max(d.bestKills, run.kills);
    d.totalRuns++;
    this.save();
  }
};

/* ---------------- 音效（纯合成，无外部资源） ---------------- */
const Sound = {
  ctx: null, master: null,
  get muted() { return Save.d.muted; },
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.55;
      this.master.connect(this.ctx.destination);
    } catch (e) { this.ctx = null; }
  },
  noise(dur = 0.12, vol = 0.3, freq = 1200, q = 1, slide = 0) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, n = c.sampleRate * dur;
    const buf = c.createBuffer(1, n, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = c.createBufferSource(); src.buffer = buf;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = freq; bp.Q.value = q;
    const g = c.createGain(); g.gain.value = vol;
    if (slide) bp.frequency.exponentialRampToValueAtTime(Math.max(60, freq + slide), c.currentTime + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start();
  },
  tone(freq, dur = 0.1, type = 'square', vol = 0.12, slide = 0) {
    if (!this.ctx || this.muted) return;
    const c = this.ctx, t0 = c.currentTime;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master); o.start(t0); o.stop(t0 + dur + 0.03);
  },
  shot(kind) {
    if (kind === 'shotgun') { this.noise(0.16, 0.34, 700, 0.7, -400); this.tone(90, 0.14, 'sawtooth', 0.1, -50); }
    else if (kind === 'smg') { this.noise(0.05, 0.16, 1800, 1.2, -600); this.tone(320, 0.04, 'square', 0.05, -80); }
    else if (kind === 'rifle') { this.noise(0.12, 0.3, 1000, 0.9, -500); this.tone(150, 0.1, 'sawtooth', 0.08, -60); }
    else { this.noise(0.07, 0.22, 1400, 1, -700); this.tone(220, 0.06, 'square', 0.06, -100); }
  },
  hit() { this.noise(0.05, 0.18, 420, 1.6, -200); },
  kill() { this.noise(0.18, 0.22, 260, 0.8, -140); this.tone(70, 0.16, 'sine', 0.09, -20); },
  hurt() { this.tone(110, 0.24, 'sawtooth', 0.14, -60); this.noise(0.12, 0.2, 240, 0.6, -100); },
  levelup() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.09), i * 70)); },
  pickup() { this.tone(880, 0.06, 'triangle', 0.06); this.tone(1320, 0.08, 'triangle', 0.05); },
  wave() { this.tone(196, 0.5, 'sine', 0.08, -30); },
  over() { [330, 262, 208, 156].forEach((f, i) => setTimeout(() => this.tone(f, 0.4, 'sawtooth', 0.08, -20), i * 160)); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.08), i * 130)); }
};

/* ---------------- 输入 ---------------- */
const Input = {
  keys: {}, pressed: {},
  mouse: { x: VIEW_W / 2, y: VIEW_H / 2, wx: 0, wy: 0, down: false, inside: true },
  touch: { move: null, aim: null },
  bind() {
    addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault();
      if (!Input.keys[k]) Input.pressed[k] = true;
      Input.keys[k] = true;
      onKey(k);
    });
    addEventListener('keyup', (e) => { Input.keys[e.key.toLowerCase()] = false; });
    addEventListener('blur', () => { Input.keys = {}; });

    const cv = document.getElementById('cv');
    cv.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      Sound.init();
      if (e.pointerType === 'touch') {
        const p = viewPos(e);
        if (p.x < VIEW_W / 2 && !Input.touch.move) Input.touch.move = { ox: p.x, oy: p.y, x: p.x, y: p.y, id: e.pointerId };
        else if (p.x >= VIEW_W / 2 && !Input.touch.aim) { Input.touch.aim = { ox: p.x, oy: p.y, x: p.x, y: p.y, id: e.pointerId }; Input.mouse.down = true; }
      } else {
        Input.mouse.down = true;
        const p = viewPos(e); Input.mouse.x = p.x; Input.mouse.y = p.y;
      }
    });
    addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch') {
        const p = viewPos(e);
        [Input.touch.move, Input.touch.aim].forEach((t) => { if (t && t.id === e.pointerId) { t.x = p.x; t.y = p.y; } });
        if (Input.touch.aim && Input.touch.aim.id === e.pointerId) { Input.mouse.x = p.x; Input.mouse.y = p.y; }
      } else {
        const p = viewPos(e); Input.mouse.x = p.x; Input.mouse.y = p.y; Input.mouse.inside = true;
      }
    });
    const up = (e) => {
      if (e.pointerType === 'touch') {
        if (Input.touch.move && Input.touch.move.id === e.pointerId) Input.touch.move = null;
        if (Input.touch.aim && Input.touch.aim.id === e.pointerId) { Input.touch.aim = null; Input.mouse.down = false; }
      } else Input.mouse.down = false;
    };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    cv.addEventListener('contextmenu', (e) => e.preventDefault());
  },
  reset() { this.keys = {}; this.pressed = {}; this.mouse.down = false; this.touch.move = null; this.touch.aim = null; },
  axis() {
    let x = 0, y = 0;
    if (this.keys['a'] || this.keys['arrowleft']) x -= 1;
    if (this.keys['d'] || this.keys['arrowright']) x += 1;
    if (this.keys['w'] || this.keys['arrowup']) y -= 1;
    if (this.keys['s'] || this.keys['arrowdown']) y += 1;
    if (this.touch.move) {
      const t = this.touch.move, dx = t.x - t.ox, dy = t.y - t.oy, m = Math.hypot(dx, dy) || 1;
      const k = Math.min(1, m / 46);
      x += (dx / m) * k; y += (dy / m) * k;
    }
    const m = Math.hypot(x, y);
    return m > 1 ? { x: x / m, y: y / m } : { x, y };
  }
};

/* ---------------- 画布 ---------------- */
const cv = document.getElementById('cv');
const ctx = cv.getContext('2d');
let DPR = 1, CSS_W = 0, CSS_H = 0, SCALE = 1, OFF_X = 0, OFF_Y = 0;

function resizeCanvas() {
  const r = cv.getBoundingClientRect();
  DPR = Math.min(2, window.devicePixelRatio || 1);
  CSS_W = r.width; CSS_H = r.height;
  cv.width = Math.max(1, Math.round(CSS_W * DPR));
  cv.height = Math.max(1, Math.round(CSS_H * DPR));
  SCALE = Math.min(CSS_W / VIEW_W, CSS_H / VIEW_H);
  OFF_X = (CSS_W - VIEW_W * SCALE) / 2;
  OFF_Y = (CSS_H - VIEW_H * SCALE) / 2;
}
function viewPos(e) {
  const r = cv.getBoundingClientRect();
  return { x: (e.clientX - r.left - OFF_X) / SCALE, y: (e.clientY - r.top - OFF_Y) / SCALE };
}
function beginView() {
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  ctx.clearRect(0, 0, CSS_W, CSS_H);
  ctx.translate(OFF_X, OFF_Y);
  ctx.scale(SCALE, SCALE);
}
addEventListener('resize', () => { resizeCanvas(); });

/* ---------------- 绘图小工具 ---------------- */
function circle(x, y, r, fill, stroke, lw = 1.5) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
}
function glowCircle(x, y, r, color, alpha = 0.35) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha; ctx.fillStyle = g;
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
}
function shadowEllipse(x, y, rx, ry, a = 0.35) {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fillStyle = 'rgba(0,0,0,' + a + ')'; ctx.fill();
}
function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

/* ---------------- 地面（一次性烘焙，血渍也画在这上面） ---------------- */
let groundCanvas = null, groundCtx = null;
function bakeGround() {
  groundCanvas = document.createElement('canvas');
  groundCanvas.width = WORLD_W; groundCanvas.height = WORLD_H;
  const g = groundCanvas.getContext('2d');
  groundCtx = g;

  g.fillStyle = '#1b221a'; g.fillRect(0, 0, WORLD_W, WORLD_H);

  // 大块明暗
  for (let i = 0; i < 26; i++) {
    const x = rand(WORLD_W), y = rand(WORLD_H), r = rand(320, 90);
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    const c = Math.random() > 0.5 ? '36,44,32' : '10,14,10';
    rg.addColorStop(0, 'rgba(' + c + ',0.55)'); rg.addColorStop(1, 'rgba(' + c + ',0)');
    g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 停车场白线
  g.save();
  for (let i = 0; i < 7; i++) {
    const x = 120 + i * 190;
    g.fillStyle = 'rgba(210,225,190,0.055)';
    g.fillRect(x, 90, 7, 720);
  }
  g.fillStyle = 'rgba(210,225,190,0.045)'; g.fillRect(60, 470, 1280, 8);
  g.restore();

  // 沥青颗粒
  for (let i = 0; i < 5200; i++) {
    const x = rand(WORLD_W), y = rand(WORLD_H);
    const v = rand(1);
    g.fillStyle = v > 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.3)';
    g.fillRect(x, y, rand(3, 1), rand(3, 1));
  }
  // 裂缝
  g.strokeStyle = 'rgba(0,0,0,0.45)'; g.lineWidth = 1.4;
  for (let i = 0; i < 16; i++) {
    let x = rand(WORLD_W), y = rand(WORLD_H);
    g.beginPath(); g.moveTo(x, y);
    const steps = randi(4, 12);
    for (let s = 0; s < steps; s++) { x += rand(38, -38); y += rand(38, -38); g.lineTo(x, y); }
    g.stroke();
  }
  // 旧血渍
  for (let i = 0; i < 10; i++) {
    const x = rand(WORLD_W), y = rand(WORLD_H), r = rand(60, 18);
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, 'rgba(70,12,14,0.5)'); rg.addColorStop(1, 'rgba(70,12,14,0)');
    g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
  }
  // 碎石与残骸
  for (let i = 0; i < 130; i++) {
    const x = rand(WORLD_W), y = rand(WORLD_H);
    g.save(); g.translate(x, y); g.rotate(rand(TAU));
    g.fillStyle = Math.random() > 0.6 ? 'rgba(160,170,150,0.10)' : 'rgba(0,0,0,0.4)';
    g.fillRect(0, 0, rand(16, 3), rand(6, 2));
    g.restore();
  }
  // 杂草
  for (let i = 0; i < 340; i++) {
    const x = rand(WORLD_W), y = rand(WORLD_H);
    g.strokeStyle = 'rgba(120,160,90,' + rand(0.3, 0.08) + ')'; g.lineWidth = 1;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(6, -6), y - rand(10, 3)); g.stroke();
  }
  // 边界的黑暗
  const edge = g.createLinearGradient(0, 0, 0, WORLD_H);
  edge.addColorStop(0, 'rgba(0,0,0,0.6)'); edge.addColorStop(0.15, 'rgba(0,0,0,0)');
  edge.addColorStop(0.85, 'rgba(0,0,0,0)'); edge.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = edge; g.fillRect(0, 0, WORLD_W, WORLD_H);
  const edge2 = g.createLinearGradient(0, 0, WORLD_W, 0);
  edge2.addColorStop(0, 'rgba(0,0,0,0.6)'); edge2.addColorStop(0.12, 'rgba(0,0,0,0)');
  edge2.addColorStop(0.88, 'rgba(0,0,0,0)'); edge2.addColorStop(1, 'rgba(0,0,0,0.6)');
  g.fillStyle = edge2; g.fillRect(0, 0, WORLD_W, WORLD_H);
}

function splatGround(x, y, r, color) {
  if (!groundCtx) return;
  const g = groundCtx;
  g.globalAlpha = 0.55;
  for (let i = 0; i < 5; i++) {
    const a = rand(TAU), d = rand(r, 0);
    g.fillStyle = color;
    g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rand(r * 0.8, r * 0.2), 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
}

/* ---------------- 灯光遮罩 ---------------- */
const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W; lightCanvas.height = VIEW_H;
const lctx = lightCanvas.getContext('2d');

function drawLighting(px, py, aim) {
  lctx.setTransform(1, 0, 0, 1, 0, 0);
  lctx.clearRect(0, 0, VIEW_W, VIEW_H);
  lctx.fillStyle = 'rgba(3,5,4,0.72)';
  lctx.fillRect(0, 0, VIEW_W, VIEW_H);

  lctx.globalCompositeOperation = 'destination-out';

  // 身周微光
  let g = lctx.createRadialGradient(px, py, 6, px, py, 214);
  g.addColorStop(0, 'rgba(0,0,0,0.98)');
  g.addColorStop(0.42, 'rgba(0,0,0,0.66)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = g;
  lctx.beginPath(); lctx.arc(px, py, 214, 0, TAU); lctx.fill();

  // 头灯锥形
  const flicker = 0.9 + Math.sin(performance.now() / 90) * 0.03 + rand(0.04, -0.02);
  const R = 520 * flicker, HALF = 0.52;
  g = lctx.createRadialGradient(px, py, 30, px, py, R);
  g.addColorStop(0, 'rgba(0,0,0,1)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.86, 'rgba(0,0,0,0.35)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  lctx.fillStyle = g;
  lctx.beginPath();
  lctx.moveTo(px, py);
  lctx.arc(px, py, R, aim - HALF, aim + HALF);
  lctx.closePath(); lctx.fill();

  // 枪口闪光 / 爆炸短暂照亮
  if (G.flashLight > 0) {
    const g2 = lctx.createRadialGradient(px, py, 10, px, py, 520);
    g2.addColorStop(0, 'rgba(0,0,0,' + 0.5 * G.flashLight + ')');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    lctx.fillStyle = g2;
    lctx.beginPath(); lctx.arc(px, py, 520, 0, TAU); lctx.fill();
  }
  lctx.globalCompositeOperation = 'source-over';

  // 光源染色
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const warm = ctx.createRadialGradient(px, py, 0, px, py, 340);
  warm.addColorStop(0, 'rgba(255,196,120,0.10)');
  warm.addColorStop(1, 'rgba(255,196,120,0)');
  ctx.fillStyle = warm;
  ctx.beginPath(); ctx.arc(px, py, 320, 0, TAU); ctx.fill();
  ctx.restore();

  ctx.drawImage(lightCanvas, 0, 0);
}

/* ---------------- 主状态 ---------------- */
const G = {
  state: 'menu',
  time: 0, runTime: 0, wave: 1, waveActive: false, betweenTimer: 0,
  spawnQueue: [], spawnTimer: 0, waveTotal: 0, waveSpawned: 0, waveKilled: 0,
  zombies: [], bullets: [], ebullets: [], particles: [], orbs: [], pickups: [], floaters: [],
  player: null, camera: { x: 0, y: 0 },
  kills: 0, score: 0, combo: 0, comboT: 0,
  shake: 0, flashLight: 0, hitFlash: 0,
  level: 1, xp: 0, xpNext: 5,
  bossRef: null, pendingLevels: 0,
  vignette: 1
};
