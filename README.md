# LOWPOINT / 低点

一个可回溯、会自动刷新的 PC 游戏实时比价站。它把同一款游戏在 13 家正版商店的当前报价摊开，标明最低价、价差、历史低点、更新时间，并提供每一次上游请求的原始 JSON。

![LOWPOINT 桌面端](preview.png)

> 不预置商品价格。页面上的报价全部来自服务端对公开接口的实时请求；请求失败时展示明确标记的缓存，而不是伪造一个新价格。

## 本地运行

无需安装依赖，Node.js 20+ 即可：

```powershell
cd lowpoint
npm start
```

打开：**http://127.0.0.1:4173**

开发模式：

```powershell
npm run dev
```

## 功能

- **跨商店比价**：Steam、GOG、Fanatical、Epic Games Store、Humble Store、GreenManGaming、Gamesplanet、GameBillet、WinGameStore、GamersGate、IndieGala、DreamGame 等 CheapShark 在售商店。
- **实时同步**：所选游戏每 30 秒向 CheapShark 重新请求一次；页面显示本次取数时间、下一次核对倒计时、HTTP 状态与响应耗时。
- **真实来源**：每一行“去商店”都带有商店落地链接。Steam 报价直达官方 App 页面，其余商店通过 CheapShark 的 `dealID` 跳转。
- **原始凭证**：每款游戏都可以打开“价格凭证”，查看请求 URL、HTTP 状态、延迟、缓存年龄、页面报价与原始 JSON。
- **人民币参考换算**：优先使用新浪财经在岸 USD/CNY 行情，失败时回退 Frankfurter / ECB；人民币仅作参考，不改变商店排序。
- **搜索**：按英文游戏名搜索 CheapShark 收录的游戏，选中后立即拉取全部商店报价。
- **价格排序 / 折扣筛选 / 历史低点**：按价格、折扣或商店名排序，一键只看折扣报价。
- **响应式界面**：桌面端为双栏比价台，移动端重排为单栏；支持 `prefers-reduced-motion`。
- **无第三方前端依赖**：原生 HTML / CSS / JavaScript；服务端仅使用 Node 内置模块。

## 数据链路

```text
浏览器（每 30s）
  → 本地 Node 服务 /api/game/:id
  → CheapShark 公共 API /api/1.0/games?id=...
  → 规范化报价 + 来源凭证
  → 浏览器渲染（USD 原始价，CNY 参考换算）
```

服务端同时会：
- 把 `dealID` 转换为商店落地链接；
- 对同一商店的多个版本保留最低价；
- 缓存最近一次成功响应，缓存失效时明确标记 `stale`；
- 把最近一次成功数据落盘到 `data/source-cache.json`，服务重启后仍可展示“缓存报价”，不会把它说成实时报价；
- 为首页六款游戏缓存本地封面图，避免 Steam 图片 CDN 抖动影响首屏；价格仍全部实时请求。

## HTTP 接口

| 方法 | 路径 | 说明 |
| --- | --- | --- |
| GET | `/api/bootstrap` | 首页游戏、商店列表、汇率、数据源状态 |
| GET | `/api/game/:id` | 一款游戏的全部报价与来源信息；`?refresh=1` 可要求服务端尽快重取 |
| GET | `/api/search?q=` | 搜索游戏（CheapShark `/games?title=`） |
| GET | `/api/audit/game/:id` | 某款游戏最近一次上游响应原文、HTTP 元数据与报价表 |
| GET | `/api/fx` | USD/CNY 参考汇率 |
| GET | `/api/health` | 服务存活、缓存条目与最近错误 |

## 目录

```text
lowpoint/
├─ server.mjs                 # 无依赖 Node 服务：静态文件、API、缓存、汇率
├─ public/
│  ├─ index.html              # 页面结构
│  ├─ styles.css              # 视觉系统与响应式布局
│  ├─ app.js                  # 搜索、比价、刷新、凭证弹窗
│  └─ assets/                 # 字体、商店标志、首页游戏封面（本地静态资源）
├─ data/source-cache.json     # 运行时生成的上游响应缓存
├─ DATA_SOURCES.md            # 数据源、字段、刷新与核验说明
└─ package.json
```

## 刷新与口径

| 数据 | 缓存 | 说明 |
| --- | --- | --- |
| 所选游戏报价 | 30 秒 | 页面每 30 秒自动重取；手动刷新可要求绕过缓存，但有 5 秒最小间隔 |
| 首页六款游戏 | 30 秒 | 页面每 3 分钟同步一次首页列表 |
| 商店列表 | 24 小时 | CheapShark `/stores` |
| USD/CNY | 2 分钟 | 新浪财经；失败时 Frankfurter 参考汇率 |
| 搜索 | 10 分钟 | 同一关键词复用结果 |

**关于“实时”**：页面做的是每 30 秒取一次公开接口，而不是交易所逐笔行情。商店自身的价格更新也不是秒级，因此页面不使用随机跳价或伪造倒计时。每次请求的真实时间、状态和原始字段都可以在“价格凭证”里核对。

## 已知边界

- CheapShark 的价格是聚合价，最终成交价以商店结账页为准；地区、税费、登录状态、版本差异都可能导致差异。
- 商店可能对中国大陆地区不可售，或需要国际支付方式。
- CheapShark 的商店跳转在自动化网络环境中可能触发 Cloudflare 人机验证；在普通浏览器中完成验证后会进入商店。Steam 报价已改为直达官方页面。
- 本项目不提供购买担保，也不代表任何商店或 CheapShark。

更完整的数据源字段与核验步骤见 [DATA_SOURCES.md](DATA_SOURCES.md)。

## 部署说明

这是一个需要 Node 服务端代理的站点（用于跨域取数、缓存、汇率与原始响应审计），**不能直接作为纯静态站点部署到 GitHub Pages**。可以部署到支持 Node 的平台，或在本机运行 `npm start`。

游戏封面、商店标志与商标版权归各自权利人所有，仅用于识别与比价展示。
