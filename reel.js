(() => {
  "use strict";

  // Illustrative values for the design. These are not live statistics.
  // One source for the labels and file mappings in both the reel and the gallery.
  const films = [
    { work:5, views:"1,2 млн" },
    { work:8, views:"2,7 млн" },
    { work:2, views:"2,4 млн" },
    { work:6, views:"746 тис." },
    { work:4, views:"1,6 млн" },
    { work:3, views:"928 тис." },
    { work:7, views:"3,1 млн" },
    { work:0, views:"1,4 млн" },
    { work:1, views:"865 тис." }
  ];
  const total = films.length;
  const wrap = (n, size = total) => ((n % size) + size) % size;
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
    const slideMs = 4000;
    const spacing = cinema ? 100 : 96;
    const smooth = value => {
      const t = Math.min(1, Math.max(0, value));
      return t * t * (3 - 2 * t);
    };
    const saveData = navigator.connection?.saveData;
    let visible = !("IntersectionObserver" in window), awake = !document.hidden;
    let reduceMotion = reduced.matches, wanted = !reduceMotion, manualPause = false, active = false;
    let position = cinema ? 8 : 0, front = null;
    let raf = 0, previous = null, drag = null, snap = null, suppressClickUntil = 0;

    // Recycle only the card beyond the edge. A film keeps its video element
    // and playback position all the way from the right edge to the left.
    const initial = [...stage.querySelectorAll(".reel__card")];
    if (initial.length !== 3) return;
    views.remove();
    const cards = [null, ...initial, null].map(original => {
      const card = original || document.createElement("div");
      card.className = "reel__card";
      card.setAttribute("aria-hidden", "true");
      if (!original) stage.insertBefore(card, prev);
      const poster = card.querySelector("img") || card.appendChild(new Image());
      poster.alt = "";
      poster.draggable = false;
      const video = card.querySelector("video") || card.appendChild(document.createElement("video"));
      video.muted = video.defaultMuted = video.playsInline = video.loop = true;
      video.disablePictureInPicture = true;
      video.tabIndex = -1;
      video.preload = "none";
      video.style.opacity = "0";
      video.addEventListener("playing", () => { video.style.opacity = "1"; });
      video.addEventListener("error", () => { video.style.opacity = "0"; });
      const badge = card.appendChild(views.cloneNode(true));
      badge.hidden = false;
      return {card, poster, video, count:badge.querySelector("b"), film:null, playing:false};
    });

    function controls(i) {
      const phrase = wanted ? "Призупинити" : "Відтворити";
      toggle.setAttribute("aria-label", phrase + " мультфільм " + (i + 1) + " із " + total);
      toggle.setAttribute("aria-description", "Перегляди для прикладу: " + films[i].views);
      root.toggleAttribute("data-playing", wanted);
    }
    function playback(item, play) {
      if (item.playing === play) return;
      item.playing = play;
      const {video, film} = item;
      if (!play) {
        video.pause();
        return;
      }
      const url = source(film, "mp4");
      if (video.getAttribute("src") !== url) video.src = url;
      // The rail also moves on phones where autoplay is disabled.
      video.play().catch(() => {});
    }
    function render() {
      // Ease through each focus point without stopping the strip.
      const phase = cinema ? position : position - .24 * Math.sin(2 * Math.PI * position) / (2 * Math.PI);
      const nearest = Math.round(position);
      const current = wrap(nearest);
      if (current !== front) {
        front = current;
        controls(front);
      }
      for (let slot = -2; slot <= 2; slot++) {
        const n = nearest + slot;
        const item = cards[wrap(n + 2, cards.length)];
        const {card, poster, video, count} = item;
        const film = wrap(n);
        if (film !== item.film) {
          playback(item, false);
          item.film = film;
          video.style.opacity = "0";
          poster.src = source(film, "jpg");
          count.textContent = films[film].views;
        }
        const lane = n - phase;
        const distance = Math.abs(lane);
        const depth = cinema ? 0 : smooth(distance);
        // The two frames passing the centre must be upright and separated
        // when they swap stacking order. Tilt only the outer part of the fan.
        const angle = cinema ? 0 : Math.sign(lane) * 7 * smooth((distance - .5) * 2);
        const y = -50 + 4 * depth;
        card.style.transform = "translate3d(" + (lane * spacing - 50) + "%," + y + "%,0) rotate(" + angle + "deg) scale(" + (1 - depth * .16) + ")";
        card.style.setProperty("--depth", depth.toFixed(3));
        card.style.setProperty("--caption", smooth((.72 - distance) / .44).toFixed(3));
        card.toggleAttribute("data-front", slot === 0);
        card.toggleAttribute("data-side", Math.abs(slot) === 1);
        playback(item, active && wanted && (slot === 0 || (!saveData && !reduceMotion && distance < (cinema ? 1.15 : 1.92))));
      }
      if (cinema) root.style.setProperty("--elapsed", String(position - nearest + .5));
    }

    // One clock for the whole strip, independent of video durations and buffering.
    function schedule() {
      if (!raf && active && !drag && (snap || (wanted && !reduceMotion))) {
        raf = requestAnimationFrame(tick);
      }
    }
    function tick(now) {
      raf = 0;
      const dt = previous === null ? 0 : Math.max(0, Math.min(100, now - previous));
      previous = now;
      if (snap) {
        snap.elapsed += dt;
        const t = Math.min(1, snap.elapsed / snap.duration);
        position = snap.from + (snap.to - snap.from) * (t * t * (3 - 2 * t));
        if (t === 1) {
          status.textContent = "Мультфільм " + (wrap(snap.to) + 1) + " із " + total;
          snap = null;
        }
      } else {
        position += dt / slideMs;
      }
      render();
      schedule();
    }
    function refresh() {
      active = visible && awake && !document.hidden && !document.querySelector("dialog[open]");
      cancelAnimationFrame(raf);
      raf = 0;
      previous = null;
      root.toggleAttribute("data-moving", active && (wanted || !!snap) && !reduceMotion);
      render();
      controls(front);
      schedule();
    }
    function advance(to) {
      if (drag) return;
      if (!reduceMotion) { manualPause = false; wanted = true; }
      const length = Math.abs(to - position);
      if (reduceMotion || length < .005) {
        position = to;
        snap = null;
        status.textContent = "Мультфільм " + (wrap(to) + 1) + " із " + total;
      } else {
        snap = {from:position, to, elapsed:0, duration:420 * Math.sqrt(length)};
      }
      refresh();
    }
    function step(by) { advance((snap?.to ?? Math.round(position)) + by); }
    prev.addEventListener("click", () => step(-1));
    next.addEventListener("click", () => step(1));
    toggle.addEventListener("click", () => {
      snap = null;
      wanted = !wanted;
      manualPause = !wanted;
      refresh();
    });
    root.addEventListener("keydown", e => {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault();
      step(e.key === "ArrowLeft" ? -1 : 1);
    });

    stage.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0) return;
      drag = {id:e.pointerId, x:e.clientX, y:e.clientY, start:performance.now(), origin:position,
              stride:Math.max(1, cards[2].card.offsetWidth * spacing / 100), active:false, offset:0};
      refresh();
    });
    stage.addEventListener("pointermove", e => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = drag.x - e.clientX, dy = drag.y - e.clientY;
      if (!drag.active) {
        if (Math.hypot(dx, dy) < 7) return;
        if (Math.abs(dy) >= Math.abs(dx)) { drag = null; refresh(); return; }
        drag.active = true;
        snap = null;
        stage.setPointerCapture(e.pointerId);
        root.setAttribute("data-dragging", "");
      }
      drag.offset = Math.max(-1, Math.min(1, dx / drag.stride));
      if (!reduceMotion) { position = drag.origin + drag.offset; render(); }
    });
    function release(e) {
      if (!drag || drag.id !== e.pointerId) return;
      const {active:swiped, offset, start, stride, origin} = drag;
      drag = null;
      if (!swiped) { refresh(); return; }
      suppressClickUntil = performance.now() + 300;
      root.removeAttribute("data-dragging");
      const flick = performance.now() - start < 265 && Math.abs(offset * stride) >= 17;
      const commit = e.type === "pointerup" && (Math.abs(offset) >= .28 || flick);
      advance(Math.round(origin) + (commit ? Math.sign(offset) : 0));
    }
    stage.addEventListener("pointerup", release);
    stage.addEventListener("pointercancel", release);
    // Touch initially belongs to a button. Ignore its bubbling loss of
    // capture when the stage takes over a horizontal swipe.
    stage.addEventListener("lostpointercapture", e => {
      if (e.target === stage) release(e);
    });
    stage.addEventListener("click", e => {
      if (e.detail && performance.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopPropagation();
      }
    }, true);
    function activity() {
      awake = !document.hidden;
      if (!awake) {
        drag = null;
        root.removeAttribute("data-dragging");
      }
      refresh();
    }
    window.addEventListener("pagehide", () => { awake = false; refresh(); });
    window.addEventListener("pageshow", activity);
    document.addEventListener("visibilitychange", activity);
    const overlay = new MutationObserver(activity);
    document.querySelectorAll("dialog").forEach(d => overlay.observe(d, {attributes:true,attributeFilter:["open"]}));
    function motionChange() {
      reduceMotion = reduced.matches;
      wanted = !manualPause && !reduceMotion;
      snap = null;
      if (reduceMotion) position = Math.round(position);
      refresh();
    }
    if (reduced.addEventListener) reduced.addEventListener("change", motionChange);
    else reduced.addListener(motionChange);

    root.setAttribute("data-ready", "");
    for (const button of [prev, next, toggle]) button.hidden = false;
    if ("IntersectionObserver" in window) {
      const watcher = new IntersectionObserver(entries => {
        const last = entries[entries.length - 1];
        visible = last.isIntersecting && last.intersectionRatio >= .1;
        refresh();
      }, {threshold:[0,.1]});
      watcher.observe(root);
    }
    refresh();
  }

  document.querySelectorAll(".reel").forEach(init);
})();
