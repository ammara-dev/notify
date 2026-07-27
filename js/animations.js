/**
 * Motion layer: Lenis smooth scroll, GSAP hero entrance, ScrollTrigger
 * reveals for every `.reveal` element, and a reusable number-counter.
 */
const Animations = (() => {
  let lenis = null;

  function initLenis() {
    if (typeof Lenis === "undefined") return;
    lenis = new Lenis({ duration: 1.1, smoothWheel: true });
    function raf(time) {
      lenis.raf(time);
      requestAnimationFrame(raf);
    }
    requestAnimationFrame(raf);
    if (window.gsap && window.ScrollTrigger) {
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add((time) => lenis.raf(time * 1000));
      gsap.ticker.lagSmoothing(0);
    }
  }

  function scrollTo(target) {
    if (lenis) {
      lenis.scrollTo(target, { duration: 1.2 });
    } else if (typeof target === "string") {
      document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
    } else {
      target?.scrollIntoView({ behavior: "smooth" });
    }
  }

  function initHero() {
    if (typeof gsap === "undefined") return;
    gsap.set("#hero .reveal", { opacity: 0, y: 24 });
    gsap.to("#hero .reveal", {
      opacity: 1,
      y: 0,
      duration: 0.9,
      stagger: 0.12,
      ease: "power3.out",
      delay: 0.15,
    });
  }

  function initScrollReveals() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    document.querySelectorAll(".reveal-section").forEach((section) => {
      const items = section.querySelectorAll(".reveal");
      if (!items.length) return;
      gsap.set(items, { opacity: 0, y: 28 });
      gsap.to(items, {
        opacity: 1,
        y: 0,
        duration: 0.8,
        stagger: 0.08,
        ease: "power3.out",
        scrollTrigger: {
          trigger: section,
          start: "top 75%",
          once: true,
        },
      });
    });
  }

  /**
   * Animates a numeric value inside `el` from its current displayed value to `to`,
   * formatting with `decimals` decimal places along the way. `suffix` (e.g. "%")
   * is appended after every intermediate value, not just the final one.
   */
  function animateNumber(el, to, decimals = 0, duration = 0.5, suffix = "") {
    if (!el) return;
    if (typeof gsap === "undefined") {
      el.textContent = to.toFixed(decimals) + suffix;
      return;
    }
    const from = parseFloat(el.textContent.replace(/,/g, "")) || 0;
    const proxy = { value: from };
    gsap.to(proxy, {
      value: to,
      duration,
      ease: "power2.out",
      onUpdate: () => {
        el.textContent = proxy.value.toLocaleString("en-PK", {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals,
        }) + suffix;
      },
    });
  }

  function fadeSwap(el, updateFn) {
    if (typeof gsap === "undefined") {
      updateFn();
      return;
    }
    gsap.timeline()
      .to(el, { opacity: 0, y: -6, duration: 0.18, ease: "power1.in" })
      .call(updateFn)
      .to(el, { opacity: 1, y: 0, duration: 0.25, ease: "power1.out" });
  }

  /**
   * Runs `fn` once, the first time `el` scrolls into view — the shared
   * trigger behind dashboard counters and the statistics progress rings,
   * so both start their animation only once it's actually visible.
   */
  function runOnScroll(el, fn, start = "top 85%") {
    if (!el) return;
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") {
      fn();
      return;
    }
    ScrollTrigger.create({
      trigger: el,
      start,
      once: true,
      onEnter: fn,
    });
  }

  // ---------- Impact transition (hero -> preview) ----------
  //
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
    const heading = document.getElementById("impact-heading");
    const left = document.getElementById("impact-left");
    const right = document.getElementById("impact-right");
    const ring = document.getElementById("impact-ring");
    if (!section || !stage || !heading || !left || !right) return;

    // Measured, not a guessed vw percentage — a fixed vw offset either
    // wastes scroll range on excess margin or isn't quite enough to clear
    // the viewport for wider text/narrower screens. Measuring each half's
    // actual resting position and computing exactly how far it needs to
    // travel to clear its own edge guarantees "begins outside the
    // viewport" regardless of text width or screen size. This has to
    // happen — and the shatter layer has to be built — *before* anything
    // below moves left/right off-screen, since both depend on the
    // heading's true resting position/appearance.
    const OFF_SCREEN_MARGIN = 60;
    const leftRest = left.getBoundingClientRect();
    const rightRest = right.getBoundingClientRect();
    const xLeftStart = -(leftRest.right + OFF_SCREEN_MARGIN);
    const xRightStart = window.innerWidth - rightRest.left + OFF_SCREEN_MARGIN;

    const shatter = buildShatterLayer(heading, stage);

    gsap.set(left, { x: xLeftStart, opacity: 0 });
    gsap.set(right, { x: xRightStart, opacity: 0 });
    // Idle state for the shockwave ring — invisible until fireImpactBurst()
    // animates it. Without this it'd sit at its bare-HTML resting size
    // (scale 1, opacity 1: fully visible) as a small static gold circle
    // the whole time, not just at the moment of collision.
    if (ring) gsap.set(ring, { opacity: 0, scale: 0.4 });

    const tl = gsap.timeline({
      scrollTrigger: {
        id: "impact-main",
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        // Seconds of smoothing between raw scroll position and the
        // timeline's playhead — higher than a typical scrub value on
        // purpose, so the whole sequence drifts with a heavier, more
        // deliberate feel instead of tracking the scrollbar 1:1.
        scrub: 1.1,
      },
    });

    tl
      // sine.in: a rounder, gentler acceleration curve than the power
      // eases — reads as smoother/more premium, still clearly gaining
      // speed into the collision rather than moving at a constant rate.
      .to(left, { x: 0, duration: IMPACT_PROGRESS, ease: "sine.in" }, 0)
      .to(right, { x: 0, duration: IMPACT_PROGRESS, ease: "sine.in" }, 0)
      .to([left, right], { opacity: 1, duration: IMPACT_PROGRESS * 0.25, ease: "power1.out" }, 0)
      // Direction-gated so it only fires scrolling forward through this
      // point, not on every small back-and-forth wiggle if the user
      // hovers the scrollbar right at the threshold; scrolling back above
      // it and returning re-arms it, same as a fresh forward pass.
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
   * coordinates relative to #impact-stage since that's the shatter layer's
   * containing block.
   */
  function buildShatterLayer(heading, stage) {
    const headingRect = heading.getBoundingClientRect();
    const stageRect = stage.getBoundingClientRect();

    const layer = document.createElement("div");
    layer.id = "impact-shatter";
    layer.setAttribute("aria-hidden", "true");
    layer.style.position = "absolute";
    layer.style.left = headingRect.left - stageRect.left + "px";
    layer.style.top = headingRect.top - stageRect.top + "px";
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

    stage.appendChild(layer);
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

  function fireImpactBurst() {
    const flash = document.getElementById("impact-flash");
    const ring = document.getElementById("impact-ring");
    const stage = document.getElementById("impact-stage");
    const canvas = document.getElementById("impact-canvas");

    gsap.killTweensOf([flash, ring, stage]);

    if (flash) {
      gsap.timeline()
        .set(flash, { opacity: 0 })
        .to(flash, { opacity: 0.85, duration: 0.06, ease: "power1.in" })
        .to(flash, { opacity: 0, duration: 0.35, ease: "power2.out" });
    }

    if (ring) {
      gsap.fromTo(
        ring,
        { scale: 0.4, opacity: 0.9 },
        { scale: 16, opacity: 0, duration: 0.9, ease: "power2.out" }
      );
    }

    // Screen shake: a handful of small, quickly-decaying random offsets on
    // the pinned stage itself (not the page/body), so the nav above it and
    // the scrollbar stay put — only the impact zone rattles.
    if (stage) {
      const shake = gsap.timeline();
      const kicks = [
        [-14, 6], [12, -9], [-10, 7], [7, -5], [-4, 3], [2, -1],
      ];
      kicks.forEach(([x, y]) => shake.to(stage, { x, y, duration: 0.045, ease: "power1.out" }));
      shake.to(stage, { x: 0, y: 0, duration: 0.08, ease: "power1.out" });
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

  // ---------- Preview card stack ----------

  // Box-shadows GSAP tweens between — same number/order of comma-separated
  // layers in both so it interpolates each numeric component instead of
  // hard-cutting between two unrelated strings.
  const STACK_SHADOW_REST = "0px 10px 24px 0px rgba(0,0,0,0.35), 0px 0px 0px 1px rgba(217,169,78,0)";
  const STACK_SHADOW_ACTIVE = "0px 28px 56px 0px rgba(0,0,0,0.6), 0px 0px 0px 1px rgba(217,169,78,0.25)";

  /**
   * The notification-type cards start stacked exactly on top of each other
   * (card 0 on top, fully active; the rest peeking out behind at a slight
   * offset) and peel away one at a time as the user scrolls — a full-width
   * take on the classic "stack of cards" scroll pattern, driven entirely by
   * scroll position (scrub) rather than time.
   *
   * Each card after the first gets two scrubbed tweens sharing the SAME
   * timeline position as the card ahead of it: as card i exits (slides up,
   * fades out), card i+1 simultaneously animates from its resting "peeking
   * behind" state into the active state (full scale/brightness/shadow) —
   * settling in a bit before card i has fully left, so there's never a
   * moment where neither card reads as "in focus." The last card also
   * exits at the end, leaving the stage empty right before it unpins into
   * the Dashboard section below, the same "clear the stage before handing
   * off" beat used at the end of the impact sequence.
   */
  function initStackCards() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    const track = document.getElementById("stack-track");
    const cards = Array.from(document.querySelectorAll("#stack-cards .stack-card"));
    if (!track || !cards.length) return;

    // How much scroll each card gets to itself, in vh — generous enough
    // that the peel-away reads as smooth and deliberate rather than rushed.
    const VH_PER_CARD = 75;
    track.style.height = cards.length * VH_PER_CARD + "vh";

    cards.forEach((card, i) => {
      gsap.set(card, { zIndex: cards.length - i, transformOrigin: "50% 50%" });
      if (i === 0) {
        gsap.set(card, { y: 0, scale: 1, opacity: 1, filter: "brightness(1)", boxShadow: STACK_SHADOW_ACTIVE });
      } else {
        // Cards further back in the initial stack peek out progressively
        // less — a small downward offset, slightly smaller, slightly
        // dimmer — so the unopened stack still reads as "there's more
        // here" before any scrolling happens.
        const behind = Math.min(i, 4);
        gsap.set(card, {
          y: behind * 10,
          scale: 1 - behind * 0.02,
          opacity: 1 - behind * 0.12,
          filter: "brightness(0.75)",
          boxShadow: STACK_SHADOW_REST,
        });
      }
    });

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: track,
        start: "top top",
        end: "bottom bottom",
        scrub: 0.8,
      },
    });

    const step = 100 / cards.length;

    cards.forEach((card, i) => {
      const rangeStart = i * step;

      if (i > 0) {
        tl.to(
          card,
          {
            y: 0,
            scale: 1,
            opacity: 1,
            filter: "brightness(1)",
            boxShadow: STACK_SHADOW_ACTIVE,
            duration: step * 0.7,
            ease: "power2.out",
          },
          rangeStart - step
        );
      }

      // Slides up and fades out — not a stand-in for opacity as the sole
      // effect, but paired with it per the brief ("smoothly fade the
      // previous card as it moves upward").
      tl.to(
        card,
        { y: "-135%", opacity: 0, duration: step, ease: "power1.in" },
        rangeStart
      );
    });
  }

  // ---------- Dashboard overview: wave parallax background ----------
  //
  // Unlike the impact/stack sequences above, #dashboard isn't pinned/
  // sticky — it's a normal in-flow section, so "parallax" here is just each
  // wave layer translating a different distance across the same scroll
  // range (trigger enters at the bottom of the viewport, ends at the top),
  // the same idea as the reference's per-layer scroll multiplier, driven
  // through ScrollTrigger/scrub instead of a raw scroll listener so it stays
  // in sync with Lenis's smoothed scroll position rather than the raw
  // (unsmoothed) window.scrollY the reference reads directly.
  function initDashboardWaves() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    const section = document.getElementById("dashboard");
    const waves = document.getElementById("dashboard-waves");
    const layers = waves ? Array.from(waves.querySelectorAll("[data-wave-layer]")) : [];
    if (!section || !waves || !layers.length) return;

    // Hidden until the section is actually on screen, then a quick one-shot
    // fade — "visible as soon as the section enters the viewport" — kept
    // separate from the scrubbed drift below so the reveal always finishes
    // in the same 0.6s regardless of how fast the user scrolls past it.
    gsap.set(waves, { opacity: 0 });
    runOnScroll(
      waves,
      () => gsap.to(waves, { opacity: 1, duration: 0.6, ease: "power1.out" }),
      "top bottom"
    );

    // Travel distance in px per layer, back to front — the "depth" comes
    // entirely from how far each one moves over the identical scroll range,
    // not from any per-layer trigger of its own.
    const TRAVEL = { back: 16, mid: 36, front: 62 };

    layers.forEach((layer) => {
      const distance = TRAVEL[layer.dataset.waveLayer] ?? 32;
      gsap.fromTo(
        layer,
        { y: -distance },
        {
          y: distance,
          ease: "none",
          scrollTrigger: {
            trigger: section,
            start: "top bottom",
            end: "bottom top",
            scrub: true,
          },
        }
      );
    });
  }

  // ---------- Shared: smooth spline through a set of points ----------
  //
  // Catmull-Rom-to-Bezier conversion — the standard way to draw a curve
  // that passes through every given point with continuous tangents at each
  // one (no cusps), unlike a chain of independent "up-then-back-down"
  // bezier arcs sharing a flat baseline, which reads as a row of scallops
  // meeting at sharp points rather than one flowing line. Used both by the
  // dashboard wave-cap (open strip) and the heading highlight (closed
  // loop) below.
  function catmullRomToBezierPath(points, closed) {
    const n = points.length;
    const at = (i) => (closed ? points[((i % n) + n) % n] : points[Math.max(0, Math.min(n - 1, i))]);
    let d = `M ${points[0].x},${points[0].y} `;
    const segments = closed ? n : n - 1;
    for (let i = 0; i < segments; i++) {
      const p0 = at(i - 1);
      const p1 = at(i);
      const p2 = at(i + 1);
      const p3 = at(i + 2);
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += `C ${cp1x},${cp1y} ${cp2x},${cp2y} ${p2.x},${p2.y} `;
    }
    if (closed) d += "Z";
    return d;
  }

  // ---------- Dashboard wave-cap: organic top-edge transition ----------
  //
  // Replaces the straight border that used to sit between #preview (black)
  // and #dashboard (gold) with a continuous, organically-varying wave line
  // (via catmullRomToBezierPath above) rather than a straight edge — one
  // repeating cycle of points at varying heights above/below a shared
  // baseline, drawn several cycles wide, then drifted forever by shifting
  // exactly one full cycle-width at a time. Every point at index i has the
  // same y as the point at i + CAP_POINT_DY.length, and the spline only
  // ever looks at each point's immediate neighbors, so the curve truly
  // repeats every cycle-width and the shift never shows a seam.
  const CAP_POINT_DY = [0, -38, 12, -62, -22, -48, 6, -70, -16, -34];
  const CAP_SEGMENT_W = 200;
  const CAP_CYCLE_WIDTH = CAP_POINT_DY.length * CAP_SEGMENT_W;
  const CAP_BASE_Y = 100;
  const CAP_VIEW_H = 200;
  const CAP_CYCLES_DRAWN = 3; // drawn wider than the viewBox so a full cycle-width shift never exposes an edge

  function buildCapPath() {
    const totalPoints = CAP_POINT_DY.length * CAP_CYCLES_DRAWN + 1;
    const points = [];
    for (let i = 0; i < totalPoints; i++) {
      points.push({ x: i * CAP_SEGMENT_W, y: CAP_BASE_Y + CAP_POINT_DY[i % CAP_POINT_DY.length] });
    }
    const lastX = (totalPoints - 1) * CAP_SEGMENT_W;
    return catmullRomToBezierPath(points, false) + `L ${lastX},${CAP_VIEW_H} L 0,${CAP_VIEW_H} Z`;
  }

  function initDashboardWaveCap() {
    if (typeof gsap === "undefined" || typeof ScrollTrigger === "undefined") return;
    gsap.registerPlugin(ScrollTrigger);

    const section = document.getElementById("dashboard");
    const cap = document.getElementById("dashboard-wave-cap");
    const group = document.getElementById("wave-cap-group");
    if (!section || !cap || !group) return;

    const svgNS = "http://www.w3.org/2000/svg";
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("fill", "#D9A94E");
    path.setAttribute("d", buildCapPath());
    group.appendChild(path);

    // Rise: parked below its resting spot until the section starts
    // entering the viewport, then scrubbed up to y:0 well before the
    // section is fully on screen. Scroll-driven only across that range —
    // once scroll passes the trigger's `end`, GSAP simply stops updating
    // the tween, so the cap stays parked at y:0 for the rest of the
    // section's scroll life instead of continuing to move. 130 comfortably
    // exceeds the cap's own overlap-into-the-black-section distance at
    // every breakpoint (the -top-* offsets in index.html, up to -96px at
    // lg — the baseline sits at 50% of the cap's own height), so at rest
    // (pre-scroll) the whole line sits fully sunk below the section's top
    // edge with nothing showing yet.
    gsap.fromTo(
      cap,
      { y: 130 },
      {
        y: 0,
        ease: "none",
        scrollTrigger: {
          trigger: section,
          start: "top bottom",
          end: "top 75%",
          scrub: true,
        },
      }
    );

    // Flow: a slow, constant horizontal drift, entirely independent of
    // scroll position — "living water" rather than a static divider.
    // Starts the first time the section nears the viewport and then just
    // keeps going, same as the rise above not needing a reduced-motion
    // gate (consistent with every other scroll-driven sequence in this
    // file — only the free-running custom cursor trail respects that
    // preference).
    runOnScroll(
      cap,
      () => gsap.to(group, { x: "-=" + CAP_CYCLE_WIDTH, duration: 72, ease: "none", repeat: -1 }),
      "top bottom"
    );
  }

  // ---------- Dashboard heading: hand-drawn highlight on "semester" ----------
  //
  // A closed, irregular-radius loop around #dash-highlight-word, built the
  // same way as the wave-cap above (catmullRomToBezierPath, just closed
  // into a ring instead of an open strip) so the outline reads as sketched
  // rather than a perfect ellipse. The SVG box is sized purely via the
  // negative-inset CSS classes on it in index.html (no runtime measurement
  // of the word needed) — preserveAspectRatio="xMidYMid meet" keeps the
  // ring's own proportions intact regardless of exactly how wide "semester"
  // renders at a given breakpoint, at the cost of not hugging the word
  // pixel-tight, which reads as fine for a loose hand-drawn highlight (the
  // reference this was modeled on doesn't hug its word tightly either).
  function buildHighlightPath() {
    const cx = 110;
    const cy = 35;
    const rx = 100;
    const ry = 28;
    // Per-point radius multiplier — irregular on purpose, so the ring reads
    // as one hand-drawn pass rather than a machine-perfect ellipse.
    const wobble = [1, 0.9, 1.08, 0.94, 1.05, 0.88, 1.1, 0.92, 1.04, 0.96, 1.07, 0.9];
    const points = wobble.map((f, i) => {
      const a = (i / wobble.length) * Math.PI * 2;
      return { x: cx + Math.cos(a) * rx * f, y: cy + Math.sin(a) * ry * f };
    });
    return catmullRomToBezierPath(points, true);
  }

  function initHeadingHighlight() {
    if (typeof gsap === "undefined") return;

    const word = document.getElementById("dash-highlight-word");
    const group = document.getElementById("dash-highlight-group");
    if (!word || !group) return;

    const svgNS = "http://www.w3.org/2000/svg";
    const path = document.createElementNS(svgNS, "path");
    path.setAttribute("d", buildHighlightPath());
    path.setAttribute("fill", "none");
    path.setAttribute("stroke", "#0B0B0A");
    path.setAttribute("stroke-width", "3");
    path.setAttribute("stroke-linecap", "round");
    path.setAttribute("stroke-linejoin", "round");
    group.appendChild(path);

    // Gentle continuous breathing — a small symmetric scale/rotate wobble
    // around the ring's own center, not a scroll-driven effect like the
    // wave-cap above, since a heading highlight should just feel quietly
    // alive once on screen rather than tied to scroll position. Started
    // only once the heading is actually near the viewport (runOnScroll),
    // same discipline as the rest of this file.
    gsap.set(group, { transformOrigin: "50% 50%", rotation: -1.2, scale: 0.98 });
    runOnScroll(
      word,
      () =>
        gsap.to(group, {
          rotation: 1.2,
          scale: 1.02,
          duration: 4.2,
          ease: "sine.inOut",
          yoyo: true,
          repeat: -1,
        }),
      "top 90%"
    );
  }

  function init() {
    initLenis();
    initHero();
    initScrollReveals();
    initImpactSection();
    initStackCards();
    initDashboardWaves();
    initDashboardWaveCap();
    initHeadingHighlight();
  }

  return { init, scrollTo, animateNumber, fadeSwap, runOnScroll };
})();
