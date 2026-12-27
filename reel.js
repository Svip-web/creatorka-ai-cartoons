(() => {
  "use strict";

  // Illustrative values for the design. These are not live statistics.
  const sampleViews = ["1,2 млн","865 тис.","2,4 млн","746 тис.","1,6 млн","928 тис.","3,1 млн","1,4 млн","2,7 млн"];
  const total = sampleViews.length;
  const wrap = n => (n + total) % total;
  const number = i => String(i + 1).padStart(2, "0");
  const source = (i, type) => "media/clip-" + number(i) + "." + type;

  function init(root) {
    if (root.hasAttribute("data-ready")) return;
    const find = name => root.querySelector(".reel__" + name);
    const stage = find("stage");
    const prev = find("prev"), next = find("next"), toggle = find("toggle");
    const status = find("status");
    const views = root.querySelector(".views");
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let index = 0, shown = -1, wanted = !reduced.matches;
    let visible = !("IntersectionObserver" in window), awake = !document.hidden;
    let moving = false, drag = null, pending = 0, suppressClickUntil = 0;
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
      views.querySelector("b").textContent = sampleViews[i];
      views.setAttribute("aria-label", "Приклад кількості переглядів: " + sampleViews[i]);
      views.hidden = false;
      const phrase = wanted ? "Призупинити" : "Відтворити";
      toggle.setAttribute("aria-label", phrase + " мультфільм " + (i + 1) + " із " + total);
      root.toggleAttribute("data-playing", wanted);
    }
    function position(offset) {
      const front = offset >= .5 ? 3 : offset <= -.5 ? 1 : 2;
      cards.forEach((card, slot) => {
        const lane = slot - 2 - offset;
        const side = Math.min(1, Math.abs(lane));
        const angle = Math.sign(lane) * side * 7;
        const shift = -50 + lane * (15500 / 174);
        const sx = 1 - side * 34 / 174, sy = 1 - side * 52 / 264;
        card.style.transform = "translate(" + shift + "%,-50%) rotate(" + angle + "deg) scale(" + sx + "," + sy + ")";
        card.style.opacity = Math.max(0, Math.min(1, (1.7 - Math.abs(lane)) / .7));
        card.toggleAttribute("data-front", slot === front);
      });
      const visualIndex = wrap(index + front - 2);
      if (visualIndex !== shown) controls(visualIndex);
    }
    function playIfVisible() {
      const id = ++pending;
      if (!wanted || !visible || !awake || document.hidden || moving || drag?.active) {
        video.pause();
        return;
      }
      if (video.error) video.load();
      if (video.ended) video.currentTime = 0;
      const attempt = video.play();
      if (attempt) attempt.catch(() => {
        if (pending !== id) return;
        wanted = false;
        controls(shown);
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
      el.addEventListener("playing", () => { el.style.opacity = "1"; });
      el.addEventListener("ended", () => {
        if (video === el && wanted && !moving && !drag?.active) advance(1, false);
      });
      el.addEventListener("error", () => {
        if (video !== el) return;
        el.style.opacity = "0";
        wanted = false;
        controls(shown);
        status.textContent = "Відео не завантажилося. Спробуйте ще раз або виберіть інший мультфільм.";
      });
      const src = source(index, "mp4");
      if (el.getAttribute("src") !== src) el.src = src;
      cards[2].append(el);
    }
    function settle(step, manual) {
      if (step) {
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
      const duration = (step ? 460 : 270) * Math.sqrt(length);
      function animate(now) {
        const t = Math.min(1, Math.max(0, (now - start) / duration));
        if (t >= 1 || reduced.matches) return settle(step, manual);
        const progress = .5 - .5 * Math.cos(t * Math.PI);
        position(from + (step - from) * progress);
        requestAnimationFrame(animate);
      }
      requestAnimationFrame(animate);
    }
    prev.addEventListener("click", () => advance(-1));
    next.addEventListener("click", () => advance(1));
    toggle.addEventListener("click", () => {
      wanted = !wanted;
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
              stride:Math.max(1, stage.clientWidth * 155 / 390), active:false, offset:0};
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
    function motionChange() {
      if (!reduced.matches) return;
      wanted = false;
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
