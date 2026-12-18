# AGENTS.md — 新接手的 AI 会话必读

> 这是本项目的**控制面文件**。任何新的 AI 会话在改代码之前，先读完本文件；它写明了项目意图、
> 边界（三不原则）、接口契约、关键文件、运行/测试命令和禁止事项。不要只凭对话上下文猜项目规则。
>
> 工程根目录：本文件所在的 `dead-sector/`。所有命令都在这个目录下执行。
> 版本：2026-12-18 · 对应课程《人机协同编程与工作流基础》GZ-006

---

## 1. 项目意图

《死区值班 DEAD SECTOR》—— 单文件网页丧尸生存射击游戏。
玩家是断电城市里的机房幸存者，头灯只照前方扇形，撑过 10 波等救援直升机，之后可进无尽模式。

- 面向：普通浏览器用户，**双击 `dist/死区值班.html` 就能玩**
- 开发目标：一局 3–8 分钟、有成长（升级三选一）、有明确成败（10 波撤离 / 死亡结算）
- 课程定位：作为课程「自选作品」，交付物还要满足 README 的交接要求与 `docs/` 里的证据链

## 2. 三不原则（Out-of-Scope，任何会话都不得擅自越过）

1. **不做联机、排行榜、账号、云端存档。** 运行期零网络请求是本项目的验收条件。
2. **不做关卡编辑器、自定义角色。** 当前阶段它们只会稀释核心手感。
3. **不做移动端原生打包与上架。** 只对浏览器里跑过的那一套负责。

已被否决的需求：3D / WebGL 渲染、内置关卡设计器、内购广告、云端存档。
遇到类似需求，先回这一节对照，再决定是否拒绝；拒绝时写清楚理由。

## 3. 关键文件（先看这几处再动手）

| 文件 | 职责 |
| --- | --- |
| `src/logic.js` | **纯函数层**：经验曲线、波次数量与权重、僵尸类型抽取、伤害结算、经验结算、存档结构校验。游戏与 Node 测试共用同一份实现 |
| `src/a-core.js` | 配置与状态 `G`、输入、音效、存档 `Save`、地面烘焙、灯光遮罩、`DEV` 调试开关 |
| `src/b-world.js` | 武器表 `WEAPONS`、僵尸表 `ZTYPE`、升级池 `UPGRADES`、玩家更新、波次、战斗、全部渲染 |
| `src/c-ui.js` | HUD、菜单、暂停、升级三选一、结算、主循环、键盘事件 |
| `src/index.html` / `src/style.css` | 页面骨架与样式（构建时被内联） |
| `build.mjs` | 把 `src/` 内联成单文件 → `dist/死区值班.html` |
| `tests/logic.test.mjs` | 纯函数回归测试（Node 内置 `node:test`） |
| `tools/smoke.mjs` | CDP 驱动无头 Edge/Chrome 的端到端冒烟测试 |
| `tools/bench-waves.mjs` | A3 波次配比基准（当前分支需实现 `Logic.waveTypes`） |
| `docs/` | 课程作业 A1–A8 的证据、双分支选型资料、截图 |
| `README.md` | 面向人的交接说明（启动、玩法、契约、三不原则、限制） |

**`dist/死区值班.html` 是构建产物，不要手改。** 每次改完 `src/` 都跑 `node build.mjs`。

## 4. 必需命令（改完必须能跑）

```bash
# 纯函数回归（必须全绿；当前基线 18 项）
node --test tests/logic.test.mjs

# 端到端冒烟（需要本机有 Edge 或 Chrome；可用 SMOKE_BROWSER 指定浏览器路径）
node tools/smoke.mjs

# 重新生成单文件
node build.mjs
```

调试：给地址加 `?dev=1` 打开调试键（`L` 升级、`K` 清场、`V` 直接胜利、`G` 回满血），默认关闭。

## 5. 接口契约与不变量（改动必须同步测试）

- **存档** `localStorage["deadsector.save.v1"]`：`bestWave/bestScore/bestKills/totalRuns` 为 number，`muted` 为 boolean。
  字段或类型变更 → 必须同步 `Logic.saveSchemaOK()`、README 第七节、`tests/logic.test.mjs`。
- **`Logic` 导出**：`clamp, lerp, xpNeed, waveCount, waveWeights, pickType, waveTypes, bossWave, hitDamage, dashDistance, applyXP, saveSchemaOK`
  （`waveTypes` 为 A3 选定的洗牌袋方案；`dashDistance` 为 A4 交接修复时抽出的纯函数）。纯函数不得访问 DOM、时间、`Math.random`（随机源必须由参数注入）。
- **波次**：`waveCount(n) = min(52, round(4 + n*2.3 + max(0,n-5)*1.4))`；每 5 波追加 1 只首领。
- **经验曲线**：`xpNeed(1) = 6`，随等级严格递增；`applyXP` 支持一次跨多级并累计 `gained`。
- **数值入口**：武器在 `b-world.js` 的 `WEAPONS`，僵尸在 `ZTYPE`，升级在 `UPGRADES`，波次权重/数量在 `logic.js`。
- **`G` 状态机**：`menu / playing / paused / levelup / over / victory`，UI 切换只在 `c-ui.js` 里进行。
- **音效开关**：`M` 只控制 WebAudio 与 `Save.d.muted`；僵尸 AI 只按距离追踪，没有听觉/潜行机制。不要把 `M` 改成潜行开关。

## 6. 代码风格与工作纪律

- 零依赖、零网络、零外部素材（图片/字体/音频全部程序化）。
- 2 空格缩进；UI 文案、注释用中文；函数用 `function` 声明，逻辑层保持 IIFE 封装。
- **一次只做一件事**：一个提交一个目的；提交信息用 `feat/fix/test/docs/chore(scope): 摘要` 格式。
- 提交前必须：跑 `node --test tests/logic.test.mjs`（全绿）；带 JavaScript 逻辑改动时跑 `node tools/smoke.mjs`；
  改过 `src/` 就重新 `node build.mjs`。
- **先写测试 / 先定预期**：不要为了通过测试去改断言；断言不通过时先判断「实现错」还是「预期错」，并写清楚理由。
- **不允许同一工作区并发写入多个 AI 会话**；本仓库默认串行修改。
- 不改无关文件；不提交 `node_modules`、日志、密钥（本项目也不应有密钥）。

## 7. 常见任务怎么做

- **调数值**：改 `logic.js`（`xpNeed/waveCount/waveWeights`）或 `b-world.js`（`WEAPONS/ZTYPE/UPGRADES`）→ 更新测试 → `node build.mjs`。
- **修 Bug**：先复现（测试或浏览器）→ 加一条会失败的断言（若可测）→ 最小修复 → 全量测试变绿 → 记录原因。
- **新增僵尸/武器**：加表项 + 必要的 AI/渲染分支 + 测试（纯函数/冒烟）→ 注意平衡。
- **界面改动**：`c-ui.js` 或 `style.css`；改完必须打开 `dist/死区值班.html` 实际点一遍。
- **补文档**：`README.md`（用户向）/ `AGENTS.md`（本文件，AI 向）/ `docs/`（课程证据）。

## 8. 完成定义（DoD）

一个改动只有同时满足下面几条才算完成：

1. 行为符合 README 与本文的契约；没有越过三不原则。
2. `node --test tests/logic.test.mjs` 全绿。
3. 有逻辑改动时 `node tools/smoke.mjs` 全部通过。
4. `node build.mjs` 成功，`dist/死区值班.html` 已更新。
5. 相关文档（README / AGENTS / docs）同步；提交信息写清楚改了什么、为什么。

## 9. 已知限制（不要当 Bug 修）

见 README 第九节：触摸操作未真机验证、无云存档、帧率依赖设备、音效需要一次交互、平衡性未多样本验证、
5/10/15 波首领是陡坡。

## 10. 交接提示

如果你是一个刚接手的新会话：先跑一次 `node --test tests/logic.test.mjs`，再读 README 的「玩法与操作」与
`docs/A4-契约与交接.md`。需要改动时按第 6、8 节执行；拿不准的边界问题，先读三不原则再动手。
