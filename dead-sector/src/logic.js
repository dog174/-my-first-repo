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
   * 方案 A · 加权随机：每一只僵尸独立掷一次 pickType。
   * @param {number} n 波次
   * @param {number} count 本波僵尸数（不含首领）
   * @param {() => number} rng 返回 [0,1) 的随机源，可注入以便复现
   * @returns {string[]} 类型数组
   */
  function waveTypesWeighted(n, count, rng) {
    const rand = rng || Math.random;
    const out = [];
    for (let i = 0; i < count; i++) out.push(pickType(rand() * 100, n));
    return out;
  }

  /** 每 5 波出现一次首领 */
  function bossWave(n) { return n % 5 === 0; }

  /** 单发子弹伤害：基础 × 加成 × 暴击倍率 */
  function hitDamage(base, mul, crit) {
    return base * mul * (crit ? 2 : 1);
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

  return { clamp, lerp, xpNeed, waveCount, waveWeights, pickType, waveTypes: waveTypesWeighted, bossWave, hitDamage, applyXP, saveSchemaOK };
});
