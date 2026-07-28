/**
 * Notification preview card stack (js/sections/preview.js builds the
 * static .stack-card markup this animates — see renderStackCards there).
 *
 * Box-shadows GSAP tweens between — same number/order of comma-separated
 * layers in both so it interpolates each numeric component instead of
 * hard-cutting between two unrelated strings.
 */
(function () {
  "use strict";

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

  Animations.initStackCards = initStackCards;
})();
