/**
 * Splash preloader shown before the real site appears: "Notify" fills in,
 * letter by letter, with a rising liquid wave, then zooms/fades away to
 * reveal the page underneath. Vanilla JS + GSAP only — no framework.
 *
 * Ported from a React/GSAP component. Kept: per-letter wave-fill clipping
 * (the actual visual mechanic), the closing zoom/fade, and the zoom
 * converging on one specific letter's measured position (here, the
 * "i" of "Notify") rather than a generic centered scale.
 * Dropped: the other site's React Context "handoff to a smiley" step —
 * this preloader has no such element to hand off to, so the overlay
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
 *    word mixing tall caps/ascenders ("N", "t", "f") with short x-height
 *    letters ("o", "i", "y") — the short letters looked fully filled well
 *    before the tall ones ever finished.
 *  - Each letter still gets its own independent water level (required for
 *    all of them to look empty at 0% and full at 100% regardless of their
 *    own height), but they're no longer each wrapped in their own
 *    dynamically-created <clipPath> — independent clip-paths proved
 *    unreliable in this engine (some letters silently never got their fill
 *    applied). Instead there's one clip-path shaped to the whole word,
 *    applied once to a group containing all the independently-animated fills.
 *  - Each letter's fill still runs through that same clip/rise mechanism,
 *    but no two letters ripple alike: period, amplitude, peak sharpness
 *    and loop speed all vary per letter (see WAVE_STYLES) so the word
 *    reads as several small, distinct currents rather than one wave shape
 *    stamped under every glyph. A light SVG "goo" filter (blur + an
 *    alpha-contrast feColorMatrix, applied to the fill group before the
 *    clip) rounds the bezier peaks into something closer to a real liquid
 *    surface than a plain wavy line.
 *  - Each letter's water level is anchored so the fill fraction always
 *    equals the progress fraction exactly (0% empty, 50% half, 100% full):
 *    waterBottom sits `buf` below the glyph's own bottom and waterTop
 *    `buf` *above* its own top — symmetric on both ends. An earlier
 *    version had waterTop wrongly subtracting buf instead of adding it,
 *    which let the fill visually finish as early as ~90% of the way
 *    through the progress tween (worse for letters with a bigger
 *    amplitude/sharpness), well before the counter actually hit 100.
 *
 * On completion (or on any failure — this must never leave the site stuck
 * behind an opaque overlay) it sets `window.__vulmsPreloaderDone = true`
 * and dispatches `vulms:preloaded` on `document`, which main.js waits
 * for before starting the hero/scroll animations.
 */
(function () {
  "use strict";

  if (window.__vulmsPreloaderRan) return;
  window.__vulmsPreloaderRan = true;

  const overlay = document.getElementById("preloader");
  if (!overlay) {
    window.__vulmsPreloaderDone = true;
    return;
  }

  const scaleEl = document.getElementById("preloader-scale");
  const svg = document.getElementById("preloader-svg");
  const pctEl = document.getElementById("preloader-pct");
  const baseText = document.getElementById("preloader-basetext");
  const svgNS = "http://www.w3.org/2000/svg";

  const GOLD = "#D9A94E";

  const VB_W = 700;
  const PERIODS = 8;
  const DEPTH = 900;
  const FONT_SIZE = 120;
  const TEXT_Y = 170;
  const WORD = "Notify";
  const ZOOM_LETTER_INDEX = WORD.indexOf("i"); // the "i" of Notify — the letter the closing zoom converges on
  const VIEWBOX_PAD = 24;
  // A few units of guaranteed overlap at the very top so v=100% always
  // reads as completely full even after the goo filter's blur softens
  // that edge by a pixel or two — without this, 100% could still show a
  // faint sliver of unfilled gray at the top of tall letters.
  const TOP_SAFETY = 6;
  const SSR_SAFE_WATER_LOW = 700;

  // One "style" per letter — period, amplitude, peak sharpness (how much
  // taller than a plain sine the crest/trough is) and loop duration — so
  // every glyph's fill ripples with its own distinct character instead of
  // all of them sharing one wave shape at different phases. Cycles by index
  // (via modulo below) so a longer or shorter WORD still gets full variety.
  // Kept gentle (sharpness close to 1, moderate amplitude) plus the goo
  // filter below so the variety reads as a smooth liquid surface rather
  // than a jagged spike — the earlier, more extreme values looked jittery.
  const WAVE_STYLES = [
    { period: 130, amplitude: 5, sharpness: 1.15, duration: 3.4 },
    { period: 104, amplitude: 6, sharpness: 1.3, duration: 2.8 },
    { period: 156, amplitude: 4.5, sharpness: 1.05, duration: 4.0 },
    { period: 118, amplitude: 5.5, sharpness: 1.25, duration: 3.1 },
    { period: 142, amplitude: 4.8, sharpness: 1.1, duration: 3.7 },
    { period: 96, amplitude: 6.2, sharpness: 1.35, duration: 2.5 },
    { period: 134, amplitude: 5.2, sharpness: 1.2, duration: 3.5 },
    { period: 110, amplitude: 5.8, sharpness: 1.3, duration: 2.9 },
  ];

  function wait(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  function nextPaint() {
    return new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  }

  function buildWavePath(period, amplitude, sharpness) {
    const startX = -period * 2;
    let d = `M ${startX},0 `;
    for (let i = 0; i < PERIODS; i++) {
      const x0 = startX + i * period;
      const half = period / 2;
      const peak = amplitude * sharpness;
      d += `C ${x0 + half * 0.5},${-peak} ${x0 + half * 0.5},${-peak} ${x0 + half},0 `;
      d += `C ${x0 + half * 1.5},${peak} ${x0 + half * 1.5},${peak} ${x0 + period},0 `;
    }
    const endX = startX + PERIODS * period;
    d += `L ${endX},${DEPTH} L ${startX},${DEPTH} Z`;
    return d;
  }

  function finish(prevOverflow) {
    window.__vulmsPreloaderDone = true;
    document.body.style.overflow = prevOverflow;
    overlay.remove();
    document.dispatchEvent(new CustomEvent("vulms:preloaded"));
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

      // `fonts.ready` only promises that nothing is *currently* pending —
      // if the stylesheet defining this face hasn't been parsed yet (a
      // real possibility on a phone's first, uncached visit over mobile
      // data), there is nothing pending, so it resolves immediately with
      // the fallback font still in effect. Everything below then measures
      // fallback metrics and lays the wave fills out against glyphs that
      // are about to be replaced by completely different ones. Poll
      // fonts.check until the real face is actually usable, with a hard
      // cap so a genuinely failed font request degrades to "measure the
      // fallback" rather than hanging the splash.
      if (document.fonts && document.fonts.check) {
        const fontSpec = `700 ${FONT_SIZE}px ${fontFamily}`;
        for (let i = 0; i < 30 && !document.fonts.check(fontSpec); i++) {
          await wait(50);
        }
      }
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

      // The "goo" trick (blur, then a steep alpha-contrast matrix to snap
      // the blur back toward solid) — the one piece worth reusing from the
      // gooey-menu reference; everything else there (menu, hamburger,
      // icons) is unrelated. Here it just rounds off the wave's bezier
      // peaks into something that reads as liquid rather than a jagged
      // curve, without touching the crisp clip-path edge of the letters
      // themselves (the clip is applied to the already-goo'd result).
      const goo = document.createElementNS(svgNS, "filter");
      goo.setAttribute("id", "preloader-wave-goo");
      goo.setAttribute("x", "-20%");
      goo.setAttribute("y", "-20%");
      goo.setAttribute("width", "140%");
      goo.setAttribute("height", "140%");
      const gooBlur = document.createElementNS(svgNS, "feGaussianBlur");
      gooBlur.setAttribute("in", "SourceGraphic");
      gooBlur.setAttribute("stdDeviation", "1.6");
      gooBlur.setAttribute("result", "blur");
      const gooMatrix = document.createElementNS(svgNS, "feColorMatrix");
      gooMatrix.setAttribute("in", "blur");
      gooMatrix.setAttribute("mode", "matrix");
      gooMatrix.setAttribute("values", "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 20 -9");
      goo.appendChild(gooBlur);
      goo.appendChild(gooMatrix);
      defs.appendChild(goo);

      svg.insertBefore(defs, baseText);

      // Each wave's ripple-peak deviation from its own waterline, measured
      // directly off that letter's own path geometry rather than derived
      // analytically. Combined with the symmetric +buf/-buf below, this is
      // what keeps every letter's visible fill exactly matching the
      // progress fraction — 0% empty, 50% half, 100% full — regardless of
      // that letter's own amplitude.
      function measureWaveBuf(d) {
        const probe = document.createElementNS(svgNS, "path");
        probe.setAttribute("d", d);
        svg.appendChild(probe);
        const buf = -probe.getBBox().y;
        svg.removeChild(probe);
        return buf;
      }

      const fillGroup = document.createElementNS(svgNS, "g");
      fillGroup.setAttribute("filter", "url(#preloader-wave-goo)");
      fillGroup.setAttribute("clip-path", "url(#preloader-word-clip)");
      svg.appendChild(fillGroup);

      const letterWaveYGroups = [];
      const letterWaveXGroups = [];

      const letters = WORD.split("").map((ch, i) => {
        const x = charX ? charX[i] : startXFallback + measureCtx.measureText(WORD.slice(0, i)).width;
        const m = measureCtx.measureText(ch);
        const capTop = TEXT_Y - m.actualBoundingBoxAscent;
        const descBottom = TEXT_Y + m.actualBoundingBoxDescent;

        const style = WAVE_STYLES[i % WAVE_STYLES.length];
        const waveD = buildWavePath(style.period, style.amplitude, style.sharpness);
        const buf = measureWaveBuf(waveD);

        const waveY = document.createElementNS(svgNS, "g");
        waveY.setAttribute("transform", `translate(0, ${SSR_SAFE_WATER_LOW})`);
        const waveX = document.createElementNS(svgNS, "g");
        const path = document.createElementNS(svgNS, "path");
        path.setAttribute("d", waveD);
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
          period: style.period,
          waveDuration: style.duration,
          waterBottom: descBottom + buf,
          waterTop: capTop + buf - TOP_SAFETY,
          capTop,
          descBottom,
        };
      });

      const overallCapTop = Math.min(...letters.map((l) => l.capTop));
      const overallDescBottom = Math.max(...letters.map((l) => l.descBottom));

      // Horizontal framing comes from ONE measurement engine — the SVG's
      // own rendered ink bounds — never a mix of two.
      //
      // This used to take its left edge from SVG (getExtentOfChar) but its
      // width from Canvas (measureText). Those are two different text
      // shapers, and per this file's own header they demonstrably
      // disagree on this font — which is exactly why the letters' x
      // positions were moved to SVG in the first place. Any disagreement
      // lands directly on the centering: the viewBox's center works out
      // to `left + canvasWidth/2`, so whenever canvas measures narrower
      // than SVG actually renders, the viewBox center sits left of the
      // word's true center and the word is drawn visibly right of center
      // (worse the bigger the divergence — and it diverges most on a
      // cold, uncached webfont, i.e. a phone's first visit). getBBox is
      // the bounds of what this same element actually painted, so the
      // frame and the glyphs can no longer disagree.
      let boxX = Math.min(...letters.map((l) => l.x));
      let boxW = fullWidth;
      try {
        const ink = baseText.getBBox();
        if (ink && ink.width > 0) {
          boxX = ink.x;
          boxW = ink.width;
        }
      } catch (e) {
        /* keep the measured fallback above */
      }

      svg.setAttribute(
        "viewBox",
        `${boxX - VIEWBOX_PAD} ${overallCapTop - VIEWBOX_PAD} ${boxW + VIEWBOX_PAD * 2} ${overallDescBottom - overallCapTop + VIEWBOX_PAD * 2}`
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
        // Every letter loops its own wave independently now — its own
        // period (so the scroll distance always matches that letter's own
        // pattern width and loops seamlessly) at its own speed, starting at
        // a different point in its cycle so no two letters ripple in unison.
        letters.forEach((l, i) => {
          const g = letterWaveXGroups[i];
          gsap.set(g, { x: -(i / letters.length) * l.period });
          gsap.to(g, { x: "-=" + l.period, duration: l.waveDuration, ease: "none", repeat: -1 });
        });
      }

      if (!reduceMotion) {
        await gsap.to(progressState, { v: 92, duration: 5.4, ease: "sine.inOut", onUpdate: applyProgress });
      } else {
        progressState.v = 92;
        applyProgress();
      }

      // Capped, not an open-ended wait: the native "load" event doesn't
      // fire until every sub-resource is fully fetched, including the
      // hero's autoplay video — fine on a fast connection, but on a
      // slower one that can push "load" out by several extra seconds
      // *after* the progress bar has already visibly reached ~92%. Left
      // uncapped, that shows up as the bar reaching most of the way,
      // stalling for an unpredictable stretch, then suddenly jumping to
      // 100% and handing off — which reads as the page loading, pausing,
      // then loading again, rather than one continuous load. Racing it
      // against a flat timeout keeps the *fast* path (load already
      // resolved by here almost always, per normal testing) while
      // guaranteeing a slow media fetch never holds the splash hostage.
      const pageLoaded = new Promise((resolve) => {
        if (document.readyState === "complete") resolve();
        else window.addEventListener("load", resolve, { once: true });
      });
      const pageLoadedOrTimeout = Promise.race([pageLoaded, wait(2500)]);
      await Promise.all([pageLoadedOrTimeout, wait(reduceMotion ? 200 : 550)]);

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

      // Zoom converges on the "i" glyph — computed directly from its own
      // measured position/size, so the closing zoom reads as pulling away
      // from a specific point in the word rather than a generic centered
      // scale. Falls back to a centered zoom if anything about the
      // measurement isn't available.
      let originX = "50%";
      let originY = "50%";
      try {
        const zoomLetter = letters[ZOOM_LETTER_INDEX];
        const svgRect = svg.getBoundingClientRect();
        const scaleRect = scaleEl.getBoundingClientRect();
        const vb = svg.getAttribute("viewBox").split(" ").map(Number);
        const unitPx = svgRect.width / vb[2];
        const cx = zoomLetter.x + zoomLetter.width / 2;
        const cy = (zoomLetter.capTop + TEXT_Y) / 2;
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
