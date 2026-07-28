/** Notifications feed + search/filter/sort (section id="feed"). */
(function () {
  "use strict";

  const state = {
    notifFilter: "all",
    notifSearch: "",
    notifSort: "newest",
  };

  const FILTER_LABELS = {
    all: "All",
    assignment: "Assignments",
    quiz: "Quizzes",
    notice: "Notices",
    fee: "Fees",
    result: "Results",
  };

  function renderFilters() {
    const keys = ["all", ...Object.keys(Data.NOTIFICATION_TYPES)];
    els.notifFilters.innerHTML = keys.map((key) => `
      <button type="button" data-type="${key}" class="filter-pill px-4 py-2 rounded-full text-sm font-medium border border-ink-700 transition-colors">${FILTER_LABELS[key]}</button>
    `).join("");

    updateFilterActiveStates();
    els.notifFilters.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.notifFilter = btn.dataset.type;
        updateFilterActiveStates();
        renderFeed();
      });
    });
  }

  function updateFilterActiveStates() {
    els.notifFilters.querySelectorAll("button").forEach((btn) => {
      const active = btn.dataset.type === state.notifFilter;
      btn.classList.toggle("bg-gold", active);
      btn.classList.toggle("border-gold", active);
      btn.classList.toggle("text-ink", active);
      btn.classList.toggle("text-paper-muted", !active);
      // Matches the solid gold fill above: keeps the custom cursor
      // readable (see js/core/cursor.js) while it's over this pill.
      if (active) btn.dataset.cursorTheme = "light";
      else delete btn.dataset.cursorTheme;
    });
  }

  function getFilteredNotifications() {
    const q = state.notifSearch.trim().toLowerCase();
    let list = Data.NOTIFICATIONS.filter((n) => {
      if (state.notifFilter !== "all" && n.type !== state.notifFilter) return false;
      if (!q) return true;
      return `${n.title} ${n.description} ${n.course}`.toLowerCase().includes(q);
    });

    const priorityRank = { high: 0, medium: 1, low: 2 };
    if (state.notifSort === "priority") {
      list = [...list].sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || Utils.sortKey(b).localeCompare(Utils.sortKey(a)));
    } else if (state.notifSort === "oldest") {
      list = [...list].sort((a, b) => Utils.sortKey(a).localeCompare(Utils.sortKey(b)));
    } else {
      list = [...list].sort((a, b) => Utils.sortKey(b).localeCompare(Utils.sortKey(a)));
    }
    return list;
  }

  function renderNotifItem(n) {
    const meta = Data.NOTIFICATION_TYPES[n.type];
    const priorityColor = n.priority === "high" ? "rust" : n.priority === "medium" ? "gold" : "sage";
    return `
    <li class="card card-hover p-5 flex gap-4">
      <span class="w-10 h-10 rounded-xl bg-${meta.color}/10 border border-${meta.color}/30 flex items-center justify-center shrink-0">
        <i data-lucide="${meta.icon}" class="w-4 h-4 text-${meta.color}-400"></i>
      </span>
      <div class="min-w-0 flex-1">
        <div class="flex flex-wrap items-center gap-2 mb-1">
          <p class="text-paper font-medium">${n.title}</p>
          <span class="badge bg-${priorityColor}/10 text-${priorityColor}-400 capitalize">${n.priority}</span>
        </div>
        <p class="text-paper-muted text-sm mb-2">${n.description}</p>
        <div class="flex flex-wrap items-center gap-3 text-xs text-paper-muted/70">
          <span class="font-medium text-paper-muted">${n.course}</span>
          <span>${Utils.formatDate(n.date)}</span>
          <span>${n.time}</span>
        </div>
      </div>
    </li>`;
  }

  function renderFeed() {
    const list = getFilteredNotifications();
    els.notifEmpty.classList.toggle("hidden", list.length > 0);
    els.notifList.innerHTML = list.map(renderNotifItem).join("");
    if (window.lucide) lucide.createIcons();
    // The list's height changes with every search/filter/sort (14 items vs.
    // 2 is a large swing), which shifts every section below it — Stats,
    // FAQ, Contact. GSAP ScrollTrigger only re-measures a trigger's
    // position on its own initiative on window resize/load, never on
    // arbitrary DOM/content changes, so without this, their triggers keep
    // pointing at wherever those sections *used* to sit and can miss
    // firing (or fire early) once the feed has resized them away from that.
    if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
  }

  function bindFeedControls() {
    const debouncedSearch = Utils.debounce(() => {
      state.notifSearch = els.notifSearch.value;
      renderFeed();
    }, 150);
    els.notifSearch.addEventListener("input", debouncedSearch);

    els.notifSort.addEventListener("change", () => {
      state.notifSort = els.notifSort.value;
      renderFeed();
    });
  }

  function initFeed() {
    renderFilters();
    bindFeedControls();
    renderFeed();
  }

  Sections.initFeed = initFeed;
})();
