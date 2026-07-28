/**
 * Shared DOM element cache. `cacheEls()` runs once, from js/main.js's
 * init(), right after DOMContentLoaded; every section/animation module
 * that needs an element reads it off `els` from then on rather than
 * re-querying the DOM itself.
 */
const $ = (sel) => document.querySelector(sel);
const els = {};

function cacheEls() {
  Object.assign(els, {
    navTrigger: $("#nav-trigger"),
    siteNav: $("#site-nav"),
    siteLogo: $("#site-logo"),

    stackCards: $("#stack-cards"),
    dashboardStack: $("#dashboard-stack"),
    timelineList: $("#timeline-list"),

    notifSearch: $("#notif-search"),
    notifSort: $("#notif-sort"),
    notifFilters: $("#notif-filters"),
    notifEmpty: $("#notif-empty"),
    notifList: $("#notif-list"),

    statsGrid: $("#stats-grid"),
    faqList: $("#faq-list"),

    contactForm: $("#contact-form"),
    contactName: $("#contact-name"),
    contactEmail: $("#contact-email"),
    contactMessage: $("#contact-message"),
    contactSuccess: $("#contact-success"),
    contactReset: $("#contact-reset"),
  });
}
