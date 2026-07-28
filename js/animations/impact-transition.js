/**
 * Impact transition (hero -> preview): a four-phase scroll-driven sequence.
 *   1. Approach + collision: "WHAT" / "YOU'LL SEE" converge from off-
 *      screen and collide (flash/shake/debris/shockwave).
 *   2. Hold: the assembled heading sits still and readable.
 *   3. Crack: the heading fractures into ~32 irregular clip-path shards
 *      (#impact-shatter, built at runtime, not in index.html) that begin
 *      separating.
 *   4. Fall: the shards tumble in 3D and drop out through the bottom of
 *      the pinned stage under overflow-hidden — they disappear by
 *      physically leaving the viewport, not by fading opacity.
 * The section is tall (500vh, see index.html #impact) with a `sticky`
 * inner stage so all four phases stay pinned to the viewport for the
 * whole sequence; `scrub` ties every phase directly to scroll position,
 * and the section unpins naturally once its height is exhausted, handing
 * off into the Preview section below.
 *
 * Self-contained: nothing outside this file reads its internal state
 * (the debris particle list, the shard grid) — only `initImpactSection`
 * itself is exposed, via `Animations.initImpactSection`, for
 * js/animations/core.js's `Animations.init()` to call.
 */
(function () {
  "use strict";

  // Four phases, all driven by one scrubbed timeline (percent-of-timeline
  // markers below, matching the timeline's own 0-100 duration units):
  //   0 -> IMPACT_PROGRESS   approach + collision
  //   -> HOLD_END            assembled heading holds still, fully readable
  //   -> CRACK_END           heading fractures into shards, separation
  //                          starting subtly and increasing
  //   -> 100 (timeline end)  shards tumble in 3D and fall out the bottom
  const IMPACT_PROGRESS = 40;
  const HOLD_END = 52;
  const CRACK_END = 72;

  const SHARD_COLS = 8;
  const SHARD_ROWS = 4;

  let debrisParticles = [];
  let debrisRunning = false;

  /**
   * "WHAT" / "YOU'LL SEE" enter from opposite edges of the viewport and
   * converge as the user scrolls — position is driven entirely by scroll
   * (scrub), not time, so scrolling back apart is just as valid as scrolling
   * together. IMPACT_PROGRESS marks the exact point the halves meet and the
   * collision burst fires; HOLD_END/CRACK_END mark where the later shatter
   * phases pick up (see addShatterTweens).
   *
   * The burst fires via a `.call()` *inside this same timeline*, at that
   * exact position — not a separate ScrollTrigger watching raw scroll
   * position. That distinction matters: `scrub: 1.1` below means the
   * timeline's own playhead lags the raw scroll position by up to ~1.1s of
   * smoothing (that lag is what makes the motion feel smooth rather than
   * glued to the scrollbar). A separate trigger keyed to raw scroll would
   * fire the instant the user scrolls past the threshold, while the
   * lagged/smoothed text was still visibly catching up — exactly the "burst
   * appears before the halves actually touch" bug this replaced. Calling
   * fireImpactBurst() from inside the scrubbed timeline itself means it
   * only runs when *this timeline's own playhead* — the same one driving
   * the visible x position — reaches that point, so the two can't desync.
   * The same reasoning applies to the crack-end dust puff further down.
   */
  function initImpactSection() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    const section = document.getElementById("impact");
    const stage = document.getElementById("impact-stage");
    const shakeLayer = document.getElementById("impact-shake");
    const heading = document.getElementById("impact-heading");
    const left = document.getElementById("impact-left");
    const right = document.getElementById("impact-right");
    const ring = document.getElementById("impact-ring");
    if (!section || !stage || !shakeLayer || !heading || !left || !right) return;

    const OFF_SCREEN_MARGIN = 60;
    let currentTimeline = null;

    /**
     * Builds the entire approach/collision/shatter timeline against the
     * *current* viewport — and, on every call after the first, tears down
     * whatever the previous call built first. Everything here (the
     * off-screen start offsets, the shatter layer's absolute position/
     * size) comes from one-time getBoundingClientRect()/window.innerWidth
     * math, none of which updates itself on resize — and GSAP .to() tweens
     * capture their own start value the first time they render, so
     * re-gsap.set()-ing a fresh xLeftStart/xRightStart after that point
     * doesn't reach an already-rendered tween anyway. A full rebuild is
     * what actually stays correct across a resize (viewport width change,
     * orientation flip, devtools responsive toggling) — see the resize
     * listener below — at the cost of resetting this one 500vh sequence
     * back to its start if a resize happens mid-scroll through it, which
     * is far rarer than the case this fixes: load the page, then rotate/
     * resize, then scroll down to it.
     */
    function build() {
      if (currentTimeline) {
        if (currentTimeline.scrollTrigger) currentTimeline.scrollTrigger.kill();
        currentTimeline.kill();
        currentTimeline = null;
      }
      const stale = shakeLayer.querySelector("#impact-shatter");
      if (stale) stale.remove();

      // Measured, not a guessed vw percentage — a fixed vw offset either
      // wastes scroll range on excess margin or isn't quite enough to
      // clear the viewport for wider text/narrower screens. Measuring
      // each half's actual resting position and computing exactly how far
      // it needs to travel to clear its own edge guarantees "begins
      // outside the viewport" regardless of text width or screen size.
      // Reset to the untransformed rest state first — on a rebuild,
      // left/right may currently be off-screen, mid-approach, or already
      // converged from the previous build, and getBoundingClientRect()
      // would otherwise fold that leftover offset into the measurement.
      gsap.set([left, right], { x: 0, opacity: 1 });
      const leftRest = left.getBoundingClientRect();
      const rightRest = right.getBoundingClientRect();
      const xLeftStart = -(leftRest.right + OFF_SCREEN_MARGIN);
      const xRightStart = window.innerWidth - rightRest.left + OFF_SCREEN_MARGIN;

      // Appended to the shake wrapper, not #impact-stage directly — same
      // reasoning as fireImpactBurst()'s shake target below, so the
      // shards shake along with the ring/heading instead of sitting
      // inertly behind them. It's absolute inset-0 inside stage, so its
      // rect (used for the shatter layer's own position math) is
      // identical to stage's own.
      const shatter = buildShatterLayer(heading, shakeLayer);

      gsap.set(left, { x: xLeftStart, opacity: 0 });
      gsap.set(right, { x: xRightStart, opacity: 0 });
      // Idle state for the shockwave ring — invisible until
      // fireImpactBurst() animates it. Without this it'd sit at its
      // bare-HTML resting size (scale 1, opacity 1: fully visible) as a
      // small static gold circle the whole time, not just at impact.
      if (ring) gsap.set(ring, { opacity: 0, scale: 0.4 });

      const tl = gsap.timeline({
        scrollTrigger: {
          id: "impact-main",
          // Pinning `stage` (not `section`) is what actually keeps it
          // fixed on screen — `pin: true` here replaces the plain CSS
          // `position: sticky` this used to rely on, which doesn't
          // compute correctly inside ScrollSmoother's transformed
          // #smooth-content (see the HTML comment on #impact). `end`
          // recreates the same 500vh scroll distance the section's old
          // static height class used to provide, now as an explicit pin
          // range instead — a function so ScrollTrigger recalculates it
          // against the current viewport height on refresh/resize.
          trigger: stage,
          start: "top top",
          end: () => "+=" + window.innerHeight * 5,
          pin: true,
          // Seconds of smoothing between raw scroll position and the
          // timeline's playhead — higher than a typical scrub value on
          // purpose, so the whole sequence drifts with a heavier, more
          // deliberate feel instead of tracking the scrollbar 1:1.
          scrub: 1.1,
        },
      });
      currentTimeline = tl;

      tl
        // sine.in: a rounder, gentler acceleration curve than the power
        // eases — reads as smoother/more premium, still clearly gaining
        // speed into the collision rather than moving at a constant rate.
        .to(left, { x: 0, duration: IMPACT_PROGRESS, ease: "sine.in" }, 0)
        .to(right, { x: 0, duration: IMPACT_PROGRESS, ease: "sine.in" }, 0)
        .to([left, right], { opacity: 1, duration: IMPACT_PROGRESS * 0.25, ease: "power1.out" }, 0)
        // Direction-gated so it only fires scrolling forward through this
        // point, not on every small back-and-forth wiggle if the user
        // hovers the scrollbar right at the threshold; scrolling back
        // above it and returning re-arms it, same as a fresh forward pass.
        .call(
          () => {
            if (!tl.scrollTrigger || tl.scrollTrigger.direction === 1) fireImpactBurst();
          },
          [],
          IMPACT_PROGRESS
        )
        // Hand off to the shatter layer right after impact — quick enough
        // (1 unit, a sliver of the 100-unit range) to be imperceptible,
        // since both layers show the identical assembled heading at this
        // instant. Everything from here through HOLD_END is a deliberate
        // gap in the timeline: nothing animates, which is the "hold still
        // and readable" phase.
        .to([left, right], { opacity: 0, duration: 1 }, IMPACT_PROGRESS + 1)
        .to(shatter.layer, { opacity: 1, duration: 1 }, IMPACT_PROGRESS + 1);

      addShatterTweens(tl, shatter, HOLD_END, CRACK_END);
    }

    build();

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        build();
        // The rebuilt pin's own scroll distance is unlikely to change
        // (it's a fixed multiple of viewport height, not width), but
        // every OTHER trigger on the page has its start/end recomputed
        // relative to total document height, and killing + recreating a
        // pinned trigger changes exactly how much scroll-space it
        // reserves — this keeps everything below it back in sync.
        ScrollTrigger.refresh();
      }, 200);
    });
  }

  /**
   * Builds a grid of (cols+1) x (rows+1) vertices, jittering every INTERIOR
   * vertex within its own cell so neighboring shards still share exact
   * edges (no gaps or overlaps) while the outer boundary stays a clean
   * rectangle. Each of the cols*rows cells becomes one irregular
   * quadrilateral shard — organic, unevenly-sized pieces rather than a
   * uniform strip grid.
   */
  function buildShardGrid(cols, rows) {
    const verts = [];
    for (let r = 0; r <= rows; r++) {
      const row = [];
      for (let c = 0; c <= cols; c++) {
        let x = c / cols;
        let y = r / rows;
        const interior = c > 0 && c < cols && r > 0 && r < rows;
        if (interior) {
          x += (Math.random() - 0.5) * (0.6 / cols);
          y += (Math.random() - 0.5) * (0.6 / rows);
        }
        row.push({ x, y });
      }
      verts.push(row);
    }

    const shards = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const tl = verts[r][c];
        const tr = verts[r][c + 1];
        const br = verts[r + 1][c + 1];
        const bl = verts[r + 1][c];
        const points = [tl, tr, br, bl];
        const cx = (tl.x + tr.x + br.x + bl.x) / 4;
        const cy = (tl.y + tr.y + br.y + bl.y) / 4;
        // Shoelace formula for the quad's area (as a fraction of the whole
        // rect) — used to scale each shard's fall speed, since smaller
        // pieces should fall faster/further per the brief.
        const area =
          Math.abs(
            tl.x * tr.y -
              tr.x * tl.y +
              (tr.x * br.y - br.x * tr.y) +
              (br.x * bl.y - bl.x * br.y) +
              (bl.x * tl.y - tl.x * bl.y)
          ) / 2;
        shards.push({ points, cx, cy, area });
      }
    }
    return shards;
  }

  /**
   * Clones #impact-heading into SHARD_COLS*SHARD_ROWS copies, each clipped
   * via clip-path to one irregular polygon from buildShardGrid(). Since
   * every clone renders the identical text in the identical position, the
   * stack of differently-clipped copies is visually indistinguishable from
   * the single original heading until their individual transforms diverge
   * — the same "many overlapping copies, each showing a different slice"
   * trick as the assembling-shards inspiration, just run in reverse and
   * starting fully assembled instead of scattered.
   * Positioned to exactly overlay #impact-heading's own resting bounding
   * box (measured by the caller before Phase 1 moves anything), in
   * coordinates relative to `container` (the shake wrapper, #impact-shake)
   * since that's the shatter layer's containing block.
   */
  function buildShatterLayer(heading, container) {
    const headingRect = heading.getBoundingClientRect();
    const containerRect = container.getBoundingClientRect();

    const layer = document.createElement("div");
    layer.id = "impact-shatter";
    layer.setAttribute("aria-hidden", "true");
    layer.style.position = "absolute";
    layer.style.left = headingRect.left - containerRect.left + "px";
    layer.style.top = headingRect.top - containerRect.top + "px";
    layer.style.width = headingRect.width + "px";
    layer.style.height = headingRect.height + "px";
    layer.style.zIndex = "10";
    layer.style.opacity = "0";
    layer.style.pointerEvents = "none";
    layer.style.perspective = "1200px"; // shared 3D viewing context for every shard's own rotation

    const shardDefs = buildShardGrid(SHARD_COLS, SHARD_ROWS);
    const avgArea = 1 / shardDefs.length; // a perfect uniform grid's per-cell share; jitter keeps the sum equal to this baseline

    // Adjacent shards share exact edge coordinates in theory, but the
    // browser can rasterize each clip-path independently to slightly
    // different sub-pixel boundaries, leaving a hairline seam between them
    // — visible as faint cracks even while the heading is supposed to
    // read as one fully intact, unbroken title (during Phase 2's hold).
    // Pushing each point outward from its own shard's center by a hair
    // makes neighbors overlap by a fraction of a pixel instead of exactly
    // abutting; since every shard renders identical text in identical
    // color, the overlap is invisible.
    const SEAM_OVERLAP = 0.006;
    const inflate = (p, cx, cy) => {
      const dx = p.x - cx;
      const dy = p.y - cy;
      const len = Math.hypot(dx, dy) || 1;
      return { x: p.x + (dx / len) * SEAM_OVERLAP, y: p.y + (dy / len) * SEAM_OVERLAP };
    };

    shardDefs.forEach((def) => {
      const clone = heading.cloneNode(true);
      clone.removeAttribute("id");
      clone.querySelectorAll("[id]").forEach((el) => el.removeAttribute("id"));
      clone.style.position = "absolute";
      clone.style.inset = "0";
      clone.style.margin = "0";
      clone.style.opacity = "1";
      clone.style.willChange = "transform";
      clone.style.clipPath = `polygon(${def.points
        .map((p) => inflate(p, def.cx, def.cy))
        .map((p) => `${(p.x * 100).toFixed(2)}% ${(p.y * 100).toFixed(2)}%`)
        .join(", ")})`;
      layer.appendChild(clone);
      def.el = clone;
      def.sizeFactor = def.area / avgArea; // ~1 for an average-sized shard
    });

    container.appendChild(layer);
    return { layer, shards: shardDefs };
  }

  /**
   * Per-shard crack (subtle separation) then fall (gravity + 3D tumble)
   * tweens, added to the same master scrubbed timeline passed in. Each
   * shard gets its own randomized offset/rotation/timing so the break
   * looks organic rather than every piece moving in lockstep: staggered
   * crack starts within [crackStart, crackEnd] give the "starts subtly,
   * then progressively increases" spreading-crack look; fall distance
   * scales up for below-average-area shards so smaller pieces fall
   * faster/further; a few near-center shards get a brief upward "bounce"
   * before committing to the fall, approximating pieces jostling each
   * other on the way down. Falling uses vh-based `y` targets large enough
   * to clear the pinned stage's 100vh height and its `overflow-hidden` —
   * shards disappear by physically leaving the viewport, never by fading
   * opacity.
   */
  function addShatterTweens(tl, shatter, crackStart, crackEnd) {
    const fallEnd = 100;
    const { shards } = shatter;

    shards.forEach((shard) => {
      const el = shard.el;
      gsap.set(el, { transformOrigin: "50% 50%" });

      const isCenter = Math.abs(shard.cx - 0.5) < 0.16 && Math.abs(shard.cy - 0.5) < 0.35;
      const fallSpeedFactor = 1 + (1 - Math.min(shard.sizeFactor, 1)) * 0.9;

      const crackDelay = Math.random() * (crackEnd - crackStart) * 0.5;
      const crackDur = crackEnd - crackStart - crackDelay;
      const crackX = (Math.random() - 0.5) * 34;
      const crackY = (Math.random() - 0.5) * 26;
      const crackRot = (Math.random() - 0.5) * 10;

      tl.to(
        el,
        { x: crackX, y: crackY, rotationZ: crackRot, duration: crackDur, ease: "power2.in" },
        crackStart + crackDelay
      );

      const fallDur = fallEnd - crackEnd;
      const fallX = crackX + (Math.random() - 0.5) * 90;
      const fallRotX = (Math.random() - 0.5) * 500;
      const fallRotY = (Math.random() - 0.5) * 500;
      const fallRotZ = crackRot + (Math.random() - 0.5) * 620;
      const fallDistanceVh = (130 + Math.random() * 45) * fallSpeedFactor;

      if (isCenter) {
        const bounceDur = fallDur * 0.18;
        tl.to(
          el,
          { y: crackY - 14, x: crackX + (Math.random() - 0.5) * 20, duration: bounceDur, ease: "power1.out" },
          crackEnd
        ).to(
          el,
          {
            y: `${fallDistanceVh}vh`,
            x: fallX,
            rotationX: fallRotX,
            rotationY: fallRotY,
            rotationZ: fallRotZ,
            duration: fallDur - bounceDur,
            ease: "power2.in",
          },
          crackEnd + bounceDur
        );
      } else {
        tl.to(
          el,
          {
            y: `${fallDistanceVh}vh`,
            x: fallX,
            rotationX: fallRotX,
            rotationY: fallRotY,
            rotationZ: fallRotZ,
            duration: fallDur,
            ease: "power2.in",
          },
          crackEnd
        );
      }
    });

    // A light dust puff from a handful of shard centers right as the fall
    // begins — "a small amount [of dust]... trailing behind some
    // fragments," not a continuous per-frame trail. A real continuous
    // trail needs monotonic time-based emission per frame, which isn't
    // reconcilable with scroll position that can pause or reverse at any
    // instant; a one-shot puff timed to the fall's start reads as the
    // same idea without fighting the scrub.
    tl.call(
      () => {
        if (!tl.scrollTrigger || tl.scrollTrigger.direction === 1) fireFallDust(shatter);
      },
      [],
      crackEnd
    );
  }

  /**
   * Fires shake, shockwave ring, and debris all in the same tick — no
   * flash/whiteout beat anymore. A full-stage opacity flash landed at the
   * exact instant every other effect here also kicks off (crossfade,
   * shake, particle spawn all competing for the same frame), and browsers
   * occasionally mis-paint that specific frame, reading as a brief black
   * flicker between the collision and the debris becoming visible.
   * Cutting the flash removes that risk outright and matches the desired
   * beat anyway: shake fires immediately on collision, directly alongside
   * the particle burst, nothing held in between.
   */
  function fireImpactBurst() {
    const ring = document.getElementById("impact-ring");
    const shakeLayer = document.getElementById("impact-shake");
    const canvas = document.getElementById("impact-canvas");

    gsap.killTweensOf([ring, shakeLayer]);

    if (ring) {
      gsap.fromTo(
        ring,
        { scale: 0.4, opacity: 0.9 },
        { scale: 16, opacity: 0, duration: 0.9, ease: "power2.out" }
      );
    }

    // Screen shake: a handful of small, quickly-decaying random offsets on
    // the #impact-shake wrapper (not #impact-stage, which is the pinned
    // element itself — see the HTML comment on #impact-shake for why that
    // split matters), so the nav above it and the scrollbar stay put —
    // only the impact zone rattles.
    if (shakeLayer) {
      const shake = gsap.timeline();
      const kicks = [
        [-14, 6], [12, -9], [-10, 7], [7, -5], [-4, 3], [2, -1],
      ];
      kicks.forEach(([x, y]) => shake.to(shakeLayer, { x, y, duration: 0.045, ease: "power1.out" }));
      shake.to(shakeLayer, { x: 0, y: 0, duration: 0.08, ease: "power1.out" });
    }

    if (canvas) {
      const rect = canvas.getBoundingClientRect();
      spawnParticles(
        makeParticleBatch(rect.width / 2, rect.height / 2, 48, {
          colors: ["#9a958c", "#4a4038", "#201f1c", "#d9a94e"],
          weights: [0.35, 0.3, 0.25, 0.1],
        })
      );
    }
  }

  /**
   * Small dust puffs from a few of the shatter layer's shard centers,
   * converted from each shard's fractional position within the shatter
   * layer into pixel coordinates on #impact-canvas (both layers share
   * #impact-stage as their containing block, so the math is just the
   * layer's own offset plus the shard's fraction of its width/height).
   */
  function fireFallDust(shatter) {
    const canvas = document.getElementById("impact-canvas");
    const layer = shatter.layer;
    if (!canvas || !layer) return;
    const canvasRect = canvas.getBoundingClientRect();
    const layerRect = layer.getBoundingClientRect();

    const picks = shatter.shards.filter(() => Math.random() < 0.18).slice(0, 6);
    const batches = picks.map((shard) => {
      const x = layerRect.left - canvasRect.left + shard.cx * layerRect.width;
      const y = layerRect.top - canvasRect.top + shard.cy * layerRect.height;
      return makeParticleBatch(x, y, 7, {
        sizeMin: 1,
        sizeMax: 2.2,
        speedMin: 0.4,
        speedMax: 1.6,
        gravity: 0.05,
        drag: 0.99,
        decay: 0.012,
        upwardBias: 0.3,
        colors: ["#9a958c", "#f5f1eb"],
        weights: [0.75, 0.25],
      });
    });

    spawnParticles(batches.flat());
  }

  /**
   * Builds a batch of particle objects (not yet running/drawn — see
   * spawnParticles) radiating outward from (cx, cy). Shared by the impact
   * debris and the fall-phase dust puffs; options tune color, size, speed,
   * gravity, drag, and decay so the same underlying particle model can
   * read as either sharp flying debris or slow-settling dust.
   */
  function makeParticleBatch(cx, cy, count, opts = {}) {
    const colors = opts.colors || ["#9a958c", "#4a4038", "#201f1c"];
    const weights = opts.weights || colors.map(() => 1 / colors.length);
    const pickColor = () => {
      const r = Math.random();
      let sum = 0;
      for (let i = 0; i < colors.length; i++) {
        sum += weights[i];
        if (r <= sum) return colors[i];
      }
      return colors[colors.length - 1];
    };
    const speedMin = opts.speedMin ?? 3;
    const speedMax = opts.speedMax ?? 10;
    const sizeMin = opts.sizeMin ?? 2;
    const sizeMax = opts.sizeMax ?? 6;

    return Array.from({ length: count }, () => {
      const angle = Math.random() * Math.PI * 2;
      const speed = speedMin + Math.random() * (speedMax - speedMin);
      return {
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (opts.upwardBias ?? 2.5),
        size: sizeMin + Math.random() * (sizeMax - sizeMin),
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.35,
        color: pickColor(),
        gravity: opts.gravity ?? 0.28,
        drag: opts.drag ?? 0.975,
        decay: opts.decay ?? 0.02,
        life: 1,
      };
    });
  }

  /**
   * Shared canvas particle runner — both the impact debris and the later
   * fall-phase dust puffs push into the same list and rAF loop instead of
   * each spinning up an independent one, so two bursts that happen to
   * overlap in real time don't fight over clearing/redrawing the same
   * canvas. Canvas instead of DOM nodes so 50+ particles cost one
   * clear+redraw per frame rather than 50 separately animated elements;
   * the loop stops itself once every particle's life reaches 0.
   */
  function spawnParticles(newParticles) {
    const canvas = document.getElementById("impact-canvas");
    if (!canvas || !canvas.getContext || !newParticles.length) return;
    const ctx = canvas.getContext("2d");
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const wantW = Math.round(rect.width * dpr);
    const wantH = Math.round(rect.height * dpr);
    if (canvas.width !== wantW || canvas.height !== wantH) {
      canvas.width = wantW;
      canvas.height = wantH;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    debrisParticles.push(...newParticles);
    if (debrisRunning) return;
    debrisRunning = true;

    function tick() {
      ctx.clearRect(0, 0, rect.width, rect.height);
      debrisParticles = debrisParticles.filter((p) => p.life > 0);
      debrisParticles.forEach((p) => {
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vrot;
        p.life -= p.decay;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size);
        ctx.restore();
      });
      if (debrisParticles.length) {
        requestAnimationFrame(tick);
      } else {
        debrisRunning = false;
        ctx.clearRect(0, 0, rect.width, rect.height);
      }
    }
    tick();
  }

  Animations.initImpactSection = initImpactSection;
})();
