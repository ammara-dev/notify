/**
 * Every other module in js/ attaches its public functions onto one of these
 * shared objects instead of declaring its own top-level globals. Each file
 * still wraps its own internals in an IIFE (helpers stay private to that
 * file); only what a module explicitly assigns here — e.g.
 * `Sections.renderStats = renderStats;` — is visible to the rest of the app.
 *
 * Declared once, first, as plain top-level `const`s. Classic (non-module)
 * <script> tags in the same document share one global scope, so every
 * later script sees these same bindings without an import/export step —
 * that's what keeps this project buildless (see README: open index.html
 * directly, no bundler).
 *
 * `Animations` lives here too, even though js/animations/core.js does most
 * of the attaching — its individual pieces (impact-transition.js,
 * stack-cards.js, dashboard.js) are separate files/IIFEs and all need the
 * same empty object to attach onto, so it has to exist before any of them
 * run. `Data` (js/data/index.js) is the one exception: it's still a single
 * file, one IIFE, assigned straight to its own top-level const — nothing
 * about this refactor touches it, so it didn't need to move here.
 *
 * Another deliberate exception: js/core/dom.js's `els` (the DOM element
 * cache) and `$`/`cacheEls` stay bare top-level bindings rather than living
 * under a namespace object — `els` is a single, unambiguously-named
 * singleton that nearly every module reads (`els.statsGrid`,
 * `els.faqList`, ...), and routing every one of those through e.g.
 * `DOM.els.statsGrid` would add a layer of indirection without adding any
 * real clarity.
 */
const Sections = {};
const Nav = {};
const Cursor = {};
const Utils = {};
const Animations = {};
