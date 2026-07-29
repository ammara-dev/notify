/** Hamburger nav overlay open/close, plus ScrollSmoother-smoothed in-page anchors. */
(function () {
  "use strict";

  // The fixed logo can end up sitting on top of other content it has no
  // business overlapping — the nav overlay (nowhere for it to sit once
  // that covers the full viewport) and page content sliding past
  // underneath it anywhere below the very top of the page (the hero
  // heading included — it's tall enough that a few hundred px of scroll
  // brings it right under the fixed logo otherwise). Rather than one
  // boolean, this tracks *why* it's hidden as a set of independent reasons
  // (menu open / scrolled away from top) so either can come and go without
  // stomping on the other.
  const logoHideReasons = new Set();

  function updateLogoVisibility() {
    if (!els.siteLogo) return;
    const hidden = logoHideReasons.size > 0;
    els.siteLogo.classList.toggle("opacity-0", hidden);
    els.siteLogo.classList.toggle("pointer-events-none", hidden);
    els.siteLogo.setAttribute("aria-hidden", String(hidden));
    els.siteLogo.tabIndex = hidden ? -1 : 0;
  }

  function setLogoHideReason(reason, active) {
    if (active) logoHideReasons.add(reason);
    else logoHideReasons.delete(reason);
    updateLogoVisibility();
  }

  function setNavOpen(open) {
    els.navTrigger.setAttribute("aria-expanded", String(open));
    els.navTrigger.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    els.siteNav.dataset.open = String(open);
    els.siteNav.setAttribute("aria-hidden", String(!open));
    els.siteNav.classList.toggle("pointer-events-none", !open);
    document.body.classList.toggle("overflow-hidden", open);
    // The logo has nowhere to sit once the overlay covers the full
    // viewport, so it fades out rather than floating on top of the menu —
    // the open overlay shows nothing but the nav links.
    setLogoHideReason("menu", open);
  }

  // Hides the fixed logo for as long as the page is scrolled away from
  // the very top — not just while actively in motion — so it can never
  // end up sitting on top of the hero heading (or anything else sliding
  // past underneath it, footer's own logo mark included) the moment
  // scrolling happens to stop mid-page. It only comes back once the user
  // has scrolled back up to the top.
  // A numeric start/end (no trigger element) pins this to an absolute
  // scroll-position range — the first pixel of the page — rather than any
  // particular section, and works directly off ScrollSmoother's own
  // virtual scroll position (ScrollSmoother syncs the default window
  // scroller automatically) instead of the unsmoothed native scroll event.
  function initLogoAutoHide() {
    if (!els.siteLogo || typeof ScrollTrigger === "undefined") return;

    ScrollTrigger.create({
      start: 0,
      end: 1,
      onLeave: () => setLogoHideReason("scrolled", true),
      onEnterBack: () => setLogoHideReason("scrolled", false),
    });
  }

  function bindNav() {
    if (!els.navTrigger || !els.siteNav) return;
    els.navTrigger.addEventListener("click", () => {
      setNavOpen(els.siteNav.dataset.open !== "true");
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && els.siteNav.dataset.open === "true") setNavOpen(false);
    });
  }

  // Every in-page anchor — nav overlay links, logo, scroll cue, footer
  // links — goes through ScrollSmoother via one shared handler.
  function bindSmoothAnchors() {
    document.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener("click", (e) => {
        const href = link.getAttribute("href");
        if (!href || href === "#") return;
        const target = document.querySelector(href);
        if (!target) return;
        e.preventDefault();
        if (els.siteNav && els.siteNav.dataset.open === "true") setNavOpen(false);
        Animations.scrollTo(href);
      });
    });
  }

  function init() {
    bindNav();
    bindSmoothAnchors();
  }

  Nav.init = init;
  Nav.initLogoAutoHide = initLogoAutoHide;
})();
