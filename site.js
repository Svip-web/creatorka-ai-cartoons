(() => {
  "use strict";

  const notice = document.querySelector("#notice");
  const cinema = document.querySelector("#cinema");
  const player = cinema.querySelector("video");
  const error = cinema.querySelector("p");

  // Preview mode. No form, cookies or external registration endpoint.
  document.querySelectorAll("[data-registration]").forEach(button => {
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => notice.showModal());
  });

  document.querySelectorAll("[data-work]").forEach(button => {
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => {
      const base = "assets/work-" + button.dataset.work.padStart(2, "0");
      player.poster = base + ".webp";
      player.src = base + ".mp4";
      error.hidden = true;
      cinema.showModal();
      player.play().catch(() => { if (player.error) error.hidden = false; });
    });
  });

  player.addEventListener("error", () => { if (cinema.open) error.hidden = false; });
  cinema.addEventListener("close", () => {
    player.pause();
    player.removeAttribute("src");
    player.removeAttribute("poster");
    player.load();
  });

  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
    dialog.addEventListener("click", e => {
      if (e.target !== dialog) return;
      const box = dialog.getBoundingClientRect();
      if (e.clientX < box.left || e.clientY < box.top || e.clientX > box.right || e.clientY > box.bottom) {
        dialog.close();
      }
    });
  });

  if (!("IntersectionObserver" in window) || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const appear = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      appear.unobserve(target);
      if (target.matches("[data-count]")) {
        // The two demo counters use the sample values in the mockup.
        target.textContent = "221";
        [222, 223, 224].forEach((n, i) => setTimeout(() => { target.textContent = n; }, (i + 1) * 1000));
      } else {
        target.classList.add("entered");
      }
    }
  }, { threshold: 0.06 });
  document.querySelectorAll("[data-count], .tickets, .lesson-middle li, .lesson-extras, .portraits a, .work, .receipt, .sample")
    .forEach(el => appear.observe(el));
})();
