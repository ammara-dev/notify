/**
 * Upcoming deadlines: one deadline per full-screen pinned slide,
 * crossfading (blur + opacity) as the user scrolls, with a color-coded
 * progress rail on the left synced to scroll position. Structurally the
 * same "tall track + sticky stage + scrubbed timeline" recipe as
 * js/animations/stack-cards.js, just with a blur/fade "blink" transition
 * instead of a slide-up, and HOLD-dominant timing (each slide sits still
 * and legible for most of its own range) rather than continuous motion —
 * these slides carry real text to read, the preview cards don't.
 *
 * Inspired by a CSS `animation-timeline`/`view-timeline` scroll-snap demo,
 * recreated with GSAP + ScrollTrigger instead of native scroll-driven
 * CSS animations: those aren't supported in every browser this site needs
 * to run in (the reference itself needs a polyfill for Firefox), and GSAP
 * is already this project's one motion engine everywhere else — staying
 * on it keeps this section consistent with the impact/stack-cards
 * sequences rather than introducing a second, less-supported mechanism
 * for one section.
 */
(function () {
  "use strict";

  function initDeadlinesSlides() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    const track = document.getElementById("deadlines-track");
    const slides = Array.from(document.querySelectorAll("#deadlines-slides .deadline-slide"));
    const railFill = document.getElementById("deadlines-rail-fill");
    const dots = Array.from(document.querySelectorAll(".deadlines-rail-dot"));
    if (!track || !slides.length) return;

    // How much scroll each slide gets to itself, in vh — generous enough
    // to actually read the deadline before the next one crossfades in.
    const VH_PER_SLIDE = 90;
    track.style.height = slides.length * VH_PER_SLIDE + "vh";

    const n = slides.length;
    const step = 100 / n;
    // Fraction of one slide's own step spent crossfading at each boundary
    // it shares with a neighbor — the rest of the step is a plain, static
    // hold. Both the outgoing and incoming slide's tweens are placed at
    // the exact same timeline position with the exact same duration (see
    // the loop below), so they fade through each other rather than
    // handing off edge-to-edge.
    const EDGE = 0.3;

    gsap.set(slides.slice(1), { opacity: 0, filter: "blur(18px)", scale: 1.04 });

    function setActiveDot(index) {
      dots.forEach((dot, i) => {
        const color = dot.dataset.color;
        const active = i === index;
        dot.classList.toggle(`border-${color}`, active);
        dot.classList.toggle(`border-${color}/40`, !active);
        dot.classList.toggle(`bg-${color}`, active);
        dot.classList.toggle("bg-ink", !active);
        dot.classList.toggle("scale-125", active);
      });
    }
    setActiveDot(0);

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: track,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.6,
        onUpdate: (self) => {
          if (railFill) railFill.style.height = self.progress * 100 + "%";
          setActiveDot(Math.min(n - 1, Math.floor(self.progress * n)));
        },
      },
    });

    slides.forEach((slide, i) => {
      const rangeStart = i * step;

      if (i > 0) {
        tl.to(
          slide,
          { opacity: 1, filter: "blur(0px)", scale: 1, duration: step * EDGE, ease: "power2.out" },
          rangeStart - step * EDGE
        );
      }
      if (i < n - 1) {
        tl.to(
          slide,
          { opacity: 0, filter: "blur(18px)", scale: 1.04, duration: step * EDGE, ease: "power1.in" },
          rangeStart + step - step * EDGE
        );
      }
    });
  }

  Animations.initDeadlinesSlides = initDeadlinesSlides;
})();
