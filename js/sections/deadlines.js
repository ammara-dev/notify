/**
 * Upcoming deadlines (section id="deadlines") — builds the static slide
 * and rail-dot markup only. The scroll-driven crossfade between slides
 * and the rail's progress fill live in js/animations/deadlines.js
 * (initDeadlinesSlides), same split as the dashboard stat deck and the
 * notification preview stack.
 */
(function () {
  "use strict";

  function renderTimeline() {
    const sorted = [...Data.DEADLINES].sort((a, b) => a.daysLeft - b.daysLeft);
    const total = sorted.length;

    const slidesEl = document.getElementById("deadlines-slides");
    const dotsEl = document.getElementById("deadlines-rail-dots");
    if (!slidesEl || !dotsEl) return;

    slidesEl.innerHTML = sorted.map((d, i) => {
      const meta = Data.DEADLINE_TYPES[d.type];
      const dayNumber = Math.abs(d.daysLeft);
      return `
      <div class="deadline-slide absolute inset-0 flex items-center pb-[30vh] md:pb-[46vh]">
        <span class="hidden xl:block absolute right-0 top-1/2 -translate-y-1/2 font-display font-bold text-${meta.color} leading-none select-none pointer-events-none" style="font-size:clamp(6rem, 14vw, 12rem); opacity:0.08;" aria-hidden="true">${d.daysLeft === 0 ? "" : dayNumber}</span>
        <div class="relative z-10 max-w-2xl">
          <div class="flex items-center gap-3 mb-6">
            <span class="badge bg-${meta.color}/10 text-${meta.color}-400">${meta.label}</span>
            <span class="text-paper-muted/70 text-xs tracking-widest uppercase">${i + 1} / ${total}</span>
          </div>
          <h3 class="font-display font-semibold text-4xl sm:text-5xl md:text-6xl text-paper mb-5">${d.title}</h3>
          <p class="text-paper-muted text-base md:text-lg mb-8">${d.course} — ${Utils.formatDate(d.date)}</p>
          <p class="font-display font-bold text-${meta.color}-400 text-2xl md:text-3xl">${Utils.dayLabel(d.daysLeft)}</p>
        </div>
      </div>`;
    }).join("");

    dotsEl.innerHTML = sorted.map((d) => {
      const meta = Data.DEADLINE_TYPES[d.type];
      return `<span class="deadlines-rail-dot w-2.5 h-2.5 rounded-full border-2 border-${meta.color}/40 bg-ink transition-all duration-300" data-color="${meta.color}"></span>`;
    }).join("");
  }

  Sections.renderTimeline = renderTimeline;
})();
