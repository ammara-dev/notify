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

  // ---------- Dashboard stat cards: shuffle/stack deck ----------
  //
  // Studied (not copied) from a radio-input CSS deck: one card "checked"
  // at a time reads as the top of the stack — its own tilt straightens out
  // and its content reveals — while every other card keeps its own resting
  // tilt and recedes behind it, z-index cascading down the further a card
  // sits from the active one in sequence. Recreated with a plain `current`
  // index and GSAP instead of :checked/:has() chains (the reference's own
  // "buggy going backwards" caveat is exactly the kind of edge case a real
  // index variable sidesteps): every card is absolute/inset-0 (all six
  // stacked at the identical spot, see the .stat-card markup in
  // js/main.js's renderDashboard), each carrying its own data-rest-angle
  // for what it looks like while *not* active.
  //
  // Replaces the earlier hover-driven arc/fan: with 6 stat numbers that
  // actually need to be read, showing all of them at once and expecting
  // hover to surface each one didn't work — a deck shows exactly one,
  // fully sized and legible, and works identically at every breakpoint
  // (no lg:-only gating needed, unlike the fan).
  const STACK_TRANSITION_MS = 550;

  function initDashboardStack() {
    if (typeof gsap === "undefined") return;

    const stack = document.getElementById("dashboard-stack");
    const cards = stack ? Array.from(stack.querySelectorAll(".stat-card")) : [];
    const prevBtn = document.getElementById("stack-prev");
    const nextBtn = document.getElementById("stack-next");
    const counterEl = document.getElementById("stack-counter");
    if (!stack || !cards.length) return;

    const n = cards.length;
    let current = 0;
    let animating = false;

    // How far *forward* (wrapping) card i sits from the active one — the
    // reference's own z-index cascade is keyed off this same "next, next
    // +1, next+2…" distance, not raw index difference, so the upcoming
    // card in sequence is always the one peeking out most from behind.
    function forwardDistance(i) {
      return (i - current + n) % n;
    }

    function apply(animate) {
      cards.forEach((card, i) => {
        const restAngle = parseFloat(card.dataset.restAngle) || 0;
        const isActive = i === current;
        gsap.to(card, {
          rotation: isActive ? 0 : restAngle,
          scale: isActive ? 1 : 0.94,
          zIndex: isActive ? n + 1 : n - forwardDistance(i),
          duration: animate ? STACK_TRANSITION_MS / 1000 : 0,
          ease: "back.out(1.6)",
        });
        gsap.to(card.querySelectorAll(".stat-card-fade"), {
          opacity: isActive ? 1 : 0,
          y: isActive ? 0 : 14,
          duration: animate ? 0.4 : 0,
          delay: animate && isActive ? 0.18 : 0,
          ease: "power2.out",
          overwrite: true,
        });
      });
      if (counterEl) counterEl.textContent = `${current + 1} / ${n}`;
    }

    function goTo(index, animate) {
      if (animating && animate) return;
      current = ((index % n) + n) % n;
      if (animate) {
        animating = true;
        gsap.delayedCall(STACK_TRANSITION_MS / 1000, () => (animating = false));
      }
      apply(animate);

      const counterValueEl = cards[current].querySelector(".counter-value");
      if (counterValueEl) {
        // Recounts from 0 every time this card becomes active (not just
        // the first time it's scrolled into view) — each shuffle is its
        // own small reveal moment, matching the reference's own habit of
        // re-running its reveal choreography on every activation.
        counterValueEl.textContent = "0";
        animateNumber(counterValueEl, parseFloat(counterValueEl.dataset.target), 0, 1.1);
      }
    }

    apply(false);
    if (prevBtn) prevBtn.addEventListener("click", () => goTo(current - 1, true));
    if (nextBtn) nextBtn.addEventListener("click", () => goTo(current + 1, true));

    // The very first activation waits for the deck to actually be on
    // screen, same as every other count-up on this page; every later one
    // is a direct response to a click, so it never needs to wait.
    runOnScroll(stack, () => goTo(0, true), "top 85%");
  }

  // ---------- Dashboard heading: hand-drawn highlight on "semester" ----------
  //
  // Adapted directly from a hover-triggered reference that sketches a
  // fixed hand-drawn SVG path around a link on mouseenter: same path data
  // (see #dash-highlight-path in index.html, recolored to ink), same
  // preserveAspectRatio="none" stretch-to-fit trick — one fixed shape,
  // stretched non-uniformly to match whatever box the target measures out
  // to, which is how the reference adapts to any hovered link's width/
  // height without needing to know it in advance — and the same
  // getTotalLength() + dasharray/dashoffset reveal. Two differences: this
  // triggers once on scroll instead of on hover (a heading doesn't have a
  // hover moment to hang the effect on), and it re-measures on font-settle
  // and window resize rather than once right before a hover fires, since a
  // scroll-triggered effect has to stay correct across whatever layout
  // changes happen between page load and the moment it's actually shown.
  const HIGHLIGHT_PAD_X = 25; // matches the reference's `width: w + 50` (25px each side)
  const HIGHLIGHT_PAD_Y = 20; // matches the reference's `height: h + 40` (20px top/bottom)

  function initHeadingHighlight() {
    if (typeof gsap === "undefined") return;

    const word = document.getElementById("dash-highlight-word");
    const svg = document.getElementById("dash-highlight-svg");
    const path = document.getElementById("dash-highlight-path");
    if (!word || !svg || !path) return;

    let started = false;

    // Resizes/positions the svg box around the word's current measured
    // size — the fixed path inside just stretches to fill it, via
    // preserveAspectRatio="none" on the svg itself, so there's no path
    // geometry to rebuild here, only the box. Run once at load, again once
    // webfonts settle (the very first measurement may still be against a
    // fallback font), and again on every resize, so the box always
    // matches the word's *actual* current rendered size. Never shifts
    // layout (the svg is absolutely positioned, out of flow) and never
    // flickers: before the draw-in has started this just silently resizes
    // the still-fully-hidden path; afterward dasharray/dashoffset are left
    // alone (dashoffset:0 still means "fully shown" regardless of the
    // path's current on-screen size), so only the box updates, never the
    // visibility.
    function layout() {
      const w = word.offsetWidth;
      const h = word.offsetHeight;
      if (!w || !h) return;

      svg.style.width = w + HIGHLIGHT_PAD_X * 2 + "px";
      svg.style.height = h + HIGHLIGHT_PAD_Y * 2 + "px";
      svg.style.left = -HIGHLIGHT_PAD_X + "px";
      svg.style.top = -HIGHLIGHT_PAD_Y + "px";

      if (!started) {
        const length = path.getTotalLength();
        gsap.set(path, { strokeDasharray: length, strokeDashoffset: length });
      }
    }

    layout();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

    let resizeTimer = null;
    window.addEventListener("resize", () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(layout, 150);
    });

    gsap.set(path, { transformOrigin: "50% 50%" });

    // Draw-in: one shot, the first time the heading nears the viewport —
    // runOnScroll's ScrollTrigger is `once: true` internally, so this never
    // re-triggers on a later scroll back into view. A gentle ease (not
    // linear) so the stroke reads as a hand slowing into the first point
    // and out of the last, like someone actually sketching it — the
    // reference randomizes duration per path for the same "not
    // mechanical" reason, but with only one path here a fixed gentle ease
    // does the same job.
    runOnScroll(
      word,
      () => {
        started = true;
        gsap.to(path, {
          strokeDashoffset: 0,
          duration: 1.8,
          ease: "power1.inOut",
          onComplete: () => {
            // Only once the line is fully drawn: a small symmetric
            // scale/rotate wobble, subtle enough to read as "quietly
            // alive" rather than compete with the drawing that just
            // finished.
            gsap.fromTo(
              path,
              { rotation: -0.6, scale: 0.99 },
              { rotation: 0.6, scale: 1.01, duration: 4.5, ease: "sine.inOut", yoyo: true, repeat: -1 }
            );
          },
        });
      },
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
    initDashboardStack();
    initHeadingHighlight();
  }

  return { init, scrollTo, animateNumber, fadeSwap, runOnScroll };
})();
