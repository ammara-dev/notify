/** Hamburger nav overlay open/close, plus ScrollSmoother-smoothed in-page anchors. */
(function () {
  "use strict";

  // The fixed logo can end up sitting on top of other content it has no
  // business overlapping — the nav overlay (nowhere for it to sit once
  // that covers the full viewport), page content sliding past underneath
  // it while the user is mid-scroll, and the footer's own logo mark lower
  // on the page. Rather than one boolean, this tracks *why* it's hidden as
  // a set of independent reasons (menu open / actively scrolling / footer
  // in view) so any one of them can come and go without stomping on the
  // others — e.g. scrolling stopping while the footer is still on screen
  // must leave it hidden, not reveal it just because "scrolling" cleared.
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

  // Hides the fixed logo for as long as the page is actively scrolling
  // (so it never gets caught overlapping whatever content is sliding past
  // underneath it — see the comment above logoHideReasons), and again
  // whenever the footer — which carries its own "Notify" logo mark — is
  // on screen, so the two logos are never both visible at once. GSAP's
  // own scrollStart/scrollEnd events are used instead of a raw window
  // "scroll" listener because ScrollSmoother drives scroll via its own
  // eased transform; ScrollTrigger's events are what stay in sync with
  // that instead of firing off the (unsmoothed) native scroll position.
  function initLogoAutoHide() {
    if (!els.siteLogo) return;

    if (typeof ScrollTrigger !== "undefined") {
      ScrollTrigger.addEventListener("scrollStart", () => setLogoHideReason("scrolling", true));
      ScrollTrigger.addEventListener("scrollEnd", () => setLogoHideReason("scrolling", false));
    }

    const footer = document.querySelector("footer");
    if (footer && "IntersectionObserver" in window) {
      const observer = new IntersectionObserver(
        (entries) => entries.forEach((entry) => setLogoHideReason("footer", entry.isIntersecting)),
        { threshold: 0.15 }
      );
      observer.observe(footer);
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
  Nav.initLogoAutoHide = initLogoAutoHide;
})();
