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

    // Mobile browsers fire a native "resize" event when the address bar
    // shows/hides mid-scroll (pure UI chrome collapsing, not an actual
    // layout change) — left at ScrollTrigger's default, that resize
    // triggers a refresh() that recalculates every pinned section's
    // start/end/pin-spacing *while the user's finger is still moving*,
    // which is exactly what reads as the page shaking/jumping on scroll.
    // Doesn't affect real resizes (rotating the device, actually resizing
    // a desktop window) — only the mobile-chrome-driven kind this ignores.
    ScrollTrigger.config({ ignoreMobileResize: true });

    smoother = ScrollSmoother.create({
      wrapper: "#smooth-wrapper",
      content: "#smooth-content",
      smooth: 1.1,
      // The fix for the shaking/juddering this page had on touch devices.
      // Three sections here pin (impact-transition, stack-cards,
      // deadlines) and drive scrubbed timelines off scroll position. A
      // browser dispatches native touch scrolling on the compositor
      // thread, asynchronously from the main thread where GSAP actually
      // repositions those pinned elements — so under a finger drag the
      // pin resolves a frame or more behind the scroll it's supposed to
      // be locked to, and the pinned section visibly jitters against the
      // content moving past it. normalizeScroll makes GSAP intercept the
      // touch scrolling and run it on the main thread, in the same update
      // cycle as the pins, so the two can no longer disagree.
      normalizeScroll: true,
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

  // Applied immediately at script-load time (see the bottom of this IIFE),
  // not from init(): init() only runs once the preloader hands off, which
  // is well after the preloader's own closing fade has already made its
  // overlay translucent. If the hero's hidden state were set that late,
  // the fully-visible hero would show through during that fade, then snap
  // back to hidden the instant init() ran the tween below — reading as the
  // page loading twice. Setting it here instead keeps the hero hidden for
  // the entire preloader sequence, so init()'s tween is the only reveal.
  function hideHero() {
    if (typeof gsap === "undefined") return;
    gsap.set("#hero .reveal", { opacity: 0, y: 24 });
  }

  function initHero() {
    if (typeof gsap === "undefined") return;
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

  /**
   * Hand-drawn circular/ellipse highlight around the word "semester" in
   * #dashboard — the one major heading that gets this scroll-drawn
   * outline treatment rather than the hover spotlight used everywhere
   * else (see initHeadingSpotlights in js/core/cursor.js). Built generic
   * — anything with `data-highlight-word` (its own word + inline SVG/
   * path, see index.html) gets wired up the same way via the same
   * preserveAspectRatio="none" stretch-to-fit trick: one fixed hand-drawn
   * path, stretched non-uniformly to match whatever box the word
   * measures out to — but #dashboard is currently the only heading
   * marked up that way. Unlike a hover-triggered reference this plays on
   * scroll rather than on mouseenter — and unlike a one-shot reveal, it
   * *replays* every time the heading re-enters the viewport (scroll
   * away, then back, and it draws again from scratch) without ever
   * looping or repeating on its own while just sitting on screen — so
   * this uses onEnter/onEnterBack instead of runOnScroll's `once: true`.
   */
  const HIGHLIGHT_PAD_X = 25; // matches the reference's `width: w + 50` (25px each side)
  const HIGHLIGHT_PAD_Y = 20; // matches the reference's `height: h + 40` (20px top/bottom)

  function setupWordHighlight(word) {
    const svg = word.querySelector("svg");
    const path = svg ? svg.querySelector("path") : null;
    if (!svg || !path) return;

    // Resizes/positions the svg box around the word's current measured
    // size — the fixed path inside just stretches to fill it, via
    // preserveAspectRatio="none" on the svg itself, so there's no path
    // geometry to rebuild here, only the box. Run once at load, again once
    // webfonts settle (the very first measurement may still be against a
    // fallback font), and again on every resize, so the box always
    // matches the word's *actual* current rendered size. Purely visual
    // sizing — never touches the stroke's own reveal state, which `play()`
    // below owns entirely.
    function layout() {
      const w = word.offsetWidth;
      const h = word.offsetHeight;
      if (!w || !h) return;
      svg.style.width = w + HIGHLIGHT_PAD_X * 2 + "px";
      svg.style.height = h + HIGHLIGHT_PAD_Y * 2 + "px";
      svg.style.left = -HIGHLIGHT_PAD_X + "px";
      svg.style.top = -HIGHLIGHT_PAD_Y + "px";
    }

    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);
    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 150);
    });

    // getTotalLength() reads the path's own coordinate geometry (fixed by
    // its `d` attribute + viewBox), which the svg's rendered CSS width/
    // height never changes — safe to measure once, up front, independent
    // of layout()'s resize cycle above.
    const pathLength = path.getTotalLength();
    gsap.set(path, { strokeDasharray: pathLength, strokeDashoffset: pathLength, transformOrigin: "50% 50%" });

    // A gentle ease (not linear) so the stroke reads as a hand slowing
    // into the first point and out of the last, like someone actually
    // sketching it. fromTo (not to) so every call — first entrance or a
    // later re-entrance — force-resets to fully hidden before drawing,
    // regardless of whatever state the previous play left it in;
    // `overwrite` guards against onEnter/onEnterBack ever overlapping.
    function play() {
      gsap.fromTo(
        path,
        { strokeDashoffset: pathLength },
        { strokeDashoffset: 0, duration: 1.8, ease: "power1.inOut", overwrite: true }
      );
    }

    if (typeof ScrollTrigger === "undefined") {
      play();
      return;
    }
    ScrollTrigger.create({ trigger: word, start: "top 90%", onEnter: play, onEnterBack: play });
  }

  function initWordHighlights() {
    if (typeof gsap === "undefined") return;
    document.querySelectorAll("[data-highlight-word]").forEach(setupWordHighlight);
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
    Animations.initDeadlinesSlides();

    // Page layout is final from here on.
    initScrollReveals();
    Animations.initStatsRings();
    initWordHighlights();
  }

  Object.assign(Animations, { init, scrollTo, animateNumber, fadeSwap, runOnScroll, initWordHighlights });

  // Runs the moment this script executes (script tag sits after all markup,
  // so #hero already exists) — long before the preloader finishes and
  // hands off to init(). See hideHero()'s own comment for why the timing
  // matters.
  hideHero();
})();
