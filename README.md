# Notify

A single dashboard for Virtual University of Pakistan students that centralizes LMS activity — assignments, quizzes, notices, fee deadlines, exam schedules, and results — instead of leaving it scattered across five different LMS pages.

> Built for the Code With Affaq Coding Challenge #1.

## What it does

1. **Dashboard overview** — six widgets (assignments, quizzes, notices, pending/completed tasks, results) with counters that animate in as you scroll.
2. **Upcoming deadlines timeline** — every assignment, quiz, fee due date, and exam ahead, nearest first, color-coded by type.
3. **Notifications feed** — a searchable, filterable, sortable log of recent LMS activity.
4. **Statistics** — circular progress rings for assignment completion, pending submissions, quiz participation, and attendance.
5. **FAQ** — an accordion answering the obvious "is this official / does it store my login" questions.
6. **Contact form** — client-side validated, with a simulated success state.

All data is static mock data (`js/data.js`) — there's no backend, no database, and no real VU login is ever requested.

## Tech stack

- **HTML5** — semantic structure
- **Tailwind CSS** (Play CDN, no build step) — styling
- **GSAP + ScrollTrigger** — entrance animation, scroll-triggered reveals, counters, circular progress, accordion height animation
- **Lenis** — smooth scroll
- **Vanilla JavaScript (ES6)** — all rendering and interaction logic, no framework
- **Fontshare** (Clash Display, General Sans) + **Lucide** icons

No API keys, no server, no database, no localStorage — every reload starts fresh from the mock data.

## File structure

```
index.html              markup for every section
css/style.css            plain-CSS overrides outside Tailwind's utility scan (nav morph, hover-fill mobile menu, scrollbar, Lenis baseline)
js/data.js                all mock data + the activity-type → color/icon/label mapping
js/preloader.js           splash screen: wordmark + progress bar, then a scale/fade handoff
js/animations.js          GSAP/ScrollTrigger reveals, Lenis init, number counter, scroll-triggered trigger helper
js/main.js                renders every section from data.js and wires up all interaction (nav, search/filter/sort, accordion, form validation)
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
