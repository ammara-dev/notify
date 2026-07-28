/**
 * Circular progress statistics (section id="stats") — static markup
 * only. The scroll-gated fill/count-up animation lives in
 * js/animations/stats.js (initStatsRings).
 */
(function () {
  "use strict";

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
  }

  Sections.renderStats = renderStats;
})();
