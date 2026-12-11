/* ============================================================
   死区值班 DEAD SECTOR — 界面：HUD / 菜单 / 升级 / 结算 / 主循环
   ============================================================ */
const $id = (id) => document.getElementById(id);

const ICONS = {
  bullet: '<path d="M3 12h10M11 8l5 4-5 4"/>',
  rate:   '<circle cx="10" cy="10" r="6.4"/><path d="M10 6.4V10l2.6 1.6"/>',
  hp:     '<path d="M10 3.2 16 6v5.1c0 3.2-2.6 5-6 5.9-3.4-.9-6-2.7-6-5.9V6z"/><path d="M10 7.6v4.8M7.6 10h4.8"/>',
  speed:  '<path d="M4 14h6l2-7h4"/><path d="M11 17h4"/>',
  crit:   '<circle cx="10" cy="10" r="5.4"/><path d="M10 2.4v3M10 14.6v3M2.4 10h3M14.6 10h3"/>',
  pierce: '<path d="M3 12h8a3 3 0 0 0 0-6H8"/><path d="M11 12a3 3 0 0 1 0 6H8"/>',
  regen:  '<circle cx="10" cy="10" r="6.4"/><path d="M10 7v6M7 10h6"/>',
  magnet: '<path d="M6 4v7a4 4 0 0 0 8 0V4"/><path d="M6 4h3M11 4h3"/>',
  knock:  '<path d="M4 10h9"/><path d="M13 6l4 4-4 4"/><path d="M4 15h5"/>',
  multi:  '<path d="M4 6h9M4 10h9M4 14h9"/><path d="M13 4l4 2-4 2M13 12l4 2-4 2"/>',
  dash:   '<path d="M5 5l6 5-6 5"/><path d="M11 5l6 5-6 5"/>',
  gun:    '<path d="M3 11h8l2-4h4v4l-3 1v4h-2v-3H8v3H6v-3H3z"/>'
};

/* ---------------- HUD ---------------- */
const hudCache = {};
function setTxt(id, v) { if (hudCache[id] !== v) { hudCache[id] = v; const e = $id(id); if (e) e.textContent = v; } }
function setHTML(id, v) { if (hudCache['h' + id] !== v) { hudCache['h' + id] = v; const e = $id(id); if (e) e.innerHTML = v; } }
function setW(id, v) { if (hudCache['w' + id] !== v) { hudCache['w' + id] = v; const e = $id(id); if (e) e.style.width = v + '%'; } }

function updateHUD() {
  const p = G.player;
  if (!p) return;
  setTxt('hp-txt', Math.ceil(p.hp) + ' / ' + Math.round(p.maxHp));
  setW('hp-fill', clamp(p.hp / p.maxHp, 0, 1) * 100);
  setTxt('stat-time', fmtTime(G.runTime));
  setTxt('stat-kills', G.kills);
  setTxt('stat-score', G.score);
  setTxt('lv-num', G.level);
  setTxt('xp-txt', Math.floor(G.xp) + ' / ' + G.xpNext + ' XP');
  setW('xp-fill', clamp(G.xp / G.xpNext, 0, 1) * 100);
  const maxCd = p.stats.dashCd;
  setW('dash-fill', clamp((maxCd - Math.max(0, p.dashCd)) / maxCd, 0, 1) * 100);
  $id('dash-fill').style.background = p.dashCd > 0 ? 'rgba(78,224,200,0.45)' : 'var(--teal)';
}

function updateHUDWave() {
  const n = G.wave;
  setTxt('wave-kicker', '第 ' + n + ' 波');
  setTxt('wave-name', WAVE_NAMES[(n - 1) % 10]);
  const left = G.spawnQueue.length + G.zombies.length;
  setTxt('wave-sub', left > 0 ? '感染者：' + left : '清理完毕');
  setW('wave-prog', G.waveTotal ? ((G.waveTotal - left) / G.waveTotal) * 100 : 0);
}

function updateHUDGun() {
  const p = G.player;
  const key = p.weapons[p.wep];
  const W = WEAPONS[key];
  setTxt('gun-name', W.name);
  setHTML('gun-icon', '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round" style="color:#cfe0b8">' + ICONS.gun + '</svg>');
  setHTML('gun-keys', p.weapons.map((w, i) => '<span class="gk' + (i === p.wep ? ' on' : '') + '">' + (i + 1) + '</span>').join(''));
}

function updateHUDXP() { if (G.player) { setTxt('lv-num', G.level); setTxt('xp-txt', Math.floor(G.xp) + ' / ' + G.xpNext + ' XP'); setW('xp-fill', clamp(G.xp / G.xpNext, 0, 1) * 100); } }

/* ---------------- 提示 ---------------- */
let bannerTimer = null;
function showBanner(a, b, red) {
  const b1 = $id('banner').querySelector('.b1'), b2 = $id('banner').querySelector('.b2');
  b1.textContent = a; b2.textContent = b || '';
  $id('banner').classList.toggle('red', !!red);
  $id('banner').classList.add('on');
  clearTimeout(bannerTimer);
  bannerTimer = setTimeout(() => $id('banner').classList.remove('on'), 2600);
}
let toastTimer = null;
function toast(msg, dim) {
  const box = $id('toasts');
  const d = document.createElement('div');
  d.className = 'toast' + (dim ? ' dim' : '');
  d.textContent = msg;
  box.appendChild(d);
  setTimeout(() => { d.style.transition = 'opacity .3s'; d.style.opacity = '0'; setTimeout(() => d.remove(), 320); }, 1800);
}
function showHurt() {
  const h = $id('hurt');
  h.classList.add('on');
  clearTimeout(h._t);
  h._t = setTimeout(() => h.classList.remove('on'), 130);
}

/* ---------------- 屏幕切换 ---------------- */
function screen(id) {
  ['menu', 'pause', 'levelup', 'gameover', 'victory', 'howto'].forEach((s) => {
    const e = $id(s); if (!e) return;
    e.classList.toggle('on', s === id);
  });
}

/* ---------------- 开始 / 结束 ---------------- */
function resetRun() {
  G.zombies = []; G.bullets = []; G.ebullets = []; G.particles = [];
  G.orbs = []; G.pickups = []; G.floaters = [];
  G.time = 0; G.runTime = 0; G.wave = 0; G.waveActive = false; G.betweenTimer = 0;
  G.spawnQueue = []; G.spawnTimer = 0; G.waveTotal = 0; G.waveSpawned = 0;
  G.kills = 0; G.score = 0; G.combo = 0; G.comboT = 0;
  G.shake = 0; G.flashLight = 0; G.hitFlash = 0;
  G.level = 1; G.xp = 0; G.xpNext = xpNeed(1); G.pendingLevels = 0;
  G.bossRef = null; G.endless = false; G.camera = { x: clamp(WORLD_W / 2 - VIEW_W / 2, 0, WORLD_W - VIEW_W), y: clamp(WORLD_H / 2 - VIEW_H / 2, 0, WORLD_H - VIEW_H) };
  G.player = newPlayer();
  G.player.x = WORLD_W / 2; G.player.y = WORLD_H / 2;
  G.player.aim = -Math.PI / 2;
  for (const k in hudCache) delete hudCache[k];
}

function startGame() {
  Sound.init();
  Save.load();
  resizeCanvas();
  bakeGround();
  resetRun();
  G.state = 'playing';
  Input.reset();
  screen(null);
  $id('hud').classList.remove('hide');
  updateHUDWave(); updateHUDGun(); updateHUD();
  startWave(1);
  toast('WASD 移动 · 鼠标瞄准 · 按住左键射击', true);
  setTimeout(() => toast('Shift 冲刺可以穿过尸群', true), 3400);
}

function pauseGame() {
  if (G.state !== 'playing') return;
  G.state = 'paused';
  $id('pause-left').textContent = G.zombies.length;
  $id('p-wave').textContent = G.wave;
  $id('p-kills').textContent = G.kills;
  $id('p-score').textContent = G.score;
  $id('p-time').textContent = fmtTime(G.runTime);
  screen('pause');
  $id('frame').classList.add('paused');
  Input.mouse.down = false;
}

function resumeGame() {
  if (G.state !== 'paused') return;
  G.state = 'playing';
  screen(null);
  $id('frame').classList.remove('paused');
  Input.reset();
}

function gameOver() {
  if (G.state === 'over') return;
  G.state = 'over';
  Sound.over();
  Save.submit({ wave: G.wave, score: G.score, kills: G.kills });
  $id('go-wave-n').textContent = G.wave;
  $id('go-kills').textContent = G.kills;
  $id('go-score').textContent = G.score;
  $id('go-time').textContent = fmtTime(G.runTime);
  $id('go-wave').textContent = '倒在第 ' + G.wave + ' 波 · ' + WAVE_NAMES[(G.wave - 1) % 10].replace(/\s/g, '');
  const v = G.wave >= 9 ? '离直升机只差最后一口气。' : G.wave >= 6 ? '你守住了大半夜，但灯还是灭了。' : G.wave >= 3 ? '第一晚，你学到了什么叫“背后”。' : '值班日志第一页就写完了。';
  $id('go-verdict').textContent = v;
  $id('go-best').textContent = '最高记录 · 第 ' + Save.d.bestWave + ' 波 · ' + Save.d.bestScore + ' 分';
  screen('gameover');
  $id('hud').classList.add('hide');
}

function winGame() {
  G.state = 'victory';
  Sound.win();
  Save.submit({ wave: 10, score: G.score, kills: G.kills });
  $id('vc-time').textContent = fmtTime(G.runTime);
  $id('vc-wave').textContent = 10;
  $id('vc-kills').textContent = G.kills;
  $id('vc-score').textContent = G.score;
  $id('vc-lv').textContent = G.level;
  screen('victory');
  $id('hud').classList.add('hide');
}

function continueEndless() {
  G.endless = true;
  G.state = 'playing';
  screen(null);
  $id('hud').classList.remove('hide');
  Input.reset();
  startWave(11);
  showBanner('无尽模式', '救援直升机走了 · 你选择留下');
}

function backToMenu() {
  G.state = 'menu';
  screen('menu');
  $id('hud').classList.add('hide');
  $id('frame').classList.remove('paused');
  refreshMenu();
}

/* ---------------- 升级三选一 ---------------- */
let currentCards = [];
function availableCards() {
  const p = G.player;
  const out = [];
  for (const u of UPGRADES) {
    if ((p.up[u.id] || 0) < (u.max || 99)) out.push({ kind: 'up', def: u, w: u.w });
  }
  for (const wid of WEAPON_ORDER) {
    if (wid !== 'pistol' && p.weapons.indexOf(wid) < 0) out.push({ kind: 'weapon', id: wid, def: WEAPON_CARDS[wid], w: WEAPON_CARDS[wid].w });
  }
  return out;
}
function rollCards(n = 3) {
  const pool = availableCards().slice();
  const res = [];
  while (res.length < n && pool.length) {
    let total = pool.reduce((a, b) => a + b.w, 0);
    let r = Math.random() * total, idx = 0;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].w; if (r <= 0) { idx = i; break; } }
    res.push(pool.splice(idx, 1)[0]);
  }
  return res;
}
function openLevelUp() {
  if (G.state !== 'playing') return;
  G.state = 'levelup';
  Input.mouse.down = false;
  $id('up-lv').textContent = 'LV ' + G.level;
  const cards = rollCards(3);
  currentCards = cards;
  const host = $id('up-cards');
  host.innerHTML = cards.map((c, i) => {
    const cls = c.kind === 'weapon' ? 'weapon' : (c.def.rare ? 'rare' : '');
    return '<button class="card ' + cls + '" data-key="' + (i + 1) + '" data-i="' + i + '">' +
      '<div class="ico"><svg viewBox="0 0 20 20" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[c.def.icon] || ICONS.bullet) + '</svg></div>' +
      '<div class="tag">' + c.def.tag + '</div>' +
      '<h3>' + c.def.name + '</h3>' +
      '<p>' + c.def.desc + '</p>' +
      '</button>';
  }).join('');
  host.querySelectorAll('.card').forEach((b) => b.addEventListener('click', () => pickCard(+b.dataset.i)));
  screen('levelup');
  Sound.levelup();
}
function pickCard(i) {
  if (G.state !== 'levelup') return;
  const c = currentCards[i];
  if (!c) return;
  const p = G.player;
  if (c.kind === 'weapon') {
    p.weapons.push(c.id);
    p.weapons.sort((a, b) => WEAPON_ORDER.indexOf(a) - WEAPON_ORDER.indexOf(b));
    p.wep = p.weapons.indexOf(c.id);
    p.fireCd = 0.2;
    updateHUDGun();
    toast('获 得 · ' + WEAPONS[c.id].name);
  } else {
    c.def.apply(p);
    p.up[c.def.id] = (p.up[c.def.id] || 0) + 1;
    toast(c.def.name + ' · 等级 ' + p.up[c.def.id]);
  }
  Sound.tone(880, 0.1, 'triangle', 0.07);
  G.pendingLevels--;
  if (G.pendingLevels > 0) { openLevelUp(); }
  else { G.state = 'playing'; screen(null); Input.reset(); }
}

/* ---------------- 菜单 ---------------- */
function refreshMenu() {
  $id('best-wave').textContent = Save.d.bestWave;
  $id('best-score').textContent = Save.d.bestScore;
  $id('best-kills').textContent = Save.d.bestKills;
}
function toggleMute() {
  Save.d.muted = !Save.d.muted;
  Save.save();
  $id('mute').textContent = '[M] 声音 ' + (Save.d.muted ? '关' : '开');
  if (!Save.d.muted) Sound.tone(660, 0.08, 'triangle', 0.06);
}

/* ---------------- 按键 ---------------- */
function onKey(k) {
  if (k === 'm') { toggleMute(); return; }
  if (DEV && G.state === 'playing') {
    if (k === 'l') { G.pendingLevels++; openLevelUp(); return; }
    if (k === 'k') { G.zombies.slice().forEach((z) => { if (!z.dead) killZombie(z, 0); }); return; }
    if (k === 'v') { winGame(); return; }
    if (k === 'g') { G.player.hp = G.player.maxHp; return; }
  }
  if (G.state === 'menu') {
    if (k === 'enter') startGame();
  } else if (G.state === 'playing') {
    if (k === 'p' || k === 'escape') pauseGame();
  } else if (G.state === 'paused') {
    if (k === 'p' || k === 'escape') resumeGame();
  } else if (G.state === 'over') {
    if (k === 'r' || k === 'enter') startGame();
  } else if (G.state === 'victory') {
    if (k === 'enter') continueEndless();
  } else if (G.state === 'levelup') {
    if (k === '1' || k === '2' || k === '3') pickCard(parseInt(k, 10) - 1);
  }
}

/* ---------------- 主循环 ---------------- */
let lastTs = 0, acc = 0;
function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000 || 0);
  lastTs = ts;

  if (G.state === 'playing') {
    updateGame(dt);
  }
  if (G.player && (G.state === 'playing' || G.state === 'paused' || G.state === 'levelup')) {
    renderGame();
    updateHUD();
    updateHUDWave();
  }
  Input.pressed = {};
  requestAnimationFrame(loop);
}

function updateGame(dt) {
  G.time += dt;
  G.runTime += dt;
  if (G.flashLight > 0) G.flashLight = Math.max(0, G.flashLight - dt * 6);
  if (G.hitFlash > 0) G.hitFlash = Math.max(0, G.hitFlash - dt * 3);
  if (G.comboT > 0) { G.comboT -= dt; if (G.comboT <= 0) G.combo = 0; }
  updatePlayer(dt);
  updateZombies(dt);
  updateBullets(dt);
  updateOrbs(dt);
  updatePickups(dt);
  updateParticles(dt);
  updateWaves(dt);
  updateCamera(dt);
  if (G.state === 'playing') updateHUDWave();
}

/* ---------------- 启动 ---------------- */
function boot() {
  Save.load();
  resizeCanvas();
  Input.bind();
  $id('mute').textContent = '[M] 声音 ' + (Save.d.muted ? '关' : '开');
  refreshMenu();
  screen('menu');

  $id('btn-start').onclick = () => startGame();
  $id('btn-howto').onclick = () => screen('howto');
  $id('btn-howto-back').onclick = () => screen('menu');
  $id('btn-resume').onclick = () => resumeGame();
  $id('btn-quit').onclick = () => { G.state = 'playing'; gameOver(); };
  $id('btn-retry').onclick = () => startGame();
  $id('btn-menu').onclick = () => backToMenu();
  $id('btn-endless').onclick = () => continueEndless();
  $id('btn-vmenu').onclick = () => backToMenu();
  $id('mute').onclick = () => toggleMute();
  $id('pause').onclick = (e) => { if (e.target === $id('pause')) resumeGame(); };

  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'playing') pauseGame(); });

  requestAnimationFrame(loop);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
