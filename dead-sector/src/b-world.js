/* ============================================================
   死区值班 DEAD SECTOR — 世界：玩家 / 武器 / 尸群 / 波次 / 战斗 / 渲染
   ============================================================ */

/* ---------------- 武器表 ---------------- */
const WEAPONS = {
  pistol:  { slot:'1', name:'手枪',     dmg:14,  rate:3.6,  spread:0.022, speed:980,  pellets:1, life:0.85, color:'#ffe6a3', kick:2.5, size:2.6, snd:'pistol',
             desc:'可靠的起点，无限弹药，中距离够用。' },
  shotgun: { slot:'2', name:'霰弹枪',   dmg:10,  rate:1.25, spread:0.30,  speed:900,  pellets:7, life:0.36, color:'#ffd07a', kick:8.5, size:3.0, snd:'shotgun',
             desc:'一次 7 颗弹丸，贴脸能把一整排掀翻，但射程很短。' },
  smg:     { slot:'3', name:'冲锋枪',   dmg:8.5, rate:11.5, spread:0.105, speed:1080, pellets:1, life:0.70, color:'#c7f6ff', kick:1.6, size:2.2, snd:'smg',
             desc:'每秒十一发，用来在尸群靠近前把它们削薄。' },
  rifle:   { slot:'4', name:'战斗步枪', dmg:31,  rate:2.1,  spread:0.014, speed:1250, pellets:1, life:1.15, color:'#ff9f7a', kick:4.5, size:2.8, snd:'rifle',
             desc:'单发高伤，专门用来点名大块头。' }
};
const WEAPON_ORDER = ['pistol', 'shotgun', 'smg', 'rifle'];

/* ---------------- 僵尸表 ---------------- */
const ZTYPE = {
  walker:  { r:13, hp:36,  spd:52,  dmg:7,  xp:1,  score:10,  col:'#6f8a5e', col2:'#4d6342', name:'游荡者' },
  runner:  { r:10, hp:24,  spd:116, dmg:5,  xp:1,  score:14,  col:'#93b06d', col2:'#5f7548', name:'疾行者' },
  spitter: { r:12, hp:48,  spd:44,  dmg:0,  xp:2,  score:24,  col:'#7fae96', col2:'#4d6f5c', name:'吐酸者' },
  brute:   { r:24, hp:200, spd:38,  dmg:16, xp:5,  score:44,  col:'#5d6b4e', col2:'#3a4431', name:'大块头' },
  boss:    { r:40, hp:1500, spd:44, dmg:22, xp:20, score:320, col:'#7a3f3f', col2:'#4a2222', name:'暴君' }
};

const WAVE_NAMES = ['破 晓', '低 语', '脚 步', '铁 门', '停 电', '走 廊', '潮 水', '信 号', '冷 雨', '最后一夜'];
const WAVE_SUB = ['第一夜总是最安静的', '它们开始学你的节奏', '别回头', '门撑不住了', '灯全灭了', '窄廊里没有退路', '像潮水一样', '电台里有人的声音', '雨会盖住血味', '直升机还有 4 分钟'];

/* ---------------- 升级池 ---------------- */
const UPGRADES = [
  { id:'dmg',    name:'枪管加固', tag:'伤害', icon:'bullet', w:12, max:99, apply:p=>{p.stats.damage+=0.18}, desc:'所有武器伤害 <b>+18%</b>。' },
  { id:'rate',   name:'快慢机',   tag:'射速', icon:'rate',   w:11, max:99, apply:p=>{p.stats.rate+=0.15},   desc:'射速 <b>+15%</b>。' },
  { id:'hp',     name:'防弹插板', tag:'生命', icon:'hp',     w:10, max:99, apply:p=>{p.maxHp+=25; p.hp=Math.min(p.maxHp,p.hp+25)}, desc:'最大生命 <b>+25</b>，并立刻回复 25 点。' },
  { id:'speed',  name:'战术靴',   tag:'移动', icon:'speed',  w:8,  max:99, apply:p=>{p.stats.speedMul+=0.09}, desc:'移动速度 <b>+9%</b>。' },
  { id:'crit',   name:'弱点识读', tag:'暴击', icon:'crit',   w:7,  max:99, apply:p=>{p.stats.crit+=0.12},   desc:'暴击率 <b>+12%</b>，暴击造成双倍伤害。' },
  { id:'pierce', name:'穿甲弹',   tag:'穿透', icon:'pierce', w:6,  max:99, apply:p=>{p.stats.pierce+=1},   desc:'子弹可以多穿透 <b>1</b> 个目标。' },
  { id:'regen',  name:'应急包',   tag:'回复', icon:'regen',  w:6,  max:99, apply:p=>{p.stats.regen+=0.6},  desc:'每秒自动回复 <b>0.6</b> 点生命。' },
  { id:'magnet', name:'回收钩',   tag:'拾取', icon:'magnet', w:5,  max:99, apply:p=>{p.stats.magnet*=1.5},  desc:'经验吸取范围 <b>+50%</b>。' },
  { id:'knock',  name:'冲击握把', tag:'击退', icon:'knock',  w:5,  max:99, apply:p=>{p.stats.knock+=0.4},  desc:'子弹击退力度 <b>+40%</b>。' },
  { id:'multi',  name:'双联弹匣', tag:'弹道', icon:'multi',  w:4,  max:3,  apply:p=>{p.stats.multishot+=1}, desc:'单发武器（手枪/冲锋枪/步枪）额外射出 <b>1</b> 发子弹。', rare:true },
  { id:'dash',   name:'轻装',     tag:'冲刺', icon:'dash',   w:4,  max:99, apply:p=>{p.stats.dashCd*=0.82; p.stats.dashPow+=0.3}, desc:'冲刺冷却 <b>-18%</b>，冲刺距离更远。' }
];
const WEAPON_CARDS = {
  shotgun: { name:'拾获霰弹枪', tag:'新武器', icon:'gun', w:7, desc:'近距离火力覆盖，换枪键切换。' },
  smg:     { name:'拾获冲锋枪', tag:'新武器', icon:'gun', w:7, desc:'高射速压制，换枪键切换。' },
  rifle:   { name:'拾获战斗步枪', tag:'新武器', icon:'gun', w:5, desc:'单发高伤，点名大块头。' }
};

/* ---------------- 玩家 ---------------- */
function newPlayer() {
  return {
    x: WORLD_W / 2, y: WORLD_H / 2, r: 12,
    hp: 100, maxHp: 100,
    aim: -Math.PI / 2, vx: 0, vy: 0,
    weapons: ['pistol'], wep: 0, fireCd: 0, muzzle: 0, recoil: 0,
    inv: 0, dashCd: 0, dashT: 0, dashDx: 0, dashDy: 0,
    up: {}, flash: 0, walk: 0,
    stats: { damage: 1, rate: 1, speedMul: 1, pierce: 0, multishot: 0, crit: 0.05, magnet: 78, regen: 0, knock: 1, dashCd: 3.0, dashPow: 1 }
  };
}

/* ---------------- 波次 ---------------- */
function buildWave(n) {
  const q = [];
  const count = Logic.waveCount(n);
  for (let i = 0; i < count; i++) q.push(Logic.pickType(Math.random() * 100, n));
  if (Logic.bossWave(n)) q.push('boss');
  return shuffle(q);
}

function startWave(n) {
  G.wave = n; G.waveActive = true;
  G.spawnQueue = buildWave(n);
  G.waveTotal = G.spawnQueue.length;
  G.waveSpawned = 0; G.spawnTimer = n % 5 === 0 ? 1.6 : 0.6;
  showBanner('第 ' + n + ' 波', WAVE_NAMES[(n - 1) % 10] + ' · ' + WAVE_SUB[(n - 1) % 10]);
  Sound.wave();
  updateHUDWave();
}

function updateWaves(dt) {
  if (!G.waveActive) {
    if (G.betweenTimer > 0) {
      G.betweenTimer -= dt;
      if (G.betweenTimer <= 0) startWave(G.wave + 1);
    }
    return;
  }
  // 出怪
  if (G.spawnQueue.length) {
    G.spawnTimer -= dt;
    if (G.spawnTimer <= 0) {
      const t = G.spawnQueue.pop();
      G.spawnTimer = Math.max(0.22, 0.95 - G.wave * 0.045);
      spawnZombie(t);
      G.waveSpawned++;
    }
  }
  // 波次结束判定
  if (!G.spawnQueue.length && G.zombies.length === 0) {
    G.waveActive = false;
    G.score += G.wave * 120;
    if (G.wave === 10 && !G.endless) { winGame(); return; }
    G.betweenTimer = 5;
    showBanner('第 ' + G.wave + ' 波 · 清除', '喘口气 · 5 秒后来下一批');
    updateHUDWave();
  }
}

function spawnZombie(type) {
  const T = ZTYPE[type];
  const p = G.player;
  let x, y, tries = 0;
  do {
    const a = rand(TAU), d = rand(820, 620);
    x = clamp(p.x + Math.cos(a) * d, 40, WORLD_W - 40);
    y = clamp(p.y + Math.sin(a) * d, 40, WORLD_H - 40);
    tries++;
  } while (dist2(x, y, p.x, p.y) < 320 * 320 && tries < 12);

  const hpScale = 1 + (G.wave - 1) * 0.17 + Math.max(0, G.wave - 8) * 0.12;
  const spdScale = 1 + Math.min(0.55, G.wave * 0.022);
  const z = {
    type, x, y, r: T.r,
    hp: Math.round(T.hp * hpScale), maxHp: Math.round(T.hp * hpScale),
    spd: T.spd * spdScale * rand(1.08, 0.92),
    dmg: T.dmg, xp: T.xp, score: T.score,
    flash: 0, atkCd: rand(0.6, 0), wob: rand(TAU),
    vx: 0, vy: 0, phase: rand(TAU), hitBack: 0, dead: false,
    boss: type === 'boss'
  };
  if (z.boss) { G.bossRef = z; showBanner('暴 君', '它比门还高'); Sound.tone(70, 0.7, 'sawtooth', 0.12, -20); }
  G.zombies.push(z);
}

/* ---------------- 战斗 ---------------- */
function shoot(p) {
  const key = p.weapons[p.wep];
  const W = WEAPONS[key];
  if (p.fireCd > 0) return;
  p.fireCd = 1 / (W.rate * p.stats.rate);
  p.muzzle = 0.07;
  p.recoil = W.kick;
  G.flashLight = Math.max(G.flashLight, 0.55);
  G.shake = Math.max(G.shake, W.kick * 0.55);
  Sound.shot(W.snd);

  const extra = W.pellets === 1 ? p.stats.multishot : 0;
  const n = W.pellets + extra;
  for (let i = 0; i < n; i++) {
    const spread = (W.pellets > 1) ? rand(W.spread, -W.spread) : (extra ? (i - extra / 2) * 0.055 + rand(0.012, -0.012) : rand(W.spread, -W.spread));
    const a = p.aim + spread;
    const mx = p.x + Math.cos(p.aim) * 16, my = p.y + Math.sin(p.aim) * 16;
    const crit = Math.random() < p.stats.crit;
    G.bullets.push({
      x: mx, y: my, px: mx, py: my,
      vx: Math.cos(a) * W.speed * rand(1.04, 0.96),
      vy: Math.sin(a) * W.speed * rand(1.04, 0.96),
      dmg: W.dmg * p.stats.damage * (crit ? 2 : 1),
      crit, life: W.life, pierce: p.stats.pierce,
      size: W.size, color: W.color, hit: []
    });
  }
}

function hurtZombie(z, dmg, crit, ang, knock) {
  z.hp -= dmg;
  z.flash = 0.12;
  z.hitBack = 0.14;
  const kb = (knock || 120) * (z.boss ? 0.12 : z.type === 'brute' ? 0.35 : 1) / (1 + z.r * 0.02);
  z.vx += Math.cos(ang) * kb; z.vy += Math.sin(ang) * kb;
  for (let i = 0; i < (crit ? 8 : 4); i++) {
    G.particles.push({
      x: z.x + rand(8, -8), y: z.y + rand(8, -8),
      vx: Math.cos(ang + rand(0.9, -0.9)) * rand(240, 60) + z.vx * 0.4,
      vy: Math.sin(ang + rand(0.9, -0.9)) * rand(240, 60) + z.vy * 0.4,
      life: rand(0.5, 0.2), max: 0.5, size: rand(3.4, 1.4),
      color: Math.random() > 0.35 ? '#8d1f22' : '#c9323a', grav: 1
    });
  }
  G.floaters.push({ x: z.x + rand(6, -6), y: z.y - z.r - 4, vy: -46, life: 0.75, text: Math.round(dmg), color: crit ? '#ffd166' : '#e8f0e0', size: crit ? 16 : 12 });
  if (z.hp <= 0 && !z.dead) killZombie(z, ang);
}

function killZombie(z, ang) {
  z.dead = true;
  G.kills++;
  G.score += z.score;
  G.combo++; G.comboT = 2.2;
  Sound.kill();
  // 地面血渍
  splatGround(z.x, z.y, z.r * rand(2.4, 1.5), z.type === 'boss' ? 'rgba(120,30,30,0.7)' : 'rgba(95,20,22,0.65)');
  // 尸体影子
  if (groundCtx) {
    groundCtx.globalAlpha = 0.5;
    groundCtx.fillStyle = '#0a0d09';
    groundCtx.beginPath(); groundCtx.ellipse(z.x, z.y, z.r * 1.5, z.r * 1.15, rand(TAU), 0, TAU); groundCtx.fill();
    groundCtx.globalAlpha = 1;
  }
  for (let i = 0; i < (z.boss ? 46 : 14); i++) {
    const a = rand(TAU), s = rand(z.boss ? 420 : 260, 40);
    G.particles.push({
      x: z.x, y: z.y, vx: Math.cos(a) * s, vy: Math.sin(a) * s,
      life: rand(0.85, 0.3), max: 0.85, size: rand(4.5, 1.6),
      color: Math.random() > 0.3 ? '#7c1a1d' : '#a8282c', grav: 1
    });
  }
  // 经验球
  const orbs = z.boss ? 10 : z.type === 'brute' ? 3 : 1;
  for (let i = 0; i < orbs; i++) {
    G.orbs.push({
      x: z.x + rand(12, -12), y: z.y + rand(12, -12),
      vx: rand(90, -90), vy: rand(90, -90),
      v: z.boss ? Math.ceil(z.xp / 10) : z.xp, life: 26, r: 4
    });
  }
  // 掉落
  const healChance = z.boss ? 1 : z.type === 'brute' ? 0.3 : 0.055;
  if (Math.random() < healChance) G.pickups.push({ x: z.x, y: z.y, type: 'heal', life: 24, r: 9, t: 0 });
  if (z.boss) {
    G.pickups.push({ x: z.x + 26, y: z.y, type: 'heal', life: 40, r: 9, t: 0 });
    G.bossRef = null;
    G.shake = 16;
    showBanner('暴君 已倒下', '地面在震');
  }
  G.shake = Math.max(G.shake, z.boss ? 18 : 3);
}

function damagePlayer(dmg, fromX, fromY) {
  const p = G.player;
  if (p.inv > 0 || G.state !== 'playing') return;
  p.hp -= dmg;
  p.inv = 0.6;
  p.flash = 0.25;
  G.hitFlash = 0.35;
  G.shake = Math.max(G.shake, 8);
  Sound.hurt();
  const a = angTo(fromX, fromY, p.x, p.y);
  for (let i = 0; i < 10; i++) {
    G.particles.push({
      x: p.x, y: p.y, vx: Math.cos(a + rand(0.8, -0.8)) * rand(220, 60), vy: Math.sin(a + rand(0.8, -0.8)) * rand(220, 60),
      life: rand(0.5, 0.2), max: 0.5, size: rand(3, 1), color: '#b8303a', grav: 1
    });
  }
  showHurt();
  G.floaters.push({ x: p.x, y: p.y - 24, vy: -50, life: 0.8, text: '-' + Math.round(dmg), color: '#ff6b6b', size: 15 });
  if (p.hp <= 0) { p.hp = 0; gameOver(); }
}

/* ---------------- 更新：玩家 ---------------- */
function updatePlayer(dt) {
  const p = G.player;
  const ax = Input.axis();
  // 瞄准
  if (Input.touch.aim) {
    const t = Input.touch.aim;
    p.aim = Math.atan2(t.y - t.oy, t.x - t.ox);
  } else {
    const wx = G.camera.x + Input.mouse.x, wy = G.camera.y + Input.mouse.y;
    p.aim = angTo(p.x, p.y, wx, wy);
  }
  // 冲刺
  if (p.dashCd > 0) p.dashCd -= dt;
  if ((Input.pressed['shift'] || Input.pressed[' ']) && p.dashCd <= 0) {
    const dir = (ax.x || ax.y) ? ax : { x: Math.cos(p.aim), y: Math.sin(p.aim) };
    const m = Math.hypot(dir.x, dir.y) || 1;
    p.dashDx = dir.x / m; p.dashDy = dir.y / m;
    p.dashT = 0.17; p.dashCd = p.stats.dashCd; p.inv = Math.max(p.inv, 0.34);
    Sound.tone(520, 0.12, 'sine', 0.06, 260);
    for (let i = 0; i < 6; i++) G.particles.push({ x: p.x, y: p.y, vx: rand(60, -60), vy: rand(60, -60), life: 0.3, max: 0.3, size: 2.4, color: '#9fe8d8', grav: 0 });
  }
  // 移动
  let spd = 205 * p.stats.speedMul;
  if (p.dashT > 0) {
    p.dashT -= dt;
    const step = Logic.dashDistance(spd, p.stats.dashPow, dt);
    p.x += p.dashDx * step;
    p.y += p.dashDy * step;
    if (Math.random() < 0.6) G.particles.push({ x: p.x, y: p.y, vx: rand(30, -30), vy: rand(30, -30), life: 0.35, max: 0.35, size: 3, color: '#7fd8c8', grav: 0 });
  } else {
    p.x += ax.x * spd * dt;
    p.y += ax.y * spd * dt;
    p.walk += Math.hypot(ax.x, ax.y) * dt * 11;
  }
  p.x = clamp(p.x, 22, WORLD_W - 22);
  p.y = clamp(p.y, 22, WORLD_H - 22);

  // 射击
  if (p.fireCd > 0) p.fireCd -= dt;
  if (Input.mouse.down) shoot(p);
  if (p.muzzle > 0) p.muzzle -= dt;
  if (p.recoil > 0) p.recoil = Math.max(0, p.recoil - dt * 40);
  if (p.inv > 0) p.inv -= dt;
  if (p.flash > 0) p.flash -= dt;
  // 回复
  if (p.stats.regen > 0 && p.hp < p.maxHp) p.hp = Math.min(p.maxHp, p.hp + p.stats.regen * dt);

  // 换枪
  if (Input.pressed['1']) switchWeapon(0);
  if (Input.pressed['2']) switchWeapon(1);
  if (Input.pressed['3']) switchWeapon(2);
  if (Input.pressed['4']) switchWeapon(3);
}

function switchWeapon(i) {
  const p = G.player;
  if (i < p.weapons.length && p.wep !== i) {
    p.wep = i; p.fireCd = 0.18;
    Sound.tone(660, 0.05, 'square', 0.05);
    updateHUDGun();
  }
}

/* ---------------- 更新：尸群 ---------------- */
function updateZombies(dt) {
  const p = G.player;
  const zs = G.zombies;
  for (let i = zs.length - 1; i >= 0; i--) {
    const z = zs[i];
    if (z.dead) { zs.splice(i, 1); continue; }
    if (z.flash > 0) z.flash -= dt;
    if (z.hitBack > 0) z.hitBack -= dt;
    z.phase += dt * (z.type === 'runner' ? 9 : 4);
    z.wob += dt * 2;

    const dx = p.x - z.x, dy = p.y - z.y;
    const d = Math.hypot(dx, dy) || 1;
    let targetSpd = z.spd;

    if (z.type === 'spitter') {
      if (d < 300) targetSpd = -z.spd * 0.55;
      if (d > 520) targetSpd = z.spd;
      z.atkCd -= dt;
      if (d < 400 && z.atkCd <= 0) {
        z.atkCd = rand(3.4, 2.2);
        const a = angTo(z.x, z.y, p.x, p.y) + rand(0.06, -0.06);
        G.ebullets.push({ x: z.x, y: z.y, vx: Math.cos(a) * 250, vy: Math.sin(a) * 250, life: 3.2, dmg: 8 + G.wave, r: 5 });
        Sound.tone(240, 0.14, 'sawtooth', 0.05, 120);
      }
    }
    if (z.boss) {
      z.atkCd -= dt;
      if (z.atkCd <= 0) {
        z.atkCd = 6;
        for (let k = 0; k < 2; k++) {
          const a = rand(TAU);
          G.zombies.push({ type: 'walker', x: z.x + Math.cos(a) * 50, y: z.y + Math.sin(a) * 50, r: 13, hp: 40, maxHp: 40, spd: 62, dmg: 9, xp: 1, score: 10, flash: 0, atkCd: 1, wob: 0, vx: 0, vy: 0, phase: 0, hitBack: 0, dead: false });
        }
        Sound.tone(90, 0.3, 'sawtooth', 0.09, -30);
      }
    }

    // 移动 + 抖动
    const wob = Math.sin(z.wob * 3.1) * (z.type === 'runner' ? 0.35 : 0.16);
    const a = Math.atan2(dy, dx) + wob;
    z.vx += Math.cos(a) * targetSpd * dt * 7;
    z.vy += Math.sin(a) * targetSpd * dt * 7;
    const drag = Math.pow(0.0016, dt);
    z.vx *= drag; z.vy *= drag;
    z.x += z.vx * dt; z.y += z.vy * dt;

    // 相互推挤
    for (let j = i - 1; j >= 0; j--) {
      const o = zs[j];
      if (!o || o.dead) continue;
      const ddx = o.x - z.x, ddy = o.y - z.y;
      const minD = z.r + o.r;
      const dd = ddx * ddx + ddy * ddy;
      if (dd < minD * minD && dd > 0.01) {
        const dl = Math.sqrt(dd), push = (minD - dl) * 0.5;
        const nx = ddx / dl, ny = ddy / dl;
        z.x -= nx * push; z.y -= ny * push;
        o.x += nx * push; o.y += ny * push;
      }
    }
    z.x = clamp(z.x, 16, WORLD_W - 16);
    z.y = clamp(z.y, 16, WORLD_H - 16);

    // 攻击玩家
    if (d < z.r + p.r + 4) {
      z.atkCd -= dt;
      if (z.atkCd <= 0 && z.type !== 'spitter') {
        z.atkCd = z.type === 'runner' ? 0.7 : 1.0;
        damagePlayer(z.dmg + Math.floor(G.wave * 0.4), z.x, z.y);
        z.vx -= (dx / d) * 90; z.vy -= (dy / d) * 90;
      }
    }
  }
}

/* ---------------- 更新：子弹 ---------------- */
function updateBullets(dt) {
  const zs = G.zombies;
  for (let i = G.bullets.length - 1; i >= 0; i--) {
    const b = G.bullets[i];
    b.px = b.x; b.py = b.y;
    b.x += b.vx * dt; b.y += b.vy * dt;
    b.life -= dt;
    if (b.life <= 0 || b.x < 0 || b.y < 0 || b.x > WORLD_W || b.y > WORLD_H) { G.bullets.splice(i, 1); continue; }
    let removed = false;
    for (let j = 0; j < zs.length; j++) {
      const z = zs[j];
      if (z.dead || b.hit.indexOf(z) >= 0) continue;
      if (dist2(b.x, b.y, z.x, z.y) < (z.r + b.size + 2) * (z.r + b.size + 2)) {
        b.hit.push(z);
        hurtZombie(z, b.dmg, b.crit, Math.atan2(b.vy, b.vx), 130 * G.player.stats.knock);
        Sound.hit();
        if (b.pierce > 0) { b.pierce--; } else { G.bullets.splice(i, 1); removed = true; break; }
      }
    }
    if (removed) continue;
  }
  // 敌方子弹
  const p = G.player;
  for (let i = G.ebullets.length - 1; i >= 0; i--) {
    const b = G.ebullets[i];
    b.x += b.vx * dt; b.y += b.vy * dt; b.life -= dt;
    if (b.life <= 0) { G.ebullets.splice(i, 1); continue; }
    if (dist2(b.x, b.y, p.x, p.y) < (p.r + b.r) * (p.r + b.r)) {
      damagePlayer(b.dmg, b.x, b.y);
      G.ebullets.splice(i, 1);
      continue;
    }
  }
}

/* ---------------- 更新：经验 / 掉落 / 粒子 / 飘字 ---------------- */
function updateOrbs(dt) {
  const p = G.player;
  const mag = p.stats.magnet;
  for (let i = G.orbs.length - 1; i >= 0; i--) {
    const o = G.orbs[i];
    o.life -= dt;
    if (o.life <= 0) { G.orbs.splice(i, 1); continue; }
    o.vx *= Math.pow(0.002, dt); o.vy *= Math.pow(0.002, dt);
    o.x += o.vx * dt; o.y += o.vy * dt;
    const d = dist(o.x, o.y, p.x, p.y);
    if (d < mag) {
      const a = angTo(o.x, o.y, p.x, p.y);
      const s = lerp(120, 620, 1 - clamp(d / mag, 0, 1));
      o.x += Math.cos(a) * s * dt; o.y += Math.sin(a) * s * dt;
    }
    if (d < p.r + 8) {
      G.orbs.splice(i, 1);
      addXP(o.v);
      Sound.pickup();
    }
  }
}
function updatePickups(dt) {
  const p = G.player;
  for (let i = G.pickups.length - 1; i >= 0; i--) {
    const k = G.pickups[i];
    k.life -= dt; k.t += dt;
    if (k.life <= 0) { G.pickups.splice(i, 1); continue; }
    if (dist2(k.x, k.y, p.x, p.y) < (p.r + k.r + 6) * (p.r + k.r + 6)) {
      G.pickups.splice(i, 1);
      const heal = 25;
      p.hp = Math.min(p.maxHp, p.hp + heal);
      Sound.pickup();
      G.floaters.push({ x: p.x, y: p.y - 26, vy: -46, life: 0.9, text: '+' + heal + ' HP', color: '#7cf0a0', size: 13 });
      toast('医疗包 +25');
    }
  }
}
function updateParticles(dt) {
  for (let i = G.particles.length - 1; i >= 0; i--) {
    const q = G.particles[i];
    q.life -= dt;
    if (q.life <= 0) { G.particles.splice(i, 1); continue; }
    q.x += q.vx * dt; q.y += q.vy * dt;
    q.vx *= Math.pow(0.08, dt); q.vy *= Math.pow(0.08, dt);
    if (q.grav) q.vy += 90 * dt;
  }
  for (let i = G.floaters.length - 1; i >= 0; i--) {
    const f = G.floaters[i];
    f.life -= dt; f.y += f.vy * dt; f.vy *= 0.94;
    if (f.life <= 0) G.floaters.splice(i, 1);
  }
}

/* ---------------- 经验 / 升级 ---------------- */
function xpNeed(level) { return DEV ? 2 : Logic.xpNeed(level); }
function addXP(v) {
  const r = Logic.applyXP({ level: G.level, xp: G.xp, xpNext: G.xpNext }, v, xpNeed);
  G.level = r.level; G.xp = r.xp; G.xpNext = r.xpNext;
  if (r.gained > 0) G.pendingLevels += r.gained;
  if (G.pendingLevels > 0 && G.state === 'playing') openLevelUp();
  updateHUDXP();
}

/* ---------------- 相机 ---------------- */
function updateCamera(dt) {
  const p = G.player;
  const tx = clamp(p.x - VIEW_W / 2, 0, WORLD_W - VIEW_W);
  const ty = clamp(p.y - VIEW_H / 2, 0, WORLD_H - VIEW_H);
  const k = 1 - Math.pow(0.0001, dt);
  G.camera.x = lerp(G.camera.x, tx, k);
  G.camera.y = lerp(G.camera.y, ty, k);
  if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 40);
}

/* ============================================================
   渲染
   ============================================================ */
function renderGame() {
  beginView();
  const p = G.player;
  const sh = G.shake;
  const sx = sh ? rand(sh, -sh) * 0.8 : 0;
  const sy = sh ? rand(sh, -sh) * 0.8 : 0;

  ctx.save();
  ctx.translate(-G.camera.x + sx, -G.camera.y + sy);

  // 地面
  if (groundCanvas) {
    ctx.drawImage(groundCanvas, 0, 0);
  }

  // 经验球
  for (const o of G.orbs) {
    const pulse = 0.7 + Math.sin(G.time * 8 + o.x) * 0.3;
    glowCircle(o.x, o.y, 14, 'rgba(184,240,74,0.75)', 0.5 * pulse);
    ctx.save(); ctx.translate(o.x, o.y); ctx.rotate(G.time * 2);
    ctx.fillStyle = '#d6ff7a';
    ctx.beginPath(); ctx.moveTo(0, -4.6); ctx.lineTo(3.4, 0); ctx.lineTo(0, 4.6); ctx.lineTo(-3.4, 0); ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  // 医疗包
  for (const k of G.pickups) {
    const pulse = 0.6 + Math.sin(G.time * 5 + k.x) * 0.4;
    if (k.life < 4 && Math.floor(G.time * 8) % 2 === 0) continue;
    glowCircle(k.x, k.y, 22, 'rgba(255,80,90,0.7)', 0.35 * pulse);
    ctx.save(); ctx.translate(k.x, k.y);
    ctx.fillStyle = '#f2f6ec'; rr(-8, -6, 16, 12, 2); ctx.fill();
    ctx.fillStyle = '#d33b45'; ctx.fillRect(-1.8, -4, 3.6, 8); ctx.fillRect(-5, -1.4, 10, 3.2);
    ctx.restore();
  }

  // 僵尸（按 y 排序）
  const sorted = G.zombies.slice().sort((a, b) => a.y - b.y);
  for (const z of sorted) drawZombie(z);

  drawPlayer(p);

  // 子弹
  for (const b of G.bullets) {
    ctx.strokeStyle = b.color; ctx.lineWidth = b.size; ctx.lineCap = 'round';
    ctx.globalAlpha = 0.85;
    ctx.beginPath(); ctx.moveTo(b.px, b.py); ctx.lineTo(b.x, b.y); ctx.stroke();
    ctx.globalAlpha = 1;
    glowCircle(b.x, b.y, 12, b.color, 0.4);
  }
  for (const b of G.ebullets) {
    glowCircle(b.x, b.y, 18, 'rgba(150,255,130,0.8)', 0.5);
    circle(b.x, b.y, b.r, '#b6ff9a', '#4b8f3a');
  }

  // 粒子
  for (const q of G.particles) {
    const a = clamp(q.life / q.max, 0, 1);
    ctx.globalAlpha = a;
    ctx.fillStyle = q.color;
    ctx.fillRect(q.x - q.size / 2, q.y - q.size / 2, q.size, q.size);
  }
  ctx.globalAlpha = 1;

  // 飘字
  for (const f of G.floaters) {
    const a = clamp(f.life / 0.75, 0, 1);
    ctx.globalAlpha = a;
    ctx.font = '700 ' + f.size + 'px ui-monospace,Consolas,monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillText(f.text, f.x + 1, f.y + 1);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();

  // 灯光（视口坐标）
  drawLighting(p.x - G.camera.x + sx, p.y - G.camera.y + sy, p.aim);

  // 暗角
  const vg = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_W * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.42)');
  ctx.fillStyle = vg; ctx.fillRect(0, 0, VIEW_W, VIEW_H);

  // Boss 血条
  if (G.bossRef && !G.bossRef.dead) drawBossBar(G.bossRef);

  // 准星
  if (!Input.touch.aim) drawCrosshair(Input.mouse.x, Input.mouse.y);

  // 受伤红屏
  if (G.hitFlash > 0) {
    ctx.fillStyle = 'rgba(180,20,26,' + (G.hitFlash * 0.5) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

function drawCrosshair(x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = 'rgba(196,246,92,0.8)';
  ctx.lineWidth = 1.4;
  const g = 5, l = 7;
  ctx.beginPath();
  ctx.moveTo(-g - l, 0); ctx.lineTo(-g, 0);
  ctx.moveTo(g, 0); ctx.lineTo(g + l, 0);
  ctx.moveTo(0, -g - l); ctx.lineTo(0, -g);
  ctx.moveTo(0, g); ctx.lineTo(0, g + l);
  ctx.stroke();
  ctx.fillStyle = 'rgba(196,246,92,0.9)';
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function drawBossBar(z) {
  const w = 380, x = (VIEW_W - w) / 2, y = 74;
  ctx.fillStyle = 'rgba(0,0,0,0.55)'; rr(x - 2, y - 2, w + 4, 14, 3); ctx.fill();
  ctx.fillStyle = 'rgba(90,20,22,0.9)'; rr(x, y, w, 10, 2); ctx.fill();
  const pct = clamp(z.hp / z.maxHp, 0, 1);
  const g = ctx.createLinearGradient(x, 0, x + w, 0);
  g.addColorStop(0, '#8c1d20'); g.addColorStop(0.5, '#e5484d'); g.addColorStop(1, '#ff8a6e');
  ctx.fillStyle = g; rr(x, y, w * pct, 10, 2); ctx.fill();
  ctx.font = '10px ui-monospace,Consolas,monospace';
  ctx.fillStyle = 'rgba(255,220,200,0.85)'; ctx.textAlign = 'center';
  ctx.fillText('暴 君 · ' + Math.ceil(z.hp), VIEW_W / 2, y + 9);
}

function drawZombie(z) {
  const T = ZTYPE[z.type];
  // 远处微光，避免完全看不见
  glowCircle(z.x, z.y, z.r * 2.2, z.boss ? 'rgba(180,70,70,0.26)' : 'rgba(120,170,90,0.14)', 0.45);
  shadowEllipse(z.x, z.y + z.r * 0.55, z.r * 0.95, z.r * 0.45, 0.32);

  const ang = angTo(z.x, z.y, G.player.x, G.player.y);
  const sway = Math.sin(z.phase) * (z.type === 'runner' ? 3.2 : 1.8);

  // 手臂
  const px = Math.cos(ang + Math.PI / 2), py = Math.sin(ang + Math.PI / 2);
  circle(z.x + Math.cos(ang) * z.r * 0.72 + px * z.r * 0.78, z.y + Math.sin(ang) * z.r * 0.72 + py * z.r * 0.78 + sway, z.r * 0.29, T.col2);
  circle(z.x + Math.cos(ang) * z.r * 0.72 - px * z.r * 0.78, z.y + Math.sin(ang) * z.r * 0.72 - py * z.r * 0.78 - sway, z.r * 0.29, T.col2);

  // 身体
  const bodyG = ctx.createRadialGradient(z.x - z.r * 0.3, z.y - z.r * 0.35, z.r * 0.2, z.x, z.y, z.r * 1.2);
  bodyG.addColorStop(0, T.col); bodyG.addColorStop(1, T.col2);
  circle(z.x, z.y, z.r, bodyG);
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, TAU); ctx.stroke();

  // 头
  const hx = z.x + Math.cos(ang) * z.r * 0.34, hy = z.y + Math.sin(ang) * z.r * 0.34;
  circle(hx, hy, z.r * 0.44, T.type === 'boss' ? '#7e3c3c' : '#8a9c76', 'rgba(0,0,0,0.55)', 1.2);
  // 眼睛
  const ex = Math.cos(ang), ey = Math.sin(ang);
  circle(hx + ex * z.r * 0.18 + px * z.r * 0.14, hy + ey * z.r * 0.18 + py * z.r * 0.14, z.r * 0.075, z.boss ? '#ff5a4a' : '#ffd34d');
  circle(hx + ex * z.r * 0.18 - px * z.r * 0.14, hy + ey * z.r * 0.18 - py * z.r * 0.14, z.r * 0.075, z.boss ? '#ff5a4a' : '#ffd34d');

  if (z.type === 'brute' || z.type === 'boss') {
    // 血条
    const w = z.r * 2.2, hp = clamp(z.hp / z.maxHp, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(z.x - w / 2, z.y - z.r - 12, w, 4);
    ctx.fillStyle = z.boss ? '#ff7a6e' : '#e5484d'; ctx.fillRect(z.x - w / 2, z.y - z.r - 12, w * hp, 4);
  }
  // 受击白闪
  if (z.flash > 0) {
    ctx.globalAlpha = clamp(z.flash / 0.12, 0, 1) * 0.65;
    circle(z.x, z.y, z.r + 1, '#fff8e6');
    ctx.globalAlpha = 1;
  }
}

/* ---------------- 玩家：俯视小人 + 头灯 ---------------- */
function drawPlayer(p) {
  const a = p.aim;
  const bob = Math.sin(p.walk) * 1.1;

  shadowEllipse(p.x, p.y + 9, 13, 5.5, 0.42);

  // 身体（随瞄准方向旋转）
  ctx.save();
  ctx.translate(p.x, p.y + bob);
  ctx.rotate(a);

  // 背包
  ctx.fillStyle = '#3a3120';
  rr(-13, -7, 9, 14, 3); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.lineWidth = 1; ctx.stroke();

  // 躯干
  const bg = ctx.createRadialGradient(-3, -4, 2, 0, 0, 15);
  bg.addColorStop(0, '#76865a'); bg.addColorStop(1, '#2f3a26');
  ctx.fillStyle = bg;
  ctx.beginPath(); ctx.ellipse(0, 0, 11.5, 9.5, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.55)'; ctx.lineWidth = 1.4; ctx.stroke();

  // 反光背心条
  ctx.fillStyle = 'rgba(255,186,68,0.55)';
  ctx.fillRect(-6.5, -8, 2.6, 16);
  ctx.fillRect(1.5, -8, 2.6, 16);

  // 肩
  circle(-1, -9.5, 3.8, '#5a6746', 'rgba(0,0,0,0.35)', 1);
  circle(-1, 9.5, 3.8, '#5a6746', 'rgba(0,0,0,0.35)', 1);

  // 手臂
  ctx.fillStyle = '#c49a76';
  circle(9, -3.6, 2.7); circle(9, 3.6, 2.7);

  // 枪
  const rec = -p.recoil;
  ctx.fillStyle = '#1c221a'; rr(5 + rec, -2.8, 18, 5.6, 2); ctx.fill();
  ctx.fillStyle = '#3d4632'; rr(5 + rec, -1.5, 13, 3, 1.2); ctx.fill();
  ctx.fillStyle = '#557a3f'; rr(1 + rec, -3.4, 6, 6.8, 2); ctx.fill();

  // 枪口火焰
  if (p.muzzle > 0) {
    ctx.globalAlpha = clamp(p.muzzle / 0.07, 0, 1);
    const mg = ctx.createRadialGradient(25 + rec, 0, 0, 25 + rec, 0, 22);
    mg.addColorStop(0, '#fffbe0'); mg.addColorStop(0.35, 'rgba(255,190,90,0.85)'); mg.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = mg; ctx.beginPath(); ctx.arc(25 + rec, 0, 22, 0, TAU); ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();

  // 头（偏小，朝瞄准方向）
  const hx = p.x + Math.cos(a) * 4.2, hy = p.y + Math.sin(a) * 4.2 + bob;
  circle(hx, hy, 6.2, '#d8b18a', 'rgba(0,0,0,0.5)', 1.2);
  // 头盔
  ctx.save();
  ctx.translate(hx, hy); ctx.rotate(a);
  ctx.fillStyle = '#44523a';
  ctx.beginPath(); ctx.arc(0, 0, 6.2, Math.PI * 0.58, Math.PI * 1.42); ctx.fill();
  ctx.restore();
  // 头灯珠
  circle(p.x + Math.cos(a) * 9.6, p.y + Math.sin(a) * 9.6 + bob, 2.1, 'rgba(255,244,206,0.95)');
  glowCircle(p.x + Math.cos(a) * 9.6, p.y + Math.sin(a) * 9.6 + bob, 16, 'rgba(255,230,170,0.5)', 0.5);

  // 受击闪烁
  if (p.flash > 0) {
    ctx.globalAlpha = clamp(p.flash / 0.25, 0, 1) * 0.55;
    circle(p.x, p.y, p.r + 4, '#ff6b6b');
    ctx.globalAlpha = 1;
  }
  // 冲刺残影
  if (p.dashT > 0) {
    ctx.globalAlpha = 0.3;
    circle(p.x - p.dashDx * 14, p.y - p.dashDy * 14, p.r * 0.9, '#7fd8c8');
    ctx.globalAlpha = 1;
  }
  // 无敌帧提示
  if (p.inv > 0.1 && Math.floor(G.time * 20) % 2 === 0) {
    ctx.strokeStyle = 'rgba(120,220,255,0.5)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 5, 0, TAU); ctx.stroke();
  }
}
