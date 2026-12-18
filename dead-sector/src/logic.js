/* ============================================================
   纯函数层：不依赖 DOM / Canvas / 时间，供游戏与回归测试共用
   ============================================================ */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.Logic = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const lerp = (a, b, t) => a + (b - a) * t;

  /** 升到下一级所需经验：随等级单调递增 */
  function xpNeed(level) {
    return Math.round(5 + (level - 1) * 4.2 + Math.pow(level, 1.55));
  }

  /** 第 n 波的僵尸总数（含首领），上限 52 */
  function waveCount(n) {
    return Math.min(52, Math.round(4 + n * 2.3 + Math.max(0, n - 5) * 1.4));
  }

  /** 第 n 波各类僵尸的抽取权重（百分比） */
  function waveWeights(n) {
    return {
      brute: n >= 4 ? Math.min(16, 2 + n * 1.5) : 0,
      spitter: n >= 3 ? Math.min(20, 4 + n * 1.9) : 0,
      runner: n >= 2 ? Math.min(38, 8 + n * 3.2) : 0
    };
  }

  /** 按 [0,100) 的随机数决定僵尸类型 */
  function pickType(roll, n) {
    const w = waveWeights(n);
    if (roll < w.brute) return 'brute';
    if (roll < w.brute + w.spitter) return 'spitter';
    if (roll < w.brute + w.spitter + w.runner) return 'runner';
    return 'walker';
  }

  /**
   * 方案 B · 洗牌袋：先按权重用最大余数法算出这一波各类型的固定配额，再打乱顺序。
   * 结果：这一波里每种类型的数量可预期，只保留「谁先出现」的随机性。
   * @param {number} n 波次
   * @param {number} count 本波僵尸数（不含首领）
   * @param {() => number} rng 返回 [0,1) 的随机源
   * @returns {string[]} 类型数组
   */
  function waveTypesBag(n, count, rng) {
    const rand = rng || Math.random;
    const w = waveWeights(n);
    const shares = {
      brute: w.brute,
      spitter: w.spitter,
      runner: w.runner,
      walker: Math.max(0, 100 - w.brute - w.spitter - w.runner)
    };
    const types = ['brute', 'spitter', 'runner', 'walker'];
    const exact = {}, base = {};
    let used = 0;
    for (const t of types) {
      exact[t] = count * shares[t] / 100;
      base[t] = Math.floor(exact[t]);
      used += base[t];
    }
    // 最大余数法补齐：余数大者优先 +1；余数相同时按固定顺序，保证结果确定
    const order = types.slice().sort((a, b) => {
      const d = (exact[b] - base[b]) - (exact[a] - base[a]);
      return d !== 0 ? d : types.indexOf(a) - types.indexOf(b);
    });
    // 余数补齐：每类 floor 丢掉的小数部分 < 1，所以 rest 必小于类型数（最多补 3 个），
    // 循环不会多补；count=0 时 rest=0，直接返回空数组。
    let rest = count - used;
    for (let i = 0; rest > 0; i++, rest--) base[order[i % order.length]]++;

    const out = [];
    for (const t of types) for (let i = 0; i < base[t]; i++) out.push(t);
    // Fisher–Yates 洗牌
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(rand() * (i + 1));
      const tmp = out[i]; out[i] = out[j]; out[j] = tmp;
    }
    return out;
  }

  /** 每 5 波出现一次首领 */
  function bossWave(n) { return n % 5 === 0; }

  /** 单发子弹伤害：基础 × 加成 × 暴击倍率 */
  function hitDamage(base, mul, crit) {
    return base * mul * (crit ? 2 : 1);
  }

  /** 冲刺位移：基础速度 × 3.4 倍冲刺倍率 × 轻装加成（dashPow）× 帧时长 */
  function dashDistance(spd, dashPow, dt) {
    return spd * 3.4 * dashPow * dt;
  }

  /**
   * 纯函数式经验结算，支持一次拾取跨多级。
   * @param {{level:number,xp:number,xpNext:number}} s
   * @param {number} gain
   * @param {(level:number)=>number} need 升级所需经验函数
   */
  function applyXP(s, gain, need) {
    need = need || xpNeed;
    let level = s.level, xp = s.xp + gain, xpNext = s.xpNext, gained = 0;
    while (xp >= xpNext) {
      xp -= xpNext;
      level++;
      gained++;
      xpNext = need(level);
    }
    return { level, xp, xpNext, gained };
  }

  /** 存档结构校验：字段缺失或类型不符返回 false */
  const SAVE_FIELDS = { bestWave: 'number', bestScore: 'number', bestKills: 'number', totalRuns: 'number', muted: 'boolean' };
  function saveSchemaOK(o) {
    if (!o || typeof o !== 'object') return false;
    return Object.keys(SAVE_FIELDS).every((k) => typeof o[k] === SAVE_FIELDS[k]);
  }

  return { clamp, lerp, xpNeed, waveCount, waveWeights, pickType, waveTypes: waveTypesBag, bossWave, hitDamage, dashDistance, applyXP, saveSchemaOK };
});
