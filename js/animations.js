/**
 * Motion layer: Lenis smooth scroll, GSAP hero entrance, ScrollTrigger
 * reveals for every `.reveal` element, and a reusable number-counter.
 */
const Animations = (() => {
  let lenis = null;

  function initLenis() {
    if (typeof Lenis === "undefined") return;
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    if (window.gsap && window.ScrollTrigger) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }

  function scrollTo(target) {
    if (lenis) {
      lenis.scrollTo(target, { duration: 1.2 });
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

  // ---------- Impact transition (hero -> preview) ----------

  // How far through the pinned scroll range (0-100, matching the timeline's
  // own duration units below) the two halves finish converging and the
  // collision fires. The remaining range after it is just the settled,
  // fully-readable title sitting still before the section unpins — a
  // deliberate beat so the impact doesn't happen right as the next section
  // shoves it off-screen.
  const IMPACT_PROGRESS = 68;

  /**
   * "WHAT" / "YOU'LL SEE" enter from opposite edges of the viewport and
   * converge as the user scrolls — position is driven entirely by scroll
   * (scrub), not time, so scrolling back apart is just as valid as scrolling
   * together. The convergence tween's own duration units (0-100) double as
   * a percentage of the pinned scroll range; IMPACT_PROGRESS marks the exact
   * point the halves meet and the collision burst fires.
   *
   * The burst fires via a `.call()` *inside this same timeline*, at that
   * exact position — not a separate ScrollTrigger watching raw scroll
   * position. That distinction matters: `scrub: 1.1` below means the
   * timeline's own playhead lags the raw scroll position by up to ~1.1s of
   * smoothing (that lag is what makes the motion feel smooth rather than
   * glued to the scrollbar). A separate trigger keyed to raw scroll would
   * fire the instant the user scrolls past the threshold, while the
   * lagged/smoothed text was still visibly catching up — exactly the "burst
   * appears before the halves actually touch" bug this replaced. Calling
   * fireImpactBurst() from inside the scrubbed timeline itself means it
   * only runs when *this timeline's own playhead* — the same one driving
   * the visible x position — reaches that point, so the two can't desync.
   */
  function initImpactSection() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    const section = document.getElementById("impact");
    const left = document.getElementById("impact-left");
    const right = document.getElementById("impact-right");
    const ring = document.getElementById("impact-ring");
    if (!section || !left || !right) return;

    // Measured, not a guessed vw percentage — a fixed vw offset either
    // wastes scroll range on excess margin or (as first tried, at 46vw)
    // isn't quite enough to clear the viewport for wider text/narrower
    // screens. Measuring each half's actual resting position and computing
    // exactly how far it needs to travel to clear its own edge guarantees
    // "begins outside the viewport" regardless of text width or screen size.
    const OFF_SCREEN_MARGIN = 60; // extra px of clearance past the edge
    const leftRest = left.getBoundingClientRect();
    const rightRest = right.getBoundingClientRect();
    const xLeftStart = -(leftRest.right + OFF_SCREEN_MARGIN);
    const xRightStart = window.innerWidth - rightRest.left + OFF_SCREEN_MARGIN;

    gsap.set(left, { x: xLeftStart, opacity: 0 });
    gsap.set(right, { x: xRightStart, opacity: 0 });
    // Idle state for the shockwave ring — invisible until fireImpactBurst()
    // animates it. Without this it'd sit at its bare-HTML resting size
    // (scale 1, opacity 1: fully visible) as a small static gold circle
    // the whole time, not just at the moment of collision.
    if (ring) gsap.set(ring, { opacity: 0, scale: 0.4 });

    const tl = gsap.timeline({
      scrollTrigger: {
        id: "impact-main",
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        // Seconds of smoothing between raw scroll position and the
        // timeline's playhead — higher than a typical scrub value on
        // purpose, so the halves drift toward each other with a heavier,
        // more deliberate feel instead of tracking the scrollbar 1:1.
        scrub: 1.1,
      },
    });

    tl
      // sine.in: a rounder, gentler acceleration curve than the power
      // eases — reads as smoother/more premium, still clearly gaining
      // speed into the collision rather than moving at a constant rate.
      .to(left, { x: 0, duration: IMPACT_PROGRESS, ease: "sine.in" }, 0)
      .to(right, { x: 0, duration: IMPACT_PROGRESS, ease: "sine.in" }, 0)
      .to([left, right], { opacity: 1, duration: IMPACT_PROGRESS * 0.25, ease: "power1.out" }, 0)
      // Fires exactly when the convergence tweens above complete — see the
      // function comment above for why this has to live inside the same
      // scrubbed timeline rather than a separately-triggered callback.
      // Direction-gated so it only fires scrolling forward through this
      // point, not on every small back-and-forth wiggle if the user
      // hovers the scrollbar right at the threshold; scrolling back above
      // it and returning re-arms it, same as a fresh forward pass.
      .call(
        () => {
          if (!tl.scrollTrigger || tl.scrollTrigger.direction === 1) fireImpactBurst();
        },
        [],
        IMPACT_PROGRESS
      )
      // Padding tween so the timeline's total length is 100 units even
      // though the visible motion finishes at IMPACT_PROGRESS — the extra
      // (100 - IMPACT_PROGRESS) units are what hold the settled title still
      // for the rest of the pin.
      .to({}, { duration: 100 - IMPACT_PROGRESS });
  }

  function fireImpactBurst() {
    const flash = document.getElementById("impact-flash");
    const ring = document.getElementById("impact-ring");
    const stage = document.getElementById("impact-stage");

    gsap.killTweensOf([flash, ring, stage]);

    if (flash) {
      gsap.timeline()
        .set(flash, { opacity: 0 })
        .to(flash, { opacity: 0.85, duration: 0.06, ease: "power1.in" })
        .to(flash, { opacity: 0, duration: 0.35, ease: "power2.out" });
    }

    if (ring) {
      gsap.fromTo(
        ring,
        { scale: 0.4, opacity: 0.9 },
        { scale: 16, opacity: 0, duration: 0.9, ease: "power2.out" }
      );
    }

    // Screen shake: a handful of small, quickly-decaying random offsets on
    // the pinned stage itself (not the page/body), so the nav above it and
    // the scrollbar stay put — only the impact zone rattles.
    if (stage) {
      const shake = gsap.timeline();
      const kicks = [
        [-14, 6], [12, -9], [-10, 7], [7, -5], [-4, 3], [2, -1],
      ];
      kicks.forEach(([x, y]) => shake.to(stage, { x, y, duration: 0.045, ease: "power1.out" }));
      shake.to(stage, { x: 0, y: 0, duration: 0.08, ease: "power1.out" });
    }

    spawnDebris();
  }

  /**
   * Canvas-drawn debris burst — small rotating rectangles (brick/concrete
   * fragments, not sparkles) flung outward from center with gravity and
   * air drag, fading as they go. Canvas instead of DOM nodes so 50+
   * particles cost one clear+redraw per frame rather than 50 separately
   * animated elements; the rAF loop stops itself once every particle's
   * life reaches 0, so nothing keeps running after the burst finishes.
   */
  function spawnDebris() {
    const canvas = document.getElementById("impact-canvas");
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext("2d");

    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = rect.width / 2;
    const cy = rect.height / 2;
    // Muted concrete/ink tones with the odd gold spark — reads as debris,
    // not confetti.
    const colors = ["#9a958c", "#4a4038", "#201f1c", "#d9a94e"];
    const weights = [0.35, 0.3, 0.25, 0.1]; // gold sparks are rare accents
    const pickColor = () => {
      const r = Math.random();
      let sum = 0;
      for (let i = 0; i < colors.length; i++) {
        sum += weights[i];
        if (r <= sum) return colors[i];
      }
      return colors[0];
    };

    const particles = Array.from({ length: 48 }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 7;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2.5, // slight upward bias, like real debris
        size: 2 + Math.random() * 4,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.35,
        color: pickColor(),
        life: 1,
      };
    });

    function tick() {
      ctx.clearRect(0, 0, rect.width, rect.height);
      let alive = false;
      particles.forEach((p) => {
        if (p.life <= 0) return;
        alive = true;
        p.vy += 0.28; // gravity
        p.vx *= 0.97; // air drag
        p.vy *= 0.98;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        p.life -= 0.02;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });
      if (alive) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, rect.width, rect.height);
      }
    }
    tick();
  }

  function init() {
    initLenis();
    initHero();
    initScrollReveals();
    initImpactSection();
  }

  return { init, scrollTo, animateNumber, fadeSwap, runOnScroll };
})();
