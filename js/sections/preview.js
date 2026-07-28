/**
 * Notification preview card stack (section id="preview") — static markup
 * only. The scroll-driven peel-away motion lives in
 * js/animations/stack-cards.js (initStackCards).
 */
(function () {
  "use strict";

  // Full-width horizontal cards for the scroll-driven stack — absolutely
  // positioned (`inset-0` fills #stack-cards' own fixed height, set in
  // index.html) so all five sit pixel-perfectly on top of each other at
  // rest; js/animations/stack-cards.js owns the peel-away motion itself,
  // this just builds the static markup it animates.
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

  Sections.renderStackCards = renderStackCards;
})();
