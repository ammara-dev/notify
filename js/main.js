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

      previewGrid: $("#preview-grid"),
      dashboardGrid: $("#dashboard-grid"),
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

  // Grid stays fully hidden (opacity 0, set in CSS) until the pointer first
  // moves over the hero, then a spotlight mask follows the cursor — smoothed
  // with quickTo so it trails slightly rather than snapping frame to frame.
  // Leaving the hero re-hides it, so nothing lingers once you scroll past.
  function initHeroGrid() {
    if (typeof gsap === "undefined") return;
    const hero = document.getElementById("hero");
    const grid = hero ? hero.querySelector(".hero-grid") : null;
    if (!hero || !grid) return;

    const pos = { x: 0, y: 0 };
    const setX = gsap.quickTo(pos, "x", {
      duration: 0.5,
      ease: "power3",
      onUpdate: () => grid.style.setProperty("--spot-x", pos.x + "px"),
    });
    const setY = gsap.quickTo(pos, "y", {
      duration: 0.5,
      ease: "power3",
      onUpdate: () => grid.style.setProperty("--spot-y", pos.y + "px"),
    });

    let revealed = false;
    hero.addEventListener("pointermove", (e) => {
      const rect = hero.getBoundingClientRect();
      setX(e.clientX - rect.left);
      setY(e.clientY - rect.top);
      if (!revealed) {
        revealed = true;
        gsap.to(grid, { opacity: 1, duration: 0.6, ease: "power2.out" });
      }
    });
    hero.addEventListener("pointerleave", () => {
      if (!revealed) return;
      revealed = false;
      gsap.to(grid, { opacity: 0, duration: 0.6, ease: "power2.out" });
    });
  }

  // Wraps every word under `root` in a nowrap inline-block (so the line can
  // only break at real spaces, never mid-word) and every non-space letter
  // inside that word in its own span. Recurses into child elements (so the
  // gold "VU LMS" span keeps its own color — its words/letters just get
  // split too, inheriting that color). Returns the flat list of letter
  // spans in reading order, ready to animate.
  //
  // Plain per-letter inline-blocks alone aren't enough here: adjacent
  // inline-block boxes can get an implicit line-break opportunity between
  // them even with no whitespace in the source, which showed up as words
  // like "deadline" splitting mid-word ("de" / "adline") once every letter
  // became its own box. The word-level nowrap wrapper is what prevents that.
  function splitLetters(root) {
    const letters = [];
    function wrapWord(word) {
      const wordSpan = document.createElement("span");
      wordSpan.className = "jumble-word";
      word.split("").forEach((ch) => {
        const letterSpan = document.createElement("span");
        letterSpan.className = "jumble-letter";
        letterSpan.textContent = ch;
        wordSpan.appendChild(letterSpan);
        letters.push(letterSpan);
      });
      return wordSpan;
    }
    function walk(node) {
      if (node.nodeType === Node.TEXT_NODE) {
        const frag = document.createDocumentFragment();
        // Split on *runs* of whitespace (not just a literal " ") and
        // collapse each run to one space — otherwise the HTML source's own
        // indentation/newlines around this text get treated as extra
        // "words" instead of being collapsed the way a browser normally
        // would.
        node.textContent.split(/(\s+)/).forEach((part) => {
          if (part === "") return;
          frag.appendChild(/^\s+$/.test(part) ? document.createTextNode(" ") : wrapWord(part));
        });
        node.replaceWith(frag);
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        Array.from(node.childNodes).forEach(walk);
      }
    }
    Array.from(root.childNodes).forEach(walk);
    return letters;
  }

  // Splits the heading into letters up front, then every time the pointer
  // enters the heading, lets them scatter (random offset/rotation, close
  // enough together to overlap) and settle back into their normal reading
  // position. Re-triggerable on each hover, not a one-shot. GSAP overwrites
  // any still-running tween on the same letters, so hovering again mid-
  // animation just smoothly redirects it rather than fighting itself. The
  // paragraph is never touched.
  function initHeroHeadingJumble() {
    if (typeof gsap === "undefined") return;
    const heading = document.getElementById("hero-heading");
    if (!heading) return;

    const letters = splitLetters(heading);
    if (!letters.length) return;

    function playJumble() {
      gsap.fromTo(
        letters,
        {
          x: () => gsap.utils.random(-36, 36),
          y: () => gsap.utils.random(-26, 26),
          rotate: () => gsap.utils.random(-20, 20),
        },
        {
          x: 0,
          y: 0,
          rotate: 0,
          duration: 0.9,
          ease: "power3.out",
          stagger: { each: 0.012, from: "random" },
        }
      );
    }

    heading.addEventListener("mouseenter", playJumble);
  }

  // ---------- Notification preview cards ----------

  function renderPreviewCards() {
    els.previewGrid.innerHTML = Data.PREVIEW_NOTIFICATIONS.map((p) => {
      const meta = Data.NOTIFICATION_TYPES[p.type];
      return `
      <div class="reveal card card-hover p-6">
        <div class="flex items-center justify-between mb-4">
          <span class="w-11 h-11 rounded-xl bg-${meta.color}/10 border border-${meta.color}/30 flex items-center justify-center">
            <i data-lucide="${meta.icon}" class="w-5 h-5 text-${meta.color}-400"></i>
          </span>
          <span class="badge bg-${meta.color}/10 text-${meta.color}-400">${p.status}</span>
        </div>
        <p class="text-gold text-xs uppercase tracking-widest mb-2">${meta.label}</p>
        <p class="text-paper font-medium mb-2">${p.title}</p>
        <p class="text-paper-muted text-sm mb-4">${p.description}</p>
        <div class="flex items-center justify-between text-xs text-paper-muted/70 pt-4 border-t border-ink-700">
          <span>${p.course}</span>
          <span>${p.timestamp}</span>
        </div>
      </div>`;
    }).join("");
    if (window.lucide) lucide.createIcons();
  }

  // ---------- Dashboard overview ----------

  function renderDashboard() {
    els.dashboardGrid.innerHTML = Data.DASHBOARD_STATS.map((s) => `
      <div class="reveal card card-hover p-6">
        <span class="w-10 h-10 rounded-xl bg-${s.color}/10 border border-${s.color}/30 flex items-center justify-center mb-4">
          <i data-lucide="${s.icon}" class="w-4 h-4 text-${s.color}-400"></i>
        </span>
        <p class="counter-value font-display font-semibold text-3xl md:text-4xl text-paper" data-target="${s.value}">0</p>
        <p class="text-paper-muted text-sm mt-1">${s.label}</p>
      </div>
    `).join("");
    if (window.lucide) lucide.createIcons();

    els.dashboardGrid.querySelectorAll(".counter-value").forEach((el) => {
      const target = parseFloat(el.dataset.target);
      Animations.runOnScroll(el, () => Animations.animateNumber(el, target, 0, 1.2));
    });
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
    const R = 54;
    const C = 2 * Math.PI * R;

    els.statsGrid.innerHTML = Data.PROGRESS_STATS.map((s) => `
      <div class="reveal flex flex-col items-center">
        <div class="relative w-28 h-28 md:w-36 md:h-36">
          <svg viewBox="0 0 120 120" class="w-full h-full -rotate-90">
            <circle cx="60" cy="60" r="${R}" fill="none" stroke="currentColor" stroke-width="10" class="text-ink-700"></circle>
            <circle cx="60" cy="60" r="${R}" fill="none" stroke-width="10" stroke-linecap="round"
              class="progress-ring text-${s.color}" data-target="${s.value}"
              style="stroke-dasharray:${C}; stroke-dashoffset:${C};"></circle>
          </svg>
          <div class="absolute inset-0 flex items-center justify-center">
            <span class="progress-value font-display font-semibold text-xl md:text-2xl text-paper">0%</span>
          </div>
        </div>
        <p class="text-paper-muted text-sm mt-4 text-center max-w-[9rem]">${s.label}</p>
      </div>
    `).join("");

    els.statsGrid.querySelectorAll(".reveal").forEach((wrap) => {
      const circle = wrap.querySelector(".progress-ring");
      const valueEl = wrap.querySelector(".progress-value");
      const target = parseFloat(circle.dataset.target);
      const offsetTarget = C - (C * target) / 100;

      Animations.runOnScroll(wrap, () => {
        if (typeof gsap !== "undefined") {
          gsap.to(circle, { strokeDashoffset: offsetTarget, duration: 1.4, ease: "power2.out" });
        } else {
          circle.style.strokeDashoffset = offsetTarget;
        }
        Animations.animateNumber(valueEl, target, 0, 1.2, "%");
      });
    });
  }

  // ---------- FAQ accordion ----------

  function renderFaq() {
    els.faqList.innerHTML = Data.FAQS.map((f, i) => `
      <div class="faq-item card" data-index="${i}">
        <button type="button" class="faq-toggle w-full flex items-center justify-between gap-4 px-5 py-4 text-left">
          <span class="text-paper font-medium">${f.q}</span>
          <i data-lucide="chevron-down" class="faq-chevron w-4 h-4 text-paper-muted shrink-0"></i>
        </button>
        <div class="faq-body overflow-hidden" style="height:0;">
          <p class="text-paper-muted text-sm px-5 pb-5">${f.a}</p>
        </div>
      </div>
    `).join("");
    if (window.lucide) lucide.createIcons();

    els.faqList.querySelectorAll(".faq-toggle").forEach((btn) => {
      btn.addEventListener("click", () => toggleFaq(btn.closest(".faq-item")));
    });
  }

  function openFaq(item) {
    item.classList.add("faq-open");
    const body = item.querySelector(".faq-body");
    const chevron = item.querySelector(".faq-chevron");
    if (typeof gsap !== "undefined") {
      gsap.to(body, { height: "auto", duration: 0.35, ease: "power2.inOut" });
      gsap.to(chevron, { rotate: 180, duration: 0.3, ease: "power2.out" });
    } else {
      body.style.height = "auto";
    }
  }

  function closeFaq(item) {
    item.classList.remove("faq-open");
    const body = item.querySelector(".faq-body");
    const chevron = item.querySelector(".faq-chevron");
    if (typeof gsap !== "undefined") {
      gsap.to(body, { height: 0, duration: 0.35, ease: "power2.inOut" });
      gsap.to(chevron, { rotate: 0, duration: 0.3, ease: "power2.out" });
    } else {
      body.style.height = "0";
    }
  }

  function toggleFaq(item) {
    const isOpen = item.classList.contains("faq-open");
    els.faqList.querySelectorAll(".faq-item.faq-open").forEach((openItem) => {
      if (openItem !== item) closeFaq(openItem);
    });
    isOpen ? closeFaq(item) : openFaq(item);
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

    renderPreviewCards();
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
    // "vulms:preloaded" event and the fallback could otherwise fire —
    // harmless for idempotent GSAP calls, but initHeroHeadingJumble()
    // mutates the heading's DOM (splits it into word/letter spans), so a
    // second call would re-split already-split spans.
    let animationsStarted = false;
    const startAnimations = () => {
      if (animationsStarted) return;
      animationsStarted = true;
      Animations.init();
      initHeroGrid();
      initHeroHeadingJumble();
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
