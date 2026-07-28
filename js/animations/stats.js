/**
 * Circular progress statistics (section id="stats") — the scroll-gated
 * fill/count-up animation. js/sections/stats.js (renderStats) builds the
 * static ring/number markup only.
 *
 * Wiring this here, rather than inside renderStats() itself, is what
 * fixes the rings animating on page load instead of on scroll:
 * renderStats() runs synchronously on DOMContentLoaded, long before
 * Animations.init() is even called — at that point #stack-track and
 * #deadlines-track haven't had their real scroll-driven heights set yet
 * (that happens inside initStackCards()/initDeadlinesSlides(), both
 * called earlier in Animations.init()'s own sequence, see core.js), so
 * the page is still far shorter than its final height. A ScrollTrigger
 * created against that temporarily-collapsed layout can compute the
 * stats section as already within range and fire immediately. Creating
 * this trigger here — after every track height above it is already
 * final — fixes that at the source instead of patching around it.
 */
(function () {
  "use strict";

  function initStatsRings() {
    const grid = document.getElementById("stats-grid");
    if (!grid) return;

    grid.querySelectorAll(".reveal").forEach((wrap, i) => {
      const circle = wrap.querySelector(".progress-ring");
      const valueEl = wrap.querySelector(".progress-value");
      if (!circle || !valueEl) return;

      // Read the circumference back off what renderStats() already wrote
      // into the DOM rather than redeclaring R/C here — one source of
      // truth for the ring's geometry.
      const dasharray = parseFloat(circle.style.strokeDasharray);
      const target = parseFloat(circle.dataset.target);
      const offsetTarget = dasharray - (dasharray * target) / 100;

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

  Animations.initStatsRings = initStatsRings;
})();
