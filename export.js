const API_TRADES = "/api/trades";

const state = {
  allTrades: [],
  filteredTrades: [],
};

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
    .replaceAll(">", "&gt;");
}

function getTodayYmd() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function csvEscape(v) {
  const s = String(v ?? "");
  if (/[",\n\r]/.test(s)) return `"${s.replaceAll("\"", "\"\"")}"`;
  return s;
}

async function loadTrades() {
  const res = await fetch(`${API_TRADES}?v=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed loading trades: ${res.status}`);
  const rows = await res.json();
  state.allTrades = Array.isArray(rows) ? rows : [];
  state.filteredTrades = [...state.allTrades];
}

function getStats(rows) {
  const total = rows.length;
  const wins = rows.filter((r) => toNum(r.profit) > 0).length;
  const losses = rows.filter((r) => toNum(r.profit) < 0).length;
  const net = rows.reduce((acc, r) => acc + toNum(r.profit), 0);
  const winRate = total ? (wins / total) * 100 : 0;
  return { total, wins, losses, net, winRate };
}

function renderSummary(rows) {
  const s = getStats(rows);
  const root = document.getElementById("exportSummary");
  const metrics = [
    ["Trades", s.total],
    ["Wins", s.wins],
    ["Losses", s.losses],
    ["Win Rate", `${s.winRate.toFixed(1)}%`],
    ["Net P/L", fmtMoney(s.net)],
  ];

  root.innerHTML = metrics
    .map(([label, value]) => `
      <div class="kpi">
        <div class="label">${safe(label)}</div>
        <div class="val ${label === "Net P/L" ? (s.net >= 0 ? "pos" : "neg") : ""}">${safe(value)}</div>
      </div>
    `)
    .join("");
}

function renderTable(rows) {
  const body = document.getElementById("exportTableBody");
  const sorted = [...rows].sort((a, b) => String(a.date).localeCompare(String(b.date)));
  body.innerHTML = sorted
    .map((r) => `
      <tr>
        <td>${safe(r.date)}</td>
        <td>${safe(r.symbol)}</td>
        <td>${safe(r.direction)}</td>
        <td class="${toNum(r.profit) >= 0 ? "pos" : "neg"}">${fmtMoney(toNum(r.profit))}</td>
        <td>${safe(r.notes || "")}</td>
      </tr>
    `)
    .join("");
}

function getFilteredRows() {
  const rows = state.allTrades;
  const start = document.getElementById("startDate").value;
  const end = document.getElementById("endDate").value;
  if (!start && !end) return rows;
  return rows.filter((r) => {
    const d = String(r.date);
    if (start && d < start) return false;
    if (end && d > end) return false;
    return true;
  });
}

function syncDateBounds() {
  const startInput = document.getElementById("startDate");
  const endInput = document.getElementById("endDate");
  const today = getTodayYmd();
  let start = String(startInput.value || "");
  let end = String(endInput.value || "");

  // Export date range is limited to historical dates through today.
  if (start && start > today) {
    start = today;
    startInput.value = today;
  }

  if (end && end > today) {
    end = today;
    endInput.value = today;
  }

  endInput.dataset.minDate = start || "";
  endInput.dataset.maxDate = today;
  startInput.dataset.maxDate = end && end < today ? end : today;

  if (start && end && end < start) {
    endInput.value = start;
    end = start;
  }
}

function applyFilter() {
  syncDateBounds();
  state.filteredTrades = getFilteredRows();
  renderSummary(state.filteredTrades);
  renderTable(state.filteredTrades);
}

function getExportBaseName() {
  const start = String(document.getElementById("startDate").value || "").trim();
  const end = String(document.getElementById("endDate").value || "").trim();
  const safeStart = (start || "from").replace(/[^0-9]/g, "");
  const safeEnd = (end || "to").replace(/[^0-9]/g, "");
  return `${safeStart}_${safeEnd}_trades`;
}

function toCsv(rows) {
  const stats = getStats(rows);
  const start = document.getElementById("startDate").value || "-";
  const end = document.getElementById("endDate").value || "-";
  const summaryLines = [
    ["Summary", "Value"],
    ["From Date", start],
    ["To Date", end],
    ["Trades", stats.total],
    ["Wins", stats.wins],
    ["Losses", stats.losses],
    ["Win Rate", `${stats.winRate.toFixed(1)}%`],
    ["Net P/L", fmtMoney(stats.net)],
    ["", ""],
  ];
  const header = ["sl_no", "date", "symbol", "direction", "profit", "notes"];
  const dataLines = rows.map((r, idx) => [
    idx + 1,
    r.date,
    r.symbol,
    r.direction,
    toNum(r.profit),
    r.notes || "",
  ]);
  const allLines = [...summaryLines, header, ...dataLines];
  return allLines.map((row) => row.map(csvEscape).join(",")).join("\n");
}

function exportCsv(rows) {
  const csv = toCsv(rows);
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${getExportBaseName()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

function exportPdf(rows) {
  const stats = getStats(rows);
  const start = document.getElementById("startDate").value || "-";
  const end = document.getElementById("endDate").value || "-";
  const fileBaseName = getExportBaseName();
  const tableRows = rows
    .map(
      (r, idx) =>
        `<tr><td>${idx + 1}</td><td>${safe(r.date)}</td><td>${safe(r.symbol)}</td><td>${safe(r.direction)}</td><td>${safe(toNum(r.profit))}</td><td>${safe(r.notes || "")}</td></tr>`
    )
    .join("");

  const html = `
    <html>
      <head>
        <title>${safe(fileBaseName)}</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { margin: 0 0 8px; }
          .summary { margin: 10px 0 16px; }
          .summary div { margin: 4px 0; }
          table { width: 100%; border-collapse: collapse; }
          th, td { border: 1px solid #ccc; padding: 6px; text-align: left; font-size: 12px; }
        </style>
      </head>
      <body>
        <h1>${safe(fileBaseName)}</h1>
        <div class="summary">
          <div>From Date: ${safe(start)}</div>
          <div>To Date: ${safe(end)}</div>
          <div>Trades: ${stats.total}</div>
          <div>Wins: ${stats.wins}</div>
          <div>Losses: ${stats.losses}</div>
          <div>Win Rate: ${stats.winRate.toFixed(1)}%</div>
          <div>Net P/L: ${fmtMoney(stats.net)}</div>
        </div>
        <table>
          <thead>
            <tr><th>Sl No.</th><th>Date</th><th>Symbol</th><th>Direction</th><th>Profit</th><th>Notes</th></tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </body>
    </html>
  `;

  const w = window.open("", "_blank");
  if (!w) {
    alert("Popup blocked. Allow popups to export PDF.");
    return;
  }
  w.document.open();
  w.document.write(html);
  w.document.close();
  w.focus();
  w.print();
}

function bindExportTypePicker() {
  const picker = document.getElementById("exportTypePicker");
  const btn = document.getElementById("exportTypeBtn");
  const menu = document.getElementById("exportTypeMenu");
  const valueEl = document.getElementById("exportTypeValue");
  const hidden = document.getElementById("exportType");
  if (!picker || !btn || !menu || !valueEl || !hidden) return;

  const close = () => {
    picker.classList.remove("open");
    menu.classList.add("hidden");
    btn.setAttribute("aria-expanded", "false");
  };

  const open = () => {
    picker.classList.add("open");
    menu.classList.remove("hidden");
    btn.setAttribute("aria-expanded", "true");
  };

  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (menu.classList.contains("hidden")) open();
    else close();
  });

  menu.addEventListener("click", (e) => {
    const option = e.target.closest(".year-option[data-format]");
    if (!option) return;
    const next = String(option.dataset.format || "csv").toLowerCase();
    hidden.value = next === "pdf" ? "pdf" : "csv";
    valueEl.textContent = hidden.value.toUpperCase();
    menu.querySelectorAll(".year-option[data-format]").forEach((el) => {
      const isActive = el === option;
      el.classList.toggle("active", isActive);
      el.setAttribute("aria-selected", isActive ? "true" : "false");
    });
    close();
  });

  document.addEventListener("click", (e) => {
    if (!picker.contains(e.target)) close();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") close();
  });
}

function bindEvents() {
  bindExportTypePicker();
  document.getElementById("startDate").addEventListener("change", applyFilter);
  document.getElementById("endDate").addEventListener("change", applyFilter);

  document.getElementById("runExportBtn").addEventListener("click", () => {
    applyFilter();
    const start = document.getElementById("startDate").value;
    const end = document.getElementById("endDate").value;
    if (!start || !end) {
      alert("Please select both Start Date and To Date before exporting.");
      return;
    }

    const exportType = document.getElementById("exportType").value;
    if (exportType === "pdf") {
      exportPdf(state.filteredTrades);
      return;
    }
    exportCsv(state.filteredTrades);
  });
}

async function init() {
  bindEvents();
  try {
    await loadTrades();
    applyFilter();
  } catch (e) {
    alert(e.message);
  }
}

init();
