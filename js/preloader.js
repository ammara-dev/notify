/**
 * Splash preloader shown before the real site appears: "TrueCost" fills in,
 * letter by letter, with a rising liquid wave, then zooms/fades away to
 * reveal the page underneath. Vanilla JS + GSAP only — no framework.
 *
 * Ported from a React/GSAP component. Kept: per-letter wave-fill clipping
 * (the actual visual mechanic), the closing zoom/fade, and the zoom
 * converging on one specific letter's measured position (here, the
 * closing "t" of "TrueCost") rather than a generic centered scale.
 * Dropped: the other site's React Context "handoff to a smiley" step —
 * TrueCost's preloader has no such element to hand off to, so the overlay
 * just fades away to reveal the page underneath once the zoom is under way.
 *
 * Measurement is a deliberate hybrid, tuned after two failed attempts:
 *  - Horizontal position per letter comes from SVG's getExtentOfChar on the
 *    real rendered baseText. Canvas 2D text shaping kerns this custom
 *    display font slightly differently than native SVG <text>, which
 *    showed up as a visibly misaligned "r".
 *  - Vertical ink bounds per letter come from Canvas 2D's
 *    actualBoundingBoxAscent/Descent instead. SVG's getBBox()/
 *    getExtentOfChar turned out to return the same generic box for every
 *    character in this font (font-level metrics, not glyph-specific ink),
 *    which is fine for a monospaced cap-height word but breaks badly for a
 *    word mixing tall caps ("T", "C") with short x-height letters ("r",
 *    "u", "e", "o", "s") — the short letters looked fully filled well
 *    before the tall ones ever finished.
 *  - Each letter still gets its own independent water level (required for
 *    all of them to look empty at 0% and full at 100% regardless of their
 *    own height), but they're no longer each wrapped in their own
 *    dynamically-created <clipPath> — 8 independent clip-paths proved
 *    unreliable in this engine (some letters silently never got their fill
 *    applied). Instead there's one clip-path shaped to the whole word,
 *    applied once to a group containing all 8 independently-animated fills.
 *
 * On completion (or on any failure — this must never leave the site stuck
 * behind an opaque overlay) it sets `window.__truecostPreloaderDone = true`
 * and dispatches `truecost:preloaded` on `document`, which main.js waits
 * for before starting the hero/scroll animations.
 */
(function () {
  "use strict";

  if (window.__truecostPreloaderRan) return;
  window.__truecostPreloaderRan = true;

  const overlay = document.getElementById("preloader");
  if (!overlay) {
    window.__truecostPreloaderDone = true;
    return;
  }

  const scaleEl = document.getElementById("preloader-scale");
  const svg = document.getElementById("preloader-svg");
  const pctEl = document.getElementById("preloader-pct");
  const baseText = document.getElementById("preloader-basetext");
  const svgNS = "http://www.w3.org/2000/svg";

  const GOLD = "#D9A94E";

  const VB_W = 700;
  const PERIOD = 130;
  const AMPLITUDE = 6;
  const PERIODS = 8;
  const DEPTH = 900;
  const FONT_SIZE = 120;
  const TEXT_Y = 170;
  const WORD = "TrueCost";
  const T_INDEX = WORD.indexOf("t"); // closing "t" — the letter the closing zoom converges on
  const VIEWBOX_PAD = 24;
  const SSR_SAFE_WATER_LOW = 700;

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function nextPaint() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  function buildWavePath() {
    const startX = -PERIOD * 2;
    let d = `M ${startX},0 `;
    for (let i = 0; i < PERIODS; i++) {
      const x0 = startX + i * PERIOD;
      const half = PERIOD / 2;
      d += `C ${x0 + half * 0.5},${-AMPLITUDE * 1.5} ${x0 + half * 0.5},${-AMPLITUDE * 1.5} ${x0 + half},0 `;
      d += `C ${x0 + half * 1.5},${AMPLITUDE * 1.5} ${x0 + half * 1.5},${AMPLITUDE * 1.5} ${x0 + PERIOD},0 `;
    }
    const endX = startX + PERIODS * PERIOD;
    d += `L ${endX},${DEPTH} L ${startX},${DEPTH} Z`;
    return d;
  }

  const WAVE_PATH_D = buildWavePath();

  function finish(prevOverflow) {
    window.__truecostPreloaderDone = true;
    document.body.style.overflow = prevOverflow;
    overlay.remove();
    document.dispatchEvent(new CustomEvent("truecost:preloaded"));
  }

  async function run() {
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    try {
      if (typeof gsap === "undefined") {
        await wait(150);
        finish(prevOverflow);
        return;
      }

      const fontFamily = getComputedStyle(baseText).fontFamily;

      if (document.fonts && document.fonts.load) {
        try {
          await document.fonts.load(`700 ${FONT_SIZE}px ${fontFamily}`);
        } catch (e) {
          /* fall through to the ready check below */
        }
      }
      if (document.fonts && document.fonts.ready) await document.fonts.ready;
      await nextPaint();

      // Horizontal position per letter — from the real rendered baseText.
      let charX = null;
      if (typeof baseText.getExtentOfChar === "function") {
        try {
          charX = WORD.split("").map((_, i) => baseText.getExtentOfChar(i).x);
        } catch (e) {
          charX = null;
        }
      }

      // Vertical ink bounds per letter — from Canvas 2D, which is spec'd to
      // give the tight per-glyph box (see file header for why).
      const measureCanvas = document.createElement("canvas");
      const measureCtx = measureCanvas.getContext("2d");
      measureCtx.font = `700 ${FONT_SIZE}px ${fontFamily}`;
      const fullWidth = measureCtx.measureText(WORD).width;
      const startXFallback = VB_W / 2 - fullWidth / 2;

      // Single, reliable clip source: one clone of the full word. baseText
      // itself stays as the visible gray layer, untouched.
      const defs = document.createElementNS(svgNS, "defs");
      const clipPath = document.createElementNS(svgNS, "clipPath");
      clipPath.setAttribute("id", "preloader-word-clip");
      const clipText = document.createElementNS(svgNS, "text");
      clipText.setAttribute("x", VB_W / 2);
      clipText.setAttribute("y", TEXT_Y);
      clipText.setAttribute("text-anchor", "middle");
      clipText.setAttribute("style", `font-weight:700; font-size:${FONT_SIZE}px; font-family:${fontFamily};`);
      clipText.textContent = WORD;
      clipPath.appendChild(clipText);
      defs.appendChild(clipPath);
      svg.insertBefore(defs, baseText);

      // The wave's ripple-peak deviation from its own waterline, measured
      // directly off the actual path geometry rather than derived
      // analytically. This is what keeps the visible fill starting at
      // exactly 0% and finishing at exactly 100%, in sync with the
      // percentage counter, no matter how big AMPLITUDE is made.
      const waveProbe = document.createElementNS(svgNS, "path");
      waveProbe.setAttribute("d", WAVE_PATH_D);
      svg.appendChild(waveProbe);
      const buf = -waveProbe.getBBox().y;
      svg.removeChild(waveProbe);

      const fillGroup = document.createElementNS(svgNS, "g");
      fillGroup.setAttribute("clip-path", "url(#preloader-word-clip)");
      svg.appendChild(fillGroup);

      const letterWaveYGroups = [];
      const letterWaveXGroups = [];

      const letters = WORD.split("").map((ch, i) => {
        const x = charX ? charX[i] : startXFallback + measureCtx.measureText(WORD.slice(0, i)).width;
        const m = measureCtx.measureText(ch);
        const capTop = TEXT_Y - m.actualBoundingBoxAscent;
        const descBottom = TEXT_Y + m.actualBoundingBoxDescent;

        const waveY = document.createElementNS(svgNS, "g");
        waveY.setAttribute("transform", `translate(0, ${SSR_SAFE_WATER_LOW})`);
        const waveX = document.createElementNS(svgNS, "g");
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", WAVE_PATH_D);
        path.setAttribute("fill", GOLD);
        waveX.appendChild(path);
        waveY.appendChild(waveX);
        fillGroup.appendChild(waveY);
        letterWaveYGroups.push(waveY);
        letterWaveXGroups.push(waveX);

        return {
          ch,
          x,
          width: m.width,
          waterBottom: descBottom + buf,
          waterTop: capTop - buf,
          capTop,
          descBottom,
        };
      });

      const overallCapTop = Math.min(...letters.map((l) => l.capTop));
      const overallDescBottom = Math.max(...letters.map((l) => l.descBottom));
      const minX = Math.min(...letters.map((l) => l.x));
      const maxX = minX + fullWidth;
      svg.setAttribute(
        "viewBox",
        `${minX - VIEWBOX_PAD} ${overallCapTop - VIEWBOX_PAD} ${maxX - minX + VIEWBOX_PAD * 2} ${overallDescBottom - overallCapTop + VIEWBOX_PAD * 2}`
      );

      const tyForLetter = (l, frac) => l.waterBottom + (l.waterTop - l.waterBottom) * frac;

      const progressState = { v: 0 };
      const applyProgress = () => {
        const v = Math.round(progressState.v);
        if (pctEl) pctEl.textContent = `loading…  ${v}%`;
        const frac = progressState.v / 100;
        letters.forEach((l, i) => {
          letterWaveYGroups[i].setAttribute("transform", `translate(0, ${tyForLetter(l, frac)})`);
        });
      };
      applyProgress();

      if (!reduceMotion) {
        await gsap.to(scaleEl, { opacity: 1, duration: 0.45, ease: "power1.out" });
      } else {
        gsap.set(scaleEl, { opacity: 1 });
      }

      if (!reduceMotion) {
        // Each letter starts at a different point in the wave cycle so they
        // ripple independently rather than all pulsing in perfect unison —
        // the shared tween below then moves every letter by the same
        // relative delta each loop, preserving that per-letter offset.
        letterWaveXGroups.forEach((g, i) => {
          gsap.set(g, { x: -(i / letters.length) * PERIOD });
        });
        gsap.to(letterWaveXGroups, { x: "-=" + PERIOD, duration: 3.2, ease: "none", repeat: -1 });
      }

      if (!reduceMotion) {
        await gsap.to(progressState, { v: 92, duration: 5.4, ease: "sine.inOut", onUpdate: applyProgress });
      } else {
        progressState.v = 92;
        applyProgress();
      }

      const pageLoaded = new Promise((resolve) => {
        if (document.readyState === "complete") resolve();
        else window.addEventListener("load", resolve, { once: true });
      });
      await Promise.all([pageLoaded, wait(reduceMotion ? 200 : 550)]);

      await gsap.to(progressState, {
        v: 100,
        duration: reduceMotion ? 0.2 : 0.8,
        ease: "sine.out",
        onUpdate: applyProgress,
      });

      if (!reduceMotion) gsap.killTweensOf(letterWaveXGroups);

      if (reduceMotion) {
        const tl = gsap.timeline();
        tl.set(overlay, { pointerEvents: "none" }).to(overlay, { opacity: 0, duration: 0.35, ease: "power1.out" });
        await tl;
        finish(prevOverflow);
        return;
      }

      // Zoom converges on the closing "t" glyph — computed directly from
      // its own measured position/size, so the closing zoom reads as
      // pulling away from a specific point in the word rather than a
      // generic centered scale. Falls back to a centered zoom if anything
      // about the measurement isn't available.
      let originX = "50%";
      let originY = "50%";
      try {
        const tLetter = letters[T_INDEX];
        const svgRect = svg.getBoundingClientRect();
        const scaleRect = scaleEl.getBoundingClientRect();
        const vb = svg.getAttribute("viewBox").split(" ").map(Number);
        const unitPx = svgRect.width / vb[2];
        const cx = tLetter.x + tLetter.width / 2;
        const cy = (tLetter.capTop + TEXT_Y) / 2;
        originX = `${(svgRect.left - scaleRect.left) + (cx - vb[0]) * unitPx}px`;
        originY = `${(svgRect.top - scaleRect.top) + (cy - vb[1]) * unitPx}px`;
      } catch (e) {
        // fall back to a centered zoom
      }

      const SCALE_DURATION = 2.0;
      const tl = gsap.timeline();
      tl.set(overlay, { pointerEvents: "none" })
        .set(scaleEl, { transformOrigin: `${originX} ${originY}` })
        .to(pctEl, { opacity: 0, duration: 0.25, ease: "sine.inOut" }, 0)
        .to(scaleEl, { scale: 4.5, opacity: 0, duration: SCALE_DURATION, ease: "sine.inOut" }, 0)
        .to(overlay, { opacity: 0, duration: SCALE_DURATION - 0.4, ease: "sine.inOut" }, SCALE_DURATION * 0.4);
      await tl;

      finish(prevOverflow);
    } catch (e) {
      // A stuck opaque overlay is worse than a skipped animation.
      finish(prevOverflow);
    }
  }

  run();
})();
