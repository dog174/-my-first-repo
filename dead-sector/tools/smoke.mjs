/* 冒烟测试：用 CDP 驱动无头 Edge 真正跑一遍游戏
   运行：node tools/smoke.mjs [游戏文件路径]
   退出码 0 = 全部通过
*/
import { spawn } from 'node:child_process';
import { mkdtempSync, copyFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = resolve(process.argv[2] || join(here, '..', 'dist', '死区值班.html'));
const BROWSERS = [
  process.env.SMOKE_BROWSER,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe'
].filter(Boolean);
const EDGE = BROWSERS.find((p) => existsSync(p));
if (!EDGE) { console.error('找不到 Edge/Chrome，可用环境变量 SMOKE_BROWSER 指定浏览器路径'); process.exit(2); }
if (!existsSync(src)) { console.error('找不到游戏文件：' + src); process.exit(2); }
const PORT = 9333;

const work = mkdtempSync(join(tmpdir(), 'ds-smoke-'));
const page = join(work, 'game.html');
copyFileSync(src, page);
const url = 'file:///' + page.replace(/\\/g, '/');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const fail = [];
const ok = (name, cond, detail = '') => {
  console.log((cond ? '✔ ' : '✖ ') + name + (detail ? '  [' + detail + ']' : ''));
  if (!cond) fail.push(name);
};

const browser = spawn(EDGE, [
  '--headless=new', '--disable-gpu', '--no-first-run', '--mute-audio',
  '--user-data-dir=' + join(work, 'profile'),
  '--remote-debugging-port=' + PORT,
  '--window-size=1600,1000',
  url
], { stdio: 'ignore' });

async function target() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch('http://127.0.0.1:' + PORT + '/json/list');
      const list = await r.json();
      const t = list.find((x) => x.type === 'page' && x.webSocketDebuggerUrl);
      if (t) return t;
    } catch (e) { /* 还没起来 */ }
    await sleep(250);
  }
  throw new Error('CDP 没有就绪');
}

let id = 0;
const pending = new Map();
let ws;

function send(method, params = {}) {
  const mid = ++id;
  ws.send(JSON.stringify({ id: mid, method, params }));
  return new Promise((res, rej) => pending.set(mid, { res, rej }));
}
async function evaluate(expr) {
  const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
  if (r.exceptionDetails) throw new Error(r.exceptionDetails.text + ' :: ' + expr);
  return r.result.value;
}

try {
  const t = await target();
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { pending.get(m.id).res(m.result || {}); pending.delete(m.id); }
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await sleep(1200);

  ok('页面已加载游戏脚本', await evaluate("typeof Logic === 'object' && typeof G === 'object'"));
  ok('画布已完成自适应', (await evaluate('document.getElementById("cv").width')) > 800,
    'width=' + (await evaluate('document.getElementById("cv").width')));
  ok('没有脚本错误', (await evaluate('(window.__err||[]).length')) === 0,
    JSON.stringify(await evaluate('window.__err || []')));

  ok('纯函数层可调用', (await evaluate('Logic.xpNeed(1)')) === 6);

  await evaluate('document.getElementById("btn-start").click()');
  await sleep(900);
  ok('点击开始后进入战斗', (await evaluate('G.state')) === 'playing', 'state=' + (await evaluate('G.state')));
  ok('第 1 波已建立', (await evaluate('G.wave')) === 1);
  ok('玩家满血出生', (await evaluate('G.player.hp')) === 100);

  await sleep(2600);
  ok('僵尸已刷出', (await evaluate('G.zombies.length')) > 0, 'zombies=' + (await evaluate('G.zombies.length')));

  const before = await evaluate('G.bullets.length');
  await evaluate('G.player.aim = 0; Input.mouse.down = true;');
  await sleep(500);
  const fired = await evaluate('G.bullets.length');
  await evaluate('Input.mouse.down = false;');
  ok('按住左键能开枪', fired > 0 || before > 0, 'bullets=' + fired);

  // 直接验证升级链路：只差 1 点经验时，应当只弹一次三选一
  await evaluate('G.level = 1; G.xp = 0; G.xpNext = 6; G.pendingLevels = 0; addXP(6)');
  await sleep(260);
  ok('经验足够时弹出三选一', (await evaluate('G.state')) === 'levelup', 'state=' + (await evaluate('G.state')));
  ok('三张卡都已渲染', (await evaluate('document.querySelectorAll("#up-cards .card").length')) === 3);

  // 选第一张，应回到战斗
  await evaluate('document.querySelectorAll("#up-cards .card")[0].click()');
  await sleep(260);
  ok('选卡后回到战斗', (await evaluate('G.state')) === 'playing', 'state=' + (await evaluate('G.state')));

  await evaluate('pauseGame()');
  ok('暂停可用', (await evaluate('G.state')) === 'paused');
  await evaluate('resumeGame()');
  ok('恢复可用', (await evaluate('G.state')) === 'playing');

  ok('运行期没有脚本错误', (await evaluate('(window.__err||[]).length')) === 0,
    JSON.stringify(await evaluate('window.__err || []')));
} catch (e) {
  ok('冒烟测试执行', false, e.message);
} finally {
  try { ws && ws.close(); } catch (e) {}
  browser.kill();
  await sleep(300);
  try { rmSync(work, { recursive: true, force: true }); } catch (e) {}
}

console.log(fail.length ? '\n失败 ' + fail.length + ' 项' : '\n全部通过');
process.exit(fail.length ? 1 : 0);
