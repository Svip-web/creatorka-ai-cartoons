(() => {
  "use strict";

  // Illustrative values for the design. These are not live statistics.
  // One source for the labels and file mappings in both the reel and the gallery.
  const films = [
    { work:5, clip:9, views:"1,2 млн" },
    { work:8, clip:6, views:"2,7 млн" },
    { work:2, clip:2, views:"2,4 млн" },
    { work:6, clip:3, views:"746 тис." },
    { work:4, clip:4, views:"1,6 млн" },
    { work:3, clip:7, views:"928 тис." },
    { work:7, clip:5, views:"3,1 млн" },
    { work:0, clip:8, views:"1,4 млн" },
    { work:1, clip:1, views:"865 тис." }
  ];
  const total = films.length;
  const wrap = n => (n + total) % total;
  const number = n => String(n).padStart(2, "0");
  const source = (i, type) => films[i].work === 0 ? "media/clip-08." + type
    : "assets/work-" + number(films[i].work) + "." + (type === "jpg" ? "webp" : type);

  document.querySelectorAll(".work[data-work]").forEach(card => {
    const film = films.find(f => f.work === Number(card.dataset.work));
    const badge = card.querySelector(".work-views");
    if (!film || !badge) return;
    badge.querySelector("b").textContent = film.views;
    badge.hidden = false;
    card.setAttribute("aria-description", "Перегляди для прикладу: " + film.views);
  });
  const cinema = document.documentElement.classList.contains("cinema");

  function init(root) {
    if (root.hasAttribute("data-ready")) return;
    const find = name => root.querySelector(".reel__" + name);
    const stage = find("stage");
    const prev = find("prev"), next = find("next"), toggle = find("toggle");
    const status = find("status");
    const views = root.querySelector(".views");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let index = cinema ? 8 : 0, shown = -1, wanted = !reduced.matches;
    let visible = !("IntersectionObserver" in window), awake = !document.hidden;
    let moving = false, drag = null, pending = 0, suppressClickUntil = 0;
    // Keep the reel moving when a phone suppresses autoplay or stalls on one clip.
    let advanceTimer, manualPause = false;
    function autoStep() {
      clearTimeout(advanceTimer);
      if (manualPause || reduced.matches || !visible || !awake || document.hidden ||
          moving || drag?.active || document.querySelector("dialog[open]")) return;
      advanceTimer = setTimeout(() => {
        if (drag) { autoStep(); return; }
        advance(1, false);
      }, 4600);
    }
    let video = stage.querySelector("video");
    const cards = [...stage.querySelectorAll(".reel__card")];
    if (!video || cards.length !== 3) return;

    // The two cards outside the viewport enter during forward/backward motion.
    function extraCard() {
      const card = document.createElement("div");
      const poster = new Image();
      poster.alt = "";
      poster.draggable = false;
      card.className = "reel__card";
      card.append(poster);
      stage.insertBefore(card, prev);
      return card;
    }
    cards.unshift(extraCard());
    cards.push(extraCard());
    for (const card of cards) {
      card.className = "reel__card";
      card.setAttribute("aria-hidden", "true");
    }
    function setPosters() {
      cards.forEach((card, slot) => {
        const poster = card.querySelector("img");
        const filename = source(wrap(index + slot - 2), "jpg");
        if (poster.getAttribute("src") !== filename) poster.src = filename;
      });
    }
    function controls(i) {
      shown = i;
      views.querySelector("b").textContent = films[i].views;
      views.setAttribute("aria-label", "Приклад кількості переглядів: " + films[i].views);
      views.hidden = false;
      const phrase = wanted && !video.error ? "Призупинити" : "Відтворити";
      toggle.setAttribute("aria-label", phrase + " мультфільм " + (i + 1) + " із " + total);
      root.toggleAttribute("data-playing", wanted);
    }
    function position(offset) {
      const front = offset >= .5 ? 3 : offset <= -.5 ? 1 : 2;
      cards.forEach((card, slot) => {
        const lane = slot - 2 - offset;
        const side = Math.min(1, Math.abs(lane));
        const angle = cinema ? 0 : Math.sign(lane) * side * 8;
        const shift = -50 + lane * (cinema ? 100 : 88.5);
        const size = cinema ? 1 : 1 - side * .1136;
        const top = -50 + (cinema ? 0 : side * .6);
        card.style.transform = "translate3d(" + shift + "%," + top + "%,0) rotate(" + angle + "deg) scale(" + size + ")";
        card.style.opacity = Math.max(0, Math.min(1, (1.85 - Math.abs(lane)) / .75));
        if (!cinema) card.style.height = (98.51 - 11.05 * side) + "%";
        card.toggleAttribute("data-front", slot === front);
      });
      const visualIndex = wrap(index + front - 2);
      if (visualIndex !== shown) controls(visualIndex);
    }
    // Flanking clips use the lightweight encodes. Only the central film advances the reel.
    const sides = [];
    if (!cinema && !navigator.connection?.saveData) {
      for (const delta of [-1, 1]) {
        const clip = document.createElement("video");
        clip.muted = clip.defaultMuted = clip.loop = clip.playsInline = true;
        clip.disablePictureInPicture = true;
        clip.tabIndex = -1;
        clip.preload = "none";
        clip.setAttribute("aria-hidden", "true");
        clip.className = "side-preview";
        clip.addEventListener("playing", () => { clip.style.opacity = "1"; });
        clip.addEventListener("error", () => { clip.style.opacity = "0"; });
        sides.push({clip,delta});
      }
    }
    function syncPreviews(playing) {
      for (const {clip,delta} of sides) {
        if (!playing || reduced.matches) {
          clip.pause();
          continue;
        }
        const target = cards[2 + delta];
        // Light encodes are numbered in the original upload order.
        const rawId = films[wrap(index + delta)].clip;
        const url = "media/clip-" + number(rawId) + ".mp4";
        if (clip.parentNode !== target) target.append(clip);
        if (clip.getAttribute("src") !== url) {
          clip.style.opacity = "0";
          clip.src = url;
        }
        clip.playbackRate = .72;
        clip.play().catch(() => {});
      }
    }
    function playIfVisible() {
      const id = ++pending;
      autoStep();
      if (document.querySelector("dialog[open]") || !wanted || !visible || !awake || document.hidden || moving || drag?.active) {
        syncPreviews(false);
        video.pause();
        return;
      }
      syncPreviews(true);
      if (video.error) video.load();
      if (video.ended) video.currentTime = 0;
      const attempt = video.play();
      if (attempt) attempt.catch(() => {
        if (pending !== id) return;
        syncPreviews(false);
        if (!reduced.matches) controls(shown);
      });
    }
    function attach(el) {
      video = el;
      el.muted = true;
      el.defaultMuted = true;
      el.playsInline = true;
      el.controls = false;
      el.loop = false;
      el.tabIndex = -1;
      el.preload = "none";
      el.poster = source(index, "jpg");
      el.style.opacity = "0";
      root.style.setProperty("--elapsed","0");
      el.addEventListener("timeupdate", () => {
        if (video === el && el.duration > 0) root.style.setProperty("--elapsed",String(el.currentTime / el.duration));
      });
      el.addEventListener("playing", () => { el.style.opacity = "1"; });
      el.addEventListener("ended", () => {
        if (video === el && wanted && !moving && !drag?.active) advance(1, false);
      });
      el.addEventListener("error", () => {
        if (video !== el) return;
        el.style.opacity = "0";
        syncPreviews(false);
        controls(shown);
        status.textContent = "Відео не завантажилося. Спробуйте ще раз або виберіть інший мультфільм.";
      });
      const src = source(index, "mp4");
      if (el.getAttribute("src") !== src) el.src = src;
      cards[2].append(el);
    }
    function settle(step, manual) {
      if (step) {
        if (manual && !reduced.matches) { manualPause = false; wanted = true; }
        for (const {clip} of sides) clip.remove();
        const old = video;
        video = null;
        old.remove();
        old.removeAttribute("src");
        old.load();
        index = wrap(index + step);
        if (step > 0) cards.push(cards.shift());
        else cards.unshift(cards.pop());
        setPosters();
        attach(document.createElement("video"));
        status.textContent = manual ? "Мультфільм " + (index + 1) + " із " + total : "";
      }
      moving = false;
      root.removeAttribute("data-moving");
      position(0);
      controls(index);
      playIfVisible();
    }
    function advance(step, manual = true, from = 0) {
      if (moving || drag?.active) return;
      moving = true;
      root.setAttribute("data-moving", "");
      playIfVisible();
      const length = Math.abs(step - from);
      if (reduced.matches || length < .006) {
        settle(step, manual);
        return;
      }
      const start = performance.now();
      const duration = (step ? 640 : 290) * Math.sqrt(length);
      function animate(now) {
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        if (t >= 1 || reduced.matches) return settle(step, manual);
        const progress = t < .4 ? 2.5 * t * t : 1 - .6 * ((1-t)/.6)**3;
        position(from + (step - from) * progress);
        requestAnimationFrame(animate);
      }
      requestAnimationFrame(animate);
    }
    prev.addEventListener("click", () => advance(-1));
    next.addEventListener("click", () => advance(1));
    toggle.addEventListener("click", () => {
      wanted = !wanted || video.paused;
      manualPause = !wanted;
      controls(shown);
      playIfVisible();
    });
    root.addEventListener("keydown", e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      advance(e.key === "ArrowLeft" ? -1 : 1);
    });

    stage.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0 || moving) return;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, start:performance.now(),
              stride:Math.max(1, stage.clientWidth * (cinema ? 1 : .4)), active:false, offset:0};
    });
    stage.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 7) return;
        if (Math.abs(dy) >= Math.abs(dx)) { drag = null; return; }
        drag.active = true;
        stage.setPointerCapture(e.pointerId);
        root.setAttribute("data-dragging", "");
        root.setAttribute("data-moving", "");
        playIfVisible();
      }
      drag.offset = Math.max(-1, Math.min(1, dx / drag.stride));
      if (!reduced.matches) position(drag.offset);
    });
    function release(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const {active, offset, start, stride} = drag;
      drag = null;
      if (!active) return;
      suppressClickUntil = performance.now() + 300;
      root.removeAttribute("data-dragging");
      const flick = performance.now() - start < 265 && Math.abs(offset * stride) >= 17;
      const commit = e.type === "pointerup" && (Math.abs(offset) >= .28 || flick);
      advance(commit ? Math.sign(offset) : 0, true, offset);
    }
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    stage.addEventListener("lostpointercapture", release);
    stage.addEventListener("click", e => {
      if (e.detail && performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    function activity() {
      awake = !document.hidden;
      playIfVisible();
    }
    window.addEventListener("pagehide", () => { awake = false; playIfVisible(); });
    window.addEventListener("pageshow", activity);
    document.addEventListener("visibilitychange", activity);
    const overlay = new MutationObserver(activity);
    document.querySelectorAll("dialog").forEach(d => overlay.observe(d, {attributes:true,attributeFilter:["open"]}));
    function motionChange() {
      wanted = !manualPause && !reduced.matches;
      controls(shown);
      playIfVisible();
    }
    if (reduced.addEventListener) reduced.addEventListener("change", motionChange);
    else reduced.addListener(motionChange);

    setPosters();
    position(0);
    attach(video);
    root.setAttribute("data-ready", "");
    for (const button of [prev, next, toggle]) button.hidden = false;
    if ("IntersectionObserver" in window) {
      const watcher = new IntersectionObserver(entries => {
        const last = entries[entries.length - 1];
        visible = last.isIntersecting && last.intersectionRatio >= .1;
        playIfVisible();
      }, {threshold:[0,.1]});
      watcher.observe(root);
    }
    playIfVisible();
  }

  document.querySelectorAll(".reel").forEach(init);
})();
