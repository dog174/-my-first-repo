import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(__dirname, "public");
const DATA_DIR = path.join(__dirname, "data");
const CACHE_FILE = path.join(DATA_DIR, "source-cache.json");
const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || "127.0.0.1";
const UA = "Lowpoint/1.0 (+local price comparison project)";

const FEATURED_GAME_IDS = [
  "297214", // Clair Obscur: Expedition 33
  "236717", // ELDEN RING
  "206516", // Red Dead Redemption 2
  "290423", // Kingdom Come: Deliverance II
  "287215", // Monster Hunter Wilds
  "256330", // Silent Hill 2
];
const DEFAULT_GAME_ID = "297214";

const STORE_FALLBACK = {
  1: "Steam",
  2: "GamersGate",
  3: "GreenManGaming",
  7: "GOG",
  11: "Humble Store",
  13: "Uplay",
  15: "Fanatical",
  21: "WinGameStore",
  23: "GameBillet",
  25: "Epic Games Store",
  27: "Gamesplanet",
  30: "IndieGala",
  35: "DreamGame",
};
const STORE_HOME = {
  1: "https://store.steampowered.com/",
  2: "https://www.gamersgate.com/",
  3: "https://www.greenmangaming.com/",
  7: "https://www.gog.com/",
  11: "https://www.humblebundle.com/store",
  13: "https://store.ubisoft.com/",
  15: "https://www.fanatical.com/",
  21: "https://www.wingamestore.com/",
  23: "https://www.gamebillet.com/",
  25: "https://store.epicgames.com/",
  27: "https://www.gamesplanet.com/",
  30: "https://www.indiegala.com/store",
  35: "https://www.dreamgame.com/",
};
const LOCAL_STORE_IDS = new Set(Object.keys(STORE_FALLBACK));
const LOCAL_COVER_APP_IDS = new Set([
  "1903340",
  "1245620",
  "1174180",
  "1771300",
  "2246340",
  "2124490",
]);

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg": "image/svg+xml",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
};

const SOURCE_SUMMARY = {
  cheapshark: {
    name: "CheapShark",
    label: "CheapShark 公共 API",
    homepage: "https://www.cheapshark.com/",
    docs: "https://apidocs.cheapshark.com/",
    refreshSeconds: 30,
    description: "聚合 13 家 PC 游戏商店的当前报价；每次请求均保留 HTTP 状态、响应耗时与原始 JSON。",
  },
  sinaFx: {
    name: "新浪财经",
    label: "在岸人民币行情",
    homepage: "https://finance.sina.com.cn/forex/",
    api: "https://hq.sinajs.cn/list=fx_susdcny",
    refreshSeconds: 120,
    description: "仅用于美元价格的人民币参考换算；不参与商店排序。",
  },
  frankfurter: {
    name: "Frankfurter",
    label: "ECB 参考汇率",
    homepage: "https://frankfurter.app/",
    refreshSeconds: 1800,
    description: "新浪行情不可用时的汇率后备来源。",
  },
};

const lastErrors = [];
const logError = (scope, error) => {
  const entry = {
    scope,
    message: error instanceof Error ? error.message : String(error),
    at: new Date().toISOString(),
  };
  lastErrors.push(entry);
  if (lastErrors.length > 20) lastErrors.shift();
  console.warn(`[${entry.at}] ${scope}: ${entry.message}`);
};

class SourceCache {
  constructor(file) {
    this.file = file;
    this.entries = new Map();
    this.pending = new Map();
    this.saveTimer = null;
    this.loaded = false;
  }

  async init() {
    try {
      const raw = await readFile(this.file, "utf8");
      const parsed = JSON.parse(raw);
      for (const [key, entry] of Object.entries(parsed.entries || {})) {
        if (entry && typeof entry.at === "number") this.entries.set(key, entry);
      }
      console.log(`[cache] loaded ${this.entries.size} persisted entries`);
    } catch (error) {
      if (error?.code !== "ENOENT") logError("cache:load", error);
    }
    this.loaded = true;
  }

  scheduleSave() {
    if (this.saveTimer) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.save().catch((error) => logError("cache:save", error));
    }, 450);
  }

  async save() {
    await mkdir(DATA_DIR, { recursive: true });
    const entries = {};
    for (const [key, entry] of this.entries) entries[key] = entry;
    await writeFile(this.file, JSON.stringify({ version: 1, savedAt: new Date().toISOString(), entries }), "utf8");
  }

  async get(key, ttlMs, loader, { force = false } = {}) {
    const entry = this.entries.get(key);
    const ageMs = entry ? Date.now() - entry.at : Infinity;
    if (entry && !force && ageMs < ttlMs) {
      return { value: entry.value, cache: { hit: true, ageMs, stale: false, ttlMs } };
    }

    if (this.pending.has(key)) return this.pending.get(key);

    const promise = (async () => {
      try {
        const value = await loader();
        const freshEntry = { at: Date.now(), value };
        this.entries.set(key, freshEntry);
        this.scheduleSave();
        return { value, cache: { hit: false, ageMs: 0, stale: false, ttlMs } };
      } catch (error) {
        if (entry) {
          logError(`fetch:${key}`, error);
          return {
            value: entry.value,
            cache: {
              hit: true,
              ageMs,
              stale: true,
              ttlMs,
              error: error instanceof Error ? error.message : String(error),
            },
          };
        }
        throw error;
      } finally {
        this.pending.delete(key);
      }
    })();

    this.pending.set(key, promise);
    return promise;
  }
}

const cache = new SourceCache(CACHE_FILE);

function nowIso() {
  return new Date().toISOString();
}

async function requestJson(url, { timeoutMs = 12000, headers = {} } = {}) {
  const started = Date.now();
  const response = await fetch(url, {
    headers: {
      "User-Agent": UA,
      Accept: "application/json, text/plain;q=0.9",
      ...headers,
    },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await response.text();
  const latencyMs = Date.now() - started;
  if (!response.ok) {
    const error = new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
    error.status = response.status;
    throw error;
  }
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`Invalid JSON from ${new URL(url).hostname}`);
  }
  return {
    data,
    source: {
      provider: "CheapShark",
      requestUrl: url,
      httpStatus: response.status,
      fetchedAt: nowIso(),
      latencyMs,
      bytes: Buffer.byteLength(text),
    },
  };
}

async function requestText(url, { timeoutMs = 9000, headers = {} } = {}) {
  const started = Date.now();
  const response = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140 Safari/537.36",
      Accept: "*/*",
      ...headers,
    },
    redirect: "follow",
    signal: AbortSignal.timeout(timeoutMs),
  });
  const buffer = Buffer.from(await response.arrayBuffer());
  const latencyMs = Date.now() - started;
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${new URL(url).hostname}`);
  let text;
  try {
    text = new TextDecoder("gb18030").decode(buffer);
  } catch {
    text = buffer.toString("utf8");
  }
  return {
    text,
    source: {
      requestUrl: url,
      httpStatus: response.status,
      fetchedAt: nowIso(),
      latencyMs,
      bytes: buffer.byteLength,
    },
  };
}

function localStoreLogo(storeID) {
  return LOCAL_STORE_IDS.has(String(storeID))
    ? `/assets/stores/${storeID}.png`
    : "https://www.cheapshark.com/img/stores/logos/0.png";
}

async function getStores() {
  const result = await cache.get(
    "stores",
    24 * 60 * 60 * 1000,
    async () => {
      const payload = await requestJson("https://www.cheapshark.com/api/1.0/stores");
      const stores = (Array.isArray(payload.data) ? payload.data : [])
        .filter((store) => Number(store.isActive) === 1)
        .map((store) => ({
          id: String(store.storeID),
          name: store.storeName || STORE_FALLBACK[store.storeID] || `Store ${store.storeID}`,
          logo: localStoreLogo(store.storeID),
          homepage: STORE_HOME[store.storeID] || "https://www.cheapshark.com/",
        }))
        .sort((a, b) => Number(a.id) - Number(b.id));
      if (!stores.length) throw new Error("Store list was empty");
      return { stores, source: payload.source };
    },
  );

  return result;
}

function safeHttps(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" ? url.href : "";
  } catch {
    return "";
  }
}

function steamImage(appId, variant) {
  if (!appId) return "";
  const names = {
    wide: "capsule_616x353.jpg",
    portrait: "library_600x900.jpg",
    hero: "library_hero.jpg",
    capsule: "header.jpg",
  };
  const safeVariant = names[variant] ? variant : "wide";
  if (LOCAL_COVER_APP_IDS.has(String(appId)) && ["wide", "portrait", "hero"].includes(safeVariant)) {
    return `/assets/covers/${encodeURIComponent(appId)}-${safeVariant}.jpg`;
  }
  return `https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/${encodeURIComponent(appId)}/${names[safeVariant]}`;
}

function decodeDealId(dealId) {
  try {
    return decodeURIComponent(String(dealId));
  } catch {
    return String(dealId || "");
  }
}

function dealUrl(dealId, storeID) {
  const decoded = decodeDealId(dealId);
  if (!decoded) return STORE_HOME[storeID] || "https://www.cheapshark.com/";
  return `https://www.cheapshark.com/redirect?dealID=${encodeURIComponent(decoded)}`;
}

function normalizeGame(payload, stores) {
  const raw = payload?.data;
  if (!raw?.info) throw new Error("CheapShark game payload has no info");
  const steamAppID =
    raw.info.steamAppID && /^\d+$/.test(String(raw.info.steamAppID)) ? String(raw.info.steamAppID) : null;
  const storeMap = new Map(stores.map((store) => [store.id, store]));

  const deduped = new Map();
  for (const deal of Array.isArray(raw.deals) ? raw.deals : []) {
    const price = Number(deal.price);
    const retailPrice = Number(deal.retailPrice);
    if (!Number.isFinite(price) || !Number.isFinite(retailPrice)) continue;
    const storeID = String(deal.storeID);
    const offer = {
      storeID,
      storeName: storeMap.get(storeID)?.name || STORE_FALLBACK[storeID] || `Store ${storeID}`,
      storeLogo: storeMap.get(storeID)?.logo || localStoreLogo(storeID),
      storeHome: storeMap.get(storeID)?.homepage || STORE_HOME[storeID] || "https://www.cheapshark.com/",
      price: Math.round(price * 100) / 100,
      retailPrice: Math.round(retailPrice * 100) / 100,
      savings: Math.max(0, Math.round(Number(deal.savings) || 0)),
      dealID: String(deal.dealID || ""),
      dealUrl: dealUrl(deal.dealID, storeID),
    };
    const current = deduped.get(storeID);
    if (!current || offer.price < current.price) deduped.set(storeID, offer);
  }

  const offers = [...deduped.values()].sort(
    (a, b) => a.price - b.price || a.storeName.localeCompare(b.storeName),
  );
  if (!offers.length) throw new Error("No current store offers");

  const best = offers[0];
  const highest = offers[offers.length - 1];
  const average = offers.reduce((sum, offer) => sum + offer.price, 0) / offers.length;
  const totalRetailSaving = Math.max(0, best.retailPrice - best.price);
  const cheapestEverPrice = Number(raw.cheapestPriceEver?.price);
  const cheapestEverDate = Number(raw.cheapestPriceEver?.date);
  const thumb = safeHttps(raw.info.thumb || "") || steamImage(steamAppID, "wide");

  return {
    gameID: String(raw.gameID || payload.gameID || ""),
    title: String(raw.info.title || "Untitled"),
    steamAppID,
    images: {
      wide: steamAppID ? steamImage(steamAppID, "wide") : thumb,
      portrait: steamAppID ? steamImage(steamAppID, "portrait") : thumb,
      hero: steamAppID ? steamImage(steamAppID, "hero") : thumb,
      thumb,
    },
    offers,
    stats: {
      offerCount: offers.length,
      bestPrice: best.price,
      highestPrice: highest.price,
      spread: Math.round((highest.price - best.price) * 100) / 100,
      averagePrice: Math.round(average * 100) / 100,
      maxDiscount: Math.max(...offers.map((offer) => offer.savings)),
      bestRetailSaving: Math.round(totalRetailSaving * 100) / 100,
    },
    cheapestEver:
      Number.isFinite(cheapestEverPrice) && cheapestEverPrice > 0
        ? {
            price: Math.round(cheapestEverPrice * 100) / 100,
            date: cheapestEverDate > 0 ? new Date(cheapestEverDate * 1000).toISOString() : null,
          }
        : null,
    steamStoreUrl: steamAppID ? `https://store.steampowered.com/app/${steamAppID}/` : null,
  };
}

async function getGame(gameID, { force = false } = {}) {
  if (!/^\d{1,12}$/.test(String(gameID))) {
    const error = new Error("Invalid game id");
    error.status = 400;
    throw error;
  }
  const id = String(gameID);
  const storesResult = await getStores();
  const stores = storesResult.value.stores;
  const key = `game:${id}`;
  const prior = cache.entries.get(key);
  const shouldForce = force && (!prior || Date.now() - prior.at > 5000);
  const url = `https://www.cheapshark.com/api/1.0/games?id=${id}`;

  const result = await cache.get(
    key,
    30 * 1000,
    async () => {
      const payload = await requestJson(url);
      const game = normalizeGame({ ...payload, gameID: id }, stores);
      game.gameID = id;
      return {
        game,
        source: payload.source,
        raw: payload.data,
      };
    },
    { force: shouldForce },
  );

  return {
    ...result.value,
    cache: result.cache,
  };
}

function publicGame(gameResult) {
  return {
    game: gameResult.game,
    source: {
      ...gameResult.source,
      cache: gameResult.cache,
    },
    fetchedAt: gameResult.source.fetchedAt,
  };
}

async function getFx() {
  const key = "fx:usdcny";
  const result = await cache.get(key, 120 * 1000, async () => {
    try {
      const url = "https://hq.sinajs.cn/list=fx_susdcny";
      const payload = await requestText(url, {
        headers: { Referer: "https://finance.sina.com.cn/" },
      });
      const match = payload.text.match(/="([^"]*)"/);
      if (!match) throw new Error("Unexpected Sina FX payload");
      const fields = match[1].split(",");
      const bid = Number(fields[1]);
      const ask = Number(fields[2]);
      const latest = Number(fields[8]);
      let rate = Number.isFinite(bid) && Number.isFinite(ask) && bid > 0 && ask > 0 ? (bid + ask) / 2 : latest;
      if (!Number.isFinite(rate) || rate < 3 || rate > 20) throw new Error("Sina FX rate out of range");
      rate = Math.round(rate * 10000) / 10000;
      return {
        rate,
        pair: "USD/CNY",
        kind: "spot",
        provider: "新浪财经",
        quoteTime: `${fields[17] || ""} ${fields[0] || ""}`.trim(),
        pageUrl: "https://finance.sina.com.cn/money/forex/hq/USDCNY.shtml",
        source: { ...payload.source, provider: "新浪财经", requestUrl: url },
      };
    } catch (primaryError) {
      logError("fx:sina", primaryError);
      const url = "https://api.frankfurter.app/latest?from=USD&to=CNY";
      const payload = await requestJson(url);
      const rate = Number(payload.data?.rates?.CNY);
      if (!Number.isFinite(rate) || rate < 3 || rate > 20) throw new Error("Fallback FX rate unavailable");
      return {
        rate: Math.round(rate * 10000) / 10000,
        pair: "USD/CNY",
        kind: "reference",
        provider: "Frankfurter / ECB",
        quoteTime: payload.data.date || "",
        pageUrl: "https://frankfurter.app/",
        source: { ...payload.source, provider: "Frankfurter / ECB", requestUrl: url },
      };
    }
  });

  return {
    ...result.value,
    cache: result.cache,
  };
}

async function searchGames(query) {
  const q = String(query || "").trim().slice(0, 80);
  if (!q) return { results: [], query: q };
  if (q.length < 2) return { results: [], query: q, message: "至少输入 2 个字符" };
  const key = `search:${q.toLowerCase()}`;
  const url = `https://www.cheapshark.com/api/1.0/games?title=${encodeURIComponent(q)}&limit=8`;
  const result = await cache.get(key, 10 * 60 * 1000, async () => {
    const payload = await requestJson(url);
    const rows = (Array.isArray(payload.data) ? payload.data : []).map((row) => {
      const appId = row.steamAppID && /^\d+$/.test(String(row.steamAppID)) ? String(row.steamAppID) : null;
      return {
        gameID: String(row.gameID),
        title: String(row.external || "Untitled"),
        steamAppID: appId,
        thumb: appId ? steamImage(appId, "wide") : safeHttps(row.thumb || ""),
        cheapest: Number.isFinite(Number(row.cheapest)) ? Math.round(Number(row.cheapest) * 100) / 100 : null,
      };
    });
    return { results: rows, source: payload.source };
  });

  return {
    query: q,
    results: result.value.results,
    fetchedAt: result.value.source.fetchedAt,
    cache: result.cache,
  };
}

async function buildBootstrap() {
  const [storesResult, fxResult, ...gameSettled] = await Promise.all([
    getStores().catch((error) => {
      logError("bootstrap:stores", error);
      return null;
    }),
    getFx().catch((error) => {
      logError("bootstrap:fx", error);
      return null;
    }),
    ...FEATURED_GAME_IDS.map((id) =>
      getGame(id)
        .then((result) => ({ ok: true, result }))
        .catch((error) => ({ ok: false, id, error })),
    ),
  ]);

  const featured = [];
  for (const item of gameSettled) {
    if (item.ok) featured.push(publicGame(item.result));
    else logError(`bootstrap:game:${item.id}`, item.error);
  }
  if (!featured.length) {
    const error = new Error("No live game data available");
    error.status = 502;
    throw error;
  }

  const stores = storesResult?.value?.stores || Object.entries(STORE_FALLBACK).map(([id, name]) => ({
    id,
    name,
    logo: localStoreLogo(id),
    homepage: STORE_HOME[id] || "https://www.cheapshark.com/",
  }));

  const defaultGame =
    featured.find((item) => item.game.gameID === DEFAULT_GAME_ID)?.game.gameID || featured[0].game.gameID;

  const dataTimes = featured.map((item) => Date.parse(item.fetchedAt)).filter(Number.isFinite);
  const newestFetch = dataTimes.length ? new Date(Math.max(...dataTimes)).toISOString() : nowIso();

  return {
    serverTime: nowIso(),
    newestFetch,
    defaultGameID: defaultGame,
    featured,
    fx: fxResult
      ? {
          rate: fxResult.rate,
          pair: fxResult.pair,
          kind: fxResult.kind,
          provider: fxResult.provider,
          quoteTime: fxResult.quoteTime,
          pageUrl: fxResult.pageUrl,
          fetchedAt: fxResult.source.fetchedAt,
          cache: fxResult.cache,
        }
      : null,
    stores: {
      count: stores.length,
      list: stores,
      source: storesResult?.value?.source || null,
      cache: storesResult?.cache || null,
    },
    sources: SOURCE_SUMMARY,
    autoRefreshSeconds: 30,
  };
}

function sendJson(res, status, data, extraHeaders = {}) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    ...extraHeaders,
  });
  res.end(body);
}

function sendError(res, status, message, extra = {}) {
  sendJson(res, status, { error: message, ...extra });
}

async function serveStatic(req, res, pathname) {
  let decodedPath;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    sendError(res, 400, "Bad path");
    return;
  }
  const relative = decodedPath === "/" ? "index.html" : decodedPath.replace(/^\/+/, "");
  const filePath = path.resolve(PUBLIC_DIR, relative);
  if (!filePath.startsWith(PUBLIC_DIR + path.sep)) {
    sendError(res, 403, "Forbidden");
    return;
  }
  try {
    const body = await readFile(filePath);
    const ext = path.extname(filePath).toLowerCase();
    const cacheControl = /\.(html|css|js)$/.test(ext)
      ? "no-cache"
      : "public, max-age=604800";
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Content-Length": body.length,
      "Cache-Control": cacheControl,
    });
    if (req.method === "HEAD") res.end();
    else res.end(body);
  } catch (error) {
    if (error?.code === "ENOENT" || error?.code === "EISDIR") {
      sendError(res, 404, "Not found");
    } else {
      logError("static", error);
      sendError(res, 500, "Unable to read file");
    }
  }
}

function securityHeaders() {
  return {
    "X-Content-Type-Options": "nosniff",
    "Referrer-Policy": "strict-origin-when-cross-origin",
    "X-Frame-Options": "DENY",
    "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
    "Content-Security-Policy": [
      "default-src 'self'",
      "script-src 'self'",
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self'",
      "img-src 'self' https: data:",
      "connect-src 'self'",
      "object-src 'none'",
      "base-uri 'none'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; "),
  };
}

const server = createServer(async (req, res) => {
  const started = Date.now();
  for (const [name, value] of Object.entries(securityHeaders())) res.setHeader(name, value);
  const requestUrl = new URL(req.url || "/", `http://${req.headers.host || `${HOST}:${PORT}`}`);
  const pathname = requestUrl.pathname;

  if (req.method !== "GET" && req.method !== "HEAD") {
    sendError(res, 405, "Method not allowed", { Allow: "GET, HEAD" });
    return;
  }

  try {
    if (pathname === "/api/health") {
      sendJson(res, 200, {
        ok: true,
        uptimeSeconds: Math.round(process.uptime()),
        cacheEntries: cache.entries.size,
        cacheLoaded: cache.loaded,
        lastErrors,
        serverTime: nowIso(),
      });
      return;
    }

    if (pathname === "/api/bootstrap") {
      const data = await buildBootstrap();
      sendJson(res, 200, data);
      return;
    }

    if (pathname === "/api/search") {
      const results = await searchGames(requestUrl.searchParams.get("q"));
      sendJson(res, 200, results);
      return;
    }

    const gameMatch = pathname.match(/^\/api\/game\/(\d{1,12})$/);
    if (gameMatch) {
      const result = await getGame(gameMatch[1], {
        force: requestUrl.searchParams.get("refresh") === "1",
      });
      sendJson(res, 200, {
        ...publicGame(result),
        serverTime: nowIso(),
      });
      return;
    }

    const auditMatch = pathname.match(/^\/api\/audit\/game\/(\d{1,12})$/);
    if (auditMatch) {
      const result = await getGame(auditMatch[1]);
      sendJson(res, 200, {
        gameID: result.game.gameID,
        title: result.game.title,
        generatedAt: nowIso(),
        source: result.source,
        cache: result.cache,
        raw: result.raw,
        offers: result.game.offers.map((offer) => ({
          store: offer.storeName,
          price: offer.price,
          retailPrice: offer.retailPrice,
          storeUrl:
            offer.storeID === "1" && result.game.steamStoreUrl
              ? result.game.steamStoreUrl
              : offer.dealUrl,
        })),
        notes: [
          "原始 JSON 来自 CheapShark 公共 API /games 接口，未改写价格字段。",
          "页面展示的商店链接由 CheapShark 的 dealID 生成；最终成交价以商店结账页为准。",
          "同一商店存在多个版本时，页面保留该商店价格最低的一条报价。",
        ],
      });
      return;
    }

    if (pathname === "/api/fx") {
      const fx = await getFx();
      sendJson(res, 200, fx);
      return;
    }

    if (pathname.startsWith("/api/")) {
      sendError(res, 404, "API route not found");
      return;
    }

    await serveStatic(req, res, pathname);
  } catch (error) {
    logError(`${req.method} ${pathname}`, error);
    sendError(res, error.status && error.status >= 400 && error.status < 500 ? error.status : 502, error.message || "Upstream data source unavailable", {
      hint: "数据源暂时不可用。已保留最近一次成功缓存；请稍后重试。",
    });
  } finally {
    console.log(`${req.method} ${pathname} ${res.statusCode} ${Date.now() - started}ms`);
  }
});

await mkdir(DATA_DIR, { recursive: true });
await cache.init();

server.listen(PORT, HOST, () => {
  console.log(`LOWPOINT listening on http://${HOST}:${PORT}`);
  setTimeout(() => {
    buildBootstrap()
      .then(() => console.log("[warmup] featured prices cached"))
      .catch((error) => logError("warmup", error));
  }, 150);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, async () => {
    console.log(`\n${signal} received, saving cache...`);
    try {
      await cache.save();
    } catch (error) {
      logError("shutdown:save", error);
    }
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(0), 1500).unref();
  });
}
