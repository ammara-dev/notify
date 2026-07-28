/**
 * Entry point: wires every js/core, js/data, js/animations, and
 * js/sections module together. All app data is static mock data (see
 * js/data/index.js) — everything else here is rendering + interaction, no
 * fetches, no persistence.
 */
(function () {
  "use strict";

  function init() {
    cacheEls();
    Nav.init();

    Sections.renderStackCards();
    Sections.renderDashboard();
    Sections.renderTimeline();
    Sections.initFeed();
    Sections.renderStats();
    Sections.renderFaq();
    Sections.bindContactForm();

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
      Cursor.init();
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
