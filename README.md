# Notify

A single dashboard for Virtual University of Pakistan students that centralizes LMS activity — assignments, quizzes, notices, fee deadlines, exam schedules, and results — instead of leaving it scattered across five different LMS pages.

> Built for the Code With Affaq Coding Challenge #1.

## What it does

1. **Dashboard overview** — six widgets (assignments, quizzes, notices, pending/completed tasks, results) with counters that animate in as you scroll.
2. **Upcoming deadlines** — a full-screen, scroll-driven sequence: one deadline per pinned slide, crossfading in as you scroll, nearest first, with a color-coded progress rail on the left tracking where you are.
3. **Notifications feed** — a searchable, filterable, sortable log of recent LMS activity.
4. **Statistics** — circular progress rings for assignment completion, pending submissions, quiz participation, and attendance.
5. **FAQ** — an accordion answering the obvious "is this official / does it store my login" questions.
6. **Contact form** — client-side validated, with a simulated success state.

All data is static mock data (`js/data/index.js`) — there's no backend, no database, and no real VU login is ever requested.

## Tech stack

- **HTML5** — semantic structure
- **Tailwind CSS** (Play CDN, no build step) — styling
- **GSAP + ScrollTrigger + ScrollSmoother** — entrance animation, scroll-triggered reveals, counters, circular progress, accordion height animation, and smooth scroll
- **Vanilla JavaScript (ES6)** — all rendering and interaction logic, no framework
- **Fontshare** (Clash Display, General Sans) + **Lucide** icons

No API keys, no server, no database, no localStorage — every reload starts fresh from the mock data.

## File structure

One file per concern, grouped by folder — still zero build step. Classic
(non-module) `<script>` tags share one global scope, so `js/core/namespace.js`
declares a handful of empty objects (`Sections`, `Nav`, `Cursor`, `Utils`,
`Animations`) once, up front, and every other file attaches its public
functions onto one of those — e.g. `Sections.renderStats = renderStats;` —
instead of declaring its own globals. `Data` (`js/data/index.js`) is the one
exception: it's small enough to stay a single file, one IIFE assigned
straight to its own top-level `const`, same as before this was split up.
`index.html`'s `<script>` order encodes the only real dependency rule: the
namespace file first, then anything that reads off `Data`/`Sections`/etc.

```
index.html                     markup for every section
css/style.css                  plain-CSS overrides outside Tailwind's utility scan (nav morph, hover-fill mobile menu, scrollbar, ScrollSmoother wrapper)

js/core/
  preloader.js                 splash screen: wordmark + progress bar, then a scale/fade handoff
  namespace.js                 declares the shared Sections/Nav/Cursor/Utils/Animations objects
  dom.js                       $, els (the shared DOM element cache), cacheEls()
  utils.js                     debounce + date/sort/day-label formatting — Utils.*
  nav.js                       hamburger nav overlay + ScrollSmoother-smoothed in-page anchors — Nav.init()
  cursor.js                    custom pointer: hero spotlight, trailing dot, light/dark theme swap — Cursor.init()

js/data/
  index.js                     all mock data + the activity-type → color/icon/label mapping — Data.*

js/animations/
  core.js                      ScrollSmoother init, hero entrance, scroll reveals, animateNumber/runOnScroll — also where Animations.init() lives
  impact-transition.js         the hero → preview shatter sequence (collision, crack, fall)
  stack-cards.js                notification preview card peel-away
  dashboard.js                  wave parallax, stat-deck shuffle, hand-drawn "semester" highlight
  deadlines.js                   full-screen deadline slides: blur/fade crossfade + synced progress rail
  stats.js                       scroll-gated circular progress ring fill + count-up

js/sections/                  one module per page section — renders its own markup from js/data and wires its own interaction
  preview.js                    notification-type preview cards
  dashboard.js                  "at a glance" stat deck
  deadlines.js                  upcoming deadlines timeline
  feed.js                       notifications feed + search/filter/sort
  stats.js                      circular progress statistics
  faq.js                        FAQ accordion
  contact.js                    contact form validation + simulated submit

js/main.js                     entry point — cacheEls(), then wires every module above together on DOMContentLoaded
```

## Design system

- **Color**: a warm dark base (`ink` / `paper` / `gold`) carried over as the brand identity, extended with four muted semantic accents — one per LMS activity type — so color-coding stays consistent everywhere it appears (badges, icons, timeline dots, progress rings):
  - `gold` → assignments (also the primary accent/CTA color)
  - `teal` → quizzes
  - `sage` → notices
  - `rust` → fee reminders (deliberately the "urgency" tone)
  - `violet` → results / exams
- **Spacing**: every section shares `.section-pad` (`px-6 md:px-12 py-20 md:py-28`); cards share `.card` / `.card-hover`; buttons share `.btn-primary` / `.btn-secondary` — defined once in `index.html`'s Tailwind config block rather than improvised per section.
- **Nav**: no header bar — just a logo and a hamburger toggle, both floating independently over the page. Opening the menu fades the logo out and reveals a full-screen overlay where each link is an equal-height row that fills with color top-to-bottom on hover/focus.

## Running it locally

No build step required. Either:

- Open `index.html` directly in a browser, or
- Serve the folder with any static server, e.g. `npx serve .`

## Deploying

Static files only — drag-and-drop or connect the repo to Vercel, Netlify, or GitHub Pages. No environment variables or build command needed.
