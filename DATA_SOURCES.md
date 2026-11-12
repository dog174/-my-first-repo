# 数据源与核验说明

本页只使用公开、可再次请求的数据源。没有内置商品价、没有随机模拟价，也没有来源不明的“市场参考价”。

## 1. CheapShark 公共 API — 商店报价

- 主站：https://www.cheapshark.com/
- 文档：https://apidocs.cheapshark.com/
- 用到的接口：
  - `GET https://www.cheapshark.com/api/1.0/games?id={gameID}`
    - 返回游戏信息、`cheapestPriceEver`、当前各商店 `deals`。
  - `GET https://www.cheapshark.com/api/1.0/games?title={query}&limit=8`
    - 搜索游戏。
  - `GET https://www.cheapshark.com/api/1.0/stores`
    - 获取当前在售商店列表与商店标志。
- 请求头：`User-Agent: Lowpoint/1.0 (+local price comparison project)`、`Accept: application/json`。
- 超时：12 秒。
- 页面使用的字段：
  - `info.title`、`info.steamAppID`、`info.thumb`
  - `deals[].storeID`、`deals[].dealID`、`deals[].price`、`deals[].retailPrice`、`deals[].savings`
  - `cheapestPriceEver.price`、`cheapestPriceEver.date`
- 商店落地：
  - 所有商店：`https://www.cheapshark.com/redirect?dealID={dealID}`
  - Steam 报价：直接使用 `https://store.steampowered.com/app/{steamAppID}/`，避免聚合跳转。
- 页面价格没有做加价、减价或随机化。`price` 字段原样映射到列表中的现价（仅做两位小数归一化）。
- 同一商店如果返回多个版本，页面只展示该商店价格最低的一条；原始响应仍完整保留在“价格凭证”里。
- 页面会在响应中附加以下元数据：
  - `source.requestUrl`
  - `source.httpStatus`
  - `source.fetchedAt`
  - `source.latencyMs`
  - `source.bytes`
  - `cache.hit`、`cache.ageMs`、`cache.stale`

### 如何自行核验一款游戏

1. 在网站选中游戏，点击“价格凭证”或“原始 JSON”。
2. 弹窗里的请求地址类似：
   `https://www.cheapshark.com/api/1.0/games?id=297214`
3. 直接在浏览器打开这个地址，应能看到与弹窗相同的 `info` / `deals` JSON。
4. 对照页面上的 `price` 与 JSON 中对应 `dealID` 的 `price` 字段。
5. 点击商店页面，以商店结账页的最终价格为准。

### 更新频率和边界

- 服务端对单款游戏的缓存为 30 秒；浏览器每 30 秒重新请求一次。
- CheapShark 自身对商店价格的抓取不是逐笔行情，因此商店页面可能比聚合数据更新得更快。
- 聚合价不代表最终成交价：地区限制、税费、登录状态、货币、版本与库存都会影响结账价格。
- 通过 CheapShark 的 `redirect` 进入商店时，可能遇到 Cloudflare 人机验证；这是 CheapShark 侧的保护，不是本站生成的价格。Steam 已提供官方直达链接。

## 2. 新浪财经 — USD/CNY 参考汇率

- 接口：`https://hq.sinajs.cn/list=fx_susdcny`
- 页面：https://finance.sina.com.cn/money/forex/hq/USDCNY.shtml
- 请求头带 `Referer: https://finance.sina.com.cn/`。
- 解析字段（以返回数组计）：
  - `fields[0]`：报价时间
  - `fields[1]`：买价
  - `fields[2]`：卖价
  - `fields[8]`：最新价（当买卖价不可用时）
  - `fields[17]`：日期
- 页面使用 `(买价 + 卖价) / 2` 作为参考中间价；只在 USD 价格转换为 CNY 展示时使用。
- 缓存：120 秒。
- 人民币金额不参与商店排序；“最低价/最高价差”等排序指标始终按商店 USD 原始价计算。

## 3. Frankfurter / ECB — 汇率后备源

- 接口：`https://api.frankfurter.app/latest?from=USD&to=CNY`
- 主站：https://frankfurter.app/
- 仅在新浪接口不可用时使用；返回 ECB 参考汇率。
- 页面会显示具体 provider 与报价日期，避免把参考汇率说成实时在岸价。

## 4. 本服务的缓存与降级

- 成功响应缓存在内存，并写入 `data/source-cache.json`。
- 上游失败时：
  - 若有缓存，继续展示缓存，并在 `cache.stale = true` 与页面上标注“缓存报价”。
  - 若无缓存，返回错误；页面显示“数据源离线”，不会展示任何手写价格。
- 服务端请求地址、状态码、延迟、抓取时间都会随响应返回，并在“价格凭证”中显示。

## 5. 未使用的来源

- 不抓取商店 HTML 页面来绕过 API。
- 不使用需要登录或来源不透明的第三方价格接口。
- 不内置任何“示例价格”充当实时价。

## 6. 复核当前运行状态

```powershell
Invoke-RestMethod http://127.0.0.1:4173/api/health
Invoke-RestMethod http://127.0.0.1:4173/api/bootstrap
Invoke-RestMethod "http://127.0.0.1:4173/api/audit/game/297214"
```

`/api/health` 会返回最近的上游错误；`/api/audit/game/:id` 会返回原始 JSON、HTTP 元数据和报价表。
