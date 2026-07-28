/**
 * Everything animation-related scoped to the #dashboard section: the wave
 * parallax background and the shuffle/stack stat deck. Two independent
 * pieces (no shared private state between them) grouped in one file
 * because they're both about the same section — each calls back into
 * js/animations/core.js's shared `Animations.runOnScroll` /
 * `Animations.animateNumber` rather than a bare local reference, since
 * those live in a different file/closure now. The hand-drawn word
 * highlight (used here on "semester" and reused on every other major
 * section heading) now lives in js/animations/core.js as
 * `Animations.initWordHighlights` — it's no longer specific to this
 * section, so it moved out to the shared file.
 */
(function () {
  "use strict";

  // ---------- Wave parallax background ----------
  //
  // Unlike the impact/stack sequences, #dashboard isn't pinned/sticky —
  // it's a normal in-flow section, so "parallax" here is just each wave
  // layer translating a different distance across the same scroll range
  // (trigger enters at the bottom of the viewport, ends at the top), the
  // same idea as the reference's per-layer scroll multiplier, driven
  // through ScrollTrigger/scrub instead of a raw scroll listener so it
  // stays in sync with ScrollSmoother's smoothed scroll position rather
  // than the raw (unsmoothed) window.scrollY the reference reads directly.
  function initDashboardWaves() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    const section = document.getElementById("dashboard");
    const waves = document.getElementById("dashboard-waves");
    const layers = waves ? Array.from(waves.querySelectorAll("[data-wave-layer]")) : [];
    if (!section || !waves || !layers.length) return;

    // Hidden until the section is actually on screen, then a quick one-shot
    // fade — "visible as soon as the section enters the viewport" — kept
    // separate from the scrubbed drift below so the reveal always finishes
    // in the same 0.6s regardless of how fast the user scrolls past it.
    gsap.set(waves, { opacity: 0 });
    Animations.runOnScroll(
      waves,
      () => gsap.to(waves, { opacity: 1, duration: 0.6, ease: "power1.out" }),
      "top bottom"
    );

    // Travel distance in px per layer, back to front — the "depth" comes
    // entirely from how far each one moves over the identical scroll range,
    // not from any per-layer trigger of its own.
    const TRAVEL = { back: 16, mid: 36, front: 62 };

    layers.forEach((layer) => {
      const distance = TRAVEL[layer.dataset.waveLayer] ?? 32;
      gsap.fromTo(
        layer,
        { y: -distance },
        {
          y: distance,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    });
  }

  // ---------- Dashboard stat cards: shuffle/stack deck ----------
  //
  // Studied (not copied) from a radio-input CSS deck: one card "checked"
  // at a time reads as the top of the stack — its own tilt straightens out
  // and its content reveals — while every other card keeps its own resting
  // tilt and recedes behind it, z-index cascading down the further a card
  // sits from the active one in sequence. Recreated with a plain `current`
  // index and GSAP instead of :checked/:has() chains (the reference's own
  // "buggy going backwards" caveat is exactly the kind of edge case a real
  // index variable sidesteps): every card is absolute/inset-0 (all six
  // stacked at the identical spot, see the .stat-card markup in
  // js/sections/dashboard.js's renderDashboard), each carrying its own
  // data-rest-angle for what it looks like while *not* active.
  //
  // Replaces the earlier hover-driven arc/fan: with 6 stat numbers that
  // actually need to be read, showing all of them at once and expecting
  // hover to surface each one didn't work — a deck shows exactly one,
  // fully sized and legible, and works identically at every breakpoint
  // (no lg:-only gating needed, unlike the fan).
  const STACK_TRANSITION_MS = 550;

  function initDashboardStack() {
    if (typeof gsap === "undefined") return;

    const stack = document.getElementById("dashboard-stack");
    const cards = stack ? Array.from(stack.querySelectorAll(".stat-card")) : [];
    const prevBtn = document.getElementById("stack-prev");
    const nextBtn = document.getElementById("stack-next");
    const counterEl = document.getElementById("stack-counter");
    if (!stack || !cards.length) return;

    const n = cards.length;
    let current = 0;
    let animating = false;

    // How far *forward* (wrapping) card i sits from the active one — the
    // reference's own z-index cascade is keyed off this same "next, next
    // +1, next+2…" distance, not raw index difference, so the upcoming
    // card in sequence is always the one peeking out most from behind.
    function forwardDistance(i) {
      return (i - current + n) % n;
    }

    function apply(animate) {
      cards.forEach((card, i) => {
        const restAngle = parseFloat(card.dataset.restAngle) || 0;
        const isActive = i === current;
        gsap.to(card, {
          rotation: isActive ? 0 : restAngle,
          scale: isActive ? 1 : 0.94,
          zIndex: isActive ? n + 1 : n - forwardDistance(i),
          duration: animate ? STACK_TRANSITION_MS / 1000 : 0,
          ease: "back.out(1.6)",
        });
        gsap.to(card.querySelectorAll(".stat-card-fade"), {
          opacity: isActive ? 1 : 0,
          y: isActive ? 0 : 14,
          duration: animate ? 0.4 : 0,
          delay: animate && isActive ? 0.18 : 0,
          ease: "power2.out",
          overwrite: true,
        });
      });
      if (counterEl) counterEl.textContent = `${current + 1} / ${n}`;
    }

    function goTo(index, animate) {
      if (animating && animate) return;
      current = ((index % n) + n) % n;
      if (animate) {
        animating = true;
        gsap.delayedCall(STACK_TRANSITION_MS / 1000, () => (animating = false));
      }
      apply(animate);

      const counterValueEl = cards[current].querySelector(".counter-value");
      if (counterValueEl) {
        // Recounts from 0 every time this card becomes active (not just
        // the first time it's scrolled into view) — each shuffle is its
        // own small reveal moment, matching the reference's own habit of
        // re-running its reveal choreography on every activation.
        counterValueEl.textContent = "0";
        Animations.animateNumber(counterValueEl, parseFloat(counterValueEl.dataset.target), 0, 1.1);
      }
    }

    apply(false);
    if (prevBtn) prevBtn.addEventListener("click", () => goTo(current - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => goTo(current + 1, true));

    // The very first activation waits for the deck to actually be on
    // screen, same as every other count-up on this page; every later one
    // is a direct response to a click, so it never needs to wait.
    Animations.runOnScroll(stack, () => goTo(0, true), "top 85%");
  }

  Object.assign(Animations, { initDashboardWaves, initDashboardStack });
})();
