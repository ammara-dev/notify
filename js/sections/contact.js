/** Contact form validation + simulated submit (section id="contact"). */
(function () {
  "use strict";

  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  function setFieldError(field, message) {
    const p = els.contactForm.querySelector(`.contact-error[data-for="${field}"]`);
    const input = els.contactForm.querySelector(`#contact-${field}`);
    if (message) {
      p.textContent = message;
      p.classList.remove("hidden");
      input.classList.add("border-rust");
      input.classList.remove("border-ink-700");
    } else {
      p.classList.add("hidden");
      input.classList.remove("border-rust");
      input.classList.add("border-ink-700");
    }
  }

  function validateField(field) {
    if (field === "name") {
      const ok = els.contactName.value.trim().length >= 2;
      setFieldError("name", ok ? "" : "Enter your full name.");
      return ok;
    }
    if (field === "email") {
      const ok = EMAIL_RE.test(els.contactEmail.value.trim());
      setFieldError("email", ok ? "" : "Enter a valid email address.");
      return ok;
    }
    const ok = els.contactMessage.value.trim().length >= 10;
    setFieldError("message", ok ? "" : "Message should be at least 10 characters.");
    return ok;
  }

  function bindContactForm() {
    [
      ["name", els.contactName],
      ["email", els.contactEmail],
      ["message", els.contactMessage],
    ].forEach(([field, input]) => {
      input.addEventListener("input", () => {
        // Only clear an existing error as the user fixes it — don't nag
        // about the other fields until they actually try to submit.
        const hasError = !els.contactForm.querySelector(`.contact-error[data-for="${field}"]`).classList.contains("hidden");
        if (hasError) validateField(field);
      });
    });

    els.contactForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const validName = validateField("name");
      const validEmail = validateField("email");
      const validMessage = validateField("message");
      if (!validName || !validEmail || !validMessage) return;

      els.contactForm.classList.add("hidden");
      els.contactSuccess.classList.remove("hidden");
      if (typeof gsap !== "undefined") {
        gsap.from(els.contactSuccess, { opacity: 0, y: 12, duration: 0.4, ease: "power2.out" });
      }
    });

    els.contactReset.addEventListener("click", () => {
      els.contactForm.reset();
      ["name", "email", "message"].forEach((f) => setFieldError(f, ""));
      els.contactSuccess.classList.add("hidden");
      els.contactForm.classList.remove("hidden");
    });
  }

  Sections.bindContactForm = bindContactForm;
})();
