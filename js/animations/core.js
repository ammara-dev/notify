/**
 * Motion layer core: ScrollSmoother-driven smooth scroll, GSAP hero
 * entrance, ScrollTrigger reveals for every `.reveal` element, and two
 * reusable helpers (`animateNumber`, `runOnScroll`) that the
 * section-specific animation files in this folder — impact-transition.js,
 * stack-cards.js, dashboard.js — and several js/sections/*.js modules all
 * build on.
 *
 * `Animations.init()` (defined at the bottom) is the single entry point
 * js/main.js calls once the preloader hands off; it runs this file's own
 * setup directly, then reaches across to the other animation files'
 * entry points via the shared `Animations` object. That cross-file call
 * only needs to resolve by the time `init()` actually *runs* (after every
 * <script> in index.html has loaded and attached its own piece to
 * `Animations`), not by the time this file itself loads — so it doesn't
 * matter that impact-transition.js/stack-cards.js/dashboard.js are loaded
 * after this file.
 */
(function () {
  "use strict";

  let smoother = null;

  /**
   * GSAP's own smooth-scroll plugin, in place of a third-party library
   * (previously Lenis) — same vendor as ScrollTrigger, so there's no
   * separate library needing its own "tell ScrollTrigger about my scroll
   * position" wiring; ScrollSmoother and ScrollTrigger are built to share
   * state directly. Requires #smooth-wrapper/#smooth-content in
   * index.html (ScrollSmoother's own required structure — see the CSS
   * comment on those two rules) and, per GSAP's own docs, needs to be
   * created *before* any ScrollTrigger instance — which is why this is
   * the very first call in init() below, ahead of every initXxx() that
   * creates one.
   */
  function initScrollSmoother() {
    if (typeof ScrollSmoother === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger, ScrollSmoother);
    smoother = ScrollSmoother.create({
      wrapper: "#smooth-wrapper",
      content: "#smooth-content",
      smooth: 1.1,
    });
  }

  function scrollTo(target) {
    if (smoother) {
      smoother.scrollTo(target, true, "top top");
    } else if (typeof target === "string") {
      document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
    } else {
      target?.scrollIntoView({ behavior: "smooth" });
    }
  }

  function initHero() {
    if (typeof gsap === "undefined") return;
    gsap.set("#hero .reveal", { opacity: 0, y: 24 });
    gsap.to("#hero .reveal", {
      opacity: 1,
      y: 0,
      duration: 0.9,
      stagger: 0.12,
      ease: "power3.out",
      delay: 0.15,
    });
  }

  function initScrollReveals() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    document.querySelectorAll(".reveal-section").forEach((section) => {
      const items = section.querySelectorAll(".reveal");
      if (!items.length) return;
      gsap.set(items, { opacity: 0, y: 28 });
      gsap.to(items, {
        opacity: 1,
        y: 0,
        duration: 0.8,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: section,
          start: "top 75%",
          once: true,
        },
      });
    });
  }

  /**
   * Animates a numeric value inside `el` from its current displayed value to `to`,
   * formatting with `decimals` decimal places along the way. `suffix` (e.g. "%")
   * is appended after every intermediate value, not just the final one.
   */
  function animateNumber(el, to, decimals = 0, duration = 0.5, suffix = "") {
    if (!el) return;
    if (typeof gsap === "undefined") {
      el.textContent = to.toFixed(decimals) + suffix;
      return;
    }
    const from = parseFloat(el.textContent.replace(/,/g, "")) || 0;
    const proxy = { value: from };
    gsap.to(proxy, {
      value: to,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        el.textContent = proxy.value.toLocaleString("en-PK", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }) + suffix;
      },
    });
  }

  function fadeSwap(el, updateFn) {
    if (typeof gsap === "undefined") {
      updateFn();
      return;
    }
    gsap.timeline()
      .to(el, { opacity: 0, y: -6, duration: 0.18, ease: "power1.in" })
      .call(updateFn)
      .to(el, { opacity: 1, y: 0, duration: 0.25, ease: "power1.out" });
  }

  /**
   * Runs `fn` once, the first time `el` scrolls into view — the shared
   * trigger behind dashboard counters and the statistics progress rings,
   * so both start their animation only once it's actually visible.
   */
  function runOnScroll(el, fn, start = "top 85%") {
    if (!el) return;
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {
      fn();
      return;
    }
    ScrollTrigger.create({
      trigger: el,
      start,
      once: true,
      onEnter: fn,
    });
  }

  function init() {
    // Must run before anything below creates a ScrollTrigger (see this
    // function's own comment for why).
    initScrollSmoother();
    initHero();
    Nav.initLogoAutoHide();

    // Everything below this point creates ScrollTriggers whose start/end
    // math depends on the page's *final* layout. initStackCards() and
    // initDeadlinesSlides() are what set #stack-track's and
    // #deadlines-track's real scroll-driven heights (both start out
    // heightless — see their own files) — so they have to run, and finish
    // stretching the page to its true length, before anything below them
    // (initScrollReveals, initStatsRings) measures where its own trigger
    // sits relative to the viewport. Get this order wrong and a trigger
    // below those two tracks can compute itself as already in range and
    // fire immediately instead of waiting for the user to actually scroll
    // there — which is exactly what used to happen to the stats rings.
    Animations.initImpactSection();
    Animations.initStackCards();
    Animations.initDashboardWaves();
    Animations.initDashboardStack();
    Animations.initHeadingHighlight();
    Animations.initDeadlinesSlides();

    // Page layout is final from here on.
    initScrollReveals();
    Animations.initStatsRings();
  }

  Object.assign(Animations, { init, scrollTo, animateNumber, fadeSwap, runOnScroll });
})();
