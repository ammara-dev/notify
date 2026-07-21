# TrueCost

A single-page, scroll-based tool that converts money into hours-of-work — a behavioral-economics nudge that reframes prices in the one currency that's never abstract: your time.

> "A tool that shows you what your money really costs — not in Rupees, but in hours of your life."

## What it does

1. You enter your income once (monthly salary + hours/day + days/week, or a direct hourly rate).
2. Type any price and instantly see how many minutes, hours, workdays, or months of work it costs.
3. Explore preset everyday purchases (coffee, rent, a new phone) with the same lens.
4. Add recurring subscriptions/bills and see their quiet yearly cost add up.
5. Everything is saved to `localStorage` — nothing ever leaves your browser. No login, no backend, no tracking.

## Tech stack

- **HTML5** — structure
- **Tailwind CSS** (Play CDN, no build step) — styling
- **GSAP + ScrollTrigger** — scroll reveals and animated counters
- **Lenis** — smooth scroll
- **Vanilla JavaScript** — all calculation and app logic, no framework
- **localStorage** — persistence, entirely client-side
- **Fontshare** (Clash Display, General Sans) + **Lucide** icons

No API keys, no server, no database.

## File structure

```
index.html              markup for all 7 sections
css/style.css            plain-CSS overrides that sit outside Tailwind's utility scan
js/calculator.js         pure math: hourly rate + price→time conversion (no DOM, no copy)
js/copy.js               all behavioral text strings, kept separate from logic
js/storage.js             localStorage get/set helpers
js/animations.js          GSAP/ScrollTrigger reveals, Lenis init, number counter
js/main.js                 wires calculator + copy + storage + animations to the DOM
```

`copy.js` is intentionally isolated from `calculator.js` — tone can be edited without ever touching the math, and the math can be unit-tested without any strings attached.

## Running it locally

No build step is required. Either:

- Open `index.html` directly in a browser, or
- Serve the folder with any static server, e.g.:

  ```
  npx serve .
  ```

Both work identically since there's no bundler and no backend.

## Design notes

- **Tone**: every result line *describes*, never *instructs* — no "you shouldn't buy this," only "here's what this costs you." Copy is tiered by magnitude (trivial → light → moderate → heavy → recurring) so small purchases don't get moralized and large ones aren't glossed over.
- **Persistence**: on return visits, a saved hourly rate is restored automatically and the converter unlocks immediately — no re-onboarding.
- **Guardrail**: a visible "For reflection, not financial advice" disclaimer sits in the footer; no investment-return comparisons are made anywhere in the app.

## Deploying

Static files only — drag-and-drop or connect the repo to Vercel, Netlify, or GitHub Pages. No environment variables or build command needed.
