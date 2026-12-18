/* A3 统一基准：波次刷怪配比
   用法：node tools/bench-waves.mjs
   要求当前分支的 src/logic.js 导出 waveTypes(n, count, rng)。
   两条特性分支使用同一份脚本、同一批种子，结果才可比。
*/
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const require = createRequire(import.meta.url);
const here = dirname(fileURLToPath(import.meta.url));
const L = require(join(here, '..', 'src', 'logic.js'));

if (typeof L.waveTypes !== 'function') {
  console.error('当前分支未实现 Logic.waveTypes(n, count, rng)，无法运行 A3 基准。');
  process.exit(1);
}

const THREAT = { walker: 1, runner: 1.5, spitter: 2, brute: 4 };
const TYPES = ['walker', 'runner', 'spitter', 'brute'];
const RUNS = 400;
const WAVES = 20;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), 1 | t);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let shareDevSum = 0, samples = 0, missingCount = 0, missingSlots = 0;
let threatN = 0, threatSum = 0, threatSqSum = 0, maxDev = 0;
let invalid = 0;

for (let n = 1; n <= WAVES; n++) {
  const count = L.waveCount(n);
  const w = L.waveWeights(n);
  const expected = {
    brute: w.brute / 100,
    spitter: w.spitter / 100,
    runner: w.runner / 100,
    walker: (100 - w.brute - w.spitter - w.runner) / 100
  };
  const expectedThreat = TYPES.reduce((a, t) => a + expected[t] * THREAT[t], 0);

  for (let r = 0; r < RUNS; r++) {
    const rng = mulberry32((n * 1000003 + r * 7919) >>> 0);
    const arr = L.waveTypes(n, count, rng);
    if (!Array.isArray(arr) || arr.length !== count) { invalid++; continue; }
    const c = { walker: 0, runner: 0, spitter: 0, brute: 0 };
    for (const t of arr) {
      if (!(t in c)) { invalid++; continue; }
      c[t]++;
    }
    let dev = 0;
    for (const t of TYPES) {
      const exp = expected[t];
      dev += Math.abs(c[t] / count - exp);
      if (exp > 0) {
        missingSlots++;
        if (c[t] === 0) missingCount++;
      }
    }
    shareDevSum += dev; samples++;
    const threat = TYPES.reduce((a, t) => a + c[t] * THREAT[t], 0) / count;
    threatN++; threatSum += threat; threatSqSum += threat * threat;
    maxDev = Math.max(maxDev, Math.abs(threat - expectedThreat));
  }
}

// 性能：单独计时 8000 波
const t0 = performance.now();
let tick = 0;
for (let n = 1; n <= 20; n++) {
  const count = L.waveCount(n);
  for (let r = 0; r < 400; r++) { L.waveTypes(n, count, mulberry32(++tick)); }
}
const elapsed = performance.now() - t0;

const meanThreat = threatSum / threatN;
const stdThreat = Math.sqrt(Math.max(0, threatSqSum / threatN - meanThreat * meanThreat));

console.log('样本：波次 1–' + WAVES + ' × 每波 ' + RUNS + ' 次；随机种子固定');
console.log('');
console.log('| 指标 | 结果 |');
console.log('| --- | --- |');
console.log('| 整波缺失率（权重>0 的类型缺席占比） | ' + (missingCount / missingSlots * 100).toFixed(2) + '% |');
console.log('| 平均份额偏差（占全部类型的绝对差） | ' + (shareDevSum / samples).toFixed(4) + ' |');
console.log('| 平均威胁指数 | ' + meanThreat.toFixed(4) + ' |');
console.log('| 波间威胁标准差 | ' + stdThreat.toFixed(4) + ' |');
console.log('| 最大单波威胁偏离 | ' + maxDev.toFixed(4) + ' |');
console.log('| 非法输出 | ' + invalid + ' 次 |');
console.log('| 8000 波生成耗时 | ' + elapsed.toFixed(2) + ' ms |');
