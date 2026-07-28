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
 *
 * One shared ScrollTrigger on the whole grid (not once: true, not
 * per-card) — start: "top 60%" so the fill finishes reading as "done by
 * the time the section has actually arrived," not mid-fill while it's
 * still entering from below; onEnter/onEnterBack replay it every time the
 * section comes back into view, scrolling away and back included;
 * onLeave/onLeaveBack instantly (no tween) reset every ring/number back
 * to 0 the moment it leaves, so a later re-entry is always a fresh
 * 0-to-target count, never a jump from wherever it last stopped.
 */
(function () {
  "use strict";

  function initStatsRings() {
    const grid = document.getElementById("stats-grid");
    if (!grid) return;

    const cards = Array.from(grid.querySelectorAll(".reveal"))
      .map((wrap) => {
        const circle = wrap.querySelector(".progress-ring");
        const valueEl = wrap.querySelector(".progress-value");
        if (!circle || !valueEl) return null;
        const dasharray = parseFloat(circle.style.strokeDasharray);
        const target = parseFloat(circle.dataset.target);
        return { circle, valueEl, dasharray, offsetTarget: dasharray - (dasharray * target) / 100, target };
      })
      .filter(Boolean);
    if (!cards.length) return;

    // Moderate stagger — each ring's own delay, cascading across the row
    // rather than firing in lockstep — kept modest so four cards finish
    // within a beat of each other instead of visibly trickling in.
    const STAGGER = 0.15;
    const RING_DURATION = 2.1;
    const COUNT_DURATION = 1.7;

    function play() {
      cards.forEach((card, i) => {
        const delay = i * STAGGER;
        if (typeof gsap === "undefined") {
          card.circle.style.strokeDashoffset = card.offsetTarget;
          card.valueEl.textContent = card.target + "%";
          return;
        }
        gsap.to(card.circle, {
          strokeDashoffset: card.offsetTarget,
          duration: RING_DURATION,
          delay,
          ease: "power3.out",
          overwrite: true,
        });
        gsap.delayedCall(delay, () => {
          card.valueEl.textContent = "0%";
          Animations.animateNumber(card.valueEl, card.target, 0, COUNT_DURATION, "%");
        });
      });
    }

    function reset() {
      cards.forEach((card) => {
        if (typeof gsap === "undefined") {
          card.circle.style.strokeDashoffset = card.dasharray;
        } else {
          gsap.killTweensOf(card.circle);
          gsap.set(card.circle, { strokeDashoffset: card.dasharray });
        }
        card.valueEl.textContent = "0%";
      });
    }

    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {
      play();
      return;
    }
    ScrollTrigger.create({
      trigger: grid,
      start: "top 60%",
      onEnter: play,
      onEnterBack: play,
      onLeave: reset,
      onLeaveBack: reset,
    });
  }

  Animations.initStatsRings = initStatsRings;
})();
