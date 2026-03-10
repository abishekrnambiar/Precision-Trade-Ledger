const API_TRADES = "/api/trades";
const YEAR_MIN = 1900;
const YEAR_MAX = 2100;
const state = {
  allTrades: [],
  trades: [],
  selectedDate: null,
  visibleMonthIndex: 0,
  pendingDeleteId: null,
  activeYear: new Date().getFullYear(),
  symbolSuggestions: [],
};

const monthNames = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const dayNames = ["S", "M", "T", "W", "T", "F", "S"];

function uid() {
  return crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random());
}

function toNum(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
}

function fmtMoney(n) {
  const sign = n >= 0 ? "+" : "-";
  return `${sign}$${Math.abs(n).toFixed(2)}`;
}

function safe(v) {
  return String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll("\"", "&quot;")
    .replaceAll("'", "&#039;");
}

function showToast(message, type = "info") {
  const root = document.getElementById("toastContainer");
  const item = document.createElement("div");
  item.className = `toast toast-${type}`;
  item.textContent = message;
  root.appendChild(item);
  setTimeout(() => item.classList.add("show"), 10);
  setTimeout(() => {
    item.classList.remove("show");
    setTimeout(() => item.remove(), 250);
  }, 2500);
}

function nowLocalParts() {
  const now = new Date();
  return { year: now.getFullYear(), monthIndex: now.getMonth(), day: now.getDate() };
}

function fmtHms(date) {
  const hh = String(date.getHours()).padStart(2, "0");
  const mm = String(date.getMinutes()).padStart(2, "0");
  const ss = String(date.getSeconds()).padStart(2, "0");
  return `${hh}:${mm}:${ss}`;
}

function getTodayYmd() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function updateHeaderYear() {
  document.title = `Precision Trade Ledger`;
  const eyebrow = document.getElementById("appEyebrow");
  if (eyebrow) eyebrow.textContent = "Precision Trade Ledger";
}

function applyYearFilter() {
  const yearPrefix = `${state.activeYear}-`;
  state.trades = state.allTrades.filter((t) => String(t.date || "").startsWith(yearPrefix));
}

function getAvailableYears() {
  const years = [];
  for (let y = YEAR_MIN; y <= YEAR_MAX; y += 1) years.push(y);
  if (state.activeYear < YEAR_MIN) years.unshift(state.activeYear);
  if (state.activeYear > YEAR_MAX) years.push(state.activeYear);
  return years;
}

function renderYearSelector() {
  const value = document.getElementById("yearViewValue");
  const menu = document.getElementById("yearViewMenu");
  if (!value || !menu) return;
  const years = getAvailableYears();
  value.textContent = String(state.activeYear);
  menu.innerHTML = years
    .map((y) => `
      <button
        type="button"
        class="year-option ${y === state.activeYear ? "active" : ""}"
        data-year="${y}"
        role="option"
        aria-selected="${y === state.activeYear ? "true" : "false"}"
      >${y}</button>
    `)
    .join("");
}

function closeYearMenu() {
  const picker = document.getElementById("yearPicker");
  const button = document.getElementById("yearViewBtn");
  const menu = document.getElementById("yearViewMenu");
  if (!picker || !button || !menu) return;
  picker.classList.remove("open");
  menu.classList.add("hidden");
  button.setAttribute("aria-expanded", "false");
}

function openYearMenu() {
  const picker = document.getElementById("yearPicker");
  const button = document.getElementById("yearViewBtn");
  const menu = document.getElementById("yearViewMenu");
  if (!picker || !button || !menu) return;
  picker.classList.add("open");
  menu.classList.remove("hidden");
  button.setAttribute("aria-expanded", "true");
  const active = menu.querySelector(".year-option.active");
  if (active) active.scrollIntoView({ block: "nearest" });
}

function toggleYearMenu() {
  const menu = document.getElementById("yearViewMenu");
  if (!menu) return;
  if (menu.classList.contains("hidden")) openYearMenu();
  else closeYearMenu();
}

function initLiveClock() {
  const el = document.getElementById("liveClock");
  if (!el) return;

  const paint = () => {
    el.textContent = fmtHms(new Date());
  };

  paint();
  setInterval(paint, 1000);
}

async function apiGetTrades() {
  const res = await fetch(`${API_TRADES}?v=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Load failed: ${res.status}`);
  const rows = await res.json();
  state.allTrades = Array.isArray(rows) ? rows : [];
  applyYearFilter();
}

async function apiCreateTrade(row) {
  const res = await fetch(API_TRADES, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`Create failed: ${res.status}`);
}

async function apiUpdateTrade(id, row) {
  const res = await fetch(`${API_TRADES}/${encodeURIComponent(id)}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(row),
  });
  if (!res.ok) throw new Error(`Update failed: ${res.status}`);
}

async function apiDeleteTrade(id) {
  const res = await fetch(`${API_TRADES}/${encodeURIComponent(id)}`, { method: "DELETE" });
  if (!res.ok) throw new Error(`Delete failed: ${res.status}`);
}

function getTradeStats(rows) {
  const total = rows.length;
  const wins = rows.filter((r) => toNum(r.profit) > 0).length;
  const losses = rows.filter((r) => toNum(r.profit) < 0).length;
  const net = rows.reduce((a, b) => a + toNum(b.profit), 0);
  const winRate = total ? (wins / total) * 100 : 0;
  return { total, wins, losses, net, winRate };
}

function dayNetMap() {
  const map = new Map();
  for (const t of state.trades) {
    map.set(t.date, (map.get(t.date) || 0) + toNum(t.profit));
  }
  return map;
}

function renderLifetimeSummary() {
  const box = document.getElementById("lifetimeSummary");
  const s = getTradeStats(state.trades);
  if (!box) return;
  const metrics = [
    ["Trades", s.total],
    ["Wins", s.wins],
    ["Losses", s.losses],
    ["Win Rate", `${s.winRate.toFixed(1)}%`],
    ["Net P/L", fmtMoney(s.net)],
  ];

  box.innerHTML = metrics
    .map(([label, val]) => `
      <div class="nav-kpi">
        <span class="nav-kpi-label">${safe(label)}</span>
        <span class="nav-kpi-val ${label === "Net P/L" ? (s.net >= 0 ? "pos" : "neg") : ""}">${safe(val)}</span>
      </div>
    `)
    .join("");
}

function renderMonthlySummary() {
  const root = document.getElementById("monthlySummary");
  const year = state.activeYear;
  const html = [];
  for (let m = 0; m < 12; m += 1) {
    const monthStr = String(m + 1).padStart(2, "0");
    const rows = state.trades.filter((t) => String(t.date).slice(0, 7) === `${year}-${monthStr}`);
    const s = getTradeStats(rows);
    const activeCls = m === state.visibleMonthIndex ? "selected" : "";
    const emptyCls = s.total === 0 ? "month-empty" : "";
    const winRateCls = s.total === 0 ? "dim" : s.winRate === 0 ? "neg" : "";
    const netCls = s.total === 0 ? "dim" : s.net > 0 ? "pos" : s.net < 0 ? "neg" : "dim";
    html.push(`
      <div class="month-box ${activeCls} ${emptyCls}">
        <strong>${safe(monthNames[m])}</strong>
        <div>Trades: <span class="pill ${s.total === 0 ? "dim" : ""}">${s.total}</span></div>
        <div>Win Rate: <span class="pill ${winRateCls}">${s.winRate.toFixed(1)}%</span></div>
        <div>Net: <span class="pill ${netCls}">${fmtMoney(s.net)}</span></div>
      </div>
    `);
  }
  root.innerHTML = html.join("");
}

function renderCalendar() {
  const root = document.getElementById("calendarGrid");
  const monthLabel = document.getElementById("currentMonthLabel");
  const map = dayNetMap();
  const m = state.visibleMonthIndex;
  const year = state.activeYear;
  const first = new Date(year, m, 1);
  const prevMonthDays = new Date(year, m, 0).getDate();
  const daysInMonth = new Date(year, m + 1, 0).getDate();
  const offset = first.getDay();

  monthLabel.textContent = `${monthNames[m]} ${year}`;

  const dayCells = [];
  for (let i = 0; i < offset; i += 1) {
    const prevDay = prevMonthDays - offset + i + 1;
    dayCells.push(`<div class="day outside" aria-hidden="true">${prevDay}</div>`);
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    const dateStr = `${year}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    const net = map.get(dateStr) || 0;
    const cls = net > 0 ? "pos" : net < 0 ? "neg" : "";
    const selected = state.selectedDate === dateStr ? "selected" : "";
    const title = `${dateStr} | ${fmtMoney(net)}`;
    dayCells.push(`<button class="day ${cls} ${selected}" data-date="${dateStr}" title="${safe(title)}">${d}</button>`);
  }

  let nextDay = 1;
  while (dayCells.length < 42) {
    dayCells.push(`<div class="day outside" aria-hidden="true">${nextDay}</div>`);
    nextDay += 1;
  }

  root.innerHTML = `
    <article class="month-card">
      <div class="day-headers">${dayNames.map((n) => `<div>${safe(n)}</div>`).join("")}</div>
      <div class="day-cells">${dayCells.join("")}</div>
    </article>
  `;

  root.querySelectorAll(".day[data-date]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.selectedDate = btn.dataset.date;
      renderCalendar();
      openDayPopup(btn.dataset.date);
    });
  });
}

function openDayPopup(dateStr) {
  const popup = document.getElementById("dayPopup");
  const title = document.getElementById("popupTitle");
  const body = document.getElementById("popupBody");
  const rows = state.trades.filter((t) => t.date === dateStr);
  const s = getTradeStats(rows);

  title.textContent = `${dateStr} | Trades: ${s.total} | Net: ${fmtMoney(s.net)}`;
  body.innerHTML = rows.length
    ? rows.map((r) => `<p><strong>${safe(r.symbol)}</strong> ${safe(r.direction)} <span class="${toNum(r.profit) >= 0 ? "pos" : "neg"}">${fmtMoney(toNum(r.profit))}</span> ${r.notes ? `- ${safe(r.notes)}` : ""}</p>`).join("")
    : "<p>No trades on this date.</p>";

  popup.classList.remove("hidden");
}

function closeDayPopup() {
  document.getElementById("dayPopup").classList.add("hidden");
}

function renderTable() {
  const body = document.getElementById("tradeTableBody");
  const sorted = [...state.trades].reverse();
  body.innerHTML = sorted
    .map((t) => `
      <tr>
        <td>${safe(t.date)}</td>
        <td>${safe(t.symbol)}</td>
        <td>${safe(t.direction)}</td>
        <td class="${toNum(t.profit) >= 0 ? "pos" : "neg"}">${fmtMoney(toNum(t.profit))}</td>
        <td>${safe(t.notes || "")}</td>
        <td class="row-actions">
          <button class="btn btn-outline" data-edit="${safe(t.id)}">Edit</button>
          <button class="btn btn-danger" data-del="${safe(t.id)}">Delete</button>
        </td>
      </tr>
    `)
    .join("");

  body.querySelectorAll("button[data-edit]").forEach((btn) => {
    btn.addEventListener("click", () => openTradeModal("edit", btn.dataset.edit));
  });

  body.querySelectorAll("button[data-del]").forEach((btn) => {
    btn.addEventListener("click", () => openConfirmModal(btn.dataset.del));
  });
}

function renderSymbolSuggestions() {
  const list = document.getElementById("symbolSuggestions");
  if (!list) return;

  const recency = new Map();
  state.allTrades.forEach((t, idx) => {
    const sym = String(t.symbol || "").trim().toUpperCase();
    if (!sym) return;
    const d = String(t.date || "");
    const prev = recency.get(sym);
    if (!prev || d > prev.date || (d === prev.date && idx > prev.idx)) {
      recency.set(sym, { date: d, idx });
    }
  });

  const symbols = [...recency.entries()]
    .sort((a, b) => b[1].date.localeCompare(a[1].date) || b[1].idx - a[1].idx || a[0].localeCompare(b[0]))
    .map(([sym]) => sym);

  state.symbolSuggestions = symbols;

  list.innerHTML = symbols.map((sym) => `<option value="${safe(sym)}"></option>`).join("");
}

function bindSymbolAutocomplete() {
  const input = document.getElementById("tradeSymbol");
  if (!input) return;

  input.addEventListener("input", (e) => {
    const raw = String(input.value || "");
    const upper = raw.toUpperCase();
    if (raw !== upper) input.value = upper;

    if (!upper || !state.symbolSuggestions.length) return;
    if ((e.inputType || "").startsWith("delete")) return;
    if (input.selectionStart !== upper.length || input.selectionEnd !== upper.length) return;

    const match = state.symbolSuggestions.find((sym) => sym.startsWith(upper));
    if (!match || match === upper) return;

    input.value = match;
    input.setSelectionRange(upper.length, match.length);
  });
}

function clearTradeForm() {
  document.getElementById("tradeId").value = "";
  document.getElementById("tradeForm").reset();
  setTradeResult("WIN");
}

function buildSafeYmd(year, monthIndex, day) {
  const maxDay = new Date(year, monthIndex + 1, 0).getDate();
  const safeDay = Math.min(Math.max(day, 1), maxDay);
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}-${String(safeDay).padStart(2, "0")}`;
}

function setTradeResult(result) {
  const value = result === "LOSS" ? "LOSS" : "WIN";
  document.getElementById("tradeResult").value = value;
  document.getElementById("resultWinBtn").classList.toggle("active", value === "WIN");
  document.getElementById("resultLossBtn").classList.toggle("active", value === "LOSS");
}

function normalizeProfitInput() {
  const el = document.getElementById("tradeProfit");
  const n = Number(el.value);
  if (Number.isFinite(n)) el.value = String(Math.abs(n));
}

function syncTradeDateBounds() {
  const tradeDateInput = document.getElementById("tradeDate");
  if (!tradeDateInput) return;
  const today = getTodayYmd();
  tradeDateInput.dataset.maxDate = today;
  if (tradeDateInput.value && tradeDateInput.value > today) {
    tradeDateInput.value = today;
  }
}

function openTradeModal(mode, id = "") {
  const modal = document.getElementById("tradeModal");
  const title = document.getElementById("tradeModalTitle");
  clearTradeForm();
  syncTradeDateBounds();

  if (mode === "edit") {
    const t = state.trades.find((x) => x.id === id);
    if (!t) return;
    title.textContent = "Edit Trade";
    document.getElementById("tradeId").value = t.id;
    document.getElementById("tradeDate").value = t.date;
    document.getElementById("tradeSymbol").value = t.symbol;
    document.getElementById("tradeDirection").value = t.direction;
    document.getElementById("tradeProfit").value = Math.abs(toNum(t.profit));
    document.getElementById("tradeNotes").value = t.notes || "";
    setTradeResult(toNum(t.profit) < 0 ? "LOSS" : "WIN");
  } else {
    title.textContent = "Create Trade";
    setTradeResult("WIN");
    const now = nowLocalParts();
    const hasSelectedDate = String(state.selectedDate || "").startsWith(`${state.activeYear}-`);
    const defaultDate = hasSelectedDate
      ? state.selectedDate
      : buildSafeYmd(state.activeYear, now.monthIndex, now.day);
    document.getElementById("tradeDate").value = defaultDate > getTodayYmd() ? getTodayYmd() : defaultDate;
  }

  syncTradeDateBounds();

  modal.classList.remove("hidden");
  requestAnimationFrame(normalizeProfitInput);
}

function closeTradeModal() {
  document.getElementById("tradeModal").classList.add("hidden");
}

function openConfirmModal(id) {
  const yesBtn = document.getElementById("confirmYesBtn");
  state.pendingDeleteId = String(id ?? "");
  yesBtn.disabled = false;
  yesBtn.onclick = async () => {
    const deleteId = state.pendingDeleteId;
    if (!deleteId) {
      showToast("No trade selected for deletion.", "error");
      return;
    }
    yesBtn.disabled = true;
    try {
      await apiDeleteTrade(deleteId);
      closeConfirmModal();
      showToast("Trade deleted successfully.", "success");
      await refreshAllFromServer();
    } catch (err) {
      showToast(err.message, "error");
    } finally {
      yesBtn.disabled = false;
    }
  };
  document.getElementById("confirmText").textContent = "Delete this trade record permanently?";
  document.getElementById("confirmModal").classList.remove("hidden");
}

function closeConfirmModal() {
  const yesBtn = document.getElementById("confirmYesBtn");
  yesBtn.onclick = null;
  yesBtn.disabled = false;
  state.pendingDeleteId = null;
  document.getElementById("confirmModal").classList.add("hidden");
}

function renderAll() {
  applyYearFilter();
  renderYearSelector();
  updateHeaderYear();
  renderSymbolSuggestions();
  renderCalendar();
  renderLifetimeSummary();
  renderMonthlySummary();
  renderTable();
}

async function refreshAllFromServer() {
  await apiGetTrades();
  renderAll();
}

function bindEvents() {
  bindSymbolAutocomplete();

  const yearPicker = document.getElementById("yearPicker");
  const yearBtn = document.getElementById("yearViewBtn");
  const yearMenu = document.getElementById("yearViewMenu");
  if (yearPicker && yearBtn && yearMenu) {
    yearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleYearMenu();
    });

    yearMenu.addEventListener("click", (e) => {
      const option = e.target.closest(".year-option[data-year]");
      if (!option) return;
      const nextYear = Number(option.dataset.year);
      if (!Number.isInteger(nextYear) || nextYear < 1) return;
      const now = nowLocalParts();
      state.activeYear = nextYear;
      state.visibleMonthIndex = nextYear === now.year ? now.monthIndex : 0;
      state.selectedDate = null;
      closeYearMenu();
      renderAll();
    });

    document.addEventListener("click", (e) => {
      if (!yearPicker.contains(e.target)) closeYearMenu();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") closeYearMenu();
    });
  }

  document.getElementById("prevMonthBtn").addEventListener("click", () => {
    state.visibleMonthIndex = state.visibleMonthIndex === 0 ? 11 : state.visibleMonthIndex - 1;
    renderCalendar();
    renderMonthlySummary();
  });

  document.getElementById("nextMonthBtn").addEventListener("click", () => {
    state.visibleMonthIndex = state.visibleMonthIndex === 11 ? 0 : state.visibleMonthIndex + 1;
    renderCalendar();
    renderMonthlySummary();
  });

  document.getElementById("reloadCsvBtn").addEventListener("click", async () => {
    try {
      await refreshAllFromServer();
      showToast("Calendar refreshed successfully.", "success");
    } catch (e) {
      showToast(`Refresh failed: ${e.message}`, "error");
    }
  });

  document.getElementById("openCreateTradeBtn").addEventListener("click", () => {
    openTradeModal("create");
  });

  document.getElementById("resultWinBtn").addEventListener("click", () => setTradeResult("WIN"));
  document.getElementById("resultLossBtn").addEventListener("click", () => setTradeResult("LOSS"));

  const profitInput = document.getElementById("tradeProfit");
  profitInput.addEventListener("keydown", (e) => {
    if (e.key === "-" || e.key === "+") e.preventDefault();
  });
  profitInput.addEventListener("input", () => {
    if (!profitInput.value) return;
    const n = Number(profitInput.value);
    if (Number.isFinite(n) && n < 0) profitInput.value = String(Math.abs(n));
  });
  profitInput.addEventListener("blur", normalizeProfitInput);

  document.getElementById("tradeForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    syncTradeDateBounds();
    const existingId = document.getElementById("tradeId").value;
    const id = existingId || uid();
    const result = document.getElementById("tradeResult").value === "LOSS" ? "LOSS" : "WIN";
    const absProfit = Math.abs(toNum(document.getElementById("tradeProfit").value));
    const tradeDate = document.getElementById("tradeDate").value;
    const today = getTodayYmd();
    if (!tradeDate) {
      showToast("Please select a trade date.", "error");
      return;
    }
    if (tradeDate > today) {
      document.getElementById("tradeDate").value = today;
      showToast("Trade date cannot be after today.", "error");
      return;
    }
    const row = {
      id,
      date: tradeDate,
      symbol: document.getElementById("tradeSymbol").value.trim().toUpperCase(),
      direction: document.getElementById("tradeDirection").value,
      profit: result === "LOSS" ? -absProfit : absProfit,
      notes: document.getElementById("tradeNotes").value.trim(),
    };

    try {
      if (existingId) {
        await apiUpdateTrade(existingId, row);
        showToast("Trade updated successfully.", "success");
      } else {
        await apiCreateTrade(row);
        showToast("Trade created successfully.", "success");
      }
      const savedYear = Number(String(row.date || "").slice(0, 4));
      const savedMonth = Number(String(row.date || "").slice(5, 7)) - 1;
      if (Number.isInteger(savedYear) && savedYear >= 1) state.activeYear = savedYear;
      if (Number.isInteger(savedMonth) && savedMonth >= 0 && savedMonth <= 11) state.visibleMonthIndex = savedMonth;
      state.selectedDate = row.date || null;
      closeTradeModal();
      await refreshAllFromServer();
    } catch (err) {
      showToast(err.message, "error");
    }
  });

  document.getElementById("cancelTradeBtn").addEventListener("click", closeTradeModal);
  document.getElementById("closeTradeModalBtn").addEventListener("click", closeTradeModal);
  document.getElementById("tradeModal").addEventListener("click", (e) => {
    if (e.target.id === "tradeModal") closeTradeModal();
  });

  document.getElementById("confirmNoBtn").addEventListener("click", closeConfirmModal);
  document.getElementById("closeConfirmModalBtn").addEventListener("click", closeConfirmModal);
  document.getElementById("confirmModal").addEventListener("click", (e) => {
    if (e.target.id === "confirmModal") closeConfirmModal();
  });

  document.getElementById("closePopupBtn").addEventListener("click", closeDayPopup);
  document.getElementById("dayPopup").addEventListener("click", (e) => {
    if (e.target.id === "dayPopup") closeDayPopup();
  });
}

async function init() {
  const now = nowLocalParts();
  state.activeYear = now.year;
  state.visibleMonthIndex = now.monthIndex;
  state.selectedDate = null;
  updateHeaderYear();
  initLiveClock();
  bindEvents();
  try {
    await refreshAllFromServer();
    showToast("Trading calendar is ready.", "success");
  } catch (e) {
    showToast(`Initial load failed: ${e.message}`, "error");
  }
}

init();
