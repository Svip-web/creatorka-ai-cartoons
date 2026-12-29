(() => {
  "use strict";

  // Use Kyiv calendar days, including when midnight falls near a DST change.
  const dates = document.querySelectorAll("[data-date]");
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
    dates.forEach(day => {
      day.dateTime = tomorrow.toISOString().slice(0, 10);
      day.querySelector("span").textContent = label.format(tomorrow);
    });
  }
  showDate();
  window.addEventListener("pageshow", showDate);
  document.addEventListener("visibilitychange", showDate);
  setInterval(showDate, 60000);

  const cinema = document.querySelector("#cinema");
  const player = cinema.querySelector("video");
  const error = cinema.querySelector("p");

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const registration = document.getElementById("registration");
  const attendance = document.querySelectorAll("[data-attendance]");
  // The client-side preview uses the figures from the brief, never visitor data.
  const setCount = value => attendance.forEach(n => { n.textContent = value; });
  if (reduced.matches) setCount(224);
  else [222, 223, 224].forEach((value, i) => setTimeout(() => setCount(value), (i + 1) * 1000));

  // One thumb-reachable action, with the wording of the current section.
  const action = document.querySelector(".registration-dock .cta");
  const actionLabel = action.querySelector(".cta-label");
  const sections = [...document.querySelectorAll("main > section")];
  let dockFrame = 0;
  function updateAction() {
    dockFrame = 0;
    const last = registration.getBoundingClientRect();
    const onLast = last.top < innerHeight * .52 || last.bottom <= innerHeight + 2;
    const visible = sections.find(section => section.getBoundingClientRect().bottom > innerHeight * .48);
    const label = (onLast ? registration : visible)?.dataset.cta || sections[0].dataset.cta;
    if (actionLabel.textContent !== label) actionLabel.textContent = label;
  }
  function queueDock() {
    if (!dockFrame) dockFrame = requestAnimationFrame(updateAction);
  }
  for (const event of ["scroll", "resize", "pageshow"]) window.addEventListener(event, queueDock, { passive:true });
  queueDock();

  // preload="none" does not defer video posters in most browsers.
  const posters = document.querySelectorAll("video[data-poster],img[data-src]");
  function showCover(clip) {
    if (clip.tagName === "IMG") clip.src = clip.dataset.src;
    else clip.poster = clip.dataset.poster;
  }
  if ("IntersectionObserver" in window) {
    const near = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        const clip = entry.target;
        near.unobserve(clip);
        showCover(clip);
      }
    }, {rootMargin:"330px 0px"});
    posters.forEach(clip => near.observe(clip));
  } else {
    posters.forEach(showCover);
  }

  document.querySelectorAll("[data-work]").forEach(button => {
    button.setAttribute("aria-haspopup", "dialog");
    button.addEventListener("click", () => {
      const preview = button.querySelector("video");
      player.poster = preview.dataset.poster;
      player.src = preview.dataset.src;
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
    storyTitle.textContent = button.querySelector("b").innerText.replace("\n", ", ");
    storyError.hidden = true;
    video.poster = button.querySelector("video").dataset.poster;
    video.src = "media/" + button.id + ".mp4";
    story.showModal();
    video.play().catch(() => { if (video.error) storyError.hidden = false; });
  }
  stories.forEach(button => button.addEventListener("click", () => {
    if (button.getAttribute("aria-hidden") !== "true") openStory(button);
  }));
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
  for (const button of lessonClips) {
    const clip = button.querySelector("video");
    const name = button.querySelector(".pass-name").innerHTML.replace(/<[^>]+>/g," ").replace(/\s+/g," ").trim();
    let wanted = !reduced.matches, visible = false;
    function reflect() {
      button.setAttribute("aria-pressed", String(!clip.paused));
      button.setAttribute("aria-label", (clip.paused ? "Відтворити прев’ю. " : "Призупинити прев’ю. ") + name);
    }
    function sync() {
      if (!wanted || document.hidden || !visible || document.querySelector("dialog[open]")) clip.pause();
      else clip.play().catch(reflect);
    }
    button.addEventListener("click", () => {
      wanted = clip.paused;
      if (wanted) clip.play().catch(reflect);
      else clip.pause();
    });
    clip.addEventListener("playing", reflect);
    const modalState = new MutationObserver(sync);
    document.querySelectorAll("dialog").forEach(d => modalState.observe(d, {attributes:true, attributeFilter:["open"]}));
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

  // Gallery tiles are silent, and only load when on screen.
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
    });
    const dialogs = new MutationObserver(syncTiles);
    document.querySelectorAll("dialog").forEach(d => dialogs.observe(d,{attributes:true,attributeFilter:["open"]}));
    document.addEventListener("visibilitychange", syncTiles);
    reduced.addEventListener?.("change", syncTiles);
  }

  const topics = document.querySelector(".lesson-topics");
  const updateRail = () => topics.style.setProperty("--rail-height", topics.lastElementChild.offsetTop + "px");
  if ("ResizeObserver" in window) new ResizeObserver(updateRail).observe(topics);
  else updateRail();

  if (!("IntersectionObserver" in window)) return;
  const appear = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      appear.unobserve(target);
      if (!reduced.matches) target.classList.add("entered");
    }
  }, { threshold: 0, rootMargin: "0px 0px -4% 0px" });
  document.querySelectorAll("main h2, #perks-heading, .intro, .pass, .lesson-people li, .lesson-topics li, .perk-art, .income-chart, .story-slider, .work, .market, .invitation")
    .forEach(el => appear.observe(el));

  // Only animate the shots in view. Scrolling stays native.
  const tracked = new Set();
  let frame = 0;

  const audience = document.querySelector(".lesson-audience");
  const heading = audience.querySelector("h2");
  const cards = [...audience.querySelectorAll(".lesson-people > li")];
  const dock = document.querySelector(".registration-dock");
  let rows = [];
  function sizeStack() {
    // Measure the actual headings so wrapped lines and larger type remain legible.
    rows = cards.map(card => ({height:card.offsetHeight, head:card.querySelector("p").offsetTop}));
    const height = rows.reduce((n,row,i) => n + (i === rows.length - 1 ? row.height : row.head),0);
    const room = innerHeight - dock.offsetHeight - height;
    const enabled = room >= 32 && !reduced.matches && CSS.supports("position","sticky");
    const title = heading.offsetHeight + 26;
    const withTitle = enabled && room >= title + 32;
    audience.classList.toggle("stacked",enabled);
    audience.classList.toggle("with-title",withTitle);
    if (!enabled) return;
    const top = Math.min(44,Math.floor((room-title)/2));
    audience.style.setProperty("--title-top",top+"px");
    audience.style.setProperty("--stack-height",height+"px");
    let offset = 0, tail = 0;
    cards.forEach((card,i) => {
      card.style.setProperty("--card-top",((withTitle ? top+title : 14) + offset)+"px");
      card.style.setProperty("--card-pull",-tail+"px");
      tail = height - offset - rows[i].height;
      card.style.setProperty("--card-tail",tail+"px");
      offset += rows[i].head;
    });
    schedule();
  }
  function shadeStack() {
    if (!audience.classList.contains("stacked")) return;
    const y = cards.map(card => card.offsetTop);
    let depth = 0;
    for (let i = cards.length-2; i >= 0; i--) {
      const {height,head} = rows[i];
      const overlap = y[i] + height - y[i+1];
      depth += Math.max(0,Math.min(1,overlap/(height-head)));
      cards[i].style.setProperty("--depth",depth.toFixed(3));
    }
  }
  if ("ResizeObserver" in window) {
    const observer = new ResizeObserver(sizeStack);
    [heading, ...cards, dock].forEach(el=>observer.observe(el));
  } else sizeStack();
  window.addEventListener("resize",sizeStack);
  reduced.addEventListener?.("change",sizeStack);

  function compose() {
    frame = 0;
    if (reduced.matches || !tracked.size) return;
    const positions = Array.from(tracked, el => [el, el.getBoundingClientRect()]);
    for (const [el,b] of positions) {
      if (el===audience) {shadeStack();continue;}
      const travel = (innerHeight - b.top) / (innerHeight + b.height);
      const ratio = el.classList.contains("hero") ? -b.top / b.height : (travel - .5) * 2;
      el.style.setProperty("--travel", Math.max(-1, Math.min(1, ratio)).toFixed(4));
    }
  }
  function schedule() {
    if (!frame && tracked.size && !reduced.matches) frame = requestAnimationFrame(compose);
  }
  const active = new IntersectionObserver(entries => {
    for (const change of entries) {
      if (change.isIntersecting) tracked.add(change.target);
      else tracked.delete(change.target);
    }
    schedule();
  }, {rootMargin:"70px"});
  for (const el of document.querySelectorAll(".perk-art, .mosaic, .lesson-audience")) active.observe(el);
  window.addEventListener("scroll", schedule, {passive:true});
  window.addEventListener("resize", schedule);
  reduced.addEventListener?.("change", schedule);
})();
