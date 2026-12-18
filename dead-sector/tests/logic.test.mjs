/* 回归测试：纯函数契约（node --test ）
   运行：node --test tests/
*/
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const L = require('../src/logic.js');

test('经验曲线：1 级需要 6 点，且随等级严格递增', () => {
  assert.equal(L.xpNeed(1), 6);
  let prev = 0;
  for (let lv = 1; lv <= 40; lv++) {
    const n = L.xpNeed(lv);
    assert.ok(n > prev, `第 ${lv} 级所需经验应大于上一级`);
    prev = n;
  }
  assert.equal(L.xpNeed(2), 12);
});

test('波次数量：第 1 波 6 只，单调不减，上限 52', () => {
  assert.equal(L.waveCount(1), 6);
  for (let n = 1; n < 40; n++) assert.ok(L.waveCount(n) <= L.waveCount(n + 1), `第 ${n} 波不应多于第 ${n + 1} 波`);
  assert.ok(L.waveCount(30) <= 52);
  assert.ok(Number.isInteger(L.waveCount(7)));
});

test('刷怪权重：新类型按周次解锁', () => {
  assert.deepEqual(L.waveWeights(1), { brute: 0, spitter: 0, runner: 0 });
  assert.equal(L.waveWeights(2).runner > 0, true);
  assert.equal(L.waveWeights(2).spitter, 0);
  assert.equal(L.waveWeights(3).spitter > 0, true);
  assert.equal(L.waveWeights(3).brute, 0);
  assert.equal(L.waveWeights(4).brute > 0, true);
});

test('pickType：第一波只有游荡者，边界值不会越界', () => {
  for (let r = 0; r < 100; r += 3.7) {
    assert.equal(L.pickType(r, 1), 'walker');
  }
  const set = new Set();
  for (let r = 0; r < 100; r += 0.5) set.add(L.pickType(r, 10));
  assert.deepEqual([...set].sort(), ['brute', 'runner', 'spitter', 'walker']);
});

test('首领波：每 5 波出现一次', () => {
  for (const n of [5, 10, 15, 20]) assert.equal(L.bossWave(n), true);
  for (const n of [1, 4, 6, 9, 11]) assert.equal(L.bossWave(n), false);
});

test('伤害结算：加成与暴击', () => {
  assert.equal(L.hitDamage(14, 1, false), 14);
  assert.equal(L.hitDamage(14, 1.18, false), 16.52);
  assert.equal(L.hitDamage(14, 1, true), 28);
});

test('经验结算：单次跨一级，余量保留', () => {
  const r = L.applyXP({ level: 1, xp: 4, xpNext: 5 }, 3, L.xpNeed);
  assert.equal(r.level, 2);
  assert.equal(r.xp, 2);
  assert.equal(r.xpNext, L.xpNeed(2));
  assert.equal(r.gained, 1);
});

test('经验结算：一次跨多级时 gained 要如实累计', () => {
  const r = L.applyXP({ level: 1, xp: 0, xpNext: 1 }, 3, () => 1);
  assert.equal(r.level, 4);
  assert.equal(r.gained, 3);
  assert.equal(r.xp, 0);
});

test('经验结算：不够升级时不动等级', () => {
  const r = L.applyXP({ level: 3, xp: 0, xpNext: 19 }, 5, L.xpNeed);
  assert.equal(r.level, 3);
  assert.equal(r.gained, 0);
  assert.equal(r.xp, 5);
});

test('存档契约：缺字段或类型不符必须判为非法', () => {
  const ok = { bestWave: 3, bestScore: 120, bestKills: 9, totalRuns: 2, muted: false };
  assert.equal(L.saveSchemaOK(ok), true);
  assert.equal(L.saveSchemaOK({ ...ok, bestWave: '3' }), false);
  assert.equal(L.saveSchemaOK({ ...ok, muted: undefined }), false);
  assert.equal(L.saveSchemaOK(null), false);
});

test('基础数学工具', () => {
  assert.equal(L.clamp(5, 0, 3), 3);
  assert.equal(L.clamp(-1, 0, 3), 0);
  assert.equal(L.lerp(0, 10, 0.5), 5);
});

test('冲刺距离：轻装等级越高，冲刺位移越远', () => {
  const spd = 205, dt = 0.17;
  assert.equal(L.dashDistance(spd, 1, dt), spd * 3.4 * dt);
  let prev = 0;
  for (let lv = 0; lv <= 3; lv++) {
    const d = L.dashDistance(spd, 1 + 0.3 * lv, dt);
    assert.ok(d > prev, `轻装 ${lv} 级应比上一级冲刺更远`);
    prev = d;
  }
});

/* ---------- A3 方案 B（洗牌袋）的 waveTypes 契约 ---------- */
function lcg(seed) {
  let s = seed >>> 0;
  return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
}

test('waveTypes（方案B）：长度与取值合法', () => {
  for (let n = 1; n <= 20; n++) {
    const count = L.waveCount(n);
    const arr = L.waveTypes(n, count, lcg(n));
    assert.equal(arr.length, count);
    for (const t of arr) assert.ok(['walker', 'runner', 'spitter', 'brute'].includes(t));
  }
});

test('waveTypes（方案B）：第一波只有游荡者', () => {
  assert.deepEqual([...new Set(L.waveTypes(1, 6, lcg(1)))], ['walker']);
});

test('waveTypes（方案B）：配额符合最大余数法（第 10 波 34 只）', () => {
  const arr = L.waveTypes(10, 34, lcg(42));
  const c = { brute: 0, spitter: 0, runner: 0, walker: 0 };
  for (const t of arr) c[t]++;
  assert.deepEqual(c, { brute: 5, spitter: 7, runner: 13, walker: 9 });
});

test('waveTypes（方案B）：相同种子结果可复现', () => {
  const a = L.waveTypes(7, 20, lcg(2026));
  const b = L.waveTypes(7, 20, lcg(2026));
  assert.deepEqual(a, b);
  assert.equal(a.length, 20);
});

test('waveTypes（方案B）：边界数量 count=0 与 count=1', () => {
  assert.deepEqual(L.waveTypes(10, 0, lcg(1)), []);
  const one = L.waveTypes(10, 1, lcg(1));
  assert.equal(one.length, 1);
  assert.ok(['walker', 'runner', 'spitter', 'brute'].includes(one[0]));
  // count=1：四类都只有一个配额位，给余数最大的一类（第 10 波 runner 0.38 最大）
  assert.deepEqual(L.waveTypes(10, 1, lcg(1)), ['runner']);
});

test('waveTypes（方案B）：奇数配额（n=10, count=11）按最大余数法稳定分配', () => {
  const arr = L.waveTypes(10, 11, lcg(7));
  const c = { brute: 0, spitter: 0, runner: 0, walker: 0 };
  for (const t of arr) c[t]++;
  // 精确值 1.76 / 2.20 / 4.18 / 2.86：向下取整 9，剩 2 个给余数最大的 walker(.86)、brute(.76)
  assert.deepEqual(c, { brute: 2, spitter: 2, runner: 4, walker: 3 });
});
