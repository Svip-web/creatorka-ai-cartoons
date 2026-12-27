(() => {
  "use strict";


  // Use Kyiv calendar days, including when midnight falls near a DST change.
  const day = document.querySelector("[data-date]");
  const kyivDate = timeZone => new Intl.DateTimeFormat("uk-UA", {
    timeZone, year: "numeric", month: "numeric", day: "numeric"
  });
  let kyiv;
  try { kyiv = kyivDate("Europe/Kyiv"); }
  catch { kyiv = kyivDate("Europe/Kiev"); } // Older WebKit time zone database.
  const label = new Intl.DateTimeFormat("uk-UA", {
    timeZone: "UTC", month: "long", day: "numeric"
  });
  function showDate() {
    const parts = Object.fromEntries(kyiv.formatToParts(new Date()).map(p => [p.type, p.value]));
    const tomorrow = new Date(Date.UTC(+parts.year, +parts.month - 1, +parts.day + 1));
    day.dateTime = tomorrow.toISOString().slice(0, 10);
    day.querySelector("span").textContent = label.format(tomorrow);
  }
  showDate();
  window.addEventListener("pageshow", showDate);
  document.addEventListener("visibilitychange", showDate);
  setInterval(showDate, 60000);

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
      player.poster = button.querySelector("video").poster;
      player.src = base + ".mp4?v=aqua10";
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
    storyTitle.textContent = button.querySelector("b").innerText.replace("\n", " · ");
    storyError.hidden = true;
    video.poster = button.querySelector("video").poster;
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


  // Short, silent previews only play when the lesson is visible.
  const lessonClips = document.querySelectorAll("[data-lesson]");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  for (const button of lessonClips) {
    const clip = button.querySelector("video");
    const name = button.querySelector(".pass-name").innerText.replace(/\s+/g," ");
    let wanted = !reduced.matches, visible = false;
    function reflect() {
      button.setAttribute("aria-pressed", String(!clip.paused));
      button.setAttribute("aria-label", (clip.paused ? "Відтворити прев’ю. " : "Призупинити прев’ю. ") + name);
    }
    function sync() {
      if (!wanted || document.hidden || !visible) clip.pause();
      else clip.play().catch(reflect);
    }
    button.addEventListener("click", () => {
      wanted = clip.paused;
      if (wanted) clip.play().catch(reflect);
      else clip.pause();
    });
    clip.addEventListener("playing", reflect);
    clip.addEventListener("pause", reflect);
    reduced.addEventListener?.("change", () => { wanted = !reduced.matches; sync(); });
    document.addEventListener("visibilitychange", sync);
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].intersectionRatio >= .45;
        sync();
      }, { threshold: [0, .45] }).observe(button);
    } else {
      visible = true;
      wanted = false;
    }
    reflect();
  }


  // Gallery and review tiles are silent, and only load when on screen.
  const inline = [...document.querySelectorAll(".autoclip")];
  const visibleClips = new Set();
  function syncTiles() {
    const covered = document.hidden || !!document.querySelector("dialog[open]");
    for (const item of inline) {
      if (!visibleClips.has(item) || covered || reduced.matches) {
        item.pause();
        continue;
      }
      if (!item.getAttribute("src")) item.src = item.dataset.src;
      item.muted = true;
      item.play().catch(() => {}); // Low Power Mode can block autoplay. The poster remains tappable.
    }
  }
  if ("IntersectionObserver" in window) {
    const inFrame = new IntersectionObserver(entries => {
      for (const e of entries) {
        if (e.isIntersecting) visibleClips.add(e.target);
        else visibleClips.delete(e.target);
      }
      syncTiles();
    });
    inline.forEach(item => {
      item.autoplay = false;
      inFrame.observe(item);
      if (!item.loop) {
        const repeat = () => {
          if (!visibleClips.has(item)) return;
          item.currentTime = 6.5;
          syncTiles();
        };
        item.addEventListener("timeupdate", () => { if (item.currentTime >= 12.4) repeat(); });
        item.addEventListener("ended", repeat);
      }
    });
    const dialogs = new MutationObserver(syncTiles);
    document.querySelectorAll("dialog").forEach(d => dialogs.observe(d,{attributes:true,attributeFilter:["open"]}));
    document.addEventListener("visibilitychange", syncTiles);
    reduced.addEventListener?.("change", syncTiles);
  }

  // The three short takes play only while the editor is in view.
  function initScenes(studio) {
    const video = studio.querySelector("video");
    const screen = studio.querySelector(".screen");
    const cuts = [...studio.querySelectorAll("[data-clip]")];
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let active = 0, wanted = !motion.matches, visible = false, attempt = 0;
    function paint() {
      const t = video.duration > 0 ? video.currentTime / video.duration : 0;
      studio.style.setProperty("--position", ((active + t) * 100 / cuts.length) + "%");
    }
    function sync() {
      const id = ++attempt;
      const shouldPlay = wanted && visible && !document.hidden;
      screen.setAttribute("aria-label", shouldPlay ? "Поставити відео на паузу" : "Відтворити відео");
      if (!shouldPlay) {
        video.pause();
        studio.removeAttribute("data-playing");
        return;
      }
      if (!video.getAttribute("src")) video.src = "media/clip-" + cuts[active].dataset.clip + ".mp4";
      video.muted = true;
      video.play().catch(() => {
        if (id === attempt) { wanted = false; sync(); }
      });
    }
    function select(index, manual) {
      ++attempt;
      active = index;
      for (const cut of cuts) cut.setAttribute("aria-pressed", cut === cuts[index] ? "true" : "false");
      video.poster = cuts[index].querySelector("img").src;
      video.src = "media/clip-" + cuts[index].dataset.clip + ".mp4";
      if (manual) wanted = true;
      paint();
      sync();
    }
    cuts.forEach((button, i) => button.addEventListener("click", () => select(i, true)));
    screen.addEventListener("click", () => { wanted = !wanted; sync(); });
    video.addEventListener("timeupdate", paint);
    video.addEventListener("playing", () => studio.setAttribute("data-playing", ""));
    video.addEventListener("ended", () => {
      if (motion.matches) { wanted = false; sync(); }
      else select((active + 1) % cuts.length, false);
    });
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener?.("change", () => { if (motion.matches) { wanted = false; sync(); } });
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => {
        visible = entries[entries.length - 1].intersectionRatio >= .25;
        sync();
      }, {threshold:[0,.25]}).observe(screen);
    } else { visible = true; sync(); }
  }
  document.querySelectorAll(".studio").forEach(initScenes);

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
