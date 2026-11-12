const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const el = {
  body: document.body,
  livePill: $("#live-pill"),
  liveLabel: $("#live-label"),
  currencyButtons: $$("[data-currency]"),
  searchForm: $("#search-form"),
  searchInput: $("#game-search"),
  searchPanel: $("#search-panel"),
  proofStores: $("#stat-stores"),
  ledeStoreCount: $("#lede-store-count"),
  heroVisual: $(".hero-visual"),
  heroPoster: $("#hero-poster"),
  tickerTrack: $("#ticker-track"),
  compare: $("#compare"),
  syncBox: $(".sync-box"),
  syncCopy: $("#sync-copy"),
  syncCountdown: $("#sync-countdown"),
  refreshBtn: $("#refresh-btn"),
  gameCard: $("#game-card"),
  offersCard: $("#offers-card"),
  featuredGrid: $("#featured-grid"),
  auditDialog: $("#audit-dialog"),
  auditBody: $("#audit-body"),
  auditClose: $("#audit-close"),
  toast: $("#toast"),
  fxMethodBtn: $("#fx-method-btn"),
};

const state = {
  boot: null,
  fx: null,
  game: null,
  meta: null,
  selectedId: null,
  currency: "USD",
  onlyDiscount: false,
  sort: "price",
  loading: false,
  requestSeq: 0,
  loadAbort: null,
  autoTimer: null,
  nextRefreshAt: 0,
  tickTimer: null,
  bootstrapTimer: null,
  lastError: null,
  searchResults: [],
  searchQuery: "",
  searchActiveIndex: -1,
  searchTimer: null,
  searchAbort: null,
  searchSeq: 0,
  auditSeq: 0,
  toastTimer: null,
};

const nf2 = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const nf0 = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const timeFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const shortTimeFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const dateFmt = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const ESC_MAP = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ESC_MAP[char]);

const ICONS = {
  arrow: `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M3 13 13 3M5 3h8v8" stroke="currentColor" stroke-width="1.5"/></svg>`,
  shield: `<svg viewBox="0 0 16 16" fill="none" aria-hidden="true"><path d="M8 1.6 13.2 3.5v4.2c0 3-2.1 5.4-5.2 6.7-3.1-1.3-5.2-3.7-5.2-6.7V3.5L8 1.6Z" stroke="currentColor" stroke-width="1.2"/><path d="m5.7 7.8 1.5 1.5 3.1-3.2" stroke="currentColor" stroke-width="1.2"/></svg>`,
  refresh: `<svg viewBox="0 0 20 20" fill="none" aria-hidden="true"><path d="M16.1 8.2A6.3 6.3 0 1 0 16 12" stroke="currentColor" stroke-width="1.7"/><path d="M16.2 3.8v4.6h-4.6" stroke="currentColor" stroke-width="1.7"/></svg>`,
};

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function formatTime(value) {
  const date = value instanceof Date ? value : parseDate(value);
  return date ? timeFmt.format(date) : "—";
}

function formatShortTime(value) {
  const date = value instanceof Date ? value : parseDate(value);
  return date ? shortTimeFmt.format(date) : "—";
}

function formatDate(value) {
  const date = value instanceof Date ? value : parseDate(value);
  return date ? dateFmt.format(date) : "—";
}

function relativeAge(value) {
  const date = value instanceof Date ? value : parseDate(value);
  if (!date) return "未知";
  const seconds = Math.max(0, Math.round((Date.now() - date.getTime()) / 1000));
  if (seconds < 6) return "刚刚";
  if (seconds < 60) return `${seconds} 秒前`;
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} 分钟前`;
  const hours = Math.floor(minutes / 60);
  return `${hours} 小时前`;
}

function safeImageUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(String(value), window.location.origin);
    return url.protocol === "https:" || url.origin === window.location.origin ? url.href : "";
  } catch {
    return "";
  }
}

function safeExternalUrl(value) {
  if (!value) return "#";
  try {
    const url = new URL(String(value), window.location.origin);
    return url.protocol === "https:" || url.origin === window.location.origin ? url.href : "#";
  } catch {
    return "#";
  }
}

function isDiscounted(offer) {
  return Number.isFinite(offer.retailPrice) && offer.retailPrice > offer.price + 0.005;
}

function useCNY() {
  return state.currency === "CNY" && Number.isFinite(state.fx?.rate);
}

function convert(usd) {
  return useCNY() ? usd * state.fx.rate : usd;
}

function priceParts(usd) {
  const value = convert(usd);
  const text = nf2.format(value);
  const [whole, cents] = text.split(".");
  return {
    symbol: useCNY() ? "¥" : "$",
    whole,
    cents: cents || "00",
  };
}

function mainPrice(usd) {
  return `${useCNY() ? "¥" : "$"}${nf2.format(convert(usd))}`;
}

function sourcePrice(usd) {
  return `$${nf2.format(usd)}`;
}

function secondaryPrice(usd) {
  if (useCNY()) return `源价 ${sourcePrice(usd)} USD`;
  if (Number.isFinite(state.fx?.rate)) return `≈ ¥${nf2.format(usd * state.fx.rate)} CNY`;
  return "USD 原始计价";
}

function discountedAmount(offer) {
  return Math.max(0, offer.retailPrice - offer.price);
}

function monthYear(value) {
  const date = parseDate(value);
  if (!date) return "";
  return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function priceBigMarkup(usd) {
  const parts = priceParts(usd);
  return `<span class="currency">${parts.symbol}</span>${parts.whole}<sup>.${parts.cents}</sup>`;
}

function imageMarkup(url, alt, { eager = false, className = "" } = {}) {
  const safe = safeImageUrl(url);
  if (!safe) return "";
  return `<img${className ? ` class="${className}"` : ""} src="${esc(safe)}" alt="${esc(alt)}" loading="${eager ? "eager" : "lazy"}" decoding="async" referrerpolicy="no-referrer" data-cover>`;
}

function coverMarkup(game, variant = "wide", alt = "") {
  return imageMarkup(game?.images?.[variant] || game?.images?.thumb, alt || game?.title || "游戏封面", {
    eager: variant === "hero",
  });
}

function wireImages(root = document) {
  $$("img[data-cover]", root).forEach((img) => {
    if (img.dataset.wired === "1") return;
    img.dataset.wired = "1";
    img.addEventListener(
      "error",
      () => {
        const host = img.closest("[data-cover-host]") || img.parentElement;
        if (host) host.classList.add("no-image");
      },
      { once: true },
    );
    if (img.complete && img.naturalWidth === 0) {
      const host = img.closest("[data-cover-host]") || img.parentElement;
      if (host) host.classList.add("no-image");
    }
  });

  $$(".store-logo img", root).forEach((img) => {
    if (img.dataset.wired === "1") return;
    img.dataset.wired = "1";
    img.addEventListener(
      "error",
      () => {
        const host = img.closest(".store-logo");
        if (host) host.classList.add("no-image");
      },
      { once: true },
    );
    if (img.complete && img.naturalWidth === 0) {
      const host = img.closest(".store-logo");
      if (host) host.classList.add("no-image");
    }
  });
}

async function fetchJson(url, { timeoutMs = 20000, signal } = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  if (signal) {
    signal.addEventListener("abort", () => controller.abort(), { once: true });
  }
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      cache: "no-store",
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new Error(data?.error || `请求失败（HTTP ${response.status}）`);
    }
    return data;
  } catch (error) {
    if (error?.name === "AbortError") throw new Error("请求超时，请重试");
    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function setLiveState(mode, label) {
  if (!el.livePill) return;
  el.livePill.dataset.state = mode;
  if (el.liveLabel) el.liveLabel.textContent = label;
}

function setSyncState(mode) {
  if (el.syncBox) el.syncBox.dataset.state = mode;
}

function setBusy(busy) {
  el.refreshBtn?.classList.toggle("is-spinning", busy);
  if (busy) el.refreshBtn?.setAttribute("disabled", "");
  else el.refreshBtn?.removeAttribute("disabled");
  el.offersCard?.setAttribute("aria-busy", busy ? "true" : "false");
  el.heroVisual?.setAttribute("aria-busy", busy ? "true" : "false");
}

function showToast(message, tone = "info", duration = 3800) {
  if (!el.toast) return;
  window.clearTimeout(state.toastTimer);
  el.toast.innerHTML = message;
  el.toast.dataset.tone = tone;
  el.toast.classList.add("is-visible");
  state.toastTimer = window.setTimeout(() => el.toast.classList.remove("is-visible"), duration);
}

function updateCurrencyButtons() {
  el.currencyButtons.forEach((button) => {
    const active = button.dataset.currency === state.currency;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-pressed", active ? "true" : "false");
    if (button.dataset.currency === "CNY" && !Number.isFinite(state.fx?.rate)) {
      button.disabled = true;
      button.title = "汇率暂不可用";
    } else {
      button.disabled = false;
      button.removeAttribute("title");
    }
  });
}

function setCurrency(currency) {
  if (currency === "CNY" && !Number.isFinite(state.fx?.rate)) {
    showToast("汇率接口暂不可用，暂时只能显示商店原始美元报价。");
    return;
  }
  if (currency === state.currency) return;
  state.currency = currency;
  try {
    localStorage.setItem("lowpoint-currency", currency);
  } catch {
    // localStorage can be unavailable in hardened browser contexts.
  }
  updateCurrencyButtons();
  if (state.meta) {
    renderHero(state.meta);
    renderGameCard(state.meta);
    renderOffers(state.meta);
  }
  if (state.boot?.featured) {
    renderFeatured(state.boot.featured);
    renderTicker(state.boot.featured);
  }
  tick();
}

function selectedEntryFromBootstrap(id) {
  return state.boot?.featured?.find((entry) => entry?.game?.gameID === String(id)) || null;
}

function applySelection(entry, { initial = false, syncUrl = true } = {}) {
  if (!entry?.game) throw new Error("Empty game data");
  const previous = state.game;
  const sameGame = previous?.gameID === entry.game.gameID;
  const previousBest = sameGame ? previous.stats?.bestPrice : null;
  const nextBest = entry.game.stats?.bestPrice;

  state.game = entry.game;
  state.meta = {
    game: entry.game,
    source: entry.source || entry.meta?.source || null,
    fetchedAt: entry.fetchedAt || entry.source?.fetchedAt || new Date().toISOString(),
  };
  state.selectedId = entry.game.gameID;
  state.lastError = null;

  if (sameGame && !initial && Number.isFinite(previousBest) && Number.isFinite(nextBest)) {
    if (nextBest < previousBest - 0.005 && !state.meta.source?.cache?.stale) {
      const best = entry.game.offers?.[0];
      showToast(
        `发现新低价：<b>${esc(mainPrice(nextBest))}</b> · ${esc(best?.storeName || "商店")}，已为你重新排序。`,
        "good",
      );
    }
  }

  if (syncUrl) updateUrl(entry.game.gameID);
  renderHero(state.meta);
  renderGameCard(state.meta);
  renderOffers(state.meta);
  updateFeaturedSelection();
  document.title = `${entry.game.title} 比价 · LOWPOINT 低点`;
  setLiveState("online", `在线 · ${relativeAge(state.meta.fetchedAt)}`);
  setSyncState("online");
  tick();
}

function renderHero(meta) {
  if (!meta?.game) return;
  const game = meta.game;
  const best = game.offers?.[0];
  if (!best) return;
  const discount = game.stats?.maxDiscount || 0;
  const history = game.cheapestEver;
  const parts = priceParts(best.price);

  el.heroPoster.className = "hero-poster";
  el.heroPoster.innerHTML = `
    <div class="poster-art" data-cover-host>
      ${coverMarkup(game, "hero", `${game.title} 封面`)}
      <span class="cover-fallback">${esc(game.title)}</span>
      <div class="poster-top">
        <span class="poster-kicker">BEST AVAILABLE PRICE</span>
        <span class="poster-live"><span class="live-dot" aria-hidden="true"></span> LIVE</span>
      </div>
      <p class="poster-title">${esc(game.title)}</p>
      ${
        discount > 0
          ? `<div class="discount-sticker"><strong>−${Math.round(discount)}%</strong><span>OFF RETAIL</span></div>`
          : `<div class="discount-sticker"><strong>LOW</strong><span>LIVE PRICE</span></div>`
      }
    </div>
    <div class="poster-price">
      <div class="poster-price-main">
        <span class="price-eyebrow">最低现价 · ${esc(best.storeName)}</span>
        <span class="big-price"><span class="currency">${parts.symbol}</span>${parts.whole}<sup>.${parts.cents}</sup></span>
        <span class="price-cny">${esc(secondaryPrice(best.price))}</span>
      </div>
      <a class="poster-cta" href="#compare">看全部 ${game.stats.offerCount} 家 ${ICONS.arrow}</a>
    </div>
    <div class="poster-meta">
      <div><span>商店价差</span><b>${esc(mainPrice(game.stats.spread))}</b></div>
      <div><span>历史最低</span><b>${history ? esc(mainPrice(history.price)) : "暂无"}</b></div>
      <div><span>可比商店</span><b>${game.stats.offerCount} 家</b></div>
    </div>
  `;
  wireImages(el.heroPoster);
  el.heroVisual.classList.remove("is-loading");
  el.heroVisual.setAttribute("aria-busy", "false");
}

function renderGameCard(meta) {
  if (!meta?.game) return;
  const game = meta.game;
  const best = game.offers?.[0];
  const history = game.cheapestEver;
  const discount = game.stats?.maxDiscount || 0;
  const premium = history && best ? best.price / history.price - 1 : null;
  const historyLabel =
    premium === null
      ? "暂无历史低价"
      : premium <= 0.001
        ? "当前即史低"
        : premium < 0.05
          ? `距史低 ${Math.max(0, premium * 100).toFixed(1)}%`
          : `比史低高 ${Math.round(premium * 100)}%`;
  const historyWidth =
    premium === null ? 0 : Math.max(8, Math.min(100, 100 - Math.max(0, premium * 100)));

  el.gameCard.innerHTML = `
    <div class="game-cover" data-cover-host>
      ${coverMarkup(game, "portrait", `${game.title} 封面`)}
      <span class="cover-fallback">${esc(game.title)}</span>
      <div class="cover-top">
        <span class="cover-chip"><span class="live-dot" aria-hidden="true"></span> LIVE QUOTE</span>
        <span class="cover-chip ${discount > 0 ? "is-acid" : ""}">${discount > 0 ? `−${Math.round(discount)}%` : "原价"}</span>
      </div>
      <div class="cover-bottom">
        <span class="cover-platform">PC · DIGITAL EDITION</span>
        <span class="cover-mark">LP</span>
      </div>
    </div>
    <div class="game-body">
      <p class="game-kicker"><span></span> SELECTED GAME · ${esc(formatTime(meta.fetchedAt))}</p>
      <h3 class="game-title">${esc(game.title)}</h3>
      <div class="game-sub">
        <span>${game.stats.offerCount} 家商店</span>
        <span class="dot"></span>
        <span>${discount > 0 ? `最高 −${Math.round(discount)}%` : "当前无折扣"}</span>
        <span class="dot"></span>
        <span>USD 基准</span>
      </div>
      <div class="game-best">
        <div>
          <p class="game-best-label">当前最低报价</p>
          <p class="game-best-price">${esc(mainPrice(best.price))}</p>
        </div>
        <p class="game-best-store">${esc(best.storeName)}<br>${esc(secondaryPrice(best.price))}</p>
      </div>
      <dl class="game-stats">
        <div><dt>最高报价</dt><dd>${esc(mainPrice(game.stats.highestPrice))}</dd></div>
        <div><dt>商店均价</dt><dd>${esc(mainPrice(game.stats.averagePrice))}</dd></div>
        <div><dt>商店价差</dt><dd>${esc(mainPrice(game.stats.spread))}</dd></div>
        <div><dt>历史最低</dt><dd>${history ? esc(mainPrice(history.price)) : "—"}</dd></div>
      </dl>
      <div class="game-history">
        <div class="history-line">
          <span>${history ? `史低 ${esc(mainPrice(history.price))} · ${esc(monthYear(history.date))}` : "历史最低价暂缺"}</span>
          <b>${esc(historyLabel)}</b>
        </div>
        ${history ? `<div class="history-bar" title="${esc(historyLabel)}"><span style="width:${historyWidth.toFixed(1)}%"></span><i style="left:${historyWidth.toFixed(1)}%"></i></div>` : ""}
      </div>
      <div class="game-links">
        ${game.steamStoreUrl ? `<a class="mini-link" href="${esc(safeExternalUrl(game.steamStoreUrl))}" target="_blank" rel="noopener noreferrer">Steam 商店 ${ICONS.arrow}</a>` : ""}
        <button class="mini-link js-open-audit" type="button">价格凭证 ${ICONS.arrow}</button>
        <button class="mini-link js-refresh-now" type="button">刷新报价 ${ICONS.refresh}</button>
      </div>
    </div>
  `;
  wireImages(el.gameCard);
}

function sortOffers(offers) {
  const sorted = offers.slice();
  if (state.sort === "discount") {
    sorted.sort((a, b) => b.savings - a.savings || a.price - b.price);
  } else if (state.sort === "store") {
    sorted.sort((a, b) => a.storeName.localeCompare(b.storeName, "en"));
  } else {
    sorted.sort((a, b) => a.price - b.price || a.storeName.localeCompare(b.storeName, "en"));
  }
  return sorted;
}

function renderOffers(meta) {
  if (!meta?.game) return;
  const game = meta.game;
  const source = meta.source || {};
  const offers = game.offers || [];
  const bestPrice = game.stats?.bestPrice;
  const maxPrice = game.stats?.highestPrice;
  const minRail = Number.isFinite(bestPrice) ? bestPrice : offers[0]?.price;
  const maxRail = Number.isFinite(maxPrice) ? maxPrice : offers[offers.length - 1]?.price;
  const stale = Boolean(source.cache?.stale);
  const filtered = sortOffers(offers.filter((offer) => !state.onlyDiscount || isDiscounted(offer)));
  const discountedCount = offers.filter(isDiscounted).length;

  const rows = filtered
    .map((offer) => {
      const discounted = isDiscounted(offer);
      const isBest = offer.storeID === offers[0]?.storeID && offer.price === offers[0]?.price;
      const logo = safeImageUrl(offer.storeLogo);
      const directSteam = offer.storeID === "1" && game.steamStoreUrl;
      const targetUrl = directSteam ? game.steamStoreUrl : offer.dealUrl;
      const targetNote = directSteam ? "Steam 官方商店页" : "通过 CheapShark 跳转到商店";
      const position =
        maxRail > minRail ? Math.min(100, Math.max(0, ((offer.price - minRail) / (maxRail - minRail)) * 100)) : 0;
      return `
        <div class="offer-row ${isBest ? "is-best" : ""}" role="row">
          <div class="offer-store" role="cell">
            <span class="store-logo ${logo ? "" : "no-image"}" data-fallback="${esc(offer.storeName)}">
              ${logo ? `<img src="${esc(logo)}" alt="${esc(offer.storeName)}" loading="lazy" decoding="async" referrerpolicy="no-referrer">` : ""}
            </span>
            <span class="store-meta">
              <span class="store-name">${esc(offer.storeName)}</span>
              <span class="store-tag ${isBest ? "is-best" : ""}">${isBest ? "● 当前最低" : "PC 数字版"}</span>
            </span>
          </div>
          <div class="offer-price" role="cell">
            <span class="price-now">${esc(mainPrice(offer.price))}<span class="cny-sub">${esc(secondaryPrice(offer.price))}</span></span>
            <span class="price-retail">${discounted ? `原价 ${esc(mainPrice(offer.retailPrice))}` : "原价一致"}</span>
          </div>
          <div class="offer-discount" role="cell">
            ${
              discounted
                ? `<span class="discount-tag">−${Math.round(offer.savings)}%</span><span class="discount-note">省 ${esc(mainPrice(discountedAmount(offer)))}</span>`
                : `<span class="discount-tag is-none">无折扣</span>`
            }
          </div>
          <div class="offer-rail" role="cell" title="最低 ${esc(mainPrice(minRail))} / 最高 ${esc(mainPrice(maxRail))}">
            <div class="rail">
              <span class="rail-fill" style="width:${position.toFixed(1)}%"></span>
              <span class="rail-dot" style="left:${position.toFixed(1)}%"></span>
            </div>
            <div class="rail-labels"><span>最低</span><span>最高</span></div>
          </div>
          <div class="offer-action" role="cell">
            <a class="offer-cta" href="${esc(safeExternalUrl(targetUrl))}" target="_blank" rel="noopener noreferrer" title="${esc(targetNote)}" aria-label="去 ${esc(offer.storeName)} 查看 ${esc(game.title)}">
              去商店 ${ICONS.arrow}
            </a>
          </div>
        </div>
      `;
    })
    .join("");

  const empty = `
    <div class="offer-empty">
      <b>这一栏空了。</b>
      <p>当前没有符合“仅看折扣”的报价，切回全部商店即可。</p>
    </div>
  `;

  el.offersCard.innerHTML = `
    <div class="offers-head">
      <div class="offers-head-title">
        <h3>全部商店报价</h3>
        <span class="offers-count">${offers.length} STORES</span>
      </div>
      <span class="offers-head-note"><span class="live-dot" aria-hidden="true"></span> 每 30s 自动核对</span>
    </div>
    ${
      stale
        ? `<div class="stale-banner"><span>实时更新暂时失败，当前展示 ${esc(formatShortTime(meta.fetchedAt))} 的缓存报价。${source.cache?.error ? `（${esc(source.cache.error)}）` : ""}</span><button type="button" class="js-retry-refresh">重试</button></div>`
        : ""
    }
    <div class="summary-strip">
      <div class="summary-item is-best">
        <p class="summary-label">最低报价 <span>BEST</span></p>
        <p class="summary-value">${esc(mainPrice(game.stats.bestPrice))}<small>${esc(game.offers[0]?.storeName || "")}</small></p>
      </div>
      <div class="summary-item">
        <p class="summary-label">商店均价 <span>AVG</span></p>
        <p class="summary-value">${esc(mainPrice(game.stats.averagePrice))}<small>${offers.length} 家</small></p>
      </div>
      <div class="summary-item">
        <p class="summary-label">最高价差 <span>SPREAD</span></p>
        <p class="summary-value">${esc(mainPrice(game.stats.spread))}<small>最低 vs 最高</small></p>
      </div>
    </div>
    <div class="toolbar">
      <div class="filter-group" role="group" aria-label="报价筛选">
        <button class="filter-chip ${state.onlyDiscount ? "" : "is-active"}" type="button" data-filter="all">全部 ${offers.length}</button>
        <button class="filter-chip ${state.onlyDiscount ? "is-active" : ""}" type="button" data-filter="discount">仅看折扣 ${discountedCount}</button>
      </div>
      <label class="sort-wrap">排序
        <select id="offer-sort" aria-label="报价排序">
          <option value="price" ${state.sort === "price" ? "selected" : ""}>价格从低到高</option>
          <option value="discount" ${state.sort === "discount" ? "selected" : ""}>折扣从高到低</option>
          <option value="store" ${state.sort === "store" ? "selected" : ""}>商店名称 A–Z</option>
        </select>
      </label>
    </div>
    <div class="offer-columns" role="row">
      <div>商店 / STORE</div><div>现价 / PRICE</div><div>折扣</div><div>价格位置</div><div class="offer-action">前往</div>
    </div>
    <div class="offer-list" role="table" aria-label="${esc(game.title)} 的商店报价">
      ${rows || empty}
    </div>
    <div class="offer-foot">
      <div class="source-copy">
        ${ICONS.shield}
        <span>
          <b>价格凭据：</b>${esc(formatDate(meta.fetchedAt))} ${esc(formatTime(meta.fetchedAt))} 从 CheapShark 取回 · HTTP ${esc(source.httpStatus || "—")} · ${esc(source.latencyMs ?? "—")} ms · 每 30 秒自动核对。<br>
          商店结账页是最终价格依据，可能受地区、税费与登录状态影响。
          <span class="fx-note">${Number.isFinite(state.fx?.rate) ? `人民币按 1 USD = ¥${nf2.format(state.fx.rate)} 参考换算 · ${esc(state.fx.provider)} ${esc(state.fx.quoteTime || "")}` : "汇率暂不可用，仅显示商店美元报价。"}</span>
          <span class="fx-note">商店按钮经 CheapShark 的 dealID 跳转；Steam 报价直达官方商店页。若遇人机验证，通过后即进入商店。</span>
        </span>
      </div>
      <div class="offer-foot-actions">
        <button class="ghost-btn js-open-audit" type="button">原始 JSON ${ICONS.arrow}</button>
        <button class="ghost-btn js-refresh-now" type="button">${ICONS.refresh} 立即刷新</button>
      </div>
    </div>
  `;

  wireImages(el.offersCard);
  el.offersCard.setAttribute("aria-busy", state.loading ? "true" : "false");
}

function renderTicker(entries) {
  if (!el.tickerTrack) return;
  const items = [];
  for (const entry of entries || []) {
    const game = entry?.game;
    const best = game?.offers?.[0];
    if (!game || !best) continue;
    const off = game.stats?.maxDiscount || 0;
    items.push(`
      <span class="ticker-item">
        <span class="title">${esc(game.title)}</span>
        <span class="store">${esc(best.storeName)}</span>
        <span class="price">${esc(mainPrice(best.price))}</span>
        ${off > 0 ? `<span class="off">−${Math.round(off)}%</span>` : `<span class="store">原价</span>`}
      </span>
    `);
  }
  if (!items.length) {
    el.tickerTrack.innerHTML = `<span class="ticker-loading">暂无实时报价，稍后重试…</span>`;
    return;
  }
  const group = items.join("");
  el.tickerTrack.innerHTML = group + group;
}

function renderFeatured(entries) {
  if (!el.featuredGrid) return;
  const featured = (entries || []).filter((entry) => entry?.game);
  if (!featured.length) {
    el.featuredGrid.innerHTML = `<div class="fatal-card"><h3>今天还没有低价。</h3><p>上游数据源暂时不可用，稍后刷新页面再试。</p></div>`;
    return;
  }
  el.featuredGrid.innerHTML = featured
    .map((entry, index) => {
      const game = entry.game;
      const best = game.offers?.[0];
      if (!best) return "";
      const history = game.cheapestEver;
      const discount = game.stats?.maxDiscount || 0;
      const premium = history ? best.price / history.price - 1 : null;
      const active = game.gameID === state.selectedId;
      const historyText =
        premium === null
          ? "暂无史低数据"
          : premium <= 0.001
            ? "当前即史低"
            : premium < 0.05
              ? `距史低 ${Math.max(0, premium * 100).toFixed(1)}%`
              : `比史低高 ${Math.round(premium * 100)}%`;
      return `
        <button class="deal-card ${active ? "is-selected" : ""}" type="button" data-game-id="${esc(game.gameID)}" aria-label="比较 ${esc(game.title)}，最低 ${esc(mainPrice(best.price))}，共 ${game.stats.offerCount} 家商店">
          <span class="deal-media" data-cover-host>
            ${coverMarkup(game, "wide", `${game.title} 封面`)}
            <span class="cover-fallback">${esc(game.title)}</span>
            <span class="deal-discount">${discount > 0 ? `−${Math.round(discount)}%` : "原价"}</span>
            <span class="deal-store-count">${game.stats.offerCount} 家可比</span>
            <span class="deal-index">${String(index + 1).padStart(2, "0")}</span>
          </span>
          <span class="deal-body">
            <span>
              <span class="deal-title">${esc(game.title)}</span>
              <span class="deal-sub"><strong>${esc(mainPrice(best.price))}</strong><s>${esc(mainPrice(best.retailPrice))}</s><span>${esc(best.storeName)}</span></span>
            </span>
            <span class="deal-arrow">${ICONS.arrow}</span>
          </span>
          <span class="deal-foot">
            <span class="hot">${esc(historyText)}</span>
            <span>更新 ${esc(relativeAge(entry.fetchedAt))}</span>
          </span>
        </button>
      `;
    })
    .join("");
  wireImages(el.featuredGrid);
}

function updateFeaturedSelection() {
  $$(".deal-card", el.featuredGrid || document).forEach((card) => {
    card.classList.toggle("is-selected", card.dataset.gameId === state.selectedId);
  });
}

function updateUrl(gameId) {
  try {
    const url = new URL(window.location.href);
    url.searchParams.set("game", gameId);
    window.history.replaceState({ game: gameId }, "", url);
  } catch {
    // Navigation should never break the comparison.
  }
}

function resetCountdown(seconds = 30) {
  state.nextRefreshAt = Date.now() + seconds * 1000;
  tick();
}

function tick() {
  if (!el.syncCopy) return;
  const meta = state.meta;
  const stale = Boolean(meta?.source?.cache?.stale);
  const age = meta?.fetchedAt ? relativeAge(meta.fetchedAt) : "";

  if (state.loading) {
    el.syncCopy.textContent = "正在核对上游价格…";
    el.syncCountdown.textContent = "同步中";
    setSyncState("online");
    setLiveState("online", "同步中");
    return;
  }

  if (!meta) {
    el.syncCopy.textContent = "等待实时报价";
    el.syncCountdown.textContent = "30s 后核对";
    setSyncState("idle");
    setLiveState("connecting", "连接数据源");
    return;
  }

  if (stale) {
    el.syncCopy.textContent = `缓存报价 · 更新于 ${formatTime(meta.fetchedAt)}`;
    setSyncState("warn");
    setLiveState("warn", `缓存 · ${age}`);
  } else if (state.lastError) {
    el.syncCopy.textContent = "刷新失败，保留上次可用报价";
    setSyncState("warn");
    setLiveState("warn", `更新失败 · 上次 ${age}`);
    const retrySeconds = Math.max(0, Math.ceil((state.nextRefreshAt - Date.now()) / 1000));
    el.syncCountdown.textContent = retrySeconds <= 1 ? "即将重试" : `${retrySeconds}s 后重试`;
    return;
  } else {
    el.syncCopy.textContent = `报价更新于 ${formatTime(meta.fetchedAt)} · ${age}`;
    setSyncState("online");
    setLiveState("online", `在线 · ${age}`);
  }

  const seconds = Math.max(0, Math.ceil((state.nextRefreshAt - Date.now()) / 1000));
  el.syncCountdown.textContent = seconds <= 1 ? "即将核对" : `${seconds}s 后核对`;
}

function startTicker() {
  window.clearInterval(state.tickTimer);
  state.tickTimer = window.setInterval(tick, 1000);
}

function scheduleRefresh(delay = 30000) {
  window.clearTimeout(state.autoTimer);
  resetCountdown(delay / 1000);
  state.autoTimer = window.setTimeout(async () => {
    if (document.visibilityState === "hidden") {
      scheduleRefresh(5000);
      return;
    }
    if (!state.selectedId) {
      scheduleRefresh(30000);
      return;
    }
    if (state.loading) {
      scheduleRefresh(4000);
      return;
    }
    await loadGame(state.selectedId, { silent: true, auto: true });
    scheduleRefresh(state.lastError ? 15000 : 30000);
  }, delay);
}

function stopRefresh() {
  window.clearTimeout(state.autoTimer);
  state.autoTimer = null;
}

async function loadGame(id, { silent = false, force = false, initial = false, auto = false } = {}) {
  if (!id) return;
  const seq = ++state.requestSeq;
  state.loadAbort?.abort();
  const controller = new AbortController();
  state.loadAbort = controller;
  state.loading = true;
  setBusy(true);
  if (!silent) tick();

  try {
    const query = force ? "?refresh=1" : "";
    const data = await fetchJson(`/api/game/${encodeURIComponent(id)}${query}`, {
      signal: controller.signal,
    });
    if (seq !== state.requestSeq) return;
    applySelection(data, { initial, syncUrl: !auto || id === state.selectedId });
    state.lastError = null;
    scheduleRefresh(30000);
    if (!silent && !initial) {
      showToast(`已核对 ${esc(data.game.title)}，当前最低 <b>${esc(mainPrice(data.game.stats.bestPrice))}</b>。`, "good");
    }
  } catch (error) {
    if (seq !== state.requestSeq) return;
    state.lastError = error;
    console.error("LOWPOINT loadGame", error);
    const staleMeta = state.meta;
    if (!staleMeta) {
      renderStartupError(el.gameCard, "这一款暂时没拿到报价", error.message);
      renderStartupError(el.offersCard, "上游数据源没有响应", "请稍后刷新，或检查本地服务的网络访问。");
      setLiveState("offline", "连接失败");
      setSyncState("offline");
      el.syncCopy.textContent = "实时数据连接失败";
      el.syncCountdown.textContent = "自动重试中";
    } else {
      setLiveState("warn", `更新失败 · 上次 ${relativeAge(staleMeta.fetchedAt)}`);
      setSyncState("warn");
      el.syncCopy.textContent = "刷新失败，保留上次可用报价";
      el.syncCountdown.textContent = "15s 后重试";
      if (!silent) showToast(`刷新失败：${esc(error.message)}。正在保留上次报价并自动重试。`, "warn", 5200);
    }
    scheduleRefresh(15000);
  } finally {
    if (seq === state.requestSeq) {
      state.loading = false;
      state.loadAbort = null;
      setBusy(false);
      tick();
    }
  }
}

function renderStartupError(container, title, message) {
  if (!container) return;
  container.innerHTML = `
    <div class="fatal-card">
      <h3>${esc(title)}</h3>
      <p>${esc(message)}。价格源暂时不可用，页面不会用旧数字冒充实时报价。</p>
      <button type="button" class="js-reload-page">重新连接数据源</button>
    </div>
  `;
}

function cancelInFlightLoad() {
  if (!state.loading) return;
  state.requestSeq += 1;
  state.loadAbort?.abort();
  state.loadAbort = null;
  state.loading = false;
  setBusy(false);
}

async function selectGameById(id, { scroll = true, initial = false } = {}) {
  const normalized = String(id || "");
  if (!/^\d+$/.test(normalized)) return;
  const currentSame = state.selectedId === normalized && state.game;
  if (currentSame) {
    if (scroll) scrollToCompare();
    return;
  }

  const featured = selectedEntryFromBootstrap(normalized);
  if (featured) {
    cancelInFlightLoad();
    applySelection(featured, { initial });
    scheduleRefresh(30000);
    startTicker();
    if (scroll) scrollToCompare();
    return;
  }

  if (scroll) scrollToCompare();
  await loadGame(normalized, { initial, force: true });
}

function scrollToCompare() {
  const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  el.compare?.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
}

async function runSearch(query, { autoSelect = false } = {}) {
  const q = String(query || "").trim();
  if (q.length < 2) {
    showSearchMessage("再输入一个字符", "搜索至少需要 2 个字符，试试游戏英文名。");
    return [];
  }

  state.searchQuery = q;
  state.searchActiveIndex = -1;
  state.searchAbort?.abort();
  state.searchAbort = new AbortController();
  const seq = ++state.searchSeq;
  showSearchLoading();
  try {
    const data = await fetchJson(`/api/search?q=${encodeURIComponent(q)}`, {
      signal: state.searchAbort.signal,
      timeoutMs: 15000,
    });
    if (seq !== state.searchSeq) return [];
    state.searchResults = Array.isArray(data.results) ? data.results : [];
    renderSearchResults(data);
    if (autoSelect && state.searchResults.length) {
      const first = state.searchResults[0];
      closeSearchPanel();
      await selectGameById(first.gameID, { scroll: true });
    }
    return state.searchResults;
  } catch (error) {
    if (error?.message?.includes("超时") && seq !== state.searchSeq) return [];
    if (seq !== state.searchSeq) return [];
    state.searchResults = [];
    showSearchMessage("搜索暂时不可用", error.message || "请稍后重试。");
    return [];
  }
}

function fitSearchPanel() {
  if (!el.searchPanel || el.searchPanel.hidden) return;
  const rect = el.searchPanel.getBoundingClientRect();
  const available = window.innerHeight - rect.top - 14;
  el.searchPanel.style.maxHeight = `${Math.max(190, Math.min(440, available))}px`;
}

function showSearchPanel() {
  if (!el.searchPanel) return;
  el.searchPanel.hidden = false;
  el.searchInput?.setAttribute("aria-expanded", "true");
  fitSearchPanel();
}

function closeSearchPanel() {
  if (!el.searchPanel) return;
  state.searchSeq += 1;
  state.searchAbort?.abort();
  state.searchAbort = null;
  el.searchPanel.hidden = true;
  el.searchInput?.setAttribute("aria-expanded", "false");
  state.searchActiveIndex = -1;
}

function showSearchLoading() {
  showSearchPanel();
  el.searchPanel.innerHTML = `<div class="search-loading"><span class="spinner"></span> 正在向 CheapShark 查询…</div>`;
}

function showSearchMessage(title, message) {
  showSearchPanel();
  el.searchPanel.innerHTML = `
    <div class="search-empty">
      <b>${esc(title)}</b><br>
      ${esc(message)}
    </div>
  `;
}

function renderSearchResults(data) {
  showSearchPanel();
  if (!data.results.length) {
    el.searchPanel.innerHTML = `
      <div class="search-empty">
        没有找到“${esc(data.query)}”。试试更短的英文名，或检查拼写。<br>
        搜索由 CheapShark 公共 API 提供，仅覆盖其收录的 PC 游戏。
      </div>
    `;
    return;
  }
  el.searchPanel.innerHTML = `
    <div class="search-panel-head">
      <span>搜索结果 · ${data.results.length}</span>
      <span>${esc(formatTime(data.fetchedAt))} / CheapShark</span>
    </div>
    ${data.results
      .map(
        (result, index) => `
          <button class="search-result" type="button" data-result-index="${index}" data-game-id="${esc(result.gameID)}" role="option" aria-selected="false">
            <span class="search-result-media" data-cover-host>
              ${imageMarkup(result.thumb, `${result.title} 封面`)}
            </span>
            <span>
              <span class="search-result-title">${esc(result.title)}</span>
              <span class="search-result-sub">${result.steamAppID ? "STEAM · " : ""}点击比较全部商店</span>
            </span>
            <span class="search-result-price">${result.cheapest != null ? esc(mainPrice(result.cheapest)) : "—"}</span>
            <span class="search-result-arrow">${ICONS.arrow}</span>
          </button>
        `,
      )
      .join("")}
  `;
  wireImages(el.searchPanel);
}

function setSearchActive(index) {
  if (!el.searchPanel) return;
  const results = $$(".search-result", el.searchPanel);
  if (!results.length) return;
  state.searchActiveIndex = (index + results.length) % results.length;
  results.forEach((button, i) => {
    const active = i === state.searchActiveIndex;
    button.classList.toggle("is-active", active);
    button.setAttribute("aria-selected", active ? "true" : "false");
    if (active) button.scrollIntoView({ block: "nearest" });
  });
}

async function handleSearchSubmit() {
  const query = el.searchInput?.value.trim() || "";
  if (!query) {
    el.searchInput?.focus();
    const count = state.boot?.stores?.count ?? 13;
    showToast(`输入游戏英文名，就能比较 ${count} 家商店的报价。`);
    return;
  }
  if (state.searchResults.length && state.searchQuery.toLowerCase() === query.toLowerCase()) {
    const index = state.searchActiveIndex >= 0 ? state.searchActiveIndex : 0;
    const result = state.searchResults[index];
    if (result) {
      closeSearchPanel();
      await selectGameById(result.gameID, { scroll: true });
      return;
    }
  }
  await runSearch(query, { autoSelect: true });
}

function openAudit() {
  if (!state.selectedId || !el.auditDialog) return;
  const seq = ++state.auditSeq;
  el.auditBody.innerHTML = `<div class="audit-loading"><span class="spinner"></span> 正在读取最近一次上游响应…</div>`;
  if (!el.auditDialog.open) el.auditDialog.showModal();
  (async () => {
    try {
      const data = await fetchJson(`/api/audit/game/${encodeURIComponent(state.selectedId)}`);
      if (seq !== state.auditSeq) return;
      renderAudit(data);
    } catch (error) {
      if (seq !== state.auditSeq) return;
      el.auditBody.innerHTML = `
        <div class="audit-error">
          <b>原始响应读取失败</b>
          <span>${esc(error.message)}</span>
          <span>你仍可以直接打开 <a href="${esc(`https://www.cheapshark.com/api/1.0/games?id=${state.selectedId}`)}" target="_blank" rel="noopener noreferrer">CheapShark API 地址</a> 核验。</span>
        </div>
      `;
    }
  })();
}

function renderAudit(data) {
  const source = data.source || {};
  const cache = data.cache || {};
  const raw = JSON.stringify(data.raw, null, 2);
  const cacheAge = Number.isFinite(cache.ageMs) ? `${Math.round(cache.ageMs / 1000)}s` : "—";
  const fetched = parseDate(source.fetchedAt);
  const stamp = cache.stale
    ? "STALE / 缓存"
    : cache.hit
      ? "CACHE HIT / 缓存命中"
      : "LIVE FETCH / 实时取回";
  const generated = parseDate(data.generatedAt);
  el.auditBody.innerHTML = `
    <div class="audit-game-line">
      <div>
        <h3>${esc(data.title)}</h3>
        <p>GAME ID ${esc(data.gameID)} · ${data.offers.length} 条报价 · 凭证生成于 ${esc(formatDate(generated))} ${esc(formatTime(generated))}</p>
      </div>
      <span class="audit-stamp ${cache.stale ? "is-stale" : ""}">${stamp}</span>
    </div>
    <dl class="audit-grid">
      <div><dt>PROVIDER</dt><dd>${esc(source.provider || "CheapShark")}</dd></div>
      <div><dt>HTTP</dt><dd>${esc(source.httpStatus || "—")}</dd></div>
      <div><dt>LATENCY</dt><dd>${esc(source.latencyMs ?? "—")} ms</dd></div>
      <div><dt>CACHE AGE</dt><dd>${esc(cacheAge)}</dd></div>
      <div><dt>FETCHED AT</dt><dd>${esc(fetched ? `${formatDate(fetched)} ${formatTime(fetched)}` : "—")}</dd></div>
      <div><dt>RESPONSE SIZE</dt><dd>${source.bytes ? `${esc(nf0.format(source.bytes))} B` : "—"}</dd></div>
      <div><dt>REQUEST</dt><dd><a class="audit-link" href="${esc(safeExternalUrl(source.requestUrl))}" target="_blank" rel="noopener noreferrer">${esc(source.requestUrl || "—")}</a></dd></div>
      <div><dt>STORE ROWS</dt><dd>${data.offers.length}</dd></div>
    </dl>
    <div class="audit-section-title">
      <h4>Rendered offers / 页面报价</h4>
      <span class="no-data">价格字段未改写</span>
    </div>
    <table class="audit-table">
      <thead><tr><th>商店</th><th>现价 USD</th><th>原价 USD</th><th>商店链接</th></tr></thead>
      <tbody>
        ${data.offers
          .map(
            (offer) => `
              <tr>
                <td>${esc(offer.store)}</td>
                <td>$${esc(nf2.format(offer.price))}</td>
                <td>$${esc(nf2.format(offer.retailPrice))}</td>
                <td><a href="${esc(safeExternalUrl(offer.storeUrl))}" target="_blank" rel="noopener noreferrer">打开 ↗</a></td>
              </tr>
            `,
          )
          .join("")}
      </tbody>
    </table>
    <div class="audit-actions">
      <button class="audit-btn" type="button" data-copy-url="${esc(source.requestUrl || "")}">复制 API 地址</button>
      <a class="audit-btn" href="${esc(safeExternalUrl(source.requestUrl))}" target="_blank" rel="noopener noreferrer">打开原始响应 ↗</a>
      <a class="audit-btn" href="https://apidocs.cheapshark.com/" target="_blank" rel="noopener noreferrer">CheapShark 文档 ↗</a>
    </div>
    <div class="audit-section-title">
      <h4>Raw JSON / 上游原始响应</h4>
      <span class="no-data">${esc(raw.length.toLocaleString("en-US"))} chars</span>
    </div>
    <pre class="audit-code">${esc(raw)}</pre>
    <p class="audit-note"><b>怎么核验：</b>复制上面的 API 地址，在浏览器打开即可看到同一份 JSON。页面上的现价直接取自每个 deal 的 <code>price</code> 字段；未做价格重写。商店落地页与结账页为最终成交依据。${data.notes?.length ? ` ${esc(data.notes.join(" "))}` : ""}</p>
  `;
}

async function copyToClipboard(text) {
  if (!text) return false;
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

function closeAudit() {
  if (el.auditDialog?.open) el.auditDialog.close();
}

function wireEvents() {
  el.currencyButtons.forEach((button) => {
    button.addEventListener("click", () => setCurrency(button.dataset.currency));
  });

  el.refreshBtn?.addEventListener("click", async () => {
    if (state.loading || !state.selectedId) return;
    await loadGame(state.selectedId, { force: true });
    scheduleRefresh(state.lastError ? 15000 : 30000);
  });

  el.searchForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSearchSubmit();
  });

  el.searchInput?.addEventListener("input", () => {
    const query = el.searchInput.value.trim();
    window.clearTimeout(state.searchTimer);
    if (!query) {
      state.searchResults = [];
      closeSearchPanel();
      return;
    }
    if (query.length < 2) {
      state.searchSeq += 1;
      state.searchAbort?.abort();
      showSearchMessage("再输入一个字符", "搜索至少需要 2 个字符。");
      return;
    }
    state.searchTimer = window.setTimeout(() => runSearch(query), 280);
  });

  el.searchInput?.addEventListener("focus", () => {
    if (state.searchResults.length || el.searchInput.value.trim().length >= 2) {
      showSearchPanel();
    }
  });

  el.searchInput?.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setSearchActive(state.searchActiveIndex + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setSearchActive(state.searchActiveIndex - 1);
    } else if (event.key === "Escape") {
      closeSearchPanel();
    }
  });

  el.searchPanel?.addEventListener("click", (event) => {
    const result = event.target.closest("[data-game-id]");
    if (!result) return;
    closeSearchPanel();
    selectGameById(result.dataset.gameId, { scroll: true });
  });

  $$("[data-quick-search]").forEach((button) => {
    button.addEventListener("click", () => {
      const query = button.dataset.quickSearch || "";
      if (!el.searchInput) return;
      el.searchInput.value = query;
      const featured = state.boot?.featured?.find((entry) =>
        entry.game.title.toLowerCase().includes(query.toLowerCase()),
      );
      if (featured) {
        closeSearchPanel();
        selectGameById(featured.game.gameID, { scroll: true });
      } else {
        runSearch(query, { autoSelect: true });
      }
    });
  });

  document.addEventListener("click", (event) => {
    if (!el.searchPanel || el.searchPanel.hidden) return;
    if (event.target.closest(".search-wrap")) return;
    closeSearchPanel();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "/" && !/input|textarea|select/i.test(document.activeElement?.tagName || "")) {
      event.preventDefault();
      el.searchInput?.focus();
      return;
    }
    if (event.key === "Escape" && el.auditDialog?.open) {
      closeAudit();
    }
  });

  el.featuredGrid?.addEventListener("click", (event) => {
    const card = event.target.closest("[data-game-id]");
    if (!card) return;
    selectGameById(card.dataset.gameId, { scroll: true });
  });

  document.addEventListener("click", (event) => {
    if (event.target.closest(".js-open-audit")) {
      event.preventDefault();
      openAudit();
    }
    if (event.target.closest(".js-refresh-now")) {
      event.preventDefault();
      if (!state.loading && state.selectedId) {
        loadGame(state.selectedId, { force: true }).then(() =>
          scheduleRefresh(state.lastError ? 15000 : 30000),
        );
      }
    }
    if (event.target.closest(".js-reload-page")) {
      window.location.reload();
    }
    if (event.target.closest(".js-retry-refresh")) {
      if (!state.loading && state.selectedId) {
        loadGame(state.selectedId, { force: true }).then(() =>
          scheduleRefresh(state.lastError ? 15000 : 30000),
        );
      }
    }
  });

  el.offersCard?.addEventListener("click", (event) => {
    const filter = event.target.closest("[data-filter]");
    if (filter) {
      state.onlyDiscount = filter.dataset.filter === "discount";
      renderOffers(state.meta);
    }
  });

  el.offersCard?.addEventListener("change", (event) => {
    if (event.target.matches("#offer-sort")) {
      state.sort = event.target.value;
      renderOffers(state.meta);
    }
  });

  el.auditClose?.addEventListener("click", closeAudit);
  el.auditDialog?.addEventListener("click", (event) => {
    if (event.target === el.auditDialog) closeAudit();
  });
  el.auditDialog?.addEventListener("close", () => {
    state.auditSeq += 1;
  });
  el.auditBody?.addEventListener("click", async (event) => {
    const copyButton = event.target.closest("[data-copy-url]");
    if (!copyButton) return;
    const ok = await copyToClipboard(copyButton.dataset.copyUrl || "");
    showToast(ok ? "API 地址已复制，可直接在浏览器核验。" : "复制失败，请手动选中 API 地址。", ok ? "good" : "warn");
  });

  el.fxMethodBtn?.addEventListener("click", () => {
    if (!Number.isFinite(state.fx?.rate)) {
      showToast("汇率接口暂不可用；商店美元报价不受影响。", "warn");
      return;
    }
    showToast(
      `1 USD = ¥${nf2.format(state.fx.rate)} · ${esc(state.fx.provider)} · ${esc(state.fx.quoteTime || "时间未知")} · 仅参考换算`,
      "info",
      5000,
    );
  });

  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (state.nextRefreshAt && Date.now() > state.nextRefreshAt && state.selectedId && !state.loading) {
      loadGame(state.selectedId, { silent: true }).then(() => scheduleRefresh(30000));
    }
  });

  window.addEventListener("popstate", () => {
    const id = new URL(window.location.href).searchParams.get("game");
    if (id && id !== state.selectedId) selectGameById(id, { scroll: false });
  });

  window.addEventListener("resize", fitSearchPanel);
}

async function refreshBootstrap({ silent = true } = {}) {
  try {
    const boot = await fetchJson("/api/bootstrap", { timeoutMs: 30000 });
    const previousFx = state.fx?.rate;
    state.boot = boot;
    state.fx = boot.fx;
    updateCurrencyButtons();
    renderFeatured(boot.featured);
    renderTicker(boot.featured);
    if (el.proofStores) el.proofStores.textContent = String(boot.stores?.count ?? boot.stores?.list?.length ?? "—");
    if (el.ledeStoreCount) el.ledeStoreCount.textContent = String(boot.stores?.count ?? "—");
    if (!state.game) {
      const id = new URL(window.location.href).searchParams.get("game") || boot.defaultGameID;
      await selectGameById(id, { scroll: false, initial: true });
    } else if (
      Number.isFinite(previousFx) &&
      Number.isFinite(boot.fx?.rate) &&
      Math.abs(previousFx - boot.fx.rate) > 0.00005
    ) {
      renderHero(state.meta);
      renderGameCard(state.meta);
      renderOffers(state.meta);
    }
    if (!silent) showToast("商店列表与今日低价已同步。", "good");
    return true;
  } catch (error) {
    console.error("LOWPOINT bootstrap refresh", error);
    if (!silent) showToast(`同步失败：${esc(error.message)}`, "warn");
    return false;
  }
}

async function init() {
  try {
    state.currency = localStorage.getItem("lowpoint-currency") === "CNY" ? "CNY" : "USD";
  } catch {
    state.currency = "USD";
  }

  updateCurrencyButtons();
  wireEvents();
  setLiveState("connecting", "连接数据源");
  startTicker();

  try {
    const boot = await fetchJson("/api/bootstrap", { timeoutMs: 45000 });
    state.boot = boot;
    state.fx = boot.fx;
    if (state.currency === "CNY" && !Number.isFinite(boot.fx?.rate)) state.currency = "USD";
    updateCurrencyButtons();
    if (el.proofStores) el.proofStores.textContent = String(boot.stores?.count ?? "—");
    if (el.ledeStoreCount) el.ledeStoreCount.textContent = String(boot.stores?.count ?? "—");

    const requested = new URL(window.location.href).searchParams.get("game");
    const id = requested || boot.defaultGameID;
    renderFeatured(boot.featured);
    renderTicker(boot.featured);

    const featured = selectedEntryFromBootstrap(id);
    if (featured) {
      applySelection(featured, { initial: true, syncUrl: false });
      scheduleRefresh(30000);
    } else {
      await selectGameById(id, { scroll: false, initial: true });
      if (!state.game) {
        const fallback =
          boot.featured.find((entry) => entry.game.gameID === boot.defaultGameID) || boot.featured[0];
        applySelection(fallback, { initial: true, syncUrl: false });
      }
      scheduleRefresh(30000);
    }

    el.body.classList.add("is-ready");
    state.bootstrapTimer = window.setInterval(() => {
      if (document.visibilityState === "visible") refreshBootstrap({ silent: true });
    }, 180000);
    startTicker();
  } catch (error) {
    console.error("LOWPOINT init", error);
    el.body.classList.add("is-ready");
    el.heroPoster.className = "hero-poster";
    el.heroPoster.innerHTML = `
      <div class="fatal-card" style="min-height:460px">
        <p class="eyebrow">DATA SOURCE OFFLINE</p>
        <h3 style="margin-top:12px">报价还没连上。</h3>
        <p>本地服务或上游数据源暂时不可用。页面不会用静态价格冒充实时报价，请重新连接。</p>
        <button type="button" class="js-reload-page">重新连接数据源</button>
      </div>
    `;
    renderStartupError(el.gameCard, "比价台暂时离线", error.message);
    renderStartupError(el.offersCard, "没有拿到任何报价", "请确认本地服务在运行，且可以访问 CheapShark。");
    el.featuredGrid.innerHTML = `<div class="fatal-card"><h3>今日低价待连接。</h3><p>上游数据源恢复后，这里会自动出现真实商店报价。</p><button type="button" class="js-reload-page">重新连接</button></div>`;
    el.tickerTrack.innerHTML = `<span class="ticker-loading">数据源离线 · 等待重连</span>`;
    setLiveState("offline", "连接失败");
    setSyncState("offline");
    el.syncCopy.textContent = "实时数据连接失败";
    el.syncCountdown.textContent = "点击刷新重试";
  }
}

init();
