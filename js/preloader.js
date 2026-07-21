/**
 * Splash preloader shown before the real site appears: "TrueCost" fills in,
 * letter by letter, with a rising liquid wave, then zooms/fades away to
 * reveal the page underneath. Vanilla JS + GSAP only — no framework.
 *
 * Ported from a React/GSAP component. Kept: per-letter wave-fill clipping,
 * measured directly off the rendered SVG text (the actual visual mechanic),
 * and the closing zoom/fade.
 * Dropped: the other site's React Context "handoff to a smiley" step and
 * its letter-specific zoom target — neither has an equivalent here, so the
 * zoom simply converges on the word's own center.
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

  const BASE_GRAY = "#4a4038";
  const GOLD = "#D9A94E";

  const VB_W = 700;
  const PERIOD = 180;
  // Kept small relative to letter height: the ripple's own peak height
  // reads as "already full" before the fill fraction actually reaches
  // 100%, so a large amplitude makes the percentage counter and the
  // visible fill drift out of sync over the back half of the animation.
  const AMPLITUDE = 3;
  const PERIODS = 8;
  const DEPTH = 900;
  const FONT_SIZE = 120;
  const TEXT_Y = 170;
  const WORD = "TrueCost";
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

      // Measure each letter's real rendered box directly off the SVG text
      // engine (not Canvas 2D) via getExtentOfChar. Canvas's text shaping
      // kerns custom display fonts slightly differently than native SVG
      // <text> — for "TrueCost" in Clash Display that showed up as a
      // visibly misaligned "r" and clipped-off tops on "T"/"C". Reading
      // the extent straight from baseText guarantees the per-letter clips
      // can never drift from what's actually painted.
      let charRects = null;
      if (typeof baseText.getExtentOfChar === "function") {
        try {
          charRects = WORD.split("").map((_, i) => {
            const r = baseText.getExtentOfChar(i);
            return { x: r.x, y: r.y, width: r.width, height: r.height };
          });
          if (charRects.some((r) => !(r.width > 0) || !(r.height > 0))) charRects = null;
        } catch (e) {
          charRects = null;
        }
      }

      // Fallback for the rare browser without getExtentOfChar support —
      // less precise, but keeps the preloader working rather than throwing.
      let measureCtx, fullWidthFallback, startXFallback;
      if (!charRects) {
        const measureCanvas = document.createElement("canvas");
        measureCtx = measureCanvas.getContext("2d");
        measureCtx.font = `700 ${FONT_SIZE}px ${fontFamily}`;
        fullWidthFallback = measureCtx.measureText(WORD).width;
        startXFallback = VB_W / 2 - fullWidthFallback / 2;
      }

      // Covers the wave's own ripple-peak overshoot (~1.5x amplitude) so the
      // fill visually reaches each letter's true edge right as frac hits its
      // target, instead of noticeably before or leaving a gap after.
      const buf = AMPLITUDE * 1.5 + 1;

      const letterWaveYGroups = [];
      const letterWaveXGroups = [];

      const defs = document.createElementNS(svgNS, "defs");
      svg.insertBefore(defs, baseText);

      const letters = WORD.split("").map((ch, i) => {
        let x, capTop, descBottom;
        if (charRects) {
          const r = charRects[i];
          x = r.x;
          capTop = r.y;
          descBottom = r.y + r.height;
        } else {
          x = startXFallback + measureCtx.measureText(WORD.slice(0, i)).width;
          const m = measureCtx.measureText(ch);
          capTop = TEXT_Y - m.actualBoundingBoxAscent;
          descBottom = TEXT_Y + m.actualBoundingBoxDescent;
        }

        const clipPath = document.createElementNS(svgNS, "clipPath");
        clipPath.setAttribute("id", `preloader-clip-${i}`);
        const clipText = document.createElementNS(svgNS, "text");
        clipText.setAttribute("x", x);
        clipText.setAttribute("y", TEXT_Y);
        clipText.setAttribute("style", `font-weight:700; font-size:${FONT_SIZE}px; font-family:${fontFamily};`);
        clipText.textContent = ch;
        clipPath.appendChild(clipText);
        defs.appendChild(clipPath);

        const g = document.createElementNS(svgNS, "g");
        g.setAttribute("clip-path", `url(#preloader-clip-${i})`);
        const waveY = document.createElementNS(svgNS, "g");
        waveY.setAttribute("transform", `translate(0, ${SSR_SAFE_WATER_LOW})`);
        const waveX = document.createElementNS(svgNS, "g");
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", WAVE_PATH_D);
        path.setAttribute("fill", GOLD);
        waveX.appendChild(path);
        waveY.appendChild(waveX);
        g.appendChild(waveY);
        svg.appendChild(g);
        letterWaveYGroups.push(waveY);
        letterWaveXGroups.push(waveX);

        return {
          ch,
          x,
          waterBottom: descBottom + buf,
          waterTop: capTop - buf,
          capTop,
          descBottom,
        };
      });

      const tyForLetter = (l, frac) => l.waterBottom + (l.waterTop - l.waterBottom) * frac;

      const overallCapTop = Math.min(...letters.map((l) => l.capTop));
      const overallDescBottom = Math.max(...letters.map((l) => l.descBottom));
      const minX = Math.min(...letters.map((l) => l.x));
      const maxX = charRects
        ? Math.max(...charRects.map((r) => r.x + r.width))
        : minX + fullWidthFallback;
      svg.setAttribute(
        "viewBox",
        `${minX - VIEWBOX_PAD} ${overallCapTop - VIEWBOX_PAD} ${maxX - minX + VIEWBOX_PAD * 2} ${overallDescBottom - overallCapTop + VIEWBOX_PAD * 2}`
      );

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
        gsap.to(letterWaveXGroups, { x: "-=" + PERIOD, duration: 3.4, ease: "none", repeat: -1 });
      }

      if (!reduceMotion) {
        await gsap.to(progressState, { v: 92, duration: 4.2, ease: "sine.inOut", onUpdate: applyProgress });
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
        duration: reduceMotion ? 0.2 : 0.6,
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

      const SCALE_DURATION = 1.6;
      const tl = gsap.timeline();
      tl.set(overlay, { pointerEvents: "none" })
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
