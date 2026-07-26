/**
 * Wires calculator.js + storage.js + copy.js + animations.js to the DOM.
 * No calculation or copy logic lives here — only orchestration.
 */
(function () {
  "use strict";

  const state = {
    hourlyRate: null,
    mode: "salary",
    subscriptions: [],
    tasks: [],
    frogId: null,
  };

  const $ = (sel) => document.querySelector(sel);

  const els = {};

  function cacheEls() {
    Object.assign(els, {
      modeTabs: document.querySelectorAll(".mode-tab"),
      salaryFields: $("#salary-fields"),
      hourlyFields: $("#hourly-fields"),
      inputSalary: $("#input-salary"),
      inputHoursDay: $("#input-hours-day"),
      inputDaysWeek: $("#input-days-week"),
      inputHourlyRate: $("#input-hourly-rate"),
      setupForm: $("#setup-form"),
      setupError: $("#setup-error"),
      savedBadge: $("#setup-saved-badge"),
      savedRateDisplay: $("#saved-rate-display"),
      editRateBtn: $("#edit-rate-btn"),

      converterLock: $("#converter-lock"),
      converterBody: $("#converter-body"),
      priceInput: $("#price-input"),
      resultValue: $("#result-value"),
      resultUnit: $("#result-unit"),
      resultLine: $("#result-line"),

      presetsGrid: $("#presets-grid"),

      subForm: $("#sub-form"),
      subName: $("#sub-name"),
      subPrice: $("#sub-price"),
      subList: $("#sub-list"),
      subTotal: $("#sub-total"),
      subTotalValue: $("#sub-total-value"),
      subTotalLine: $("#sub-total-line"),

      taskForm: $("#task-form"),
      taskName: $("#task-name"),
      taskList: $("#task-list"),
      taskEmpty: $("#task-empty"),
      taskLockedNote: $("#task-locked-note"),
      frogReward: $("#frog-reward"),
      frogRewardLine: $("#frog-reward-line"),

      factText: $("#fact-text"),
      factDots: $("#fact-dots"),

      scrollCue: $("#scroll-cue"),

      navTrigger: $("#nav-trigger"),
      siteNav: $("#site-nav"),
      navLinks: document.querySelectorAll("#site-nav .nav-link"),
    });
  }

  function debounce(fn, wait) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function formatMoney(n) {
    return "Rs " + Math.round(n).toLocaleString("en-PK");
  }

  // ---------- Setup / rate ----------

  function setMode(mode) {
    state.mode = mode;
    els.modeTabs.forEach((btn) => {
      const active = btn.dataset.mode === mode;
      btn.setAttribute("aria-pressed", String(active));
      btn.classList.toggle("bg-gold", active);
      btn.classList.toggle("text-ink", active);
      btn.classList.toggle("text-paper-muted", !active);
    });
    els.salaryFields.classList.toggle("hidden", mode !== "salary");
    els.hourlyFields.classList.toggle("hidden", mode !== "hourly");
  }

  function computeRateFromForm() {
    if (state.mode === "hourly") {
      const rate = parseFloat(els.inputHourlyRate.value);
      return rate > 0 ? rate : null;
    }
    const salary = parseFloat(els.inputSalary.value);
    const hoursDay = parseFloat(els.inputHoursDay.value);
    const daysWeek = parseFloat(els.inputDaysWeek.value);
    if (!(salary > 0) || !(hoursDay > 0) || !(daysWeek > 0)) return null;
    return Calculator.getHourlyRateFromSalary(salary, hoursDay, daysWeek);
  }

  function showSavedState(rate) {
    els.savedBadge.classList.remove("hidden");
    els.savedRateDisplay.textContent = `${formatMoney(rate)} / hour`;
  }

  function applyRate(rate, { persist } = { persist: true }) {
    state.hourlyRate = rate;
    if (persist) {
      Storage.saveSetup({
        mode: state.mode,
        salary: els.inputSalary.value,
        hoursDay: els.inputHoursDay.value,
        daysWeek: els.inputDaysWeek.value,
        hourlyRate: els.inputHourlyRate.value,
      });
    }
    showSavedState(rate);
    unlockConverter();
    updateConverter();
    renderSubscriptions();
  }

  function unlockConverter() {
    const enabled = state.hourlyRate != null;
    els.converterLock.classList.toggle("hidden", enabled);
    els.converterBody.classList.toggle("hidden", !enabled);
    els.priceInput.disabled = !enabled;
  }

  function restoreSetup() {
    const saved = Storage.loadSetup();
    if (!saved) {
      unlockConverter();
      return;
    }
    setMode(saved.mode || "salary");
    if (saved.salary) els.inputSalary.value = saved.salary;
    if (saved.hoursDay) els.inputHoursDay.value = saved.hoursDay;
    if (saved.daysWeek) els.inputDaysWeek.value = saved.daysWeek;
    if (saved.hourlyRate) els.inputHourlyRate.value = saved.hourlyRate;

    const rate = saved.mode === "hourly"
      ? parseFloat(saved.hourlyRate)
      : Calculator.getHourlyRateFromSalary(
          parseFloat(saved.salary) || 0,
          parseFloat(saved.hoursDay) || 8,
          parseFloat(saved.daysWeek) || 5
        );

    if (rate > 0) {
      state.hourlyRate = rate;
      showSavedState(rate);
    }
    unlockConverter();
  }

  function bindSetup() {
    els.modeTabs.forEach((btn) => {
      btn.addEventListener("click", () => setMode(btn.dataset.mode));
    });

    els.setupForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const rate = computeRateFromForm();
      if (!rate) {
        els.setupError.textContent = "Please fill in valid, positive numbers.";
        els.setupError.classList.remove("hidden");
        return;
      }
      els.setupError.classList.add("hidden");
      applyRate(rate);
      Animations.scrollTo("#converter");
      els.priceInput.focus({ preventScroll: true });
    });

    els.editRateBtn.addEventListener("click", () => {
      els.savedBadge.classList.add("hidden");
      $("#input-salary")?.scrollIntoView({ behavior: "smooth", block: "center" });
    });
  }

  // ---------- Live converter ----------

  function updateConverter() {
    const price = parseFloat(els.priceInput.value);
    if (state.hourlyRate == null || !(price > 0)) {
      Animations.animateNumber(els.resultValue, 0, 0);
      els.resultUnit.textContent = "";
      els.resultLine.textContent = "";
      return;
    }
    const hours = Calculator.priceToHours(price, state.hourlyRate);
    const { unit, value } = Calculator.formatDuration(hours);
    const decimals = Number.isInteger(value) ? 0 : 1;
    Animations.animateNumber(els.resultValue, value, decimals);
    els.resultUnit.textContent = Calculator.unitLabel(unit, value);
    Animations.fadeSwap(els.resultLine, () => {
      els.resultLine.textContent = Copy.resultLine(hours);
    });
  }

  function bindConverter() {
    const debounced = debounce(updateConverter, 150);
    els.priceInput.addEventListener("input", debounced);
  }

  // ---------- Presets ----------

  function renderPresets() {
    els.presetsGrid.innerHTML = Copy.PRESETS.map(
      (p) => `
      <button type="button" data-price="${p.price}" data-id="${p.id}"
        class="preset-card group flex flex-col items-start gap-3 rounded-2xl border border-ink-700 bg-ink-800 px-5 py-5 text-left hover:border-gold transition-colors">
        <i data-lucide="${p.icon}" class="w-5 h-5 text-gold"></i>
        <span class="text-paper font-medium">${p.label}</span>
        <span class="text-paper-muted text-sm">${formatMoney(p.price)}</span>
      </button>`
    ).join("");
    if (window.lucide) lucide.createIcons();

    els.presetsGrid.querySelectorAll(".preset-card").forEach((card) => {
      card.addEventListener("click", () => {
        els.priceInput.value = card.dataset.price;
        if (state.hourlyRate == null) {
          Animations.scrollTo("#setup");
          return;
        }
        updateConverter();
        Animations.scrollTo("#converter");
      });
    });
  }

  // ---------- Recurring subscriptions ----------

  function renderSubscriptions() {
    els.subList.innerHTML = state.subscriptions
      .map((s) => {
        const yearlyHours = state.hourlyRate ? Calculator.yearlyHours(s.price, state.hourlyRate) : 0;
        const { unit, value } = Calculator.formatDuration(yearlyHours);
        const timeText = state.hourlyRate ? `${value} ${Calculator.unitLabel(unit, value)} / year` : "";
        return `
        <li class="flex items-center justify-between gap-4 rounded-xl border border-ink-700 bg-ink-800 px-5 py-4">
          <div class="min-w-0">
            <p class="text-paper truncate">${escapeHtml(s.label)}</p>
            <p class="text-paper-muted text-sm">${formatMoney(s.price)} / month${timeText ? " · " + timeText : ""}</p>
          </div>
          <button type="button" data-id="${s.id}" class="sub-remove text-paper-muted hover:text-red-400 shrink-0" aria-label="Remove">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </li>`;
      })
      .join("");
    if (window.lucide) lucide.createIcons();

    els.subList.querySelectorAll(".sub-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.subscriptions = state.subscriptions.filter((s) => s.id !== btn.dataset.id);
        Storage.saveSubscriptions(state.subscriptions);
        renderSubscriptions();
      });
    });

    updateSubTotal();
  }

  function updateSubTotal() {
    if (!state.subscriptions.length || state.hourlyRate == null) {
      els.subTotal.classList.add("hidden");
      return;
    }
    const monthlyTotal = state.subscriptions.reduce((sum, s) => sum + s.price, 0);
    const yearlyHrs = Calculator.yearlyHours(monthlyTotal, state.hourlyRate);
    const { unit, value } = Calculator.formatDuration(yearlyHrs);
    const days = yearlyHrs / Calculator.HOURS_PER_WORKDAY;

    els.subTotal.classList.remove("hidden");
    els.subTotalValue.textContent = `${value} ${Calculator.unitLabel(unit, value)}`;
    els.subTotalLine.textContent = Copy.recurringLine(days);
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function bindSubscriptions() {
    state.subscriptions = Storage.loadSubscriptions() || [];
    els.subForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const label = els.subName.value.trim();
      const price = parseFloat(els.subPrice.value);
      if (!label || !(price > 0)) return;
      state.subscriptions.push({ id: "sub-" + Date.now(), label, price });
      Storage.saveSubscriptions(state.subscriptions);
      els.subForm.reset();
      renderSubscriptions();
    });
  }

  // ---------- Today's Frog ----------

  function persistTasks() {
    Storage.saveTasks(state.tasks, state.frogId);
  }

  function renderTasks() {
    els.taskEmpty.classList.toggle("hidden", state.tasks.length > 0);

    const frogTask = state.tasks.find((t) => t.id === state.frogId) || null;
    const frogDone = !!frogTask?.done;
    const locked = frogTask != null && !frogDone;

    els.taskList.innerHTML = state.tasks
      .map((t) => {
        const isFrog = t.id === state.frogId;
        const lockedRow = locked && !isFrog;
        return `
        <li class="task-item flex items-center gap-3 rounded-xl border px-5 py-4 transition-opacity duration-300 ${isFrog ? "border-gold/40 bg-gold/5" : "border-ink-700 bg-ink-800"} ${lockedRow ? "opacity-40 pointer-events-none" : ""}" data-id="${t.id}">
          <button type="button" class="task-toggle shrink-0 w-6 h-6 rounded-full border flex items-center justify-center transition-colors ${t.done ? "bg-gold border-gold" : "border-ink-700 hover:border-gold"}" aria-label="${t.done ? "Mark not done" : "Mark done"}">
            <i data-lucide="check" class="w-3.5 h-3.5 text-ink ${t.done ? "" : "hidden"}"></i>
          </button>
          <p class="task-label flex-1 min-w-0 truncate ${t.done ? "text-paper-muted line-through" : "text-paper"}">${escapeHtml(t.label)}</p>
          ${
            isFrog
              ? `<span class="text-xs uppercase tracking-widest text-gold shrink-0">Today's frog</span>`
              : `<button type="button" class="task-frog-btn shrink-0 text-paper-muted hover:text-gold transition-colors text-xs uppercase tracking-widest" data-id="${t.id}">Make it the frog</button>`
          }
          <button type="button" class="task-remove shrink-0 text-paper-muted hover:text-red-400" data-id="${t.id}" aria-label="Remove task">
            <i data-lucide="x" class="w-4 h-4"></i>
          </button>
        </li>`;
      })
      .join("");

    if (window.lucide) lucide.createIcons();

    els.taskList.querySelectorAll(".task-toggle").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.closest(".task-item").dataset.id;
        const task = state.tasks.find((t) => t.id === id);
        if (!task) return;
        task.done = !task.done;
        persistTasks();
        renderTasks();
      });
    });

    els.taskList.querySelectorAll(".task-frog-btn").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.frogId = btn.dataset.id;
        persistTasks();
        renderTasks();
      });
    });

    els.taskList.querySelectorAll(".task-remove").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.id;
        state.tasks = state.tasks.filter((t) => t.id !== id);
        if (state.frogId === id) state.frogId = null;
        persistTasks();
        renderTasks();
      });
    });

    els.taskLockedNote.classList.toggle("hidden", !locked);

    const showReward = frogTask != null && frogDone;
    els.frogReward.classList.toggle("hidden", !showReward);
    if (showReward) els.frogRewardLine.textContent = Copy.frogRewardLine();
  }

  function bindTasks() {
    const saved = Storage.loadTasks();
    if (saved) {
      state.tasks = saved.tasks || [];
      state.frogId = saved.frogId || null;
    }

    els.taskForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const label = els.taskName.value.trim();
      if (!label) return;
      state.tasks.push({ id: "task-" + Date.now(), label, done: false });
      persistTasks();
      els.taskForm.reset();
      renderTasks();
    });
  }

  // ---------- Did you know strip ----------

  function initFacts() {
    const facts = Copy.FACTS;
    let idx = 0;

    els.factDots.innerHTML = facts
      .map((_, i) => `<span class="fact-dot w-1.5 h-1.5 rounded-full ${i === 0 ? "bg-gold" : "bg-ink-700"}"></span>`)
      .join("");
    const dots = els.factDots.querySelectorAll(".fact-dot");

    function show(i) {
      Animations.fadeSwap(els.factText, () => {
        els.factText.textContent = facts[i];
      });
      dots.forEach((d, di) => d.classList.toggle("bg-gold", di === i));
      dots.forEach((d, di) => d.classList.toggle("bg-ink-700", di !== i));
    }

    show(0);
    setInterval(() => {
      idx = (idx + 1) % facts.length;
      show(idx);
    }, 6000);
  }

  // ---------- Scroll cue ----------

  function bindScrollCue() {
    els.scrollCue?.addEventListener("click", () => Animations.scrollTo("#setup"));
  }

  // ---------- Hero nav (hamburger -> X, slide-down panel) ----------

  function setNavOpen(open) {
    els.navTrigger.setAttribute("aria-expanded", String(open));
    els.navTrigger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    els.siteNav.dataset.open = String(open);
    els.siteNav.setAttribute("aria-hidden", String(!open));
    els.siteNav.classList.toggle("pointer-events-none", !open);
  }

  function bindNav() {
    if (!els.navTrigger || !els.siteNav) return;
    els.navTrigger.addEventListener("click", () => {
      setNavOpen(els.siteNav.dataset.open !== "true");
    });
    els.navLinks.forEach((link) => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        setNavOpen(false);
        Animations.scrollTo(link.getAttribute("href"));
      });
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && els.siteNav.dataset.open === "true") setNavOpen(false);
    });
  }

  function init() {
    cacheEls();
    setMode("salary");
    restoreSetup();
    bindSetup();
    bindConverter();
    renderPresets();
    bindSubscriptions();
    renderSubscriptions();
    bindTasks();
    renderTasks();
    initFacts();
    bindScrollCue();
    bindNav();
    if (window.lucide) lucide.createIcons();

    // Hero/scroll animations wait for the preloader to hand off so nothing
    // animates in while it's still hidden behind the splash overlay.
    const startAnimations = () => Animations.init();
    if (window.__truecostPreloaderDone) {
      startAnimations();
    } else {
      document.addEventListener("truecost:preloaded", startAnimations, { once: true });
      setTimeout(() => {
        if (!window.__truecostPreloaderDone) startAnimations();
      }, 8000);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
