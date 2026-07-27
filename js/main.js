/**
 * Wires data.js + animations.js to the DOM. All app data is static mock
 * data (see data.js) — everything here is rendering + interaction, no
 * fetches, no persistence.
 */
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

  const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  const $ = (sel) => document.querySelector(sel);
  const els = {};

  function cacheEls() {
    Object.assign(els, {
      navTrigger: $("#nav-trigger"),
      siteNav: $("#site-nav"),
      siteLogo: $("#site-logo"),

      stackCards: $("#stack-cards"),
      dashboardStack: $("#dashboard-stack"),
      timelineList: $("#timeline-list"),

      notifSearch: $("#notif-search"),
      notifSort: $("#notif-sort"),
      notifFilters: $("#notif-filters"),
      notifEmpty: $("#notif-empty"),
      notifList: $("#notif-list"),

      statsGrid: $("#stats-grid"),
      faqList: $("#faq-list"),

      contactForm: $("#contact-form"),
      contactName: $("#contact-name"),
      contactEmail: $("#contact-email"),
      contactMessage: $("#contact-message"),
      contactSuccess: $("#contact-success"),
      contactReset: $("#contact-reset"),
    });
  }

  function debounce(fn, wait) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function formatDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return `${d} ${MONTHS[m - 1]}`;
  }

  function parseTimeMinutes(t) {
    const [time, ampm] = t.split(" ");
    let [h, m] = time.split(":").map(Number);
    if (ampm === "PM" && h !== 12) h += 12;
    if (ampm === "AM" && h === 12) h = 0;
    return h * 60 + m;
  }

  function sortKey(n) {
    return `${n.date}T${String(parseTimeMinutes(n.time)).padStart(4, "0")}`;
  }

  // ---------- Nav ----------

  function setNavOpen(open) {
    els.navTrigger.setAttribute("aria-expanded", String(open));
    els.navTrigger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    els.siteNav.dataset.open = String(open);
    els.siteNav.setAttribute("aria-hidden", String(!open));
    els.siteNav.classList.toggle("pointer-events-none", !open);
    document.body.classList.toggle("overflow-hidden", open);
    // The logo has nowhere to sit once the overlay covers the full
    // viewport, so it fades out rather than floating on top of the menu —
    // the open overlay shows nothing but the nav links.
    if (els.siteLogo) {
      els.siteLogo.classList.toggle("opacity-0", open);
      els.siteLogo.classList.toggle("pointer-events-none", open);
      els.siteLogo.setAttribute("aria-hidden", String(open));
      els.siteLogo.tabIndex = open ? -1 : 0;
    }
  }

  function bindNav() {
    if (!els.navTrigger || !els.siteNav) return;
    els.navTrigger.addEventListener("click", () => {
      setNavOpen(els.siteNav.dataset.open !== "true");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && els.siteNav.dataset.open === "true") setNavOpen(false);
    });
  }

  // Every in-page anchor — nav overlay links, logo, scroll cue, footer
  // links — goes through Lenis via one shared handler.
  function bindSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        const href = link.getAttribute("href");
        if (!href || href === "#") return;
        const target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        if (els.siteNav && els.siteNav.dataset.open === "true") setNavOpen(false);
        Animations.scrollTo(href);
      });
    });
  }

  // Shared "spotlight follows cursor" wiring: smooths cursor position via
  // GSAP quickTo (so it trails slightly instead of snapping to the raw
  // mouse position), writes it to --spot-x/--spot-y on `target` for its own
  // CSS mask to read, and fades `target`'s opacity in while the pointer is
  // over `container` / back out when it leaves. `target` stays fully
  // hidden (opacity 0, set in its own CSS) until the first pointermove —
  // nothing here runs on its own. Used by both the hero background grid
  // and the heading spotlight; each supplies its own masked-and-colored
  // `target` element, this just drives the shared position/visibility.
  //
  // `options.isActive(e)` narrows *where inside container* counts as "over
  // the spotlight" — without it, any pointermove anywhere in container
  // reveals the spotlight (the hero grid's case: the whole hero background
  // is a fair target). The heading spotlight needs tighter scoping, since
  // `container` there is the heading's overall box, not its actual glyphs.
  // `options.onToggle(active)` fires on every reveal/hide, so callers can
  // sync unrelated UI (the custom cursor hiding itself under the heading
  // spotlight) without this helper knowing anything about that cursor.
  function bindPointerSpotlight(container, target, smoothDuration, options = {}) {
    if (typeof gsap === "undefined" || !container || !target) return;
    const isActive = options.isActive || (() => true);
    const onToggle = options.onToggle || (() => {});

    const pos = { x: 0, y: 0 };
    const setX = gsap.quickTo(pos, "x", {
      duration: smoothDuration,
      ease: "power3",
      onUpdate: () => target.style.setProperty("--spot-x", pos.x + "px"),
    });
    const setY = gsap.quickTo(pos, "y", {
      duration: smoothDuration,
      ease: "power3",
      onUpdate: () => target.style.setProperty("--spot-y", pos.y + "px"),
    });

    let revealed = false;
    const hide = () => {
      if (!revealed) return;
      revealed = false;
      gsap.to(target, { opacity: 0, duration: 0.6, ease: "power2.out" });
      onToggle(false);
    };

    container.addEventListener("pointermove", (e) => {
      if (!isActive(e)) {
        hide();
        return;
      }
      const rect = container.getBoundingClientRect();
      setX(e.clientX - rect.left);
      setY(e.clientY - rect.top);
      if (!revealed) {
        revealed = true;
        gsap.to(target, { opacity: 1, duration: 0.6, ease: "power2.out" });
        onToggle(true);
      }
    });
    container.addEventListener("pointerleave", hide);
  }

  function initHeroGrid() {
    const hero = document.getElementById("hero");
    const grid = hero ? hero.querySelector(".hero-grid") : null;
    bindPointerSpotlight(hero, grid, 0.5);
  }

  // Exclusive to the hero heading — the duplicate #hero-heading-spot layer
  // (gold background, black text) is what actually renders the highlight;
  // this just points the shared cursor-follow mask at it. A little snappier
  // (0.35s vs the grid's 0.5s) since it's tracking across letter-sized
  // targets rather than a broad background.
  //
  // container is #hero-heading-wrap, which (being a normal block-level box)
  // spans the full heading column width even on short lines like "A" — so
  // isActive narrows "active" down to pointer events that actually
  // originate from one of #hero-heading's line spans (each sized to its
  // own text via `w-fit`), not just anywhere inside that wider box.
  // onToggle hides the custom cursor for exactly as long as the spotlight
  // is showing, so the two never render on top of each other.
  function initHeroHeadingSpotlight() {
    const wrap = document.getElementById("hero-heading-wrap");
    const spot = document.getElementById("hero-heading-spot");
    const cursor = document.getElementById("custom-cursor");
    bindPointerSpotlight(wrap, spot, 0.35, {
      isActive: (e) => !!(e.target && e.target.closest && e.target.closest("#hero-heading > span")),
      onToggle: (active) => {
        if (cursor) cursor.classList.toggle("is-suppressed", active);
      },
    });
  }

  // ---------- Custom cursor ----------

  // Desktop-only trailing dot, gated on an actual capability check rather
  // than screen width — a fine pointer with real hover support is what a
  // mouse cursor needs, and reduced-motion opts out of the trailing
  // animation entirely. Nothing here runs at all if any of those don't
  // hold, so touch/coarse-pointer devices never pay for the listeners and
  // keep their native cursor untouched.
  function initCustomCursor() {
    const cursor = document.getElementById("custom-cursor");
    if (!cursor || typeof gsap === "undefined" || !window.matchMedia) return;

    const canUseCustomCursor = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
    ).matches;
    if (!canUseCustomCursor) return;

    document.documentElement.classList.add("has-custom-cursor");

    // GSAP writes x/y straight to the element's transform every frame —
    // no CSS transition involved — so the easing here is the only easing;
    // see the CSS comment on #custom-cursor for why the two are kept apart.
    const setX = gsap.quickTo(cursor, "x", { duration: 0.15, ease: "power3" });
    const setY = gsap.quickTo(cursor, "y", { duration: 0.15, ease: "power3" });

    // No separate hover state on purpose: the dot stays the same solid
    // filled circle over every interactive element (nav links, the
    // hamburger menu, buttons, cards) rather than swapping to an
    // outlined/hollow ring on hover — see the CSS comment on #custom-cursor.
    let revealed = false;
    window.addEventListener("pointermove", (e) => {
      setX(e.clientX);
      setY(e.clientY);
      if (!revealed) {
        revealed = true;
        cursor.classList.add("is-visible");
      }
    });

    // Pointer leaving the whole viewport (e.g. off the top into the
    // browser chrome) — hide rather than leaving the dot stranded at the
    // last known position.
    document.addEventListener("mouseleave", () => cursor.classList.remove("is-visible"));
    document.addEventListener("mouseenter", () => {
      if (revealed) cursor.classList.add("is-visible");
    });
  }

  // ---------- Custom cursor: background-aware color ----------

  // Any current or future section opts in to the "light" cursor theme by
  // adding data-cursor-theme="light" (see #dashboard in index.html) — this
  // is the only code that needs to exist for that; no per-section wiring.
  // Toggles a class on the cursor itself rather than recoloring by hit-
  // testing whatever's directly under the pointer, since every themed
  // section is full-bleed width — "any part of this section is currently
  // on screen" is a cheap, reliable stand-in for "what's under the
  // cursor" via ScrollTrigger, without running elementFromPoint() on every
  // pointermove. Deliberately "top bottom"/"bottom top" (the section is
  // visible at all) rather than a narrower centered range: a centered
  // range exits as soon as the section's own midpoint scrolls past the
  // viewport's center, which for a section shorter than the viewport
  // flips the cursor back to gold while its gold background still fills
  // the entire screen.
  function initCursorThemeSwitch() {
    const cursor = document.getElementById("custom-cursor");
    if (!cursor || typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    document.querySelectorAll('[data-cursor-theme="light"]').forEach((section) => {
      ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onEnter: () => cursor.classList.add("on-light"),
        onEnterBack: () => cursor.classList.add("on-light"),
        onLeave: () => cursor.classList.remove("on-light"),
        onLeaveBack: () => cursor.classList.remove("on-light"),
      });
    });
  }

  // ---------- Notification preview card stack ----------

  // Full-width horizontal cards for the scroll-driven stack — absolutely
  // positioned (`inset-0` fills #stack-cards' own fixed height, set in
  // index.html) so all five sit pixel-perfectly on top of each other at
  // rest; js/animations.js (initStackCards) owns the peel-away motion
  // itself, this just builds the static markup it animates.
  function renderStackCards() {
    if (!els.stackCards) return;
    els.stackCards.innerHTML = Data.PREVIEW_NOTIFICATIONS.map((p) => {
      const meta = Data.NOTIFICATION_TYPES[p.type];
      return `
      <div class="stack-card absolute inset-0 rounded-3xl border border-ink-700 bg-ink-800 overflow-hidden">
        <span class="absolute inset-y-0 left-0 w-1.5 bg-${meta.color}" aria-hidden="true"></span>
        <div class="h-full flex flex-col sm:flex-row sm:items-center gap-4 sm:gap-8 p-6 md:p-8 pl-8 md:pl-10">
          <span class="shrink-0 w-14 h-14 md:w-16 md:h-16 rounded-2xl bg-${meta.color}/10 border border-${meta.color}/30 flex items-center justify-center">
            <i data-lucide="${meta.icon}" class="w-7 h-7 md:w-8 md:h-8 text-${meta.color}-400"></i>
          </span>
          <div class="flex-1 min-w-0">
            <p class="text-${meta.color}-400 text-xs uppercase tracking-widest mb-1.5">${meta.label}</p>
            <h3 class="font-display font-semibold text-lg md:text-2xl text-paper mb-1.5">${p.title}</h3>
            <p class="text-paper-muted text-sm md:text-base line-clamp-2">${p.description}</p>
          </div>
          <div class="flex sm:flex-col items-center sm:items-end justify-between sm:justify-center gap-2 shrink-0 sm:w-36 sm:text-right">
            <span class="badge bg-${meta.color}/10 text-${meta.color}-400">${p.status}</span>
            <span class="text-xs text-paper-muted/70">${p.course} Β· ${p.timestamp}</span>
          </div>
        </div>
      </div>`;
    }).join("");
    if (window.lucide) lucide.createIcons();
  }

  // ---------- Dashboard overview ----------

  // Every card sits absolute/inset-0 (all six stacked at the exact same
  // spot) — js/animations.js (initDashboardStack) owns which one reads as
  // "on top and straightened" vs. "tilted and receded" and all the
  // shuffle motion; this just builds the static per-card markup it
  // animates. data-rest-angle is each card's own tilt while it's *not*
  // the active one — varied per card (not all identical) so the receded
  // stack reads as a natural pile rather than one shape repeated.
  const STAT_REST_ANGLES = [-6, 8, -4, 10, -7, 5];

  function renderDashboard() {
    const total = Data.DASHBOARD_STATS.length;
    els.dashboardStack.innerHTML = Data.DASHBOARD_STATS.map((s, i) => `
      <div class="stat-card card absolute inset-0 p-7 flex flex-col items-center justify-center text-center" data-rest-angle="${STAT_REST_ANGLES[i % STAT_REST_ANGLES.length]}">
        <span class="stat-card-fade text-xs text-paper-muted/60 uppercase tracking-widest">${i + 1} / ${total}</span>
        <span class="stat-card-fade w-14 h-14 rounded-2xl bg-${s.color}/10 border border-${s.color}/30 flex items-center justify-center mt-4 mb-4">
          <i data-lucide="${s.icon}" class="w-6 h-6 text-${s.color}-400"></i>
        </span>
        <p class="stat-card-fade counter-value font-display font-semibold text-5xl md:text-6xl text-paper" data-target="${s.value}">0</p>
        <h3 class="stat-card-fade font-display font-semibold text-lg text-paper mt-3">${s.label}</h3>
        <p class="stat-card-fade text-paper-muted text-sm mt-2 max-w-[240px]">${s.description}</p>
      </div>
    `).join("");
    if (window.lucide) lucide.createIcons();
  }

  // ---------- Deadlines timeline ----------

  function dayLabel(daysLeft) {
    if (daysLeft < 0) return `${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? "" : "s"} ago`;
    if (daysLeft === 0) return "Today";
    if (daysLeft === 1) return "Tomorrow";
    return `In ${daysLeft} days`;
  }

  function renderTimeline() {
    const sorted = [...Data.DEADLINES].sort((a, b) => a.daysLeft - b.daysLeft);
    els.timelineList.innerHTML = `
      <div class="absolute left-[7px] top-2 bottom-2 w-px bg-ink-700"></div>
      <div class="space-y-5">
        ${sorted.map((d) => {
          const meta = Data.DEADLINE_TYPES[d.type];
          return `
          <div class="reveal relative pl-9">
            <span class="absolute left-0 top-2 w-[15px] h-[15px] rounded-full border-2 border-ink bg-${meta.color} ring-4 ring-ink"></span>
            <div class="card card-hover p-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div class="flex items-center gap-2 mb-1.5">
                  <span class="badge bg-${meta.color}/10 text-${meta.color}-400">${meta.label}</span>
                  <span class="text-paper-muted text-xs">${d.course}</span>
                </div>
                <p class="text-paper font-medium">${d.title}</p>
              </div>
              <div class="text-right shrink-0">
                <p class="font-display font-semibold text-gold">${dayLabel(d.daysLeft)}</p>
                <p class="text-paper-muted text-xs">${formatDate(d.date)}</p>
              </div>
            </div>
          </div>`;
        }).join("")}
      </div>
    `;
  }

  // ---------- Notifications feed ----------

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
      list = [...list].sort((a, b) => priorityRank[a.priority] - priorityRank[b.priority] || sortKey(b).localeCompare(sortKey(a)));
    } else if (state.notifSort === "oldest") {
      list = [...list].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
    } else {
      list = [...list].sort((a, b) => sortKey(b).localeCompare(sortKey(a)));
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
          <span>${formatDate(n.date)}</span>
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
  }

  function bindFeedControls() {
    const debouncedSearch = debounce(() => {
      state.notifSearch = els.notifSearch.value;
      renderFeed();
    }, 150);
    els.notifSearch.addEventListener("input", debouncedSearch);

    els.notifSort.addEventListener("change", () => {
      state.notifSort = els.notifSort.value;
      renderFeed();
    });
  }

  // ---------- Statistics (circular progress) ----------

  function renderStats() {
    const R = 48;
    const STROKE = 12;
    const C = 2 * Math.PI * R;

    els.statsGrid.innerHTML = Data.PROGRESS_STATS.map((s) => `
      <div class="reveal card card-hover p-7 flex flex-col items-center text-center">
        <span class="w-12 h-12 rounded-2xl bg-${s.color}/10 border border-${s.color}/30 flex items-center justify-center mb-5">
          <i data-lucide="${s.icon}" class="w-5 h-5 text-${s.color}-400"></i>
        </span>
        <div class="relative w-28 h-28 md:w-32 md:h-32">
          <svg viewBox="0 0 120 120" class="w-full h-full -rotate-90">
            <circle cx="60" cy="60" r="${R}" fill="none" stroke="currentColor" stroke-width="${STROKE}" class="text-ink-700"></circle>
            <circle cx="60" cy="60" r="${R}" fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linecap="round"
              class="progress-ring text-${s.color}" data-target="${s.value}"
              style="stroke-dasharray:${C}; stroke-dashoffset:${C}; filter:drop-shadow(0 0 6px currentColor);"></circle>
          </svg>
          <div class="absolute inset-0 flex items-center justify-center">
            <span class="progress-value font-display font-bold text-2xl md:text-3xl text-paper tabular-nums">0%</span>
          </div>
        </div>
        <h3 class="font-display font-semibold text-paper mt-5">${s.label}</h3>
        <p class="text-paper-muted text-sm mt-1.5 max-w-[15rem]">${s.description}</p>
      </div>
    `).join("");

    els.statsGrid.querySelectorAll(".reveal").forEach((wrap, i) => {
      const circle = wrap.querySelector(".progress-ring");
      const valueEl = wrap.querySelector(".progress-value");
      const target = parseFloat(circle.dataset.target);
      const offsetTarget = C - (C * target) / 100;

      Animations.runOnScroll(wrap, () => {
        // Slight per-card stagger so the ring fills read as a cascade
        // across the row instead of four identical rings firing at once.
        const delay = i * 0.12;
        if (typeof gsap !== "undefined") {
          gsap.to(circle, { strokeDashoffset: offsetTarget, duration: 1.6, delay, ease: "power3.out" });
          gsap.delayedCall(delay, () => Animations.animateNumber(valueEl, target, 0, 1.3, "%"));
        } else {
          circle.style.strokeDashoffset = offsetTarget;
          Animations.animateNumber(valueEl, target, 0, 1.3, "%");
        }
      });
    });
  }

  // ---------- FAQ accordion ----------
  //
  // Minimal list, not boxed cards: each row is separated by a single
  // hairline (border-b), with one border-t on the container to frame the
  // first row too — no per-item background or radius.
  //
  // Two ways in, one way out: hovering a row (or focusing its button via
  // keyboard) previews it open; clicking its button is the explicit
  // toggle, so it's also how an open row gets closed again — hover only
  // ever opens, it never auto-collapses on mouseleave, otherwise reading
  // an answer while the mouse drifts would slam it shut mid-sentence.
  // Both paths funnel through the same single-open bookkeeping, so hovering
  // a new row always closes whichever one (hover- or click-opened) was
  // open before it.
  //
  // The icon itself is a plus-to-minus: two centered bars (one fixed
  // horizontal, one starting rotated 90deg to read as a "+"). Opening
  // rotates only the vertical bar down onto the horizontal one, so the two
  // visually merge into a single "-" — no icon swap, no separate "x"
  // shape, just one bar rotating away. Centering uses `inset-0 m-auto`
  // rather than a translate-based transform, so GSAP's `rotate` tween is
  // the only transform ever applied to that bar (a translate + a
  // GSAP-driven transform on the same element would fight each other).
  // Height and the answer's own fade/slide run on the same timeline as the
  // rotation so the whole open/close reads as one fluid motion rather than
  // three separate animations.

  function renderFaq() {
    els.faqList.innerHTML = Data.FAQS.map((f, i) => `
      <div class="faq-item border-b border-ink-700" data-index="${i}">
        <button type="button" class="faq-toggle w-full flex items-center justify-between gap-5 py-5 text-left" aria-expanded="false">
          <span class="font-display font-medium text-paper text-base md:text-lg">${f.q}</span>
          <span class="faq-icon relative w-8 h-8 rounded-full border border-ink-700 text-paper-muted flex items-center justify-center shrink-0 transition-colors duration-300">
            <span class="absolute inset-0 m-auto w-3.5 h-[1.5px] bg-current rounded-full"></span>
            <span class="faq-icon-v absolute inset-0 m-auto w-3.5 h-[1.5px] bg-current rounded-full" style="transform:rotate(90deg);"></span>
          </span>
        </button>
        <div class="faq-body overflow-hidden" style="height:0;">
          <p class="faq-answer text-paper-muted text-sm leading-relaxed pb-6 max-w-lg">${f.a}</p>
        </div>
      </div>
    `).join("");

    els.faqList.querySelectorAll(".faq-item").forEach((item) => {
      const btn = item.querySelector(".faq-toggle");
      btn.addEventListener("click", () => toggleFaq(item));
      item.addEventListener("mouseenter", () => previewFaq(item));
      btn.addEventListener("focus", () => previewFaq(item));
    });
  }

  function openFaq(item) {
    item.classList.add("faq-open");
    const btn = item.querySelector(".faq-toggle");
    const body = item.querySelector(".faq-body");
    const answer = item.querySelector(".faq-answer");
    const icon = item.querySelector(".faq-icon");
    const vBar = item.querySelector(".faq-icon-v");

    btn.setAttribute("aria-expanded", "true");
    icon.classList.remove("border-ink-700", "text-paper-muted");
    icon.classList.add("border-gold/40", "bg-gold/10", "text-gold");

    if (typeof gsap !== "undefined") {
      gsap.set(answer, { opacity: 0, y: -6 });
      gsap.timeline()
        .to(body, { height: "auto", duration: 0.4, ease: "power2.inOut" }, 0)
        .to(vBar, { rotate: 0, duration: 0.3, ease: "power2.out" }, 0)
        .to(answer, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, 0.1);
    } else {
      body.style.height = "auto";
    }
  }

  function closeFaq(item) {
    item.classList.remove("faq-open");
    const btn = item.querySelector(".faq-toggle");
    const body = item.querySelector(".faq-body");
    const answer = item.querySelector(".faq-answer");
    const icon = item.querySelector(".faq-icon");
    const vBar = item.querySelector(".faq-icon-v");

    btn.setAttribute("aria-expanded", "false");
    icon.classList.add("border-ink-700", "text-paper-muted");
    icon.classList.remove("border-gold/40", "bg-gold/10", "text-gold");

    if (typeof gsap !== "undefined") {
      gsap.timeline()
        .to(answer, { opacity: 0, y: -6, duration: 0.15, ease: "power1.in" }, 0)
        .to(body, { height: 0, duration: 0.35, ease: "power2.inOut" }, 0.02)
        .to(vBar, { rotate: 90, duration: 0.3, ease: "power2.out" }, 0);
    } else {
      body.style.height = "0";
    }
  }

  function closeOtherFaqs(item) {
    els.faqList.querySelectorAll(".faq-item.faq-open").forEach((openItem) => {
      if (openItem !== item) closeFaq(openItem);
    });
  }

  function toggleFaq(item) {
    const isOpen = item.classList.contains("faq-open");
    closeOtherFaqs(item);
    isOpen ? closeFaq(item) : openFaq(item);
  }

  // Hover/focus preview: only ever opens. Closing stays the click's job, so
  // an answer never collapses out from under a reader whose mouse drifted.
  function previewFaq(item) {
    if (item.classList.contains("faq-open")) return;
    closeOtherFaqs(item);
    openFaq(item);
  }

  // ---------- Contact form ----------

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setFieldError(field, message) {
    const p = els.contactForm.querySelector(`.contact-error[data-for="${field}"]`);
    const input = els.contactForm.querySelector(`#contact-${field}`);
    if (message) {
      p.textContent = message;
      p.classList.remove("hidden");
      input.classList.add("border-rust");
      input.classList.remove("border-ink-700");
    } else {
      p.classList.add("hidden");
      input.classList.remove("border-rust");
      input.classList.add("border-ink-700");
    }
  }

  function validateField(field) {
    if (field === "name") {
      const ok = els.contactName.value.trim().length >= 2;
      setFieldError("name", ok ? "" : "Enter your full name.");
      return ok;
    }
    if (field === "email") {
      const ok = EMAIL_RE.test(els.contactEmail.value.trim());
      setFieldError("email", ok ? "" : "Enter a valid email address.");
      return ok;
    }
    const ok = els.contactMessage.value.trim().length >= 10;
    setFieldError("message", ok ? "" : "Message should be at least 10 characters.");
    return ok;
  }

  function bindContactForm() {
    [
      ["name", els.contactName],
      ["email", els.contactEmail],
      ["message", els.contactMessage],
    ].forEach(([field, input]) => {
      input.addEventListener("input", () => {
        // Only clear an existing error as the user fixes it — don't nag
        // about the other fields until they actually try to submit.
        const hasError = !els.contactForm.querySelector(`.contact-error[data-for="${field}"]`).classList.contains("hidden");
        if (hasError) validateField(field);
      });
    });

    els.contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const validName = validateField("name");
      const validEmail = validateField("email");
      const validMessage = validateField("message");
      if (!validName || !validEmail || !validMessage) return;

      els.contactForm.classList.add("hidden");
      els.contactSuccess.classList.remove("hidden");
      if (typeof gsap !== "undefined") {
        gsap.from(els.contactSuccess, { opacity: 0, y: 12, duration: 0.4, ease: "power2.out" });
      }
    });

    els.contactReset.addEventListener("click", () => {
      els.contactForm.reset();
      ["name", "email", "message"].forEach((f) => setFieldError(f, ""));
      els.contactSuccess.classList.add("hidden");
      els.contactForm.classList.remove("hidden");
    });
  }

  // ---------- Init ----------

  function init() {
    cacheEls();
    bindNav();
    bindSmoothAnchors();

    renderStackCards();
    renderDashboard();
    renderTimeline();
    renderFilters();
    bindFeedControls();
    renderFeed();
    renderStats();
    renderFaq();
    bindContactForm();

    if (window.lucide) lucide.createIcons();

    // Hero/scroll animations wait for the preloader to hand off so nothing
    // animates in while it's still hidden behind the splash overlay. Guarded
    // against running twice: the preloader's own animation (~8.5-9.5s) runs
    // close enough to the fallback timeout below that both the real
    // "vulms:preloaded" event and the fallback could otherwise fire, which
    // would re-run the entrance/reveal tweens and re-attach the spotlight
    // pointermove listeners a second time.
    let animationsStarted = false;
    const startAnimations = () => {
      if (animationsStarted) return;
      animationsStarted = true;
      Animations.init();
      initHeroGrid();
      initHeroHeadingSpotlight();
      initCustomCursor();
      initCursorThemeSwitch();
    };
    if (window.__vulmsPreloaderDone) {
      startAnimations();
    } else {
      document.addEventListener("vulms:preloaded", startAnimations, { once: true });
      setTimeout(() => {
        if (!window.__vulmsPreloaderDone) startAnimations();
      }, 12000);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
