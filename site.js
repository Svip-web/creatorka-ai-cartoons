(() => {
  "use strict";

  const notice = document.querySelector("#notice");
  const cinema = document.querySelector("#cinema");
  const player = cinema.querySelector("video");
  const error = cinema.querySelector("p");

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

  const story = document.querySelector("#story-player");
  const storyTitle = story.querySelector("h2");
  const stories = [...document.querySelectorAll("[data-story]")];
  const video = story.querySelector("video");
  const storyError = story.querySelector("p");
  function openStory(button) {
    if (story.open) return;
    storyTitle.textContent = button.querySelector("b").textContent;
    storyError.hidden = true;
    video.poster = button.querySelector("img").src;
    video.src = "media/" + button.id + ".mp4";
    story.showModal();
    video.play().catch(() => { if (video.error) storyError.hidden = false; });
  }
  stories.forEach(button => button.addEventListener("click", () => openStory(button)));
  video.addEventListener("error", () => { if (story.open) storyError.hidden = false; });
  story.addEventListener("close", () => {
    video.pause();
    video.removeAttribute("src");
    video.removeAttribute("poster");
    video.load();
    if (stories.some(button => "#" + button.id === location.hash)) {
      history.replaceState(null, "", location.pathname + location.search);
    }
  });

  function linkedStory() {
    const card = stories.find(button => "#" + button.id === location.hash);
    if (card) {
      card.scrollIntoView({ block: "center" });
      openStory(card);
    }
  }
  window.addEventListener("hashchange", linkedStory);
  linkedStory();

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
      target.classList.add("entered");
    }
  }, { threshold: 0.06 });
  document.querySelectorAll(".tickets, .lesson-middle li, .lesson-extras, .portraits button, .work, .receipt, .sample")
    .forEach(el => appear.observe(el));
})();
