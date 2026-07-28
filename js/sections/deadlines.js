/** Upcoming deadlines timeline (section id="deadlines"). */
(function () {
  "use strict";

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
                <p class="font-display font-semibold text-gold">${Utils.dayLabel(d.daysLeft)}</p>
                <p class="text-paper-muted text-xs">${Utils.formatDate(d.date)}</p>
              </div>
            </div>
          </div>`;
        }).join("")}
      </div>
    `;
  }

  Sections.renderTimeline = renderTimeline;
})();
