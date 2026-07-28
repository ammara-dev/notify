/**
 * FAQ accordion (section id="faq").
 *
 * Minimal list, not boxed cards: each row is separated by a single
 * hairline (border-b), with one border-t on the container to frame the
 * first row too — no per-item background or radius.
 *
 * Two ways in, one way out: hovering a row (or focusing its button via
 * keyboard) previews it open; clicking its button is the explicit
 * toggle, so it's also how an open row gets closed again — hover only
 * ever opens, it never auto-collapses on mouseleave, otherwise reading
 * an answer while the mouse drifts would slam it shut mid-sentence.
 * Both paths funnel through the same single-open bookkeeping, so hovering
 * a new row always closes whichever one (hover- or click-opened) was
 * open before it.
 *
 * The icon itself is a plus-to-minus: two centered bars (one fixed
 * horizontal, one starting rotated 90deg to read as a "+"). Opening
 * rotates only the vertical bar down onto the horizontal one, so the two
 * visually merge into a single "-" — no icon swap, no separate "x"
 * shape, just one bar rotating away. Centering uses `inset-0 m-auto`
 * rather than a translate-based transform, so GSAP's `rotate` tween is
 * the only transform ever applied to that bar (a translate + a
 * GSAP-driven transform on the same element would fight each other).
 * Height and the answer's own fade/slide run on the same timeline as the
 * rotation so the whole open/close reads as one fluid motion rather than
 * three separate animations.
 */
(function () {
  "use strict";

  // Opening/closing a row changes #faq-list's height, which shifts the
  // Contact section below it — GSAP ScrollTrigger only re-measures a
  // trigger's position on its own initiative on window resize/load, never
  // on arbitrary DOM/content changes, so without this its trigger keeps
  // pointing at wherever Contact *used* to sit.
  function refreshScrollTriggers() {
    if (typeof ScrollTrigger !== "undefined") ScrollTrigger.refresh();
  }

  function renderFaq() {
    els.faqList.innerHTML = Data.FAQS.map((f, i) => `
      <div class="faq-item border-b border-ink-700" data-index="${i}">
        <button type="button" class="faq-toggle w-full flex items-center justify-between gap-5 py-5 text-left" aria-expanded="false">
          <span class="font-display font-medium text-paper text-base md:text-lg">${f.q}</span>
          <span class="faq-icon relative w-8 h-8 rounded-full border border-ink-700 text-paper-muted flex items-center justify-center shrink-0 transition-colors duration-300">
            <span class="absolute inset-0 m-auto w-3.5 h-[1.5px] bg-current rounded-full"></span>
            <span class="faq-icon-v absolute inset-0 m-auto w-3.5 h-[1.5px] bg-current rounded-full" style="transform:rotate(90deg);"></span>
          </span>
        </button>
        <div class="faq-body overflow-hidden" style="height:0;">
          <p class="faq-answer text-paper-muted text-sm leading-relaxed pb-6 max-w-lg">${f.a}</p>
        </div>
      </div>
    `).join("");

    els.faqList.querySelectorAll(".faq-item").forEach((item) => {
      const btn = item.querySelector(".faq-toggle");
      btn.addEventListener("click", () => toggleFaq(item));
      item.addEventListener("mouseenter", () => previewFaq(item));
      btn.addEventListener("focus", () => previewFaq(item));
    });
  }

  function openFaq(item) {
    item.classList.add("faq-open");
    const btn = item.querySelector(".faq-toggle");
    const body = item.querySelector(".faq-body");
    const answer = item.querySelector(".faq-answer");
    const icon = item.querySelector(".faq-icon");
    const vBar = item.querySelector(".faq-icon-v");

    btn.setAttribute("aria-expanded", "true");
    icon.classList.remove("border-ink-700", "text-paper-muted");
    icon.classList.add("border-gold/40", "bg-gold/10", "text-gold");

    if (typeof gsap !== "undefined") {
      gsap.set(answer, { opacity: 0, y: -6 });
      gsap.timeline()
        // onComplete, not mid-tween — refreshing while the height is still
        // animating would just re-measure the page at some other
        // intermediate (also wrong) height. See closeFaq's matching
        // comment for why this needs to happen at all.
        .to(body, { height: "auto", duration: 0.4, ease: "power2.inOut", onComplete: refreshScrollTriggers }, 0)
        .to(vBar, { rotate: 0, duration: 0.3, ease: "power2.out" }, 0)
        .to(answer, { opacity: 1, y: 0, duration: 0.3, ease: "power2.out" }, 0.1);
    } else {
      body.style.height = "auto";
    }
  }

  function closeFaq(item) {
    item.classList.remove("faq-open");
    const btn = item.querySelector(".faq-toggle");
    const body = item.querySelector(".faq-body");
    const answer = item.querySelector(".faq-answer");
    const icon = item.querySelector(".faq-icon");
    const vBar = item.querySelector(".faq-icon-v");

    btn.setAttribute("aria-expanded", "false");
    icon.classList.add("border-ink-700", "text-paper-muted");
    icon.classList.remove("border-gold/40", "bg-gold/10", "text-gold");

    if (typeof gsap !== "undefined") {
      gsap.timeline()
        .to(answer, { opacity: 0, y: -6, duration: 0.15, ease: "power1.in" }, 0)
        .to(body, { height: 0, duration: 0.35, ease: "power2.inOut", onComplete: refreshScrollTriggers }, 0.02)
        .to(vBar, { rotate: 90, duration: 0.3, ease: "power2.out" }, 0);
    } else {
      body.style.height = "0";
    }
  }

  function closeOtherFaqs(item) {
    els.faqList.querySelectorAll(".faq-item.faq-open").forEach((openItem) => {
      if (openItem !== item) closeFaq(openItem);
    });
  }

  function toggleFaq(item) {
    const isOpen = item.classList.contains("faq-open");
    closeOtherFaqs(item);
    isOpen ? closeFaq(item) : openFaq(item);
  }

  // Hover/focus preview: only ever opens. Closing stays the click's job, so
  // an answer never collapses out from under a reader whose mouse drifted.
  function previewFaq(item) {
    if (item.classList.contains("faq-open")) return;
    closeOtherFaqs(item);
    openFaq(item);
  }

  Sections.renderFaq = renderFaq;
})();
