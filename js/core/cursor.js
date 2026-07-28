/**
 * Everything about the custom pointer: the shared "spotlight follows
 * cursor" mechanic (used by both the hero background grid and the hero
 * heading highlight), the trailing dot itself, and the light/dark theme
 * swap as the page scrolls over light-background sections.
 */
(function () {
  "use strict";

  // Shared "spotlight follows cursor" wiring: smooths cursor position via
  // GSAP quickTo (so it trails slightly instead of snapping to the raw
  // mouse position), writes it to --spot-x/--spot-y on `target` for its own
  // CSS mask to read, and fades `target`'s opacity in while the pointer is
  // over `container` / back out when it leaves. `target` stays fully
  // hidden (opacity 0, set in its own CSS) until the first pointermove —
  // nothing here runs on its own. Used by both the hero background grid
  // and the heading spotlight; each supplies its own masked-and-colored
  // `target` element, this just drives the shared position/visibility.
  //
  // `options.isActive(e)` narrows *where inside container* counts as "over
  // the spotlight" — without it, any pointermove anywhere in container
  // reveals the spotlight (the hero grid's case: the whole hero background
  // is a fair target). The heading spotlight needs tighter scoping, since
  // `container` there is the heading's overall box, not its actual glyphs.
  // `options.onToggle(active)` fires on every reveal/hide, so callers can
  // sync unrelated UI (the custom cursor hiding itself under the heading
  // spotlight) without this helper knowing anything about that cursor.
  function bindPointerSpotlight(container, target, smoothDuration, options = {}) {
    if (typeof gsap === "undefined" || !container || !target) return;
    const isActive = options.isActive || (() => true);
    const onToggle = options.onToggle || (() => {});

    const pos = { x: 0, y: 0 };
    const setX = gsap.quickTo(pos, "x", {
      duration: smoothDuration,
      ease: "power3",
      onUpdate: () => target.style.setProperty("--spot-x", pos.x + "px"),
    });
    const setY = gsap.quickTo(pos, "y", {
      duration: smoothDuration,
      ease: "power3",
      onUpdate: () => target.style.setProperty("--spot-y", pos.y + "px"),
    });

    let revealed = false;
    const hide = () => {
      if (!revealed) return;
      revealed = false;
      gsap.to(target, { opacity: 0, duration: 0.6, ease: "power2.out" });
      onToggle(false);
    };

    container.addEventListener("pointermove", (e) => {
      if (!isActive(e)) {
        hide();
        return;
      }
      const rect = container.getBoundingClientRect();
      setX(e.clientX - rect.left);
      setY(e.clientY - rect.top);
      if (!revealed) {
        revealed = true;
        gsap.to(target, { opacity: 1, duration: 0.6, ease: "power2.out" });
        onToggle(true);
      }
    });
    container.addEventListener("pointerleave", hide);
  }

  function initHeroGrid() {
    const hero = document.getElementById("hero");
    const grid = hero ? hero.querySelector(".hero-grid") : null;
    bindPointerSpotlight(hero, grid, 0.5);
  }

  // Exclusive to the hero heading — the duplicate #hero-heading-spot layer
  // (gold background, black text) is what actually renders the highlight;
  // this just points the shared cursor-follow mask at it. A little snappier
  // (0.35s vs the grid's 0.5s) since it's tracking across letter-sized
  // targets rather than a broad background.
  //
  // container is #hero-heading-wrap, which (being a normal block-level box)
  // spans the full heading column width even on short lines like "A" — so
  // isActive narrows "active" down to pointer events that actually
  // originate from one of #hero-heading's line spans (each sized to its
  // own text via `w-fit`), not just anywhere inside that wider box.
  // onToggle hides the custom cursor for exactly as long as the spotlight
  // is showing, so the two never render on top of each other.
  function initHeroHeadingSpotlight() {
    const wrap = document.getElementById("hero-heading-wrap");
    const spot = document.getElementById("hero-heading-spot");
    const cursor = document.getElementById("custom-cursor");
    bindPointerSpotlight(wrap, spot, 0.35, {
      isActive: (e) => !!(e.target && e.target.closest && e.target.closest("#hero-heading > span")),
      onToggle: (active) => {
        if (cursor) cursor.classList.toggle("is-suppressed", active);
      },
    });
  }

  // ---------- Custom cursor ----------

  // Desktop-only trailing dot, gated on an actual capability check rather
  // than screen width — a fine pointer with real hover support is what a
  // mouse cursor needs, and reduced-motion opts out of the trailing
  // animation entirely. Nothing here runs at all if any of those don't
  // hold, so touch/coarse-pointer devices never pay for the listeners and
  // keep their native cursor untouched.
  function initCustomCursor() {
    const cursor = document.getElementById("custom-cursor");
    if (!cursor || typeof gsap === "undefined" || !window.matchMedia) return;

    const canUseCustomCursor = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)"
    ).matches;
    if (!canUseCustomCursor) return;

    document.documentElement.classList.add("has-custom-cursor");

    // GSAP writes x/y straight to the element's transform every frame —
    // no CSS transition involved — so the easing here is the only easing;
    // see the CSS comment on #custom-cursor for why the two are kept apart.
    const setX = gsap.quickTo(cursor, "x", { duration: 0.15, ease: "power3" });
    const setY = gsap.quickTo(cursor, "y", { duration: 0.15, ease: "power3" });

    // No separate hover state on purpose: the dot stays the same solid
    // filled circle over every interactive element (nav links, the
    // hamburger menu, buttons, cards) rather than swapping to an
    // outlined/hollow ring on hover — see the CSS comment on #custom-cursor.
    let revealed = false;
    window.addEventListener("pointermove", (e) => {
      setX(e.clientX);
      setY(e.clientY);
      if (!revealed) {
        revealed = true;
        cursor.classList.add("is-visible");
      }
    });

    // Pointer leaving the whole viewport (e.g. off the top into the
    // browser chrome) — hide rather than leaving the dot stranded at the
    // last known position.
    document.addEventListener("mouseleave", () => cursor.classList.remove("is-visible"));
    document.addEventListener("mouseenter", () => {
      if (revealed) cursor.classList.add("is-visible");
    });
  }

  // ---------- Custom cursor: background-aware color ----------

  // Any current or future section opts in to the "light" cursor theme by
  // adding data-cursor-theme="light" (see #dashboard in index.html) — this
  // is the only code that needs to exist for that; no per-section wiring.
  // Toggles a class on the cursor itself rather than recoloring by hit-
  // testing whatever's directly under the pointer, since every themed
  // section is full-bleed width — "any part of this section is currently
  // on screen" is a cheap, reliable stand-in for "what's under the
  // cursor" via ScrollTrigger, without running elementFromPoint() on every
  // pointermove. Deliberately "top bottom"/"bottom top" (the section is
  // visible at all) rather than a narrower centered range: a centered
  // range exits as soon as the section's own midpoint scrolls past the
  // viewport's center, which for a section shorter than the viewport
  // flips the cursor back to gold while its gold background still fills
  // the entire screen.
  function initCursorThemeSwitch() {
    const cursor = document.getElementById("custom-cursor");
    if (!cursor || typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    document.querySelectorAll('[data-cursor-theme="light"]').forEach((section) => {
      ScrollTrigger.create({
        trigger: section,
        start: "top bottom",
        end: "bottom top",
        onEnter: () => cursor.classList.add("on-light"),
        onEnterBack: () => cursor.classList.add("on-light"),
        onLeave: () => cursor.classList.remove("on-light"),
        onLeaveBack: () => cursor.classList.remove("on-light"),
      });
    });
  }

  function init() {
    initHeroGrid();
    initHeroHeadingSpotlight();
    initCustomCursor();
    initCursorThemeSwitch();
  }

  Cursor.init = init;
})();
