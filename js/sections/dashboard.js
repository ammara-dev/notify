/**
 * Dashboard overview stat deck (section id="dashboard") — static markup
 * only. The shuffle/stack motion and the counter's count-up both live in
 * js/animations/dashboard.js (initDashboardStack).
 */
(function () {
  "use strict";

  // Every card sits absolute/inset-0 (all six stacked at the exact same
  // spot) — js/animations/dashboard.js (initDashboardStack) owns which one
  // reads as "on top and straightened" vs. "tilted and receded" and all
  // the shuffle motion; this just builds the static per-card markup it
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

  Sections.renderDashboard = renderDashboard;
})();
