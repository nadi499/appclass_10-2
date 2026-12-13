import { authService } from "./services/auth-service.js?v=4";
import { dataService } from "./services/data-service.js?v=3";
import { calculateTotalMinutes, generateItinerary, generateItineraryOptions, getCountySuggestions, getReplacementCandidates, TRANSITION_BUFFER_MINUTES } from "./domain/planner.js?v=14";
import { TAIWAN_AREAS, TAIWAN_COUNTIES } from "./domain/taiwan-areas.js";

const root = document.querySelector("#app");
const ENERGY_LABELS = { low: "低", medium: "中", high: "高" };
const CATEGORY_OPTIONS = ["景點", "咖啡廳", "散步", "美食", "公園", "書店", "茶館"];
const ICONS = {
  sparkle: '<path d="m12 3 1.6 5.4L19 10l-5.4 1.6L12 17l-1.6-5.4L5 10l5.4-1.6L12 3Z"/><path d="m19 15 .8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8L19 15Z"/>',
  compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2.3 4.7-4.7 2.3 2.3-4.7 4.7-2.3Z"/>',
  bookmark: '<path d="M6 4.8A1.8 1.8 0 0 1 7.8 3h8.4A1.8 1.8 0 0 1 18 4.8V21l-6-3.6L6 21V4.8Z"/>',
  map: '<path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3V6Z"/><path d="M9 3v15m6-12v15"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.3 1-1.5 2.6-1.6-.6a7.5 7.5 0 0 1-1.7 1l-.3 1.7h-3l-.3-1.7a7.5 7.5 0 0 1-1.7-1l-1.6.6-1.5-2.6 1.3-1a7.7 7.7 0 0 1 0-2l-1.3-1 1.5-2.6 1.6.6a7.5 7.5 0 0 1 1.7-1l.3-1.7h3l.3 1.7a7.5 7.5 0 0 1 1.7 1l1.6-.6 1.5 2.6-1.3 1a7.7 7.7 0 0 1-.1 1.9Z"/>',
  search: '<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 5 5"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  pin: '<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  arrow: '<path d="M5 12h14m-6-6 6 6-6 6"/>',
  external: '<path d="M14 4h6v6m0-6-9 9"/><path d="M18 13v5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h5"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  edit: '<path d="m4 16.5-.8 4.3 4.3-.8L20 7.5 16.5 4 4 16.5Z"/><path d="m14.8 5.7 3.5 3.5"/>',
  trash: '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3"/>',
  logout: '<path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9A7 7 0 0 1 18 6l2 6M4 12l2 6a7 7 0 0 0 12.4-3"/>',
  heart: '<path d="M20.8 8.8c0 5.5-8.8 11-8.8 11s-8.8-5.5-8.8-11A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z"/>',
  leaf: '<path d="M20 4c-8 0-14 2-14 9a6 6 0 0 0 6 6c7 0 8-7 8-15Z"/><path d="M4 21c3-5 7-8 12-10"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
};

const state = {
  user: null,
  loginError: "",
  dataError: "",
  route: "home",
  places: [],
  tags: [],
  customCategories: [],
  itineraries: [],
  editingPlaceId: null,
  coverImageDataUrl: "",
  currentDraft: null,
  itineraryOptions: [],
  planFormValues: null,
  activeItinerary: null,
  modal: null,
  toast: null,
  filters: { query: "", city: "", district: "", category: "", visited: "all" },
  mobileNavOpen: false,
};

const escapeHTML = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
const icon = (name, size = 18) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.sparkle}</svg>`;
const cityList = () => TAIWAN_COUNTIES;
const categoryOptions = () => [...CATEGORY_OPTIONS, ...state.customCategories];
const moodTags = () => state.tags.filter((tag) => tag.tagType === "mood");
const tagName = (id) => state.tags.find((tag) => tag.id === id)?.name || "已移除標籤";
const durationText = (minutes = 0) => {
  const value = Number(minutes) || 0;
  const hours = Math.floor(value / 60);
  const remainder = value % 60;
  if (!hours) return `${remainder} 分鐘`;
  return remainder ? `${hours} 小時 ${remainder} 分` : `${hours} 小時`;
};
const dateText = (iso) => iso ? new Intl.DateTimeFormat("zh-TW", { month: "short", day: "numeric" }).format(new Date(iso)) : "最近更新";
const toTimeInput = (minutes) => String(minutes || 60);

function avatar(user) {
  const initial = escapeHTML((user?.displayName || "使").trim().slice(0, 1));
  return `<span class="avatar" aria-hidden="true">${initial}</span>`;
}

function showToast(message, type = "success") {
  state.toast = { message, type };
  render();
  window.clearTimeout(showToast.timeout);
  showToast.timeout = window.setTimeout(() => { state.toast = null; render(); }, 3000);
}

async function refreshData() {
  if (!state.user) return;
  [state.places, state.tags, state.customCategories, state.itineraries] = await Promise.all([
    dataService.listPlaces(), dataService.listTags(), dataService.listCategories(), dataService.listItineraries(),
  ]);
}

function pageTitle() {
  if (state.route === "places") return ["我的收藏夾", "把喜歡的地方收好，想出門時就找得到。"];
  if (state.route === "place-form") return [state.editingPlaceId ? "編輯地點" : "新增地點", "整理一個地點，讓下次出門更簡單。"];
  if (state.route === "plan") return ["規劃行程", "選好今天的條件，從收藏中排出行程草稿。"];
  if (state.route === "results") return ["行程草稿", "調整每一站，直到它符合你今天的步調。"];
  if (state.route === "saved") return ["已存行程", "把喜歡的安排留下來，下次再打開。"];
  if (state.route === "itinerary-detail") return ["行程內容", "這份行程保留儲存當下的地點資料。"];
  if (state.route === "settings") return ["個人設定", "管理心情與地點類別。"];
  return ["今天想去哪裡？", "從你的口袋清單裡，挑一段剛剛好的出走。"];
}

function navButton(route, label, iconName) {
  return `<button class="nav-item ${state.route === route || (route === "home" && ["results", "itinerary-detail"].includes(state.route)) ? "is-active" : ""}" data-action="navigate" data-route="${route}">${icon(iconName)}<span>${label}</span></button>`;
}

function renderLogin() {
  const status = authService.getProviderStatus();
  const modeLabel = status.google === "demo"
    ? "Google 登入尚未設定，會使用本機示範帳號。"
    : "Google 登入使用 Firebase Authentication，地點與行程資料儲存在 Firestore。";
  root.innerHTML = `
    <main class="login-shell">
      <section class="login-story">
        <div class="brand brand-light"><span class="brand-mark">${icon("sparkle", 21)}</span><span>說走就走</span></div>
        <div class="login-copy">
          <p class="eyebrow">A LITTLE ESCAPE, YOUR WAY</p>
          <h1>把今天的空檔，<br />變成一場小出走。</h1>
          <p class="login-lede">收藏你喜歡的地方，讓每一次出門都更輕鬆。</p>
        </div>
        <div class="login-art" aria-hidden="true"><div class="sun"></div><div class="hill hill-one"></div><div class="hill hill-two"></div><div class="stone"></div></div>
        <p class="login-footnote">私人收藏 · 彈性安排 · 由你決定方向</p>
      </section>
      <section class="login-panel">
        <div class="login-card">
          <span class="login-kicker">YOUR PERSONAL COLLECTION</span>
          <h2>先為自己留一個空間。</h2>
          <p>登入後整理地點、設定今天的心情與時間，再讓收藏陪你出發。</p>
          <div class="login-providers"><button class="provider-button provider-google" data-action="sign-in" data-provider="google"><span>使用google 登入</span>${status.google === "demo" ? `<span class="demo-tag">示範</span>` : ""}</button></div>
          <div class="demo-note"><span class="demo-dot"></span><span>${escapeHTML(modeLabel)}</span></div>
          ${state.loginError ? `<div class="login-error" role="alert">${icon("close", 15)} ${escapeHTML(state.loginError)}</div>` : ""}
          <div class="login-privacy">${icon("heart", 15)} ${status.google === "demo" ? "示範資料只保存在這個瀏覽器。" : "使用 Google 帳號登入後，地點與行程會儲存在 Firestore。"}</div>
        </div>
        <div class="login-bottom">說走就走 <span>·</span> 慢一點也沒關係</div>
      </section>
    </main>`;
}

function renderShell() {
  const [title, subtitle] = pageTitle();
  root.innerHTML = `
    <div class="app-shell ${state.mobileNavOpen ? "nav-open" : ""}">
      <aside class="sidebar">
        <div class="sidebar-brand"><span class="brand-mark">${icon("sparkle", 20)}</span><div><strong>說走就走</strong><small>PERSONAL TRIP PLANNER</small></div><button class="mobile-close" data-action="close-nav" aria-label="關閉選單">${icon("close")}</button></div>
        <div class="side-label">個人空間</div>
        <nav class="main-nav" aria-label="主要導覽">${navButton("home", "規劃行程", "compass")}${navButton("saved", "已存行程", "map")}${navButton("places", "我的收藏夾", "bookmark")}${navButton("settings", "設定", "settings")}</nav>
        <div class="sidebar-note"><div class="note-title">${icon("leaf", 17)} 把行程留點空白</div><p>交通時間由你安排，讓每一站都保有彈性。</p></div>
        <button class="profile-chip" data-action="navigate" data-route="settings">${avatar(state.user)}<span><strong>${escapeHTML(state.user?.displayName || "示範使用者")} 的口袋清單</strong><small>個人方案</small></span>${icon("settings", 16)}</button>
      </aside>
      <div class="mobile-scrim" data-action="close-nav"></div>
      <main class="main-area">
        <header class="topbar"><button class="mobile-menu" data-action="open-nav" aria-label="開啟選單">${icon("menu")}</button><div class="breadcrumbs">工作區 <span>/</span> <strong>${escapeHTML(title)}</strong></div><div class="topbar-user">${avatar(state.user)}<span>${escapeHTML(state.user?.displayName || "示範使用者")}</span></div></header>
        <section class="page-content"><div class="page-heading"><div><p class="eyebrow">${state.route === "home" ? "A LITTLE ESCAPE, YOUR WAY" : "YOUR PERSONAL COLLECTION"}</p><h1>${escapeHTML(title)}</h1><p>${escapeHTML(subtitle)}</p></div>${pageHeaderAction()}</div>${renderPage()}</section>
        <footer class="page-footer"><span>說走就走</span><span>依自己的時間與步調，慢慢安排。</span></footer>
      </main>
      ${renderModal()}
      ${state.toast ? `<div class="toast toast-${state.toast.type}" role="status">${icon(state.toast.type === "error" ? "close" : "check", 16)}${escapeHTML(state.toast.message)}</div>` : ""}
    </div>`;
}

function renderDataLoadError() {
  root.innerHTML = `
    <main class="login-shell">
      <section class="login-story">
        <div class="brand brand-light"><span class="brand-mark">${icon("sparkle", 21)}</span><span>說走就走</span></div>
        <div class="login-copy"><p class="eyebrow">YOUR PERSONAL COLLECTION</p><h1>登入成功，<br />資料還在路上。</h1><p class="login-lede">Google 帳號已登入。請檢查網路後重試資料連線。</p></div>
        <div class="login-art" aria-hidden="true"><div class="sun"></div><div class="hill hill-one"></div><div class="hill hill-two"></div><div class="stone"></div></div>
        <p class="login-footnote">你的登入狀態已保留</p>
      </section>
      <section class="login-panel"><div class="login-card"><span class="login-kicker">DATA CONNECTION</span><h2>無法載入雲端資料</h2><p>目前已登入 ${escapeHTML(state.user?.displayName || "Google 帳號")}，但收藏或行程資料暫時無法讀取。</p><div class="login-error" role="alert">${icon("close", 15)} ${escapeHTML(state.dataError)}</div><div class="login-providers"><button class="button button-dark" data-action="retry-data">重新連線</button><button class="button button-outline" data-action="logout">登出 Google 帳號</button></div></div></section>
    </main>`;
}

async function loadUserData() {
  await dataService.setUser(state.user);
  await refreshData();
  state.dataError = "";
}

function pageHeaderAction() {
  if (state.route === "places") return `<button class="button button-dark" data-action="new-place">${icon("plus")} 新增地點</button>`;
  if (state.route === "saved") return `<button class="button button-dark" data-action="navigate" data-route="plan">${icon("plus")} 新增行程</button>`;
  if (state.route === "itinerary-detail") return `<button class="button button-outline" data-action="navigate" data-route="saved">${icon("arrow")} 返回行程</button>`;
  return "";
}

function renderPage() {
  switch (state.route) {
    case "places": return renderPlacesPage();
    case "place-form": return renderPlaceForm();
    case "plan": return renderPlanPage();
    case "results": return renderResultsPage(state.currentDraft, false);
    case "saved": return renderSavedPage();
    case "itinerary-detail": return renderResultsPage(state.activeItinerary, true);
    case "settings": return renderSettingsPage();
    default: return renderHomePage();
  }
}

function renderHomePage() {
  const recentPlaces = [...state.places].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3);
  const latest = [...state.itineraries].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt))[0];
  return `
    <section class="hero-card"><div class="hero-content"><span class="hero-label">${icon("sparkle", 15)} 留一點時間給自己</span><h2>沒有完美計畫?<br />還是可以來一趟旅行!</h2><p>選好城市、時間與心情，剩下的交給你的收藏。</p><button class="button button-cream" data-action="navigate" data-route="plan">開始規劃 ${icon("arrow", 16)}</button></div><div class="hero-landscape" aria-hidden="true"><div class="hero-sun"></div><div class="hero-dune dune-back"></div><div class="hero-dune dune-front"></div><div class="hero-arch"></div></div></section>
    <section class="section-block"><div class="section-heading"><div><p class="eyebrow">YOUR PERSONAL COLLECTION</p><h2>你的口袋清單</h2></div><button class="text-button" data-action="navigate" data-route="places">查看全部地點 ${icon("arrow", 15)}</button></div>${recentPlaces.length ? `<div class="place-grid">${recentPlaces.map(renderPlaceCard).join("")}</div>` : renderEmpty("還沒有收藏地點", "先存下一個喜歡的地方，規劃時就能用上。", "新增地點", "new-place")}</section>
    <section class="section-block home-bottom"><div class="section-heading"><div><p class="eyebrow">YOUR SAVED PLANS</p><h2>最近保存的行程</h2></div><button class="text-button" data-action="navigate" data-route="saved">查看全部 ${icon("arrow", 15)}</button></div>${latest ? renderItineraryCard(latest) : renderEmpty("還沒有保存行程", "完成一次規劃後，可以把草稿留下來。", "開始規劃", "navigate-plan")}</section>`;
}

function renderPlaceCard(place) {
  const tagIds = place.moodTagIds || [];
  return `<article class="place-card"><div class="place-art art-${escapeHTML(place.category || "other").replace(/[^\u4e00-\u9fa5a-zA-Z]/g, "")} ${place.coverImage ? "has-cover-image" : ""}">${place.coverImage ? `<img class="place-cover-image" src="${escapeHTML(place.coverImage)}" alt="" loading="lazy" />` : `<span class="art-sun"></span><span class="art-shape shape-a"></span><span class="art-shape shape-b"></span><span class="art-shape shape-c"></span>`}<span class="category-pill">${escapeHTML(place.category || "地點")}</span></div><div class="place-card-body"><div class="place-title-row"><h3>${escapeHTML(place.name)}</h3><button class="icon-button small ${place.visited ? "is-liked" : ""}" data-action="toggle-visited" data-id="${escapeHTML(place.id)}" aria-label="${place.visited ? "取消造訪" : "標記造訪"}">${icon(place.visited ? "check" : "heart", 17)}</button></div><p class="place-location">${icon("pin", 13)} ${escapeHTML(place.city)}${place.district ? ` · ${escapeHTML(place.district)}` : ""}</p><div class="place-meta">${icon("clock", 13)} 約 ${durationText(place.estimatedDurationMinutes || 60)} <span>·</span><span class="energy-dot energy-${escapeHTML(place.energyLevel || "medium")}"></span>${ENERGY_LABELS[place.energyLevel] || "中"}體力</div><div class="tag-list">${tagIds.slice(0, 3).map((id) => `<span class="tag-chip">${escapeHTML(tagName(id))}</span>`).join("")}</div><div class="place-actions"><button class="button button-soft button-small" data-action="edit-place" data-id="${escapeHTML(place.id)}">${icon("edit", 14)} 編輯</button>${place.url ? `<a class="icon-button link-button" href="${escapeHTML(place.url)}" target="_blank" rel="noopener noreferrer" aria-label="開啟地點連結">${icon("external", 16)}</a>` : ""}</div></div></article>`;
}

function renderPlacesPage() {
  const districts = state.filters.city ? (TAIWAN_AREAS[state.filters.city] || []) : [];
  return `<div id="places-view"><div class="filter-toolbar"><label class="search-field">${icon("search", 17)}<input id="place-search" type="search" placeholder="搜尋地點名稱" value="${escapeHTML(state.filters.query)}" aria-label="搜尋地點名稱" /></label><select id="filter-city" class="select-control" aria-label="縣市"><option value="">縣市</option>${cityList().map((city) => `<option value="${escapeHTML(city)}" ${state.filters.city === city ? "selected" : ""}>${escapeHTML(city)}</option>`).join("")}</select><select id="filter-district" class="select-control" aria-label="行政區" ${state.filters.city ? "" : "disabled"}><option value="">${state.filters.city ? "所有區域" : "先選縣市"}</option>${districts.map((district) => `<option value="${escapeHTML(district)}" ${state.filters.district === district ? "selected" : ""}>${escapeHTML(district)}</option>`).join("")}</select><select id="filter-category" class="select-control" aria-label="地點類別"><option value="">地點類別</option>${categoryOptions().map((category) => `<option value="${escapeHTML(category)}" ${state.filters.category === category ? "selected" : ""}>${escapeHTML(category)}</option>`).join("")}</select><select id="filter-visited" class="select-control" aria-label="造訪狀態"><option value="all" ${state.filters.visited === "all" ? "selected" : ""}>造訪狀態</option><option value="not-visited" ${state.filters.visited === "not-visited" ? "selected" : ""}>未造訪</option><option value="visited" ${state.filters.visited === "visited" ? "selected" : ""}>已造訪</option></select></div><div id="places-results">${renderPlacesResults()}</div></div>`;
}

function renderPlacesResults() {
  const filtered = state.places.filter((place) => {
    const query = state.filters.query.trim().toLocaleLowerCase();
    if (query && !place.name.toLocaleLowerCase().includes(query)) return false;
    if (state.filters.city && place.city !== state.filters.city) return false;
    if (state.filters.district && place.district !== state.filters.district) return false;
    if (state.filters.category && place.category !== state.filters.category) return false;
    if (state.filters.visited === "visited" && !place.visited) return false;
    if (state.filters.visited === "not-visited" && place.visited) return false;
    return true;
  });
  return `<div class="list-summary"><span>找到 <strong>${filtered.length}</strong> 個地點</span><span>可依地點名稱、縣市、區域、類型與造訪狀態篩選</span></div>${filtered.length ? `<div class="place-grid">${filtered.map(renderPlaceCard).join("")}</div>` : renderEmpty(state.places.length ? "沒有符合條件的地點" : "還沒有收藏地點", state.places.length ? "試試其他關鍵字或放寬篩選條件。" : "新增第一個喜歡的地方，開始建立口袋清單。", state.places.length ? "清除篩選" : "新增地點", state.places.length ? "clear-filters" : "new-place")}`;
}

function renderMoodChoices(selected = []) {
  return moodTags().map((tag) => `<label class="choice-chip ${selected.includes(tag.id) ? "is-selected" : ""}"><input type="checkbox" name="moodTagIds" value="${escapeHTML(tag.id)}" ${selected.includes(tag.id) ? "checked" : ""} /><span>${escapeHTML(tag.name)}</span></label>`).join("");
}

function renderPlaceForm() {
  const place = state.places.find((item) => item.id === state.editingPlaceId) || {
    name: "", city: "台北市", district: "", category: "景點", moodTagIds: [], energyLevel: "medium", visited: false, estimatedDurationMinutes: null, openingHoursText: "", description: "", url: "", coverImage: "",
  };
  const stayMinutes = Number(place.estimatedDurationMinutes) || 0;
  const stayHours = stayMinutes ? Math.floor(stayMinutes / 60) : "";
  const stayMinutePart = stayMinutes ? stayMinutes % 60 : "";
  return `<form id="place-form" class="form-card">
    <div class="form-intro"><span class="form-icon">${icon("pin", 20)}</span><div><h2>${state.editingPlaceId ? "更新這個地點" : "新增一個喜歡的地方"}</h2><p>基本資訊必填，其餘細節之後也能補上。</p></div></div>
    <div class="form-grid">
      <label class="field"><span>地點名稱 <b>*</b></span><input name="name" required maxlength="80" placeholder="例如：大稻埕碼頭" value="${escapeHTML(place.name)}" /></label>
      <label class="field"><span>城市 <b>*</b></span><input name="city" required maxlength="40" placeholder="例如：台北市" list="city-options" value="${escapeHTML(place.city)}" /><datalist id="city-options">${cityList().map((city) => `<option value="${escapeHTML(city)}"></option>`).join("")}</datalist></label>
      <label class="field"><span>區域</span><input name="district" maxlength="40" placeholder="例如：大同區" value="${escapeHTML(place.district || "")}" /></label>
      <div class="field"><span>類型 <b>*</b></span><div class="category-field-control"><select name="category" id="place-category" required data-last-value="${escapeHTML(place.category || CATEGORY_OPTIONS[0])}">${categoryOptions().map((category) => `<option value="${escapeHTML(category)}" ${place.category === category ? "selected" : ""}>${escapeHTML(category)}</option>`).join("")}</select><button class="button button-outline button-small" type="button" data-action="show-place-category">${icon("plus", 14)} 新增類型</button></div><div id="category-create-row" class="category-create-row" hidden><input id="place-new-category" maxlength="24" placeholder="輸入新的地點類型" aria-label="新的地點類型" /><button class="button button-dark button-small" type="button" data-action="add-place-category">新增</button></div><small id="category-create-feedback" class="category-create-feedback" aria-live="polite"></small></div>
      <fieldset class="field field-full cover-image-field"><legend>封面圖片 <small>選填</small></legend><div class="cover-image-editor"><div id="place-cover-preview" class="cover-preview">${state.coverImageDataUrl ? `<img src="${escapeHTML(state.coverImageDataUrl)}" alt="封面圖片預覽" />` : `<span>尚未上傳封面圖片</span>`}</div><div class="cover-upload-controls"><input id="place-cover-file" name="coverImageFile" type="file" accept="image/jpeg,image/png,image/webp" aria-label="上傳地點封面圖片" /><small>支援 JPG、PNG、WEBP；圖片會自動縮小並儲存在這個瀏覽器。</small><button class="button button-outline button-small" type="button" data-action="remove-cover-image" ${state.coverImageDataUrl ? "" : "hidden"}>移除圖片</button><small id="cover-image-feedback" aria-live="polite"></small></div></div></fieldset>
      <fieldset class="field field-full"><legend>心情標籤 <small>可複選</small></legend><div id="mood-choice-row" class="choice-row">${renderMoodChoices(place.moodTagIds || [])}</div><button class="button button-outline button-small mood-add-trigger" type="button" data-action="show-place-mood">${icon("plus", 14)} 新增心情</button><div id="mood-create-row" class="category-create-row" hidden><input id="place-new-mood" maxlength="24" placeholder="輸入新的心情標籤" aria-label="新的心情標籤" /><button class="button button-dark button-small" type="button" data-action="add-place-mood">新增</button></div><small id="mood-create-feedback" class="category-create-feedback" aria-live="polite"></small></fieldset>
      <fieldset class="field field-full"><legend>體力需求 <b>*</b></legend><div class="segmented-control">${["low", "medium", "high"].map((energy) => `<label class="segment ${place.energyLevel === energy ? "is-selected" : ""}"><input type="radio" name="energyLevel" value="${energy}" ${place.energyLevel === energy ? "checked" : ""} required /><span class="energy-dot energy-${energy}"></span>${ENERGY_LABELS[energy]}</label>`).join("")}</div></fieldset>
      <fieldset class="field"><legend>預估停留時間 <b>*</b></legend><div class="time-input-pair"><div class="input-suffix"><input name="estimatedHours" type="number" min="0" max="24" step="1" placeholder="0" inputmode="numeric" aria-label="預估停留小時" value="${stayHours}" /><span>小時</span></div><div class="input-suffix"><input name="estimatedMinutePart" type="number" min="0" max="59" step="1" placeholder="0" inputmode="numeric" aria-label="預估停留分鐘" value="${stayMinutePart}" /><span>分鐘</span></div></div><small>自行輸入小時與分鐘，合計需為 1 分鐘至 24 小時。</small></fieldset>
      <label class="field"><span>營業時間</span><input name="openingHoursText" maxlength="120" placeholder="例如：週二至週日 11:00–19:00" value="${escapeHTML(place.openingHoursText || "")}" /><small>只顯示你填寫的資訊，不會自動判斷營業中。</small></label>
      <label class="field field-full"><span>地點連結</span><input name="url" type="url" maxlength="500" placeholder="https://..." value="${escapeHTML(place.url || "")}" /><small>僅接受 http:// 或 https:// 網址。</small></label>
      <label class="field field-full"><span>描述</span><textarea name="description" rows="3" maxlength="500" placeholder="記下喜歡這裡的原因或想做的事">${escapeHTML(place.description || "")}</textarea></label>
      ${state.editingPlaceId ? `<label class="field field-full visit-toggle"><input type="checkbox" name="visited" ${place.visited ? "checked" : ""} /><span><strong>已造訪</strong><small>規劃時可選擇排除已造訪地點。</small></span></label>` : ""}
    </div>
    <div class="form-actions">${state.editingPlaceId ? `<button class="button button-danger-ghost" type="button" data-action="delete-place" data-id="${escapeHTML(place.id)}">${icon("trash", 15)} 刪除地點</button>` : ""}<span class="form-action-spacer"></span><button class="button button-outline" type="button" data-action="navigate" data-route="places">取消</button><button class="button button-dark" type="submit">${icon("check")} 儲存地點</button></div>
  </form>`;
}

function renderEnergyChoices(selected = "medium") {
  return `<div class="segmented-control energy-segments">${["low", "medium", "high"].map((energy) => `<label class="segment ${selected === energy ? "is-selected" : ""}"><input type="radio" name="maxEnergyLevel" value="${energy}" ${selected === energy ? "checked" : ""} /><span class="energy-dot energy-${energy}"></span>${ENERGY_LABELS[energy]}</label>`).join("")}</div>`;
}

function renderPlanPage() {
  const cities = cityList();
  const defaultCity = cities.includes("台北市") ? "台北市" : (cities[0] || "");
  const saved = state.planFormValues || {};
  const selectedCity = cities.includes(saved.city) ? saved.city : defaultCity;
  const selectedDistrict = saved.district || "";
  const districts = TAIWAN_AREAS[selectedCity] || [];
  const selectedMoods = saved.selectedMoodTagIds || [];
  const selectedEnergy = saved.maxEnergyLevel || "medium";
  const excludeVisited = saved.excludeVisited ?? true;
  return `<form id="plan-form" class="form-card plan-form">
    <div class="form-intro"><span class="form-icon">${icon("compass", 20)}</span><div><h2>今天想怎麼安排？</h2><p>只從你的收藏中挑選；交通時間由你自行安排。</p></div></div>
    ${state.places.length ? `<div class="form-grid">
      <label class="field"><span>縣市 <b>*</b></span><select name="city" id="plan-city" required>${cities.map((city) => `<option value="${escapeHTML(city)}" ${city === selectedCity ? "selected" : ""}>${escapeHTML(city)}</option>`).join("")}</select></label>
      <label class="field"><span>區域 <small>選填</small></span><select name="district" id="plan-district"><option value="">不限區域</option>${districts.map((district) => `<option value="${escapeHTML(district)}" ${district === selectedDistrict ? "selected" : ""}>${escapeHTML(district)}</option>`).join("")}</select></label>
      <fieldset class="field field-full"><legend>可用時間 <b>*</b></legend><div class="time-input-pair"><div class="input-suffix"><input name="availableHours" type="number" min="0" max="24" step="1" placeholder="0" inputmode="numeric" aria-label="可用小時" value="${escapeHTML(saved.availableHours || "")}" /><span>小時</span></div><div class="input-suffix"><input name="availableMinutePart" type="number" min="0" max="59" step="1" placeholder="0" inputmode="numeric" aria-label="可用分鐘" value="${escapeHTML(saved.availableMinutePart || "")}" /><span>分鐘</span></div></div><small>自行輸入小時與分鐘，至少輸入一個大於 0 的值。</small></fieldset>
      <fieldset class="field field-full"><legend>此刻心情 <small>可複選；優先推薦符合的地點</small></legend><div class="choice-row mood-choices">${renderMoodChoices(selectedMoods)}</div></fieldset>
      <fieldset class="field field-full"><legend>可接受的體力</legend>${renderEnergyChoices(selectedEnergy)}<small>行程不會自動安排超過此設定的地點；較耗體力的地點會列在下方參考。</small></fieldset>
      <label class="field field-full visit-toggle"><input type="checkbox" name="excludeVisited" ${excludeVisited ? "checked" : ""} /><span><strong>排除已造訪過的地點</strong><small>取消勾選後會納入已造訪地點。</small></span></label>
    </div><div class="plan-submit"><p>${icon("clock", 16)} 只估算停留時間與站間緩衝，不估交通時間。</p><button class="button button-dark button-large" type="submit">${icon("sparkle")} 幫我排一趟</button></div>` : renderEmpty("先收藏幾個地點", "建立個人地點清單後，就能依條件產生行程草稿。", "新增地點", "new-place")}
  </form>`;
}

function renderResultsPage(itinerary, isSaved) {
  if (!itinerary) return renderEmpty("還沒有行程草稿", "選擇時間與心情，從你的收藏開始安排。", "開始規劃", "navigate-plan");
  const items = itinerary.items || [];
  const totalStay = items.reduce((sum, item) => sum + (Number(item.plannedDurationMinutes) || 60), 0);
  const optionPicker = isSaved ? "" : renderItineraryOptionPicker(itinerary);
  const recommendations = !isSaved
    ? renderSameCitySuggestions(itinerary)
    : "";
  const displayTitle = !isSaved && itinerary.optionTitle ? itinerary.optionTitle : (itinerary.title || "行程草稿");
  return `${optionPicker}<div class="itinerary-summary"><div><span class="summary-label">${isSaved ? "SAVED PLAN" : "YOUR DRAFT"}</span><h2>${escapeHTML(displayTitle)}</h2><p>${icon("pin", 14)} ${escapeHTML(itinerary.city)}${itinerary.district ? ` · ${escapeHTML(itinerary.district)}` : ""}<span class="summary-sep">·</span>${items.length} 個地點</p></div><div class="summary-time"><strong>${durationText(itinerary.estimatedTotalMinutes || calculateTotalMinutes(items))}</strong><span>預估總時間</span></div></div><div class="time-disclaimer">${icon("clock", 15)} 停留約 ${durationText(totalStay)}，站間緩衝 ${items.length > 1 ? durationText((items.length - 1) * TRANSITION_BUFFER_MINUTES) : "0 分鐘"}；未包含交通時間。營業資訊為手動填寫，不代表目前營業中。</div>${items.length ? `<div class="itinerary-stops">${items.map((item, index) => renderStop(item, index, items.length, isSaved)).join("")}</div>` : renderEmpty("目前沒有完全符合設定的地點", "下方會列出同縣市地點，並標示需要調整的時間、體力、心情或區域。", "回我的收藏夾", "navigate-places")}${recommendations}<div class="itinerary-footer-actions">${isSaved ? `<button class="button button-outline" data-action="navigate" data-route="saved">${icon("arrow")} 返回已存行程</button><button class="button button-dark" data-action="save-existing">${icon("check")} 儲存修改</button>` : `<button class="button button-outline" data-action="navigate" data-route="plan">重新設定條件</button><button class="button button-dark" data-action="open-save-modal" ${items.length ? "" : "disabled"}>${icon("bookmark")} 保存這份行程</button>`}</div>`;
}

function renderItineraryOptionPicker(selected) {
  if (state.itineraryOptions.length < 2) return "";
  return `<section class="plan-option-picker"><div class="option-picker-heading"><div><p class="eyebrow">CHOOSE A PLAN</p><h2>選一個行程方案</h2><p>切換方案看看不同安排，再保存喜歡的版本。</p></div></div><div class="plan-option-grid">${state.itineraryOptions.map((option) => `<button class="plan-option-card ${option.optionId === selected.optionId ? "is-selected" : ""}" type="button" data-action="select-plan-option" data-option="${escapeHTML(option.optionId)}" aria-pressed="${option.optionId === selected.optionId}"><strong>${escapeHTML(option.optionTitle)}</strong><span>${escapeHTML(option.optionDescription)}</span><small>${option.items.length} 個地點 · ${durationText(option.estimatedTotalMinutes)}</small></button>`).join("")}</div></section>`;
}

function renderSameCitySuggestions(itinerary) {
  const plannedPlaceIds = (itinerary.items || []).map((item) => item.placeId);
  const energyRanks = { low: 1, medium: 2, high: 3 };
  const maxEnergyRank = energyRanks[itinerary.maxEnergyLevel] || 2;
  const selectedMoodTagIds = itinerary.selectedMoodTagIds || [];
  const remainingMinutes = Math.max(0, (Number(itinerary.availableMinutes) || 0) - calculateTotalMinutes(itinerary.items || []));
  const places = getCountySuggestions(state.places, {
    city: itinerary.city,
    district: itinerary.district,
    maxEnergyLevel: itinerary.maxEnergyLevel,
    selectedMoodTagIds,
    includeVisited: Boolean(itinerary.includeVisited),
    remainingMinutes,
    bufferMinutes: itinerary.items?.length ? TRANSITION_BUFFER_MINUTES : 0,
  }, plannedPlaceIds);
  const suggestionCard = (place) => {
    const reasons = [];
    if (itinerary.district && place.district !== itinerary.district) reasons.push("其他區域");
    if ((energyRanks[place.energyLevel] || 2) > maxEnergyRank) reasons.push("需要較多體力");
    if (selectedMoodTagIds.length && !(place.moodTagIds || []).some((id) => selectedMoodTagIds.includes(id))) reasons.push("不符合所選心情");
    if (place.visited && itinerary.includeVisited) reasons.push("已造訪");
    const requiredMinutes = Math.max(15, Number(place.estimatedDurationMinutes) || 60) + (itinerary.items?.length ? TRANSITION_BUFFER_MINUTES : 0);
    const extraMinutes = Math.max(0, requiredMinutes - remainingMinutes);
    reasons.push(extraMinutes ? `時間需再增加 ${durationText(extraMinutes)}` : "可排入剩餘時間");
    return `<div class="suggestion-item"><div class="suggestion-reasons">${reasons.map((reason) => `<span class="suggestion-reason">${escapeHTML(reason)}</span>`).join("")}</div>${renderPlaceCard(place)}</div>`;
  };
  return `<section class="section-block recommendation-panel"><div class="section-heading"><div><p class="eyebrow">MORE PLACES</p><h2>同縣市也可以看看</h2><p>符合設定的地點會優先排入；這些地點會標示需要調整的條件。</p></div></div>${places.length ? `<div class="place-grid">${places.map(suggestionCard).join("")}</div>` : `<p class="recommendation-empty">沒有其他可參考的同縣市地點。可調整規劃條件或造訪設定後再試。</p>`}</section>`;
}

function renderStop(item, index, total, isSaved) {
  const place = item.placeSnapshot || {};
  const safeUrl = safeExternalUrl(place.url);
  return `<article class="stop-card"><div class="stop-number">${String(index + 1).padStart(2, "0")}</div><div class="stop-connector ${index === total - 1 ? "is-last" : ""}"></div><div class="stop-body"><div class="stop-topline"><div><div class="stop-category">${escapeHTML(place.category || "地點")} <span>·</span> ${ENERGY_LABELS[place.energyLevel] || "中"}體力</div><h3>${escapeHTML(place.name || "未命名地點")}</h3></div><div class="stop-duration">${icon("clock", 14)} ${durationText(item.plannedDurationMinutes)}</div></div><p class="place-location">${icon("pin", 13)} ${escapeHTML(place.city || "")}${place.district ? ` · ${escapeHTML(place.district)}` : ""}</p>${place.openingHoursText ? `<p class="stop-hours">${icon("clock", 13)} ${escapeHTML(place.openingHoursText)}</p>` : ""}<div class="stop-actions"><button class="button button-soft button-small" data-action="replace-stop" data-index="${index}" ${isSaved ? `data-saved-id="${escapeHTML(state.activeItinerary.id)}"` : ""}>${icon("refresh", 14)} 替換地點</button>${safeUrl ? `<a class="button button-outline button-small" href="${safeUrl}" target="_blank" rel="noopener noreferrer">${icon("external", 14)} 開啟連結</a>` : ""}</div></div></article>`;
}

function renderSavedPage() {
  const list = [...state.itineraries].sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
  return list.length ? `<div class="saved-list">${list.map(renderItineraryCard).join("")}</div>` : renderEmpty("還沒有保存行程", "完成一次規劃後，可以把草稿留下來下次再編輯。", "開始規劃", "navigate-plan");
}

function renderItineraryCard(itinerary) {
  const count = itinerary.items?.length || 0;
  return `<article class="saved-card"><div class="saved-card-icon">${icon("map", 19)}</div><div class="saved-card-main"><h3>${escapeHTML(itinerary.title)}</h3><p>${escapeHTML(itinerary.city)}${itinerary.district ? ` · ${escapeHTML(itinerary.district)}` : ""}<span>·</span>${count} 個地點<span>·</span>更新於 ${dateText(itinerary.updatedAt)}</p></div><div class="saved-card-actions"><button class="button button-soft" data-action="open-itinerary" data-id="${escapeHTML(itinerary.id)}">${icon("arrow", 15)} 開啟行程</button><button class="icon-button" data-action="delete-itinerary" data-id="${escapeHTML(itinerary.id)}" aria-label="刪除行程">${icon("trash", 16)}</button></div></article>`;
}

function renderSettingsPage() {
  const defaultMoods = moodTags().filter((tag) => tag.isDefault);
  const customMoods = moodTags().filter((tag) => !tag.isDefault);
  const tagList = (tags) => tags.length ? `<div class="settings-tag-list">${tags.map((tag) => `<span class="tag-chip ${tag.isDefault ? "tag-default" : ""}">${escapeHTML(tag.name)}${tag.isDefault ? `<small>預設</small>` : `<button data-action="delete-tag" data-id="${escapeHTML(tag.id)}" aria-label="刪除${escapeHTML(tag.name)}">${icon("close", 13)}</button>`}</span>`).join("")}</div>` : `<p class="subtle-copy">尚未建立。</p>`;
  const isFirebaseUser = state.user?.authSource === "firebase";
  const isLineUser = state.user?.provider === "line" || state.user?.authSource === "liff";
  const accountType = isLineUser ? "LINE 帳號" : isFirebaseUser ? "Google 帳號" : "示範帳號";
  const accountDescription = isFirebaseUser
    ? "已透過 Firebase Authentication 登入。"
    : isLineUser
      ? "目前使用 LINE 登入，尚未同步至 Firebase。"
      : "目前為本機模擬登入，不會連至 Google。";
  const storageDescription = isFirebaseUser
    ? "地點與行程資料儲存在 Firestore；使用同一個登入帳號即可存取。"
    : isLineUser
      ? "地點與行程資料目前保存在此瀏覽器，不會同步至其他裝置。"
      : "地點與行程資料保存在此瀏覽器的本機儲存空間。清除瀏覽器資料會移除示範資料。";
  const logoutLabel = isFirebaseUser ? `登出${accountType}` : isLineUser ? "登出 LINE 帳號" : "登出示範帳號";
  return `<div class="settings-grid"><section class="settings-card"><div class="settings-heading"><div class="form-icon">${icon("heart", 19)}</div><div><h2>個人管理</h2><p>管理已建立的心情與地點類型；新增心情與類型可在地點表單完成。</p></div></div><h3 class="subsection-label">預設心情</h3>${tagList(defaultMoods)}<h3 class="subsection-label">我的心情</h3>${tagList(customMoods)}<h3 class="subsection-label">預設地點類型</h3><div class="settings-tag-list">${CATEGORY_OPTIONS.map((category) => `<span class="tag-chip tag-default">${escapeHTML(category)}<small>預設</small></span>`).join("")}</div><h3 class="subsection-label">自訂地點類型</h3>${state.customCategories.length ? `<div class="settings-tag-list">${state.customCategories.map((category) => `<span class="tag-chip">${escapeHTML(category)}<button data-action="delete-category" data-category="${escapeHTML(category)}" aria-label="刪除${escapeHTML(category)}">${icon("close", 13)}</button></span>`).join("")}</div>` : `<p class="subtle-copy">尚未建立自訂地點類型。</p>`}</section><section class="settings-card account-card"><div class="settings-heading"><div class="form-icon">${icon("compass", 19)}</div><div><h2>${accountType}</h2><p>${accountDescription}</p></div></div><div class="account-profile">${avatar(state.user)}<div><strong>${escapeHTML(state.user?.displayName || "示範使用者")}</strong><span>${escapeHTML(state.user?.email || "lin@example.test")}</span></div></div><div class="account-note">${icon("leaf", 16)} ${storageDescription}</div><button class="button button-outline" data-action="logout">${icon("logout", 15)} ${logoutLabel}</button></section></div>`;
}

function renderEmpty(title, description, buttonText, action) {
  const button = action === "navigate-plan" ? `<button class="button button-dark" data-action="navigate" data-route="plan">${buttonText}</button>`
    : action === "navigate-places" ? `<button class="button button-dark" data-action="navigate" data-route="places">${buttonText}</button>`
      : action === "clear-filters" ? `<button class="button button-dark" data-action="clear-filters">${buttonText}</button>`
        : `<button class="button button-dark" data-action="${action}">${buttonText}</button>`;
  return `<div class="empty-state"><span class="empty-icon">${icon("sparkle", 21)}</span><h3>${escapeHTML(title)}</h3><p>${escapeHTML(description)}</p>${button}</div>`;
}

function renderModal() {
  if (!state.modal) return "";
  if (state.modal.type === "replace") {
    const { index, candidates, saved } = state.modal;
    const items = saved ? state.activeItinerary.items : state.currentDraft.items;
    const current = items[index];
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="modal-close" data-action="close-modal" aria-label="關閉">${icon("close")}</button><span class="modal-kicker">調整行程</span><h2 id="modal-title">替換第 ${index + 1} 站</h2><p class="modal-description">其他站點與規劃條件會維持不變。</p>${candidates.length ? `<form id="replace-form" data-index="${index}" data-saved="${saved}"><label class="field"><span>目前地點</span><input value="${escapeHTML(current?.placeSnapshot?.name || "")}" disabled /></label><label class="field"><span>替換為</span><select name="placeId" required>${candidates.map((item) => `<option value="${escapeHTML(item.placeId)}">${escapeHTML(item.placeSnapshot.name)} · ${durationText(item.plannedDurationMinutes)}</option>`).join("")}</select></label><div class="modal-actions"><button class="button button-outline" type="button" data-action="close-modal">取消</button><button class="button button-dark" type="submit">確認替換</button></div></form>` : `<div class="modal-empty">${icon("compass", 22)}<strong>目前沒有合適的替代地點</strong><span>可放寬條件或回地點清單補充收藏。</span><button class="button button-outline" data-action="close-modal">知道了</button></div>`}</section></div>`;
  }
  if (state.modal.type === "save") {
    return `<div class="modal-backdrop" data-action="close-modal"><section class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="modal-close" data-action="close-modal" aria-label="關閉">${icon("close")}</button><span class="modal-kicker">SAVE YOUR PLAN</span><h2 id="modal-title">替行程取個名字</h2><p class="modal-description">保存後可以在「已存行程」中重新開啟與編輯。</p><form id="save-itinerary-form"><label class="field"><span>行程名稱 <b>*</b></span><input name="title" required maxlength="60" value="${escapeHTML(state.currentDraft?.title || "我的小出走")}" /></label><div class="modal-actions"><button class="button button-outline" type="button" data-action="close-modal">取消</button><button class="button button-dark" type="submit">${icon("bookmark", 15)} 保存行程</button></div></form></section></div>`;
  }
  return "";
}

function safeExternalUrl(value) {
  if (!value) return "";
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? escapeHTML(url.href) : "";
  } catch { return ""; }
}

function navigate(route) {
  state.route = route;
  state.mobileNavOpen = false;
  state.modal = null;
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function handleClick(event) {
  const button = event.target.closest("[data-action]");
  if (!button) return;
  const action = button.dataset.action;
  if (action === "sign-in") {
    state.loginError = "";
    let user = null;
    try {
      user = await authService.signIn(button.dataset.provider);
      if (!user) return; // Mobile OAuth/LIFF is completing a redirect.
      state.user = user;
      try {
        await loadUserData();
      } catch (error) {
        state.dataError = readableAuthError(error);
        render();
        return;
      }
      state.route = "home";
      render();
    } catch (error) {
      state.loginError = readableAuthError(error);
      render();
    }
    return;
  }
  if (action === "logout") {
    await authService.signOut(state.user);
    state.user = null;
    state.dataError = "";
    await dataService.setUser(null);
    state.route = "home";
    render();
    return;
  }
  if (action === "retry-data") {
    button.disabled = true;
    button.textContent = "連線中…";
    try {
      await loadUserData();
      state.route = "home";
    } catch (error) {
      state.dataError = readableAuthError(error);
    }
    render();
    return;
  }
  if (action === "navigate") return navigate(button.dataset.route);
  if (action === "open-nav") { state.mobileNavOpen = true; render(); return; }
  if (action === "close-nav") { state.mobileNavOpen = false; render(); return; }
  if (action === "new-place") { state.editingPlaceId = null; state.coverImageDataUrl = ""; return navigate("place-form"); }
  if (action === "edit-place") {
    state.editingPlaceId = button.dataset.id;
    state.coverImageDataUrl = state.places.find((place) => place.id === state.editingPlaceId)?.coverImage || "";
    return navigate("place-form");
  }
  if (action === "remove-cover-image") {
    state.coverImageDataUrl = "";
    const input = document.querySelector("#place-cover-file");
    if (input) input.value = "";
    const preview = document.querySelector("#place-cover-preview");
    if (preview) preview.innerHTML = `<span>尚未上傳封面圖片</span>`;
    const feedback = document.querySelector("#cover-image-feedback");
    if (feedback) feedback.textContent = "封面圖片已移除。";
    button.hidden = true;
    return;
  }
  if (action === "show-place-mood") {
    const row = document.querySelector("#mood-create-row");
    if (row) { row.hidden = false; document.querySelector("#place-new-mood")?.focus(); }
    return;
  }
  if (action === "add-place-mood") {
    const input = document.querySelector("#place-new-mood");
    const feedback = document.querySelector("#mood-create-feedback");
    const name = String(input?.value || "").trim();
    if (!name) { if (feedback) feedback.textContent = "請先輸入心情標籤名稱。"; input?.focus(); return; }
    try {
      const selectedIds = Array.from(document.querySelectorAll('#mood-choice-row input[name="moodTagIds"]:checked')).map((checkbox) => checkbox.value);
      const mood = await dataService.addTag(name, "mood");
      await refreshData();
      const choices = document.querySelector("#mood-choice-row");
      if (choices) choices.innerHTML = renderMoodChoices([...selectedIds, mood.id]);
      const row = document.querySelector("#mood-create-row");
      if (row) row.hidden = true;
      if (input) input.value = "";
      if (feedback) feedback.textContent = `已新增並勾選「${mood.name}」。`;
    } catch (error) { if (feedback) feedback.textContent = error.message || "新增心情失敗，請重試。"; }
    return;
  }
  if (action === "show-place-category") {
    const row = document.querySelector("#category-create-row");
    if (row) { row.hidden = false; document.querySelector("#place-new-category")?.focus(); }
    return;
  }
  if (action === "add-place-category") {
    const input = document.querySelector("#place-new-category");
    const feedback = document.querySelector("#category-create-feedback");
    const category = String(input?.value || "").trim();
    if (!category) { if (feedback) feedback.textContent = "請先輸入類型名稱。"; input?.focus(); return; }
    try {
      await dataService.addCategory(category);
      await refreshData();
      const select = document.querySelector("#place-category");
      if (select && !Array.from(select.options).some((option) => option.value === category)) select.add(new Option(category, category));
      if (select) { select.value = category; select.dataset.lastValue = category; }
      const row = document.querySelector("#category-create-row");
      if (row) row.hidden = true;
      if (input) input.value = "";
      if (feedback) feedback.textContent = `已新增「${category}」，並已選取。`;
    } catch (error) { if (feedback) feedback.textContent = error.message || "新增類型失敗，請重試。"; }
    return;
  }
  if (action === "delete-place") {
    if (window.confirm("確定刪除這個地點？已保存行程中的地點快照會保留。")) {
      await dataService.deletePlace(button.dataset.id);
      await refreshData();
      state.editingPlaceId = null;
      state.route = "places";
      render();
      showToast("地點已刪除");
    }
    return;
  }
  if (action === "toggle-visited") {
    const place = state.places.find((item) => item.id === button.dataset.id);
    if (place) {
      await dataService.setPlaceVisited(place.id, !place.visited);
      await refreshData();
      showToast(place.visited ? "已改回未造訪" : "已標記為造訪");
    }
    return;
  }
  if (action === "select-plan-option") {
    const option = state.itineraryOptions.find((item) => item.optionId === button.dataset.option);
    if (option) { state.currentDraft = option; render(); }
    return;
  }
  if (action === "open-itinerary") {
    state.activeItinerary = state.itineraries.find((item) => item.id === button.dataset.id) || null;
    if (state.activeItinerary) navigate("itinerary-detail");
    return;
  }
  if (action === "delete-itinerary") {
    if (window.confirm("確定刪除這份已保存行程？此操作無法復原。")) {
      await dataService.deleteItinerary(button.dataset.id);
      await refreshData();
      showToast("行程已刪除");
    }
    return;
  }
  if (action === "replace-stop") {
    const saved = button.dataset.savedId ? true : false;
    const itinerary = saved ? state.activeItinerary : state.currentDraft;
    const index = Number(button.dataset.index);
    const candidates = getReplacementCandidates(state.places, itinerary, index);
    state.modal = { type: "replace", index, candidates, saved };
    render();
    return;
  }
  if (action === "open-save-modal") { state.modal = { type: "save" }; render(); return; }
  if (action === "save-existing") {
    if (!state.activeItinerary) return;
    await dataService.saveItinerary(state.activeItinerary);
    await refreshData();
    showToast("行程修改已保存");
    return;
  }
  if (action === "close-modal") {
    if (event.target === button || button.classList.contains("modal-close") || event.target.classList.contains("modal-backdrop")) {
      state.modal = null; render();
    }
    return;
  }
  if (action === "clear-filters") {
    state.filters = { query: "", city: "", district: "", category: "", visited: "all" };
    render();
    return;
  }
  if (action === "delete-tag") {
    const tag = state.tags.find((item) => item.id === button.dataset.id);
    if (tag && window.confirm(`刪除「${tag.name}」後，地點上的這個標籤也會移除。確定繼續？`)) {
      try {
        await dataService.deleteTag(tag.id);
        await refreshData();
        showToast("標籤已刪除");
      } catch (error) { showToast(error.message, "error"); }
    }
    return;
  }
  if (action === "delete-category") {
    const category = button.dataset.category;
    if (category && window.confirm(`刪除「${category}」後，使用這個類別的地點會改為「景點」。確定繼續？`)) {
      try {
        await dataService.deleteCategory(category);
        await refreshData();
        showToast("地點類別已刪除");
      } catch (error) { showToast(error.message, "error"); }
    }
  }
}

async function handleSubmit(event) {
  event.preventDefault();
  const form = event.target;
  const data = new FormData(form);
  if (form.id === "place-form") {
    const url = String(data.get("url") || "").trim();
    if (url && !safeExternalUrl(url)) return showToast("連結需使用 http:// 或 https:// 網址。", "error");
    const stayHours = Number(data.get("estimatedHours") || 0);
    const stayMinutePart = Number(data.get("estimatedMinutePart") || 0);
    const totalStayMinutes = stayHours * 60 + stayMinutePart;
    if (!Number.isInteger(stayHours) || !Number.isInteger(stayMinutePart) || stayHours < 0 || stayHours > 24 || stayMinutePart < 0 || stayMinutePart > 59 || totalStayMinutes < 1 || totalStayMinutes > 1440) {
      showToast("請輸入 1 分鐘至 24 小時之間的預估停留時間。", "error");
      return;
    }
    const payload = {
      id: state.editingPlaceId || undefined,
      name: String(data.get("name") || "").trim(),
      city: String(data.get("city") || "").trim(),
      district: String(data.get("district") || "").trim(),
      category: String(data.get("category") || "景點"),
      moodTagIds: data.getAll("moodTagIds"),
      energyLevel: String(data.get("energyLevel") || "medium"),
      visited: Boolean(data.get("visited")),
      estimatedDurationMinutes: totalStayMinutes,
      openingHoursText: String(data.get("openingHoursText") || "").trim(),
      description: String(data.get("description") || "").trim(),
      url,
      coverImage: state.coverImageDataUrl,
    };
    try {
      await dataService.savePlace(payload);
      await refreshData();
      state.editingPlaceId = null;
      state.coverImageDataUrl = "";
      state.route = "places";
      render();
      showToast("地點已保存");
    } catch (error) { showToast(error.message || "保存失敗，請重試。", "error"); }
    return;
  }
  if (form.id === "plan-form") {
    const availableHours = Number(data.get("availableHours") || 0);
    const availableMinutePart = Number(data.get("availableMinutePart") || 0);
    const totalAvailableMinutes = availableHours * 60 + availableMinutePart;
    if (totalAvailableMinutes <= 0 || totalAvailableMinutes > 24 * 60) {
      showToast("請輸入 1 分鐘至 24 小時之間的可用時間。", "error");
      return;
    }
    state.planFormValues = {
      city: String(data.get("city") || ""),
      district: String(data.get("district") || ""),
      availableHours: String(data.get("availableHours") || ""),
      availableMinutePart: String(data.get("availableMinutePart") || ""),
      selectedMoodTagIds: data.getAll("moodTagIds"),
      maxEnergyLevel: String(data.get("maxEnergyLevel") || "medium"),
      excludeVisited: Boolean(data.get("excludeVisited")),
    };
    const criteria = {
      city: state.planFormValues.city,
      district: state.planFormValues.district,
      availableMinutes: totalAvailableMinutes,
      selectedMoodTagIds: state.planFormValues.selectedMoodTagIds,
      maxEnergyLevel: state.planFormValues.maxEnergyLevel,
      includeVisited: !state.planFormValues.excludeVisited,
    };
    state.itineraryOptions = generateItineraryOptions(state.places, criteria);
    state.currentDraft = state.itineraryOptions[0] || generateItinerary(state.places, criteria);
    state.route = "results";
    render();
    return;
  }
  if (form.id === "replace-form") {
    const saved = form.dataset.saved === "true";
    const itinerary = saved ? state.activeItinerary : state.currentDraft;
    const index = Number(form.dataset.index);
    const selectedPlace = state.places.find((place) => place.id === data.get("placeId"));
    if (!itinerary || !selectedPlace) return showToast("找不到替換地點，請重新選擇。", "error");
    const candidates = getReplacementCandidates(state.places, itinerary, index);
    if (!candidates.some((item) => item.placeId === selectedPlace.id)) return showToast("這個地點不符合目前行程條件。", "error");
    const replacement = candidates.find((item) => item.placeId === selectedPlace.id);
    itinerary.items[index] = { ...replacement, sequence: index + 1 };
    itinerary.estimatedTotalMinutes = calculateTotalMinutes(itinerary.items);
    itinerary.updatedAt = new Date().toISOString();
    state.modal = null;
    render();
    showToast("已替換地點");
    return;
  }
  if (form.id === "save-itinerary-form") {
    const itinerary = {
      ...state.currentDraft,
      title: String(data.get("title") || "我的小出走").trim(),
      estimatedTotalMinutes: calculateTotalMinutes(state.currentDraft.items),
    };
    try {
      const saved = await dataService.saveItinerary(itinerary);
      await refreshData();
      state.activeItinerary = saved;
      state.currentDraft = null;
      state.modal = null;
      state.route = "itinerary-detail";
      render();
      showToast("行程已保存");
    } catch (error) { showToast(error.message || "保存失敗，請重試。", "error"); }
  }
}

function handleInput(event) {
  if (event.target.id === "place-search") {
    state.filters.query = event.target.value;
    const results = document.querySelector("#places-results");
    if (results) results.innerHTML = renderPlacesResults();
  }
}

function compressCoverImage(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("無法讀取圖片，請換一張圖片再試。"));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error("圖片格式無法辨識，請使用 JPG、PNG 或 WEBP。"));
      image.onload = () => {
        const maxDimension = 960;
        const scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
        const context = canvas.getContext("2d");
        if (!context) return reject(new Error("無法處理這張圖片，請換一張再試。"));
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
        let quality = 0.72;
        let dataUrl = canvas.toDataURL("image/jpeg", quality);
        while (dataUrl.length > 280_000 && quality > 0.48) {
          quality -= 0.08;
          dataUrl = canvas.toDataURL("image/jpeg", quality);
        }
        if (dataUrl.length > 340_000) return reject(new Error("圖片壓縮後仍太大，請選擇較小的圖片。"));
        resolve(dataUrl);
      };
      image.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

async function handleChange(event) {
  if (event.target.id === "place-cover-file") {
    const file = event.target.files?.[0];
    if (!file) return;
    const feedback = document.querySelector("#cover-image-feedback");
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      if (feedback) feedback.textContent = "請選擇 JPG、PNG 或 WEBP 圖片。";
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      if (feedback) feedback.textContent = "圖片請小於 12 MB。";
      event.target.value = "";
      return;
    }
    if (feedback) feedback.textContent = "正在處理圖片…";
    try {
      state.coverImageDataUrl = await compressCoverImage(file);
      const preview = document.querySelector("#place-cover-preview");
      if (preview) preview.innerHTML = `<img src="${escapeHTML(state.coverImageDataUrl)}" alt="封面圖片預覽" />`;
      const removeButton = document.querySelector('[data-action="remove-cover-image"]');
      if (removeButton) removeButton.hidden = false;
      if (feedback) feedback.textContent = "圖片已準備好，儲存地點後會顯示在地點卡片。";
    } catch (error) {
      if (feedback) feedback.textContent = error.message || "圖片處理失敗，請重試。";
      event.target.value = "";
    }
    return;
  }
  if (event.target.id === "filter-city") { state.filters.city = event.target.value; state.filters.district = ""; render(); }
  if (event.target.id === "filter-district") { state.filters.district = event.target.value; render(); }
  if (event.target.id === "filter-category") { state.filters.category = event.target.value; render(); }
  if (event.target.id === "filter-visited") { state.filters.visited = event.target.value; render(); }
  if (event.target.id === "plan-city") {
    const districts = TAIWAN_AREAS[event.target.value] || [];
    const select = document.querySelector("#plan-district");
    if (select) select.innerHTML = `<option value="">不限區域</option>${districts.map((district) => `<option value="${escapeHTML(district)}">${escapeHTML(district)}</option>`).join("")}`;
  }
  if (event.target.matches(".choice-chip input, .segment input")) {
    const group = event.target.closest(".choice-row, .segmented-control");
    group?.querySelectorAll("label").forEach((label) => {
      const input = label.querySelector("input");
      label.classList.toggle("is-selected", Boolean(input?.checked));
    });
  }
}

function render() {
  if (state.user && state.dataError) return renderDataLoadError();
  if (!state.user) return renderLogin();
  renderShell();
}

root.addEventListener("click", (event) => { void handleClick(event); });
root.addEventListener("submit", (event) => { void handleSubmit(event); });
root.addEventListener("input", handleInput);
root.addEventListener("change", handleChange);

async function init() {
  try { state.user = await authService.getCurrentUser(); }
  catch (error) { state.loginError = readableAuthError(error); }
  if (state.user) {
    try {
      await loadUserData();
    } catch (error) {
      state.dataError = readableAuthError(error);
    }
  }
  render();
}

function readableAuthError(error) {
  const code = error?.code || "";
  if (["auth/unauthorized-domain", "auth/unauthorized-continue-uri"].includes(code)) return "登入網域尚未加入 Firebase Authorized domains。";
  if (["auth/popup-closed-by-user", "auth/cancelled-popup-request"].includes(code)) return "登入視窗已關閉，尚未完成登入。";
  if (code === "auth/popup-blocked") return "瀏覽器封鎖登入視窗，請允許彈出視窗後重試。";
  if (code === "permission-denied") return "Firestore 尚未允許此帳號存取資料。請先發布專案提供的使用者安全規則。";
  if (code === "unavailable") return "目前無法連線至 Firestore，請檢查網路後重試。";
  return error?.message || "登入失敗，請稍後重試。";
}

init();
