(function () {
  const modal = document.getElementById("datePickerModal");
  if (!modal) return;

  const monthSelect = document.getElementById("datePickerMonthSelect");
  const yearSelect = document.getElementById("datePickerYearSelect");
  const grid = document.getElementById("datePickerGrid");
  const prevBtn = document.getElementById("datePickerPrevBtn");
  const nextBtn = document.getElementById("datePickerNextBtn");
  const closeBtn = document.getElementById("datePickerCloseBtn");
  const fields = Array.from(document.querySelectorAll(".js-date-field"));

  const dayNames = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
  const YEAR_MIN = 1900;
  const YEAR_MAX = 2100;
  const monthNames = [
    "January", "February", "March", "April", "May", "June",
    "July", "August", "September", "October", "November", "December",
  ];

  let activeInput = null;
  let viewYear = new Date().getFullYear();
  let viewMonth = new Date().getMonth();

  function nowLocalParts() {
    const now = new Date();
    return {
      year: now.getFullYear(),
      monthIndex: now.getMonth(),
      day: now.getDate(),
    };
  }

  function initSelectors() {
    monthSelect.innerHTML = monthNames
      .map((name, idx) => `<option value="${idx}">${name}</option>`)
      .join("");

    const years = [];
    for (let y = YEAR_MIN; y <= YEAR_MAX; y += 1) years.push(y);
    yearSelect.innerHTML = years
      .map((y) => `<option value="${y}">${y}</option>`)
      .join("");
  }

  function parseDate(str) {
    if (!str || !/^\d{4}-\d{2}-\d{2}$/.test(str)) return null;
    const [y, m, d] = str.split("-").map(Number);
    return new Date(y, m - 1, d);
  }

  function toYmd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function getDateBounds(input) {
    if (!input) return { minDate: "", maxDate: "" };
    return {
      minDate: String(input.dataset.minDate || "").trim(),
      maxDate: String(input.dataset.maxDate || "").trim(),
    };
  }

  function openPicker(input) {
    activeInput = input;
    const parsed = parseDate(input.value);
    const now = nowLocalParts();
    const base = parsed || new Date(now.year, now.monthIndex, now.day);
    viewYear = base.getFullYear();
    viewMonth = base.getMonth();
    render();
    modal.classList.remove("hidden");
  }

  function closePicker() {
    modal.classList.add("hidden");
  }

  function render() {
    const today = nowLocalParts();
    const todayYmd = `${today.year}-${String(today.monthIndex + 1).padStart(2, "0")}-${String(today.day).padStart(2, "0")}`;

    monthSelect.value = String(viewMonth);
    yearSelect.value = String(viewYear);
    const first = new Date(viewYear, viewMonth, 1);
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const offset = first.getDay();
    const { minDate, maxDate } = getDateBounds(activeInput);

    const cells = [];
    cells.push(...dayNames.map((d) => `<div class="date-picker-day-head">${d}</div>`));

    for (let i = 0; i < offset; i += 1) cells.push('<div class="date-picker-day empty"></div>');
    for (let d = 1; d <= daysInMonth; d += 1) {
      const dt = new Date(viewYear, viewMonth, d);
      const ymd = toYmd(dt);
      const selected = activeInput && activeInput.value === ymd ? "selected" : "";
      const todayCls = ymd === todayYmd ? "today" : "";
      const outOfMin = minDate && ymd < minDate;
      const outOfMax = maxDate && ymd > maxDate;
      const disabled = outOfMin || outOfMax;
      const disabledCls = disabled ? "disabled" : "";
      const disabledAttr = disabled ? "disabled aria-disabled=\"true\"" : "";
      cells.push(`<button class="date-picker-day ${selected} ${todayCls} ${disabledCls}" data-date="${ymd}" type="button" ${disabledAttr}>${d}</button>`);
    }

    while (cells.length < 7 + 42) cells.push('<div class="date-picker-day empty"></div>');
    grid.innerHTML = cells.join("");

    grid.querySelectorAll(".date-picker-day[data-date]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (!activeInput) return;
        activeInput.value = btn.dataset.date;
        activeInput.dispatchEvent(new Event("change", { bubbles: true }));
        closePicker();
      });
    });
  }

  fields.forEach((field) => {
    field.addEventListener("click", () => openPicker(field));
    field.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openPicker(field);
      }
    });
  });

  monthSelect.addEventListener("change", () => {
    viewMonth = Number(monthSelect.value);
    render();
  });

  yearSelect.addEventListener("change", () => {
    viewYear = Number(yearSelect.value);
    render();
  });

  prevBtn.addEventListener("click", () => {
    viewMonth -= 1;
    if (viewMonth < 0) {
      viewMonth = 11;
      viewYear -= 1;
    }
    render();
  });

  nextBtn.addEventListener("click", () => {
    viewMonth += 1;
    if (viewMonth > 11) {
      viewMonth = 0;
      viewYear += 1;
    }
    render();
  });

  closeBtn.addEventListener("click", closePicker);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closePicker();
  });

  initSelectors();
})();
