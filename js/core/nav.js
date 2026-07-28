/** Hamburger nav overlay open/close, plus ScrollSmoother-smoothed in-page anchors. */
(function () {
  "use strict";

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
    if (els.siteLogo) {
      els.siteLogo.classList.toggle("opacity-0", open);
      els.siteLogo.classList.toggle("pointer-events-none", open);
      els.siteLogo.setAttribute("aria-hidden", String(open));
      els.siteLogo.tabIndex = open ? -1 : 0;
    }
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
})();
